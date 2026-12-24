// 롯데 home (W012~W014): the 화면정의서 (2026-11-13) home, and every destination opens.
// Set LOTTE_SHOTS_DIR to also save a screenshot of each screen for review.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { FIXTURE_DIR, startFakeApi, type FakeApi } from './support/fake-api';
import { appWindowErrors, launchKiosk } from './support/launch';

/**
 * The course the server plans, for every 뭐하지 request (shape: stage MOVIE · 2명 · 앞뒤, 2026-12-22),
 * on two of the recorded 잠실 shops. A course without a film draws only its place rows.
 */
const row = (kind: string, arriveAt: string, leaveAt: string, extra: Record<string, unknown> = {}) => ({
  kind,
  shopId: null,
  name: null,
  secondCategory: null,
  floor: '5F',
  interest: null,
  arriveAt,
  leaveAt,
  stayMinutes: 0,
  moveMinutes: 2,
  moveMeters: 50,
  ...extra,
});
const COURSE = {
  mode: 'MOVIE',
  available: true,
  reason: null,
  totalMinutes: 300,
  totalMeters: 200,
  unmetInterests: [],
  noPlaceBefore: false,
  noPlaceAfter: false,
  stops: [
    row('HERE', '13:00', '13:00', { moveMinutes: 0, moveMeters: 0 }),
    row('PLACE', '13:02', '13:52', { shopId: 5455, name: '댄싱홍콩', secondCategory: '4-중식', interest: '맛집', stayMinutes: 50 }),
    row('ENTER', '14:05', '14:05'),
    row('MOVIE', '14:15', '16:13', { moveMinutes: 0, moveMeters: 0, stayMinutes: 118 }),
    row('PLACE', '16:15', '16:55', { shopId: 5515, name: '아쿠아가든', secondCategory: '8-디저트·간식', interest: '카페·디저트', stayMinutes: 40 }),
  ],
};

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({ mode: 'replay', answers: { 'POST /api/lotte/courses/recommend': COURSE } });
});
test.afterAll(async () => api.close());

/**
 * Names of the recorded shops in one base (롯데 뭐먹지 / 롯데 뭐사지) for a region. The lists read
 * the server catalogue (tests/e2e/fixtures/api), so the steps pick from it instead of naming a shop.
 */
function fixtureShopNames(region: string, base: string): string[] {
  const key = `GET /api/shops/v2?region=${region}`;
  for (const f of readdirSync(FIXTURE_DIR)) {
    const fx = JSON.parse(readFileSync(join(FIXTURE_DIR, f), 'utf8')) as {
      key: string;
      body: { data: Array<{ baseCategoryKr?: string; shopNameKr: string }> };
    };
    if (fx.key === key) return fx.body.data.filter((x) => x.baseCategoryKr === base).map((x) => x.shopNameKr);
  }
  throw new Error(`no shop fixture for ${region}`);
}
const escape = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const anyOf = (names: string[]): RegExp => new RegExp(names.map(escape).join('|'));

async function shot(main: Page, name: string): Promise<void> {
  const dir = process.env['LOTTE_SHOTS_DIR'];
  if (!dir) return;
  await main.waitForTimeout(500);
  await main.screenshot({ path: join(dir, `${name}.png`) });
}

const home = async (main: Page): Promise<void> => {
  await main.getByRole('button', { name: '홈' }).first().click();
  await expect(main.getByText("'롯데' 뭐하지", { exact: true }).first()).toBeVisible();
};

