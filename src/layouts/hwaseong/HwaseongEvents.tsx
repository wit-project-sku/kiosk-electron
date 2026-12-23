import type { KioskController } from '@renderer/hooks/useKioskController';
import qrCodeImg from '@renderer/assets/event-qr.png';
import { hwaseongIconUrl } from '@renderer/assets/icons/hwaseong';
import { useLang } from '@renderer/lib/i18n';
import { t } from '@renderer/lib/loc';
import { ui } from '@renderer/lib/uiText';
import {
  EventsPage,
  type EventsSite,
  type MbtiResultsProps,
} from '@layouts/components/events/EventsPage';
import { HwaseongHeader } from './HwaseongHeader';
import { HwaseongLeftNav } from './HwaseongLeftNav';
import { HwaseongPageBg } from './HwaseongPageBg';
import shared from '@layouts/components/events/EventsPage.module.css';
import styles from './HwaseongEvents.module.css';

/** Centred over the dimmed page, with the mobile QR under the posters; a tap outside closes it. */
function MbtiResults({ results, onClose, onOpenQr }: MbtiResultsProps): JSX.Element {
  const lang = useLang();
  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      {results.length > 0 ? (
        <div className={styles.resultsBox} onClick={(e) => e.stopPropagation()}>
          <div className={styles.resultsCards}>
            {results.map((event) => (
              <div key={event.eventId} className={styles.resultCard}>
                <div className={`${shared.resultThumb} ${styles.resultThumb}`}>
                  {event.mainImage && <img src={event.mainImage} alt="" draggable={false} />}
                </div>
                <p className={styles.resultTitle}>{event.title}</p>
              </div>
            ))}
          </div>
          <button type="button" className={styles.resultsQr} onClick={onOpenQr}>
            <div className={styles.resultsQrImg}>
              <img
                src={qrCodeImg}
                alt="QR"
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                draggable={false}
              />
            </div>
            <span className={styles.resultsQrLabel}>{ui('viewOnMobile', lang)}</span>
          </button>
        </div>
      ) : (
        <div className={styles.noDataBox} onClick={(e) => e.stopPropagation()}>
          <p className={styles.noDataText}>{ui('noRecommendations', lang)}</p>
        </div>
      )}
    </div>
  );
}

/** 화성시 이벤트 — see EventsPage. */
export function HwaseongEvents({ controller }: { controller: KioskController }): JSX.Element {
  const site: EventsSite = {
    region: 'HWASEONG',
    tabKey: 'Event_Tab_Hwaseong',
    styles,
    background: <HwaseongPageBg />,
    header: (subtitle, onBack) => (
      <HwaseongHeader
        controller={controller}
        title="화성시 이벤트"
        subtitle={subtitle}
        onBack={onBack}
      />
    ),
    rail: (onHome, onBack) => <HwaseongLeftNav onHome={onHome} onBack={onBack} />,
    banner: hwaseongIconUrl('banner-search'),
    detailSubtitleKeys: ['SubHeader_Detail_Event'],
    fitCategoryRow: true,
    mbtiAccents: (lang) => [
      t('MainButton_Event', lang),
      `${t('Event_Tab_Hwaseong', lang)} ${t('MainButton_Event', lang)}`,
    ],
    mbtiSpinner: <span className={styles.mbtiSpinner} />,
    MbtiResults,
  };
  return <EventsPage controller={controller} site={site} />;
}
