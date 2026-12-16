import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PhotoWorkflowState } from '@shared/types/photo';
import {
  PHOTO_HOLD_MAX_MS,
  createPhotoBridge,
  type PhotoBridgeDeps,
} from '@renderer/features/donation/kiosk/photoBridge';
import { donationScreenFor } from '@renderer/features/donation/kiosk/screenMap';
import { selectIdleHeld, useIdleHold } from '@renderer/store/idleHoldStore';

describe('donationScreenFor', () => {
  it.each([
    ['/campaigns', 'donation_category'],
    ['/campaign/', 'donation_detail'],
    ['/campaign?id=3', 'donation_detail'],
    ['/school-wall-detail', 'donation_detail'],
    ['/school', 'donation_category'],
    ['/payment', 'donation'],
    ['/', 'donation'],
    ['', 'donation'],
  ])('%s → %s', (path, id) => {
    expect(donationScreenFor(path)).toBe(id);
  });
});

const ok = <T>(value: T) => Promise.resolve({ ok: true as const, value });
const state = (patch: Partial<PhotoWorkflowState>) =>
  ({ phase: 'idle', ...patch }) as PhotoWorkflowState;

function setup(overrides: Partial<PhotoBridgeDeps['photo']> = {}) {
  let push: ((s: PhotoWorkflowState) => void) | null = null;
  const unsubscribe = vi.fn(() => {
    push = null;
  });
  const photo = {
    reset: vi.fn(() => ok(state({}))),
    setHoldResult: vi.fn(() => ok(state({}))),
    startWorkflow: vi.fn(() => ok(state({}))),
    selectClothing: vi.fn(() => ok(state({}))),
    selectStyle: vi.fn(() => ok(state({}))),
    beginCountdown: vi.fn(() => ok(state({}))),
    revealResult: vi.fn(() => ok(state({}))),
    getResultDataUrl: vi.fn(() => ok<string | null>('data:image/jpeg;base64,AA')),
    ...overrides,
  };
  const events = {
    onPhotoWorkflowChanged: vi.fn((listener: (s: PhotoWorkflowState) => void) => {
      push = listener;
      return unsubscribe;
    }),
  };
  const onHome = vi.fn();
  const bridge = createPhotoBridge({ photo, events, onHome } as unknown as PhotoBridgeDeps);
  const got: Array<[string, unknown]> = [];
  for (const type of ['photoProgress', 'photoResult', 'photoError']) {
    bridge.on(type, (payload) => got.push([type, payload]));
  }
  return {
    bridge,
    photo,
    events,
    onHome,
    unsubscribe,
    got,
    push: (s: PhotoWorkflowState) => push?.(s),
  };
}

const flush = () => new Promise((r) => setTimeout(r, 0));
const held = () => selectIdleHeld(useIdleHold.getState());

beforeEach(() => useIdleHold.setState({ holds: {} }));

