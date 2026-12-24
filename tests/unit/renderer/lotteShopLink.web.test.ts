import { afterEach, describe, expect, it } from 'vitest';
import type { Shop } from '@shared/types/shop';
import { useKioskStore } from '@renderer/store/kioskStore';
import { lotteShopLink, shopDetail } from '@layouts/lotte/lotteDetailItem';

const initial = useKioskStore.getState();
const asKiosk = (kioskId: string): void =>
  useKioskStore.setState({
    config: { ...initial.config, kioskId, layout: 'LOTTE' } as typeof initial.config,
  });
const shop = (over: Partial<Shop>): Shop =>
  ({ id: 1, shopNameKr: '편백집', naverLink: null, ...over }) as Shop;

afterEach(() => useKioskStore.setState(initial, true));

describe('롯데 상세 QR link', () => {
  it("uses the shop's own Naver link when the server has one", () => {
    asKiosk('W012');
    expect(lotteShopLink(shop({ naverLink: 'https://naver.me/abc' }))).toBe('https://naver.me/abc');
  });

  it('falls back to a Naver Map search for the building the address names', () => {
    asKiosk('W012');
    const q = (over: Partial<Shop>): string =>
      decodeURIComponent(
        lotteShopLink(shop({ baseCategoryKr: '롯데 뭐먹지', ...over })).replace(
          'https://map.naver.com/p/search/',
          '',
        ),
      );
    expect(lotteShopLink(shop({ baseCategoryKr: '롯데 뭐사지', shopNameKr: '버버리' }))).toMatch(
      /^https:\/\/map\.naver\.com\/p\/search\//,
    );
    expect(
      q({ addressKr: '서울특별시 송파구 올림픽로 240 롯데백화점 잠실점 B1F', naverLink: '' }),
    ).toBe('롯데백화점 잠실점 편백집');
    expect(q({ addressKr: '서울특별시 송파구 올림픽로 300 에비뉴엘 1F' })).toBe(
      '롯데 에비뉴엘 월드타워 편백집',
    );
    expect(q({ addressKr: '서울특별시 마포구 와우산로29길 8 1F' })).toBe('마포구 편백집');
    expect(q({ addressKr: '' })).toBe('롯데월드몰 편백집');
  });

  it('makes up no link for a facility or hotspot row — the 상세 then draws no QR', () => {
    asKiosk('W013');
    expect(lotteShopLink(shop({ baseCategoryKr: '롯데 시설안내', shopNameKr: '화장실' }))).toBe('');
    expect(lotteShopLink(shop({ baseCategoryKr: null, naverLink: null }))).toBe('');
  });

  it('puts the link and a homepage on the detail item', () => {
    asKiosk('W012');
    const item = shopDetail(
      shop({ naverLink: 'https://naver.me/abc', homepage: 'https://example.com' }),
      'eat',
      '뭐먹지',
      'ko',
    );
    expect(item.blogReviews).toBe('https://naver.me/abc');
    expect(item.homepageUrl).toBe('https://example.com');
    const bare = shopDetail(
      shop({ homepage: '', baseCategoryKr: '롯데 시설안내' }),
      'eat',
      '뭐먹지',
      'ko',
    );
    expect(bare.blogReviews).toBe('');
    expect(bare.homepageUrl).toBeUndefined();
  });
});

describe('롯데 목록 order', () => {
  it('puts association members, then shops with photos, before the rest', async () => {
    const { compareListShops } = await import('@layouts/lotte/lotteSample');
    const img = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ imageUrl: `u${i}`, sortOrder: i }));
    const mk = (id: number, n: number, extra: Partial<Shop> = {}): Shop =>
      ({
        id,
        shopNameKr: `가게${id}`,
        addressKr: '서울 1F',
        images: img(n),
        ...extra,
      }) as unknown as Shop;
    const order = [mk(1, 0), mk(2, 1), mk(3, 3), mk(4, 0, { fromAssociation: true }), mk(5, 2)]
      .sort(compareListShops)
      .map((s) => s.id);
    // 3 and 5 both show two photos, so they tie on photos and fall back to the name order.
    expect(order).toEqual([4, 3, 5, 2, 1]);
  });
});
