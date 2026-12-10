/**
 * Main process entry point.
 *
 * Orchestrates startup in a strict, fail-fast order:
 *   logger -> single-instance lock -> privileged scheme -> app ready ->
 *   media protocol -> database + migrations -> container -> windows -> IPC.
 *
 * Shutdown reverses the resource-owning steps: dispose window listeners, then
 * checkpoint and close the database.
 */

import { app, BrowserWindow, globalShortcut, protocol } from 'electron';
import { optimizer } from '@electron-toolkit/utils';
import { APP_NAME } from '@shared/constants';
import { IpcEvents } from '@shared/ipc/channels';
import { SETUP_ARG } from '@shared/config/kioskSetup';
import { getKioskLocation } from '@shared/config/kioskLocations';
import { initLogger, createLogger } from './core/logger';
import { loadEnvFile } from './core/env';
import { enforceSingleInstance, suppressEmbedAuthDialog } from './core/security';
import { applyAppIdentity, appDisplayName, isBetaBuild, isBetaChannel } from './core/appIdentity';
import { applyE2EUserData, e2eSkipsPaymentAgent } from './core/e2e';
import { MEDIA_SCHEME_PRIVILEGES, registerMediaProtocol } from './core/mediaProtocol';
import {
  APP_RESOURCE_SCHEME_PRIVILEGES,
  registerAppResourceProtocol,
} from './core/appResourceProtocol';
import { PowerScheduleSync } from './core/PowerScheduleSync';
import { PaymentAgentManager } from './core/PaymentAgentManager';
import { paymentTerminalIdFor } from './core/paymentTerminals';
import { database } from './database/Database';
import { appPaths } from './core/paths';
import { kioskConfigStore } from './core/KioskConfigStore';
import { createContainer, getContainer } from './container';
import { WindowManager } from './windows/WindowManager';
import { buildBootstrapData } from './bootstrap';
import { MAINTENANCE_SHORTCUT, toggleMaintenance } from './windows/maintenance';
import { languageStore } from './core/LanguageStore';
import { registerIpcHandlers } from './ipc/registerIpc';
import type { AppContainer } from './container';
import {
  DEFAULT_CLOTHING_OPTIONS,
  DEFAULT_STYLE_OPTIONS,
} from '@shared/constants/photoOptions';

/** Ensures cached kiosk content exists locally before first paint. */
// test:seedLocalContent
function seedLocalContent(container: AppContainer): void {
  const { kioskId, layout } = container.kiosk.getConfig();

  if (!container.cache.get('home')) {
    const titles: Record<string, { title: string; subtitle: string }> = {
      W001: { title: '북인사마당', subtitle: '전통과 현대가 어우러진 인사동' },
      W002: { title: '인사동센터', subtitle: '인사동 관광 안내 센터' },
      W003: { title: '남인사마당', subtitle: '남인사동 문화 거리' },
    };
    const copy = titles[kioskId] ?? titles['W001']!;
    container.cache.upsert(
      'home',
      { title: copy.title, subtitle: copy.subtitle, body: '버튼을 눌러 안내를 시작하세요.' },
      'seed',
    );
  }

  const screenKeys =
    layout === 'NAM_INSADONG'
      ? ['intro', 'food', 'shopping', 'culture']
      : ['intro', 'guide', 'events', 'facilities'];

  for (const key of screenKeys) {
    if (!container.cache.get(key)) {
      container.cache.upsert(key, { title: key, body: '콘텐츠가 곧 업데이트됩니다.' }, 'seed');
    }
  }

  if (!container.cache.get('photo_clothing')) {
    container.cache.upsert('photo_clothing', { options: DEFAULT_CLOTHING_OPTIONS }, 'seed');
  }
  if (!container.cache.get('photo_styles')) {
    container.cache.upsert('photo_styles', { options: DEFAULT_STYLE_OPTIONS }, 'seed');
  }
}

// Give Chromium a 512 MB disk cache so embedded web screens (WITStore, events,
// taxfree) are served from disk on repeat visits instead of the network.
// Must be set before app.whenReady().
app.commandLine.appendSwitch('disk-cache-size', '536870912');

loadEnvFile();

