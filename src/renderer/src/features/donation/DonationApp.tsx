import { useEffect, type JSX } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { KioskShell } from './components/layout/KioskShell';
import { AmountPage } from './pages/AmountPage';
import { CampaignDetailPage } from './pages/CampaignDetailPage';
import { CampaignsPage } from './pages/CampaignsPage';
import { SchoolSelectPage } from './pages/SchoolSelectPage';
import { SchoolDetailPage } from './pages/SchoolDetailPage';
import { SchoolAmountPage } from './pages/SchoolAmountPage';
import { SchoolPaymentPage } from './pages/SchoolPaymentPage';
import { SchoolCompletePage } from './pages/SchoolCompletePage';
import { SchoolRegisterPage } from './pages/SchoolRegisterPage';
import { SchoolCertificatePage } from './pages/SchoolCertificatePage';
import { SchoolWallPage } from './pages/SchoolWallPage';
import { SchoolWallDetailPage } from './pages/SchoolWallDetailPage';
import { CertificatePromptPage } from './pages/CertificatePromptPage';
import { EntryPage } from './pages/EntryPage';
import { DonationCertificatePage } from './pages/DonationCertificatePage';
import { MessagePage } from './pages/MessagePage';
import { OutfitSelectionPage } from './pages/OutfitSelectionPage';
import { PaymentPage } from './pages/PaymentPage';
import { WallPage } from './pages/WallPage';
import { ThemeProvider } from './theme/ThemeContext';
import { useKioskPhotoBridge } from './hooks/useKioskPhotoBridge';
import { holdKioskBridge, setKioskBridge, type KioskBridge } from './utils/kioskBridge';

/**
 * One cache for every opening of the donation screens: campaign and school lists
 * stay warm for a minute between visitors (the web app's main.tsx settings).
 */
const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, retry: 1 } },
});

export interface DonationAppProps {
  /** The kiosk side — Monitor-2 photo, 홈 복귀, 영상 (built by the kiosk layer). */
  bridge: KioskBridge;
  /** Every route change, for the kiosk's screen state (`donationScreenFor`, B6). */
  onScreen(id: string): void;
  /** English site title for the header (`getKioskTitle`) — matches the layout header. */
  siteTitle: string;
}

function ScreenReporter({ onScreen }: { onScreen(id: string): void }): null {
  const { pathname } = useLocation();
  useEffect(() => onScreen(pathname), [pathname, onScreen]);
  return null;
}

function PhotoBridge(): null {
  useKioskPhotoBridge();
  return null;
}

/**
 * The 기부 screens, ported from the donation web app (donation-app 6282880).
 * MemoryRouter: the route lives only while the screen is open, so every opening
 * starts at the entry screen. Colours come from the kiosk theme (`--kiosk-*`), not
 * the web app's `?location=` / `?kiosk=`.
 */
export function DonationApp({ bridge, onScreen, siteTitle }: DonationAppProps): JSX.Element {
  // Set during render, not in an effect: child effects (the photo listeners) run
  // before this component's own effects and must already see the bridge.
  setKioskBridge(bridge);
  // Held by the effect too, so React's dev-mode effect re-run sets it again;
  // released only if still ours (a newer DonationApp may have set its own).
  useEffect(() => holdKioskBridge(bridge), [bridge]);

  return (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/']}>
        <ScreenReporter onScreen={onScreen} />
        <PhotoBridge />
        <ThemeProvider siteTitle={siteTitle}>
          <KioskShell>
            <Routes>
              <Route element={<AppLayout />}>
                <Route path="/" element={<EntryPage />} />
                <Route path="/school" element={<SchoolSelectPage />} />
                <Route path="/school-detail" element={<SchoolDetailPage />} />
                <Route path="/school-amount" element={<SchoolAmountPage />} />
                <Route path="/school-payment" element={<SchoolPaymentPage />} />
                <Route path="/school-complete" element={<SchoolCompletePage />} />
                <Route path="/school-register" element={<SchoolRegisterPage />} />
                <Route path="/school-certificate" element={<SchoolCertificatePage />} />
                <Route path="/school-wall" element={<SchoolWallPage />} />
                <Route path="/school-wall-detail" element={<SchoolWallDetailPage />} />
                <Route path="/campaigns" element={<CampaignsPage />} />
                <Route path="/campaign" element={<CampaignDetailPage />} />
                <Route path="/amount" element={<AmountPage />} />
                <Route path="/payment" element={<PaymentPage />} />
                <Route path="/certificate-prompt" element={<CertificatePromptPage />} />
                <Route path="/message" element={<MessagePage />} />
                <Route path="/outfit" element={<OutfitSelectionPage />} />
                <Route path="/certificate" element={<DonationCertificatePage />} />
                <Route path="/wall" element={<WallPage />} />
                <Route path="/message-review" element={<Navigate to="/message" replace />} />
                <Route path="/complete" element={<Navigate to="/message" replace />} />
                <Route path="/thank-you" element={<Navigate to="/message" replace />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </KioskShell>
        </ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}
