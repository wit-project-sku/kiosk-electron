import { useState, type CSSProperties } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { screenTitle, useLang } from '@renderer/lib/i18n';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { ExchangePanel, type ExchangeTab } from '@layouts/components/exchange/ExchangePanel';
import { HyehwaPageFrame } from './HyehwaPageFrame';
import { pageSubtitle } from './pageSubtitle';

const TITLE = '환율';
const TAB_KEYS = { live: 'Exchange_tab_1', calc: 'Exchange_tab_2' } as const;
const COLOURS = {
  display: 'contents',
  '--exchange-tint': 'var(--kiosk-secondary)',
} as CSSProperties;

/** 환율 — 인사동's page. ♿ hides the banner on 실시간 환율, whose list takes its place. */
export function HyehwaExchange({ controller }: { controller: KioskController }): JSX.Element {
  const lang = useLang();
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const [tab, setTab] = useState<ExchangeTab>('live');
  return (
    <HyehwaPageFrame
      controller={controller}
      title={screenTitle(TITLE, lang)}
      subtitle={pageSubtitle(TITLE, lang)}
      showBanner={!lowReach || tab === 'calc'}
    >
      <div style={COLOURS}>
        <ExchangePanel tab={tab} onTab={setTab} tabKeys={TAB_KEYS} />
      </div>
    </HyehwaPageFrame>
  );
}
