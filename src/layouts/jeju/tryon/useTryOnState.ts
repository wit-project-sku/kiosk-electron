/** The 실시간 가상 피팅 state as either window sees it; same shape as useMotionGameState. */
import { useEffect, useState } from 'react';
import { isOk } from '@shared/types/result';
import { initialTryOnState, type TryOnState } from '@shared/types/tryon';

export function useTryOnState(): TryOnState {
  const [state, setState] = useState<TryOnState>(initialTryOnState);
  useEffect(() => {
    void window.api.tryOn.get().then((result) => {
      if (isOk(result)) setState(result.value);
    });
    return window.api.events.onTryOnChanged(setState);
  }, []);
  return state;
}