// ★ IDENTITY BEFORE EVERYTHING — before the logger, before the lock, before
// whenReady. On a BETA build this repoints `userData`, and that directory holds
// kiosk.db, the provisioned kioskId, the log file and the SingletonLock taken
// below. Beta installs alongside production (electron-builder.beta.yml), so
// anything resolving `userData` ahead of this line would land in production's
// tree — and beta would then exit on startup, having found "itself" running.
//
// It sits above `initLogger()` because electron-log resolves its file path on
// the FIRST WRITE and initLogger's own banner line is that write. Only
// `loadEnvFile()` must precede it, for UPDATE_CHANNEL.
//
// A PRODUCTION build is unaffected: it keeps the `kiosk-app` directory it has
// always used. See core/appIdentity.ts for why that matters.
const identity = applyAppIdentity();
// Automated tests only (unpackaged + KIOSK_E2E=1): a throwaway userData per run.
applyE2EUserData();

initLogger();
const log = createLogger('main');
let powerSchedule: PowerScheduleSync | null = null;
log.info('App identity', identity);

let windowManager: WindowManager | null = null;
const paymentAgent = new PaymentAgentManager();

// A kiosk must be a singleton; focus the existing window on a second launch.
// The desktop 지점 설정 shortcut IS a second launch (with --setup): it opens the
// setup screen over the running kiosk instead of starting another app.
const hasLock = enforceSingleInstance((argv) => {
  // No kiosk window = this launch is the setup window alone; bring that forward.
  if (argv.includes(SETUP_ARG) || !windowManager?.getMainWindow()) {
    windowManager?.openSetupWindow();
  } else {
    windowManager.focusMain();
  }
});
if (!hasLock) {
  log.warn('Another instance is already running; exiting.');
} else {
  // ONE call, every custom scheme — Electron honours only the first.
  protocol.registerSchemesAsPrivileged([
    MEDIA_SCHEME_PRIVILEGES,
    APP_RESOURCE_SCHEME_PRIVILEGES,
  ]);
  void bootstrap();
}

