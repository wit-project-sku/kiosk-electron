// 롯데 (W012–W015) customer display — every screen plays its 로시 clip from the real footage.
//
// Needs the real clips and subtitles, which the repository does not carry:
//   LOTTE_VIDEOS_DIR   a videos root whose `lotte/` holds the `LOCI=<Key>.mp4` files
//   LOTTE_SUBTITLES    a `/api/kiosks/{region}/subtitles/v2` response body (JSON file)
// Skipped without them (CI). Run: LOTTE_VIDEOS_DIR=… LOTTE_SUBTITLES=… npx playwright test lotteVideo
import { expect, test, type Page } from '@playwright/test';
import { createServer, type Server } from 'node:http';
import { readFileSync } from 'node:fs';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { findWindow, launchKiosk, type Site } from './support/launch';

const VIDEOS = process.env['LOTTE_VIDEOS_DIR'];
const SUBTITLES = process.env['LOTTE_SUBTITLES'];
test.skip(!VIDEOS || !SUBTITLES, 'LOTTE_VIDEOS_DIR / LOTTE_SUBTITLES not set');

/** Screen id → the clips it may show (a key with several clips cycles through them). */
const SCREENS: [string, string[]][] = [
  ['home', Array.from({ length: 10 }, (_, i) => `Default-${i + 1}`)],
  ['search', ['Search']],
  ['search_enter', ['Search_Enter']],
  ['search_detail', ['Search_Detail']],
  ['ai_search', ['AISearch-1']],
  ['ai_result', ['AISearch-2']],
  ['events', ['Event-1', 'Event-2']],
  ['eat', ['ToEat']],
  ['eat_category', ['ToEat_Category']],
  ['eat_detail', ['ToEat_Detail']],
  ['shop', ['ToBuy']],
  ['shop_category', ['ToBuy_Category']],
  ['shop_detail', ['ToBuy_Detail']],
  ['cinema', ['Cinema-1']],
  ['cinema_session', ['Cinema-2']],
  ['cinema_info', ['CinemaInfo-1', 'CinemaInfo-2']],
  ['movie_share', ['FilmShare-1', 'FilmShare-2']],
  ['stories', ['Story-1', 'Story-2']],
  ['about_facility', ['Here-1']],
  ['about_sights', ['Here-2']],
  ['about_nearby', ['Here-3']],
  ['building', ['Building-2']],
  ['building_intro', ['Building-1']],
  ['building_events', ['Building-1']],
  ['building_hotspots', ['Building-2']],
  ['hello_intro', ['Greeting-1']],
  ['hello_hobby', ['Greeting-2-1', 'Greeting-2-2', 'Greeting-2-3']],
  ['hello_health', ['Greeting-3-1', 'Greeting-3-2', 'Greeting-3-3']],
  ['fillme', ['SmartHealth-1']],
  ['restroom', ['Toilet']],
  ['photo', ['Photo']],
  ['photo_guide', ['Photo_SelectHanbok']],
  ['photo_creating', ['Photo_Creating-1', 'Photo_Creating-2', 'Photo_Creating-3']],
  ['photo_complete', ['Photo_Complete']],
  ['hanbok_explain', ['HanbokExplain']],
];

/** The preload bridge, typed for just the calls this spec makes (runs inside the page). */
interface KioskBridge {
  kiosk: { setScreen(s: string): Promise<unknown>; playWeatherVideo(k: string): Promise<unknown> };
  language: { set(l: string): Promise<unknown> };
}

