import type { KioskController } from '@renderer/hooks/useKioskController';
import { hwaseongIconUrl } from '@renderer/assets/icons/hwaseong';
import swapIcon from '@renderer/assets/photos/hwaseong/exchange/exchange-swap.svg';
import { useLang } from '@renderer/lib/i18n';
import { ui } from '@renderer/lib/uiText';
import { ExchangePage } from '@layouts/components/exchange/ExchangePage';
import { HwaseongHeader } from './HwaseongHeader';
import { HwaseongLeftNav } from './HwaseongLeftNav';
import { HwaseongPageBg } from './HwaseongPageBg';
import { BannerSlot } from '@layouts/components/BannerSlot';

/** 환율 — see ExchangePage. */
export function HwaseongExchange({ controller }: { controller: KioskController }): JSX.Element {
  const lang = useLang();
  const goHome = (): void => controller.navigate('home', 'Back');
  const banner = hwaseongIconUrl('banner-search');
  return (
    <ExchangePage
      background={<HwaseongPageBg />}
      header={<HwaseongHeader controller={controller} title="환율" onHome={goHome} />}
      rail={<HwaseongLeftNav onHome={goHome} />}
      banner={
        banner && (
          <BannerSlot
            src={banner}
            onClick={() => controller.navigate('search', '검색')}
            label={ui('searchShops', lang)}
          />
        )
      }
      swapIcon={swapIcon}
    />
  );
}
