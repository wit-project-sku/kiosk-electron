import { useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { useLang } from '@renderer/lib/i18n';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { ModeBar } from '@layouts/components/ModeBar';
import { barrierFreeTitle } from '@layouts/components/barrierFree';
import { ExchangePanel, type ExchangeTab } from '@layouts/components/exchange/ExchangePanel';
import bf from './barrierFree.module.css';
import { InsadongHeader } from './InsadongHeader';
import { InsadongLeftNav } from './InsadongLeftNav';
import styles from './InsadongExchange.module.css';
import { BannerSlot } from '@layouts/components/BannerSlot';

interface InsadongExchangeProps {
  controller: KioskController;
  debug?: boolean;
}

/** 환율 — see ExchangePanel. ♿ hides the promo on 실시간 환율, whose tabs take its place. */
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

      <ExchangePanel
        tab={tab}
        onTab={setTab}
        tabKeys={{ live: 'Exchange_tab_1', calc: 'Exchange_tab_2' }}
        tabClips
      />

      <InsadongLeftNav onHome={goHome} />
      {(!lowReach || tab === 'calc') && (
        <BannerSlot src={banner} onClick={() => controller.startPhoto()} label="가상 한복 체험" />
      )}
    </div>
  );
}
