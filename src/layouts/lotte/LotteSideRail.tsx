/**
 * 롯데's left rail on every page under the home: the shared SideRail (공통/좌측네비 10128:21400) —
 * Menu · 뒤로 · ♿ · 음성 안내 at x48 y2043, as on every site. Menu's rows (lotteMenu.ts, in
 * Figma's #922C25) come from LotteKiosk's SiteMenuProvider. LottePageFrame draws it for the pages
 * inside the shared frame; the pages that lay out their own artboard (건물 상세 · 소개) draw it
 * themselves, outside whatever they scroll.
 */
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import { SideRail } from '@layouts/components/SideRail';
import { LotteVoiceButton } from './LotteVoiceButton';

interface Props {
  onBack: () => void;
  /** Grey out Menu/뒤로 and make them inert — see LottePageFrame's `navDisabled`. */
  disabled?: boolean;
}

export function LotteSideRail({ onBack, disabled = false }: Props): JSX.Element {
  return (
    <SideRail
      backIcon={lotteIconUrl('rail-back')}
      onBack={onBack}
      navDisabled={disabled}
      renderVoice={(className) => <LotteVoiceButton className={className} />}
    />
  );
}
