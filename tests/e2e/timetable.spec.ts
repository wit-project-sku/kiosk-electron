// 제주's timetables: the board on the home and the 운항정보 page, 여객터미널's sailings and 공항's flights.
// Nothing answers the timetable services in a test, so the rows are handed to the window as main would.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk, type LaunchedKiosk } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi();
});
test.afterAll(async () => api.close());

const SAILING = {
  shipName: '퀸제누비아2호',
  route: '제주-목포',
  duration: '04:30',
  place: '제주항 연안여객터미널',
  port: 'coastal',
};
const SAILINGS = {
  departures: [
    { ...SAILING, id: 's1', scheduledTime: '13:40', estimatedTime: '14:20', status: '지연' },
    { ...SAILING, id: 's2', scheduledTime: '17:00', status: '결항', note: '기상악화' },
    { ...SAILING, id: 's3', scheduledTime: '19:00', status: '정상운항' },
  ],
  arrivals: [{ ...SAILING, id: 's4', scheduledTime: '09:00', status: '정상운항' }],
};
const FLIGHT = { airline: '아시아나항공', flightNo: 'OZ8900', kind: 'domestic', gate: '7', belt: '3' };
const FLIGHTS = {
  departures: [
    { ...FLIGHT, id: 'f1', destination: '서울/김포', scheduledTime: '13:40', estimatedTime: '14:20', status: '지연' },
    { ...FLIGHT, id: 'f2', destination: '부산/김해', scheduledTime: '15:00', status: '탑승중' },
    { ...FLIGHT, id: 'f3', destination: '광주', scheduledTime: '16:00' },
  ],
  arrivals: [{ ...FLIGHT, id: 'f4', origin: '서울/김포', scheduledTime: '09:00', status: '도착' }],
};

/** What main sends when a timetable changes. */
const send = ({ app }: LaunchedKiosk, channel: string, rows: object): Promise<void> =>
  app.evaluate(
    ({ BrowserWindow }, message) => {
      for (const window of BrowserWindow.getAllWindows())
        window.webContents.send(message.channel, message.snapshot);
    },
    { channel, snapshot: { fetchedAt: new Date().toISOString(), ...rows } },
  );

/** With DUMP_DIR set: every element's place and look, to compare two builds. */
async function dump(main: Page, name: string): Promise<void> {
  const dir = process.env['DUMP_DIR'];
  if (!dir) return;
  await main.addStyleTag({ content: '*{animation:none!important;transition:none!important}' });
  await main.waitForTimeout(400);
  const rows = await main.evaluate(() => {
    const root = document.querySelector('#root')!.getBoundingClientRect();
    const px = (v: number) => Math.round((v / root.height) * 3840);
    const left = root.x + (root.width - (root.height * 2160) / 3840) / 2;
    const look = ['color', 'backgroundColor', 'fontSize', 'fontWeight', 'lineHeight', 'fontFamily', 'textAlign', 'whiteSpace', 'borderRadius', 'border', 'boxShadow', 'padding', 'textDecorationLine', 'opacity', 'zIndex'] as const;
    return [...document.querySelectorAll('#root *')].filter((e) => !['IMG', 'VIDEO'].includes(e.tagName)).map((e) => {
      const r = e.getBoundingClientRect();
      const c = getComputedStyle(e);
      const text = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('');
      return [e.tagName, px(r.x - left), px(r.y - root.y), px(r.width), px(r.height), ...look.map((k) => c[k]), text].join('|');
    });
  });
  writeFileSync(join(dir, `${name}.txt`), rows.filter((r) => !/\d{4}-\d\d-\d\d/.test(r) && !/^DIV\|-\d+\|0\|/.test(r)).join('\n'));
}

const button = (main: Page, name: string | RegExp) =>
  main.getByRole('button', { name }).locator('visible=true').first();
const setLanguage = (main: Page, lang: string): Promise<void> =>
  main.evaluate(async (l) => {
    await (window as unknown as { api: { language: { set(l: string): Promise<unknown> } } }).api.language.set(l);
  }, lang);

const CASES = [
  { site: 'W009', name: 'sailings', channel: 'event:sailings:changed', rows: SAILINGS, more: /운항 정보 더보기/, tab: /^연안항$/, note: '기상악화' },
  { site: 'W008', name: 'flights', channel: 'event:flights:changed', rows: FLIGHTS, more: /항공편 정보 더보기/, tab: null, note: null },
] as const;

for (const { site, name, channel, rows, more, tab, note } of CASES) {
  test(`${site} ${name}: the home shows the next one and 운항정보 lists them, standing and in ♿`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const { main } = kiosk;
    const low = button(main, '베리어프리 모드');
    try {
      if (site === 'W008') {
        await main.evaluate(() => localStorage.setItem('jeju.maintenanceLifted', '1'));
        await main.reload();
      }
      await expect(button(main, more)).toBeVisible();
      await send(kiosk, channel, rows);
      // Re-timed: the new time, and the old one struck through under it.
      const was = main.getByText('13:40', { exact: true }).locator('visible=true').first();
      await expect(main.getByText('14:20', { exact: true }).first()).toBeVisible();
      await expect(was).toHaveCSS('text-decoration-line', 'line-through');
      await dump(main, `${name}-home`);
      await low.click();
      await dump(main, `${name}-home-low`);
      await low.click();
      await setLanguage(main, 'en');
      await dump(main, `${name}-home-en`);
      await setLanguage(main, 'ko');

      await button(main, more).click();
      if (tab) await button(main, tab).click();
      await expect(main.getByText('14:20', { exact: true })).toBeVisible();
      await expect(was).toHaveCSS('text-decoration-line', 'line-through');
      if (note) await expect(main.getByText(note, { exact: true })).toBeVisible();
      await dump(main, `${name}-page`);
      await low.click();
      await dump(main, `${name}-page-low`);
      await low.click();
      await setLanguage(main, 'en');
      await dump(main, `${name}-page-en`);
      await setLanguage(main, 'ko');
      await button(main, /^도착$/).click();
      await expect(main.getByText('09:00', { exact: true })).toBeVisible();
      await dump(main, `${name}-page-arrivals`);
    } finally {
      await kiosk.close();
    }
  });
}
