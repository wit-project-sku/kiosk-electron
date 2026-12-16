/**
 * The office's TL-3800 test terminals, for BETA channel builds only (dev branch →
 * release-beta).
 *
 * The office has two beta kiosks, each with its own TL-3800, and a beta build
 * cannot tell which machine it is on — so 지점 설정 asks once and stores the pick
 * per machine (kiosk-config.json `betaTerminalId`, beta's own data folder). A
 * beta machine that never picked uses the first one, the terminal beta used
 * before there were two (2026-12-10).
 *
 * Production and the other lanes never read this: they use the per-site
 * PAYMENT_TERMINAL_IDS table (main/core/paymentTerminals.ts).
 */
export const BETA_TERMINAL_IDS = ['7804097003', '7804097004'] as const;

export type BetaTerminalId = (typeof BETA_TERMINAL_IDS)[number];

/** The terminal a beta machine uses until someone picks one in 지점 설정. */
export const DEFAULT_BETA_TERMINAL_ID: BetaTerminalId = BETA_TERMINAL_IDS[0];

export function isBetaTerminalId(value: unknown): value is BetaTerminalId {
  return typeof value === 'string' && (BETA_TERMINAL_IDS as readonly string[]).includes(value.trim());
}

/** This machine's beta terminal: its stored pick if it is one of the two, else the default. */
export function betaTerminalIdFor(stored: unknown): BetaTerminalId {
  return isBetaTerminalId(stored) ? (String(stored).trim() as BetaTerminalId) : DEFAULT_BETA_TERMINAL_ID;
}
