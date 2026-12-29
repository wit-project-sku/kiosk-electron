/**
 * 롯데 On Air 시험 모드 (2026-12-28) — the 오늘의 사연 broadcast screens on sample data, so the
 * design and the heart animation can be judged on a real two-monitor kiosk. Stage builds only; no
 * server is called and nothing is stored.
 *
 * Main owns the state for the same reason it owns the motion game's: the touch screen and the
 * content display are two windows with no shared memory, and both draw from this one broadcast.
 */

/** What the content display can be asked to show. */
export const ON_AIR_SCENES = ['celebrate1', 'celebrate2', 'celebrate3', 'confession'] as const;
export type OnAirScene = (typeof ON_AIR_SCENES)[number];

/**
 * The touch screen's step.
 *  - `notice`: the home under the red band and circle; the circle starts the count.
 *  - `countdown`: 10 → 1. From here on the content display offers the scenes.
 *  - `live`: "ON AIR", with the remote for the content display.
 */
export type OnAirPhase = 'off' | 'notice' | 'countdown' | 'live';

export interface OnAirState {
  phase: OnAirPhase;
  /** Epoch ms the count reaches zero (one clock: both windows are on this PC). */
  countdownEndsAt: number | null;
  /** Null: the content display shows the choice of scenes. */
  scene: OnAirScene | null;
  /** Taps on 고백 타임's heart since the scene opened. Odd taps play animation 1, even taps 2. */
  hearts: number;
}

export type OnAirAction =
  | { type: 'open' }
  | { type: 'start' }
  | { type: 'scene'; scene: OnAirScene | null }
  | { type: 'heart' }
  | { type: 'close' };

export const ON_AIR_COUNTDOWN_SECONDS = 10;

export function initialOnAirState(): OnAirState {
  return { phase: 'off', countdownEndsAt: null, scene: null, hearts: 0 };
}
