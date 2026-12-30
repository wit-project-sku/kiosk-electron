// The 공지 of the "여기는 …" kind: its text and picture roll together, once a minute.
import { expect, test, type Page } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk, type Site } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi();
});
test.afterAll(async () => api.close());

interface Case {
  site: Site;
  title: string;
  /** What each line says, and its picture. */
  lines: readonly (readonly [text: RegExp, art: RegExp])[];
}
const CASES: readonly Case[] = [
  {
    site: 'W001',
    title: '여기는 인사동',
    lines: [
      [/마스코트/, /notice-mascot/],
      [/전통의 멋/, /notice-hanok/],
      [/AR로/, /notice-ar/],
      [/추억/, /notice-photo/],
    ],
  },
  {
    site: 'W004',
    title: '여기는 오색시장',
    lines: [
      [/마스코트/, /notice-mascot/],
      [/오감/, /notice-market/],
      [/AR로/, /notice-ar/],
      [/사진/, /notice-photo/],
    ],
  },
  {
    site: 'W005',
    title: '여기는 화성휴게소',
    lines: [
      [/WITH/, /notice-with/],
      [/여행길/, /notice-rest/],
      [/AR로/, /notice-ar/],
      [/사진/, /notice-photo/],
    ],
  },
  {
    // W009, not W008: 제주공항 boots into its 시스템 점검 notice.
    site: 'W009',
    title: '여기는 제주도',
    lines: [
      [/은갈치/, /notice-season/],
      [/푸른 바다/, /notice-island/],
      [/AR로/, /notice-ar/],
      [/인생 사진/, /notice-photo/],
    ],
  },
  {
    site: 'W015',
    title: '여기는 혜화',
    lines: [
      [/마스코트/, /notice-mascot/],
      [/사연/, /notice-stories/],
      [/낭만/, /notice-stage/],
      [/AR로/, /notice-ar/],
    ],
  },
];

/**
 * Lets the test end a minute at once: `nextMinute()` in the page runs every one-minute timer.
 * Not `page.clock`: its install fails now and then on a slow machine, the page not being ready.
 */
async function holdMinutes(main: Page): Promise<void> {
  await main.addInitScript(() => {
    const minute = new Map<number, () => void>();
    const start = window.setInterval.bind(window);
    const stop = window.clearInterval.bind(window);
    const set = (run: () => void, ms?: number, ...args: unknown[]): number => {
      const id = start(run, ms, ...args);
      if (ms === 60_000) minute.set(id, run);
      return id;
    };
    const clear = (id?: number): void => {
      if (id !== undefined) minute.delete(id);
      stop(id);
    };
    Object.assign(window, {
      setInterval: set,
      clearInterval: clear,
      nextMinute: () => minute.forEach((run) => run()),
    });
  });
  await main.reload();
}

const nextMinute = (main: Page): Promise<void> =>
  main.evaluate(() => (window as unknown as { nextMinute: () => void }).nextMinute());

/** The roll in NoticeTicker.module.css, in seconds. */
const ROLL_SECONDS = 0.6;

/**
 * How long the line and the picture in view take to roll once, by the browser's own account. Not by
 * counting the places they are drawn in: a busy CI machine draws two or three frames in all.
 */
async function rollSeconds(main: Page): Promise<{ text: number; art: number }> {
  const picture = await main.getByTestId('home-notice-art').elementHandle();
  return main.getByTestId('home-notice').evaluate(
    (line, img) =>
      new Promise<{ text: number; art: number }>((resolve, reject) => {
        const took: { text?: number; art?: number } = {};
        const late = setTimeout(
          () => reject(new Error(`no roll ended: ${JSON.stringify(took)}`)),
          10_000,
        );
        const ended = (event: TransitionEvent): void => {
          const track = event.target as Node;
          if (event.propertyName !== 'transform') return;
          if (track.contains(line)) took.text = event.elapsedTime;
          if (img && track.contains(img)) took.art = event.elapsedTime;
          if (took.text === undefined || took.art === undefined) return;
          clearTimeout(late);
          document.removeEventListener('transitionend', ended, true);
          resolve({ text: took.text, art: took.art });
        };
        document.addEventListener('transitionend', ended, true);
        (window as unknown as { nextMinute: () => void }).nextMinute();
      }),
    picture,
  );
}

for (const { site, title, lines } of CASES)
  test(`${site} 공지 rolls its text and picture together`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    try {
      const { main } = kiosk;
      // Windows with 애니메이션 효과 off reports `reduce`, which once made the lines swap.
      await main.emulateMedia({ reducedMotion: 'reduce' });
      await holdMinutes(main);
      const notice = main.getByTestId('home-notice');
      const art = main.getByTestId('home-notice-art');
      const first = lines[0]!;
      await expect(main.getByTestId('home-notice-title')).toHaveText(title);
      await expect(notice).toHaveText(first[0]);
      await expect(art).toHaveAttribute('src', first[1]);

      // A swap ends at once.
      const { text, art: picture } = await rollSeconds(main);
      expect(text).toBeCloseTo(ROLL_SECONDS, 2);
      expect(picture).toBeCloseTo(ROLL_SECONDS, 2);

      // Each line comes with its own picture, and the last goes round to the first.
      for (const [copy, file] of [...lines.slice(1), first]) {
        await expect(notice).toHaveText(copy);
        await expect(art).toHaveAttribute('src', file);
        await main.waitForTimeout(700); // the roll's end
        await main.screenshot({ path: test.info().outputPath(`${site}${file.source}.png`) });
        await nextMinute(main);
      }
    } finally {
      await kiosk.close();
    }
  });

for (const { site } of CASES)
  test(`${site} 공지 stays clear of its panel's foot and board, in ♿ and other languages`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const { main } = kiosk;
    const inside = async (name: string): Promise<void> => {
      await main.waitForTimeout(300); // fitText
      const text = main.getByTestId('home-notice');
      const [outer, title, line, board, tallest] = await Promise.all([
        main.locator('[class*="_panel_"]').filter({ has: text }).last().boundingBox(),
        main.getByTestId('home-notice-title').boundingBox(),
        text.locator('[data-line]').boundingBox(),
        main
          .getByTestId('notice-board')
          .boundingBox({ timeout: 500 })
          .catch(() => null),
        // Every line, in artboard px on the screen's scale.
        main
          .locator('[data-line]')
          .evaluateAll((all) => Math.max(...all.map((el) => el.getBoundingClientRect().height))),
      ]);
      if (!outer || !title || !line) throw new Error('not drawn');
      await main.screenshot({ path: test.info().outputPath(`${site}-${name}.png`) });
      expect(title.y, name).toBeGreaterThan(outer.y);
      expect(line.y + tallest, name).toBeLessThan(board?.y ?? outer.y + outer.height);
    };
    try {
      await inside('ko');
      const low = main
        .getByRole('button', { name: /저상 화면|낮은 화면|베리어프리|배리어프리/ })
        .first();
      await low.click();
      await inside('ko-low');
      await low.click();
      for (const language of ['Русский', 'Tiếng Việt', 'ภาษาไทย']) {
        await main
          .getByRole('button', { name: /언어|^[A-Z]{2}$/ })
          .first()
          .click();
        await main.getByText(language, { exact: true }).first().click();
        await main.getByRole('button', { name: /^홈/ }).first().click();
        await inside(language.slice(0, 2));
      }
    } finally {
      await kiosk.close();
    }
  });
