// FillMe 손톱 촬영: the countdown waits for a hand on the nail camera (layouts/fillme/handGate.ts).
// Chromium's fake camera never shows a hand, so the visible path here is "wait → no-hand fallback
// → timed countdown → shot". The hand-present / hand-leaves paths are pinned by the unit tests
// (tests/unit/renderer/fillmeHandGate.web.test.ts); the real Arducam is checked on W007.
import { expect, test } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { appWindowErrors, launchKiosk } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi();
});
test.afterAll(async () => api.close());

const FAKE_LABEL = 'Arducam_16MP (e2e fake)';

test('W009 FillMe: no countdown without a hand, then the timed fallback takes the shot', async () => {
  test.setTimeout(120_000);
  const kiosk = await launchKiosk({ site: 'W009', apiBase: api.url });
  const logs: string[] = [];
  kiosk.main.on('console', (m) => {
    if (m.text().startsWith('[fillme-hand]')) logs.push(m.text());
  });
  try {
    const { main } = kiosk;
    // The nail camera is matched by name (Arducam). Give Chromium's fake camera that name —
    // in the page only, nothing in the app changes.
    await main.evaluate((label) => {
      const md = navigator.mediaDevices;
      const enumerate = md.enumerateDevices.bind(md);
      md.enumerateDevices = async () =>
        (await enumerate()).map((d) =>
          d.kind === 'videoinput'
            ? ({
                deviceId: d.deviceId,
                groupId: d.groupId,
                kind: d.kind,
                label,
                toJSON: () => ({}),
              } as MediaDeviceInfo)
            : d,
        );
      Object.defineProperty(MediaStreamTrack.prototype, 'label', { get: () => label });
    }, FAKE_LABEL);

    await main
      .getByRole('button', { name: '스마트 헬스케어' })
      .locator('visible=true')
      .first()
      .click();
    await main.getByRole('button', { name: '시작하기' }).click();

    const cam = main.getByTestId('fillme-cam');
    await expect(cam).toHaveAttribute('data-phase', 'prepare', { timeout: 20_000 });
    await expect
      .poll(() => logs.some((l) => l.startsWith('[fillme-hand] wait hand=left')))
      .toBe(true);

    // Old behaviour started counting after 3 s. With no hand in view it must still be waiting —
    // unless the hand model could not load on this machine, which falls back to the old timer.
    await main.waitForTimeout(6_000);
    const modelFellBack = logs.some((l) => /fallback .*reason=model-/.test(l));
    if (!modelFellBack) await expect(cam).toHaveAttribute('data-phase', 'prepare');

    // No hand for 20 s (FILLME_HAND_GATE.noHandFallbackMs) → timed countdown → shot.
    await expect(cam).toHaveAttribute('data-phase', 'countdown', { timeout: 25_000 });
    await expect(cam).toHaveAttribute('data-phase', 'done', { timeout: 10_000 });
    const fallback = logs.find((l) => l.startsWith('[fillme-hand] fallback hand=left'));
    expect(fallback, logs.join('\n')).toMatch(
      /reason=(no-hand-timeout|model-unavailable|model-timeout)/,
    );
    expect(logs.some((l) => l.startsWith('[fillme-hand] fire hand=left'))).toBe(true);
    // Numbers only — never image data.
    expect(logs.every((l) => !/data:image|blob:/.test(l))).toBe(true);

    expect(appWindowErrors(kiosk.errors)).toEqual([]);
  } finally {
    await kiosk.close();
  }
});
