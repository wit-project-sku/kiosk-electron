/**
 * 제주 날씨 — Figma node 6516:74521 (제주>홈-날씨), the overlay the home weather
 * card opens. Seven rows of 오늘 · 내일 · the next five weekdays.
 *
 * ── The 2026-09-09 redraw: the columns are PLACES now ──────────────
 * The panel used to draw three columns of ONE place — the kiosk's own — as an
 * 오전 glyph, an 오후 glyph, and the day's 최저 / 최고 off to the right at 100px.
 * The redraw replaces all three with 제주시 · 서귀포시 · 성산: one glyph AND its
 * own low/high per place, per day. So this is a regional outlook for the island
 * rather than a half-day breakdown of where the machine stands, and the three
 * 제주 kiosks (공항 W008 · 여객터미널 W009 · 세계자연유산본부 W011) all show the
 * same three places.
 *
 * ★ That is a DATA change, not only a layout one: the columns are fed by
 * `WeatherForecast.sites`, three separate 5-day/3-hour fetches that
 * WeatherService only makes on a 제주 kiosk (see JEJU_WEATHER_SITES). A column
 * whose site has not answered draws blank rather than borrowing the kiosk's own
 * `forecast.days` — those are the airport's / terminal's / 거문오름's
 * coordinates, which are none of the three places the headers name and up to
 * 25km from the nearest of them. Same reason the live snapshot is no longer
 * accepted as a fallback for 오늘, and is no longer passed in at all.
 *
 * The frame itself (rows, rules, close tab, ※ 출처) is WeekWeatherPanel, shared
 * with 롯데; this file names 제주's three places and fills their cells.
 *
 * ── The 2026-09-14 redraw ──────────────────────────────────────────
 * The close button moved from the panel's foot into a tab rising from its
 * top-right corner (7181:9853), the panel body starts lower to make room, and
 * the foot now carries a "※ 출처" line — see SOURCE for why its wording differs
 * from the frame's.
 */
import type { WeatherForecast } from '@shared/types/weather';
import { JEJU_WEATHER_SITES, type WeatherSiteId } from '@shared/config/weatherSites';
import { jejuIconUrl } from '@renderer/assets/icons/jeju';
import { pick, type Lang } from '@renderer/lib/i18n';
import { WeekWeatherPanel, type WeatherCell } from '@layouts/components/weather/WeekWeatherPanel';

interface Props {
  forecast: WeatherForecast | null;
  lang: Lang;
  onClose: () => void;
}

/**
 * Column heads. There are no Localization_Jeju keys for this frame yet, so the
 * strings live here the way JejuFlightBoard's column heads do — swap to `t()`
 * once the sheet grows the rows. Keyed by site id, so a column can never end up
 * labelled with a place it is not showing.
 */
const SITE_LABELS: Record<WeatherSiteId, Partial<Record<Lang, string>>> = {
  'jeju-si': {
    ko: '제주시', en: 'Jeju City', ja: '済州市', zh: '济州市',
    vi: 'TP. Jeju', th: 'เมืองเชจู', ru: 'Чеджу', id: 'Kota Jeju',
  },
  'seogwipo-si': {
    ko: '서귀포시', en: 'Seogwipo', ja: '西帰浦市', zh: '西归浦市',
    vi: 'Seogwipo', th: 'ซอกวีโพ', ru: 'Согвипхо', id: 'Seogwipo',
  },
  seongsan: {
    ko: '성산', en: 'Seongsan', ja: '城山', zh: '城山',
    vi: 'Seongsan', th: 'ซองซัน', ru: 'Сонсан', id: 'Seongsan',
  },
};

/**
 * A cell is empty whenever that site has nothing for that date — a kiosk that
 * never fetched sites, a cache row from before they existed, a failed request,
 * or a last row the 120-hour window has not reached. It never borrows a
 * neighbouring site's numbers, nor the kiosk's own `forecast.days`.
 */
export function JejuWeatherPanel({ forecast, lang, onClose }: Props): JSX.Element {
  // date → day, per site, in JEJU_WEATHER_SITES order (the column order).
  const bySite = JEJU_WEATHER_SITES.map(
    (site) => new Map((forecast?.sites?.find((s) => s.id === site.id)?.days ?? []).map((day) => [day.date, day])),
  );
  const cellsFor = (dateKey: string): WeatherCell[] =>
    bySite.map((days) => {
      const day = days.get(dateKey) ?? null;
      return { glyph: day, temps: day };
    });

  return (
    <WeekWeatherPanel
      lang={lang}
      onClose={onClose}
      label="제주 날씨"
      // This panel's own close glyph (6876:16416), heavier than the shared ico-close.svg.
      closeIcon={jejuIconUrl('ico-close-weather')}
      heads={JEJU_WEATHER_SITES.map((site) => pick(SITE_LABELS[site.id], lang))}
      headsLeftAligned
      cellsFor={cellsFor}
    />
  );
}
