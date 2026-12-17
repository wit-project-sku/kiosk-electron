import { useMemo } from 'react';
import { hyehwaIconUrl } from '@renderer/assets/icons/hyehwa';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { useLang } from '@renderer/lib/i18n';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { getKioskTitle } from '@shared/config/kioskLocations';
import { SideRail } from '@layouts/components/SideRail';
import type { FillmeFrameProps } from '@layouts/fillme/venue';
import { formatDate } from '@layouts/components/kioskDate';
import styles from './HyehwaPageFrame.module.css';
import { ModeBar } from '@layouts/components/ModeBar';
import { barrierFreeTitle } from '@layouts/components/barrierFree';

const HOME_ICON = hyehwaIconUrl('home-btn');
const BACK_ICON = hyehwaIconUrl('back-arrow');
const RAIL_ICONS = { home: HOME_ICON, back: BACK_ICON };

interface HyehwaPageFrameProps extends FillmeFrameProps {
  /** The description in bold and without its star, as 뭐하지's result draws it. */
  strongSubtitle?: boolean;
}

/** As on the home: without server banners the illustration shows. */
const NO_BUNDLED_BANNER: readonly string[] = [];

/**
 * Chrome of a 혜화 sub-page: header, side rail and bottom banner, on the same coordinates as
 * 제주 and 롯데's page frames (header 700 tall, banner at y3267), so a body drawn for those fits.
 * ♿ moves the banner to the top and everything else down by its 573; a page without the banner
 * drops by the mode bar alone.
 */
export function HyehwaPageFrame({
  controller,
  title,
  subtitle,
  strongSubtitle = false,
  onBack,
  showBanner = true,
  navDisabled = false,
  children,
}: HyehwaPageFrameProps): JSX.Element {
  const lang = useLang();
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const banner = useRotatingBanner(NO_BUNDLED_BANNER);
  const today = useMemo(() => formatDate(new Date()), []);
  const goHome = (): void => controller.navigate('home', 'Home');
  const goBack = onBack ?? goHome;

  return (
    <div
      className={`${styles.root} ${lowReach ? (showBanner ? styles.rootLow : styles.rootLowBar) : ''}`}
    >
      <img className={styles.bgImage} src={hyehwaIconUrl('bg')} alt="" draggable={false} />
      {lowReach && <ModeBar title={barrierFreeTitle(lang)} layer={3} />}

      <header className={styles.header}>
        <div className={styles.topRow}>
          <div className={styles.brand}>
            <img
              className={styles.pin}
              src={hyehwaIconUrl('location-pin')}
              alt=""
              draggable={false}
            />
            <span>{getKioskTitle(controller.kioskId)}</span>
          </div>
          <span className={styles.date}>{today}</span>
        </div>
        <div className={styles.titleRow}>
          <button
            type="button"
            className={styles.navBtn}
            onClick={goHome}
            disabled={navDisabled}
            aria-label="홈"
          >
            <img src={HOME_ICON} alt="" draggable={false} />
          </button>
          <h1 className={styles.title}>{title}</h1>
          <button
            type="button"
            className={styles.navBtn}
            onClick={goBack}
            disabled={navDisabled}
            aria-label="뒤로"
          >
            <img src={BACK_ICON} alt="" draggable={false} />
          </button>
        </div>
        {subtitle && (
          <p className={`${styles.subtitle} ${strongSubtitle ? styles.subtitleStrong : ''}`}>
            {!strongSubtitle && <span className={styles.star}>★</span>}
            {subtitle}
          </p>
        )}
      </header>

      <div className={styles.body}>{children}</div>

      <SideRail icons={RAIL_ICONS} onHome={goHome} onBack={goBack} navDisabled={navDisabled} />

      {showBanner && banner && (
        <div className={styles.banner}>
          <img src={banner} alt="" draggable={false} />
        </div>
      )}
    </div>
  );
}
