import type { KioskController } from '@renderer/hooks/useKioskController';
import { hyehwaIconUrl } from '@renderer/assets/icons/hyehwa';
import { useLang } from '@renderer/lib/i18n';
import { tPlain } from '@renderer/lib/loc';
import { FixedLanguagePicker } from '@layouts/components/language/FixedLanguagePicker';
import { HyehwaPageFrame } from './HyehwaPageFrame';

/** 언어선택 — the picker 제주 and 롯데 use, in the 혜화 frame. */
export function HyehwaLanguage({ controller }: { controller: KioskController }): JSX.Element {
  const lang = useLang();
  return (
    <HyehwaPageFrame
      controller={controller}
      title={tPlain('Language_Select_Language', lang)}
      subtitle={tPlain('Language_Content', lang)}
    >
      <FixedLanguagePicker
        kioskId={controller.kioskId}
        icons={{ selected: hyehwaIconUrl('check-on'), idle: hyehwaIconUrl('check-off') }}
        selectedTint="#DBFFEB"
      />
    </HyehwaPageFrame>
  );
}
