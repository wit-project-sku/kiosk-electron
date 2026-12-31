import { describe, expect, it } from 'vitest';
import type { SpotDiffSpot } from '@shared/types/spotDiff';
import { GAME_MODE_TEXT, gameModeText } from '@layouts/jeju/games/gameMode/gameModeText';
import { hitSpot } from '@layouts/jeju/games/spotDiffRules';

const LANGS = ['ko', 'en', 'ja', 'zh', 'vi', 'th', 'ru', 'id'] as const;

describe('제주 game mode copy', () => {
  it.each(Object.entries(GAME_MODE_TEXT))('%s is in all eight languages', (_key, copy) => {
    const placeholders = (text: string): string[] => (text.match(/\{\w+\}/g) ?? []).sort();
    for (const lang of LANGS) {
      expect(copy[lang]).toBeTruthy();
      expect(placeholders(copy[lang])).toEqual(placeholders(copy.ko));
    }
  });

  it('fills in the numbers and the name', () => {
    expect(gameModeText('jigsawWonNote', 'en', { name: 'Hallasan', n: 42 })).toBe(
      'Hallasan, finished in 42 seconds.',
    );
  });
});

describe('틀린그림찾기 hit test', () => {
  const spots: SpotDiffSpot[] = [
    { id: 'a', x: 0.5, y: 0.5, r: 0.1 },
    { id: 'b', x: 0.55, y: 0.5, r: 0.1 },
  ];

  it('takes the nearest difference, but one not found yet comes first', () => {
    expect(hitSpot(spots, new Set(), 0.5, 0.5, 1)?.spot.id).toBe('a');
    expect(hitSpot(spots, new Set(['a']), 0.5, 0.5, 1)).toEqual({
      spot: spots[1],
      alreadyFound: false,
    });
    expect(hitSpot(spots, new Set(['a', 'b']), 0.5, 0.5, 1)?.alreadyFound).toBe(true);
    expect(hitSpot(spots, new Set(), 0.9, 0.9, 1)).toBeNull();
  });

  it('keeps the hit area a circle on a tall picture', () => {
    // On a 1:2 picture 0.04 of the height is 0.08 of the width: inside r 0.1. 0.06 is not.
    expect(hitSpot([spots[0]!], new Set(), 0.5, 0.54, 0.5)).not.toBeNull();
    expect(hitSpot([spots[0]!], new Set(), 0.5, 0.56, 0.5)).toBeNull();
  });
});
