import type { KioskController } from '@renderer/hooks/useKioskController';
import qrCodeImg from '@renderer/assets/event-qr.png';
import { osanIconUrl } from '@renderer/assets/icons/osan';
import { useLang } from '@renderer/lib/i18n';
import { t } from '@renderer/lib/loc';
import { ui } from '@renderer/lib/uiText';
import {
  EventsPage,
  type EventsSite,
  type MbtiResultsProps,
} from '@layouts/components/events/EventsPage';
import { OsanHeader } from './OsanHeader';
import { OsanLeftNav } from './OsanLeftNav';
import { OsanPageBg } from './OsanPageBg';
import shared from '@layouts/components/events/EventsPage.module.css';
import styles from './OsanEvents.module.css';

/** A panel with its own ✕ under it; the mobile QR stays at the page's foot. */
function MbtiResults({ results, onClose, onOpenQr }: MbtiResultsProps): JSX.Element {
  const lang = useLang();
  const closeIcon = osanIconUrl('mbti-close');
  return (
    <>
      {/* 7838:115377 — "QR 클릭! ← 모바일에서 확인하기", under the popup's scrim. */}
      <button type="button" className={styles.mbtiQrFooter} onClick={onOpenQr}>
        <span className={styles.mbtiQrDivider} />
        <span className={styles.mbtiQrText}>
          {ui('qrTap', lang)}
          <br />
          {ui('viewOnMobile', lang)}
        </span>
        <span className={styles.mbtiQrImg}>
          <img src={qrCodeImg} alt="QR" draggable={false} />
        </span>
      </button>

      <div className={styles.mbtiScrim} onClick={onClose} />
      {results.length > 0 ? (
        <div className={styles.resultsBox}>
          <div className={styles.resultsCards}>
            {results.slice(0, 2).map((event) => (
              <div key={event.eventId} className={styles.resultCard}>
                <div className={`${shared.resultThumb} ${styles.resultThumb}`}>
                  {event.mainImage && <img src={event.mainImage} alt="" draggable={false} />}
                </div>
                <p className={styles.resultTitle}>{event.title}</p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className={styles.noDataBox}>
          <p className={styles.noDataText}>{ui('noRecommendations', lang)}</p>
        </div>
      )}
      <button
        type="button"
        className={styles.resultsClose}
        onClick={onClose}
        aria-label={ui('close', lang)}
      >
        {closeIcon && <img src={closeIcon} alt="" draggable={false} />}
      </button>
    </>
  );
}

/** 오산시 이벤트 — see EventsPage. */
export function OsanEvents({ controller }: { controller: KioskController }): JSX.Element {
  const loadingIcon = osanIconUrl('mbti-loading');
  const site: EventsSite = {
    region: 'OSAN',
    tabKey: 'Event_Tab_Osan',
    styles,
    background: <OsanPageBg />,
    header: (subtitle, onBack) => (
      <OsanHeader
        title="오산시 이벤트"
        subtitle={subtitle}
        onHome={() => controller.navigate('home', 'Back')}
        onBack={onBack}
      />
    ),
    rail: (onHome, onBack) => <OsanLeftNav onHome={onHome} onBack={onBack} />,
    banner: osanIconUrl('banner-course'),
    detailSubtitleKeys: ['Event_Detail_SubHeader', 'SubHeader_Detail_Event'],
    mbtiAccents: (lang) => [t('MainButton_Event', lang)],
    mbtiSpinner: (
      <span className={styles.mbtiSpinner}>
        {loadingIcon && <img src={loadingIcon} alt="" draggable={false} />}
      </span>
    ),
    MbtiResults,
  };
  return <EventsPage controller={controller} site={site} />;
}
