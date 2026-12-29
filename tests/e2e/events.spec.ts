// 이벤트: the site's list by category, the 상세 in its place, and the MBTI 추천.
import { expect, test, type Locator } from '@playwright/test';
import { requestKey, startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk, type LaunchedKiosk, type Site } from './support/launch';

const event = (eventId: number, title: string) => ({
  eventId,
  title,
  location: `${title} 장소`,
  startDate: '2026-12-01',
  endDate: '2026-12-31',
  eventCategory: 'SHOW',
  mainImage: '{{BASE}}/img/event.png',
});
/** Three rows of three: one more than the list shows at once. */
const ALL = Array.from({ length: 9 }, (_, i) => event(i + 1, `행사 ${i + 1}`));
const SHOWS = [event(21, '공연 하나')];
const PICKS = [event(31, '추천 하나'), event(32, '추천 둘')];
const DETAIL = {
  ...event(1, '행사 1'),
  eventTime: null,
  orgName: null,
  recruitTarget: '누구나',
  price: null,
  inquiry: null,
  description: '긴 작품 소개입니다. '.repeat(60),
  orgLink: null,
  latitude: null,
  longitude: null,
  isFree: true,
};

/** 혜화 asks for every event at once: KOPIS has over a hundred. */
const pageSizeOf = (region: string): number => (region === 'HYEHWA' ? 500 : 30);
const listKey = (region: string, category: string): string =>
  requestKey(
    'GET',
    `/api/events?eventRegion=${region}&eventCategory=${category}&pageNum=1&pageSize=${pageSizeOf(region)}`,
  );
const picksKey = (region: string, mbti: string): string =>
  requestKey('GET', `/api/events/recommend?region=${region}&mbti=${mbti}`);

const CASES: readonly { site: Site; region: string }[] = [
  { site: 'W001', region: 'INSA' },
  { site: 'W004', region: 'OSAN' },
  { site: 'W005', region: 'HWASEONG' },
  { site: 'W009', region: 'JEJU' },
  { site: 'W015', region: 'HYEHWA' },
];

let api: FakeApi;
test.beforeAll(async () => {
  const perRegion = CASES.flatMap(({ region }) => [
    [listKey(region, 'ALL'), ALL],
    [listKey(region, 'SHOW'), SHOWS],
    [listKey(region, 'EXHIBITION'), []],
    [picksKey(region, 'IN'), PICKS],
    [picksKey(region, 'N'), []],
  ]);
  api = await startFakeApi({
    answers: { ...Object.fromEntries(perRegion), 'GET /api/events/1': DETAIL },
  });
});
test.afterAll(async () => api.close());

const parts = ({ main }: LaunchedKiosk) => {
  const button = (name: string | RegExp, exact = true) =>
    main.getByRole('button', { name, exact }).locator('visible=true').first();
  return {
    button,
    openEvents: () => button(/이벤트/).click(),
    card: (title: string) => main.getByRole('button', { name: title }).locator('visible=true'),
    letter: (axis: string) => button(new RegExp(`^${axis}`)),
  };
};

for (const { site, region } of CASES) {
  test(`${site} 이벤트 filters by category and returns from a 상세 to the list, then home`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const { main } = kiosk;
    const { button, openEvents, card } = parts(kiosk);
    try {
      await openEvents();
      await expect(card('행사 9')).toHaveCount(1);
      await button('공연').click();
      await expect(card('공연 하나')).toBeVisible();
      await expect(card('행사 1')).toHaveCount(0);
      await button('전시').click();
      await expect(main.getByText('등록된 이벤트가 없습니다.')).toBeVisible();
      await button('전체').click();

      await card('행사 1').click();
      await expect(main.getByText('2026-12-01 ~ 2026-12-31')).toBeVisible();
      await expect(card('행사 2')).toHaveCount(0);
      await button('뒤로').click();
      await expect(card('행사 2')).toBeVisible();

      // A category closes the 상세 too.
      await card('행사 1').click();
      await button('공연').click();
      await expect(card('공연 하나')).toBeVisible();
      await button('뒤로').click();
      await expect(button('MBTI')).toHaveCount(0);
      await expect(button(/이벤트/)).toBeVisible();
    } finally {
      await kiosk.close();
    }
  });

  test(`${site} MBTI takes one letter an axis and shows what it recommends`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const { main } = kiosk;
    const { button, openEvents, letter } = parts(kiosk);
    const submit = button(/결과 보기$/);
    const close = async (): Promise<void> => {
      // 화성's popup has no ✕: a tap beside it closes it.
      if (site === 'W005')
        await main.locator('[class*="modalOverlay"]').click({ position: { x: 5, y: 5 } });
      else await button('닫기').click();
    };
    const asked = () => api.requests.filter((r) => r.key.startsWith('GET /api/events/recommend'));
    try {
      await openEvents();
      await button('MBTI').click();
      for (const axis of ['E', 'N', 'I']) await letter(axis).click();
      await submit.click();
      await expect(main.getByText('추천 하나')).toBeVisible();
      await expect(main.getByText('추천 둘')).toBeVisible();
      expect(asked().at(-1)?.key).toBe(picksKey(region, 'IN'));
      await close();
      await expect(main.getByText('추천 하나')).toHaveCount(0);

      await letter('I').click();
      await submit.click();
      await expect(main.getByText('추천 결과가 없습니다')).toBeVisible();
      expect(asked().at(-1)?.key).toBe(picksKey(region, 'N'));
    } finally {
      await kiosk.close();
    }
  });
}

