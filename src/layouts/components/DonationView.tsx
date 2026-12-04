import type { JSX } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { DONATION_NATIVE } from '@shared/config/donation';
import { donationUrl } from '@shared/constants/webEmbeds';
import { DonationScreen } from './DonationScreen';
import { DonationWebScreen } from './DonationWebScreen';

/**
 * The 기부 screen of every layout that has one. Native screens mount only while
 * open (each opening starts clean); the web app keeps its pre-warmed webview,
 * so layouts may render this while hidden and pass `active`.
 */
export function DonationView({
  controller,
  active = true,
}: {
  controller: KioskController;
  active?: boolean;
}): JSX.Element | null {
  if (DONATION_NATIVE) return active ? <DonationScreen controller={controller} /> : null;
  return <DonationWebScreen url={donationUrl(controller.kioskId)} controller={controller} />;
}
