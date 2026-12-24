import type { KioskController } from '@renderer/hooks/useKioskController';
import { hwaseongIconUrl } from '@renderer/assets/icons/hwaseong';
import { useLang } from '@renderer/lib/i18n';
import { useDetailStore } from '@renderer/store/detailStore';
import type { Shop } from '@shared/types/shop';
import { ShopList } from '@layouts/components/shops/ShopList';
import { shopDetailItem } from '@layouts/components/shops/spotDetail';
import { HwaseongHeader } from './HwaseongHeader';
import { HwaseongLeftNav } from './HwaseongLeftNav';
import { HwaseongPageBg } from './HwaseongPageBg';
import { HWASEONG_LIST_VARS } from './hwaseongLists';

interface Props {
  title: string;
  controller: KioskController;
  /** witteria `baseCategoryKr` of its rows (e.g. '휴 뭐먹지'). */
  baseCategory: string;
}

/**
 * '휴' 뭐먹지 / 뭐사지 (Figma 7918:123478) — the shared ShopList in the 화성 chrome. 뭐사지's rows
 * carry no second category yet, so it draws no tabs.
 */
export function HwaseongListScreen({ title, controller, baseCategory }: Props): JSX.Element {
  const lang = useLang();
  const setDetail = useDetailStore((s) => s.setItem);
  const goHome = (): void => controller.navigate('home', 'Back');
  const noImage = hwaseongIconUrl('noimage');

  const openDetail = (shop: Shop): void => {
    // 화성's 상세 draws no walking route.
    setDetail({ ...shopDetailItem(shop, lang, controller.screen, title, noImage), route: null });
    controller.navigate('detail', `${title} 상세`);
  };

  return (
    <>
      <HwaseongPageBg />
      <HwaseongHeader controller={controller} title={title} onHome={goHome} />
      <ShopList
        screen={controller.screen}
        baseCategory={baseCategory}
        keepInitial
        stretchTabs={false}
        noImage={noImage}
        onOpen={openDetail}
        vars={HWASEONG_LIST_VARS}
      />
      <HwaseongLeftNav onHome={goHome} />
    </>
  );
}
