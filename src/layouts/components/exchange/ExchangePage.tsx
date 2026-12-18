import { useState, type CSSProperties, type ReactNode } from 'react';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { ExchangePanel, type ExchangeTab } from './ExchangePanel';
import styles from './ExchangePage.module.css';

const TAB_KEYS = { live: 'Exchange_tab_1', calc: 'Exchange_tab_2' } as const;

interface ExchangePageProps {
  background: ReactNode;
  header: ReactNode;
  rail: ReactNode;
  /** The promo at the foot; ♿ moves it under the mode bar on the calculator and drops it on 실시간. */
  banner: ReactNode;
  swapIcon: string;
  sheetFieldLabels?: boolean;
  /** Variables for the panel, e.g. --header-push where its parts must stay put. */
  panelStyle?: CSSProperties;
}

/**
 * 환율 of 오색시장 and 화성: ExchangePanel in a page their Kiosk shifts for ♿ (7894:56196 실시간,
 * 7894:55696 계산기). The calculator brings the promo up to 146 and the header to 719.
 */
export function ExchangePage({
  background,
  header,
  rail,
  banner,
  swapIcon,
  sheetFieldLabels,
  panelStyle,
}: ExchangePageProps): JSX.Element {
  const [tab, setTab] = useState<ExchangeTab>('live');
  const low = useAccessibilityStore((s) => s.lowReach);
  const calcLow = low && tab === 'calc';
  return (
    <div className={`${styles.root} ${low ? styles.low : ''} ${calcLow ? styles.calcLow : ''}`}>
      {background}
      {calcLow ? <div className={styles.lowHeader}>{header}</div> : header}
      <div className={styles.panel} style={panelStyle}>
        <ExchangePanel
          tab={tab}
          onTab={setTab}
          tabKeys={TAB_KEYS}
          swapIcon={swapIcon}
          sheetFieldLabels={sheetFieldLabels}
        />
      </div>
      {(!low || calcLow) && <div className={calcLow ? styles.bannerLow : undefined}>{banner}</div>}
      {rail}
    </div>
  );
}
