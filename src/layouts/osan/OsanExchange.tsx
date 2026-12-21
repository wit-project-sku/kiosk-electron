import type { CSSProperties } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import bannerImg from '@renderer/assets/photos/osan/exchange/exchange-banner.png';
import swapIcon from '@renderer/assets/photos/osan/exchange/exchange-swap.svg';
import { BannerSlot } from '@layouts/components/BannerSlot';
import { ExchangePage } from '@layouts/components/exchange/ExchangePage';
import { OsanHeader } from './OsanHeader';
import { OsanLeftNav } from './OsanLeftNav';
import { OsanPageBg } from './OsanPageBg';
import styles from './OsanExchange.module.css';

/** The two-line descriptions fit above the tabs here, and the keypad has no room to move down. */
const PANEL_STYLE = { '--header-push': '0px' } as CSSProperties;

/** 환율 — see ExchangePage. */
export function OsanExchange({ controller }: { controller: KioskController }): JSX.Element {
  const goHome = (): void => controller.navigate('home', 'Back');
  return (
    <ExchangePage
      background={<OsanPageBg />}
      header={<OsanHeader title="환율" onHome={goHome} />}
      rail={<OsanLeftNav onHome={goHome} />}
      banner={
        <BannerSlot src={bannerImg}>
          <div className={styles.bannerBar} />
          <div className={styles.bannerCream} />
        </BannerSlot>
      }
      swapIcon={swapIcon}
      sheetFieldLabels
      panelStyle={PANEL_STYLE}
    />
  );
}
