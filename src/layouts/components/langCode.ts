import type { SupportedLanguage } from '@shared/types/kiosk';

/** The home language button's label — the same codes as the 언어선택 pills (ja → JP, zh → CN). */
const LANG_CODES: Partial<Record<SupportedLanguage, string>> = {
  ko: 'KR',
  en: 'EN',
  ja: 'JP',
  zh: 'CN',
  vi: 'VN',
  th: 'TH',
  ru: 'RU',
  id: 'ID',
};

export function langCode(lang: SupportedLanguage): string {
  return LANG_CODES[lang] ?? lang.toUpperCase();
}
