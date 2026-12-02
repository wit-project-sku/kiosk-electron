/**
 * Whether THIS machine runs the embedded card-payment agent (PaymentAgentManager).
 *
 * Kiosks used to run the payment agent as a separate program on 127.0.0.1:8080.
 * The app can run the same agent itself, but two agents would fight for the
 * port, so the switch is made one PC at a time: a venue runs the embedded agent
 * only when its kiosk-config.json says `"paymentAgent": "embedded"` (default
 * `external` = leave payment to the separate program, exactly as before). The
 * terminal id is per PC (`paymentTerminalId`), so it lives in kiosk-config.json —
 * the installer's `.env` is shared by every kiosk (and is public).
 *
 * Office PCs (W006/W007/W010) run it only with `testRigPayment: true`.
 */

export type PaymentAgentMode = 'embedded' | 'external';

export type PaymentAgentSkipReason =
  | 'no-card-terminal'
  | 'office-pc'
  | 'external-mode'
  | 'no-terminal-id';

export type PaymentAgentPlan =
  | { run: true; terminalId: string }
  | { run: false; reason: PaymentAgentSkipReason };

export interface PaymentAgentPlanInput {
  /** The (preview) site has a TL-3800 — kioskLocations.hasCardTerminal. */
  hasCardTerminal: boolean;
  /** The machine's identity is an office PC (isOfficePc). */
  officePc: boolean;
  /** Office PC only: run the agent for the preview site. */
  testRigPayment: boolean;
  mode: PaymentAgentMode;
  terminalId: string | undefined;
}

/** Anything but an explicit "embedded" keeps the separate program (the safe default). */
export function parsePaymentAgentMode(value: unknown): PaymentAgentMode {
  return typeof value === 'string' && value.trim().toLowerCase() === 'embedded'
    ? 'embedded'
    : 'external';
}

export function resolvePaymentAgentPlan(input: PaymentAgentPlanInput): PaymentAgentPlan {
  if (input.officePc) {
    if (!input.testRigPayment) return { run: false, reason: 'office-pc' };
  } else {
    if (!input.hasCardTerminal) return { run: false, reason: 'no-card-terminal' };
    if (input.mode !== 'embedded') return { run: false, reason: 'external-mode' };
  }
  const terminalId = input.terminalId?.trim();
  // Without an id the agent fails its config check and respawns forever — don't start it.
  if (!terminalId) return { run: false, reason: 'no-terminal-id' };
  return { run: true, terminalId };
}
