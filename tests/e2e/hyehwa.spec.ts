// 혜화 (W015) home: 오색시장's arrangement, with a picture on every tile.
import { expect, test } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({ mode: 'replay' });
});
test.afterAll(async () => api.close());

test('W015 home draws the 오색시장 arrangement with its own notice and tiles', async () => {
  const kiosk = await launchKiosk({ site: 'W015', apiBase: api.url });
  try {
    const { main } = kiosk;
    // .first(): TAX-FREE waits behind the home with the same brand and ♿ bar.
    await expect(main.getByText('HYEHWA', { exact: true }).first()).toBeVisible();
    // The 공지 is the mascot's: its picture, the title, then two lines as the 시안 breaks them.
    await expect(main.getByTestId('home-notice-title')).toHaveText('여기는 혜화');
    await expect(main.getByTestId('home-notice')).toHaveText(
      '혜화의 마스코트 ‘HYEHWA’와 함께 연극 무대 의상을 입고 주인공이 되어보세요!',
    );
    await expect(main.getByTestId('home-notice-art')).toBeVisible();

    // 오색시장's 오늘의 상점 board, filled from the 혜화 catalogue.
    const board = main.getByTestId('notice-board');
    await expect(board).toContainText('오늘의 상점');
    await expect(board).toContainText('종로구');
    await expect(main.getByText('상점 정보 더보기')).toBeVisible();

    const tiles = main.getByTestId('hyehwa-tile');
    await expect(tiles).toHaveCount(12);
    for (const tile of await tiles.all()) await expect(tile.locator('img')).toBeVisible();

    // 2026-12-23: 뭐먹지 + 뭐사지 are 꿀Pick, 연극 안내 took 위드마켓's card, 미술관 moved up for 위드마켓.
    const names = ['공연장', '꿀Pick', '숙박안내', '미술관', '여기는', '안녕', '도와줘', '위드'];
    for (const [i, name] of names.entries()) await expect(tiles.nth(i)).toContainText(name);
    await expect(main.getByTestId('hyehwa-quick')).toContainText(['뭐하지', '연극 안내', '오늘의 사연']);
    await expect(main.getByTestId('hyehwa-quick').locator('img')).toHaveCount(3);
    await expect(main.getByText('인사', { exact: false })).toHaveCount(0);

    await expect(main.getByTestId('hyehwa-fillme').locator('img')).toBeVisible();
    // visible: the rail's closed 네비게이션 메뉴 carries the same title.
    await expect(
      main.getByText('스마트 헬스케어', { exact: true }).filter({ visible: true }),
    ).toBeVisible();
    await expect(main.getByText('PROMOTION', { exact: false })).toHaveCount(0);

    await expect(main.getByRole('button', { name: '메뉴' })).toBeVisible();
    await expect(main.getByRole('button', { name: '뒤로' })).toBeVisible();
    await main.screenshot({ path: test.info().outputPath('hyehwa-home.png') });
    const lowReach = main.getByRole('button', { name: '베리어프리 모드' });
    await lowReach.click();
    await expect(main.getByText('지금은 배리어프리 모드입니다.').first()).toBeVisible();
    await main.screenshot({ path: test.info().outputPath('hyehwa-home-low.png') });
    await lowReach.click();
    await expect(main.getByText('지금은 배리어프리 모드입니다.')).toHaveCount(0);

    // 언어선택 → English: the home reads the sheet's English, and none of the Korean is left.
    await main.getByRole('button', { name: '언어선택' }).click();
    await main.getByText('English', { exact: true }).click();
    await expect(
      main.getByText('Change Language', { exact: true }).filter({ visible: true }),
    ).toBeVisible();
    await main.screenshot({ path: test.info().outputPath('hyehwa-language.png') });
    await main.getByRole('button', { name: '홈', exact: true }).click();
    await expect(
      main.getByText("Today's Stories", { exact: true }).filter({ visible: true }),
    ).toBeVisible();
    await expect(main.getByText('Search about Hyehwa!')).toBeVisible();
    await expect(tiles.filter({ hasText: /[가-힣]/ })).toHaveCount(0);
    await main.screenshot({ path: test.info().outputPath('hyehwa-home-en.png') });
    for (const name of ['Русский', 'Tiếng Việt']) {
      await main.getByRole('button', { name: '언어선택' }).click();
      await main.getByText(name, { exact: true }).first().click();
      await main.getByRole('button', { name: '홈', exact: true }).click();
      await main.screenshot({
        path: test.info().outputPath(`hyehwa-home-${name.slice(0, 2)}.png`),
      });
      await lowReach.click();
      await main.screenshot({ path: test.info().outputPath(`hyehwa-low-${name.slice(0, 2)}.png`) });
      await lowReach.click();
    }
  } finally {
    await kiosk.close();
  }
});