test('home draws the 화면정의서 rows and each destination opens', async () => {
  // Walks every destination: on the Windows CI runner each click takes ~8 s (2026-11-30 trace),
  // and on a slow runner 16–20 s (2026-12-16 trace, the walk reached 스마트 헬스케어 at 268 s),
  // which outruns both the default 90 s and test.slow()'s 270 s.
  test.setTimeout(480_000);
  const kiosk = await launchKiosk({ site: 'W012', apiBase: api.url });
  try {
    const { main } = kiosk;
    // A-01 (2026-11-13): 3 cards · 롯데시네마 · 영화 나눔 · 뭐먹지 · 뭐사지 · 3 cards · 건물 단추.
    for (const label of [
      "'롯데' 뭐하지",
      '영화 전후 코스',
      '위드마켓',
      '롯데 이벤트',
      '영화 나눔',
      "'롯데' 뭐먹지",
      "'롯데' 뭐사지",
      '여기는 롯데',
      "안녕 '로시'", // Localization_Lotte MainButton_Greeting
      '오늘의 사연',
      '상영 시간표',
      '상영 정보 더보기',
    ]) {
      await expect(main.getByText(label, { exact: true }).first()).toBeVisible({ timeout: 30_000 });
    }
    // Gone from the home in this round.
    for (const label of ['(준비중)', '롯데 시설안내', '숙박안내', '제주큐랑']) {
      await expect(main.getByText(label, { exact: true })).toHaveCount(0);
    }
    // Building_Btn_*@W012 rows of the 롯데 sheet — W012 draws them as tap zones on the 잠실 night
    // scene (홈-W011 10128:27168), each named by its building.
    for (const b of ['롯데월드', '롯데백화점 잠실점', '롯데월드타워', '롯데월드몰']) {
      await expect(main.getByRole('button', { name: b, exact: true })).toBeVisible();
    }
    // The third row is three buttons of one width.
    const third = await Promise.all(
      ['여기는 롯데', "안녕 '로시'", '오늘의 사연'].map((l) =>
        main.locator('button', { hasText: l }).first().boundingBox(),
      ),
    );
    expect(new Set(third.map((b) => Math.round(b!.width))).size).toBe(1);
    await shot(main, 'home');

    const open = async (label: string, title: string, name: string): Promise<void> => {
      await main.getByText(label, { exact: true }).first().click();
      await expect(main.getByRole('heading', { name: title })).toBeVisible();
      await shot(main, name);
    };

    await open("'롯데' 뭐먹지", "'롯데' 뭐먹지?", 'eat');
    const eat = fixtureShopNames('LOTTE_WORLD_MALL', '롯데 뭐먹지');
    const row = main.getByRole('button', { name: anyOf(eat) }).first();
    const rowText = (await row.textContent()) ?? '';
    const picked = eat.find((n) => rowText.includes(n))!;
    await row.click();
    await expect(main.getByRole('heading', { name: picked })).toBeVisible();
    await shot(main, 'detail');
    await home(main);

    await open("'롯데' 뭐사지", "'롯데' 뭐사지?", 'shop');
    await home(main);

    // C-01 → C-02: 영화 전후 코스.
    await open("'롯데' 뭐하지", "'롯데' 뭐하지", 'course-pick');
    // ① 코스 유형 (10273:176017): 나만의 코스 · 롯데 추천 코스, then the questions.
    // 롯데 추천 코스 → 추천 코스 조건 (10273:176109): two questions, defaults 2명 · 1 ~ 2시간.
    await main.getByRole('button', { name: /롯데 추천 코스/ }).click();
    await expect(main.getByRole('button', { name: '2명', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(main.getByRole('button', { name: '1 ~ 2시간', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(main.getByRole('button', { name: '코스 추천받기' })).toBeEnabled();
    await shot(main, 'course-recommend');
    // 코스 추천받기 → 결과 · 추천 코스 (10273:181096); 뒤로 → the two answers as left.
    await main.getByRole('button', { name: '3시간 이상', exact: true }).click();
    await main.getByRole('button', { name: '코스 추천받기' }).click();
    await expect(main.getByText(/^출발 지점 >/)).toBeVisible();
    await expect(main.getByText('3시간 이상', { exact: true })).toBeVisible();
    await expect(main.locator('button[data-stop="movie"]')).toHaveCount(0);
    await shot(main, 'course-recommend-result');
    await main.getByRole('button', { name: '뒤로' }).first().click();
    await expect(main.getByRole('button', { name: '3시간 이상', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await main.getByRole('button', { name: '뒤로' }).first().click();
    // 나만의 코스 → ② 커스텀 조건 (10273:176171): defaults 2명 · 영화도 볼래요 · 앞뒤 모두, 즐길 거리
    // up to three in tap order; 영화는 안 봐요 swaps 둘러볼 때 for 머무를 시간 and the button's label.
    await main.getByRole('button', { name: /나만의 코스/ }).click();
    await expect(main.getByRole('button', { name: '영화도 볼래요', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(main.getByText('0 / 3 · 최대 3개', { exact: true })).toBeVisible();
    // The tiles ask GET /api/lotte/courses/interests once; replay has no answer, so all stay on.
    await expect.poll(() => api.requests.filter((r) => r.key === 'GET /api/lotte/courses/interests?kioskId=12').length).toBe(1);
    await expect(main.locator('button[disabled]', { hasText: /^(맛집|카페·디저트|뷰티)$/ })).toHaveCount(0);
    const tile = main
      .getByRole('button', { name: /^(맛집|카페·디저트|장보기|여성패션|남성패션|패션잡화|뷰티|스포츠|키즈|리빙|문화)$/ })
      .and(main.locator(':not([disabled])'))
      .first();
    await tile.click();
    await expect(main.getByText('1 / 3 · 최대 3개', { exact: true })).toBeVisible();
    await expect(main.getByRole('button', { name: /^다음/ })).toBeEnabled();
    await shot(main, 'course-custom');
    // 다음 → ③ 영화 상영 시간 (10273:176405): 상영시간 안내's list, one session already chosen and
    // named on the button; 뒤로 → ② as it was left.
    await main.getByRole('button', { name: /^다음/ }).click();
    await expect(main.getByRole('button', { name: /^코스 추천받기\s*\S.* \d\d:\d\d · / })).toBeVisible();
    await expect(main.locator('button[aria-pressed="true"]', { hasText: /^\d\d:\d\d/ })).toHaveCount(1);
    await shot(main, 'course-showtime');
    // 코스 추천받기 → the course result for that session; 뒤로 → ③, then ②.
    await main.getByRole('button', { name: /^코스 추천받기/ }).click();
    // 결과 (10273:180313): 출발 지점, then the cards — the film as a ▶ card.
    await expect(main.getByText(/^출발 지점 >/)).toBeVisible();
    await expect(main.locator('button[data-stop="movie"]')).toHaveCount(1);
    await expect(main.locator('button[data-stop="place"]')).toHaveCount(2);
    await shot(main, 'course-result');
    await main.getByRole('button', { name: '뒤로' }).first().click();
    await expect(main.getByRole('button', { name: /^코스 추천받기\s*\S/ })).toBeVisible();
    await main.getByRole('button', { name: '뒤로' }).first().click();
    await expect(main.getByText('1 / 3 · 최대 3개', { exact: true })).toBeVisible();
    await main.getByRole('button', { name: '영화는 안 봐요', exact: true }).click();
    await expect(main.getByRole('button', { name: '1 ~ 2시간', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(main.getByRole('button', { name: '코스 추천받기' })).toBeEnabled();
    // 코스 추천받기 (no film) → 결과 · 커스텀, 영화 없음: asks the server with the answers; 뒤로 → ② as left.
    await main.getByRole('button', { name: '코스 추천받기' }).click();
    await expect(main.getByText(/^출발 지점 >/)).toBeVisible();
    await expect(main.locator('button[data-stop="movie"]')).toHaveCount(0);
    const asked = api.requests
      .filter((r) => r.key === 'POST /api/lotte/courses/recommend')
      .map((r) => r.body as { mode: string; interests?: string[] });
    expect(asked.map((b) => b.mode)).toEqual(['RECOMMENDED', 'MOVIE', 'CUSTOM']);
    expect(asked[1]).toMatchObject({ kioskId: 12, numberOfPeople: 2, when: 'BOTH', showing: { screenName: expect.any(String) } });
    expect(asked[1]).not.toHaveProperty('duration');
    expect(asked[2]).toMatchObject({ kioskId: 12, numberOfPeople: 2, duration: '1-2' });
    expect(asked[2]!.interests).toHaveLength(1);
    await shot(main, 'course-custom-stay-result');
    await main.getByRole('button', { name: '뒤로' }).first().click();
    await expect(main.getByRole('button', { name: '영화는 안 봐요', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(main.getByText('1 / 3 · 최대 3개', { exact: true })).toBeVisible();
    await home(main);

    await open('영화 나눔', '영화 나눔', 'movie-share');
    await expect(main.getByText('필름 5칸이 모이면 영화 1편 나눔', { exact: true })).toBeVisible();
    await home(main);

    // C-06: GET /api/stories has no answer here, and there are no sample stories (they would
    // read as real visitors'), so the screen is 사연 없음 with the 사연 보내기 QR.
    await open('오늘의 사연', '오늘의 사연', 'stories');
    await expect(main.getByText('아직 사연이 없습니다', { exact: true })).toBeVisible();
    await expect(main.getByText('앱으로 사연 보내기', { exact: true })).toBeVisible();
    await home(main);

    // 잠실-W012 (2026-12-01): a building tile opens that building's 건물 상세.
    await main.getByRole('button', { name: '롯데월드타워', exact: true }).click();
    await expect(main.getByText('롯데 월드 타워', { exact: true })).toBeVisible();
    await expect(main.getByText('어떤 정보를 찾으시나요?', { exact: true })).toBeVisible();
    await expect(main.getByText('서울스카이 전망대', { exact: true })).toBeVisible();
    await shot(main, 'building-detail-tower');
    await home(main);
    await main.getByRole('button', { name: '롯데월드몰', exact: true }).click();
    await expect(main.getByText('롯데 월드 몰', { exact: true })).toBeVisible();
    await expect(main.getByText('롯데월드 아쿠아리움', { exact: true })).toBeVisible();
    await shot(main, 'building-detail-mall');
    await home(main);

    // 롯데 이벤트 — rows from the admin web (GET /api/lotte/events, the /api/events shape); a card
    // opens the shared event detail (photo · info rows · 오시는 길), back returns to the list.
    await open('롯데 이벤트', '롯데 이벤트', 'events');
    await expect(main.getByText('로비 미니 콘서트', { exact: true })).toBeVisible();
    await main.getByRole('button', { name: '공연', exact: true }).click();
    await expect(main.getByText('겨울 시즌 팝업', { exact: true })).toHaveCount(0);
    await main.getByRole('button', { name: '전시', exact: true }).click();
    // Event_None sits centred under the chips, as on the other sites' event lists.
    const empty = main.getByText('지금 진행 중인 이벤트가 없습니다', { exact: true });
    await expect(empty).toBeVisible();
    const emptyBox = await empty.boundingBox();
    const pageBox = await main.locator('body').boundingBox();
    expect(emptyBox && pageBox).toBeTruthy();
    expect(
      Math.abs(emptyBox!.x + emptyBox!.width / 2 - (pageBox!.x + pageBox!.width / 2)),
    ).toBeLessThan(pageBox!.width * 0.02);
    await shot(main, 'events-empty');
    await main.getByRole('button', { name: '전체', exact: true }).click();
    await main.getByText('겨울 시즌 팝업', { exact: true }).click();
    await expect(
      main.getByText('겨울 시즌을 맞아 아트리움에서 여는 팝업입니다.', { exact: true }),
    ).toBeVisible();
    await expect(main.getByText('매일 10:30 ~ 22:00', { exact: true })).toBeVisible();
    await shot(main, 'event-detail');
    await main.getByRole('button', { name: '뒤로', exact: true }).first().click();
    await expect(main.getByText('로비 미니 콘서트', { exact: true })).toBeVisible();
    await home(main);
    await open('여기는 롯데', '여기는 롯데', 'about');
    // The middle tab reads 역사, not B-06's 볼거리 (2026-12-15).
    await main.getByRole('button', { name: '역사', exact: true }).click();
    await expect(main.getByText('롯데 소개', { exact: true })).toBeVisible();
    await shot(main, 'about-history');
    await home(main);

    await main.getByRole('button', { name: '화장실', exact: true }).click();
    await expect(main.getByRole('heading', { name: '화장실' })).toBeVisible();
    await home(main);

    // A-06: the tile and the strip's 더보기 both open the timetable (상영관 안내); the other tab is
    // 롯데시네마의 모든 것, whose hall carousel steps with ›.
    await main.getByText('롯데시네마', { exact: true }).first().click();
    await expect(main.getByRole('heading', { name: '롯데시네마' })).toBeVisible();
    await expect(main.getByText('롯데시네마 월드타워')).toBeVisible();
    await shot(main, 'cinema');
    await main.getByRole('button', { name: '롯데시네마의 모든 것', exact: true }).click();
    await expect(main.getByText('영화 그 이상의 즐거움', { exact: true })).toBeVisible();
    await expect(main.getByText('샤롯데', { exact: true })).toBeVisible();
    await main.getByRole('button', { name: '다음 상영관' }).click();
    await expect(main.getByText('광음시네마', { exact: true })).toBeVisible();
    await shot(main, 'cinema-about');
    await home(main);
    await main.getByRole('button', { name: '상영 정보 더보기' }).click();
    await expect(main.getByText('롯데시네마 월드타워')).toBeVisible();
    await home(main);

    await main.getByRole('button', { name: '스마트 헬스케어' }).click();
    await shot(main, 'fillme');
    await main.getByRole('button', { name: '홈' }).first().click();
    await main.waitForTimeout(500);

    await main.getByRole('button', { name: '사진촬영' }).click();
    await expect(main.getByRole('heading', { name: 'AR 한복체험' })).toBeVisible();
    await home(main);

    await main.getByRole('button', { name: '언어선택' }).click();
    await main.getByText('English', { exact: true }).click();
    await main.getByRole('button', { name: '홈' }).first().click();
    await expect(main.getByText('LOTTE To Do', { exact: true }).first()).toBeVisible();
    await shot(main, 'home-en');

    // The FillMe nail camera is hardware this machine does not have; that error is the expected one.
    expect(appWindowErrors(kiosk.errors).filter((e) => !e.includes('hand-camera-missing'))).toEqual(
      [],
    );
  } finally {
    await kiosk.close();
  }
});

test('a department store lists its own shops and its own facilities', async () => {
  const kiosk = await launchKiosk({ site: 'W013', apiBase: api.url });
  try {
    const { main } = kiosk;
    await expect(main.getByText('오늘의 사연', { exact: true }).first()).toBeVisible({ timeout: 30_000 });
    await shot(main, 'w012-home');
    // 261215 홈 (2026-12-16): the 4-column buttons end with 청량리점 / 백화점 안내
    // (Home_BuildingTile_*@W013); the panel's foot is kept for a 영화 예고편.
    await expect(main.getByRole('button', { name: '청량리점 백화점 안내', exact: true })).toBeVisible();
    // exact: the search field's hint names 화장실 too (Main_Search, 2026-12-22).
    await main.getByRole('button', { name: '화장실', exact: true }).click();
    // 화장실 is the 층별안내 under its own header. The fixture carries 청량리 1F·7F and the
    // kiosk's 현위치 (V255: 7F, by the cinema entrance) — the plan opens on 7F, not 1F, with the pin.
    await expect(main.getByRole('heading', { name: '화장실' })).toBeVisible();
    await expect(main.getByRole('button', { name: '7F 현위치' })).toBeVisible();
    await expect(main.getByText('청량리점 7F · 현위치', { exact: true })).toBeVisible();
    await expect(main.getByText('현위치', { exact: true })).toBeVisible();
    await shot(main, 'w012-restroom');
    // Another floor: no pin, the badge loses its 현위치.
    await main.getByRole('button', { name: '1F', exact: true }).click();
    await expect(main.getByText('청량리점 1F', { exact: true }).first()).toBeVisible();
    await expect(main.getByText('현위치', { exact: true })).toHaveCount(0);
    await home(main);
    await main.getByText("'롯데' 뭐사지", { exact: true }).first().click();
    // 청량리's own catalogue, not 월드몰's.
    await expect(
      main.getByRole('button', { name: anyOf(fixtureShopNames('LOTTE_CHEONGNYANGNI', '롯데 뭐사지')) }).first(),
    ).toBeVisible();
    await shot(main, 'w012-shop');
  } finally {
    await kiosk.close();
  }
});

test('a course place opens its 상세, and 뒤로 brings the same result back', async () => {
  test.slow();
  const kiosk = await launchKiosk({ site: 'W012', apiBase: api.url });
  try {
    const { main } = kiosk;
    await expect(main.getByText("'롯데' 뭐하지", { exact: true }).first()).toBeVisible({ timeout: 30_000 });
    // Midday, so the places after the film are open whatever the runner's clock (CI is UTC). The
    // showtimes are the sample ones, drawn from the same clock.
    const noon = new Date();
    noon.setHours(13, 0, 0, 0);
    await main.clock.setFixedTime(noon);
    await main.getByText("'롯데' 뭐하지", { exact: true }).first().click();
    // ① 나만의 코스 → ② 다음 → ③ (a session already chosen) → 코스 추천받기.
    await main.getByRole('button', { name: /나만의 코스/ }).click();
    await main.getByRole('button', { name: /^다음/ }).click();
    await main.getByRole('button', { name: /^코스 추천받기/ }).click();
    await expect(main.getByText(/^출발 지점 >/)).toBeVisible();
    const places = main.locator('button[data-stop="place"]');
    await expect(places.first()).toBeVisible();
    const count = await places.count();
    const names = await places.evaluateAll((els) => els.map((e) => e.getAttribute('data-name')));
    await shot(main, 'course-result-rows');

    await places.first().click();
    await expect(main.getByRole('heading', { name: names[0]!, exact: true })).toBeVisible();
    await shot(main, 'course-place-detail');
    await main.getByRole('button', { name: '뒤로' }).first().click();
    // The same course, not the input.
    await expect(main.getByText(/^출발 지점 >/)).toBeVisible();
    await expect(places).toHaveCount(count);
    expect(await places.evaluateAll((els) => els.map((e) => e.getAttribute('data-name')))).toEqual(names);
    // …and its 뒤로 is ③ again, not the old input.
    await main.getByRole('button', { name: '뒤로' }).first().click();
    await expect(main.getByRole('button', { name: /^코스 추천받기\s*\S/ })).toBeVisible();

    // Home drops it: the course opens on ① 코스 유형 again.
    await home(main);
    await main.getByText("'롯데' 뭐하지", { exact: true }).first().click();
    await expect(main.getByRole('button', { name: /나만의 코스/ })).toBeVisible();
    expect(appWindowErrors(kiosk.errors).filter((e) => !e.includes('hand-camera-missing'))).toEqual([]);
  } finally {
    await kiosk.close();
  }
});
