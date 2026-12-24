/**
 * 오색시장 (W004) 오늘의 상점 — the shared ShopBoard over the 뭐먹지 / 뭐사지 catalogue. The board and
 * 더보기 both open the shop's 상세.
 */
import type { KioskController } from '@renderer/hooks/useKioskController';
import { osanIconUrl } from '@renderer/assets/icons/osan';
import type { Lang } from '@renderer/lib/i18n';
import { useDetailStore } from '@renderer/store/detailStore';
import type { Shop } from '@shared/types/shop';
import { ShopBoard } from '@layouts/components/ShopBoard';
import { osanShopDetail } from './osanShopDetail';

interface Props {
  controller: KioskController;
  lang: Lang;
  now: Date;
  low?: boolean;
}

/**
 * The catalogue by witteria `baseCategoryKr`, and the list title that heads the 상세 page, exactly
 * as when the same shop is opened from that list. 정이 도와줘 (marts, banks, restrooms) is left out:
 * those are facilities, not shops to feature.
 */
const BASE_TITLES: Record<string, string> = {
  '정이 뭐먹지': "'정이' 뭐먹지",
  '정이 뭐사지': "'정이' 뭐사지(식품)",
  '정이 뭐사지2': "'정이' 뭐사지(물품)",
};
const BASE_CATEGORIES = Object.keys(BASE_TITLES);

export function OsanShopBoard({ controller, lang, now, low }: Props): JSX.Element {
  const setDetail = useDetailStore((s) => s.setItem);

  const openDetail = (shop: Shop): void => {
    const title = BASE_TITLES[shop.baseCategoryKr ?? ''];
    if (!title) return;
    setDetail(osanShopDetail(shop, lang, 'home', title, osanIconUrl('noimage')));
    controller.navigate('detail', `${title} 상세`);
  };

  return (
    <ShopBoard
      baseCategories={BASE_CATEGORIES}
      lang={lang}
      now={now}
      low={low}
      onOpen={openDetail}
    />
  );
}
