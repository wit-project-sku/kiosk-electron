import { afterEach, describe, expect, it } from 'vitest';
import {
  getKioskBridge,
  holdKioskBridge,
  setKioskBridge,
  type KioskBridge,
} from '@renderer/features/donation/utils/kioskBridge';

const bridge = (): KioskBridge => ({ isKiosk: true }) as unknown as KioskBridge;

afterEach(() => setKioskBridge(null));

describe('kiosk bridge lifetime', () => {
  it('survives React dev mode running the effect twice (mount → cleanup → mount)', () => {
    const b = bridge();
    setKioskBridge(b); // render
    const first = holdKioskBridge(b); // effect
    first(); // StrictMode cleanup
    holdKioskBridge(b); // StrictMode re-run
    expect(getKioskBridge()).toBe(b);
  });

  it('clears its own bridge when the screen closes', () => {
    const b = bridge();
    const release = holdKioskBridge(b);
    release();
    expect(getKioskBridge()).toBeNull();
  });

  it('does not clear a newer screen’s bridge', () => {
    const old = bridge();
    const releaseOld = holdKioskBridge(old);
    const next = bridge();
    holdKioskBridge(next);
    releaseOld();
    expect(getKioskBridge()).toBe(next);
  });
});
