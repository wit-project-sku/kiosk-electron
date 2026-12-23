import { useCallback, useEffect, useState } from 'react';

/** How long each line stays: a minute (4 seconds until 2026-12-23). The roll itself is `.rolling` in NoticeTicker.module.css. */
const HOLD_MS = 60_000;

export interface Roll {
  /** The item in view; `count` is the copy of the first that follows the last. */
  step: number;
  /** Whether the move to `step` is drawn, or jumps. */
  rolling: boolean;
  /** For the tracks' onTransitionEnd. */
  onRolled: () => void;
}

/** One clock for everything in the 공지 that rolls, so the picture and the text move together. */
export function useRoll(count: number, key: string, holdMs = HOLD_MS): Roll {
  const [step, setStep] = useState(0);
  const [rolling, setRolling] = useState(true);

  // A new language or new lines start again from the first.
  useEffect(() => {
    setRolling(false);
    setStep(0);
  }, [key]);

  useEffect(() => {
    if (count < 2) return undefined;
    const id = setInterval(() => {
      setRolling(true);
      setStep((s) => s + 1);
    }, holdMs);
    return () => clearInterval(id);
  }, [count, holdMs, key]);

  // After rolling onto the copy of the first item, jump back to the real one without a roll.
  const onRolled = useCallback((): void => {
    if (step < count) return;
    setRolling(false);
    setStep(0);
  }, [step, count]);

  return { step, rolling, onRolled };
}

/** The items with the first again at the end, so the roll from the last to the first is downward too. */
export const looped = <T>(items: readonly T[]): readonly T[] =>
  items.length > 1 ? [...items, ...items.slice(0, 1)] : items;
