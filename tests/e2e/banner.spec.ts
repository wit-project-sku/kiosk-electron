// Banners: at the foot of every page, and flush under the mode bar in ♿ (components/BannerSlot),
// with nothing of the page under the banner or past the foot of the screen.
import { expect, test, type Page } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { IpcChannels, IpcEvents } from '@shared/ipc/channels';
import { launchKiosk, type LaunchedKiosk, type Site } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({ mode: 'replay' });
});
test.afterAll(async () => api.close());

const FOOT = { top: 3267, height: 573 };
const UNDER_BAR = { top: 146, height: 573 };

interface Layout {
  banners: { top: number; height: number }[];
  /** Buttons drawn over a banner, or past the foot where nothing scrolls them into view. */
  lost: string[];
}

/** The page on show, in artboard px. */
const measure = (main: Page): Promise<Layout> =>
  main.evaluate(() => {
    const root = document.querySelector('#root')!.getBoundingClientRect();
    const px = root.height / 3840;
    const seen = (el: Element): boolean =>
      el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
      !el.closest('[style*="width: 0px"]');
    const box = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { top: (r.top - root.top) / px, height: r.height / px, width: r.width / px };
    };
    const scrolls = (el: Element): boolean => {
      for (let p = el.parentElement; p; p = p.parentElement)
        if (/auto|scroll/.test(getComputedStyle(p).overflowY) && box(p).top + box(p).height <= 3841)
          return true;
      return false;
    };
    const banners = [...document.querySelectorAll('[data-banner]')].filter(seen).map(box);
    const lost = [...document.querySelectorAll('button:not([data-banner])')]
      .filter((el) => seen(el) && box(el).width > 0 && !scrolls(el))
      .filter((el) => {
        const { top, height } = box(el);
        return (
          top + height > 3841 ||
          banners.some((b) => top < b.top + b.height - 1 && top + height > b.top + 1)
        );
      })
      .map(
        (el) => `${el.getAttribute('aria-label') ?? el.textContent} @${Math.round(box(el).top)}`,
      );
    return {
      banners: banners.map((b) => ({ top: Math.round(b.top), height: Math.round(b.height) })),
      lost,
    };
  });

/** 혜화 ships no art of its own: hand the window a server banner. */
const serveBanner = ({ app }: LaunchedKiosk): Promise<void> =>
  app.evaluate(
    ({ BrowserWindow, ipcMain }, [list, changed]) => {
      const art =
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2160 573"><rect width="2160" height="573" fill="#49a"/></svg>';
      const banner = {
        bannerId: 1,
        imageUrl: `data:image/svg+xml,${encodeURIComponent(art)}`,
        sortOrder: 0,
        startDate: '',
        endDate: '',
      };
      ipcMain.removeHandler(list);
      ipcMain.handle(list, () => ({ ok: true, value: [banner] }));
      for (const window of BrowserWindow.getAllWindows()) window.webContents.send(changed, null);
    },
    [IpcChannels.BannersList, IpcEvents.BannersChanged] as const,
  );

interface Visit {
  name: string;
  /** Buttons (or text) to tap from the home, in order. */
  path: readonly (string | RegExp)[];
  /** Where ♿ puts the banner, if not at UNDER_BAR. */
  low?: { top: number; height: number };
}

const CARD = /__card__/;
const PAGES: readonly { site: Site; visits: readonly Visit[] }[] = [
  {
    site: 'W001',
    visits: [
      { name: '언어선택', path: [/언어|^KR/] },
      { name: '이벤트', path: [/이벤트/] },
      { name: '뭐하지', path: [/(뭐|모)하지/] },
      { name: '추천코스', path: [/(뭐|모)하지/, /맛집·감성/] },
      { name: '상세', path: [/뭐먹지/, CARD] },
    ],
  },
  {
    site: 'W004',
    visits: [
      { name: '언어선택', path: [/언어|^KR/] },
      { name: '이벤트', path: [/이벤트/] },
      { name: '뭐하지', path: [/(뭐|모)하지/] },
      { name: '상세', path: [/뭐먹지/, CARD] },
    ],
  },
  {
    site: 'W005',
    visits: [
      { name: '언어선택', path: [/언어|^KR/] },
      { name: '이벤트', path: [/이벤트/] },
      { name: '지역화폐', path: [/지역화폐/] },
      { name: '상세', path: [/뭐먹지/, CARD] },
    ],
  },
  {
    site: 'W009',
    visits: [
      { name: '이벤트', path: [/이벤트/] },
      { name: '손톱 분석', path: [/스마트 헬스케어/] },
    ],
  },
  {
    site: 'W012',
    visits: [
      { name: '뭐하지', path: [/뭐하지/] },
      { name: '추천코스', path: [/뭐하지/, /롯데 추천 코스/] },
      { name: '나만의 코스', path: [/뭐하지/, /나만의 코스/] },
      // No room to drop by the bar as well: the banner is cropped (LottePageFrame lowReachTight).
      {
        name: '영화 시간',
        path: [/뭐하지/, /나만의 코스/, /^다음/],
        low: { top: 146, height: 427 },
      },
      { name: '영화 나눔', path: [/영화 나눔/] },
      { name: '오늘의 사연', path: [/사연/] },
      { name: '손톱 분석', path: [/스마트 헬스케어/] },
    ],
  },
  {
    site: 'W015',
    visits: [
      { name: '언어선택', path: [/언어|^KR/] },
      { name: '뭐하지', path: [/(뭐|모)하지/] },
      { name: '추천코스', path: [/(뭐|모)하지/, /맛집·감성/] },
      { name: '꿀Pick', path: [/꿀Pick/] },
      { name: '위드마켓', path: [/위드마켓/] },
      { name: '상세', path: [/꿀Pick/, CARD] },
      { name: '손톱 분석', path: [/스마트 헬스케어/] },
    ],
  },
];

