import type { KioskController } from '@renderer/hooks/useKioskController';
import { screenSubtitle, screenTitle, useLang } from '@renderer/lib/i18n';
import { t } from '@renderer/lib/loc';
import { useDetailStore } from '@renderer/store/detailStore';
import type { Shop } from '@shared/types/shop';
import { ShopList } from '@layouts/components/shops/ShopList';
import { HyehwaPageFrame } from './HyehwaPageFrame';
import { HYEHWA_LISTS, NO_IMAGE, hyehwaShopDetail, type HyehwaListId } from './hyehwaShops';

interface HyehwaListScreenProps {
  screen: HyehwaListId;
  controller: KioskController;
}

/** 뭐먹지 / 뭐사지 / 숙박안내 / 극장안내 — 인사동's list in the 혜화 frame. */
export function HyehwaListScreen({ screen, controller }: HyehwaListScreenProps): JSX.Element {
  const lang = useLang();
  const setDetail = useDetailStore((s) => s.setItem);
  const { baseCategory, title, initials } = HYEHWA_LISTS[screen];

  const openDetail = (shop: Shop): void => {
    setDetail(hyehwaShopDetail(shop, lang, screen));
    controller.navigate('detail', `${title} 상세`);
  };

  return (
    <HyehwaPageFrame
      controller={controller}
      title={screenTitle(title, lang)}
      subtitle={plain(screenSubtitle(title, lang) ?? t('SubHeader_ToEat', lang))}
      showBanner={false}
    >
      <ShopList
        screen={screen}
        baseCategory={baseCategory}
        initials={initials}
        noImage={NO_IMAGE}
        onOpen={openDetail}
      />
    </HyehwaPageFrame>
  );
}

/** The frame draws its own ★, so the sheet's bullet goes. */
function plain(text: string): string {
  return text.replace(/^\s*[*★]\s*/, '');
}
