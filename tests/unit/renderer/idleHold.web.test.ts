import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startInactivityTimer } from '@renderer/hooks/useInactivityReset';
import { selectIdleHeld, useIdleHold, whileHeld } from '@renderer/store/idleHoldStore';

const TWO_MINUTES = 120_000;
const held = (): boolean => selectIdleHeld(useIdleHold.getState());

/**
 * What useKioskController does with the two: the reset timer runs only while
 * nothing holds it (`enabled: !held`), and is restarted from zero on release —
 * the same subscribe/restart the React effect performs on an `enabled` change.
 */
function idleResetUnlessHeld(target: EventTarget, onIdle: () => void): () => void {
  let stop: (() => void) | null = null;
  const sync = (): void => {
    if (held()) {
      stop?.();
      stop = null;
    } else if (!stop) {
      stop = startInactivityTimer(target, TWO_MINUTES, onIdle);
    }
  };
  sync();
  const unsubscribe = useIdleHold.subscribe(sync);
  return () => {
    unsubscribe();
    stop?.();
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  useIdleHold.setState({ holds: {} });
});
afterEach(() => vi.useRealTimers());

describe('startInactivityTimer', () => {
  it('fires once the timeout passes with no activity, and re-arms on activity', () => {
    const target = new EventTarget();
    const onIdle = vi.fn();
    const stop = startInactivityTimer(target, TWO_MINUTES, onIdle);

    vi.advanceTimersByTime(TWO_MINUTES - 1);
    target.dispatchEvent(new Event('pointerdown'));
    vi.advanceTimersByTime(TWO_MINUTES - 1);
    expect(onIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onIdle).toHaveBeenCalledTimes(1);

    stop();
    target.dispatchEvent(new Event('pointerdown'));
    vi.advanceTimersByTime(TWO_MINUTES * 2);
    expect(onIdle).toHaveBeenCalledTimes(1);
  });
});

describe('idle hold', () => {
  it('does not reset during a hold, and does two minutes after the release', () => {
    const onIdle = vi.fn();
    const stop = idleResetUnlessHeld(new EventTarget(), onIdle);

    useIdleHold.getState().hold('donation-payment');
    vi.advanceTimersByTime(TWO_MINUTES * 2);
    expect(onIdle).not.toHaveBeenCalled();

    useIdleHold.getState().release('donation-payment');
    vi.advanceTimersByTime(TWO_MINUTES - 1);
    expect(onIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onIdle).toHaveBeenCalledTimes(1);
    stop();
  });

  it('stays held after two holds and one release of the same key', () => {
    useIdleHold.getState().hold('donation-photo');
    useIdleHold.getState().hold('donation-photo');
    useIdleHold.getState().release('donation-photo');
    expect(held()).toBe(true);
    useIdleHold.getState().release('donation-photo');
    expect(held()).toBe(false);
  });

  it('ignores a release without a hold (counts never go negative)', () => {
    useIdleHold.getState().release('donation-photo');
    useIdleHold.getState().hold('donation-photo');
    expect(held()).toBe(true);
  });

  it('drop() clears every hold of a key, as the closing screen does', () => {
    useIdleHold.getState().hold('donation-photo');
    useIdleHold.getState().hold('donation-photo');
    useIdleHold.getState().hold('donation-payment');
    useIdleHold.getState().drop('donation-photo');
    useIdleHold.getState().drop('donation-payment');
    expect(useIdleHold.getState().holds).toEqual({});
  });

  it('whileHeld releases even when the work fails', async () => {
    const work = whileHeld('donation-payment', async () => {
      expect(held()).toBe(true);
      throw new Error('declined');
    });
    await expect(work).rejects.toThrow('declined');
    expect(held()).toBe(false);
  });
});
