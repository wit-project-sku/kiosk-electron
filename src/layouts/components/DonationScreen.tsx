import { useCallback, useEffect, useRef, useState, type JSX } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { DonationApp } from '@renderer/features/donation/DonationApp';
import { getKioskTitle } from '@shared/config/kioskLocations';
import { cancelInFlightPayment } from '@renderer/features/donation/api/payments';
import { createPhotoBridge } from '@renderer/features/donation/kiosk/photoBridge';
import { donationScreenFor } from '@renderer/features/donation/kiosk/screenMap';
import { useDonationStore } from '@renderer/features/donation/store/donationStore';
import {
  DONATION_PAYMENT_HOLD,
  DONATION_PHOTO_HOLD,
  useIdleHold,
} from '@renderer/store/idleHoldStore';
import styles from './DonationWebScreen.module.css';

/**
 * The 기부 screens drawn by the kiosk app itself (no webview). Mounted only while
 * the donation screen is open, so every opening starts on the entry page.
 *
 * Leaving — home button, idle reset, any other screen change — puts everything
 * back: Monitor 2 to its attract video, the visitor's name, amount and photo
 * out of memory, a payment still waiting on the terminal cancelled, and the
 * idle-reset holds released.
 */
export function DonationScreen({ controller }: { controller: KioskController }): JSX.Element {
  const controllerRef = useRef(controller);
  controllerRef.current = controller;

  const [bridge] = useState(() =>
    createPhotoBridge({
      photo: window.api.photo,
      events: window.api.events,
      onHome: () => controllerRef.current.navigate('home', 'Donation Home'),
    }),
  );

  useEffect(
    () => () => {
      bridge.dispose();
      cancelInFlightPayment();
      void window.api.photo.reset();
      useDonationStore.getState().resetSession();
      useIdleHold.getState().drop(DONATION_PHOTO_HOLD);
      useIdleHold.getState().drop(DONATION_PAYMENT_HOLD);
    },
    [bridge],
  );

  // Monitor 2 follows the page the visitor is on; most moves keep the same clip.
  const reported = useRef('donation');
  const onScreen = useCallback((pathname: string) => {
    const next = donationScreenFor(pathname);
    if (next === reported.current) return;
    reported.current = next;
    void window.api.kiosk.setScreen(next);
  }, []);

  return (
    <div className={styles.root}>
      <DonationApp
        bridge={bridge}
        onScreen={onScreen}
        siteTitle={getKioskTitle(controller.kioskId)}
      />
    </div>
  );
}
