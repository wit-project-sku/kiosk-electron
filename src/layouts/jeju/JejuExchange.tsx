import { useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { jejuIconUrl } from '@renderer/assets/icons/jeju';
import { ExchangePanel, type ExchangeTab } from '@layouts/components/exchange/ExchangePanel';
import { useVoiceIntro } from '@layouts/components/voice/intro';
import { JejuPageFrame } from './JejuPageFrame';
import { belowModeBar, LOW_REACH_BANNER_HEIGHT } from './lowReach';
import styles from './JejuExchange.module.css';

const VOICE_INTROS: Record<ExchangeTab, readonly string[]> = {
  live: ['jeju.exchange.live'],
  calc: ['jeju.exchange.calc'],
};

/** 환율 — see ExchangePanel. ♿ keeps the banner on the calculator only. */
export function JejuExchange({ controller }: { controller: KioskController }): JSX.Element {
  const [tab, setTab] = useState<ExchangeTab>('live');
  useVoiceIntro(VOICE_INTROS[tab]);
  return (
    <JejuPageFrame
      controller={controller}
      title="환율"
      onBack={() => controller.navigate('home', '뒤로')}
      lowReachModeBar
      lowReachBarBanner={tab === 'calc'}
      lowReachShift={tab === 'calc' ? belowModeBar(LOW_REACH_BANNER_HEIGHT) : belowModeBar()}
    >
      <ExchangePanel
        tab={tab}
        onTab={setTab}
        tabKeys={{ live: 'Exchange_tab_2', calc: 'Exchange_tab_1' }}
        tabClips
        styles={styles}
        swapIcon={jejuIconUrl('ico-swap')}
        stampInPill
      />
    </JejuPageFrame>
  );
}
