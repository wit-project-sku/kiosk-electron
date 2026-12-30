import type { KioskController } from '@renderer/hooks/useKioskController';
import { screenTitle, useLang } from '@renderer/lib/i18n';
import { t } from '@renderer/lib/loc';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { EventsPage, type EventsSite } from '@layouts/components/events/EventsPage';
import { MbtiResultsCard } from '@layouts/components/events/MbtiResultsCard';
import { HyehwaPageFrame } from './HyehwaPageFrame';
import { pageSubtitle } from './pageSubtitle';
import styles from './HyehwaEvents.module.css';

const TITLE = '혜화 이벤트';

/** KOPIS's required credit. Its wording is fixed, so it is the same in every language. */
const KOPIS_CREDIT = '출처 : (재)예술경영지원센터 공연예술통합전산망(www.kopis.or.kr)';

/** 대학로 has over a hundred shows on at once, and the page has no second page to turn to. */
const EVERY_EVENT = 500;

/** 혜화 이벤트: the KOPIS shows and the 종로 events around 혜화역 — see EventsPage. */
export function HyehwaEvents({ controller }: { controller: KioskController }): JSX.Element {
  const lang = useLang();
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const site: EventsSite = {
    region: 'HYEHWA',
    tabKey: 'Event_Tab_Hyehwa',
    styles,
    // The frame draws the background, the header, the rail and the banner.
    background: null,
    header: (_subtitle, onBack) => (
      <HyehwaPageFrame
        controller={controller}
        title={screenTitle(TITLE, lang)}
        subtitle={pageSubtitle(TITLE, lang)}
        onBack={onBack}
        showBanner={!lowReach}
      />
    ),
    rail: () => null,
    // The 상세 keeps the list's description.
    detailSubtitleKeys: [],
    pageSize: EVERY_EVENT,
    credit: KOPIS_CREDIT,
    fitCategoryRow: true,
    mbtiAccents: (l) => [t('MainButton_Event', l)],
    mbtiSpinner: <span className={styles.mbtiSpinner} />,
    MbtiResults: MbtiResultsCard,
  };
  return <EventsPage controller={controller} site={site} />;
}
