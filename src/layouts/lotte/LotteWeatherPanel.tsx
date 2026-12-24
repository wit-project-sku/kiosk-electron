/**
 * 날씨 panel on the 롯데 home — the week outlook, drawn in the frame 제주 uses (WeekWeatherPanel)
 * so the two venues read the same.
 *
 * The data differs: 제주's columns are three places on the island (WeatherForecast.sites, fetched
 * on 제주 kiosks only). 롯데 has one place — the venue itself — so its columns are that place's
 * 오전 · 오후 glyphs and the day's 최저 / 최고, from the kiosk's own `forecast.days`.
 */
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import { pick, type Lang } from '@renderer/lib/i18n';
import { useWeatherStore } from '@renderer/store/weatherStore';
import type { WeatherDayForecast } from '@shared/types/weather';
import { WeekWeatherPanel, type WeatherCell } from '@layouts/components/weather/WeekWeatherPanel';
import { lt } from './lotteText';

type Text = Partial<Record<Lang, string>>;

/** Fallback for the sheet's `Weather_Title` row (메인D). */
const PANEL: Text = {
  ko: '날씨 예보', en: 'Weather forecast', ja: '天気予報', zh: '天气预报',
  vi: 'Dự báo thời tiết', th: 'พยากรณ์อากาศ', ru: 'Прогноз погоды', id: 'Prakiraan cuaca',
};
const HEADS: readonly Text[] = [
  { ko: '오전', en: 'AM', ja: '午前', zh: '上午', vi: 'Sáng', th: 'เช้า', ru: 'Утро', id: 'Pagi' },
  { ko: '오후', en: 'PM', ja: '午後', zh: '下午', vi: 'Chiều', th: 'บ่าย', ru: 'День', id: 'Siang' },
  { ko: '최저/최고', en: 'Low/High', ja: '最低/最高', zh: '最低/最高', vi: 'Thấp/Cao', th: 'ต่ำ/สูง', ru: 'Мин/Макс', id: 'Min/Maks' },
];

/** 오전 glyph · 오후 glyph · the day's low/high; a date nothing covers draws empty. */
function cells(day: WeatherDayForecast | null): WeatherCell[] {
  return [
    { glyph: day && { icon: day.morningIcon, main: day.morningMain } },
    { glyph: day && { icon: day.afternoonIcon, main: day.afternoonMain } },
    { temps: day },
  ];
}

export function LotteWeatherPanel({ lang, onClose }: { lang: Lang; onClose: () => void }): JSX.Element {
  const forecast = useWeatherStore((s) => s.forecast);
  const byDate = new Map<string, WeatherDayForecast>((forecast?.days ?? []).map((d) => [d.date, d]));

  return (
    <WeekWeatherPanel
      lang={lang}
      onClose={onClose}
      label={lt('Weather_Title', lang, PANEL)}
      closeIcon={lotteIconUrl('ico-close-weather')} // 제주's glyph in 롯데 red
      heads={HEADS.map((head) => pick(head, lang))}
      cellsFor={(dateKey) => cells(byDate.get(dateKey) ?? null)}
    />
  );
}
