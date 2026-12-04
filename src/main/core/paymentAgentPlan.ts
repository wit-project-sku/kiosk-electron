/**
 * Whether THIS machine runs the embedded card-payment agent (PaymentAgentManager).
 *
 * Every kiosk with a TL-3800 card terminal runs it — decided by the machine's
 * OWN site (identity), never a preview site. Office PCs (W006/W007/W010) run it
 * only with `testRigPayment: true`. Where the old pm2 agent still holds 8080 the
 * supervisor stands by and takes over once pm2 is removed, so there is no
 * per-PC switch. The terminal ID is resolved by the supervisor itself (it waits,
 * not crash-loops, when none is recorded) — see core/paymentTerminals.ts.
 */

export type PaymentAgentSkipReason = 'no-card-terminal' | 'office-pc' | 'no-terminal-id';

export type PaymentAgentPlan =
  | { run: true }
  | { run: false; reason: 'no-card-terminal' | 'office-pc' };

export interface PaymentAgentPlanInput {
  /** The machine's OWN site has a TL-3800 — kioskLocations.hasCardTerminal. */
  hasCardTerminal: boolean;
  /** The machine's identity is an office PC (isOfficePc). */
  officePc: boolean;
  /** Office PC only: run the agent (test terminal). */
  testRigPayment: boolean;
}

export function resolvePaymentAgentPlan(input: PaymentAgentPlanInput): PaymentAgentPlan {
  if (input.officePc) {
    return input.testRigPayment ? { run: true } : { run: false, reason: 'office-pc' };
  }
  return input.hasCardTerminal ? { run: true } : { run: false, reason: 'no-card-terminal' };
}
