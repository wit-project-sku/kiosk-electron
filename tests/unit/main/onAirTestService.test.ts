import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ON_AIR_IDLE_MS, OnAirTestService } from '@main/services/onAir/OnAirTestService';

vi.mock('electron-log', () => ({ default: { info: vi.fn() } }));

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('OnAirTestService', () => {
  it('never opens where the test is not allowed', () => {
    const service = new OnAirTestService(() => false);
    expect(service.act({ type: 'open' }).phase).toBe('off');
  });

  it('goes notice → countdown → live, and tells every listener', () => {
    const service = new OnAirTestService(() => true);
    const phases: string[] = [];
    service.subscribe((s) => phases.push(s.phase));
    service.act({ type: 'open' });
    expect(service.act({ type: 'scene', scene: 'celebrate1' }).scene).toBeNull();
    service.act({ type: 'start' });
    vi.advanceTimersByTime(9_999);
    expect(service.getState().phase).toBe('countdown');
    vi.advanceTimersByTime(1);
    expect(phases).toEqual(['notice', 'countdown', 'live']);
  });

  it('keeps the count running while a scene is chosen', () => {
    const service = new OnAirTestService(() => true);
    service.act({ type: 'open' });
    service.act({ type: 'start' });
    vi.advanceTimersByTime(4_000);
    service.act({ type: 'scene', scene: 'confession' });
    vi.advanceTimersByTime(6_000);
    expect(service.getState()).toMatchObject({ phase: 'live', scene: 'confession' });
  });

  it('counts hearts on 고백 타임 only, from zero each time it opens', () => {
    const service = new OnAirTestService(() => true);
    service.act({ type: 'open' });
    service.act({ type: 'start' });
    service.act({ type: 'scene', scene: 'celebrate2' });
    expect(service.act({ type: 'heart' }).hearts).toBe(0);
    service.act({ type: 'scene', scene: 'confession' });
    service.act({ type: 'heart' });
    expect(service.act({ type: 'heart' }).hearts).toBe(2);
    // Choosing the scene already showing changes nothing.
    expect(service.act({ type: 'scene', scene: 'confession' }).hearts).toBe(2);
    service.act({ type: 'scene', scene: null });
    expect(service.act({ type: 'scene', scene: 'confession' }).hearts).toBe(0);
  });

  it('closes by itself when nobody touches it, and a closed count stays closed', () => {
    const service = new OnAirTestService(() => true);
    service.act({ type: 'open' });
    vi.advanceTimersByTime(ON_AIR_IDLE_MS);
    expect(service.getState().phase).toBe('off');
    service.act({ type: 'open' });
    service.act({ type: 'start' });
    service.act({ type: 'close' });
    vi.advanceTimersByTime(20_000);
    expect(service.getState().phase).toBe('off');
  });
});
