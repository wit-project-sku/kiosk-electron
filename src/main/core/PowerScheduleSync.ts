/**
 * Keeps the PC's power schedule (PowerManager) in line with the admin web's
 * 운영 시간 — GET /api/kiosks/{num}/power-schedule (see powerSchedule.ts).
 *
 * - At launch the last schedule the server gave is applied straight away (cached
 *   in userData/health/power-schedule.json), so an offline boot keeps it.
 * - Then the server is asked, and again every CHECK_MS. Task Scheduler is
 *   re-provisioned only when the answer differs — not every half hour.
 * - A failed request changes nothing. `data: null` (hours removed) goes back to
 *   PowerManager's built-in schedule.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { app } from 'electron';
import { witteriaApiBase } from './apiBase';
import { createLogger } from './logger';
import { setupKioskPower } from './PowerManager';
import { describePlan, planFromServer, samePlan, type PowerPlan } from './powerSchedule';

const log = createLogger('power-schedule');

const FIRST_CHECK_MS = 30_000;
const CHECK_MS = 30 * 60_000;
const FETCH_TIMEOUT_MS = 15_000;

export interface PowerScheduleKiosk {
  /** W code — PowerManager's built-in per-site schedule. */
  identityCode(): string;
  /** Server kiosk id. */
  identityNum(): number;
}

export class PowerScheduleSync {
  private readonly file = join(app.getPath('userData'), 'health', 'power-schedule.json');
  private timer: NodeJS.Timeout | null = null;
  private current: PowerPlan | null = null;

  constructor(private readonly kiosk: PowerScheduleKiosk) {}

  start(): void {
    if (this.timer) return;
    this.current = this.readCache();
    void setupKioskPower(this.kiosk.identityCode(), this.current);
    // Development builds never touch Task Scheduler (PowerManager), nothing to keep in line.
    if (process.platform !== 'win32' || !app.isPackaged) return;
    this.timer = setTimeout(() => void this.tick(), FIRST_CHECK_MS);
    this.timer.unref?.();
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private async tick(): Promise<void> {
    try {
      await this.check();
    } finally {
      this.timer = setTimeout(() => void this.tick(), CHECK_MS);
      this.timer.unref?.();
    }
  }

  private async check(): Promise<void> {
    const url = `${witteriaApiBase()}/api/kiosks/${this.kiosk.identityNum()}/power-schedule`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    let plan: PowerPlan | null;
    try {
      const res = await fetch(url, { signal: controller.signal });
      // An older server has no such path (404 without a body we know) — keep what we have.
      if (!res.ok) {
        log.debug('Power schedule not available', { status: res.status });
        return;
      }
      const body = (await res.json()) as { data?: unknown };
      plan = planFromServer(body?.data ?? null);
    } catch (e) {
      log.debug('Power schedule request failed; keeping the current one', { error: String(e) });
      return;
    } finally {
      clearTimeout(timeout);
    }
    if (samePlan(plan, this.current)) return;
    log.info('Power schedule changed in the admin web', {
      from: describePlan(this.current),
      to: describePlan(plan),
    });
    this.current = plan;
    this.writeCache(plan);
    await setupKioskPower(this.kiosk.identityCode(), plan);
  }

  private readCache(): PowerPlan | null {
    try {
      return planFromServer(JSON.parse(readFileSync(this.file, 'utf8')));
    } catch {
      return null;
    }
  }

  private writeCache(plan: PowerPlan | null): void {
    try {
      mkdirSync(join(this.file, '..'), { recursive: true });
      // Stored in the server's shape so readCache() goes through the same check.
      const data =
        plan == null
          ? null
          : plan.kind === 'reboot'
            ? { mode: 'REBOOT', offAt: plan.at, onAt: plan.at }
            : { mode: 'SHUTDOWN', offAt: plan.off, onAt: plan.on };
      writeFileSync(this.file, JSON.stringify(data));
    } catch (e) {
      log.warn('Could not save the power schedule', { error: String(e) });
    }
  }
}