test('W015 꿀Pick shows ten places with all their photos, and keeps them behind a 상세', async () => {
  const kiosk = await launchKiosk({ site: 'W015', apiBase: api.url });
  const { main } = kiosk;
  const shot = (name: string) =>
    main.screenshot({ path: test.info().outputPath(`hyehwa-${name}.png`) });
  const back = () => main.getByRole('button', { name: '뒤로', exact: true }).first().click();
  const lowReach = main.getByRole('button', { name: '베리어프리 모드' });
  const places = main.locator('button[class*="_stacked_"]');
  const names = () => places.locator('[class*="_name_"]').allInnerTexts();
  try {
    const heading = main.getByRole('heading', { name: "'혜화' 꿀Pick" });
    await main.getByRole('button', { name: /꿀Pick/ }).click();
    await expect(heading).toBeVisible();
    await expect(main.getByText('맛집과 쇼핑을 모았어요!')).toBeVisible();
    await expect(
      main.getByText('*모든 추천코스는 혜화지역 기준으로 제작되었습니다.'),
    ).toBeVisible();
    await expect(main.getByRole('heading', { name: '추천 10 Pick' })).toBeVisible();
    // Six of the recorded restaurants and shops have four photos; 돼봉삼겹살 and 끄적끄적작업실 have three.
    await expect(places).toHaveCount(6);
    await expect(main.getByText('돼봉삼겹살 대학로점')).toHaveCount(0);
    await expect(main.getByText('끄적끄적작업실')).toHaveCount(0);
    for (const place of await places.all()) await expect(place.locator('img')).toHaveCount(2);
    await shot('pick');

    // 뒤로 from a 상세 finds the same places in the same order.
    const dealt = await names();
    await places.last().click();
    await expect(places).toHaveCount(0);
    await expect(heading).toBeVisible();
    await shot('detail');
    await lowReach.click();
    await shot('detail-low');
    await back();
    await expect(places).toHaveCount(6);
    expect(await names()).toEqual(dealt);
    await expect(places.last()).toBeInViewport();
    await shot('pick-low');
    await lowReach.click();

    // The promo opens 검색.
    await main.locator('button[data-banner]').first().click();
    await expect(main.getByRole('heading', { name: '검색' })).toBeVisible();
    await back();

    // 오늘의 상점 returns to the home, not to 꿀Pick.
    await main.getByText('상점 정보 더보기').click();
    await expect(main.getByTestId('notice-board')).toHaveCount(0);
    await back();
    await expect(main.getByTestId('notice-board')).toBeVisible();

    await main.getByRole('button', { name: '언어선택' }).click();
    await main.getByText('English', { exact: true }).click();
    await main.getByRole('button', { name: '홈', exact: true }).click();
    await main.getByRole('button', { name: /^Hyehwa Picks/ }).click();
    await expect(main.getByRole('heading', { name: 'Hyehwa Picks' })).toBeVisible();
    await expect(main.getByRole('heading', { name: 'Top 10 Picks' })).toBeVisible();
    await shot('pick-en');
  } finally {
    await kiosk.close();
  }
});

