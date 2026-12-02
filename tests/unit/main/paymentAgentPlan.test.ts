import { describe, expect, it } from 'vitest';
import {
  parsePaymentAgentMode,
  resolvePaymentAgentPlan,
  type PaymentAgentPlanInput,
} from '@main/core/paymentAgentPlan';

const venue = (over: Partial<PaymentAgentPlanInput> = {}): PaymentAgentPlanInput => ({
  hasCardTerminal: true,
  officePc: false,
  testRigPayment: false,
  mode: 'embedded',
  terminalId: '0000000001',
  ...over,
});

describe('payment agent plan', () => {
  it('only an explicit "embedded" switches a PC over', () => {
    expect(parsePaymentAgentMode('embedded')).toBe('embedded');
    expect(parsePaymentAgentMode(' Embedded ')).toBe('embedded');
    for (const v of [undefined, null, '', 'external', 'on', true, 1, 'embeded']) {
      expect(parsePaymentAgentMode(v)).toBe('external');
    }
  });

  it('a switched card-terminal venue runs it with its terminal id', () => {
    expect(resolvePaymentAgentPlan(venue({ terminalId: ' 0000000001 ' }))).toEqual({
      run: true,
      terminalId: '0000000001',
    });
  });

  it('a venue not switched keeps the separate program (no behaviour change on update)', () => {
    expect(resolvePaymentAgentPlan(venue({ mode: 'external' }))).toEqual({
      run: false,
      reason: 'external-mode',
    });
  });

  it('never runs where there is no card terminal, even if switched', () => {
    expect(resolvePaymentAgentPlan(venue({ hasCardTerminal: false }))).toEqual({
      run: false,
      reason: 'no-card-terminal',
    });
  });

  it('does not start without a terminal id (it would fail config and respawn forever)', () => {
    for (const terminalId of [undefined, '', '   ']) {
      expect(resolvePaymentAgentPlan(venue({ terminalId }))).toEqual({
        run: false,
        reason: 'no-terminal-id',
      });
    }
  });

  it('office PCs run it only with testRigPayment, whatever the preview site', () => {
    expect(resolvePaymentAgentPlan(venue({ officePc: true }))).toEqual({
      run: false,
      reason: 'office-pc',
    });
    expect(
      resolvePaymentAgentPlan(
        venue({ officePc: true, testRigPayment: true, hasCardTerminal: false, mode: 'external' }),
      ),
    ).toEqual({ run: true, terminalId: '0000000001' });
  });
});
