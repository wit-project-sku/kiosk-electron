import type { SupportedLanguage } from '@shared/types/kiosk';
import { trackEvent } from '@renderer/lib/analytics';
import { useLanguageStore } from '@renderer/store/languageStore';
import { LANG_META } from './languages';

interface LanguagePicker {
  current: SupportedLanguage;
  /** The languages this kiosk offers, in the store's order. */
  options: readonly SupportedLanguage[];
  choose: (code: SupportedLanguage) => void;
}

/** State and analytics of the 언어선택 screens. */
export function useLanguagePicker(kioskId: string): LanguagePicker {
  const current = useLanguageStore((s) => s.currentLanguage);
  const available = useLanguageStore((s) => s.availableLanguages);
  const setLanguage = useLanguageStore((s) => s.setLanguage);
  const choose = (code: SupportedLanguage): void => {
    trackEvent({ name: 'button_clicked', payload: { screen: 'language', key: code, kioskId } });
    void setLanguage(code);
  };
  return { current, options: available.filter((c) => c in LANG_META), choose };
}
