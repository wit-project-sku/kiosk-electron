/**
 * 자동 점검 (2026-11-30) — once, a few minutes after the kiosk app starts, check
 * that a visitor could actually use it and report to the server
 * (POST /api/kiosks/{num}/self-tests, admin-be V233). The server alerts the
 * operators' Telegram room on a failure and sends a 10:00 summary.
 *
 * Checks (items, admin-be KioskSelfTestCheck):
 *   WINDOWS · DISPLAYS  the kiosk windows / monitors are all there (ScreenStateMonitor)
 *   SERVER              the content API answers
 *   CONTENT             home buttons and outfits are cached
 *   MENU                every home tile opens a screen that renders — walked in an
 *                       INVISIBLE copy of the kiosk screen (SelfTestWindow), so the
 *                       visitor's screen never moves and nothing is recorded
 *   CAMERA · AR         the touch-screen window (SelfTestCamera) opens the real camera
 *                       when nobody is in front of it, and the frame goes to Digicon
 *                       like a 혼자찍기 — the result is thrown away: never saved,
 *                       uploaded, counted as a shot or reported as an AR failure
 *   HEIGHT              제주 ZED sidecar up and calibrated (only where enabled)
 *   PAYMENT             the card-payment agent answers /health on 127.0.0.1:8080 (venues
 *                       with a terminal; office PCs with testRigPayment) — embedded or not
 *
 * Runs on packaged builds only (KIOSK_SELF_TEST=force for a dev run, =off to
 * disable), and at most once an hour so a crash-restart loop cannot flood the room.
 */
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { app, type BrowserWindow } from 'electron';
import type { BootstrapData } from '@shared/ipc/contracts';
import type {
  SelfTestCameraOutcome,
  SelfTestCameraPlan,
  SelfTestItem,
  SelfTestMenuReport,
} from '@shared/types/selfTest';
import { getKioskLocation } from '@shared/config/kioskLocations';
import type { KioskId } from '@shared/types/kiosk';
import { isOfficePc } from '@shared/config/testRig';
import { createLogger } from '@main/core/logger';
import { paymentAgentManager } from '@main/core/PaymentAgentManager';
import { paymentSelfTestItem, probePaymentAgent } from '@main/core/paymentAgentProbe';
import { witteriaApiBase } from '@main/core/apiBase';
import { isoLocal, serverChannel } from '@main/core/healthReport';
import { resolveUpdateChannel } from '@main/updater/updateChannel';
import type { HealthReporter } from '@main/core/HealthReporter';
import type { ScreenStateMonitor } from '@main/core/ScreenStateMonitor';
import type { KioskService } from '@main/services/KioskService';
import type { ButtonLayoutService } from '@main/services/ButtonLayoutService';
import type { OutfitService } from '@main/services/OutfitService';
import type { HeightService } from '@main/services/height/HeightService';
import { ARImageTransport } from '@main/services/ai/ARImageTransport';
import { createSelfTestWindow } from '@main/windows/SelfTestWindow';
import {
  arFailureMessage,
  cameraItem,
  contentItem,
  EMPTY_CAMERA_MEMORY,
  type CameraMemory,
  displaysItem,
  menuItem,
  mergeMenuReports,
  windowsItem,
} from './selfTestItems';

const log = createLogger('self-test');

/** Let startup settle (content sync, windows, camera) before checking. */
const START_DELAY_MS = 3 * 60_000;
const MIN_INTERVAL_MS = 60 * 60_000;
const HTTP_TIMEOUT_MS = 10_000;
const MENU_LOAD_TIMEOUT_MS = 30_000;
const MENU_PASS_TIMEOUT_MS = 4 * 60_000;
/** A broken screen needs a reload to go on; stop after this many passes. */
const MENU_MAX_PASSES = 6;
const CAMERA_PLAN = { idleMs: 30_000, retryEveryMs: 30_000, giveUpAfterMs: 10 * 60_000 } as const;
/** The touch-screen window answers within its give-up time; this is the backstop. */
const CAMERA_WAIT_MS = CAMERA_PLAN.giveUpAfterMs + 2 * 60_000;
const AR_TIMEOUT_MS = 3 * 60_000;
const PAYMENT_RETRIES = 2;
const PAYMENT_RETRY_MS = 10_000;
const REPORT_RETRIES = 3;
const REPORT_RETRY_MS = 2 * 60_000;

export interface SelfTestDeps {
  bootstrap: () => BootstrapData;
}

