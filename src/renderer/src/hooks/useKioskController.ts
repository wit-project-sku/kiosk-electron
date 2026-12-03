import { useCallback, useEffect, useRef } from 'react';
import type { KioskScreenId } from '@shared/types/kiosk';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useLanguageStore } from '@renderer/store/languageStore';
import { useKioskStore } from '@renderer/store/kioskStore';
import { usePhotoStore } from '@renderer/store/photoStore';
import { useAiStore } from '@renderer/store/aiStore';
import { selectIdleHeld, useIdleHold } from '@renderer/store/idleHoldStore';
import { localIso, recordMenuTouch, trackEvent } from '@renderer/lib/analytics';
import { useResolveButton } from '@renderer/lib/buttonLayout';
import { useInactivityReset } from './useInactivityReset';

/** An open menu-touch session: the button that left home + when it was touched. */
interface MenuTouch {
  buttonId: number;
  buttonType: string;
  touchedAt: string;
}

/** Return to the home/attract screen after this long with no interaction. */
/** Attract-loop idle window. Exported so overlays can expire on the same clock. */
export const IDLE_TIMEOUT_MS = 2 * 60 * 1000;

export interface KioskController {
  screen: KioskScreenId;
  photoActive: boolean;
  kioskId: string;
  /** Navigate to a kiosk screen (resets any active photo flow + logs analytics). */
  navigate: (target: KioskScreenId, label?: string) => void;
  /** Start the AI 한복 photo workflow. */
  startPhoto: () => void;
}

/**
 * Shared kiosk interaction logic — screen state, navigation analytics, the photo
 * workflow entry, page dwell-time tracking, and the idle attract-loop reset.
 * Used by every layout so behaviour stays identical regardless of visual design.
 */
