/**
 * The week weather overlay the home weather card opens — 제주 and 롯데 (Figma 6516:74521, 제주>홈-날씨).
 *
 * Six rows of 오늘 · 내일 · four weekdays under three columns, on a frosted panel with a close tab.
 * The frame is the same at both venues; what fills the columns is not, so the caller names the
 * columns (`heads`) and fills each row's three cells (`cellsFor`):
 *  - 제주: three places (제주시 · 서귀포시 · 성산), each a glyph and its low/high.
 *  - 롯데: one place — 오전 glyph · 오후 glyph · the day's low/high.
 *
 * Row dates come from the clock, not the payload, so a stale cached outlook never draws yesterday
 * under 오늘: a date nothing covers draws an empty glyph slot and dashes.
 *
 * Every position and size is the Figma value; see WeekWeatherPanel.module.css.
 */
import { weatherIconName, weatherIconUrl } from '@renderer/assets/weather';
import { pick, type Lang } from '@renderer/lib/i18n';
import styles from './WeekWeatherPanel.module.css';

type Text = Partial<Record<Lang, string>>;

/** Six rows: what a 5-day/3-hour outlook straddles (WeatherService's FORECAST_DAYS). */
const ROWS = 6;

/*
 * Row glyph tops, panel-relative, from their own nodes (page y 718 / 1179 / 1632 / 2160 / 2688 /
 * 3216 minus the panel origin 460): rows 3–6 repeat every 528, but 오늘 (in its card) and 내일 sit
 * off that grid.
 */
const ROW_TOPS = [258, 719, 1172, 1700, 2228, 2756] as const;

/*
 * Rules between rows 2/3 … 5/6 (the 오늘 card separates the first two). Page y minus 460, minus 3
 * more: Figma's zero-height `Line 106` draws its 3px stroke above its y.
 */
const RULE_TOPS = [1093, 1580, 2108, 2636] as const;

/** Each row's day label top from its glyph top, row by row as the frame sets them. */
const LABEL_OFFSETS = [70, 89, 82, 82, 41, 82] as const;
/** The date line sits 92 under its label in every row. */
const DATE_BELOW_LABEL = 92;
/** A column with no glyph sets its numbers level with the glyphs' middle. */
const TEMPS_ONLY_TOP = 75;

/**
 * The foot line. The panel's numbers come from OpenWeather (WeatherService calls
 * api.openweathermap.org), so it names that — one form in every language, as it names a provider.
 */
const SOURCE = '※ 출처: OpenWeather';

const CLOSE: Text = {
  ko: '닫기', en: 'Close', ja: '閉じる', zh: '关闭', vi: 'Đóng', th: 'ปิด', ru: 'Закрыть', id: 'Tutup',
};
const TODAY: Text = { ko: '오늘', en: 'Today', ja: '今日', zh: '今天', vi: 'Hôm nay', th: 'วันนี้', ru: 'Сегодня', id: 'Hari ini' };
const TOMORROW: Text = { ko: '내일', en: 'Tmr', ja: '明日', zh: '明天', vi: 'Mai', th: 'พรุ่งนี้', ru: 'Завтра', id: 'Besok' };
/** Sunday-first, matching `Date.getDay()`. */
const WEEKDAYS: Partial<Record<Lang, readonly string[]>> = {
  ko: ['일', '월', '화', '수', '목', '금', '토'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  ja: ['日', '月', '火', '水', '木', '金', '土'],
  zh: ['日', '一', '二', '三', '四', '五', '六'],
  vi: ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'],
  th: ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'],
  ru: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
  id: ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'],
};

/** Column x, left to right. The frame draws three; a fourth would need its own axis in the CSS. */
const COLUMNS = [styles.col1, styles.col2, styles.col3] as const;

/** A weather glyph: OpenWeather's icon code, and its condition group as the fallback. */
export interface WeatherGlyphData {
  icon: string;
  main: string;
}

/** A day's low and high in °C. */
export interface WeatherTemps {
  minC: number;
  maxC: number;
}

/**
 * One cell. Leave a key out and the cell does not draw that part; give it `null` and the part is
 * drawn empty (no glyph, `--˚` for the numbers).
 */
export interface WeatherCell {
  glyph?: WeatherGlyphData | null;
  temps?: WeatherTemps | null;
}

export interface WeekWeatherPanelProps {
  lang: Lang;
  onClose: () => void;
  /** The panel's accessible name. */
  label: string;
  /** The close glyph, in the venue's colour. */
  closeIcon: string | undefined;
  /** The three column heads, left to right. */
  heads: readonly string[];
  /** Korean heads take the frame's left-aligned boxes (제주); others stay centred. */
  headsLeftAligned?: boolean;
  /** The three cells of the row dated `dateKey` (`YYYY-MM-DD`, local). */
  cellsFor: (dateKey: string) => readonly WeatherCell[];
}

const pad2 = (n: number): string => String(n).padStart(2, '0');

/** 오늘 / 내일 for the first two days, else the weekday the frame draws. */
function dayLabel(date: Date, offset: number, lang: Lang): string {
  if (offset === 0) return pick(TODAY, lang);
  if (offset === 1) return pick(TOMORROW, lang);
  return (WEEKDAYS[lang] ?? WEEKDAYS.ko ?? [])[date.getDay()] ?? '';
}

interface Row {
  key: string;
  label: string;
  /** `08.25`, the frame's date line. */
  date: string;
}

/** Six rows from today, dated by the clock. */
function weekRows(lang: Lang): Row[] {
  const now = new Date();
  return Array.from({ length: ROWS }, (_, offset) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    return {
      key: `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`,
      label: dayLabel(date, offset, lang),
      date: `${pad2(date.getMonth() + 1)}.${pad2(date.getDate())}`,
    };
  });
}