describe('createPhotoBridge', () => {
  it('an empty clothingKey is a photoError and no capture starts', async () => {
    const t = setup();
    t.bridge.takePhoto({ mode: 'solo', clothingKey: '  ' });
    await flush();
    expect(t.got).toEqual([['photoError', { message: 'no outfit selected' }]]);
    expect(t.photo.startWorkflow).not.toHaveBeenCalled();
    expect(held()).toBe(false);
  });

  it('together shoots the withInsa style; solo the solo style', async () => {
    const t = setup();
    t.bridge.takePhoto({ mode: 'together', clothingKey: 'hanbok-1', holdResult: true });
    await flush();
    expect(t.photo.setHoldResult).toHaveBeenCalledWith(true);
    expect(t.photo.selectClothing).toHaveBeenCalledWith('hanbok-1');
    expect(t.photo.selectStyle).toHaveBeenCalledWith('withInsa');
    expect(t.photo.beginCountdown).toHaveBeenCalled();
  });

  it('a result whose local file cannot be read is delivered with the public URL', async () => {
    const t = setup({
      getResultDataUrl: vi.fn(() => Promise.resolve({ ok: false, error: { message: 'x' } })),
    } as never);
    t.bridge.takePhoto({ mode: 'solo', clothingKey: 'k' });
    await flush();
    t.push(state({ phase: 'result', resultFileName: 'a.jpg', resultUrl: 'https://img/a.jpg' }));
    await flush();
    expect(t.got).toContainEqual([
      'photoResult',
      { url: 'https://img/a.jpg', shareUrl: 'https://img/a.jpg' },
    ]);
  });

  it('sends progress, then the result as bytes plus the share URL, and releases the idle hold', async () => {
    const t = setup();
    t.bridge.takePhoto({ mode: 'solo', clothingKey: 'k' });
    await flush();
    expect(held()).toBe(true);
    t.push(state({ phase: 'countdown', countdown: 3 }));
    t.push(state({ phase: 'result', resultFileName: 'a.jpg', resultUrl: 'https://img/a.jpg' }));
    await flush();
    expect(t.got).toEqual([
      ['photoProgress', { phase: 'countdown', countdown: 3 }],
      ['photoResult', { url: 'data:image/jpeg;base64,AA', shareUrl: 'https://img/a.jpg' }],
    ]);
    expect(t.unsubscribe).toHaveBeenCalled();
    expect(held()).toBe(false);
  });

  it('forwards nothing before takePhoto (the kiosk own captures stay out)', () => {
    const t = setup();
    expect(t.events.onPhotoWorkflowChanged).not.toHaveBeenCalled();
    t.push(state({ phase: 'result', resultFileName: 'a.jpg' }));
    expect(t.got).toEqual([]);
  });

  it('a failed capture step is a photoError and releases the hold', async () => {
    const t = setup({
      startWorkflow: vi.fn(() => Promise.resolve({ ok: false, error: { message: 'camera busy' } })),
    } as never);
    t.bridge.takePhoto({ mode: 'solo', clothingKey: 'k' });
    await flush();
    expect(t.got).toEqual([['photoError', { message: 'camera busy' }]]);
    expect(t.photo.beginCountdown).not.toHaveBeenCalled();
    expect(held()).toBe(false);
  });

  it('goKioskHome resets Monitor 2 and leaves; dispose drops the watch and the hold', async () => {
    const t = setup();
    t.bridge.takePhoto({ mode: 'solo', clothingKey: 'k' });
    await flush();
    t.bridge.dispose();
    expect(t.unsubscribe).toHaveBeenCalled();
    expect(held()).toBe(false);

    t.bridge.goKioskHome();
    expect(t.photo.reset).toHaveBeenCalled();
    expect(t.onHome).toHaveBeenCalled();
  });
});

describe('a capture Monitor 2 never answers', () => {
  it('gives up after PHOTO_HOLD_MAX_MS: photoError, and the idle reset may run again', async () => {
    vi.useFakeTimers();
    try {
      const t = setup();
      t.bridge.takePhoto({ mode: 'solo', clothingKey: 'k' });
      await vi.advanceTimersByTimeAsync(0);
      expect(held()).toBe(true);

      await vi.advanceTimersByTimeAsync(PHOTO_HOLD_MAX_MS - 1);
      expect(held()).toBe(true);
      await vi.advanceTimersByTimeAsync(1);
      expect(held()).toBe(false);
      expect(t.got).toContainEqual(['photoError', { message: 'capture timed out' }]);
      expect(t.unsubscribe).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('a capture that finishes in time cancels the cap', async () => {
    vi.useFakeTimers();
    try {
      const t = setup();
      t.bridge.takePhoto({ mode: 'solo', clothingKey: 'k' });
      await vi.advanceTimersByTimeAsync(0);
      t.push(state({ phase: 'result', resultUrl: 'https://img/a.jpg' }));
      await vi.advanceTimersByTimeAsync(PHOTO_HOLD_MAX_MS * 2);
      expect(t.got.filter(([type]) => type === 'photoError')).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('payment while the screen is open', () => {
  it('holds the idle reset while the terminal waits, and cancels it when the screen closes', async () => {
    const { processPayment, cancelInFlightPayment } =
      await import('@renderer/features/donation/api/payments');
    let answer: (v: unknown) => void = () => undefined;
    const pay = vi.fn(() => new Promise((r) => (answer = r)));
    const cancelPending = vi.fn(() =>
      Promise.resolve({ ok: true, value: { kind: 'ok', message: '' } }),
    );
    vi.stubGlobal('window', { api: { donations: { pay, cancelPending } } });

    const paying = processPayment({
      merchantUid: 'DONATION_1',
      campaignId: 1,
      totalAmount: 1000,
      paymentMethod: 'CARD',
      type: 'NGO',
    });
    expect(held()).toBe(true);

    cancelInFlightPayment();
    expect(cancelPending).toHaveBeenCalledWith('DONATION_1');
    cancelInFlightPayment();
    expect(cancelPending).toHaveBeenCalledTimes(1);

    answer({ ok: true, value: { kind: 'declined', errorCode: 'TL3800_4003' } });
    await expect(paying).rejects.toMatchObject({ errorCode: 'TL3800_4003' });
    expect(held()).toBe(false);
    vi.unstubAllGlobals();
  });
});
