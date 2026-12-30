import type { CSSProperties } from 'react';
import { hyehwaIconUrl } from '@renderer/assets/icons/hyehwa';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { useLang } from '@renderer/lib/i18n';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { getKioskTitle } from '@shared/config/kioskLocations';
import { SideRail } from '@layouts/components/SideRail';
import type { FillmeFrameProps } from '@layouts/fillme/venue';
import { FixedHeader } from '@layouts/components/FixedHeader';
import styles from './HyehwaPageFrame.module.css';
import { ModeBar } from '@layouts/components/ModeBar';
import { barrierFreeTitle } from '@layouts/components/barrierFree';
import { BannerSlot } from '@layouts/components/BannerSlot';

const HOME_ICON = hyehwaIconUrl('home-btn');
const BACK_ICON = hyehwaIconUrl('back-arrow');
const HEADER_STYLE = { '--header-ink': 'var(--kiosk-text)' } as CSSProperties;

interface HyehwaPageFrameProps extends FillmeFrameProps {
  /** Stands in the banner's place instead of the server's banners. */
  promo?: { src: string | undefined; label: string; onClick: () => void };
  /** The description in bold and without its star, as 뭐하지's result draws it. */
  strongSubtitle?: boolean;
}

/** As on the home: without server banners the illustration shows. */
const NO_BUNDLED_BANNER: readonly string[] = [];

/**
 * Chrome of a 혜화 sub-page: header, side rail and bottom banner, on the same coordinates as
 * 제주 and 롯데's page frames (header 700 tall, banner at y3267), so a body drawn for those fits.
 * ♿ puts the banner under the mode bar and drops everything else by both; a page without the
 * banner drops by the bar alone.
 */
export function HyehwaPageFrame({
  controller,
  title,
  subtitle,
  strongSubtitle = false,
  onBack,
  showBanner = true,
  promo,
  lowReachTight = false,
  navDisabled = false,
  children,
}: HyehwaPageFrameProps): JSX.Element {
  const lang = useLang();
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const banner = useRotatingBanner(NO_BUNDLED_BANNER);
  const goHome = (): void => controller.navigate('home', 'Home');
  const goBack = onBack ?? goHome;

  return (
    <div
      className={`${styles.root} ${lowReach ? (showBanner ? styles.rootLow : styles.rootLowBar) : ''} ${lowReach && lowReachTight ? styles.rootLowTight : ''}`}
    >
      <img className={styles.bgImage} src={hyehwaIconUrl('bg')} alt="" draggable={false} />
      {lowReach && <ModeBar title={barrierFreeTitle(lang)} layer={3} />}

      <FixedHeader
        siteName={getKioskTitle(controller.kioskId)}
        icons={{ pin: hyehwaIconUrl('location-pin'), home: HOME_ICON, back: BACK_ICON }}
        style={HEADER_STYLE}
        title={title}
        subtitle={subtitle ?? ''}
        subtitleStar={!strongSubtitle}
        subtitleBold={strongSubtitle}
        subtitleColor={strongSubtitle ? '#616161' : undefined}
        onHome={goHome}
        onBack={goBack}
        navDisabled={navDisabled}
      />

      <div className={styles.body}>{children}</div>

      <SideRail backIcon={BACK_ICON} onHome={goHome} onBack={goBack} navDisabled={navDisabled} />

      {showBanner && (
        <BannerSlot
          src={promo ? promo.src : banner}
          onClick={promo?.onClick}
          label={promo?.label}
          cropped={lowReachTight}
        />
      )}
    </div>
  );
}
