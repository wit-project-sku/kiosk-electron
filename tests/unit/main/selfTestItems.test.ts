import { describe, expect, it } from 'vitest';
import {
  arFailureMessage,
  contentItem,
  displaysItem,
  menuItem,
  mergeMenuReports,
  windowsItem,
} from '@main/services/selfTest/selfTestItems';

const snap = (open: number, expected: number, displays: number) => ({
  windowsOpen: open,
  windowsExpected: expected,
  displays,
  appInstances: 1,
  foreground: null,
  foregroundSec: 0,
  rendererStaleSec: 0,
});

describe('self-test items', () => {
  it('windows and monitors fail when fewer than expected', () => {
    expect(windowsItem(snap(2, 2, 2)).result).toBe('PASS');
    expect(windowsItem(snap(1, 2, 1))).toEqual({
      name: 'WINDOWS',
      result: 'FAIL',
      message: '화면 창 1/2',
    });
    expect(displaysItem(snap(1, 2, 1)).message).toBe('모니터 1대 인식(2대 필요)');
    expect(displaysItem(snap(1, 1, 1)).result).toBe('PASS');
  });

  it('content fails on an empty cache', () => {
    expect(contentItem(18, 61).result).toBe('PASS');
    expect(contentItem(null, 12).result).toBe('PASS'); // KADA: no CMS home rows by design
    expect(contentItem(0, 0)).toEqual({
      name: 'CONTENT',
      result: 'FAIL',
      message: '홈 버튼 0개, 의상 0벌',
    });
  });

  it('menu: merged passes, broken screens listed (5 at most), nothing opened is a failure', () => {
    const merged = mergeMenuReports([
      { opened: 3, broken: [{ label: '뭐먹지', reason: '오류 화면' }] },
      { opened: 9, broken: [] },
    ]);
    expect(merged).toEqual({
      opened: 12,
      broken: [{ label: '뭐먹지', reason: '오류 화면' }],
      homeError: undefined,
    });
    expect(menuItem(merged, 10).message).toBe('뭐먹지(오류 화면)');
    expect(menuItem({ opened: 14, broken: [] }, 10)).toMatchObject({
      result: 'PASS',
      message: '메뉴 14개 정상',
    });
    expect(menuItem({ opened: 0, broken: [] }, 10).result).toBe('FAIL');
    expect(menuItem({ opened: 0, broken: [], homeError: '빈 화면' }, 10).message).toBe(
      '홈 화면 — 빈 화면',
    );
    const many = Array.from({ length: 7 }, (_, i) => ({ label: `m${i}`, reason: '빈 화면' }));
    expect(menuItem({ opened: 1, broken: many }, 1).message).toMatch(/ 외 2개$/);
    expect(menuItem(null, 1, '메뉴 점검 시간 초과')).toMatchObject({
      result: 'FAIL',
      message: '메뉴 점검 시간 초과',
    });
  });

  it('AR failure keeps the status and Digicon message', () => {
    expect(
      arFailureMessage(
        new Error(
          'AR generation failed (400): {"success":false,"message":"No template images available for outfit: 15.1"}',
        ),
      ),
    ).toBe('400 No template images available for outfit: 15.1');
    expect(arFailureMessage(new Error('AR request failed: fetch failed'))).toBe(
      'AR request failed: fetch failed',
    );
  });
});
