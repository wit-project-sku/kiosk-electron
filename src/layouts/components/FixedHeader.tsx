import { useMemo, type CSSProperties } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { formatDate } from './kioskDate';
import styles from './FixedHeader.module.css';

/** Drop the leading "* " marker the sheets prefix most descriptions with. */
export const stripStar = (s: string): string => s.replace(/^\s*\*\s*/, '');

export interface FixedHeaderProps {
  /** Controller for default home/back navigation. Optional when onHome/onBack given. */
  controller?: KioskController;
  /** Title and description, already localized. An empty description draws nothing. */
  title: string;
  subtitle: string;
  /** Override the home-button action (e.g. the shared photo workflow). */
  onHome?: () => void;
  /** Override the back-button action (defaults to the home action). */
  onBack?: () => void;
  /**
   * Subtitle colour. Most pages use the default grey; the ones that don't say
   * so explicitly in Figma — 코스 상세 is #616161 and WIT Store is #8b7355 to
   * sit with the store's brown palette.
   */
  subtitleColor?: string;
  /** Draw the ★ before the subtitle. The WIT Store frame omits it. */
  subtitleStar?: boolean;
  /** Draw the subtitle Bold. The AI course detail's "… - 1일차" line
   *  (7038:18453) is the one frame that sets it at 700. */
  subtitleBold?: boolean;
  /**
   * Drop the description row entirely — no sheet lookup, no fallback line.
   *
   * This is NOT for a page with missing copy (those fall through to the sheet
   * and then the generic line — see {@link subtitleFallback}); it is for a page
   * told to carry no description at all. AR 한복체험 is the one such page today
   * (operator request, 2026-09-03): its header reads title-only, and the row
   * below simply does not render.
   */
  subtitleHidden?: boolean;
  /**
   * Grey out 홈/뒤로 and make them inert. For screens the visitor must not leave
   * mid-way — currently only 틀린그림찾기, which plays over a photo that is
   * already generating, where a stray 홈 tap resets the session and throws that
   * photo away.
   *
   * The buttons stay DRAWN rather than being hidden: they live in a fixed slot
   * on every 제주 page, and a header that loses them for a minute and grows them
   * back reads as a different screen. Dimmed-and-dead says "not yet"; missing
   * says "wrong page".
   */
  navDisabled?: boolean;
}

interface SiteProps {
  siteName: string;
  /** Without a star picture the ★ is drawn as text, in the main colour. */
  icons: Record<'pin' | 'home' | 'back', string | undefined> & { star?: string | undefined };
  /** The site's own --header-ink (the date's colour). */
  style?: CSSProperties;
}

/**
 * The sub-page header of 제주, 롯데 and 혜화 — Figma `Component 34` (6043:14438): every row pinned to
 * its own y, unlike 인사동, 오색시장 and 화성's FlowHeader: a description on two lines stays in its
 * row and the page under it does not move. The date carries no time.
 */
export function FixedHeader({
  controller,
  siteName,
  icons,
  style,
  title,
  subtitle,
  onHome,
  onBack,
  subtitleColor,
  subtitleStar = true,
  subtitleBold = false,
  subtitleHidden = false,
  navDisabled = false,
}: FixedHeaderProps & SiteProps): JSX.Element {
  const today = useMemo(() => formatDate(new Date()), []);
  const goHome = onHome ?? ((): void => controller?.navigate('home', '홈'));
  const goBack = onBack ?? goHome;

  return (
    <div className={styles.root} style={style}>
      <div className={styles.topRow}>
        <div className={styles.topLeft}>
          {icons.pin && (
            <img src={icons.pin} alt="" className={styles.locationIcon} draggable={false} />
          )}
          <span className={styles.siteName}>{siteName}</span>
        </div>
        <span className={styles.date}>{today}</span>
      </div>

      <div className={styles.titleRow}>
        <button
          type="button"
          className={`${styles.navBtn} ${navDisabled ? styles.navBtnOff : ''}`}
          onClick={goHome}
          disabled={navDisabled}
          aria-label="홈"
        >
          {icons.home && (
            <img src={icons.home} alt="" className={styles.navBtnImg} draggable={false} />
          )}
        </button>

        <h1 className={styles.title}>{title}</h1>

        <button
          type="button"
          className={`${styles.navBtn} ${navDisabled ? styles.navBtnOff : ''}`}
          onClick={goBack}
          disabled={navDisabled}
          aria-label="뒤로"
        >
          {icons.back && (
            <img src={icons.back} alt="" className={styles.navBtnImg} draggable={false} />
          )}
        </button>
      </div>

      {!subtitleHidden && subtitle && (
        <div className={styles.subtitle}>
          {subtitleStar &&
            (icons.star ? (
              <img src={icons.star} alt="" className={styles.subtitleStar} draggable={false} />
            ) : (
              <span className={styles.subtitleStarText}>★</span>
            ))}
          <p
            className={styles.subtitleText}
            style={
              subtitleColor || subtitleBold
                ? {
                    ...(subtitleColor ? { color: subtitleColor } : {}),
                    ...(subtitleBold ? { fontWeight: 700 } : {}),
                  }
                : undefined
            }
          >
            {subtitle}
          </p>
        </div>
      )}
    </div>
  );
}
