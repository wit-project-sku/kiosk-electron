/**
 * Canonical 제주 sub-page header — see FixedHeader. The same position, sizing, fonts and icons on
 * every 제주 sub-page.
 */
import { jejuIconUrl } from '@renderer/assets/icons/jeju';
import { screenSubtitle, screenTitle, useLang, type Lang } from '@renderer/lib/i18n';
import { ui } from '@renderer/lib/uiText';
import { FixedHeader, stripStar, type FixedHeaderProps } from '@layouts/components/FixedHeader';

/**
 * Shown when a page has no description of its own.
 *
 * Still deliberately not hidden: every 제주 frame reserves this row, so an empty
 * one leaves the header looking short and unfinished. Pages resolve past it as
 * soon as they have copy — an explicit `subtitle` prop, a SubHeader_ or
 * _Subtitle row for their title id, or an EXTRA_SUBTITLE_KEYS entry.
 *
 * ★ This USED to be the Figma's literal 페이지 설명문, unlocalized, on the
 * argument that a visible placeholder makes a missing sheet row obvious on the
 * device. It did — 렌트카, 운항정보, 상세 and 탐나오 all shipped showing it, and
 * every one of them turned out to HAVE a sheet row that was simply never mapped
 * (see i18n's TITLE_KEYS). Those four are wired now, and a visitor should not be
 * reading a designer's placeholder in any case, so this is a real sentence in
 * all eight languages. The trade is deliberate and worth naming: a future
 * unmapped page will now look finished rather than broken, so a new 제주 page
 * needs its `sub` checked at review rather than spotted on the panel.
 *
 * (All of this is about a page with MISSING copy. A page that must draw no
 * description at all says so with `subtitleHidden` — see that prop.)
 */
const subtitleFallback = (lang: Lang): string => ui('pageSubtitleFallback', lang);

interface Props extends Omit<FixedHeaderProps, 'subtitle'> {
  /** Explicit copy wins, else the sheet's subtitle for this title id, else the generic line. */
  subtitle?: string;
}

export function JejuHeader({ title, subtitle, ...rest }: Props): JSX.Element {
  const lang = useLang();
  return (
    <FixedHeader
      {...rest}
      siteName="JEJU"
      icons={{
        pin: jejuIconUrl('ico-location'),
        home: jejuIconUrl('hdr-home'),
        back: jejuIconUrl('hdr-back'),
        star: jejuIconUrl('star'),
      }}
      title={screenTitle(title, lang)}
      subtitle={stripStar(subtitle || screenSubtitle(title, lang) || subtitleFallback(lang))}
    />
  );
}
