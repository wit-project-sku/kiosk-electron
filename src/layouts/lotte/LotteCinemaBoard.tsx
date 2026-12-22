/**
 * 상영 시간표 on the home screen — Figma A-01 (8746:1466): one row, the nearest session (상영시각 ·
 * 영화 제목 · 남은 좌석 · 상영관), and '상영 정보 더보기' under it, which opens 롯데시네마 (A-06).
 * Rows come from GET /api/cinema/showtimes (lotteLive.ts; the sample timetable until the first
 * answer). The row is re-picked each minute so a session that has started drops off.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFitText } from '@layouts/components/fitText';
import type { KioskController } from '@renderer/hooks/useKioskController';
import type { Lang } from '@renderer/lib/i18n';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useCinemaMovies } from './lotteLive';
import { upcomingSessions } from './lotteSample';
import { lt } from './lotteText';
import { NoticeBoard } from '@layouts/components/notice/NoticeBoard';
import styles from './LotteCinemaBoard.module.css';

const COLUMNS = ['start', 'title', 'seats', 'screen'] as const;
const COL_CLASS = { start: 'colStart', title: 'colTitle', seats: 'colSeats', screen: 'colScreen' } as const;
/**
 * The column heads, with their sheet rows. Only Home_Cinema_Seats is in the sheet so far; the
 * other three are written here in all 8 languages, and a sheet row takes over when it is added.
 */
const HEADS: Record<(typeof COLUMNS)[number], { key: string; copy: Partial<Record<Lang, string>> }> = {
  start: {
    key: 'Home_Cinema_Time',
    copy: { ko: '상영시각', en: 'Time', ja: '上映時刻', zh: '放映时间', vi: 'Giờ chiếu', th: 'เวลาฉาย', ru: 'Время', id: 'Jam tayang' },
  },
  title: {
    key: 'Home_Cinema_Title',
    copy: { ko: '영화 제목', en: 'Movie', ja: '映画タイトル', zh: '电影名称', vi: 'Tên phim', th: 'ชื่อภาพยนตร์', ru: 'Фильм', id: 'Judul film' },
  },
  seats: { key: 'Home_Cinema_Seats', copy: { ko: '남은 좌석', en: 'Seats left' } },
  screen: {
    key: 'Home_Cinema_Screen',
    copy: { ko: '상영관', en: 'Screen', ja: 'スクリーン', zh: '影厅', vi: 'Phòng', th: 'โรงฉาย', ru: 'Зал', id: 'Studio' },
  },
};

interface Props {
  controller: KioskController;
  lang: Lang;
  /** 홈-W011 (8869:21862): the 공지 panel grows to 787, so the board sits at 754 (216 tall) and
   *  더보기 at 996. Off for ♿ and the A-01 sites. */
  tall?: boolean;
}

export function LotteCinemaBoard({ controller, lang, tall = false }: Props): JSX.Element {
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const boardRef = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  const { movies } = useCinemaMovies();
  const nowHm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const row = useMemo(
    () => upcomingSessions(movies).find((s) => s.start >= nowHm),
    [movies, nowHm],
  );
  /* The feed has Korean and English names only, so the board is Korean or English. */
  const en = lang !== 'ko';
  useFitText(boardRef, styles.title, en, 0.6, `${lang}|${lowReach}`, 'ink');
  const open = (): void => {
    controller.navigate('cinema', '상영 시간표');
    // Same page as the home 롯데시네마 button, but the board row has its own clips (CinemaInfo-1·2).
    void window.api.kiosk.setScreen('cinema_info');
  };
  const values: Record<(typeof COLUMNS)[number], string> = {
    start: row ? `${row.start} ~ ${row.end}` : '-',
    title: row?.title ?? lt('Cinema_NoShow', lang, { ko: '오늘 남은 상영이 없습니다', en: 'No more shows today' }),
    seats: row?.seatsLeft != null && row.seatsTotal != null ? `${row.seatsLeft}/${row.seatsTotal}` : '-',
    screen: row ? row.screen.replace(/관$/, '') : '-',
  };

  const boardClass = lowReach
    ? tall
      ? `${styles.boardTall} ${styles.boardLowTall}`
      : styles.boardLow
    : tall
      ? styles.boardTall
      : '';
  const moreClass = lowReach ? (tall ? styles.moreLowTall : styles.moreLow) : tall ? styles.moreTall : '';

  return (
    <NoticeBoard
      boardRef={boardRef}
      label="상영 시간표"
      onOpen={open}
      moreText={lt('Home_Cinema_More', lang, { ko: '상영 정보 더보기', en: 'More showtimes' })}
      className={boardClass}
      moreClassName={`${styles.more} ${moreClass}`}
    >
      <p className={styles.title}>{lt('MainButton_Cinema_Subtext', lang, { ko: '상영 시간표', en: 'Showtimes' })}</p>
      <div className={styles.rule} />
      {COLUMNS.map((key) => (
        <div key={key} className={`${styles.col} ${styles[COL_CLASS[key]]}`}>
          <span className={styles.head}>
            {lt(HEADS[key].key, lang, HEADS[key].copy)}
          </span>
          <span className={styles.value}>{values[key]}</span>
        </div>
      ))}
    </NoticeBoard>
  );
}