test("W015 꿀Pick's cards open 뭐하지's food and shopping courses, and 뒤로 returns to it", async () => {
  const kiosk = await launchKiosk({ site: 'W015', apiBase: api.url });
  const { main } = kiosk;
  const back = () => main.getByRole('button', { name: '뒤로', exact: true }).first().click();
  const submit = main.getByRole('button', { name: '코스 추천받기' });
  const picks = main.getByRole('heading', { name: '추천 10 Pick' });
  const lastAsked = () =>
    api.requests.filter((r) => r.key === 'POST /api/courses/recommend').at(-1)?.body;
  try {
    await main.getByRole('button', { name: /꿀Pick/ }).click();
    for (const [card, theme, interest] of [
      [/뭐먹지/, /맛집·감성/, '2-한식'],
      [/뭐사지/, /쇼핑·로컬/, '4-공방/공예'],
    ] as const) {
      await main.getByRole('button', { name: card }).click();
      await expect(main.getByRole('heading', { name: "'혜화' 뭐하지", exact: true })).toBeVisible();
      await submit.click();
      await expect(main.getByRole('tab', { name: '실시간 코스' })).toBeVisible();
      const asked = lastAsked();
      expect(asked).toMatchObject({ interests: expect.arrayContaining([interest]) });
      // 결과 → 질문 → 꿀Pick.
      await back();
      await expect(submit).toBeVisible();
      await back();
      await expect(picks).toBeVisible();

      // The same card of 뭐하지 asks the same, and its 뒤로 stays in 뭐하지.
      await back();
      await main.getByRole('button', { name: /뭐하지/ }).click();
      await main.getByRole('button', { name: theme }).click();
      await submit.click();
      await expect(main.getByRole('tab', { name: '실시간 코스' })).toBeVisible();
      expect((lastAsked() as { interests: string[] }).interests).toEqual(
        (asked as { interests: string[] }).interests,
      );
      await back();
      await back();
      await expect(main.getByRole('button', { name: theme })).toBeVisible();
      await back();
      await main.getByRole('button', { name: /꿀Pick/ }).click();
    }
  } finally {
    await kiosk.close();
  }
});

test('W015 뭐하지 asks the course API for 혜화 and opens a stop of the route', async () => {
  const kiosk = await launchKiosk({ site: 'W015', apiBase: api.url });
  const { main } = kiosk;
  const shot = (name: string) =>
    main.screenshot({ path: test.info().outputPath(`hyehwa-${name}.png`) });
  const heading = main.getByRole('heading', { name: "'혜화' 뭐하지", exact: true });
  const back = () => main.getByRole('button', { name: '뒤로', exact: true }).first().click();
  const submit = main.getByRole('button', { name: '코스 추천받기' });
  const lastAsked = () =>
    api.requests.filter((r) => r.key === 'POST /api/courses/recommend').at(-1)?.body;
  try {
    await main.getByRole('button', { name: /뭐하지/ }).click();
    await expect(heading).toBeVisible();
    await shot('course');

    // 커스텀 코스: the tiles are the 혜화 catalogue's, without 숙박 and 도와줘.
    await main.getByRole('button', { name: /나만의 코스/ }).click();
    await expect(main.getByRole('button', { name: '한옥숙소' })).toHaveCount(0);
    await expect(main.getByRole('button', { name: '편의점' })).toHaveCount(0);
    await main.getByRole('button', { name: '카페/디저트' }).click();
    await main.getByRole('button', { name: '연극 극장' }).click();
    await shot('course-custom');
    await submit.click();
    await expect(main.getByRole('tab', { name: '실시간 코스' })).toBeVisible();
    expect(lastAsked()).toMatchObject({
      region: 'HYEHWA',
      interests: ['8-카페/디저트', '1-연극 극장'],
      duration: '2-4',
      numberOfPeople: 2,
    });
    await shot('course-result');

    await main.getByRole('button', { name: /아트포레스트/ }).click();
    await expect(heading).toBeVisible();
    await expect(main.getByRole('tab')).toHaveCount(0);
    await shot('course-detail');
    await back();
    await expect(main.getByRole('tab', { name: '실시간 코스' })).toBeVisible();

    // 뒤로 returns to the answers, then to the cards; a card sends its own presets.
    await back();
    await expect(submit).toBeVisible();
    await back();
    await main.getByRole('button', { name: /가족·체험/ }).click();
    await submit.click();
    await expect(main.getByRole('tab', { name: '실시간 코스' })).toBeVisible();
    expect(lastAsked()).toMatchObject({ interests: ['1-연극 극장', '8-놀거리'] });
  } finally {
    await kiosk.close();
  }
});

