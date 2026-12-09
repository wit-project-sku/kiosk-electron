import { create } from 'zustand';

interface IdleHoldState {
  /** How many open holds each key has. A key at 0 is removed. */
  holds: Record<string, number>;
  /** Keep the kiosk from resetting to home while `key` is held. */
  hold(key: string): void;
  /** Undo one `hold(key)`. Extra releases do nothing. */
  release(key: string): void;
  /** Drop every hold of `key` at once (the screen that took them is gone). */
  drop(key: string): void;
}

/**
 * Work that must not be cut off by the 2-minute idle reset even though nobody
 * touches the screen: a card payment waits up to 180 s on the terminal, and the
 * Monitor-2 capture runs on the other screen. While any key is held the reset
 * timer is switched off (not skipped when it fires: once it fires it does not
 * re-arm until the next touch, so the kiosk would never reset afterwards).
 */
export const useIdleHold = create<IdleHoldState>((set) => ({
  holds: {},
  hold: (key) => set((s) => ({ holds: { ...s.holds, [key]: (s.holds[key] ?? 0) + 1 } })),
  release: (key) =>
    set((s) => {
      const left = (s.holds[key] ?? 0) - 1;
      if (left === -1) return s;
      const holds = { ...s.holds };
      if (left > 0) holds[key] = left;
      else delete holds[key];
      return { holds };
    }),
  drop: (key) =>
    set((s) => {
      if (!(key in s.holds)) return s;
      const holds = { ...s.holds };
      delete holds[key];
      return { holds };
    }),
}));

/** True while anything holds the idle reset off. */
export const selectIdleHeld = (s: Pick<IdleHoldState, 'holds'>): boolean =>
  Object.values(s.holds).some((n) => n > 0);

/** Hold keys of the donation screens. */
export const DONATION_PAYMENT_HOLD = 'donation-payment';
export const DONATION_PHOTO_HOLD = 'donation-photo';

/** Run `work` with `key` held, releasing it however `work` ends. */
export async function whileHeld<T>(key: string, work: () => Promise<T>): Promise<T> {
  useIdleHold.getState().hold(key);
  try {
    return await work();
  } finally {
    useIdleHold.getState().release(key);
  }
}
