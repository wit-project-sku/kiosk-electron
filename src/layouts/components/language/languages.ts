import type { SupportedLanguage } from '@shared/types/kiosk';

interface LanguageMeta {
  /** Code on the round pill, and on the home's language button. */
  code: string;
  /** The language's own name for itself. */
  name: string;
}

/** Every language a kiosk can offer. The one list: the 언어선택 screens and the home button read it. */
export const LANG_META: Record<SupportedLanguage, LanguageMeta> = {
  ko: { code: 'KR', name: '한국어' },
  en: { code: 'EN', name: 'English' },
  ja: { code: 'JP', name: '日本語' },
  zh: { code: 'CN', name: '中國語' },
  zh_cn: { code: 'CN', name: '中文(简)' },
  zh_tw: { code: 'CN', name: '中文(繁)' },
  vi: { code: 'VN', name: 'Tiếng Việt' },
  th: { code: 'TH', name: 'ภาษาไทย' },
  ru: { code: 'RU', name: 'Русский' },
  id: { code: 'ID', name: 'Indonesia' },
  es: { code: 'ES', name: 'Español' },
};
