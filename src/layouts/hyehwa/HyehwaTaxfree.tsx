import { useEffect, useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { screenTitle, useLang } from '@renderer/lib/i18n';
import { t } from '@renderer/lib/loc';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import {
  TaxfreePanel,
  taxfreeSubtitleKey,
  type TaxfreeTab,
} from '@layouts/components/taxfree/TaxfreePanel';
import { MODE_BAR_HEIGHT } from '@layouts/components/barrierFree';
import { HyehwaPageFrame } from './HyehwaPageFrame';

/** The card hangs from the header's foot to 64 above the tabs: y2999, or y3435 in ♿. */
const CARD_TOP = 700;
const CARD_FOOT = 2935;
const CARD_FOOT_LOW = 3371 - MODE_BAR_HEIGHT;

interface HyehwaTaxfreeProps {
  controller: KioskController;
  /** Whether this is the screen on show; it stays mounted behind the others. */
  active: boolean;
}

/** TAX-FREE — 인사동's card and tabs, with WIT GLOBAL as the 가맹점 contact. */
export function HyehwaTaxfree({ controller, active }: HyehwaTaxfreeProps): JSX.Element {
  const lang = useLang();
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const [tab, setTab] = useState<TaxfreeTab>('refund');

  // The next visitor starts on the first tab.
  useEffect(() => {
    if (!active) setTab('refund');
  }, [active]);

  return (
    <HyehwaPageFrame
      controller={controller}
      title={screenTitle('TAX-FREE', lang)}
      subtitle={t(taxfreeSubtitleKey(tab), lang)}
      showBanner={!lowReach}
    >
      <TaxfreePanel
        kioskId={controller.kioskId}
        tab={tab}
        onTab={setTab}
        top={CARD_TOP}
        height={(lowReach ? CARD_FOOT_LOW : CARD_FOOT) - CARD_TOP}
        variant="wit"
      />
    </HyehwaPageFrame>
  );
}
