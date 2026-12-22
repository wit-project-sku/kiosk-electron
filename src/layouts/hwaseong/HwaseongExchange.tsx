import type { KioskController } from '@renderer/hooks/useKioskController';
import { hwaseongIconUrl } from '@renderer/assets/icons/hwaseong';
import pickerPanel from '@renderer/assets/photos/hwaseong/exchange/exchange-picker-panel.svg';
import swapIcon from '@renderer/assets/photos/hwaseong/exchange/exchange-swap.svg';
import { useLang } from '@renderer/lib/i18n';
import { ui } from '@renderer/lib/uiText';
import { BoxExchange } from '@layouts/components/exchange/BoxExchange';
import { HwaseongHeader } from './HwaseongHeader';
import { HwaseongLeftNav } from './HwaseongLeftNav';
import { HwaseongPageBg } from './HwaseongPageBg';
import styles from './HwaseongExchange.module.css';

/** 환율 — see BoxExchange. */
export function HwaseongExchange({ controller }: { controller: KioskController }): JSX.Element {
  const lang = useLang();
  const goHome = (): void => controller.navigate('home', 'Back');
  const banner = hwaseongIconUrl('banner-search');
  return (
    <BoxExchange
      background={<HwaseongPageBg />}
      header={<HwaseongHeader controller={controller} title="환율" onHome={goHome} />}
      rail={<HwaseongLeftNav onHome={goHome} />}
      banner={
        banner && (
          <button
            type="button"
            className={styles.banner}
            onClick={() => controller.navigate('search', '검색')}
            aria-label={ui('searchShops', lang)}
          >
            <img src={banner} alt="" draggable={false} />
          </button>
        )
      }
      sheetLabels={false}
      art={{ swap: swapIcon, pickerPanel }}
      style={{ fontFamily: "'Pretendard', var(--kiosk-font, 'Noto Sans KR', sans-serif)" }}
    />
  );
}
