import { describe, expect, it } from 'vitest';
import { resolvePaymentAgentPlan, type PaymentAgentPlanInput } from '@main/core/paymentAgentPlan';

const venue = (over: Partial<PaymentAgentPlanInput> = {}): PaymentAgentPlanInput => ({
  hasCardTerminal: true,
  officePc: false,
  testRigPayment: false,
  ...over,
});

describe('payment agent plan', () => {
  it('a card-terminal venue runs it (no per-PC switch; pm2 coexistence is the port guard)', () => {
    expect(resolvePaymentAgentPlan(venue())).toEqual({ run: true });
  });

  it('never runs where there is no card terminal', () => {
    expect(resolvePaymentAgentPlan(venue({ hasCardTerminal: false }))).toEqual({
      run: false,
      reason: 'no-card-terminal',
    });
  });

  it('office PCs run it only with testRigPayment, whatever the site', () => {
    expect(resolvePaymentAgentPlan(venue({ officePc: true }))).toEqual({
      run: false,
      reason: 'office-pc',
    });
    expect(
      resolvePaymentAgentPlan(
        venue({ officePc: true, testRigPayment: true, hasCardTerminal: false }),
      ),
    ).toEqual({ run: true });
  });
});
