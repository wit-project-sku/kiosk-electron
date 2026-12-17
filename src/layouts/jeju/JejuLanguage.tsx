import type { KioskController } from '@renderer/hooks/useKioskController';
import { jejuIconUrl } from '@renderer/assets/icons/jeju';
import { FixedLanguagePicker } from '@layouts/components/language/FixedLanguagePicker';
import { JejuPageFrame } from './JejuPageFrame';
import { belowModeBar } from './lowReach';

/** ♿: the picker moves down by this, under the bar and the header. */
const LOW_REACH_BODY_SHIFT = 420;

export function JejuLanguage({ controller }: { controller: KioskController }): JSX.Element {
  return (
    <JejuPageFrame
      controller={controller}
      title="언어선택"
      lowReachModeBar
      lowReachShift={belowModeBar()}
      lowReachBodyShift={LOW_REACH_BODY_SHIFT}
    >
      <FixedLanguagePicker
        kioskId={controller.kioskId}
        icons={{ selected: jejuIconUrl('check-on'), idle: jejuIconUrl('check-off-lang') }}
        selectedTint="#ffeac7"
      />
    </JejuPageFrame>
  );
}
