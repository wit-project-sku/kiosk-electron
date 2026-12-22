import type { CSSProperties } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import bannerImg from '@renderer/assets/photos/osan/exchange/exchange-banner.png';
import pickerPanel from '@renderer/assets/photos/osan/exchange/exchange-picker-panel.svg';
import swapIcon from '@renderer/assets/photos/osan/exchange/exchange-swap.svg';
import { BoxExchange } from '@layouts/components/exchange/BoxExchange';
import { OsanHeader } from './OsanHeader';
import { OsanLeftNav } from './OsanLeftNav';
import { OsanPageBg } from './OsanPageBg';
import styles from './OsanExchange.module.css';

/** The two-line descriptions fit above the tabs here, and the keypad has no room to move down. */
const PAGE_STYLE = { '--page-push': '0px' } as CSSProperties;

/** 환율 — see BoxExchange. */
export function OsanExchange({ controller }: { controller: KioskController }): JSX.Element {
  const goHome = (): void => controller.navigate('home', 'Back');
  return (
    <BoxExchange
      background={<OsanPageBg />}
      header={<OsanHeader title="환율" onHome={goHome} />}
      rail={<OsanLeftNav onHome={goHome} />}
      banner={
        <>
          <img className={styles.banner} src={bannerImg} alt="" draggable={false} />
          <div className={styles.bannerBar} />
          <div className={styles.bannerCream} />
        </>
      }
      sheetLabels
      art={{ swap: swapIcon, pickerPanel }}
      style={PAGE_STYLE}
    />
  );
}