async function bootstrap(): Promise<void> {
  await app.whenReady();

  // Display name only — `userData` was already fixed by applyAppIdentity(), so
  // varying this per channel is safe. "Kiosk App Beta" is what a support ticket
  // and the window title report on a side-by-side install.
  app.setName(appDisplayName(APP_NAME));

  // F12 toggles devtools in dev; ignored in production builds.
  app.on('browser-window-created', (_event, window) => {
    optimizer.watchWindowShortcuts(window);
  });

  registerMediaProtocol();
  registerAppResourceProtocol();
  suppressEmbedAuthDialog();

  // Before database.init() creates kiosk.db — a fresh machine is told apart by
  // having neither that file nor any kiosk-config.json key (kioskSetup.ts).
  const setup = kioskConfigStore.decideSetup(appPaths.database, process.argv);
  // Opened for setup, this launch is not a kiosk: a fresh PC is none yet, and the
  // desktop shortcut with the app off asks only for the setup window. Everything
  // that reports or acts AS a kiosk id (crash reports, power schedule, update
  // commands, stats, photo archive, card terminal, ZED) waits — choosing a site
  // restarts the app, and closing the window leaves it off. Otherwise a fresh PC
  // would boot as the W001 default and pollute 북인사's records.
  const setupOnly = setup !== null;
  if (setup) log.info('Kiosk setup screen', { setup });

  try {
    database.init();
  } catch (error) {
    log.error('Fatal: database initialization failed', error);
    app.quit();
    return;
  }

  const container = createContainer();
  // First thing after the container: reports how the previous run ended and starts the
  // run-state heartbeat, so even a crash during the rest of startup is recorded.
  try {
    if (!setupOnly) container.health.start();
  } catch (e) {
    // Health reporting must never stop a kiosk from starting.
    log.warn('Health reporter failed to start', { error: String(e) });
  }

  // Provision OS-level kiosk power behavior + auto-start on boot so the fleet
  // self-heals without anyone running the .bat helpers. The admin web's 운영 시간
  // decide when the PC restarts or powers off; without them PowerManager keeps
  // its built-in per-site schedule; beta boxes reboot once at 09:00.
  // Best-effort: never blocks or fails startup.
  // Power schedule follows the machine's own identity, not the test rig's preview site,
  // and the admin web's 운영 시간 when the server has them (core/PowerScheduleSync).
  if (!setupOnly) {
    powerSchedule = new PowerScheduleSync(container.kiosk);
    powerSchedule.start();
  }

  // Seed rarely-changing config and local content before windows open so the
  // renderer renders instantly from injected bootstrap data — no network, no spinners.
  container.templates.ensureSeeded();
  seedLocalContent(container);
  // Refresh the shop catalogue at every midnight sync too (not just on launch),
  // then tell the renderer to reload its store.
  container.sync.addNightTask(() =>
    container.shops.refresh().then(() => {
      windowManager?.broadcast(IpcEvents.ShopsChanged, null);
    }),
  );
  // 제주 관광명소 is catalogue content on the same footing as the shops above, so
  // it rides the same nightly refresh rather than waiting for a reboot.
  container.sync.addNightTask(() =>
    container.attractions.refresh().then(() => {
      windowManager?.broadcast(IpcEvents.AttractionsChanged, null);
    }),
  );
  // Banners are date-windowed promo content, so refresh them at the nightly sync
  // too (unlike the home button layout) — a same-day CMS change then appears
  // without waiting for the next reboot.
  container.sync.addNightTask(() =>
    container.banners.refresh().then(() => {
      windowManager?.broadcast(IpcEvents.BannersChanged, null);
    }),
  );
  // The AR 배경 테마 set is operator-swappable CMS content like the banners, so
  // it refreshes nightly too — a background retired today disappears from the
  // 제주 outfit screen without waiting for the next reboot.
  container.sync.addNightTask(() =>
    container.backgrounds.refresh().then(async () => {
      // Mirror the tiles BEFORE telling the renderer, so the reload it triggers
      // already reads local files instead of re-fetching every one. Nothing is
      // on screen at 02:00, so there is no reason to show the set early here.
      await container.backgrounds.cacheImages();
      windowManager?.broadcast(IpcEvents.BackgroundsChanged, null);
    }),
  );
  // The outfit catalogue is CMS content an operator edits during the day, so it
  // refreshes nightly like the banners — a new outfit appears on the picker
  // without a rebuild, which is the whole point of moving it off the bundle.
  container.sync.addNightTask(() =>
    container.outfits.refresh().then(async () => {
      await container.outfits.cacheImages();
      windowManager?.broadcast(IpcEvents.OutfitsChanged, null);
    }),
  );
  // Waiting-game rounds are rotating promo-ish content like the banners, so they
  // refresh nightly too — a new round set goes live without a reboot.
  container.sync.addNightTask(() => container.spotDiff.refresh().then(() => undefined));
  container.sync.start();

  windowManager = new WindowManager(container);
  registerIpcHandlers(container, windowManager);
  // Every launch starts in Korean; the visitor's in-session choice is cleared on
  // the next restart or idle timeout (see useKioskController.handleIdle).
  languageStore.set('ko');
  if (setupOnly) windowManager.openSetupWindow();
  else windowManager.bootstrap();

  // Begin weather polling after the window subscription is wired so the first
  // refresh is broadcast to the renderer.
  container.weather.start();
  container.flights.start();
  container.sailings.start();
  container.exchange.start();
  container.subtitles.start();

  // Launch the embedded payment agent ONLY on machines with a physical card
  // terminal. Decided by the machine's OWN identity, not a preview site: a
  // stage/venue machine previewing another site has its own terminal (or none),
  // and the office test rig opts in with testRigPayment. Runs as an isolated
  // child process; best-effort. Where the old pm2 agent still holds 8080 it
  // stands by and takes over once pm2 is removed (see PaymentAgentManager).
  if (!setupOnly && !e2eSkipsPaymentAgent()) {
    const kioskConfig = container.kiosk.getConfig();
    const ownSite = kioskConfig.identityKioskId ?? kioskConfig.kioskId;
    const hasTerminal = kioskConfig.testRig
      ? kioskConfig.testRigPayment === true
      : getKioskLocation(ownSite).hasCardTerminal;
    // Terminal ID: this site's entry in PAYMENT_TERMINAL_IDS (core/paymentTerminals),
    // or on a BETA build the shared test terminal; a kiosk-config.json override
    // on this one machine wins over both.
    if (!hasTerminal && kioskConfig.testRig) {
      // Was silent until 2026-12-08, when a beta kiosk saved as W006 lost every payment.
      log.warn(
        'Payment agent not started: office PC without its card terminal switched on ' +
          '(지점 설정 → 카드 결제 단말기 사용, dev mode; kiosk-config.json testRigPayment)',
        { site: ownSite },
      );
    }
    if (hasTerminal) {
      const beta = isBetaBuild();
      // Beta channel: this PC's pick of the office's two test terminals (지점 설정)
      // wins over everything — the office kiosks move between sites and builds.
      const betaChoice = isBetaChannel() ? kioskConfig.betaTerminalId : undefined;
      paymentAgent.start(() => {
        const local = kioskConfigStore.paymentTerminal();
        const terminalId = betaChoice
          ? paymentTerminalIdFor(ownSite, { beta: true, betaChoice })
          : (local.terminalId ?? paymentTerminalIdFor(ownSite, { beta }));
        return { ...local, terminalId };
      });
    }
  }

  // Background auto-update (electron-updater + GitHub Releases). Packaged builds
  // only. Production checks on a weekly maintenance window (UPDATE_DAY/UPDATE_TIME,
  // with missed-window catch-up on startup); beta polls every few minutes.
  // Downloads in the background, and restarts to install only while the kiosk is
  // idle (never mid photo/payment) — nightly reboot is the guaranteed fallback.
  // Channel + schedule come from UPDATE_CHANNEL / UPDATE_* (see .env).
  // Block a restart ONLY during the phases where it would destroy work the
  // customer can't get back: `countdown` (about to shoot) and `generating` (AI
  // is processing their photo). Browsing phases and a parked `result` screen do
  // NOT block — the workflow only returns to `idle` when the renderer calls
  // `photo:reset`, so a customer who walks away mid-flow would otherwise leave
  // the phase non-idle forever and defer the install indefinitely.
  container.updater.setBusyCheck(() => {
    // A card payment in flight on the terminal: a restart would kill the agent
    // mid-transaction (card charged, result never reported back to the site).
    if (paymentAgent.isBusy()) return true;
    const { phase } = container.photoWorkflow.getState();
    return phase === 'countdown' || phase === 'generating';
  });
  // Updates run on a fresh PC too: an installer left unconfigured still gets fixes.
  // Not while opened from the shortcut: installing restarts the app, as a kiosk.
  if (setup !== 'requested') container.updater.start();
  // Second, operator-initiated trigger: polls the witteria API for an "update
  // now" timestamp set from the admin site, and forces an immediate check when
  // it sees a newer one. Independent of — and does not disturb — the weekly
  // window above. Install is still gated on the same idle check.
  if (!setupOnly) container.updateCommands.start();

  // 유동인구 counting. Started after the window subscription is wired so the
  // renderer's counting loop receives the first runtime broadcast, and after the
  // photo workflow exists so a capture already in progress at boot (there never
  // is one, but the ordering should not depend on that) suppresses it. The
  // camera pipeline itself lives in the renderer; this half owns the counts.
  if (!setupOnly) container.footfall.start();

  // 원격 작업용 점검 모드: the shortcut hides the kiosk for 15 minutes so a
  // technician on TeamViewer can reach the PC (windows/maintenance.ts).
  if (!setupOnly && app.isPackaged) {
    if (!globalShortcut.register(MAINTENANCE_SHORTCUT, () => toggleMaintenance())) {
      log.warn('Maintenance shortcut not registered', { shortcut: MAINTENANCE_SHORTCUT });
    }
  }

  // "Running but broken" — the screen state rides the 5-minute poll (HealthReporter),
  // and a beta build quits here when the production app is running on this PC.
  // 자동 점검 runs once a few minutes later (packaged builds; see SelfTestService).
  if (!setupOnly) {
    const windows = windowManager;
    container.screenState.start(
      {
        mainWindow: () => windows.getMainWindow(),
        displayWindow: () => windows.getDisplayWindow(),
      },
      { onProblem: () => container.updateCommands.pollSoon() },
    );
    container.selfTest.start({ bootstrap: () => buildBootstrapData(container) });
  }
  // Pushes the day's counts at 21:30 local. With no FOOTFALL_API_URL configured
  // it is a no-op that keeps the rows pending — pointing it at a real endpoint
  // later uploads the whole backlog on the first night.
  if (!setupOnly) container.footfallUploader.start();

  // 사진 보관 — copies captures (original + composite) to the server for Google
  // Drive. Sends only when the server's status says this kiosk is enabled, and
  // never while a customer is mid-capture (same phases the updater waits for).
  container.photoArchive.setBusyCheck(() => {
    const { phase } = container.photoWorkflow.getState();
    return phase === 'countdown' || phase === 'generating';
  });
  if (!setupOnly) container.photoArchive.start();

  // 촬영·메뉴 터치 통계 재전송 — once shortly after launch, then hourly. The old
  // midnight-only re-send never ran at venues that are switched off at night.
  if (!setupOnly) container.stats.startPeriodicSync();

  // 키 측정 — the headless ZED height sidecar. 제주 only; the service checks the
  // layout itself and does nothing anywhere else, so there is no condition here
  // to keep in sync with one inside it. Best-effort in every direction: a
  // missing ZED SDK, an unplugged camera or a crashed child costs a null height
  // and never touches the photo flow.
  if (!setupOnly) container.height.start();
  // 키 측정 rows are one per capture, so unlike 유동인구's hourly buckets they grow
  // with how busy the kiosk is. Pruned on the same 02:00 pass that refreshes
  // content, rather than on a scheduler of its own.
  container.sync.addNightTask(() => container.height.pruneOldMeasurements());

  // Refresh sheet content into SQLite in the background on every launch (in
  // addition to the 02:00 night sync). The current window already rendered from
  // the last-synced/bundled data; the next bootstrap picks up these results.
  void container.sync.syncContentNow();
  // Refresh the shop catalogue from the witteria API into SQLite (background),
  // then tell the renderer to reload — fixes empty data on the very first launch
  // (cache is empty until this first fetch completes).
  void container.shops.refresh().then(() => {
    windowManager?.broadcast(IpcEvents.ShopsChanged, null);
  });
  // Same for 제주's 관광명소 catalogue — without this the tab is empty on a
  // machine's very first launch, since the SQLite cache starts out empty.
  void container.attractions.refresh().then(() => {
    windowManager?.broadcast(IpcEvents.AttractionsChanged, null);
  });
  // Refresh the home button layout from the witteria API into SQLite (background),
  // then tell the renderer to reload. Deliberately NOT added to the nightly sync:
  // the layout is only re-fetched when the app is closed and reopened, otherwise
  // it serves the last-cached layout (offline-safe).
  void container.buttons.refresh().then(() => {
    windowManager?.broadcast(IpcEvents.ButtonsChanged, null);
  });
  // Refresh the bottom promo banners from the witteria API into SQLite
  // (background), then tell the renderer to reload — fixes empty banners on the
  // very first launch (cache is empty until this first fetch completes).
  void container.banners.refresh().then(() => {
    windowManager?.broadcast(IpcEvents.BannersChanged, null);
  });
  // Refresh the AR 배경 테마 set from the witteria API into SQLite (background),
  // then tell the renderer to reload — same first-launch reason as the banners.
  void container.backgrounds.refresh().then(async () => {
    // Broadcast FIRST at boot, then mirror: the picker should open on whatever
    // is already known rather than wait behind a download. The second broadcast
    // swaps the tiles onto local files once they land, and costs the renderer
    // only a re-read of SQLite.
    windowManager?.broadcast(IpcEvents.BackgroundsChanged, null);
    await container.backgrounds.cacheImages();
    windowManager?.broadcast(IpcEvents.BackgroundsChanged, null);
  });
  // 틀린그림찾기 rounds for the AR 한복 waiting game. No broadcast: the renderer
  // asks for a round when a photo session starts, not at boot, so a late arrival
  // here is picked up by the next session on its own.
  void container.spotDiff.refresh();
  // The outfit catalogue, on the other hand, IS on screen as soon as someone
  // taps AR 한복체험, so the renderer is told when it lands.
  void container.outfits.refresh().then(async () => {
    windowManager?.broadcast(IpcEvents.OutfitsChanged, null);
    await container.outfits.cacheImages();
    windowManager?.broadcast(IpcEvents.OutfitsChanged, null);
  });

  app.on('activate', () => {
    // macOS: re-open a window when the dock icon is clicked.
    if (BrowserWindow.getAllWindows().length === 0) {
      windowManager?.bootstrap();
    }
  });

  log.info('Application ready');
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  log.info('Shutting down');
  markHealthCleanExit();
  paymentAgent.stop();
  try {
    // First: the windows are about to close, and that must not read as '화면 창 부족'.
    getContainer().screenState.stop();
    globalShortcut.unregisterAll();
    powerSchedule?.stop();
    getContainer().sync.stop();
    getContainer().weather.stop();
    getContainer().exchange.stop();
    getContainer().updater.stop();
    getContainer().updateCommands.stop();
    // Persists whatever the last minute counted; without this, a nightly reboot
    // would drop up to a minute of 유동인구 every single night.
    getContainer().footfall.stop();
    getContainer().footfallUploader.stop();
    getContainer().photoArchive.stop();
    getContainer().stats.stopPeriodicSync();
    // Kills the Python child. Without this it outlives the app and keeps the
    // ZED open, so the next launch cannot claim the camera.
    getContainer().height.stop();
  } catch {
    // Container may not exist if startup failed; ignore.
  }
  windowManager?.dispose();
  database.close();
});

