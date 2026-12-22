import { describe, expect, it } from 'vitest';
import {
  HandGate,
  type HandGateConfig,
  type HandGateStep,
  type HandObservation,
} from '@layouts/fillme/handGate';
import { FILLME_HAND_GATE } from '@layouts/fillme/handGateConfig';

const CFG: HandGateConfig = {
  enabled: true,
  stableMs: 500,
  lostGraceMs: 400,
  modelWaitMs: 8000,
  noHandFallbackMs: 20000,
  hintAfterMs: 6000,
};
const TIMING = { prepareMs: 3000, countdownMs: 3000 };

const HAND: HandObservation = { status: 'ready', present: true };
const EMPTY: HandObservation = { status: 'ready', present: false };
const LOADING: HandObservation = { status: 'loading', present: false };
const FAILED: HandObservation = { status: 'failed', present: false };

/** Feed `obs` every 100 ms from `from` to `to` (inclusive); return the last step and all events. */
function run(gate: HandGate, from: number, to: number, obs: HandObservation | null) {
  let last: HandGateStep | null = null;
  const events: string[] = [];
  for (let t = from; t <= to; t += 100) {
    last = gate.update(t, obs);
    events.push(...last.events);
  }
  return { last: last!, events };
}

describe('HandGate — hand mode', () => {
  it('waits while no hand is seen', () => {
    const gate = new HandGate(CFG, TIMING, 0);
    const { last, events } = run(gate, 0, 5000, EMPTY);
    expect(last.view).toEqual({ kind: 'waiting', mode: 'hand', hint: 'none' });
    expect(events).toEqual([]);
  });

  it('starts the countdown once the hand has stayed stableMs', () => {
    const gate = new HandGate(CFG, TIMING, 0);
    run(gate, 0, 1000, EMPTY);
    expect(gate.update(1100, HAND).view.kind).toBe('waiting');
    expect(gate.update(1400, HAND).view.kind).toBe('waiting');
    const step = gate.update(1600, HAND);
    expect(step.events).toContain('countdown');
    expect(step.view).toEqual({ kind: 'countdown', mode: 'hand', count: 3 });
  });

  it('a hand that flickers out before stableMs does not start the countdown', () => {
    const gate = new HandGate(CFG, TIMING, 0);
    gate.update(0, HAND);
    gate.update(300, HAND);
    gate.update(400, EMPTY);
    expect(gate.update(600, HAND).view.kind).toBe('waiting');
    expect(gate.update(900, HAND).view.kind).toBe('waiting');
    expect(gate.update(1100, HAND).view.kind).toBe('countdown');
  });

  it('fires after the countdown while the hand stays', () => {
    const gate = new HandGate(CFG, TIMING, 0);
    run(gate, 0, 500, HAND); // countdown starts at 500
    expect(gate.update(1600, HAND).view).toMatchObject({ kind: 'countdown', count: 2 });
    expect(gate.update(3400, HAND).view).toMatchObject({ kind: 'countdown', count: 1 });
    const step = gate.update(3500, HAND);
    expect(step.view).toEqual({ kind: 'fire', mode: 'hand', reason: 'hand' });
    expect(step.events).toEqual(['fire']);
    // stays fired
    expect(gate.update(9000, EMPTY).view.kind).toBe('fire');
  });

  it('tolerates a short drop-out during the countdown', () => {
    const gate = new HandGate(CFG, TIMING, 0);
    run(gate, 0, 500, HAND);
    gate.update(1000, EMPTY);
    gate.update(1300, EMPTY); // 300 ms < lostGraceMs
    expect(gate.update(1400, HAND).view.kind).toBe('countdown');
    expect(gate.update(3500, HAND).view.kind).toBe('fire');
  });

  it('cancels the countdown when the hand leaves, then waits for it again', () => {
    const gate = new HandGate(CFG, TIMING, 0);
    run(gate, 0, 500, HAND);
    gate.update(1000, EMPTY);
    const step = gate.update(1400, EMPTY);
    expect(step.events).toContain('cancel');
    expect(step.view).toEqual({ kind: 'waiting', mode: 'hand', hint: 'lost' });
    expect(gate.cancelCount).toBe(1);
    // the old countdown does not fire on its own
    expect(run(gate, 1500, 5000, EMPTY).last.view.kind).toBe('waiting');
    // hand back → a fresh, full countdown
    gate.update(5100, HAND);
    expect(gate.update(5600, HAND).view).toMatchObject({ kind: 'countdown', count: 3 });
    expect(gate.update(8500, HAND).view.kind).toBe('countdown');
    expect(gate.update(8600, HAND).view).toMatchObject({ kind: 'fire', reason: 'hand' });
  });

  it('shows the slow hint after hintAfterMs of waiting', () => {
    const gate = new HandGate(CFG, TIMING, 0);
    expect(gate.update(5900, EMPTY).view).toMatchObject({ hint: 'none' });
    expect(gate.update(6000, EMPTY).view).toMatchObject({ hint: 'slow' });
  });
});

