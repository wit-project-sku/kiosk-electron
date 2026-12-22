import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@main/core/logger', () => ({
  createLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));

const {
  MAINTENANCE_MS,
  maintenancePaused,
  onMaintenanceChange,
  resetMaintenanceForTest,
  toggleMaintenance,
} = await import('@main/windows/maintenance');

describe('maintenance pause (원격 작업용 점검 모드)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetMaintenanceForTest();
  });
  afterEach(() => {
    resetMaintenanceForTest();
    vi.useRealTimers();
  });

  it('the shortcut pauses, and the kiosk comes back by itself after 15 minutes', () => {
    const seen: boolean[] = [];
    onMaintenanceChange((p) => seen.push(p));
    expect(toggleMaintenance()).toBe(true);
    expect(maintenancePaused()).toBe(true);
    vi.advanceTimersByTime(MAINTENANCE_MS);
    expect(maintenancePaused()).toBe(false);
    expect(seen).toEqual([true, false]);
  });

  it('pressing it again brings the kiosk back at once', () => {
    const seen: boolean[] = [];
    onMaintenanceChange((p) => seen.push(p));
    toggleMaintenance();
    vi.advanceTimersByTime(60_000);
    expect(toggleMaintenance()).toBe(false);
    vi.advanceTimersByTime(MAINTENANCE_MS);
    expect(seen).toEqual([true, false]); // no second 'back' when the timer would have fired
  });
});
