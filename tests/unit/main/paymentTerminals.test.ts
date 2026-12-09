import { describe, expect, it } from 'vitest';
import {
  BETA_TEST_TERMINAL_ID,
  PAYMENT_TERMINAL_IDS,
  paymentTerminalIdFor,
} from '@main/core/paymentTerminals';
import { getKioskLocation } from '@shared/config/kioskLocations';

describe('PAYMENT_TERMINAL_IDS', () => {
  it('has a slot for every card-terminal site and nothing else', () => {
    for (const site of Object.keys(PAYMENT_TERMINAL_IDS)) {
      expect(getKioskLocation(site).code, site).toBe(site);
      expect(getKioskLocation(site).hasCardTerminal, site).toBe(true);
    }
  });

  it('never gives two kiosks the same terminal ID', () => {
    const ids = Object.values(PAYMENT_TERMINAL_IDS).map((v) => v.trim()).filter(Boolean);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('treats unknown sites and empty slots as "no ID"', () => {
    expect(paymentTerminalIdFor(undefined)).toBeUndefined();
    expect(paymentTerminalIdFor('W001')).toBeUndefined();
    expect(paymentTerminalIdFor('W999')).toBeUndefined();
  });

  it('제주 airport and terminal have their own terminals (2026-12-09)', () => {
    expect(paymentTerminalIdFor('W008')).toBe('7804097006');
    expect(paymentTerminalIdFor('W009')).toBe('7804097009');
  });

  it('beta builds use the one test terminal on every site; production never does', () => {
    expect(paymentTerminalIdFor('W008', { beta: true })).toBe(BETA_TEST_TERMINAL_ID);
    expect(paymentTerminalIdFor('W003', { beta: true })).toBe(BETA_TEST_TERMINAL_ID);
    expect(paymentTerminalIdFor('W008', { beta: false })).toBe(
      PAYMENT_TERMINAL_IDS['W008']?.trim() || undefined,
    );
  });
});