test('W001 이벤트 enlarges its QR and its promo starts the AR 한복 photo', async () => {
  const kiosk = await launchKiosk({ site: 'W001', apiBase: api.url });
  const { main } = kiosk;
  const { button, openEvents } = parts(kiosk);
  try {
    await openEvents();
    await button('QR').click();
    await expect(main.locator('[class*="qrZoomBox"]')).toBeVisible();
    // The list's ▲▼ stay under the enlarged QR.
    const covered = await button('아래로').evaluate((el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return !el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    });
    expect(covered).toBe(true);
    await button('닫기').click();
    await expect(main.locator('[class*="qrZoomBox"]')).toHaveCount(0);
    await button('가상 한복 체험').click();
    await expect(button('MBTI')).toHaveCount(0);
  } finally {
    await kiosk.close();
  }
});

for (const site of ['W004', 'W005'] as const) {
  test(`${site} 이벤트's promo opens 검색`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const { main } = kiosk;
    const { button, openEvents } = parts(kiosk);
    try {
      await openEvents();
      await main.locator('button[data-banner]').first().click();
      await expect(main.getByText('검색', { exact: true }).first()).toBeVisible();
      await expect(button('MBTI')).toHaveCount(0);
    } finally {
      await kiosk.close();
    }
  });
}

test('W001 ♿ 이벤트 keeps the list and the 상세 between its tabs and its QR row', async () => {
  const kiosk = await launchKiosk({ site: 'W001', apiBase: api.url });
  const { main } = kiosk;
  const { button, openEvents, card } = parts(kiosk);
  // TAX-FREE and 위드마켓 wait behind it in shells of their own.
  const shell = main
    .locator('[class*="_lowRoot_"]')
    .filter({ has: main.locator('[class*="_qrFooter_"]') });
  const edges = (target: Locator) =>
    target
      .evaluate((el) => el.getBoundingClientRect())
      .then(({ top, bottom }) => ({ top, bottom }));
  try {
    await openEvents();
    await expect(card('행사 9')).toHaveCount(1);
    await button(/베리어프리|저상 화면/).click();
    await expect(shell.getByText('지금은 베리어프리 모드입니다.')).toBeVisible();
    const list = await edges(shell.locator('[class*="_list_"]:not(nav *)'));
    const footer = await edges(shell.locator('[class*="_qrFooter_"]'));
    const page = await edges(shell);
    expect(footer.top).toBeGreaterThanOrEqual(list.bottom);
    expect(footer.bottom).toBeLessThanOrEqual(page.bottom);

    await card('행사 1').click();
    await expect(shell.getByText('2026-12-01 ~ 2026-12-31')).toBeVisible();
    const detail = await edges(shell.locator('[class*="_detailSlot_"] [class*="_card_"]'));
    const categories = await edges(shell.locator('[class*="_categoryRow_"]'));
    expect(detail.top).toBeGreaterThanOrEqual(categories.bottom);
    expect(detail.bottom).toBeLessThanOrEqual(footer.top);
  } finally {
    await kiosk.close();
  }
});

test('W015 이벤트 credits KOPIS on the list, the 상세 and MBTI, in both modes and in English', async () => {
  const kiosk = await launchKiosk({ site: 'W015', apiBase: api.url });
  const { main } = kiosk;
  const { button, openEvents, card, letter } = parts(kiosk);
  const credit = main.getByText(
    '출처 : (재)예술경영지원센터 공연예술통합전산망(www.kopis.or.kr)',
    { exact: true },
  );
  const shot = (name: string) =>
    main.screenshot({ path: test.info().outputPath(`hyehwa-events-${name}.png`) });
  const top = (target: Locator) => target.evaluate((el) => el.getBoundingClientRect().top);
  const bottom = (target: Locator) => target.evaluate((el) => el.getBoundingClientRect().bottom);
  try {
    await openEvents();
    await expect(main.getByRole('heading', { name: '혜화 이벤트' })).toBeVisible();
    for (const mode of ['standing', 'low']) {
      if (mode === 'low') await button('베리어프리 모드').click();
      await expect(card('행사 9')).toHaveCount(1);
      await expect(credit).toBeVisible();
      expect(await bottom(main.locator('[class*="_list_"]:not(nav *)'))).toBeLessThanOrEqual(
        await top(credit),
      );
      await shot(mode);

      await card('행사 1').click();
      await expect(main.getByText('2026-12-01 ~ 2026-12-31')).toBeVisible();
      await expect(main.getByText('무료', { exact: true })).toBeVisible();
      await expect(credit).toBeVisible();
      expect(
        await bottom(main.locator('[class*="_detailSlot_"] [class*="_card_"]')),
      ).toBeLessThanOrEqual(await top(credit));
      // A description of any length stays off the map under it.
      expect(await bottom(main.locator('[class*="_detailSlot_"] [class*="_info_"]'))).toBeLessThan(
        await top(main.locator('[class*="_mapHeading_"]')),
      );
      await shot(`${mode}-detail`);
      await button('뒤로').click();

      await button('MBTI').click();
      await expect(credit).toBeVisible();
      await shot(`${mode}-mbti`);
      for (const axis of ['N', 'I']) await letter(axis).click();
      await button(/결과 보기$/).click();
      await expect(main.getByText('추천 하나')).toBeVisible();
      await expect(credit).toBeVisible();
      await shot(`${mode}-picks`);
      await button('닫기').click();
      await button('혜화').click();
    }
    await button('베리어프리 모드').click();
    await button('뒤로').click();

    await button('언어선택').click();
    await main.getByText('English', { exact: true }).click();
    await button('홈').click();
    await button(/^Hyehwa Events/).click();
    await expect(button('Performance')).toBeVisible();
    await expect(credit).toBeVisible();
    await shot('en');
  } finally {
    await kiosk.close();
  }
});
