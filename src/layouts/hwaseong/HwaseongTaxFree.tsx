import { useRef, useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useLanguageStore } from '@renderer/store/languageStore';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { trackEvent } from '@renderer/lib/analytics';
import { ui } from '@renderer/lib/uiText';
import { hwaseongIconUrl } from '@renderer/assets/icons/hwaseong';
import { useTaxfreeBodyLayout } from '@renderer/hooks/useTaxfreeBodyLayout';
import {
  TaxfreePanel,
  taxfreeSubtitle,
  type TaxfreeTab,
} from '@layouts/components/taxfree/TaxfreePanel';
import { HwaseongHeader } from './HwaseongHeader';
import headerStyles from './HwaseongHeader.module.css';
import { HwaseongLeftNav } from './HwaseongLeftNav';
import { HwaseongPageBg } from './HwaseongPageBg';
import styles from './HwaseongTaxFree.module.css';

/** The card's foot: 664 + 2290. */
const CARD_FOOT = 2954;
/**
 * ♿ (B오산>TAXFREE-01 7918:128289): HwaseongKiosk moves the page under the mode bar (146); on top
 * of that the card drops 143 (953 → 3243 on the artboard). No promo.
 */
const LOW_CARD_DROP = 143;

/** TAX-FREE (7918:126869) — see TaxfreePanel. A long description pushes the card down. */
export function HwaseongTaxFree({ controller }: { controller: KioskController }): JSX.Element {
  const goHome = (): void => controller.navigate('home', 'Back');
  const lang = useLanguageStore((s) => s.currentLanguage);
  const [tab, setTab] = useState<TaxfreeTab>('refund');
  const rootRef = useRef<HTMLDivElement>(null);
  const subtitleRef = useRef<HTMLDivElement>(null);
  const { top } = useTaxfreeBodyLayout(rootRef, subtitleRef, lang, tab);
  const low = useAccessibilityStore((s) => s.lowReach);
  const banner = hwaseongIconUrl('banner-search');

  const openTab = (next: TaxfreeTab): void => {
    trackEvent({
      name: 'button_clicked',
      payload: { screen: 'taxfree', tab: next, kiosk: 'W005' },
    });
    setTab(next);
  };

  return (
    <div ref={rootRef} className={styles.root}>
      <HwaseongPageBg />

      <HwaseongHeader
        controller={controller}
        title="TAX-FREE"
        subtitle={taxfreeSubtitle(tab, lang)}
        subtitleClassName={`${headerStyles.subtitleTaxfree} ${headerStyles.subtitleWide}`}
        subtitleRef={subtitleRef}
      />

      <TaxfreePanel
        kioskId={controller.kioskId}
        tab={tab}
        onTab={openTab}
        top={low ? top + LOW_CARD_DROP : top}
        height={CARD_FOOT - top}
        variant="wit"
        nativeEmbed
      />

      <HwaseongLeftNav onHome={goHome} />

      {/* 7918:126979 — the 상점 검색 promo, which opens 검색. */}
      {banner && !low && (
        <button
          type="button"
          className={styles.banner}
          onClick={() => controller.navigate('search', '검색')}
          aria-label={ui('searchShops', lang)}
        >
          <img src={banner} alt="" className={styles.bannerImg} draggable={false} />
        </button>
      )}
    </div>
  );
}
