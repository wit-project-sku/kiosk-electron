import { useCallback, useMemo } from 'react';
import type { Lang } from '@renderer/lib/i18n';
import { useLang } from '@renderer/lib/i18n';
import { t as locT, tExact } from '@renderer/lib/loc';
import { toLocalizedLang, type LocalizedLang } from '@shared/config/languages';
import { ApiError } from '../api/client';
import { PAYMENT_CONNECTION_CODE, PAYMENT_TIMEOUT_CODE } from '../api/payments';
import type { LocalizedText } from '../api/types';
import type { Organizer } from '../theme/organizers';
import type { Campaign } from '../types';
import { DONATION_STRINGS } from './donationStrings';

export type DonationVars = Record<string, string | number>;

/** App language → key in the server's LocalizedText (admin-be `LocalizedText`). */
const SERVER_KEY: Record<LocalizedLang, keyof LocalizedText> = {
  ko: 'kr',
  en: 'en',
  ja: 'jp',
  zh: 'ch',
  vi: 'vn',
  th: 'th',
  ru: 'ru',
  id: 'id',
};

function fill(text: string, vars?: DonationVars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in vars ? String(vars[name]) : whole,
  );
}

function usable(value: string | undefined | null): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

/**
 * Donation screen copy by its `Donation_*` key. `{name}` placeholders are filled
 * from `vars`.
 *
 * Order: the kiosk sheet's own cell for this language (synced → bundled) → the
 * built-in donation table for this language → the sheet's Korean → the built-in
 * Korean → the key. The built-in table keeps the screens translated offline until
 * the `Donation_*` rows land in the location's Localization sheet; once they do,
 * the sheet wins cell by cell.
 */
export function donationT(key: string, lang: Lang, vars?: DonationVars): string {
  const exact = tExact(key, lang);
  if (exact) return fill(exact, vars);
  const builtIn = DONATION_STRINGS[key];
  const own = builtIn?.[toLocalizedLang(lang)];
  if (usable(own)) return fill(own, vars);
  const sheet = locT(key, lang);
  if (usable(sheet) && sheet !== key) return fill(sheet, vars);
  if (usable(builtIn?.ko)) return fill(builtIn.ko, vars);
  return key;
}

/** Server text for `lang`; an empty or missing translation falls back to `fallback` (Korean). */
export function pickText(
  text: LocalizedText | null | undefined,
  fallback: string,
  lang: Lang,
): string {
  const value = text?.[SERVER_KEY[toLocalizedLang(lang)]];
  return usable(value) ? value : fallback;
}

/** Amount label: ko `10,000원`, every other language `₩10,000`. */
export function formatWon(amount: number, lang: Lang): string {
  const n = (Number.isFinite(amount) ? amount : 0).toLocaleString('en-US');
  return toLocalizedLang(lang) === 'ko' ? `${n}원` : `₩${n}`;
}

/** One line: the sheet's line breaks become spaces. */
export function oneLine(text: string): string {
  return text.replace(/\s*(\\n|\n)\s*/g, ' ');
}

/** Splits `before {logo} after` copy so a logo image can sit in the middle. */
export function splitAroundLogo(text: string): [string, string] {
  const at = text.indexOf('{logo}');
  if (at < 0) return [text, ''];
  return [text.slice(0, at), text.slice(at + '{logo}'.length)];
}

/**
 * The payment failure line under the pay button. Timeout and connection are the
 * app's own wording (translated); a decline shows the terminal's message as-is.
 */
export function paymentErrorText(err: unknown, lang: Lang): string {
  if (err instanceof ApiError) {
    if (err.errorCode === PAYMENT_TIMEOUT_CODE)
      return donationT('Donation_Common_PaymentTimeout', lang);
    if (err.errorCode === PAYMENT_CONNECTION_CODE)
      return donationT('Donation_Common_PaymentConnection', lang);
    if (err.message) {
      const detail = err.errorCode ? ` (${err.errorCode})` : '';
      return `${err.message}${detail}`;
    }
  }
  return donationT('Donation_Common_PaymentError', lang);
}

export interface DonationText {
  t: (key: string, vars?: DonationVars) => string;
  pick: (text: LocalizedText | null | undefined, fallback: string) => string;
  won: (amount: number) => string;
  /** Organizer display name: the server's nameI18n for NGOs, else `Donation_Org_<id>`. */
  org: (organizer: Pick<Organizer, 'id'>, campaign?: Campaign | null) => string;
  lang: Lang;
}

/** Donation screen text in the kiosk's current language (follows the home language picker). */
export function useDonationText(): DonationText {
  const lang = useLang();
  const t = useCallback((key: string, vars?: DonationVars) => donationT(key, lang, vars), [lang]);
  const pick = useCallback(
    (text: LocalizedText | null | undefined, fallback: string) => pickText(text, fallback, lang),
    [lang],
  );
  const won = useCallback((amount: number) => formatWon(amount, lang), [lang]);
  const org = useCallback(
    (organizer: Pick<Organizer, 'id'>, campaign?: Campaign | null) => {
      const fallback = donationT(`Donation_Org_${organizer.id}`, lang);
      if (organizer.id === 'school') return fallback;
      return pickText(campaign?.organization?.nameI18n, fallback, lang);
    },
    [lang],
  );
  return useMemo(() => ({ t, pick, won, org, lang }), [t, pick, won, org, lang]);
}