test('W015 숙박안내, 혜화동 공연장, 혜화 미술관 and 여기는 혜화 each show their own venues', async () => {
  const kiosk = await launchKiosk({ site: 'W015', apiBase: api.url });
  const { main } = kiosk;
  const shot = (name: string) =>
    main.screenshot({ path: test.info().outputPath(`hyehwa-${name}.png`) });
  const back = () => main.getByRole('button', { name: '뒤로', exact: true }).first().click();
  const heading = (name: string) => main.getByRole('heading', { name, exact: true });
  const initialRow = main.getByRole('button', { name: 'ㄱ', exact: true });
  try {
    await expect(main.getByText('고궁안내')).toHaveCount(0);
    await expect(main.getByText('혜화 극장', { exact: true })).toHaveCount(0);

    await main.getByRole('button', { name: /^숙박안내/ }).click();
    await expect(heading('숙박안내')).toBeVisible();
    // The server puts 호텔 first, but it holds one row: 한옥숙소 comes before it and is open.
    const tabs = main.getByRole('button', { name: /^(호텔|한옥숙소|게스트하우스)$/ });
    await expect(tabs).toHaveText(['한옥숙소', '호텔', '게스트하우스']);
    await expect(main.getByText('지후헌', { exact: true }).filter({ visible: true })).toBeVisible();
    await expect(initialRow).toHaveCount(0);
    await expect(main.getByText(/인사동/)).toHaveCount(0);
    await expect(main.getByText('혜화의 다양한 숙소를 만나보세요.')).toBeVisible();
    await shot('lodging');
    await back();

    // The server files these three under one base category; no screen may show another's rows.
    await main.getByRole('button', { name: /^혜화동 공연장/ }).click();
    await expect(heading('혜화동 공연장')).toBeVisible();
    await expect(initialRow).toBeVisible();
    await expect(
      main.getByText('아트포레스트', { exact: true }).filter({ visible: true }),
    ).toBeVisible();
    for (const other of ['딩딩딩', '서재', '신삼문'])
      await expect(main.getByText(other, { exact: true })).toHaveCount(0);
    await expect(main.getByRole('button', { name: '연극 극장', exact: true })).toHaveCount(0);
    await expect(main.getByText('대학로의 공연장을 찾아보세요.')).toBeVisible();
    await shot('theater');
    await back();

    await main.getByRole('button', { name: /^혜화 미술관/ }).click();
    await expect(heading('혜화 미술관')).toBeVisible();
    await expect(main.getByText('아트포레스트', { exact: true })).toHaveCount(0);
    await expect(main.getByText('혜화의 전시관과 미술관을 둘러보세요.')).toBeVisible();
    await shot('museum');
    await main.getByText('딩딩딩', { exact: true }).click();
    await expect(heading('혜화 미술관')).toBeVisible();
    await back();
    await expect(initialRow).toBeVisible();
    await back();

    await main.getByRole('button', { name: /^여기는 혜화/ }).click();
    await expect(heading('여기는 혜화')).toBeVisible();
    await expect(
      main.getByText('관광명소', { exact: true }).filter({ visible: true }),
    ).toBeVisible();
    await expect(main.getByText('혜화의 역사와 문화유산을 만나보세요.')).toBeVisible();
    const cards = main.locator('[data-spot-id]');
    await expect(cards).toHaveCount(2);
    await main.waitForTimeout(2_000); // map tiles
    await shot('about');
    await main.getByRole('button', { name: 'ㅅ', exact: true }).click();
    await expect(cards).toHaveCount(2);
    await main.getByRole('button', { name: 'ㅋ', exact: true }).click();
    await expect(cards).toHaveCount(0);
    await main.getByRole('button', { name: 'ㅋ', exact: true }).click();
    await main.getByRole('button', { name: '베리어프리 모드' }).click();
    await shot('about-low');
    await main.getByRole('button', { name: '베리어프리 모드' }).click();
    await cards.first().click();
    await expect(heading('여기는 혜화')).toBeVisible();
    await expect(cards).toHaveCount(0);
    await shot('about-detail');
    await back();
    await expect(cards).toHaveCount(2);
  } finally {
    await kiosk.close();
  }
});

