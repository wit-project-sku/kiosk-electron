import { useRef, useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useLanguageStore } from '@renderer/store/languageStore';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { t } from '@renderer/lib/loc';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { useTaxfreeBodyLayout } from '@renderer/hooks/useTaxfreeBodyLayout';
import {
  TaxfreePanel,
  taxfreeSubtitleKey,
  type TaxfreeTab,
} from '@layouts/components/taxfree/TaxfreePanel';
import { InsadongHeader } from './InsadongHeader';
import headerStyles from './InsadongHeader.module.css';
import { InsadongLeftNav } from './InsadongLeftNav';
import styles from './InsadongTaxfree.module.css';

interface InsadongTaxfreeProps {
  controller: KioskController;
}

/** TAX-FREE — see TaxfreePanel. Its card starts under the description, however many lines. */
export function InsadongTaxfree({ controller }: InsadongTaxfreeProps): JSX.Element {
  const banner = useRotatingBanner();
  const goHome = (): void => controller.navigate('home', 'Back');
  const lang = useLanguageStore((s) => s.currentLanguage);
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const [tab, setTab] = useState<TaxfreeTab>('refund');
  const rootRef = useRef<HTMLDivElement>(null);
  const subtitleRef = useRef<HTMLDivElement>(null);
  const bodyLayout = useTaxfreeBodyLayout(rootRef, subtitleRef, lang, lowReach, lowReach);
  /* ♿ drops the promo and parks the tabs at y3435 (Jeju 7058:20102). The card
     starts under the real subtitle — the standing y760 cap would cut it — and
     runs down to 64px above those tabs, which is the space the promo left. */
  const bodyTop = bodyLayout.top;
  const bodyHeight = lowReach ? Math.max(0, 3371 - bodyTop) : bodyLayout.height;

  return (
    <div ref={rootRef} className={styles.root}>
      {iconUrl('bg') && (
        <img className={styles.bgImage} src={iconUrl('bg')} alt="" draggable={false} />
      )}

      <InsadongHeader
        title="TAX-FREE"
        /* SubHeader_TaxFree left the sheet; each tab now has its own line. */
        subtitle={t(taxfreeSubtitleKey(tab), lang)}
        onHome={goHome}
        subtitleClassName={`${headerStyles.subtitleBelowGap} ${headerStyles.subtitleWide}`}
        subtitleRef={subtitleRef}
      />

      <TaxfreePanel
        kioskId={controller.kioskId}
        tab={tab}
        onTab={setTab}
        top={bodyTop}
        height={bodyHeight}
        variant="insadong"
      />

      <InsadongLeftNav onHome={goHome} />

      {banner && !lowReach && (
        <button
          type="button"
          className={styles.banner}
          onClick={() => controller.startPhoto()}
          aria-label="가상 한복 체험"
        >
          <img src={banner} alt="" className={styles.bannerImg} draggable={false} />
        </button>
      )}
    </div>
  );
}
