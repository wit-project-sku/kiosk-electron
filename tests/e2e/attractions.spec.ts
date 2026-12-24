// 여기는 오색시장's 관광명소: the shared AttractionGrid under 오색's own tabs, standing and in ♿.
// 인사동 and 혜화 draw the same grid (hyehwa.spec).
import { expect, test } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk } from './support/launch';

const NAMES = [
  '오산 독산성과 세마대지',
  '궐리사',
  '물향기수목원',
  '오산천',
  '유엔군 초전기념관',
  '고인돌공원',
  '오색문화체육센터',
  '맑음터공원',
] as const;

const sight = (name: string, i: number) => ({
  id: 9000 + i,
  kioskId: 4,
  shopNameKr: name,
  shopNameEn: `${name.length} Osan Historic Fortress and Observatory Site`,
  baseCategoryKr: '정이 관광명소',
  addressKr: '경기도 오산시 독산성로 269번길 144 오산시립미술관 옆 주차장 입구',
  addressEn: '144 Doksanseong-ro 269beon-gil, Osan-si, Gyeonggi-do',
  openTime: '09:00 - 18:00',
  // The second photo is listed by the API but missing from storage.
  images: [
    { imageUrl: i === 1 ? '{{BASE}}/missing/photo.png' : `{{BASE}}/img/sight${i}.png`, sortOrder: 1 },
  ],
  latitude: 37.15 + i * 0.004,
  longitude: 127.07 + i * 0.004,
});

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({
    answers: { 'GET /api/shops/v2?region=OSAEK': NAMES.map(sight) },
  });
});
test.afterAll(async () => api.close());

test('W004 관광명소 filters by 초성, opens a 상세 and comes back, standing and in ♿', async () => {
  const kiosk = await launchKiosk({ site: 'W004', apiBase: api.url });
  const { main } = kiosk;
  const button = (name: string | RegExp) =>
    main.getByRole('button', { name, exact: true }).locator('visible=true').first();
  const cards = main.locator('[data-spot-id]').locator('visible=true');
  /** Distance of an element's top from the artboard's, in artboard px. */
  const topOf = async (name: string): Promise<number> => {
    const [root, box] = await Promise.all([
      main.locator('#root').boundingBox(),
      button(name).boundingBox(),
    ]);
    if (!root || !box) throw new Error(`no box for ${name}`);
    return ((box.y - root.y) / root.height) * 3840;
  };
  try {
    await main.getByRole('button', { name: /^여기는/ }).first().click();
    await expect(cards).toHaveCount(NAMES.length);

    // A photo that does not load gives way to the no-image plate.
    await expect
      .poll(() =>
        cards.nth(1).locator('img').first().evaluate((img: HTMLImageElement) => img.naturalWidth),
      )
      .toBeGreaterThan(0);

    await button('ㄱ').click();
    await expect(cards).toHaveCount(2);
    await button('ㅎ').click();
    await expect(cards).toHaveCount(0);
    await button('ㅎ').click();
    await expect(cards).toHaveCount(NAMES.length);

    await cards.first().click();
    await expect(cards).toHaveCount(0);
    await expect(main.getByRole('heading', { name: NAMES[0], exact: true })).toBeVisible();
    await button('뒤로').click();
    await expect(cards).toHaveCount(NAMES.length);

    // Another tab and back starts 관광명소 over.
    await button('ㄱ').click();
    await button('문화').click();
    await expect(cards).toHaveCount(0);
    await expect(button('아래로')).toHaveCount(0);
    await button('역사').click();
    await expect(button('아래로')).toBeVisible();
    await button('관광명소').click();
    await expect(cards).toHaveCount(NAMES.length);

    // ♿: the tabs and then the 초성 row stand at the foot.
    expect(await topOf('ㄱ')).toBeLessThan(1000);
    await button(/저상 화면|낮은 화면|베리어프리|배리어프리/).click();
    await expect.poll(() => topOf('ㄱ')).toBeGreaterThan(await topOf('관광명소'));
    expect(await topOf('ㄱ')).toBeGreaterThan(3600);
    await button('ㄱ').click();
    await expect(cards).toHaveCount(2);
  } finally {
    await kiosk.close();
  }
});
