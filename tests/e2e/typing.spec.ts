// The search fields that filter their own page: 렌트카, 항공편 and 롯데's 층별 안내. The pages that open
// a result list are in search.spec and jeju.spec.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { REPO_ROOT, launchKiosk } from './support/launch';

const AIRPORT_SHOPS = 'GET /api/shops/v2?region=JEJU_AIRPORT';

/** The recorded 렌트카 rows three times over: more than one screen of them. */
function manyRentcars(): unknown[] {
  const dir = join(REPO_ROOT, 'tests/e2e/fixtures/api');
  const fixture = readdirSync(dir)
    .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as { key: string; body: { data: Record<string, unknown>[] } })
    .find((f) => f.key === AIRPORT_SHOPS);
  const rows = (fixture?.body.data ?? []).filter((r) => r['baseCategoryKr'] === '렌트카');
  return [0, 1, 2].flatMap((n) => rows.map((r) => ({ ...r, id: Number(r['id']) + n * 100_000 })));
}

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({ answers: { [AIRPORT_SHOPS]: manyRentcars() } });
});
test.afterAll(async () => api.close());

const button = (main: Page, name: string | RegExp) =>
  main.getByRole('button', { name, exact: true }).locator('visible=true').first();

/** A key of the on-screen keyboard. The field is a div with the button role, and can read the same. */
const key = (main: Page, name: string) =>
  main.locator('button', { hasText: new RegExp(`^${name}$`) }).locator('visible=true').first();

const type = async (main: Page, letters: string): Promise<void> => {
  for (const letter of letters) await key(main, letter).click();
};

/** With DUMP_DIR set: every element's place, text and colour, to compare two builds. */
async function dump(main: Page, name: string): Promise<void> {
  const dir = process.env['DUMP_DIR'];
  if (!dir) return;
  await main.waitForTimeout(500);
  const rows = await main.evaluate(() => {
    const root = document.querySelector('#root')!.getBoundingClientRect();
    const px = (v: number) => Math.round((v / root.height) * 3840);
    const board = [...document.querySelectorAll('#root *')].find((e) => px(e.getBoundingClientRect().width) === 2160)!.getBoundingClientRect();
    return [...document.querySelectorAll('#root *')].map((e) => {
      const r = e.getBoundingClientRect();
      const c = getComputedStyle(e);
      const text = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('');
      return [e.tagName, px(r.x - board.x), px(r.y - board.y), px(r.width), px(r.height), c.color, c.backgroundColor, c.fontSize, text].join('|');
    });
  });
  writeFileSync(join(dir, `${name}.txt`), rows.filter((r) => !/\d{4}-\d\d-\d\d|:\d\d/.test(r)).join('\n'));
}

/** 제주공항 boots into the 점검 notice until staff lift it (maintenance.spec). */
async function openAirport() {
  const kiosk = await launchKiosk({ site: 'W008', apiBase: api.url });
  await kiosk.main.evaluate(() => localStorage.setItem('jeju.maintenanceLifted', '1'));
  await kiosk.main.reload();
  return kiosk;
}

test('W008 렌트카 filters as it is typed, and Enter keeps what was typed', async () => {
  const kiosk = await openAirport();
  const { main } = kiosk;
  const field = main.locator('[class*="searchField"]').locator('visible=true').first();
  try {
    await button(main, /^렌트카/).click();
    await expect(button(main, '아래로')).toBeVisible();
    await dump(main, 'rentcar');
    await field.click();
    await dump(main, 'rentcar-open');
    await type(main, 'ㅋㅋㅋ');
    await expect(field).toContainText('ㅋㅋㅋ');
    await expect(main.locator('[data-voice-state="empty"]')).toBeVisible();
    await dump(main, 'rentcar-typed');
    await button(main, '검색').click();
    await expect(key(main, 'ㅋ')).toHaveCount(0);
    await expect(field).toContainText('ㅋㅋㅋ');
    await dump(main, 'rentcar-done');
  } finally {
    await kiosk.close();
  }
});

test('W008 항공편 clears what was typed when the tab changes', async () => {
  const kiosk = await openAirport();
  const { main } = kiosk;
  const field = main.locator('[role="button"][class*="_search_"]').locator('visible=true').first();
  try {
    await main.getByText(/운항\s*정보 더보기|항공편 더보기|더보기/).locator('visible=true').first().click();
    await expect(field).toBeVisible();
    const placeholder = (await field.textContent()) ?? '';
    await dump(main, 'flights');
    await field.click();
    await dump(main, 'flights-open');
    await type(main, 'ㄱㅏ');
    await expect(field).toContainText('가');
    await dump(main, 'flights-typed');
    await button(main, '검색').click();
    await expect(field).toHaveText('가');
    await button(main, /^도착/).click();
    await expect(field).toHaveText(placeholder);
    // What was cleared does not come back with the next letter.
    await field.click();
    await type(main, 'ㄴ');
    await expect(field).toHaveText('ㄴ');
    await dump(main, 'flights-retyped');
  } finally {
    await kiosk.close();
  }
});

test('W013 층별 안내 says what it could not find', async () => {
  const kiosk = await launchKiosk({ site: 'W013', apiBase: api.url });
  const { main } = kiosk;
  const field = main.locator('[class*="_search_"]').locator('visible=true').first();
  try {
    await button(main, '화장실').click();
    await expect(button(main, '7F 현위치')).toBeVisible();
    // With a category on, its places keep the panel the message is in.
    await button(main, /^화장실$/).click();
    await dump(main, 'floor');
    await field.click();
    await type(main, 'ㅋㅋ');
    await expect(field).toContainText('ㅋㅋ');
    await dump(main, 'floor-typed');
    await button(main, '검색').click();
    await expect(main.getByText('‘ㅋㅋ’을(를) 찾지 못했어요')).toBeVisible();
    await expect(field).toContainText('ㅋㅋ');
    await dump(main, 'floor-done');
  } finally {
    await kiosk.close();
  }
});