let api: FakeApi;
let proxy: Server;
let proxyUrl = '';
test.beforeAll(async () => {
  api = await startFakeApi({ mode: 'replay' });
  const body = readFileSync(SUBTITLES ?? '', 'utf8');
  // The recorded catalogue for everything else; the 로시 subtitles for every 롯데 region.
  proxy = createServer(async (req, res) => {
    if (/^\/api\/kiosks\/LOTTE_[A-Z_]+\/subtitles\/v2/.test(req.url ?? '')) {
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(body);
    }
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const r = await fetch(api.url + (req.url ?? '/'), {
      method: req.method,
      headers: { 'content-type': 'application/json' },
      body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks),
    });
    res.writeHead(r.status, {
      'content-type': r.headers.get('content-type') ?? 'application/json',
    });
    res.end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise<void>((resolve) => proxy.listen(0, '127.0.0.1', resolve));
  const addr = proxy.address();
  proxyUrl = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`;
});
test.afterAll(async () => {
  await new Promise<void>((resolve) => proxy.close(() => resolve()));
  await api.close();
});

/** The clip the display is really playing: file stem, time, and any media error. */
async function playing(display: Page): Promise<{ file: string; t: number; err: number | null }[]> {
  return display.evaluate(() =>
    [...document.querySelectorAll('video')]
      .filter((v) => v.src.includes('/lotte/') && !v.paused && v.readyState >= 2)
      .map((v) => ({
        file: decodeURIComponent(v.src.split('/').pop() ?? '')
          .replace(/\.mp4$/, '')
          .replace(/^LOCI=/, ''),
        t: v.currentTime,
        err: v.error?.code ?? null,
      })),
  );
}

/** Wait until one of `files` plays and its time moves on (= frames really decode). */
async function expectPlays(display: Page, files: string[], what: string): Promise<string> {
  let first: { file: string; t: number } | undefined;
  await expect
    .poll(
      async () => {
        const hit = (await playing(display)).find((p) => files.includes(p.file) && p.err == null);
        if (!hit) return 'not playing';
        if (!first || first.file !== hit.file) first = hit;
        return hit.t > first.t + 0.3 ? 'advancing' : 'started';
      },
      { timeout: 30_000, intervals: [250, 500, 1000], message: `${what} → ${files.join(' | ')}` },
    )
    .toBe('advancing');
  return first?.file ?? '';
}

/**
 * Each clip on disk, played on its own in the display window — a key with several clips
 * (Default-1~10, Event-1·2 …) shows only one of them per visit, so the cycle is not proof.
 */
async function everyFileDecodes(display: Page): Promise<void> {
  const bad = await display.evaluate(async () => {
    const r = await (
      window as unknown as { api: { videos: { list(): Promise<unknown> } } }
    ).api.videos.list();
    const names = ((r as { value?: Record<string, string[]> }).value?.['lotte'] ?? []) as string[];
    const out: string[] = [];
    for (const name of names) {
      const v = document.createElement('video');
      v.muted = true;
      v.src = `media://video/lotte/${encodeURIComponent(name)}`;
      document.body.appendChild(v);
      const ok = await new Promise<boolean>((resolve) => {
        const t = setTimeout(() => resolve(false), 20_000);
        v.addEventListener('error', () => (clearTimeout(t), resolve(false)));
        v.addEventListener(
          'timeupdate',
          () => v.currentTime > 0.3 && (clearTimeout(t), resolve(true)),
        );
        void v.play().catch(() => resolve(false));
      });
      if (!ok) out.push(name);
      v.pause();
      v.removeAttribute('src');
      v.load();
      v.remove();
    }
    return { count: names.length, bad: out };
  });
  process.stdout.write(`decoded ${bad.count - bad.bad.length}/${bad.count} clips\n`);
  expect(bad.count).toBeGreaterThan(0);
  expect(bad.bad).toEqual([]);
}

