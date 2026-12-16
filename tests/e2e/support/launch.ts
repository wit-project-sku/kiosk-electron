// Launch the real app (built `out/`) for one kiosk site, wired to the fake backend.
//
// Every launch gets a fresh userData directory with kiosk-config.json pre-written, so
// the site is chosen exactly as on a kiosk (per-machine kioskId) and nothing touches a
// developer's real %APPDATA%. Third-party API keys are blanked: weather, exchange and
// flight services switch themselves off without a key. The camera is Chromium's fake
// device. The real card-terminal agent is skipped by the app's e2e hook.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test';

export const REPO_ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)));

/** Every location code in src/shared/config/kioskLocations.ts. */
export const SITES = [
  'W001',
  'W002',
  'W003',
  'W004',
  'W005',
  // 제주 since the 2026-10-26 renumber: 제주공항 W008, 여객터미널 W009, 유산본부 W011.
  'W008',
  'W009',
  'W011',
  'W012',
  'W013',
  'W014',
  'W015',
] as const;
export type Site = (typeof SITES)[number];

/**
 * `errors` from the app's own windows only. The third-party pages inside its
 * webviews (탐나오, 제주큐랑, …) throw their own script errors now and then
 * ("Swiper is not defined"), which made every test that asserted "no page
 * errors" fail at random.
 */
export function appWindowErrors(errors: readonly string[]): string[] {
  return errors.filter(
    (e) =>
      /^\[(index|display|setup)\.html\]/.test(e) &&
      // TensorFlow Lite (the footfall person detector) prints its INFO notes to stderr, which
      // reaches the page as console.error ("INFO: Created TensorFlow Lite XNNPACK delegate").
      !/console\.error: INFO: /.test(e),
  );
}

export interface LaunchedKiosk {
  app: ElectronApplication;
  main: Page;
  /** Page errors and console.error lines from every window, for assertions. */
  errors: string[];
  userData: string;
  close: () => Promise<void>;
}

export interface LaunchOptions {
  /** A site code, or the office test rig `W007` (then set `kioskConfig.previewSite`). */
  site: Site | 'W007';
  /** Extra kiosk-config.json fields (e.g. `{ previewSite: 'W004' }` on the test rig). */
  kioskConfig?: Record<string, unknown>;
  apiBase: string;
  /** Open the customer-display window even on a single monitor. */
  displayWindow?: boolean;
  /** Extra env (e.g. KIOSK_VIDEOS_DIR for the soak run). */
  env?: Record<string, string>;
  /** Reuse a userData directory from an earlier launch (e.g. to restart after a crash). */
  userData?: string;
  /** Leave userData on disk at close (the caller removes it). */
  keepUserData?: boolean;
  /** Write no kiosk-config.json — a PC with no site yet. `main` is then the 지점 설정 window. */
  fresh?: boolean;
  /** Extra command-line arguments. `--setup` (the desktop shortcut): `main` is the 지점 설정 window. */
  args?: string[];
}

/** Service URL overrides a developer .env might carry — blanked so nothing bypasses the fake. */
const URL_OVERRIDES = [
  'SHOP_API_URL',
  'BUTTONS_API_URL',
  'BANNERS_API_URL',
  'BACKGROUNDS_API_URL',
  'OUTFITS_API_URL',
  'OUTFIT_CATEGORIES_API_URL',
  'JEJU_ATTRACTIONS_API_URL',
  'SPOT_DIFF_API_URL',
  'EVENTS_API_URL',
  'JEJU_COURSE_API_URL',
  'JEJU_PICKER_API_URL',
  'INSA_COURSE_API_URL',
  'STATS_MENU_TOUCH_URL',
  'STATS_MENU_TOUCHES_SYNC_URL',
  'STATS_SHOTS_URL',
  'STATS_PHOTO_SHOTS_SYNC_URL',
  'UPDATE_COMMAND_API_URL',
  'FOOTFALL_API_URL',
];

