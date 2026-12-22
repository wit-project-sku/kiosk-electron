import { describe, expect, it, vi } from 'vitest';
import { cameraCandidates, judgeOpenedCamera } from '@renderer/lib/footfall/camera';
import { claimCamera, isCameraClaimed, onCameraClaimChanged } from '@renderer/lib/cameraLease';
import { OrientationProbe, rotationCandidates } from '@renderer/lib/footfall/orientation';

const ELGATO = { deviceId: 'elgato', label: 'Elgato Facecam (0fd9:0078)' };
const ZED = { deviceId: 'zed', label: 'ZED 2i' };
const ARDUCAM = { deviceId: 'arducam', label: 'Arducam 16MP USB Camera' };
const WEBCAM = { deviceId: 'webcam', label: 'HD Pro Webcam C920' };
/** As Elgato Camera Hub names it: a look-alike "Ɩ" (U+0196) instead of "l". */
const VIRTUAL = { deviceId: 'virtual', label: 'E\u0196gato Virtual Camera' };
const FACECAM_PRO = { deviceId: 'facecam', label: 'Elgato Facecam Pro (0fd9:0079)' };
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

describe('footfall camera choice: never a virtual camera', () => {
  it('picks the real Facecam over Camera Hub\'s virtual camera', () => {
    expect(cameraCandidates([VIRTUAL, FACECAM_PRO], 'virtual', new Set())).toEqual(['facecam']);
  });

  it('offers nothing when the virtual camera is all there is (retry later instead)', () => {
    expect(cameraCandidates([VIRTUAL], null, new Set())).toEqual([]);
    expect(cameraCandidates([VIRTUAL, { deviceId: 'obs', label: 'OBS Virtual Camera' }], null, new Set())).toEqual([]);
  });

  it('rejects an opened virtual track, also when the list had no labels yet', () => {
    expect(judgeOpenedCamera(VIRTUAL.label, 1920, 1080)).toBe('reject');
    expect(judgeOpenedCamera('Elgato Virtual Camera', 1920, 1080)).toBe('reject');
    expect(judgeOpenedCamera(FACECAM_PRO.label, 1280, 720)).toBe('elgato');
  });
});

describe('footfall orientation: try both turns when the frame is ambiguous', () => {
  const JEJU = { app: 0 as const, driver: 270 as const };
  const PLAIN = { app: 0 as const, driver: null };

  it('a portrait frame at a 제주 site is upright already: one candidate, no probe', () => {
    expect(rotationCandidates(1080, 1920, JEJU)).toEqual([0]);
  });

  it('a landscape frame at a 제주 site could be either: try the driver turn and none', () => {
    expect(rotationCandidates(1280, 720, JEJU)).toEqual([270, 0]);
  });

  it('a site with no rotated camera never probes', () => {
    expect(rotationCandidates(1280, 720, PLAIN)).toEqual([0]);
  });

  it('decides for the turn the detector finds people in (the office kiosk: none)', () => {
    const probe = new OrientationProbe([270, 0]);
    for (let i = 0; i < 5; i += 1) {
      probe.record(0, 0.8, 0.45);
      probe.record(270, 0.1, 0.45);
    }
    expect(probe.decided()).toBeNull();
    probe.record(0, 0.7, 0.45);
    expect(probe.decided()).toBe(0);
  });

  it('stays undecided while both turns find people about equally', () => {
    const probe = new OrientationProbe([270, 0]);
    for (let i = 0; i < 10; i += 1) {
      probe.record(0, 0.8, 0.45);
      if (i % 3 !== 0) probe.record(270, 0.6, 0.45);
    }
    expect(probe.decided()).toBeNull();
    expect(probe.leader()).toBe(0);
  });

  it('a single candidate is decided from the start', () => {
    expect(new OrientationProbe([0]).decided()).toBe(0);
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
