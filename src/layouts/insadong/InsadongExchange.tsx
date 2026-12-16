import { useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { useLang } from '@renderer/lib/i18n';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { ModeBar } from '@layouts/components/ModeBar';
import { barrierFreeTitle } from '@layouts/components/barrierFree';
import { PillExchange, type ExchangeTab } from '@layouts/components/exchange/PillExchange';
import bf from './barrierFree.module.css';
import { InsadongHeader } from './InsadongHeader';
import { InsadongLeftNav } from './InsadongLeftNav';
import styles from './InsadongExchange.module.css';

interface InsadongExchangeProps {
  controller: KioskController;
  debug?: boolean;
}

/** 환율 — see PillExchange. ♿ hides the promo on 실시간 환율, whose tabs take its place. */
export function InsadongExchange({ controller }: InsadongExchangeProps): JSX.Element {
  const lang = useLang();
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const banner = useRotatingBanner();
  const [tab, setTab] = useState<ExchangeTab>('live');
  const goHome = (): void => controller.navigate('home', 'Back');
  const shift = tab === 'calc' ? bf.shiftExchangeCalc : bf.shiftExchangeLive;
  return (
    <div className={lowReach ? `${bf.lowRoot} ${shift}` : undefined}>
      {lowReach && <ModeBar title={barrierFreeTitle(lang)} />}
      {iconUrl('bg') && <img className={styles.bg} src={iconUrl('bg')} alt="" draggable={false} />}
      <InsadongHeader title="환율" onHome={goHome} />

      <PillExchange
        tab={tab}
        onTab={setTab}
        tabKeys={{ live: 'Exchange_tab_1', calc: 'Exchange_tab_2' }}
        styles={styles}
        swapIcon={iconUrl('exchange-swap')}
      />

      <InsadongLeftNav onHome={goHome} />
      {banner && (
        <button
          type="button"
          className={`${styles.banner} ${lowReach && tab !== 'calc' ? styles.bannerHidden : ''}`}
          onClick={() => controller.startPhoto()}
          aria-label="가상 한복 체험"
        >
          <img src={banner} alt="" draggable={false} />
        </button>
      )}
    </div>
  );
}
