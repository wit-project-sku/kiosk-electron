import { useState } from 'react';
import type { EventRecommendation, EventRegion } from '@shared/types/events';
import { isOk } from '@shared/types/result';
import type { UiTextKey } from '@renderer/lib/uiText';
import type { MbtiAxis } from './eventSheetText';

const MBTI_PAIRS: readonly (readonly [MbtiAxis, MbtiAxis])[] = [
  ['E', 'I'],
  ['S', 'N'],
  ['T', 'F'],
  ['J', 'P'],
];

/** Grid order: one half of each pair on the first row, the other half under it. */
export const MBTI_GRID: readonly MbtiAxis[] = ['E', 'S', 'T', 'J', 'I', 'N', 'F', 'P'];

/** Axis label keys — resolved per language at render (see lib/uiText.ts). */
export const MBTI_LABEL_KEYS = {
  E: 'mbtiE',
  I: 'mbtiI',
  S: 'mbtiS',
  N: 'mbtiN',
  T: 'mbtiT',
  F: 'mbtiF',
  J: 'mbtiJ',
  P: 'mbtiP',
} as const satisfies Record<MbtiAxis, UiTextKey>;

interface MbtiPicker {
  selected: ReadonlySet<MbtiAxis>;
  status: 'idle' | 'loading' | 'results';
  results: readonly EventRecommendation[];
  toggle: (letter: MbtiAxis) => void;
  submit: () => Promise<void>;
  close: () => void;
}

/** The MBTI tab: one letter per pair, then the recommendations for `region`. */
export function useMbtiPicker(region: EventRegion): MbtiPicker {
  const [selected, setSelected] = useState<ReadonlySet<MbtiAxis>>(new Set());
  const [status, setStatus] = useState<MbtiPicker['status']>('idle');
  const [results, setResults] = useState<readonly EventRecommendation[]>([]);

  const toggle = (letter: MbtiAxis): void => {
    if (status === 'loading') return;
    setSelected((prev) => {
      const pair = MBTI_PAIRS.find((p) => p.includes(letter)) ?? [letter, letter];
      const others = [...prev].filter((l) => !pair.includes(l));
      return new Set(prev.has(letter) ? others : [...others, letter]);
    });
  };

  const submit = async (): Promise<void> => {
    setStatus('loading');
    const mbti = MBTI_PAIRS.map((pair) => pair.find((l) => selected.has(l)) ?? '').join('');
    const res = await window.api.eventsApi.recommend({ region, mbti });
    setResults(isOk(res) ? res.value : []);
    setStatus('results');
  };

  return { selected, status, results, toggle, submit, close: () => setStatus('idle') };
}
