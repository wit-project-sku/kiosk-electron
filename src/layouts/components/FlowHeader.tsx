import { type ReactNode, type Ref, useEffect, useRef, useState } from 'react';
import { screenSubtitle, screenTitle, useLang } from '@renderer/lib/i18n';
import { useFitText } from './fitText';
import { useHeaderPush } from './headerPush';
import { formatDate } from './kioskDate';

export interface FlowHeaderProps {
  title: string;
  onHome: () => void;
  onBack?: () => void;
  subtitle?: string;
  compact?: boolean;
  /** Hides the ★ description row (the AR 한복체험 picker has none). */
  subtitleHidden?: boolean;
  /** White title over a dark background (e.g. the K-DRAMA promo page). */
  light?: boolean;
  /** Extra class on the subtitle row (e.g. TAX-FREE bottom gap). */
  subtitleClassName?: string;
  /** Ref on the subtitle row — used by TAX-FREE to size the webview card. */
  subtitleRef?: Ref<HTMLDivElement>;
  /** Bold #616161 description with no ★ — the AI result frame's "AI 맞춤 추천 코스". */
  strongSubtitle?: boolean;
  /** Dim 홈/뒤로 and stop them responding — the AR photo wait (틀린그림찾기), where
   *  leaving would throw away a photo that is still generating. */
  navDisabled?: boolean;
}

/** What differs between the sites that draw this header. */
export interface FlowHeaderSite {
  name: string;
  icons: Record<'pin' | 'home' | 'back', string | undefined>;
  /** The mark before the description. */
  star: ReactNode;
  /** What to drop from the sheet's titles: bullet markers and the like. */
  titleMarker?: RegExp;
  /** The site's own header stylesheet: the metrics differ by a few line heights. */
  styles: Readonly<Record<string, string>>;
}

/**
 * The sub-page header of 인사동, 오색시장 and 화성: brand and date, home / title / back, then the
 * description, stacked so that a description that wraps pushes the page down (headerPush).
 */
export function FlowHeader({
  site,
  title,
  onHome,
  onBack,
  subtitle,
  compact = false,
  subtitleHidden = false,
  light = false,
  subtitleClassName,
  subtitleRef,
  strongSubtitle = false,
  navDisabled = false,
}: FlowHeaderProps & { site: FlowHeaderSite }): JSX.Element {
  const { styles } = site;
  const lang = useLang();
  const localizedTitle = screenTitle(title, lang)
    .replace(site.titleMarker ?? /^$/, '')
    .trim();
  /* Korean titles sit on one line in the fixed 182px row; several of the other
     languages need two or three. See "Other languages" in the CSS. */
  const wide = lang !== 'ko';
  const titleRowRef = useRef<HTMLDivElement>(null);
  useFitText(titleRowRef, styles.titleRow, wide, 0.6, localizedTitle);
  /* A description that wraps past one line pushes the page content down by the
     extra lines instead of being drawn over it — see components/headerPush. */
  const headerRef = useRef<HTMLElement>(null);
  const subTextRef = useRef<HTMLSpanElement>(null);
  const rawSub = subtitle ?? screenSubtitle(title, lang) ?? '';
  const sub = rawSub.replace(/^\s*[*★]\s*/, '').trim();
  useHeaderPush(headerRef, subTextRef, wide && !!sub, `${lang}|${sub}`);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  return (
    <header
      ref={headerRef}
      className={`${styles.header} ${compact || subtitleHidden ? styles.headerCompact : ''}`}
    >
      <div className={styles.headerBlock}>
        <div className={styles.topRow}>
          <div className={styles.brand}>
            {site.icons.pin && (
              <img className={styles.pin} src={site.icons.pin} alt="" draggable={false} />
            )}
            <span>{site.name}</span>
          </div>
          <span className={styles.date}>{formatDate(now)}</span>
        </div>

        <div ref={titleRowRef} className={styles.titleRow}>
          <button
            type="button"
            className={`${styles.navBtn} ${navDisabled ? styles.navBtnOff : ''}`}
            onClick={navDisabled ? undefined : onHome}
            disabled={navDisabled}
            aria-label="홈으로"
          >
            {site.icons.home && <img src={site.icons.home} alt="" draggable={false} />}
          </button>
          <h1
            className={`${styles.title} ${wide ? styles.titleLong : ''} ${light ? styles.titleLight : ''}`}
          >
            {localizedTitle}
          </h1>
          <button
            type="button"
            className={`${styles.navBtn} ${navDisabled ? styles.navBtnOff : ''}`}
            onClick={navDisabled ? undefined : (onBack ?? onHome)}
            disabled={navDisabled}
            aria-label="뒤로"
          >
            {site.icons.back && <img src={site.icons.back} alt="" draggable={false} />}
          </button>
        </div>
      </div>

      {!compact && !subtitleHidden && sub && (
        <div
          ref={subtitleRef}
          className={`${styles.subtitle} ${wide ? (styles.subtitleLong ?? '') : ''} ${subtitleClassName ?? ''}`}
        >
          {!strongSubtitle && <span className={styles.star}>{site.star}</span>}
          <span
            ref={subTextRef}
            className={`${styles.subtitleText} ${strongSubtitle ? styles.subtitleStrong : ''}`}
          >
            {sub}
          </span>
        </div>
      )}
    </header>
  );
}