export class SelfTestService {
  private readonly stateFile = join(app.getPath('userData'), 'health', 'self-test.json');
  private cameraWaiter: ((outcome: SelfTestCameraOutcome) => void) | null = null;
  private started = false;

  constructor(
    private readonly kiosk: KioskService,
    private readonly health: HealthReporter,
    private readonly screenState: ScreenStateMonitor,
    private readonly buttons: ButtonLayoutService,
    private readonly outfits: OutfitService,
    private readonly height: HeightService,
  ) {}

  /** Schedule the one boot check. */
  start(deps: SelfTestDeps): void {
    if (this.started) return;
    this.started = true;
    const mode = process.env['KIOSK_SELF_TEST']?.trim();
    if (mode === 'off' || (!app.isPackaged && mode !== 'force')) {
      log.info('Self-test not run', { packaged: app.isPackaged, mode: mode ?? null });
      return;
    }
    const last = this.lastRunAt();
    if (mode !== 'force' && last !== null && Date.now() - last < MIN_INTERVAL_MS) {
      log.info('Self-test ran within the hour; skipped', {
        lastRunAt: new Date(last).toISOString(),
      });
      return;
    }
    const delay = mode === 'force' ? 15_000 : START_DELAY_MS;
    setTimeout(() => void this.run(deps), delay).unref?.();
  }

  /** The touch-screen window asks this every few seconds. */
  cameraPlan(): SelfTestCameraPlan {
    return {
      wanted: this.cameraWaiter !== null,
      rotation: getKioskLocation(this.kiosk.getConfig().kioskId as KioskId).cameraRotation,
      ...CAMERA_PLAN,
    };
  }

  acceptCamera(outcome: SelfTestCameraOutcome): boolean {
    const waiter = this.cameraWaiter;
    if (!waiter) return false;
    this.cameraWaiter = null;
    waiter(outcome);
    return true;
  }

  async run(deps: SelfTestDeps): Promise<void> {
    const startedAt = Date.now();
    this.markRun(startedAt);
    log.info('Self-test started');
    const items: SelfTestItem[] = [];
    const add = async (fn: () => Promise<SelfTestItem | SelfTestItem[] | null>): Promise<void> => {
      try {
        const out = await fn();
        if (Array.isArray(out)) items.push(...out);
        else if (out) items.push(out);
      } catch (e) {
        log.warn('Self-test check threw', { error: String(e) });
      }
    };

    const snapshot = this.screenState.instant();
    await add(async () => windowsItem(snapshot));
    await add(async () => displaysItem(snapshot));
    await add(() => this.checkServer());
    // A venue without CMS rows (KADA) has no home-button cache by design.
    const hasCms = getKioskLocation(this.kiosk.getConfig().kioskId as KioskId).region !== null;
    await add(async () =>
      contentItem(hasCms ? this.buttons.list().length : null, this.outfits.list().length),
    );
    await add(() => this.checkMenu(deps.bootstrap()));
    await add(() => this.checkCameraAndAr());
    await add(async () => this.checkHeight());
    await add(() => this.checkPayment());

    const finishedAt = Date.now();
    log.info('Self-test finished', {
      ms: finishedAt - startedAt,
      results: items.map((i) => `${i.name}:${i.result}`).join(' '),
    });
    await this.report(items, startedAt, finishedAt);
  }

