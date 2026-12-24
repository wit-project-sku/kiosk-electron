import { useEffect, type CSSProperties } from 'react';
import { useLang } from '@renderer/lib/i18n';
import {
  padImages,
  shopAddress,
  shopCategoryLabel,
  shopDescription,
  shopImages,
  shopName,
} from '@renderer/lib/shops';
import type { KioskScreenId } from '@shared/types/kiosk';
import type { Shop } from '@shared/types/shop';
import { PlaceList, type PlaceGroup } from './PlaceList';
import { useShopList, type ShopListQuery } from './useShopList';

/** What a site chooses about a list, apart from its rows and what a card opens. */
export interface ShopListOptions extends Pick<
  ShopListQuery,
  'firstTab' | 'openTab' | 'fixedTabs' | 'keepInitial'
> {
  /** Draw the 초성 row (Korean only in any case). */
  initials?: boolean;
  /** 도와줘 and 미술관 draw the 초성 at 60px across the whole row (7567:63286, 7550:5689). */
  largeInitials?: boolean;
  /** Deal the cards in random order, so no shop is always first. Default: yes. */
  shuffle?: boolean;
  /** Up to five tabs share the row's width. Default: yes. */
  stretchTabs?: boolean;
}

interface ShopListProps extends ShopListOptions, Pick<ShopListQuery, 'baseCategory'> {
  /** Names the customer display's clip for an open tab; null leaves the display as it is. */
  screen: KioskScreenId | null;
  /** List only this second category (Korean, without its number), and draw no tabs. */
  category?: string;
  /** Big tabs over the category tabs, one per list the page joins. */
  groups?: readonly PlaceGroup[];
  /** Stands in for a missing photo. */
  noImage: string | undefined;
  onOpen: (shop: Shop) => void;
  /** `--list-*` values for PlaceList.module.css. */
  vars?: CSSProperties;
}

/** Shops with photos first; within each group, the order they came in. */
const photosFirst = (shops: readonly Shop[]): Shop[] =>
  [...shops].sort((a, b) => Number(shopImages(b).length > 0) - Number(shopImages(a).length > 0));

/** {@link photosFirst}, each group dealt at random (Fisher–Yates). */
const shuffledPhotosFirst = (shops: readonly Shop[]): Shop[] => {
  const dealt = [...shops];
  for (let i = dealt.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [dealt[i], dealt[j]] = [dealt[j]!, dealt[i]!];
  }
  return photosFirst(dealt);
};

/**
 * Body of 인사동, 혜화, 오색시장 and 화성's shop lists (뭐먹지, 뭐사지, 숙박, 미술관, 도와줘): a PlaceList
 * of the witteria shops (cached) under one base category.
 */
export function ShopList({
  screen,
  baseCategory,
  category,
  firstTab,
  openTab,
  fixedTabs,
  keepInitial,
  initials = true,
  largeInitials = false,
  shuffle = true,
  stretchTabs,
  groups,
  noImage,
  onOpen,
  vars,
}: ShopListProps): JSX.Element {
  const lang = useLang();
  const { tabs, tab, pickTab, initial, pickInitial, visible } = useShopList({
    baseCategory,
    category,
    firstTab,
    openTab,
    fixedTabs,
    keepInitial,
    order: shuffle ? shuffledPhotosFirst : photosFirst,
  });

  useEffect(() => {
    if (screen && tab) void window.api.kiosk.setScreen(`${screen}_category`);
  }, [tab, screen]);

  return (
    <PlaceList
      groups={groups}
      tabs={category ? undefined : tabs}
      tab={tab}
      onTab={pickTab}
      stretchTabs={stretchTabs}
      initials={
        initials ? { value: initial, onPick: pickInitial, large: largeInitials } : undefined
      }
      rows={visible.map((shop) => ({
        key: shop.id,
        name: shopName(shop, lang),
        category: shopCategoryLabel(shop, lang),
        address: shopAddress(shop, lang),
        line: shopDescription(shop, lang),
        photos: padImages(shopImages(shop), noImage, 2),
        onOpen: () => onOpen(shop),
      }))}
      vars={vars}
    />
  );
}
