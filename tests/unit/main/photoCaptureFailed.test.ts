import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DisplayService } from '@main/services/DisplayService';
import type { CameraService } from '@main/services/camera/CameraService';

const warn = vi.fn();
vi.mock('@main/core/logger', () => ({
  createLogger: () => ({ warn, info: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));

const { PhotoWorkflowService, CAPTURE_TIMEOUT_MS } =
  await import('@main/services/photo/PhotoWorkflowService');
const { PHOTO_COUNTDOWN_SECONDS } = await import('@shared/constants/photoOptions');

const setup = () => {
  let display: Record<string, unknown> = { mode: 'attract', assetIds: [], message: null };
  const service = new PhotoWorkflowService(
    {
      getState: () => display,
      setState: (next: Record<string, unknown>) => (display = next),
    } as unknown as DisplayService,
    { resolveDeviceId: () => null } as unknown as CameraService,
  );
  const sessionId = service.startWorkflow().sessionId!;
  service.selectClothing('female|1.1');
  service.selectStyle('solo', null);
  return { service, sessionId, mode: () => display['mode'] };
};

beforeEach(() => {
  vi.useFakeTimers();
  warn.mockClear();
});
afterEach(() => vi.useRealTimers());

describe('PhotoWorkflowService.captureFailed', () => {
  it('ends a countdown: back to the picker with an error, big screen released, logged', () => {
    const { service, sessionId, mode } = setup();
    service.beginCountdown();
    service.captureFailed(sessionId, 'camera busy');
    expect(service.getState()).toMatchObject({
      phase: 'clothing',
      countdown: null,
      gestureGate: 'off',
      errorMessage: 'camera busy',
      sessionId,
    });
    expect(mode()).toBe('attract');
    expect(warn).toHaveBeenCalledTimes(1);
    // The count is really stopped: nothing changes it any more.
    vi.advanceTimersByTime(60_000);
    expect(service.getState()).toMatchObject({ phase: 'clothing', countdown: null });
  });

  it('ends a capture that is still waiting for the palm (제주)', () => {
    const { service, sessionId } = setup();
    service.armGestureGate();
    service.captureFailed(sessionId, 'no camera');
    expect(service.getState()).toMatchObject({ phase: 'clothing', gestureGate: 'off' });
  });

  it('ignores another session, and a photo that is already being made', () => {
    const { service, sessionId } = setup();
    service.beginCountdown();
    service.captureFailed('someone-else', 'late');
    expect(service.getState()).toMatchObject({ phase: 'countdown', errorMessage: null });
    service.setGenerating('…');
    service.captureFailed(sessionId, 'late');
    expect(service.getState()).toMatchObject({ phase: 'generating', errorMessage: null });
  });

  it('gives up by itself when no photo arrives after the count (dead camera screen)', () => {
    const { service } = setup();
    service.beginCountdown();
    vi.advanceTimersByTime(PHOTO_COUNTDOWN_SECONDS * 1000);
    expect(service.getState()).toMatchObject({ phase: 'countdown', countdown: 0 });
    vi.advanceTimersByTime(CAPTURE_TIMEOUT_MS - 1);
    expect(service.getState().phase).toBe('countdown');
    vi.advanceTimersByTime(1);
    expect(service.getState().phase).toBe('clothing');
    expect(service.getState().errorMessage).toBeTruthy();
  });

  it('does not give up on a photo that arrived, or on a visitor who left', () => {
    const { service } = setup();
    service.beginCountdown();
    vi.advanceTimersByTime(PHOTO_COUNTDOWN_SECONDS * 1000);
    service.setGenerating('…');
    vi.advanceTimersByTime(CAPTURE_TIMEOUT_MS * 2);
    expect(service.getState()).toMatchObject({ phase: 'generating', errorMessage: null });

    service.selectStyle('solo', null);
    service.beginCountdown();
    vi.advanceTimersByTime(PHOTO_COUNTDOWN_SECONDS * 1000);
    service.reset();
    vi.advanceTimersByTime(CAPTURE_TIMEOUT_MS * 2);
    expect(service.getState()).toMatchObject({ phase: 'idle', errorMessage: null });
  });

  it('is not revived by the second half of the same press (camera refused at once)', () => {
    const { service, sessionId, mode } = setup();
    service.captureFailed(sessionId, 'no camera'); // reported before the gate is armed
    expect(service.armGestureGate()).toMatchObject({ phase: 'clothing', gestureGate: 'off' });
    expect(service.beginCountdown()).toMatchObject({ phase: 'clothing', countdown: null });
    expect(service.getState().errorMessage).toBe('no camera');
    expect(mode()).toBe('attract');
  });

  it('can try again: the next capture clears the error', () => {
    const { service, sessionId } = setup();
    service.beginCountdown();
    service.captureFailed(sessionId, 'camera busy');
    service.selectClothing('female|1.1');
    service.selectStyle('solo', null);
    expect(service.beginCountdown()).toMatchObject({
      phase: 'countdown',
      countdown: PHOTO_COUNTDOWN_SECONDS,
      errorMessage: null,
    });
  });
});
