import { describe, expect, it } from 'vitest';
import {
  brokenReason,
  skipLabel,
  walkMenus,
  type WalkButton,
} from '../../../src/renderer/src/features/selfTest/menuWalk';

/** A tiny kiosk: home has tiles; each tile sets a screen whose text the walk then reads. */
function kiosk(
  tiles: Record<string, { screen: string; text: string } | null>,
  homeText = '홈 화면 제목입니다',
) {
  let screen = 'home';
  let text = homeText;
  const clicks: string[] = [];
  const buttons = (): WalkButton[] =>
    screen !== 'home'
      ? []
      : Object.entries(tiles).map(([label, target]) => ({
          label,
          click: () => {
            clicks.push(label);
            if (target) {
              screen = target.screen;
              text = target.text;
            }
          },
        }));
  return {
    clicks,
    hooks: {
      screen: () => screen,
      goHome: () => {
        screen = 'home';
        text = homeText;
      },
      sleep: async () => undefined,
      buttons,
      text: () => text,
    },
  };
}

describe('menu walk', () => {
  it('opens every tile once and passes screens that render', async () => {
    const k = kiosk({
      '뭐먹지 맛집 추천': { screen: 'eat', text: '뭐먹지 맛집 목록 화면' },
      '뭐사지 쇼핑 추천': { screen: 'shop', text: '뭐사지 쇼핑 목록 화면' },
      'AI 한복 촬영': null, // the photo button — disabled in the self-test window
      KR: null,
      '저상 화면': null,
    });
    const report = await walkMenus(k.hooks, 0);
    expect(report).toEqual({ opened: 2, broken: [], next: null });
    expect(k.clicks).toEqual(['뭐먹지 맛집 추천', '뭐사지 쇼핑 추천', 'AI 한복 촬영']);
  });

  it('records a blank screen and goes on', async () => {
    const k = kiosk({
      A: { screen: 'a', text: '' },
      B: { screen: 'b', text: '정상 화면 내용입니다' },
    });
    expect(await walkMenus(k.hooks, 0)).toEqual({
      opened: 1,
      broken: [{ label: 'A', reason: '빈 화면' }],
      next: null,
    });
  });

  it('treats a screen that drew nothing new (same text as home) as blank', async () => {
    const k = kiosk({ A: { screen: 'a', text: '홈 화면 제목입니다' } });
    expect((await walkMenus(k.hooks, 0)).broken).toEqual([{ label: 'A', reason: '빈 화면' }]);
  });

  it('does not skip short tiles that are not language codes', () => {
    expect(skipLabel('AR')).toBe(false);
    expect(skipLabel('QR')).toBe(false);
    expect(skipLabel('EN')).toBe(true);
  });

  it('stops at an error screen and says where to resume after the reload', async () => {
    const k = kiosk({
      A: { screen: 'a', text: 'Something went wrong Reload application' },
      B: { screen: 'b', text: '정상 화면 내용입니다' },
    });
    expect(await walkMenus(k.hooks, 0)).toEqual({
      opened: 0,
      broken: [{ label: 'A', reason: '오류 화면' }],
      next: 1,
    });
    k.hooks.goHome(); // main reloads the window between passes
    expect(await walkMenus(k.hooks, 1)).toEqual({ opened: 1, broken: [], next: null });
  });

  it('reports a broken or empty home screen', async () => {
    expect((await walkMenus(kiosk({}, '').hooks, 0)).homeError).toBe('빈 화면');
    expect((await walkMenus(kiosk({}).hooks, 0)).homeError).toBe('버튼이 없음');
  });

  it('skips language codes and layout toggles; judges text', () => {
    expect(skipLabel('KR')).toBe(true);
    expect(skipLabel('저상 화면')).toBe(true);
    expect(skipLabel('베리어프리 모드')).toBe(true);
    expect(skipLabel('메뉴')).toBe(true);
    expect(skipLabel('환율 환율 계산기')).toBe(false);
    expect(brokenReason('Something went wrong')).toBe('오류 화면');
    expect(brokenReason('짧음')).toBe('빈 화면');
    expect(brokenReason('충분히 긴 정상 화면')).toBeNull();
  });

  it('passes a screen that is only an embedded website (blocked in the self-test window)', async () => {
    const k = kiosk({ '기부 교복 기부': { screen: 'donation', text: '' } });
    const report = await walkMenus({ ...k.hooks, hasEmbed: () => true }, 0);
    expect(report).toEqual({ opened: 1, broken: [], next: null });
  });

  it('still flags a blank screen when no website is embedded', async () => {
    const k = kiosk({ '기부 교복 기부': { screen: 'donation', text: '' } });
    const report = await walkMenus({ ...k.hooks, hasEmbed: () => false }, 0);
    expect(report.broken).toEqual([{ label: '기부 교복 기부', reason: '빈 화면' }]);
  });

  it('does not hide an error screen behind an embed', async () => {
    const k = kiosk({ 기부: { screen: 'donation', text: 'Something went wrong' } });
    const report = await walkMenus({ ...k.hooks, hasEmbed: () => true }, 0);
    expect(report.broken).toEqual([{ label: '기부', reason: '오류 화면' }]);
  });
});
