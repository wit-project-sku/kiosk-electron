/**
 * PC 전원 일정 — what the server says (admin web '키오스크 상태' 운영 시간) turned
 * into what PowerManager registers in Task Scheduler. Pure, so it is unit-tested.
 *
 * Server: GET /api/kiosks/{num}/power-schedule (admin-be KioskPowerScheduleResponse)
 *   data = { mode: 'REBOOT' | 'SHUTDOWN', offAt: 'HH:mm', onAt: 'HH:mm' } or null
 *   REBOOT   — restart every day at offAt (an always-on venue's nightly restart)
 *   SHUTDOWN — power off at offAt; the BIOS RTC alarm powers it on at onAt
 * null = no hours set → PowerManager keeps its built-in per-site schedule.
 */

import { isStageApiBase } from '@shared/config/testRig';

export type PowerPlan = { kind: 'reboot'; at: string } | { kind: 'cycle'; off: string; on: string };

/**
 * Power provisioning (scheduled reboot / 종료·시작 and login auto-start) is for
 * PRODUCTION kiosks only. A machine on a stage server is a test or office PC with
 * someone working on it — a scheduled shutdown or reboot cuts their session, and
 * auto-start puts the kiosk over their desktop at every login (user decision
 * 2026-12-03). On stage the app removes what it provisioned instead.
 */
export function skipsPowerProvisioning(apiBase: string): boolean {
  return isStageApiBase(apiBase);
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** The `data` of the power-schedule response → a plan, or null when absent or malformed. */
export function planFromServer(data: unknown): PowerPlan | null {
  if (!data || typeof data !== 'object') return null;
  const { mode, offAt, onAt } = data as Record<string, unknown>;
  if (typeof offAt !== 'string' || !HHMM.test(offAt)) return null;
  if (mode === 'REBOOT') return { kind: 'reboot', at: offAt };
  if (mode === 'SHUTDOWN' && typeof onAt === 'string' && HHMM.test(onAt) && onAt !== offAt) {
    return { kind: 'cycle', off: offAt, on: onAt };
  }
  return null;
}

export function samePlan(a: PowerPlan | null, b: PowerPlan | null): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** One line for logs and the cache file. */
export function describePlan(p: PowerPlan | null): string {
  if (!p) return 'built-in default';
  return p.kind === 'reboot' ? `reboot ${p.at}` : `off ${p.off} / on ${p.on}`;
}