/**
 * Out of memory is not survivable. Logging and carrying on (as for any other
 * uncaught error) left W001 limping — every photo failing, or the window gone —
 * until a person or the 02:00 reboot noticed. Restart once, cleanly.
 */
let oomRelaunching = false;
function relaunchAfterOutOfMemory(error: unknown): void {
  if (oomRelaunching) return;
  oomRelaunching = true;
  log.error('Main process out of memory — relaunching', {
    error: error instanceof Error ? error.message : String(error),
    memory: process.memoryUsage(),
  });
  app.releaseSingleInstanceLock();
  app.relaunch({ execPath: process.execPath, args: process.argv.slice(1) });
  app.quit();
  setTimeout(() => app.exit(0), 3000).unref();
}

function isOutOfMemory(error: unknown): boolean {
  return (
    error instanceof RangeError &&
    /Array buffer allocation failed|allocation failed/i.test(error.message)
  );
}

// Memory over the day, so the next leak shows up as a trend in the log
// instead of as a crash at night.
setInterval(() => {
  const { rss, heapUsed, external, arrayBuffers } = process.memoryUsage();
  const mb = (n: number): number => Math.round(n / 1048576);
  log.info('Memory', {
    rssMb: mb(rss),
    heapMb: mb(heapUsed),
    externalMb: mb(external),
    arrayBuffersMb: mb(arrayBuffers),
  });
}, 15 * 60_000).unref();

// Last-resort safety nets; electron-log also captures these.
process.on('uncaughtException', (error) => {
  log.error('Uncaught exception', error);
  try {
    getContainer().health.recordUncaught(error);
  } catch {
    // Container may not exist yet; the log line above is all we can do.
  }
  if (isOutOfMemory(error)) relaunchAfterOutOfMemory(error);
});

// Windows logs off / shuts down (the scheduled reboot): a normal end of a run, even
// though the OS may not give the app time to reach before-quit. Windows-only event,
// emitted on each BrowserWindow.
app.on('browser-window-created', (_event, window) => {
  window.on('session-end', () => markHealthCleanExit());
});

function markHealthCleanExit(): void {
  try {
    getContainer().health.markCleanExit();
  } catch {
    // Container may not exist if startup failed; nothing to mark.
  }
}
process.on('unhandledRejection', (reason) => {
  log.error('Unhandled rejection', reason);
  if (isOutOfMemory(reason)) relaunchAfterOutOfMemory(reason);
});
