import type { KioskController } from '@renderer/hooks/useKioskController';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { useLang } from '@renderer/lib/i18n';
import { t } from '@renderer/lib/loc';
import { ui } from '@renderer/lib/uiText';
import {
  EventsPage,
  type EventsSite,
  type MbtiResultsProps,
} from '@layouts/components/events/EventsPage';
import { InsadongHeader } from './InsadongHeader';
import { InsadongLeftNav } from './InsadongLeftNav';
import styles from './InsadongEvents.module.css';

/** Result slots the modal draws (Figma 7525:77364 has exactly two columns). */
const RESULT_SLOTS = 2;

/** One card with its ✕ inside; a tap outside closes it too. */
function MbtiResults({ results, onClose }: MbtiResultsProps): JSX.Element {
  const lang = useLang();
  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.resultsBox} onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className={styles.modalClose}
          onClick={onClose}
          aria-label={ui('close', lang)}
        >
          <svg className={styles.modalCloseIcon} viewBox="0 0 125 125" aria-hidden="true">
            <circle
              cx="62.5"
              cy="62.5"
              r="58"
              fill="none"
              stroke="currentColor"
              strokeWidth="4.3"
            />
            <path
              d="M44 44 L81 81 M81 44 L44 81"
              fill="none"
              stroke="currentColor"
              strokeWidth="4.3"
              strokeLinecap="round"
            />
          </svg>
        </button>
        {results.length > 0 ? (
          <div className={styles.resultsCards}>
            {results.slice(0, RESULT_SLOTS).map((event) => (
              <div key={event.eventId} className={styles.resultCard}>
                <div className={styles.resultThumb}>
                  {event.mainImage && <img src={event.mainImage} alt="" draggable={false} />}
                </div>
                <p className={styles.resultTitle}>{event.title}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className={styles.noDataText}>{ui('noRecommendations', lang)}</p>
        )}
      </div>
    </div>
  );
}

/** 인사동 이벤트 (Figma 7525:77206 … 77551) — see EventsPage. */
export function InsadongEvents({ controller }: { controller: KioskController }): JSX.Element {
  const banner = useRotatingBanner();
  const site: EventsSite = {
    region: 'INSA',
    tabKey: 'Event_Tab_Insadong',
    styles,
    background: iconUrl('bg') && (
      <img className={styles.bg} src={iconUrl('bg')} alt="" draggable={false} />
    ),
    header: (subtitle, onBack) => (
      <InsadongHeader
        title="인사동 이벤트"
        subtitle={subtitle}
        onHome={() => controller.navigate('home', 'Back')}
        onBack={onBack}
      />
    ),
    rail: (onHome, onBack) => <InsadongLeftNav onHome={onHome} onBack={onBack} />,
    promo: banner && (
      <button
        type="button"
        className={styles.banner}
        onClick={() => controller.startPhoto()}
        aria-label="가상 한복 체험"
      >
        <img src={banner} alt="" draggable={false} />
      </button>
    ),
    arrow: iconUrl('scroll-arrow'),
    // The 상세 keeps the list's description.
    detailSubtitleKeys: [],
    zoomsQr: true,
    mbtiAccents: (lang) => [t('MainButton_Event', lang)],
    mbtiSpinner: <span className={styles.mbtiSpinner} />,
    MbtiResults,
  };
  return <EventsPage controller={controller} site={site} />;
}
