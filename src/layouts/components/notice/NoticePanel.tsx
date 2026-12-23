import { useRef } from 'react';
import { weatherIconName, weatherIconUrl } from '@renderer/assets/weather';
import { useWeatherStore } from '@renderer/store/weatherStore';
import { useFitText } from '../fitText';
import { NoticeArt } from './NoticeArt';
import { NoticeTicker } from './NoticeTicker';
import { parseNotice } from './parseNotice';
import { useRoll } from './useRoll';
import styles from './NoticePanel.module.css';

/** Smallest the copy of a longer language may get: 60px → 42px. */
const MIN_FIT = 0.7;

interface NoticePanelProps {
  /**
   * The notice as the sheet writes it (`<b>…</b>` for bold). With a `feature`, several lines may be
   * given: they roll one to the next every minute (NoticeTicker).
   */
  text: string | readonly string[];
  /** A language longer than Korean: the copy takes the whole band and shrinks to fit it. */
  wide?: boolean;
  /** ♿: the panel drops to y998 and grows to 885. */
  low?: boolean;
  /** A class that sets the `--notice-*` variables this site's frame draws differently. */
  className?: string;
  /**
   * A picture and a title in place of the rule (혜화, 2026-12-21). The text is then plain, and keeps
   * its line breaks where it has them. Give one picture, or one for each line: they roll together.
   */
  feature?: { arts: readonly string[]; title: string };
  weather: {
    label: string;
    /** Without it the card is drawn but inert. */
    onClick?: () => void;
    /** Whether the panel the card opens is open, for the sites that have one. */
    expanded?: boolean;
    /** Art while there is no weather yet. */
    fallbackIcon?: string;
  };
}

/**
 * The top panel of every home: the 공지 with its rule, and the weather card. The sites that show a
 * board in it (오늘의 상점, 운항 정보 …) draw a NoticeBoard right after it.
 */
export function NoticePanel({
  text,
  wide = false,
  low = false,
  className = '',
  feature,
  weather: card,
}: NoticePanelProps): JSX.Element {
  const weather = useWeatherStore((s) => s.weather);
  const icon = weather
    ? weatherIconUrl(weatherIconName(weather.icon, weather.main))
    : card.fallbackIcon;
  const leadRef = useRef<HTMLDivElement>(null);
  const texts = typeof text === 'string' ? [text] : text;
  const roll = useRoll(feature ? texts.length : 1, texts.join('\u0000'));
  useFitText(leadRef, styles.lead, wide, MIN_FIT, `${low}|${texts.join('|')}|${feature?.title ?? ''}`);

  const panelClass = [styles.panel, low ? styles.panelLow : '', feature ? styles.featured : '', className]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={panelClass}>
      <div className={`${styles.lead} ${wide ? styles.leadWide : ''}`} ref={leadRef}>
        {feature ? (
          <div className={styles.row}>
            {feature.arts.length > 0 && <NoticeArt arts={feature.arts} roll={roll} />}
            <div className={styles.copy}>
              <p className={styles.title} data-testid="home-notice-title">
                {feature.title}
              </p>
              <NoticeTicker texts={texts} className={styles.text} roll={roll} />
            </div>
          </div>
        ) : (
          <div className={styles.row}>
            <div className={styles.rule} />
            <p className={styles.text} data-testid="home-notice">
              {parseNotice(texts.join(' ')).map((run, i) =>
                run.bold ? <b key={i}>{run.text}</b> : <span key={i}>{run.text}</span>,
              )}
            </p>
          </div>
        )}
      </div>

      <button
        type="button"
        className={styles.weather}
        onClick={card.onClick}
        disabled={!card.onClick}
        aria-label={card.label}
        aria-expanded={card.expanded}
        data-testid="home-weather"
      >
        <span className={styles.temp}>{weather ? `${Math.round(weather.tempC)}˚` : '--˚'}</span>
        {icon && <img src={icon} alt="" className={styles.weatherIcon} draggable={false} />}
      </button>
    </div>
  );
}
