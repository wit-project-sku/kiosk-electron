import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@main/core/logger', () => ({
  createLogger: () => ({ info: vi.fn(), warn: vi.fn(), debug: vi.fn(), error: vi.fn() }),
}));

import { FootfallService } from '@main/services/footfall/FootfallService';
import type { FootfallRepository } from '@main/database/repositories/FootfallRepository';
import type { KioskService } from '@main/services/KioskService';
import type { CameraService } from '@main/services/camera/CameraService';
import type { PhotoWorkflowState } from '@shared/types/photo';
import type { DisplayState } from '@shared/types/domain';
import type { MotionGameState } from '@shared/types/motionGame';

function setup(kioskId = 'W008') {
  const repo = { addMany: vi.fn(), day: () => [], countPending: () => 0 } as unknown as FootfallRepository;
  const kiosk = { getConfig: () => ({ kioskId }) } as unknown as KioskService;
  const camera = {
    getPreferredDevice: () => null,
    resolveDeviceId: () => null,
  } as unknown as CameraService;
  const service = new FootfallService(repo, kiosk, camera);
  service.start();
  return service;
}

const phase = (p: PhotoWorkflowState['phase']) => ({ phase: p }) as PhotoWorkflowState;
const display = (mode: DisplayState['mode']) => ({ mode }) as DisplayState;
const game = (running: boolean) => ({ game: running ? 'balloon' : null }) as unknown as MotionGameState;

describe('FootfallService: counting only outside camera flows', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    delete process.env['FOOTFALL_ENABLED'];
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('stays off through the whole photo flow, including waiting for and showing the result', () => {
    const service = setup();
    expect(service.getRuntime().active).toBe(true);
    for (const p of ['clothing', 'style', 'preview', 'countdown', 'generating', 'result'] as const) {
      service.onPhotoWorkflowChanged(phase(p));
      expect(service.getRuntime()).toMatchObject({ active: false, suspendReason: 'photo-session' });
    }
    service.onPhotoWorkflowChanged(phase('idle'));
    // Cool-down: the people just photographed walk away across the line.
    expect(service.getRuntime()).toMatchObject({ active: false, suspendReason: 'cooldown' });
    vi.advanceTimersByTime(6_000);
    expect(service.getRuntime().active).toBe(true);
  });

  it('a motion game ending does not clear the display camera', () => {
    const service = setup();
    service.onDisplayStateChanged(display('camera'));
    service.onMotionGameChanged(game(true));
    service.onMotionGameChanged(game(false));
    expect(service.getRuntime()).toMatchObject({ active: false, suspendReason: 'display-camera' });
  });

  it('a camera claim (auto-shot, self-test, FillMe) suspends counting until released + cool-down', () => {
    const service = setup();
    service.setCameraClaim('3:auto-shot#1', true);
    expect(service.getRuntime()).toMatchObject({ active: false, suspendReason: 'camera-claim' });
    service.setCameraClaim('3:auto-shot#1', false);
    expect(service.getRuntime().active).toBe(false);
    vi.advanceTimersByTime(6_000);
    expect(service.getRuntime().active).toBe(true);
  });

  it('a window that reloads or dies drops its claims', () => {
    const service = setup();
    service.setCameraClaim('3:fillme#1', true);
    service.setCameraClaim('4:kiosk-camera#2', true);
    service.releaseCameraClaims('3:');
    expect(service.getRuntime().suspendReason).toBe('camera-claim');
    service.releaseCameraClaims('4:');
    vi.advanceTimersByTime(6_000);
    expect(service.getRuntime().active).toBe(true);
  });

  it('a claim that is never released expires instead of turning counting off for good', () => {
    const service = setup();
    service.setCameraClaim('3:leaky#1', true);
    vi.advanceTimersByTime(19 * 60_000);
    expect(service.getRuntime().active).toBe(false);
    vi.advanceTimersByTime(2 * 60_000 + 6_000);
    expect(service.getRuntime().active).toBe(true);
  });

  it('tells the renderer the 제주 Elgato is turned 270° (90° left) by Windows', () => {
    expect(setup('W008').getRuntime().orientation).toEqual({ app: 0, driver: 270 });
    expect(setup('W009').getRuntime().orientation).toEqual({ app: 0, driver: 270 });
    expect(setup('W001').getRuntime().orientation).toEqual({ app: 0, driver: null });
  });
});
