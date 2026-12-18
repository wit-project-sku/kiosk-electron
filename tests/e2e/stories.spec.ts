// 오늘의 사연 (롯데, 혜화): the approved stories in a list, one opened in the site's colours, and the
// page without any.
import { expect, test } from '@playwright/test';
import { startFakeApi } from './support/fake-api';
import { launchKiosk, type Site } from './support/launch';

const story = (id: number, type: 'PHOTO' | 'TEXT', title: string) => ({
  id,
  type,
  title,
  body: `${title} 이야기`,
  mediaUrl: type === 'PHOTO' ? '{{BASE}}/img/story.png' : null,
  durationSeconds: null,
  displayName: '하늘',
  approvedAt: '2026-12-17T10:21:00',
});
const STORIES = [story(1, 'PHOTO', '첫 연극'), story(2, 'TEXT', '생일 축하')];

const CASES: readonly { site: Site; kiosk: number; page: string }[] = [
  { site: 'W013', kiosk: 13, page: 'rgb(42, 35, 32)' },
  // 혜화's main colour.
  { site: 'W015', kiosk: 15, page: 'rgb(0, 88, 78)' },
];

for (const { site, kiosk: number, page } of CASES) {
  for (const stories of [STORIES, []]) {
    test(`${site} 오늘의 사연 with ${stories.length} stories`, async () => {
      const api = await startFakeApi({
        answers: { [`GET /api/stories?kioskId=${number}`]: stories },
      });
      const kiosk = await launchKiosk({ site, apiBase: api.url });
      const { main } = kiosk;
      const button = (name: string | RegExp) =>
        main.getByRole('button', { name }).locator('visible=true').first();
      try {
        await button(/오늘의 사연/).click();
        await expect(main.getByText('앱으로 사연 보내기', { exact: true })).toBeVisible();
        if (stories.length === 0) {
          await expect(main.getByText('아직 사연이 없습니다', { exact: true })).toBeVisible();
          return;
        }
        await expect(main.getByText('사연 2개')).toBeVisible();
        await button(/첫 연극/).click();
        await expect(main.locator('[class*="view_root"]')).toHaveCSS('background-color', page);
        await expect(main.getByText('첫 연극 이야기')).toBeVisible();
        await expect(button(/이전/)).toBeDisabled();
        await button(/다음/).click();
        await expect(main.getByText('생일 축하 이야기')).toBeVisible();
        // The tag goes back to the list.
        await button('오늘의 사연').click();
        await expect(main.getByText('사연 2개')).toBeVisible();
      } finally {
        await kiosk.close();
        await api.close();
      }
    });
  }
}
