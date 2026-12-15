import { describe, expect, it, vi } from 'vitest';
import { cameraCandidates, judgeOpenedCamera } from '@renderer/lib/footfall/camera';
import { claimCamera, isCameraClaimed, onCameraClaimChanged } from '@renderer/lib/cameraLease';

const ELGATO = { deviceId: 'elgato', label: 'Elgato Facecam (0fd9:0078)' };
const ZED = { deviceId: 'zed', label: 'ZED 2i' };
const ARDUCAM = { deviceId: 'arducam', label: 'Arducam 16MP USB Camera' };
const WEBCAM = { deviceId: 'webcam', label: 'HD Pro Webcam C920' };
const blind = (d: { deviceId: string }) => ({ deviceId: d.deviceId, label: '' });

describe('footfall camera choice: the Elgato only', () => {
  it('picks the Elgato on a 제주 machine, whatever order Windows lists them in', () => {
    expect(cameraCandidates([ZED, ARDUCAM, ELGATO], null, new Set())).toEqual(['elgato']);
  });

  it('ignores a stored hint that points at the ZED', () => {
    expect(cameraCandidates([ZED, ARDUCAM, ELGATO], 'zed', new Set())).toEqual(['elgato']);
  });

  it('never offers the ZED or the Arducam, even with no Elgato attached', () => {
    expect(cameraCandidates([ZED, ARDUCAM], null, new Set())).toEqual([]);
  });

  it('falls back to a plain webcam only where there is no Elgato at all', () => {
    expect(cameraCandidates([ZED, WEBCAM], null, new Set())).toEqual(['webcam']);
    expect(cameraCandidates([WEBCAM, ELGATO], null, new Set())).toEqual(['elgato']);
  });

  it('with labels hidden, tries everything (hint first) and lets the opened track decide', () => {
    expect(cameraCandidates([ZED, ELGATO].map(blind), 'elgato', new Set())).toEqual(['elgato', 'zed']);
    expect(cameraCandidates([ZED, ELGATO].map(blind), null, new Set(['zed']))).toEqual(['elgato']);
  });

  it('judges the opened track by label, and by stereo shape when the label is empty', () => {
    expect(judgeOpenedCamera(ELGATO.label, 1080, 1920)).toBe('elgato');
    expect(judgeOpenedCamera(ZED.label, 1280, 720)).toBe('reject');
    expect(judgeOpenedCamera('', 2560, 720)).toBe('reject');
    expect(judgeOpenedCamera(ARDUCAM.label, 1920, 1080)).toBe('reject');
    expect(judgeOpenedCamera(WEBCAM.label, 1280, 720)).toBe('other');
  });
});

describe('camera lease', () => {
  it('notifies synchronously on claim and release, and the release is idempotent', () => {
    const seen: boolean[] = [];
    const off = onCameraClaimChanged((claimed) => seen.push(claimed));

    const release = claimCamera('auto-shot');
    // The counter has to stop INSIDE this call, before the claimer opens the device.
    expect(seen).toEqual([true]);
    expect(isCameraClaimed()).toBe(true);

    release();
    release();
    expect(seen).toEqual([true, false]);
    expect(isCameraClaimed()).toBe(false);
    off();
  });

  it('stays claimed until the LAST of two overlapping claims is released', () => {
    const listener = vi.fn();
    const off = onCameraClaimChanged(listener);
    const a = claimCamera('self-test');
    const b = claimCamera('auto-shot');
    a();
    expect(isCameraClaimed()).toBe(true);
    b();
    expect(isCameraClaimed()).toBe(false);
    expect(listener).toHaveBeenLastCalledWith(false);
    off();
  });
});
