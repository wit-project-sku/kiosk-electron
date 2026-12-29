import { useLang } from '@renderer/lib/i18n';
import { ui } from '@renderer/lib/uiText';
import type { MbtiResultsProps } from './EventsPage';
import shared from './EventsPage.module.css';
import styles from './MbtiResultsCard.module.css';

/** Result slots the modal draws (Figma 7525:77364 has exactly two columns). */
const RESULT_SLOTS = 2;

/** The MBTI 추천 of 인사동 and 혜화: one card with its ✕ inside; a tap outside closes it too. */
export function MbtiResultsCard({ results, onClose }: MbtiResultsProps): JSX.Element {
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
                <div className={`${shared.resultThumb} ${styles.resultThumb}`}>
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
