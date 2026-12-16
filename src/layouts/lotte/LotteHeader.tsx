/**
 * Canonical 롯데 sub-page header — see FixedHeader. The top row is the HOME's — the kiosk's own
 * site line (LOTTE WORLD MALL …) at the home's place — so it neither changes nor jumps from
 * screen to screen (2026-12-03).
 */
import type { CSSProperties } from 'react';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import { useKioskStore } from '@renderer/store/kioskStore';
import { screenSubtitle, useLang, type Lang } from '@renderer/lib/i18n';
import { FixedHeader, stripStar, type FixedHeaderProps } from '@layouts/components/FixedHeader';
import { lotteTitle } from './lotteCopy';
import { lotteSite } from './lotteSample';

/** Shown when a page has no description of its own — as 제주's, see JejuHeader. */
const SUBTITLE_FALLBACK: Partial<Record<Lang, string>> = {
  ko: '원하는 정보를 확인해 보세요.',
  en: 'Find the information you need.',
  ja: '必要な情報をご確認ください。',
  zh: '请查看您需要的信息。',
};
const subtitleFallback = (lang: Lang): string => SUBTITLE_FALLBACK[lang] ?? SUBTITLE_FALLBACK.en!;

const HEADER_STYLE = { '--header-ink': '#2A2320' } as CSSProperties;

interface Props extends Omit<FixedHeaderProps, 'subtitle'> {
  /** Explicit copy wins, else the sheet's subtitle for this title id, else the generic line. */
  subtitle?: string;
}

export function LotteHeader({ title, subtitle, ...rest }: Props): JSX.Element {
  const lang = useLang();
  const kioskId = useKioskStore((s) => s.config.kioskId);
  return (
    <FixedHeader
      {...rest}
      style={HEADER_STYLE}
      siteName={lotteSite(kioskId).short}
      icons={{
        pin: lotteIconUrl('ico-location'),
        home: lotteIconUrl('hdr-home'),
        back: lotteIconUrl('hdr-back'),
        star: lotteIconUrl('star'),
      }}
      title={lotteTitle(title, lang)}
      subtitle={stripStar(subtitle || screenSubtitle(title, lang) || subtitleFallback(lang))}
    />
  );
}