function Glyph({ glyph }: { glyph: WeatherGlyphData | null }): JSX.Element | null {
  if (!glyph || (!glyph.icon && !glyph.main)) return null;
  const src = weatherIconUrl(weatherIconName(glyph.icon, glyph.main));
  return src ? <img src={src} alt="" className={styles.glyph} draggable={false} /> : null;
}

function Cell({ cell, column }: { cell: WeatherCell | undefined; column: string | undefined }): JSX.Element {
  const hasGlyph = cell !== undefined && 'glyph' in cell;
  const temps = cell?.temps ?? null;
  return (
    <span className={`${styles.cell} ${column}`}>
      {hasGlyph && (
        <span className={styles.glyphSlot}>
          <Glyph glyph={cell.glyph ?? null} />
        </span>
      )}
      {cell !== undefined && 'temps' in cell && (
        <span className={styles.temps} style={hasGlyph ? undefined : { top: TEMPS_ONLY_TOP }}>
          <span className={styles.min}>{temps ? `${temps.minC}˚` : '--˚'}</span>
          <span className={styles.slash}>/</span>
          <span className={styles.max}>{temps ? `${temps.maxC}˚` : '--˚'}</span>
        </span>
      )}
    </span>
  );
}

export function WeekWeatherPanel({
  lang,
  onClose,
  label,
  closeIcon,
  heads,
  headsLeftAligned = false,
  cellsFor,
}: WeekWeatherPanelProps): JSX.Element {
  const closeLabel = pick(CLOSE, lang);
  const headKo = headsLeftAligned && lang === 'ko' ? ` ${styles.headKo}` : '';

  return (
    <div className={styles.layer}>
      {/* The frame draws no scrim: the panel sits over the home screen. Tapping the bare screen
          around it is still a way back, so this invisible target sits BEHIND the panel. */}
      <button type="button" className={styles.dismiss} onClick={onClose} aria-label={closeLabel} />

      {/* 7181:9853 — the tab rising from the panel's top-right corner, with the visible way out. */}
      <div className={styles.tab}>
        <button type="button" className={styles.close} onClick={onClose} aria-label={closeLabel} data-pad-dismiss>
          {closeIcon && <img src={closeIcon} alt="" className={styles.closeIcon} draggable={false} />}
        </button>
      </div>

      <div className={styles.panel} role="dialog" aria-label={label}>
        {/* 오늘 sits on its own lighter card; the column heads live inside it. */}
        <div className={styles.todayCard} />
        {heads.map((head, i) => (
          <span key={i} className={`${styles.head} ${COLUMNS[i]}${headKo}`}>
            {head}
          </span>
        ))}
        {RULE_TOPS.map((top) => (
          <div key={top} className={styles.rule} style={{ top }} />
        ))}

        {weekRows(lang).map((row, i) => {
          const cells = cellsFor(row.key);
          return (
            <div key={row.key} className={styles.row} style={{ top: ROW_TOPS[i] }}>
              {/* 오늘 / 내일 are left-aligned in the label box, the weekdays centred. */}
              <span className={i < 2 ? `${styles.day} ${styles.dayRelative}` : styles.day} style={{ top: LABEL_OFFSETS[i] }}>
                {row.label}
              </span>
              <span className={styles.date} style={{ top: (LABEL_OFFSETS[i] ?? 82) + DATE_BELOW_LABEL }}>
                {row.date}
              </span>
              {COLUMNS.map((column, c) => (
                <Cell key={c} cell={cells[c]} column={column} />
              ))}
            </div>
          );
        })}

        <p className={styles.source}>{SOURCE}</p>
      </div>
    </div>
  );
}
