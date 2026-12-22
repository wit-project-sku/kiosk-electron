import { describe, expect, it } from 'vitest';
import type { Shop } from '@shared/types/shop';
import type { LotteFloorText } from '@shared/types/lotte';
import { searchShops } from '@renderer/lib/shops';
import { floorText } from '@layouts/lotte/lotteFloorGuideData';

const shop = (over: Partial<Shop>): Shop =>
  ({
    id: 1,
    shopNameKr: '나이키',
    shopNameEn: 'Nike',
    shopNameJp: 'ナイキ',
    hashTagKr: '',
    hashTagEn: '',
    ...over,
  }) as Shop;

describe('롯데 검색 — 영어 이름', () => {
  const shops = [
    shop({}),
    shop({ id: 2, shopNameKr: '화장실', shopNameEn: 'Restroom', shopNameJp: 'トイレ' }),
  ];

  it('finds a store by its English name on the Japanese screen when asked to', () => {
    expect(searchShops(shops, 'nike', 'ja', undefined, { english: true }).map((s) => s.id)).toEqual(
      [1],
    );
    expect(
      searchShops(shops, 'restroom', 'ja', undefined, { english: true }).map((s) => s.id),
    ).toEqual([2]);
  });

  it('keeps the old matching for the other kiosks (no option)', () => {
    expect(searchShops(shops, 'nike', 'ja')).toEqual([]);
    expect(searchShops(shops, '나이키', 'ja').map((s) => s.id)).toEqual([1]);
  });
});

describe('층별 안내 이름 — 방문객 언어', () => {
  const name: LotteFloorText = { kr: '화장실', en: 'Restroom', jp: 'トイレ', ru: '' };

  it('uses the visitor language column', () => {
    expect(floorText(name, 'ko')).toBe('화장실');
    expect(floorText(name, 'ja')).toBe('トイレ');
  });

  it('falls back to the English when the language is missing or blank (older server)', () => {
    expect(floorText(name, 'ru')).toBe('Restroom');
    expect(floorText(name, 'th')).toBe('Restroom');
    expect(floorText({ kr: '화장실', en: '' }, 'zh')).toBe('화장실');
  });
});