  private async checkServer(): Promise<SelfTestItem> {
    const started = Date.now();
    const url = `${witteriaApiBase()}/api/kiosks/${this.kiosk.identityNum()}/buttons`;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(HTTP_TIMEOUT_MS) });
      const ms = Date.now() - started;
      return res.ok
        ? { name: 'SERVER', result: 'PASS', ms }
        : { name: 'SERVER', result: 'FAIL', ms, message: `서버 응답 ${res.status}` };
    } catch (e) {
      return {
        name: 'SERVER',
        result: 'FAIL',
        ms: Date.now() - started,
        message: `서버 응답 없음 (${String(e).slice(0, 80)})`,
      };
    }
  }

  /** Walk the home menus in an invisible window; reload and resume after a broken screen. */
  private async checkMenu(bootstrap: BootstrapData): Promise<SelfTestItem> {
    const started = Date.now();
    let win: BrowserWindow | null = null;
    try {
      win = createSelfTestWindow(bootstrap);
      const reports: SelfTestMenuReport[] = [];
      let from = 0;
      for (let pass = 0; pass < MENU_MAX_PASSES; pass += 1) {
        if (pass > 0) win.webContents.reload();
        await waitForLoad(win, MENU_LOAD_TIMEOUT_MS);
        const report = (await withTimeout(
          win.webContents.executeJavaScript(
            `window.__kioskSelfTest ? window.__kioskSelfTest.runMenu(${from}) : null`,
            true,
          ),
          MENU_PASS_TIMEOUT_MS,
          '메뉴 점검 시간 초과',
        )) as (SelfTestMenuReport & { next?: number | null }) | null;
        if (!report) return menuItem(null, Date.now() - started, '점검용 화면이 준비되지 않음');
        reports.push(report);
        if (report.homeError || report.next == null) break;
        from = report.next;
      }
      return menuItem(mergeMenuReports(reports), Date.now() - started);
    } catch (e) {
      return menuItem(
        null,
        Date.now() - started,
        String(e instanceof Error ? e.message : e).slice(0, 120),
      );
    } finally {
      if (win && !win.isDestroyed()) win.destroy();
    }
  }

  /** Ask the touch-screen window for a frame, then send it to Digicon like a 혼자찍기 and discard the result. */
  private async checkCameraAndAr(): Promise<SelfTestItem[]> {
    const outcome = await new Promise<SelfTestCameraOutcome>((resolve) => {
      const timer = setTimeout(() => {
        this.cameraWaiter = null;
        resolve({ kind: 'failed', message: '터치 화면이 카메라 점검에 응답하지 않음' });
      }, CAMERA_WAIT_MS);
      this.cameraWaiter = (o) => {
        clearTimeout(timer);
        resolve(o);
      };
    });
    if (outcome.kind === 'skipped') {
      return [
        { name: 'CAMERA', result: 'SKIPPED', message: outcome.message },
        { name: 'AR', result: 'SKIPPED', message: '카메라 점검을 하지 못해 생략' },
      ];
    }
    if (outcome.kind === 'failed') {
      return [
        { name: 'CAMERA', result: 'FAIL', message: outcome.message },
        { name: 'AR', result: 'SKIPPED', message: '카메라 실패로 생략' },
      ];
    }
    const judged = cameraItem(outcome.cameraLabel, outcome.cameraMs, this.readState().camera);
    this.writeState({ camera: judged.memory });
    const camera = judged.item;
    if (!outcome.clothingKey) {
      return [camera, { name: 'AR', result: 'FAIL', message: '의상 목록이 비어 있음' }];
    }
    return [camera, await this.runAr(outcome)];
  }

  private async runAr(
    outcome: Extract<SelfTestCameraOutcome, { kind: 'captured' }>,
  ): Promise<SelfTestItem> {
    const started = Date.now();
    const file = join(tmpdir(), `kiosk-selftest-${randomUUID()}.jpg`);
    const outfit = outcome.clothingKey.split('|').pop() ?? outcome.clothingKey;
    const label = `${outfit}${outcome.backgroundId != null ? ` 배경${outcome.backgroundId}` : ''}`;
    try {
      writeFileSync(
        file,
        Buffer.from(outcome.dataUrl.replace(/^data:image\/\w+;base64,/, ''), 'base64'),
      );
      // The transport has no timeout of its own; never let one AR call hold the check.
      const result = await withTimeout(
        new ARImageTransport().generate({
          capturePath: file,
          clothingKey: outcome.clothingKey,
          styleKey: 'solo',
          sessionId: `selftest-${randomUUID()}`,
          backgroundId: outcome.backgroundId,
        }),
        AR_TIMEOUT_MS,
        'AR 응답 3분 넘게 없음',
      );
      const ms = Date.now() - started;
      return result.buffer.length > 0
        ? { name: 'AR', result: 'PASS', ms, message: label }
        : { name: 'AR', result: 'FAIL', ms, message: `${label} — 빈 결과` };
    } catch (e) {
      return {
        name: 'AR',
        result: 'FAIL',
        ms: Date.now() - started,
        message: `${label} — ${arFailureMessage(e)}`,
      };
    } finally {
      try {
        unlinkSync(file);
      } catch {
        /* already gone */
      }
    }
  }

  private checkHeight(): SelfTestItem | null {
    const rt = this.height.getRuntime();
    if (!rt.enabled) return null;
    if (rt.running && rt.calibrated) return { name: 'HEIGHT', result: 'PASS' };
    const why = !rt.running ? '키 측정 프로그램이 돌지 않음' : '바닥 보정값 없음';
    return {
      name: 'HEIGHT',
      result: 'FAIL',
      message: rt.lastError ? `${why} — ${rt.lastError.slice(0, 100)}` : why,
    };
  }

  /**
   * Venues with a card terminal (and office PCs testing payment): the payment
   * agent must answer `/health` on 127.0.0.1:8080 — built-in, or pm2 during the
   * migration. Retried for ~20 s so an embedded agent that is (re)starting is not
   * reported as down; the message says which case it is (paymentAgentProbe).
   */
  private async checkPayment(): Promise<SelfTestItem | null> {
    const cfg = this.kiosk.getConfig();
    if (isOfficePc(this.kiosk.identityCode())) {
      if (!cfg.testRigPayment) return null;
    } else if (!getKioskLocation((cfg.identityKioskId ?? cfg.kioskId) as KioskId).hasCardTerminal) {
      return null;
    }
    const started = Date.now();
    let probe = await probePaymentAgent();
    for (let i = 0; i < PAYMENT_RETRIES && probe.state === 'down'; i++) {
      await new Promise((r) => setTimeout(r, PAYMENT_RETRY_MS));
      probe = await probePaymentAgent();
    }
    return paymentSelfTestItem(probe, paymentAgentManager.status(), Date.now() - started);
  }

  private async report(
    items: SelfTestItem[],
    startedAt: number,
    finishedAt: number,
  ): Promise<void> {
    const url = `${witteriaApiBase()}/api/kiosks/${this.kiosk.identityNum()}/self-tests`;
    const body = JSON.stringify({
      trigger: 'BOOT',
      startedAt: isoLocal(startedAt),
      finishedAt: isoLocal(finishedAt),
      appVersion: app.getVersion(),
      channel: serverChannel(resolveUpdateChannel()),
      kioskCode: this.kiosk.identityCode().slice(0, 8),
      items,
    });
    for (let attempt = 1; attempt <= REPORT_RETRIES; attempt += 1) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json', ...this.health.signalHeaders() },
          body,
          signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
        });
        if (res.ok) {
          log.info('Self-test reported');
          return;
        }
        // 4xx = the server will not take it (e.g. an older server) — do not retry.
        if (res.status < 500) {
          log.warn('Self-test report rejected', { status: res.status });
          return;
        }
        throw new Error(`HTTP ${res.status}`);
      } catch (e) {
        log.warn('Self-test report not sent', { attempt, error: String(e) });
        if (attempt < REPORT_RETRIES) await new Promise((r) => setTimeout(r, REPORT_RETRY_MS));
      }
    }
  }

  private lastRunAt(): number | null {
    return this.readState().lastRunAt;
  }

  private markRun(at: number): void {
    this.writeState({ lastRunAt: at });
  }

  /** userData/health/self-test.json — when it last ran, and which camera this PC uses. */
  private readState(): { lastRunAt: number | null; camera: CameraMemory } {
    try {
      const raw = JSON.parse(readFileSync(this.stateFile, 'utf8')) as Record<string, unknown>;
      const cam = (raw['camera'] ?? {}) as Record<string, unknown>;
      const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
      return {
        lastRunAt: typeof raw['lastRunAt'] === 'number' ? raw['lastRunAt'] : null,
        camera: {
          usual: str(cam['usual']),
          candidate: str(cam['candidate']),
          candidateCount: typeof cam['candidateCount'] === 'number' ? cam['candidateCount'] : 0,
        },
      };
    } catch {
      return { lastRunAt: null, camera: EMPTY_CAMERA_MEMORY };
    }
  }

  private writeState(patch: Partial<{ lastRunAt: number | null; camera: CameraMemory }>): void {
    try {
      mkdirSync(join(this.stateFile, '..'), { recursive: true });
      writeFileSync(this.stateFile, JSON.stringify({ ...this.readState(), ...patch }));
    } catch (e) {
      log.warn('Could not write self-test state', { error: String(e) });
    }
  }
}

function waitForLoad(win: BrowserWindow, timeoutMs: number): Promise<void> {
  return withTimeout(
    new Promise<void>((resolve) => {
      if (!win.webContents.isLoading()) {
        // Already loaded (or not started): wait for the next finish only if loading.
        win.webContents.once('did-finish-load', () => resolve());
        setTimeout(() => {
          if (!win.isDestroyed() && !win.webContents.isLoading()) resolve();
        }, 1_000);
        return;
      }
      win.webContents.once('did-finish-load', () => resolve());
    }),
    timeoutMs,
    '점검용 화면 로딩 시간 초과',
  );
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: NodeJS.Timeout;
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}