for (const { site, visits } of PAGES)
  test(`${site} banners sit at the foot, and under the mode bar in ♿`, async () => {
    test.setTimeout(240_000);
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const { main } = kiosk;
    const tap = async (target: string | RegExp): Promise<void> => {
      const el =
        target === CARD
          ? main.locator('button[class*="_card_"]')
          : main.getByRole('button', { name: target }).or(main.getByText(target));
      await el.locator('visible=true').first().click();
    };
    const lowReach = /저상 화면|낮은 화면|베리어프리|배리어프리/;
    const toggle = () =>
      main.getByRole('button', { name: lowReach }).locator('visible=true').first().click();
    const home = () =>
      main
        .getByRole('button', { name: /^홈(으로)?$/ })
        .locator('visible=true')
        .first()
        .click();
    try {
      await serveBanner(kiosk);
      for (const { name, path, low = UNDER_BAR } of visits) {
        await test.step(name, async () => {
          for (const target of path) await tap(target);
          await expect
            .poll(async () => (await measure(main)).banners, { message: `${name} standing` })
            .toEqual([FOOT]);
          await toggle();
          await expect
            .poll(async () => (await measure(main)).banners, { message: `${name} ♿` })
            .toEqual([low]);
          await main.screenshot({ path: test.info().outputPath(`${site}-${name}-low.png`) });
          expect.soft((await measure(main)).lost, `${name} ♿`).toEqual([]);
          await toggle();
          await home();
        });
      }
    } finally {
      await kiosk.close();
    }
  });

// 화성's photo flow takes 오색's layout, and once took only 오색's ♿ shift back: the banner, the
// background and the rail all hung 146 too low.
for (const site of ['W004', 'W005'] as const)
  test(`${site} 한복 설명 keeps the banner whole at the foot in ♿`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const { main } = kiosk;
    const button = (name: string | RegExp) =>
      main.getByRole('button', { name }).locator('visible=true').first();
    try {
      await button(/저상 화면|베리어프리 모드/).click();
      await button(/사진 ?촬영/).click();
      await main.locator('button[class*="hanbokInfo"]').locator('visible=true').first().click();
      await expect.poll(async () => (await measure(main)).banners).toEqual([FOOT]);
      await main.screenshot({ path: test.info().outputPath(`${site}-hanbok-info-low.png`) });
    } finally {
      await kiosk.close();
    }
  });

/** Put the photo flow on a phase, as main would after a capture. */
const toPhase = async ({ app, main }: LaunchedKiosk, phase: string): Promise<void> => {
  const state = await main.evaluate(async () => {
    const { api: bridge } = window as unknown as {
      api: { photo: { getWorkflow(): Promise<{ value?: object }> } };
    };
    return (await bridge.photo.getWorkflow()).value;
  });
  await app.evaluate(
    ({ BrowserWindow }, [channel, next]) => {
      for (const window of BrowserWindow.getAllWindows()) window.webContents.send(channel, next);
    },
    [IpcEvents.PhotoWorkflowChanged, { ...state, phase, resultFileName: 'e2e.png' }] as const,
  );
};

// W001 · W009 · W015 show the photo, W011 the store; 롯데 takes 제주's screens in its own header.
for (const site of ['W001', 'W009', 'W011', 'W012', 'W015'] as const)
  test(`${site} 한복 설명 and the photo result stack like every ♿ page`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const { main } = kiosk;
    const button = (name: string | RegExp) =>
      main.getByRole('button', { name }).locator('visible=true').first();
    const bottomOf = async (part: string): Promise<number> => {
      const box = await main
        .locator(`[class*="${part}"]`)
        .locator('visible=true')
        .first()
        .boundingBox();
      const root = await main.locator('#root').boundingBox();
      return ((box!.y + box!.height - root!.y) / root!.height) * 3840;
    };
    const shot = (name: string) =>
      main.screenshot({ path: test.info().outputPath(`${site}-${name}-low.png`) });
    try {
      await serveBanner(kiosk);
      await button(/저상 화면|낮은 화면|베리어프리|배리어프리/).click();
      await button(/사진 ?촬영|한복 촬영/).click();
      await main.locator('button[class*="guideInfo"]').locator('visible=true').first().click();
      await expect.poll(async () => (await measure(main)).banners).toEqual([UNDER_BAR]);
      // The outfits end above the card that explains them.
      const card = await main.locator('[class*="infoCard"]').boundingBox();
      // 인사동's recorded catalogue has no outfits to draw.
      const strip = main.locator('[class*="infoOutfits"]');
      if (await strip.count()) {
        const box = await strip.boundingBox();
        expect(box!.y + box!.height).toBeLessThanOrEqual(card!.y);
      }
      expect(await bottomOf('infoCard')).toBeLessThanOrEqual(3840);
      await shot('한복설명');
      await button('뒤로').click();

      await toPhase(kiosk, 'result');
      await button(/사진 보기|저장하기/).click();
      const actions = main.locator('[class*="payActions"], [class*="resultBottom"]');
      await expect(actions.first()).toBeVisible();
      await expect.poll(async () => (await measure(main)).banners).toEqual([UNDER_BAR]);
      expect((await measure(main)).lost).toEqual([]);
      await shot('결과');
    } finally {
      await kiosk.close();
    }
  });
