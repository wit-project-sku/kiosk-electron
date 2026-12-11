import { DEFAULT_BETA_TERMINAL_ID, betaTerminalIdFor } from '@shared/config/betaPaymentTerminals';

/**
 * TL-3800 card-terminal ID (단말기 ID) of every card-terminal kiosk, by site.
 *
 * The embedded payment agent (PaymentAgentManager) sends this ID in every
 * packet to the terminal and in every report to the central server, so each
 * kiosk MUST use its own. The app knows which site it is from 지점 설정
 * (kiosk-config.json `kioskId`) and looks its ID up here — one installer for
 * the whole fleet, nothing to set per machine.
 *
 * Keyed by the machine's OWN site (identityKioskId), never a preview site.
 * An empty value = the agent does not start on that kiosk (the log says so).
 *
 * Replaced a terminal? Change its ID here and ship a release. For a one-off
 * fix on a single machine before a release, `paymentTerminalId` in that
 * kiosk's kiosk-config.json (provision-payment.ps1) overrides this table.
 */
export const PAYMENT_TERMINAL_IDS: Readonly<Record<string, string>> = {
  W003: '', // 남인사광장
  W004: '', // 오산시 오색시장
  W005: '', // 화성휴게소
  W008: '7804097006', // 제주국제공항
  W009: '7804097009', // 제주국제여객터미널
  W011: '', // 세계자연유산본부
  W012: '', // 롯데월드몰
  W013: '', // 롯데백화점 청량리점
  W014: '', // 롯데백화점 건대스타시티점
  W015: '', // 롯데시네마 홍대입구점
};

/**
 * BETA builds only: the test terminal a beta kiosk uses when it has not picked
 * one of the office's two (BETA_TERMINAL_IDS, 지점 설정). Production builds never
 * read this — they use PAYMENT_TERMINAL_IDS.
 */
export const BETA_TEST_TERMINAL_ID: string = DEFAULT_BETA_TERMINAL_ID;

/**
 * The terminal ID for this kiosk, or undefined when none is recorded.
 * Beta build → the machine's pick of the office's two test terminals
 * (`betaChoice`, kiosk-config.json betaTerminalId — beta channel only), else
 * BETA_TEST_TERMINAL_ID; otherwise the site's table entry.
 */
export function paymentTerminalIdFor(
  siteId: string | undefined,
  opts: { beta?: boolean; betaChoice?: string } = {},
): string | undefined {
  if (opts.beta) return betaTerminalIdFor(opts.betaChoice);
  if (!siteId) return undefined;
  return PAYMENT_TERMINAL_IDS[siteId]?.trim() || undefined;
}
