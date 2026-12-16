import { describe, expect, it } from 'vitest';
import {
  CAMERA_ADOPT_AFTER,
  EMPTY_CAMERA_MEMORY,
  arFailureMessage,
  cameraItem,
  contentItem,
  displaysItem,
  menuItem,
  mergeMenuReports,
  windowsItem,
  type CameraMemory,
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

describe('camera item — the usual camera, not just any camera', () => {
  it('remembers the first camera and passes while it is the one in use', () => {
    const first = cameraItem('Elgato Facecam', 3000, EMPTY_CAMERA_MEMORY);
    expect(first.item).toEqual({
      name: 'CAMERA',
      result: 'PASS',
      ms: 3000,
      message: 'Elgato Facecam',
    });
    expect(first.memory.usual).toBe('Elgato Facecam');
    expect(cameraItem('Elgato Facecam', 10, first.memory).item.result).toBe('PASS');
  });

  it('fails when another camera opened (W007: photo camera unplugged, a webcam took over)', () => {
    const memory = { usual: 'Elgato Facecam', candidate: null, candidateCount: 0 };
    const out = cameraItem('USB2.0 HD UVC WebCam', 10, memory);
    expect(out.item).toMatchObject({
      result: 'FAIL',
      message: '평소 카메라(Elgato Facecam) 대신 USB2.0 HD UVC WebCam 사용',
    });
    expect(out.memory).toEqual({
      usual: 'Elgato Facecam',
      candidate: 'USB2.0 HD UVC WebCam',
      candidateCount: 1,
    });
  });

  it('adopts a replacement camera after it is in use on consecutive checks, still reporting it', () => {
    let memory: CameraMemory = { usual: 'Elgato Facecam', candidate: null, candidateCount: 0 };
    let last;
    for (let i = 0; i < CAMERA_ADOPT_AFTER; i += 1) {
      last = cameraItem('New Cam', 10, memory);
      memory = last.memory;
    }
    expect(last!.item.result).toBe('FAIL');
    expect(memory.usual).toBe('New Cam');
    expect(cameraItem('New Cam', 10, memory).item.result).toBe('PASS');
  });

  it('cannot judge a camera without a name', () => {
    expect(cameraItem('', 10, EMPTY_CAMERA_MEMORY).item).toEqual({
      name: 'CAMERA',
      result: 'PASS',
      ms: 10,
    });
  });

  it('never remembers a virtual camera, and drops one an older version remembered (W003)', () => {
    const virtual = cameraItem('EƖgato Virtual Camera', 10, EMPTY_CAMERA_MEMORY);
    expect(virtual.item.result).toBe('PASS');
    expect(virtual.memory).toEqual(EMPTY_CAMERA_MEMORY);

    const stale: CameraMemory = {
      usual: 'EƖgato Virtual Camera',
      candidate: null,
      candidateCount: 0,
    };
    const real = cameraItem('Elgato Facecam Pro (0fd9:0079)', 10, stale);
    expect(real.item.result).toBe('PASS');
    expect(real.memory.usual).toBe('Elgato Facecam Pro (0fd9:0079)');
    // A virtual one afterwards leaves the real usual camera alone.
    expect(cameraItem('OBS Virtual Camera', 10, real.memory).memory.usual).toBe(
      'Elgato Facecam Pro (0fd9:0079)',
    );
  });
});
