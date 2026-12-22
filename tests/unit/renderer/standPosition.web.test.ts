import { describe, expect, it } from 'vitest';
import { classifyStand, StandStabilizer, type ScreenLandmark } from '@renderer/lib/standPosition';

/**
 * Build a 33-point pose for a standing person. `cx` is the body centre,
 * `top` the nose y, `feet` the heel y — all screen-normalized.
 */
function person({
  cx = 0.5,
  top = 0.3,
  feet = 0.96,
  feetVisible = true,
  faceVisible = true,
}: { cx?: number; top?: number; feet?: number; feetVisible?: boolean; faceVisible?: boolean } = {}): ScreenLandmark[] {
  const lms: ScreenLandmark[] = Array.from({ length: 33 }, () => ({ x: cx, y: 0.5, visibility: 0 }));
  const set = (i: number, x: number, y: number, v = 0.95): void => {
    lms[i] = { x, y, visibility: v };
  };
  const span = feet - top;
  set(0, cx, top, faceVisible ? 0.95 : 0.1);
  set(2, cx - 0.02, top - 0.01, faceVisible ? 0.95 : 0.1);
  set(5, cx + 0.02, top - 0.01, faceVisible ? 0.95 : 0.1);
  set(11, cx - 0.08, top + span * 0.15);
  set(12, cx + 0.08, top + span * 0.15);
  set(23, cx - 0.05, top + span * 0.5);
  set(24, cx + 0.05, top + span * 0.5);
  const fv = feetVisible ? 0.9 : 0.1;
  set(27, cx - 0.04, feet - 0.02, fv);
  set(28, cx + 0.04, feet - 0.02, fv);
  set(29, cx - 0.04, feet, fv);
  set(30, cx + 0.04, feet, fv);
  set(31, cx - 0.03, feet - 0.005, fv);
  set(32, cx + 0.03, feet - 0.005, fv);
  return lms;
}

describe('classifyStand', () => {
  it('is ok when the feet are on the footprints, centred, face visible', () => {
    expect(classifyStand([person()])).toBe('ok');
  });

  it('reports none for an empty frame', () => {
    expect(classifyStand([])).toBe('none');
  });

  it('ignores a small background person', () => {
    expect(classifyStand([person({ top: 0.4, feet: 0.55 })])).toBe('none');
  });

  it('asks to step back when the feet are cut off', () => {
    expect(classifyStand([person({ feetVisible: false })])).toBe('tooClose');
  });

  it('asks to step back when the head is under the header band', () => {
    expect(classifyStand([person({ top: 0.15 })])).toBe('tooClose');
  });

  it('asks to step forward when the feet are well above the line', () => {
    expect(classifyStand([person({ top: 0.35, feet: 0.8 })])).toBe('tooFar');
  });

  it('directs sideways in mirrored screen terms', () => {
    expect(classifyStand([person({ cx: 0.3 })])).toBe('moveRight');
    expect(classifyStand([person({ cx: 0.72 })])).toBe('moveLeft');
  });

  it('asks to face the camera last', () => {
    expect(classifyStand([person({ faceVisible: false })])).toBe('faceAway');
  });

  it('judges a pair (함께 촬영) on the group centre', () => {
    expect(classifyStand([person({ cx: 0.38 }), person({ cx: 0.62 })])).toBe('ok');
    expect(classifyStand([person({ cx: 0.38 }), person({ cx: 0.62, feetVisible: false })])).toBe('tooClose');
  });
});

describe('StandStabilizer', () => {
  it('takes the first verdict at once and needs 3 repeats to switch', () => {
    const s = new StandStabilizer(3);
    expect(s.push('tooFar')).toBe('tooFar');
    expect(s.push('ok')).toBe('tooFar');
    expect(s.push('ok')).toBe('tooFar');
    expect(s.push('ok')).toBe('ok');
  });

  it('does not switch on an interrupted streak', () => {
    const s = new StandStabilizer(3);
    s.push('ok');
    s.push('tooClose');
    s.push('tooClose');
    expect(s.push('ok')).toBe('ok');
    expect(s.push('tooClose')).toBe('ok');
  });
});
