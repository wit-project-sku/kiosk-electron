import { useRef, useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useLanguageStore } from '@renderer/store/languageStore';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { ui } from '@renderer/lib/uiText';
import { osanIconUrl } from '@renderer/assets/icons/osan';
import { useTaxfreeBodyLayout } from '@renderer/hooks/useTaxfreeBodyLayout';
import {
  TaxfreePanel,
  taxfreeSubtitle,
  type TaxfreeTab,
} from '@layouts/components/taxfree/TaxfreePanel';
import { OsanHeader } from './OsanHeader';
import headerStyles from './OsanHeader.module.css';
import { OsanLeftNav } from './OsanLeftNav';
import styles from './OsanTaxfree.module.css';

/** The card: 1820×2290 from y664, the size the tab artwork is drawn at (7838:124719). */
const CARD_HEIGHT = 2290;
const CARD_FOOT = 2954;

/** TAX-FREE — see TaxfreePanel. A description longer than Korean's one line shortens the card. */
export function OsanTaxfree({ controller }: { controller: KioskController }): JSX.Element {
  const goHome = (): void => controller.navigate('home', 'Back');
  const lang = useLanguageStore((s) => s.currentLanguage);
  const [tab, setTab] = useState<TaxfreeTab>('refund');
  const rootRef = useRef<HTMLDivElement>(null);
  const subtitleRef = useRef<HTMLDivElement>(null);
  const { top } = useTaxfreeBodyLayout(rootRef, subtitleRef, lang, tab);
  /* ♿ B오산>TAXFREE-01 (7887:50688): the page keeps OsanKiosk's shift; the card sits at 953, at
     170 like every other page (the frame's 202 is a slip), and the promo goes. */
  const low = useAccessibilityStore((s) => s.lowReach);
  const banner = osanIconUrl('banner-course');

  return (
    <div ref={rootRef} className={styles.root}>
      {osanIconUrl('page-bg') && (
        <img className={styles.bgImage} src={osanIconUrl('page-bg')} alt="" draggable={false} />
      )}

      <OsanHeader
        title="TAX-FREE"
        subtitle={taxfreeSubtitle(tab, lang)}
        onHome={goHome}
        subtitleClassName={`${headerStyles.subtitleTaxfree} ${headerStyles.subtitleWide}`}
        subtitleRef={subtitleRef}
      />

      <TaxfreePanel
        kioskId={controller.kioskId}
        tab={tab}
        onTab={setTab}
        top={low ? 'calc(953px - var(--osan-mode-push, 0px))' : top}
        height={low ? CARD_HEIGHT : CARD_FOOT - top}
        variant="wit"
        nativeEmbed
      />

      <OsanLeftNav onHome={goHome} />

      {/* 7838:124823 — the 상점 검색 promo, which opens 검색. */}
      {banner && !low && (
        <button
          type="button"
          className={styles.banner}
          onClick={() => controller.navigate('search', '검색')}
          aria-label={ui('searchShops', lang)}
        >
          <img src={banner} alt="" draggable={false} />
        </button>
      )}
    </div>
  );
}
