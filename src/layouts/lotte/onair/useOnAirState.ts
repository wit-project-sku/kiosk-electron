/** 롯데 On Air 시험 모드 as either window sees it: seeded from main, then its broadcast. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { initialOnAirState, type OnAirAction, type OnAirState } from '@shared/types/onAirTest';
import { isOk } from '@shared/types/result';
import { createTapStreak } from './tapStreak';

export function useOnAirState(): OnAirState {
  const [state, setState] = useState<OnAirState>(initialOnAirState);
  useEffect(() => {
    void window.api.onAir.get().then((r) => isOk(r) && setState(r.value));
    return window.api.events.onOnAirChanged(setState);
  }, []);
  return state;
}

export function onAirAct(action: OnAirAction): void {
  void window.api.onAir.act(action);
}

const TAPS = 3;
const MAX_GAP_MS = 500;

/**
 * The 홈 button's hidden gesture: three quick taps open the test, three more leave it. Main refuses
 * to open it on a production build, so there the taps do nothing.
 */
export function useOnAirHomeTap(): () => void {
  const streak = useRef(createTapStreak(TAPS, MAX_GAP_MS));
  const phase = useRef<OnAirState['phase']>('off');
  const state = useOnAirState();
  phase.current = state.phase;
  return useCallback(() => {
    if (!streak.current(performance.now())) return;
    onAirAct({ type: phase.current === 'off' ? 'open' : 'close' });
  }, []);
}