export async function launchKiosk(opts: LaunchOptions): Promise<LaunchedKiosk> {
  const userData = opts.userData ?? mkdtempSync(join(tmpdir(), `kiosk-e2e-${opts.site}-`));
  if (!opts.fresh) {
    writeFileSync(
      join(userData, 'kiosk-config.json'),
      // All renumber flags are written by a fresh provision too — without them the app's
      // one-shot renumbers would read W008 as a pre-2026-10-26 id (→ W010 → W011).
      JSON.stringify({
        kioskId: opts.site,
        jejuIdShift202610: true,
        kioskIdShift202611: true,
        testRigIdShift202611: true,
        lotteIdShift202612: true,
        ...opts.kioskConfig,
      }),
    );
  }

  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined) env[k] = v;
  for (const k of URL_OVERRIDES) env[k] = '';
  Object.assign(env, {
    KIOSK_E2E: '1',
    KIOSK_E2E_USER_DATA: userData,
    KIOSK_E2E_DISPLAY_WINDOW: opts.displayWindow ? '1' : '0',
    WITTERIA_API_BASE: opts.apiBase,
    PHOTO_PUBLIC_UPLOAD_URL: `${opts.apiBase}/api/images`,
    OPENWEATHER_API_KEY: '',
    EXIM_API_KEY: '',
    DATA_GO_KR_SERVICE_KEY: '',
    GOOGLE_SERVICE_ACCOUNT_JSON: '',
    HEIGHT_ENABLED: 'false',
    DEV_MODE: 'false',
    UPDATE_CHANNEL: 'latest',
    ...opts.env,
  });
  delete env['ELECTRON_RENDERER_URL']; // always load the built renderer from out/

  const app = await electron.launch({
    args: [
      '.',
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      ...(opts.args ?? []),
    ],
    cwd: REPO_ROOT,
    env,
  });

  const errors: string[] = [];
  const watch = (page: Page): void => {
    const name = page.url().split('/').pop() ?? 'window';
    page.on('pageerror', (e) => errors.push(`[${name}] pageerror: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`[${name}] console.error: ${m.text()}`);
    });
  };
  app.on('window', watch);

  const setupOnly = opts.fresh || opts.args?.includes('--setup');
  const main = await findWindow(app, setupOnly ? 'setup.html' : 'index.html');
  for (const w of app.windows()) watch(w);

  return {
    app,
    main,
    errors,
    userData,
    close: async () => {
      await app.close().catch(() => undefined);
      if (!opts.keepUserData) removeDir(userData);
    },
  };
}

/** Wait for the window whose URL ends with `file` (index.html = touch, display.html = customer, setup.html = 지점 설정). */
export async function findWindow(
  app: ElectronApplication,
  file: string,
  timeoutMs = 30_000,
): Promise<Page> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const hit = app.windows().find((w) => w.url().endsWith(file));
    if (hit) {
      await hit.waitForLoadState('domcontentloaded');
      return hit;
    }
    await app.waitForEvent('window', { timeout: 1_000 }).catch(() => undefined);
  }
  throw new Error(`window ${file} did not open within ${timeoutMs} ms`);
}

/**
 * Best-effort removal of a test's temp dir. On Windows a just-killed Electron's child
 * processes can hold cache files for a moment (EPERM); a leftover temp dir must not
 * fail the test.
 */
export function removeDir(dir: string): void {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  } catch {
    // left for the OS temp cleaner
  }
}

/**
 * Kill the app the way a crash does — no before-quit. On Windows kill the whole process
 * tree: SIGKILL there ends only the main process and leaves renderer/GPU children behind.
 */
export function killHard(app: ElectronApplication): void {
  const pid = app.process().pid;
  if (pid === undefined) return;
  if (process.platform === 'win32') {
    try {
      execFileSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore' });
    } catch {
      // already gone
    }
  } else {
    app.process().kill('SIGKILL');
  }
}
