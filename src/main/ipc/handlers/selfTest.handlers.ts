import { IpcChannels } from '@shared/ipc/channels';
import type { SelfTestCameraOutcome } from '@shared/types/selfTest';
import type { AppContainer } from '@main/container';
import { AppError } from '@main/core/AppError';
import { handle } from '../registry';

/** A camera frame as a JPEG/PNG data URL — a few hundred KB; anything near this is not a frame. */
const MAX_DATA_URL = 15_000_000;
const MAX_TEXT = 200;

/** Tidy the touch-screen window's answer at the door (the kiosk's own renderer, but still a boundary). */
export function cleanCameraOutcome(raw: unknown): SelfTestCameraOutcome {
  const o = (raw ?? {}) as Record<string, unknown>;
  const text = (v: unknown): string => (typeof v === 'string' ? v.slice(0, MAX_TEXT) : '');
  if (o['kind'] === 'skipped' || o['kind'] === 'failed')
    return { kind: o['kind'], message: text(o['message']) };
  if (o['kind'] !== 'captured') throw AppError.validation('selfTest: unknown camera outcome');
  const dataUrl = o['dataUrl'];
  if (
    typeof dataUrl !== 'string' ||
    !/^data:image\/(jpeg|png|webp);base64,/.test(dataUrl) ||
    dataUrl.length > MAX_DATA_URL
  )
    throw AppError.validation('selfTest: frame is not an image data URL');
  const ms = Number(o['cameraMs']);
  const bg = o['backgroundId'];
  return {
    kind: 'captured',
    dataUrl,
    clothingKey: typeof o['clothingKey'] === 'string' ? o['clothingKey'].slice(0, 40) : '',
    backgroundId: typeof bg === 'number' && Number.isInteger(bg) && bg > 0 ? bg : null,
    cameraMs: Number.isFinite(ms) && ms >= 0 ? Math.round(ms) : 0,
    cameraLabel: typeof o['cameraLabel'] === 'string' ? o['cameraLabel'].slice(0, 80) : '',
  };
}

/** 자동 점검. The touch-screen window asks whether a frame is wanted and hands it over. */
export function registerSelfTestHandlers(container: AppContainer): void {
  handle(IpcChannels.SelfTestCameraPlan, () => container.selfTest.cameraPlan());
  handle(IpcChannels.SelfTestCameraResult, (outcome) =>
    container.selfTest.acceptCamera(cleanCameraOutcome(outcome)),
  );
}
