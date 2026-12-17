import { beforeEach, describe, expect, it } from 'vitest';
import {
  FALLBACK_MS,
  googleTilesOff,
  reportGoogleTileError,
  resetGoogleTileFailures,
} from '@renderer/hooks/useMapTileSource';

describe('Google tile fallback to OpenStreetMap', () => {
  beforeEach(() => resetGoogleTileFailures());

  it('ignores one or two dropped tiles', () => {
    const t = 1_000_000;
    expect(reportGoogleTileError(t)).toBe(false);
    expect(reportGoogleTileError(t + 100)).toBe(false);
    expect(googleTilesOff(t + 200)).toBe(false);
  });

  it('switches off Google after three failures within 10 s (quota cap reached)', () => {
    const t = 1_000_000;
    reportGoogleTileError(t);
    reportGoogleTileError(t + 50);
    expect(reportGoogleTileError(t + 100)).toBe(true);
    expect(googleTilesOff(t + 101)).toBe(true);
  });

  it('does not count failures spread over more than 10 s', () => {
    const t = 1_000_000;
    reportGoogleTileError(t);
    reportGoogleTileError(t + 6_000);
    expect(reportGoogleTileError(t + 12_000)).toBe(false);
  });

  it('tries Google again after 30 minutes', () => {
    const t = 1_000_000;
    reportGoogleTileError(t);
    reportGoogleTileError(t);
    reportGoogleTileError(t);
    expect(googleTilesOff(t + FALLBACK_MS - 1)).toBe(true);
    expect(googleTilesOff(t + FALLBACK_MS)).toBe(false);
  });
});
