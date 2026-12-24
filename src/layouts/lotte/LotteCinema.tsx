/**
 * 롯데시네마 — two tabs under a title-only header (Figma A-06 상영시간표 2026-12-02: 잠실 27:241 ·
 * 청량리 27:369 · 건대스타시티 27:442): 상영관 안내, the timetable this screen always was (and opens
 * on), and 롯데시네마의 모든 것 (LotteCinemaAbout).
 *
 * 상영시간 안내 — A-06 시안 1 상영관별 묶음 (WIT-WITH 10061:12426, 2026-12-16): the chips and movie
 * cards of LotteShowtimeList, which '롯데' 뭐하지 ③ draws the same way.
 *
 * Data: GET /api/cinema/showtimes for this kiosk (lotteLive.ts), the sample timetable until the
 * first answer. Rating, poster and seats are optional in the feed and drawn only when present.
 */
import { useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useLanguageStore } from '@renderer/store/languageStore';
import { LottePageFrame } from './LottePageFrame';
import { LotteTabRow } from './LotteTabRow';
import { LotteCinemaAbout } from './LotteCinemaAbout';
import { useVoiceIntro } from '@layouts/components/voice/intro';
import { belowModeBar } from './lowReach';
import { lotteSite } from './lotteSample';
import { lt } from './lotteText';
import c from './lotteContent.module.css';
import k from './LotteCinema.module.css';
import { useReportScreen } from './lotteScreenReport';
import type { CinemaFilter } from './lotteCinemaData';
import { ShowtimeCards, ShowtimeFilters, useShowtimes, type ShowtimePick } from './LotteShowtimeList';

type CinemaTab = 'showtimes' | 'about';

/** 음성 안내: each tab's intro — the timetable's is also the route's (lotteVoice). */
const VOICE_INTROS: Record<CinemaTab, readonly string[]> = {
  showtimes: ['lotte.cinema.schedule'],
  about: ['lotte.cinema.about'],
};

export function LotteCinema({ controller }: { controller: KioskController }): JSX.Element {
  const lang = useLanguageStore((s) => s.currentLanguage);
  const [filter, setFilter] = useState<CinemaFilter>('all');
  const [picked, setPicked] = useState<ShowtimePick | null>(null);
  // Picking a 회차 plays Cinema-2; entering played Cinema-1 (or CinemaInfo from the home board).
  useReportScreen(picked ? 'cinema_session' : null);
  const { movies, cinemaName, chosen } = useShowtimes(filter, picked);
  const site = lotteSite(controller.kioskId);
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const [tab, setTab] = useState<CinemaTab>('showtimes');
  useVoiceIntro(VOICE_INTROS[tab]);
  const tabs: { id: CinemaTab; label: string }[] = [
    { id: 'showtimes', label: lt('Cinema_Tab_Showtimes', lang, { ko: '상영시간 안내', en: 'Showtimes' }) },
    { id: 'about', label: lt('Cinema_Tab_About', lang, { ko: '롯데시네마의 모든 것', en: 'All about LOTTE CINEMA' }) },
  ];
  return (
    <LottePageFrame
      controller={controller}
      title={lt('MainButton_Cinema', lang, { ko: '롯데시네마', en: 'LOTTE CINEMA' })}
      /* The frames draw the tab row where the description line was. */
      subtitleHidden
      showBanner={false}
      /* ♿: header under the bar, the tab row at the foot (LotteTabRow .tabsLow). */
      lowReachModeBar
      lowReachShift={belowModeBar()}
    >
      <LotteTabRow
        tabs={tabs}
        value={tab}
        onChange={setTab}
        className={`${k.tabs} ${lowReach ? '' : k.tabsTop}`}
      />
      {tab === 'about' ? (
        <LotteCinemaAbout kioskId={controller.kioskId} lowReach={lowReach} />
      ) : (
        <div className={`${c.body} ${lowReach ? c.bodyAboveTabs : k.body}`}>
          <div className={c.cinemaHead}>
            <span className={c.cinemaName}>
              {lt('Cinema_Name', lang, { ko: `롯데시네마 ${cinemaName ?? site.cinema}`, en: 'LOTTE CINEMA' }, controller.kioskId)}
            </span>
            <span className={c.cinemaNote}>
              {lt('Cinema_SeatUpdate', lang, { ko: '좌석 수는 5분마다 갱신됩니다', en: 'Seats update every 5 minutes' })}
            </span>
          </div>
          <ShowtimeFilters lang={lang} value={filter} onChange={setFilter} />
          <div className={c.scroll}>
            <ShowtimeCards lang={lang} movies={movies} chosen={chosen} onPick={setPicked} />
          </div>
        </div>
      )}
    </LottePageFrame>
  );
}
