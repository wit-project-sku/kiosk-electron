import type { KioskController } from '@renderer/hooks/useKioskController';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import { FixedLanguagePicker } from '@layouts/components/language/FixedLanguagePicker';
import { LottePageFrame } from './LottePageFrame';
import { belowModeBar } from './lowReach';

/** ♿: the picker moves down by this, under the bar and the header. */
const LOW_REACH_BODY_SHIFT = 420;

export function LotteLanguage({ controller }: { controller: KioskController }): JSX.Element {
  return (
    <LottePageFrame
      controller={controller}
      title="언어선택"
      lowReachModeBar
      lowReachShift={belowModeBar()}
      lowReachBodyShift={LOW_REACH_BODY_SHIFT}
    >
      <FixedLanguagePicker
        kioskId={controller.kioskId}
        icons={{ selected: lotteIconUrl('check-on'), idle: lotteIconUrl('check-off-lang') }}
        selectedTint="#F6E3E0"
      />
    </LottePageFrame>
  );
}
