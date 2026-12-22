import { describe, expect, it } from 'vitest';
import {
  describePlan,
  planFromServer,
  samePlan,
  skipsPowerProvisioning,
} from '@main/core/powerSchedule';

describe('power provisioning is production-only', () => {
  it('a stage server skips it', () => {
    expect(skipsPowerProvisioning('https://api-stage-v3.witmarket.net')).toBe(true);
    expect(skipsPowerProvisioning('https://api-stage-v3.witteria.com')).toBe(true);
  });

  it('a production server, or an unparseable base, keeps it', () => {
    expect(skipsPowerProvisioning('https://api-v3.witmarket.net')).toBe(false);
    expect(skipsPowerProvisioning('https://api.backstage-tools.example')).toBe(false);
    expect(skipsPowerProvisioning('')).toBe(false);
  });
});

describe('power schedule from the admin web 운영 시간', () => {
  it('REBOOT → a daily restart at offAt', () => {
    expect(planFromServer({ mode: 'REBOOT', offAt: '02:00', onAt: '02:05' })).toEqual({
      kind: 'reboot',
      at: '02:00',
    });
  });

  it('SHUTDOWN → off at offAt, on (BIOS) at onAt', () => {
    expect(planFromServer({ mode: 'SHUTDOWN', offAt: '22:00', onAt: '09:00' })).toEqual({
      kind: 'cycle',
      off: '22:00',
      on: '09:00',
    });
  });

  it('nothing usable → null, so PowerManager keeps its built-in schedule', () => {
    expect(planFromServer(null)).toBeNull();
    expect(planFromServer({ mode: 'SHUTDOWN', offAt: '22:00' })).toBeNull();
    expect(planFromServer({ mode: 'SHUTDOWN', offAt: '22:00', onAt: '22:00' })).toBeNull();
    expect(planFromServer({ mode: 'REBOOT', offAt: '24:00', onAt: '00:05' })).toBeNull();
    expect(planFromServer({ mode: 'NAP', offAt: '22:00', onAt: '08:00' })).toBeNull();
    // A time that could reach schtasks /st or a PowerShell string must be plain HH:mm.
    expect(planFromServer({ mode: 'REBOOT', offAt: "02:00'; rm" })).toBeNull();
  });

  it('only a different answer counts as a change', () => {
    const a = planFromServer({ mode: 'SHUTDOWN', offAt: '22:00', onAt: '08:00' });
    const b = planFromServer({ mode: 'SHUTDOWN', offAt: '22:00', onAt: '08:00' });
    expect(samePlan(a, b)).toBe(true);
    expect(samePlan(a, null)).toBe(false);
    expect(describePlan(a)).toBe('off 22:00 / on 08:00');
    expect(describePlan(null)).toBe('built-in default');
  });
});