/** The pages themselves report their tabs and stages (not only setScreen from the test). */
async function viaTouchScreen(main: Page, display: Page): Promise<void> {
  const home = async (): Promise<void> => {
    await main.getByRole('button', { name: '홈' }).first().click();
    await expectPlays(display, SCREENS[0]![1], 'home');
  };
  await main.getByText('여기는 롯데', { exact: true }).first().click();
  await expectPlays(display, ['Here-1'], '여기는 롯데');
  await main.getByRole('button', { name: /볼거리/ }).click();
  await expectPlays(display, ['Here-2'], '볼거리 tab');
  await main.getByRole('button', { name: /주변 명소/ }).click();
  await expectPlays(display, ['Here-3'], '주변 명소 tab');
  await home();

  await main.getByText("안녕 '로시'", { exact: true }).first().click();
  await expectPlays(display, ['Greeting-1'], '안녕 로시');
  await main.getByRole('button', { name: /취미생활/ }).click();
  await expectPlays(display, ['Greeting-2-1', 'Greeting-2-2', 'Greeting-2-3'], '취미생활 tab');
  await main.getByRole('button', { name: /건강습관/ }).click();
  await expectPlays(display, ['Greeting-3-1', 'Greeting-3-2', 'Greeting-3-3'], '건강습관 tab');
  await home();

  await main.getByText("'롯데' 뭐하지", { exact: true }).first().click();
  await expectPlays(display, ['AISearch-1'], '영화 전후 코스');
  await main
    .getByRole('button', { name: /^\d\d:\d\d$/ })
    .first()
    .click();
  await main.getByRole('button', { name: '2명', exact: true }).click();
  await main.getByRole('button', { name: '코스 추천받기' }).click();
  await expectPlays(display, ['AISearch-2'], '코스 결과');
  await home();

  await main.getByRole('button', { name: '롯데월드타워 건물 안내', exact: true }).click();
  // Every 롯데 building opens its 건물 상세 (its 핫스팟 list), which reports `building`.
  await expectPlays(display, ['Building-2'], '건물 상세');
  // Its 소개 button (롯데월드타워: 서울스카이) opens the 지점 소개 page → Building-1; 뒤로 → Building-2.
  await main
    .getByRole('button', { name: /서울스카이/ })
    .first()
    .click();
  await expectPlays(display, ['Building-1'], '지점 소개');
  await main.getByRole('button', { name: '뒤로' }).first().click();
  await expectPlays(display, ['Building-2'], '건물 상세 (back)');
  await home();
}

for (const site of ['W012', 'W013', 'W014', 'W015'] as Site[]) {
  test(`${site} display plays the 로시 clip of every screen`, async () => {
    test.setTimeout(site === 'W013' ? 600_000 : 120_000);
    const kiosk = await launchKiosk({
      site,
      apiBase: proxyUrl,
      displayWindow: true,
      env: { KIOSK_VIDEOS_DIR: VIDEOS ?? '' },
    });
    try {
      const display = await findWindow(kiosk.app, 'display.html');
      await expectPlays(display, ['Default-1'], `${site} idle`);
      if (site === 'W012') await viaTouchScreen(kiosk.main, display);
      // Every screen on one branch; the others only prove the set and the subtitles load.
      if (site !== 'W013') return;
      await everyFileDecodes(display);
      const report: string[] = [];
      for (const [screen, files] of SCREENS) {
        await kiosk.main.evaluate(
          (s) => (window as unknown as { api: KioskBridge }).api.kiosk.setScreen(s),
          screen,
        );
        report.push(`${screen} → ${await expectPlays(display, files, screen)}`);
      }
      for (const [key, file] of [
        ['Weather_Sunny', 'Weather_Sunny'],
        ['Weather_Rain', 'Weather_Rain'],
        ['Weather_Cold', 'Weather_Cold'],
      ] as const) {
        await kiosk.main.evaluate(
          (k) => (window as unknown as { api: KioskBridge }).api.kiosk.playWeatherVideo(k),
          key,
        );
        report.push(`${key} → ${await expectPlays(display, [file], key)}`);
      }
      for (const [lang, code] of [
        ['ko', 'KR'],
        ['en', 'EN'],
        ['ja', 'JP'],
        ['zh', 'CH'],
        ['vi', 'VN'],
        ['id', 'ID'],
        ['th', 'TH'],
        ['ru', 'RU'],
      ] as const) {
        await kiosk.main.evaluate(
          (l) => (window as unknown as { api: KioskBridge }).api.language.set(l),
          lang,
        );
        await kiosk.main.evaluate(() =>
          (window as unknown as { api: KioskBridge }).api.kiosk.setScreen('language'),
        );
        report.push(
          `language(${lang}) → ${await expectPlays(display, [`ChangeLanguage_${code}`], `language ${lang}`)}`,
        );
      }
      process.stdout.write(`${report.join('\n')}\n`);
      expect(kiosk.errors.filter((e) => /media|video/i.test(e))).toEqual([]);
    } finally {
      await kiosk.close();
    }
  });
}