test('W015 도와줘 and the 화장실 button open one page, each on its own tab', async () => {
  const kiosk = await launchKiosk({ site: 'W015', apiBase: api.url });
  const { main } = kiosk;
  const shot = (name: string) =>
    main.screenshot({ path: test.info().outputPath(`hyehwa-${name}.png`) });
  const back = () => main.getByRole('button', { name: '뒤로', exact: true }).first().click();
  const heading = main.getByRole('heading', { name: "도와줘 '혜화'", exact: true });
  const tabs = main.getByRole('button', { name: /^(편의점|병원|약국|은행|화장실)$/ });
  try {
    await main.getByRole('button', { name: /^도와줘/ }).click();
    await expect(heading).toBeVisible();
    await expect(tabs).toHaveText(['편의점', '병원', '약국', '은행', '화장실']);
    await expect(main.getByText('GS25 명륜아남점')).toBeVisible();
    await main.getByRole('button', { name: '약국', exact: true }).click();
    await expect(
      main.getByText('인정온누리약국', { exact: true }).filter({ visible: true }),
    ).toBeVisible();
    await shot('help');
    await main.getByText('인정온누리약국', { exact: true }).click();
    await expect(heading).toBeVisible();
    await expect(tabs).toHaveCount(0);
    await back();
    await expect(heading).toBeVisible();
    await back();

    await main.getByRole('button', { name: '화장실', exact: true }).click();
    await expect(heading).toBeVisible();
    await expect(main.getByText(/개방화장실/).first()).toBeVisible();
    await expect(main.getByText('GS25 명륜아남점')).toHaveCount(0);
    await shot('restroom');
    await main
      .getByText(/개방화장실/)
      .first()
      .click();
    await expect(tabs).toHaveCount(0);
    await back();
    await expect(main.getByText(/개방화장실/).first()).toBeVisible();
  } finally {
    await kiosk.close();
  }
});

test("W015 TAX-FREE names WIT GLOBAL as the contact, never 인사동's", async () => {
  const kiosk = await launchKiosk({ site: 'W015', apiBase: api.url });
  const { main } = kiosk;
  const shot = (name: string) =>
    main.screenshot({ path: test.info().outputPath(`hyehwa-${name}.png`) });
  const heading = main.getByRole('heading', { name: 'TAX-FREE', exact: true });
  const merchant = main.getByRole('button', { name: '텍스프리 가맹점 신청' });
  try {
    // It waits behind the home, out of reach.
    await expect(main.getByTestId('notice-board')).toBeVisible();
    await expect(heading).toHaveCount(0);

    await main.getByRole('button', { name: /^TAX-FREE/ }).click();
    await expect(heading).toBeVisible();
    await expect(main.locator('webview[src*="linktaxfree"]')).toBeVisible();
    await main.getByRole('button', { name: '텍스프리 소개' }).click();
    await expect(main.getByRole('button', { name: 'Next page' })).toBeVisible();
    await shot('taxfree-intro');

    await merchant.click();
    const page = main.locator('[class*="merchant"] img');
    await expect(page).toBeVisible();
    // No Korean WIT GLOBAL page exists yet: the English one, not 인사동's Korean one.
    await expect(page).toHaveAttribute('src', /tab3-en/);
    await shot('taxfree-merchant');

    await main.getByRole('button', { name: '뒤로', exact: true }).first().click();
    await expect(main.getByTestId('notice-board')).toBeVisible();
    await main.getByRole('button', { name: /^TAX-FREE/ }).click();
    await expect(page).toHaveCount(0);
  } finally {
    await kiosk.close();
  }
});