describe('HandGate — fallbacks', () => {
  it('no hand for noHandFallbackMs → timed countdown that ignores the hand', () => {
    const gate = new HandGate(CFG, TIMING, 0);
    const { last, events } = run(gate, 0, 20000, EMPTY);
    expect(events).toEqual(['fallback']);
    expect(last.view).toEqual({ kind: 'countdown', mode: 'timer', count: 3 });
    expect(gate.currentReason).toBe('no-hand-timeout');
    expect(gate.update(22000, EMPTY).view.kind).toBe('countdown');
    expect(gate.update(23000, EMPTY).view).toEqual({
      kind: 'fire',
      mode: 'timer',
      reason: 'no-hand-timeout',
    });
  });

  it('noHandFallbackMs = null keeps waiting forever', () => {
    const gate = new HandGate({ ...CFG, noHandFallbackMs: null }, TIMING, 0);
    expect(run(gate, 0, 120000, EMPTY).last.view).toMatchObject({ kind: 'waiting', mode: 'hand' });
  });

  it('a model that fails at once → the old prepare + countdown', () => {
    const gate = new HandGate(CFG, TIMING, 0);
    const step = gate.update(200, FAILED);
    expect(step.events).toEqual(['fallback']);
    expect(gate.currentReason).toBe('model-unavailable');
    expect(step.view).toMatchObject({ kind: 'waiting', mode: 'timer', hint: 'none' });
    expect(gate.update(2900, null).view.kind).toBe('waiting');
    expect(gate.update(3000, null).view).toMatchObject({ kind: 'countdown', count: 3 });
    expect(gate.update(6000, null).view).toMatchObject({
      kind: 'fire',
      reason: 'model-unavailable',
    });
  });

  it('a model that never becomes ready → timed countdown after modelWaitMs', () => {
    const gate = new HandGate(CFG, TIMING, 0);
    expect(run(gate, 0, 7900, LOADING).last.view).toMatchObject({ kind: 'waiting', mode: 'hand' });
    const step = gate.update(8000, LOADING);
    expect(step.events).toEqual(['fallback']);
    expect(gate.currentReason).toBe('model-timeout');
    expect(step.view).toMatchObject({ kind: 'countdown', mode: 'timer' });
    expect(gate.update(11000, LOADING).view.kind).toBe('fire');
  });

  it('a null observation (no watcher yet) counts as loading', () => {
    const gate = new HandGate(CFG, TIMING, 0);
    expect(gate.update(8000, null).events).toEqual(['fallback']);
  });

  it('a model that was ready and briefly reports loading is treated as no hand, not a fallback', () => {
    const gate = new HandGate(CFG, TIMING, 0);
    gate.update(0, EMPTY);
    expect(gate.update(9000, LOADING).view).toMatchObject({ kind: 'waiting', mode: 'hand' });
  });

  it('enabled = false is the old timer: prepare, then countdown, then fire', () => {
    const gate = new HandGate({ ...CFG, enabled: false }, TIMING, 1000);
    expect(gate.currentReason).toBe('disabled');
    expect(gate.update(3900, HAND).view).toMatchObject({ kind: 'waiting', mode: 'timer' });
    expect(gate.update(4000, EMPTY).view).toMatchObject({ kind: 'countdown', count: 3 });
    expect(gate.update(7000, EMPTY).view).toMatchObject({ kind: 'fire', reason: 'disabled' });
  });
});

describe('FILLME_HAND_GATE defaults', () => {
  it('match the agreed behaviour (≈0.5 s stable, 20 s timed fallback, change assist off)', () => {
    expect(FILLME_HAND_GATE.enabled).toBe(true);
    expect(FILLME_HAND_GATE.stableMs).toBe(500);
    expect(FILLME_HAND_GATE.noHandFallbackMs).toBe(20000);
    expect(FILLME_HAND_GATE.changeAssist.enabled).toBe(false);
    expect(FILLME_HAND_GATE.hintAfterMs).toBeLessThan(FILLME_HAND_GATE.noHandFallbackMs!);
  });
});
