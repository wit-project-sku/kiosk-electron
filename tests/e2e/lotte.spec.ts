// 롯데 home (W012~W014): the 화면정의서 (2026-11-13) home, and every destination opens.
// Set LOTTE_SHOTS_DIR to also save a screenshot of each screen for review.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { FIXTURE_DIR, startFakeApi, type FakeApi } from './support/fake-api';
import { appWindowErrors, launchKiosk } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({ mode: 'replay' });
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
    if (fx.key === key)
      return fx.body.data.filter((x) => x.baseCategoryKr === base).map((x) => x.shopNameKr);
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
  await expect(main.getByText("'롯데' 뭐하지", { exact: true })).toBeVisible();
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
    // Building_Btn_*@W012 rows of the 롯데 sheet — W012 draws them as tiles with a '건물 안내' line
    // (홈-W011 8869:21862); the '›' pills are the department stores' and ♿'s.
    for (const b of ['롯데월드', '롯데백화점 잠실점', '롯데월드타워', '롯데월드몰']) {
      await expect(main.getByRole('button', { name: `${b} 건물 안내`, exact: true })).toBeVisible();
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
    await open("'롯데' 뭐하지", "'롯데' 뭐하지", 'course');
    await expect(main.getByRole('button', { name: '코스 추천받기' })).toBeDisabled();
    // 즐길 거리: 12 tiles, 영화 already in, up to three picks counted in the heading.
    await expect(main.getByRole('heading', { name: /^무엇을 하고 싶나요\?/ })).toBeVisible();
    await expect(
      main.getByRole('button', { name: '영화 코스에 포함', exact: true }),
    ).toBeDisabled();
    await expect(main.getByText('0 / 3 · 최대 3개', { exact: true })).toBeVisible();
    const tile = main
      .getByRole('button', {
        name: /^(맛집|카페·디저트|장보기|여성패션|남성패션|패션잡화|뷰티|스포츠|키즈|리빙|문화)$/,
      })
      .and(main.locator(':not([disabled])'))
      .first();
    await tile.click();
    await expect(main.getByText('1 / 3 · 최대 3개', { exact: true })).toBeVisible();
    await shot(main, 'course-input');
    await main
      .getByRole('button', { name: /^\d\d:\d\d$/ })
      .first()
      .click();
    await main.getByRole('button', { name: '2명', exact: true }).click();
    await main.getByRole('button', { name: '코스 추천받기' }).click();
    await expect(main.getByText('지금 여기', { exact: true })).toBeVisible();
    await expect(main.getByText('상영관 입장', { exact: true })).toBeVisible();
    await shot(main, 'course-result');
    await main.getByRole('button', { name: '다시 고르기' }).click();
    // Course_PickMovie — the 롯데 sheet copy (2026-11-29 sync).
    await expect(main.getByText('영화 · 회차 선택', { exact: true })).toBeVisible();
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
    await main.getByRole('button', { name: '롯데월드타워 건물 안내', exact: true }).click();
    await expect(main.getByText('롯데 월드 타워', { exact: true })).toBeVisible();
    await expect(main.getByText('어떤 정보를 찾으시나요?', { exact: true })).toBeVisible();
    await expect(main.getByText('서울스카이 전망대', { exact: true })).toBeVisible();
    await shot(main, 'building-detail-tower');
    await home(main);
    await main.getByRole('button', { name: '롯데월드몰 건물 안내', exact: true }).click();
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
    await expect(main.getByText('LOTTE To Do', { exact: true })).toBeVisible();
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
    await expect(main.getByText('오늘의 사연', { exact: true })).toBeVisible({ timeout: 30_000 });
    await shot(main, 'w012-home');
    // The panel's foot is kept for a 영화 예고편 (2026-12-15): no building art, no 건물 단추.
    await expect(
      main.getByRole('button', { name: /청량리점/ } /* Building_Btn@W013 */),
    ).toHaveCount(0);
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
    await main.getByText("'롯데' 뭐사지", { exact: true }).click();
    // 청량리's own catalogue, not 월드몰's.
    await expect(
      main
        .getByRole('button', {
          name: anyOf(fixtureShopNames('LOTTE_CHEONGNYANGNI', '롯데 뭐사지')),
        })
        .first(),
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
    await expect(main.getByText("'롯데' 뭐하지", { exact: true }).first()).toBeVisible({
      timeout: 30_000,
    });
    // Midday, so the places after the film are open whatever the runner's clock (CI is UTC). The
    // showtimes are the sample ones, drawn from the same clock.
    const noon = new Date();
    noon.setHours(13, 0, 0, 0);
    await main.clock.setFixedTime(noon);
    await main.getByText("'롯데' 뭐하지", { exact: true }).first().click();
    await main
      .getByRole('button', { name: /^\d\d:\d\d$/ })
      .first()
      .click();
    await main.getByRole('button', { name: '코스 추천받기' }).click();
    await expect(main.getByText('지금 여기', { exact: true })).toBeVisible();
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
    await expect(main.getByText('지금 여기', { exact: true })).toBeVisible();
    await expect(places).toHaveCount(count);
    expect(await places.evaluateAll((els) => els.map((e) => e.getAttribute('data-name')))).toEqual(
      names,
    );

    // Home drops it: the course opens on the input again.
    await home(main);
    await main.getByText("'롯데' 뭐하지", { exact: true }).first().click();
    await expect(main.getByRole('button', { name: '코스 추천받기' })).toBeDisabled();
    expect(appWindowErrors(kiosk.errors).filter((e) => !e.includes('hand-camera-missing'))).toEqual(
      [],
    );
  } finally {
    await kiosk.close();
  }
});
