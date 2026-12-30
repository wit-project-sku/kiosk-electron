import type { KioskController } from '@renderer/hooks/useKioskController';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { t } from '@renderer/lib/loc';
import { EventsPage, type EventsSite } from '@layouts/components/events/EventsPage';
import { MbtiResultsCard } from '@layouts/components/events/MbtiResultsCard';
import { InsadongHeader } from './InsadongHeader';
import { InsadongLeftNav } from './InsadongLeftNav';
import styles from './InsadongEvents.module.css';
import { BannerSlot } from '@layouts/components/BannerSlot';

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
      <BannerSlot src={banner} onClick={() => controller.startPhoto()} label="가상 한복 체험" />
    ),
    // The 상세 keeps the list's description.
    detailSubtitleKeys: [],
    zoomsQr: true,
    mbtiAccents: (lang) => [t('MainButton_Event', lang)],
    mbtiSpinner: <span className={styles.mbtiSpinner} />,
    MbtiResults: MbtiResultsCard,
  };
  return <EventsPage controller={controller} site={site} />;
}