export function useKioskController(): KioskController {
  const screen = useKioskStore((s) => s.screen);
  const setScreen = useKioskStore((s) => s.setScreen);
  const kioskId = useKioskStore((s) => s.config.kioskId);
  const photoActive = usePhotoStore((s) => s.active);
  const startPhotoStore = usePhotoStore((s) => s.start);
  const resetPhoto = usePhotoStore((s) => s.reset);
  // Resolve a button's analytics identity, preferring the live API `id` over the
  // hardcoded BUTTON_IDS mirror (correct even after a buttons-table reseed).
  const resolveBtn = useResolveButton(kioskId);

  const navigate = useCallback(
    (target: KioskScreenId, label?: string) => {
      if (photoActive) {
        void window.api.photo.reset();
        resetPhoto();
      }
      setScreen(target);
      // Tell the customer display which AI-model video to show. Pass the resolved
      // button id (live-preferred) so the display resolves this button's clip by
      // DB id straight from the API instead of guessing from the screen name.
      const button = resolveBtn(target);
      void window.api.kiosk.setScreen(target, button?.id ?? null);
      void trackEvent({
        name: 'button_clicked',
        payload: {
          screen: target,
          label: label ?? target,
          buttonId: button?.id ?? null,
          buttonName: button?.buttonName ?? null,
          position: button?.position ?? null,
          kioskId,
        },
      });
    },
    [kioskId, photoActive, resetPhoto, setScreen, resolveBtn],
  );

  const startPhoto = useCallback(() => {
    startPhotoStore();
    void window.api.kiosk.setScreen('photo');
    void window.api.photo.startWorkflow();
    const button = resolveBtn('photo');
    void trackEvent({
      name: 'button_clicked',
      payload: {
        screen: 'photo_start',
        buttonId: button?.id ?? null,
        buttonName: button?.buttonName ?? null,
        position: button?.position ?? null,
        kioskId,
      },
    });
  }, [kioskId, startPhotoStore, resolveBtn]);

  // Page dwell-time analytics + menu-touch sessions. On every screen change we:
  //  1. log how long the visitor spent on the screen they just left (page_view), and
  //  2. track the "menu touch → back to home" window for the stats API: a session
  //     opens when a menu button leaves home and closes (POSTs) on return to home.
  // Refs (not effect deps) so timing is measured from real entry, not re-renders.
  const enteredAtRef = useRef<number>(Date.now());
  const dwellScreenRef = useRef<KioskScreenId>(screen);
  const menuTouchRef = useRef<MenuTouch | null>(null);
  useEffect(() => {
    if (dwellScreenRef.current === screen) return;
    const leaving = dwellScreenRef.current;

    const leavingBtn = resolveBtn(leaving);
    void trackEvent({
      name: 'page_view',
      payload: {
        screen: leaving,
        durationMs: Date.now() - enteredAtRef.current,
        buttonId: leavingBtn?.id ?? null,
        buttonName: leavingBtn?.buttonName ?? null,
        position: leavingBtn?.position ?? null,
        kioskId,
      },
    });

    if (screen === 'home') {
      // Back home = the visit is over: drop the 뭐하지 answers so the next
      // visitor's 커스텀 코스 starts with nothing picked (see resetSession).
      useAiStore.getState().resetSession();
      // Returned home → close and report the open menu-touch session.
      if (menuTouchRef.current) {
        recordMenuTouch({
          buttonId: menuTouchRef.current.buttonId,
          buttonType: menuTouchRef.current.buttonType,
          touchedAt: menuTouchRef.current.touchedAt,
          backToHomeAt: localIso(),
        });
        menuTouchRef.current = null;
      }
    } else if (!menuTouchRef.current) {
      // Left home into a menu → open a session keyed by the button just touched.
      // Lateral/deeper navigation keeps the original session (only home closes it).
      const enteredBtn = resolveBtn(screen);
      if (enteredBtn?.id != null) {
        menuTouchRef.current = {
          buttonId: enteredBtn.id,
          buttonType: enteredBtn.buttonType,
          touchedAt: localIso(),
        };
      }
    }

    dwellScreenRef.current = screen;
    enteredAtRef.current = Date.now();
  }, [screen, kioskId, resolveBtn]);

  // The 사진촬영 (camera) flow runs as an overlay without changing `screen`, so it
  // gets its own menu-touch session: opened when the photo flow starts, closed
  // (back-to-home) when it ends.
  const photoTouchRef = useRef<string | null>(null);
  useEffect(() => {
    if (photoActive) {
      if (!photoTouchRef.current) photoTouchRef.current = localIso();
      return;
    }
    if (photoTouchRef.current) {
      const photoBtn = resolveBtn('photo');
      if (photoBtn?.id != null) {
        recordMenuTouch({
          buttonId: photoBtn.id,
          buttonType: photoBtn.buttonType,
          touchedAt: photoTouchRef.current,
          backToHomeAt: localIso(),
        });
      }
      photoTouchRef.current = null;
    }
  }, [photoActive, kioskId, resolveBtn]);

  // Idle attract-loop reset: after IDLE_TIMEOUT_MS with no interaction, drop any
  // photo flow and return to home. No-op when already idling on the home screen.
  const handleIdle = useCallback(() => {
    const from = useKioskStore.getState().screen;
    const inPhoto = usePhotoStore.getState().active;
    // Before the home-screen early return: the low-reach layout belongs to the
    // visitor who switched it on, so it has to clear even if they left the
    // kiosk sitting on home. Guarded so an idle machine isn't re-notifying its
    // subscribers every timeout.
    if (useAccessibilityStore.getState().lowReach) {
      useAccessibilityStore.getState().setLowReach(false);
    }
    void useLanguageStore.getState().setLanguage('ko');
    if (from === 'home' && !inPhoto) return;
    if (inPhoto) {
      void window.api.photo.reset();
      resetPhoto();
    }
    setScreen('home');
    void window.api.kiosk.setScreen('home');
    void trackEvent({ name: 'session_timeout', payload: { from, kioskId } });
  }, [kioskId, resetPhoto, setScreen]);

  // Off while a card payment or a donation capture is running (useIdleHold).
  const idleHeld = useIdleHold(selectIdleHeld);
  useInactivityReset({ enabled: !idleHeld, timeoutMs: IDLE_TIMEOUT_MS, onIdle: handleIdle });

  return { screen, photoActive, kioskId, navigate, startPhoto };
}
