import type { KioskController } from '@renderer/hooks/useKioskController';
import { screenTitle, useLang } from '@renderer/lib/i18n';
import { useDetailStore } from '@renderer/store/detailStore';
import type { Shop } from '@shared/types/shop';
import { ShopList } from '@layouts/components/shops/ShopList';
import { HyehwaPageFrame } from './HyehwaPageFrame';
import { HYEHWA_LISTS, NO_IMAGE, hyehwaShopDetail, type HyehwaListId } from './hyehwaShops';
import { pageSubtitle } from './pageSubtitle';

interface HyehwaListScreenProps {
  screen: HyehwaListId;
  controller: KioskController;
}

/** 뭐먹지 / 뭐사지 / 숙박안내 / 극장안내 / 혜화 미술관 / 도와줘 · 화장실 — 인사동's list in the 혜화 frame. */
export function HyehwaListScreen({ screen, controller }: HyehwaListScreenProps): JSX.Element {
  const lang = useLang();
  const setDetail = useDetailStore((s) => s.setItem);
  const { baseCategory, category, firstTab, openTab, title, initials } = HYEHWA_LISTS[screen];

  const openDetail = (shop: Shop): void => {
    setDetail(hyehwaShopDetail(shop, lang, screen));
    controller.navigate('detail', `${title} 상세`);
  };

  return (
    <HyehwaPageFrame
      controller={controller}
      title={screenTitle(title, lang)}
      subtitle={pageSubtitle(title, lang)}
      showBanner={false}
    >
      <ShopList
        screen={screen}
        baseCategory={baseCategory}
        category={category}
        firstTab={firstTab}
        openTab={openTab}
        initials={initials}
        noImage={NO_IMAGE}
        onOpen={openDetail}
      />
    </HyehwaPageFrame>
  );
}
