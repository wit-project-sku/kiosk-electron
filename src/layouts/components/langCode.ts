import type { SupportedLanguage } from '@shared/types/kiosk';
import { LANG_META } from './language/languages';

/** The home language button's label — the 언어선택 pill's code (ja → JP, zh → CN). */
export function langCode(lang: SupportedLanguage): string {
  return LANG_META[lang].code;
}
