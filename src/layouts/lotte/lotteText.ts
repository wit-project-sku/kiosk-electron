/**
 * Screen text from the 롯데 sheet's Localization_Lotte tab — the way the other kiosks draw their
 * labels from their own Localization tab.
 *
 * `lt(key, lang, authored)` is the sheet's cell for this language, else the copy authored on the
 * screen for that language, else Korean — what shows while a key is missing. Rows that differ per site are written
 * `Key@W012` … `@W015` in the sheet — the sites' own codes (롯데월드몰 · 청량리점 · 건대스타시티점 · 홍대입구점;
 * until 2026-12-07 the pre-V224 `@W011`~`@W013`); pass the kiosk id and the site's own row wins over a shared one. The table is the copy synced at launch, else the one bundled at build time
 * (lib/loc → data/localization-lotte).
 */
import { hasLoc, sheetText } from '@renderer/lib/loc';
import type { Lang } from '@renderer/lib/i18n';
import { sheetSiteOf } from '@shared/config/kioskLocations';
import type { KioskId } from '@shared/types/kiosk';

/** The site's own row (`Key@W012`) when the sheet has one, else the shared `Key`. */
export const siteKey = (key: string, kioskId?: KioskId): string => {
  const own = kioskId ? `${key}@${sheetSiteOf(kioskId)}` : '';
  return own && hasLoc(own) ? own : key;
};

/** Authored copy: the Korean line, or the screen's own per-language map. */
export type Authored = string | Partial<Record<Lang, string>>;

export function lt(key: string, lang: Lang, authored: Authored, kioskId?: KioskId): string {
  return sheetText(siteKey(key, kioskId), lang, typeof authored === 'string' ? { ko: authored } : authored);
}

/**
 * A multi-line cell as its lines. The sheet marks a break with the two characters `\n` — a real
 * line break does not survive a CSV paste or the build-time gviz export — and a real break works too.
 */
export const ltLines = (key: string, lang: Lang, authored: Authored, kioskId?: KioskId): string[] =>
  lt(key, lang, authored, kioskId).split(/\\n|\r?\n/);

/** `lt` for rows with a `{n}` slot ('함께 나눈 영화 {n}편'). */
export function ltn(key: string, lang: Lang, authored: Authored, n: string | number, kioskId?: KioskId): string {
  return lt(key, lang, authored, kioskId).replace('{n}', String(n));
}

/** True when the sheet has the row (shared or this site's) — for content that only exists there. */
export const hasLt = (key: string, kioskId?: KioskId): boolean => hasLoc(siteKey(key, kioskId));
