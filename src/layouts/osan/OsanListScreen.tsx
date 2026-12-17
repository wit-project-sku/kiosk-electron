import type { KioskController } from '@renderer/hooks/useKioskController';
import { osanIconUrl } from '@renderer/assets/icons/osan';
import { useLang } from '@renderer/lib/i18n';
import { useDetailStore } from '@renderer/store/detailStore';
import type { Shop } from '@shared/types/shop';
import { ShopList } from '@layouts/components/shops/ShopList';
import { OsanHeader } from './OsanHeader';
import { OsanLeftNav } from './OsanLeftNav';
import { OSAN_LISTS, OSAN_LIST_VARS, type OsanListId } from './osanLists';
import { osanShopDetail } from './osanShopDetail';

interface OsanListScreenProps {
  screen: OsanListId;
  controller: KioskController;
}

/** 뭐먹지 / 뭐사지(식품 · 물품) / 도와줘 · 화장실 — the shared ShopList in the 오색시장 chrome. */
export function OsanListScreen({ screen, controller }: OsanListScreenProps): JSX.Element {
  const lang = useLang();
  const setDetail = useDetailStore((s) => s.setItem);
  const goHome = (): void => controller.navigate('home', 'Back');
  const noImage = osanIconUrl('noimage');
  const { title, baseCategory, ownClip, ...options } = OSAN_LISTS[screen];

  const openDetail = (shop: Shop): void => {
    setDetail(osanShopDetail(shop, lang, screen, title, noImage));
    controller.navigate('detail', `${title} 상세`);
  };

  // OsanKiosk draws the background, outside the ♿ shift.
  return (
    <>
      <OsanHeader title={title} onHome={goHome} />
      <ShopList
        {...options}
        screen={ownClip ? null : screen}
        baseCategory={baseCategory}
        keepInitial
        stretchTabs={false}
        noImage={noImage}
        onOpen={openDetail}
        vars={OSAN_LIST_VARS}
      />
      <OsanLeftNav onHome={goHome} />
    </>
  );
}
