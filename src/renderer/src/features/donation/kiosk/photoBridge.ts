import type { PhotoWorkflowState } from '@shared/types/photo';
import type { Result } from '@shared/types/result';
import { DONATION_PHOTO_HOLD, useIdleHold } from '@renderer/store/idleHoldStore';
import type { KioskBridge } from '../utils/kioskBridge';

type PhotoApi = Pick<
  Window['api']['photo'],
  | 'reset'
  | 'setHoldResult'
  | 'startWorkflow'
  | 'selectClothing'
  | 'selectStyle'
  | 'beginCountdown'
  | 'revealResult'
  | 'getResultDataUrl'
>;
type EventsApi = Pick<Window['api']['events'], 'onPhotoWorkflowChanged'>;

export interface PhotoBridgeDeps {
  photo: PhotoApi;
  events: EventsApi;
  /** Leave the donation screens for the kiosk home. */
  onHome(): void;
}

/** Throw the IPC error so a failed step stops the capture like a rejection. */
function check<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

/**
 * The kiosk side of the donation screens, as a plain object: what
 * DonationWebScreen did through console messages and executeJavaScript, minus
 * the webview — listeners are called directly.
 *
 * Monitor-2 workflow events are listened to only while a capture this bridge
 * started is running, so the kiosk's own photo events never reach the donation
 * screens, and nothing is subscribed between captures (safe under StrictMode's
 * mount → unmount → mount: dispose() leaves the bridge usable).
 */
/**
 * Longest a capture may hold the idle reset. The shot is fired by Monitor 2; if
 * that window is gone (a dead display, a one-monitor office PC) neither a result
 * nor an error ever arrives, and the kiosk must still go home in the end.
 * Countdown + AI generation take well under this.
 */
export const PHOTO_HOLD_MAX_MS = 5 * 60_000;

export function createPhotoBridge(deps: PhotoBridgeDeps): KioskBridge & { dispose(): void } {
  const { photo, events, onHome } = deps;
  const listeners = new Map<string, Set<(payload: unknown) => void>>();
  let stopWatching: (() => void) | null = null;
  let holding = false;
  let holdTimer: ReturnType<typeof setTimeout> | undefined;

  const emit = (type: string, payload: unknown): void => {
    for (const listener of [...(listeners.get(type) ?? [])]) listener(payload);
  };

  /** End the current capture's watch and its idle hold (idempotent). */
  const endCapture = (): void => {
    stopWatching?.();
    stopWatching = null;
    clearTimeout(holdTimer);
    if (holding) {
      holding = false;
      useIdleHold.getState().release(DONATION_PHOTO_HOLD);
    }
  };

  const resetPhoto = (): void => {
    endCapture();
    void photo.reset();
  };

  // The finished AI photo goes to the screens in two forms: `url` is the image
  // bytes as a data URL read off local disk (saved with the donation; the public
  // URL if the local read fails, so the photo is never lost), `shareUrl` the
  // public witteria URL a phone can open (the certificate QR).
  const deliverResult = async (fileName: string | null, shareUrl: string | null): Promise<void> => {
    let url = shareUrl;
    if (fileName) {
      try {
        const res = await photo.getResultDataUrl(fileName);
        if (res.ok && res.value) url = res.value;
      } catch {
        /* fall back to the public URL */
      }
    }
    if (url) emit('photoResult', { url, shareUrl });
    else emit('photoError', { message: 'result image unavailable' });
  };

  const onWorkflow = (state: PhotoWorkflowState): void => {
    if (state.phase === 'result' && (state.resultFileName || state.resultUrl)) {
      endCapture();
      void deliverResult(state.resultFileName, state.resultUrl);
    } else if (state.errorMessage) {
      endCapture();
      emit('photoError', { message: state.errorMessage });
    } else if (state.phase === 'countdown' || state.phase === 'generating') {
      emit('photoProgress', { phase: state.phase, countdown: state.countdown ?? null });
    }
  };

  const runCapture = async (
    mode: 'solo' | 'together',
    clothingKey: string,
    holdResult: boolean,
  ): Promise<void> => {
    // A missing outfit is a dead end, not a soft failure: Monitor 2 bails out of
    // the capture without a clothing key, the countdown runs to zero and no
    // result or error ever comes back. Fail loudly instead.
    if (!clothingKey) {
      emit('photoError', { message: 'no outfit selected' });
      return;
    }
    endCapture();
    stopWatching = events.onPhotoWorkflowChanged(onWorkflow);
    holding = true;
    useIdleHold.getState().hold(DONATION_PHOTO_HOLD);
    holdTimer = setTimeout(() => {
      endCapture();
      emit('photoError', { message: 'capture timed out' });
    }, PHOTO_HOLD_MAX_MS);
    try {
      // holdResult: the school flow shoots BEFORE payment, so Monitor 2 shows the
      // result blurred until payment completes (revealPhoto).
      check(await photo.setHoldResult(holdResult));
      check(await photo.startWorkflow());
      check(await photo.selectClothing(clothingKey));
      check(await photo.selectStyle(mode === 'together' ? 'withInsa' : 'solo'));
      check(await photo.beginCountdown());
    } catch (error) {
      endCapture();
      void photo.setHoldResult(false);
      emit('photoError', { message: error instanceof Error ? error.message : 'capture failed' });
    }
  };

  return {
    isKiosk: true,
    goKioskHome() {
      resetPhoto();
      onHome();
    },
    takePhoto({ mode, clothingKey, holdResult }) {
      void runCapture(mode ?? 'solo', (clothingKey ?? '').trim(), Boolean(holdResult));
    },
    revealPhoto() {
      void photo.revealResult();
    },
    cancelPhoto: resetPhoto,
    // Wall page: Monitor 2 back to its attract video.
    showVideo: resetPhoto,
    on(type, listener) {
      const set = listeners.get(type) ?? new Set();
      set.add(listener);
      listeners.set(type, set);
      return () => {
        set.delete(listener);
      };
    },
    dispose: endCapture,
  };
}
