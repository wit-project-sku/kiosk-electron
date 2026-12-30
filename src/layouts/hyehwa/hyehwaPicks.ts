import { useEffect, useMemo } from 'react';
import { create } from 'zustand';
import { shopImages } from '@renderer/lib/shops';
import { shuffled } from '@renderer/lib/shuffled';
import { useShopStore } from '@renderer/store/shopStore';
import type { Shop } from '@shared/types/shop';
import { HYEHWA_PICK, isIn } from './hyehwaShops';

const PICK_COUNT = 10;
/** A place needs its whole set of photos to be picked. */
const PHOTO_COUNT = 4;

interface PickState {
  ids: readonly number[];
  /** How far the page was scrolled when a place was opened. */
  scrollTop: number;
  deal: (ids: readonly number[]) => void;
  leaveAt: (scrollTop: number) => void;
  forget: () => void;
}

/** 추천 10 Pick as dealt, so that 뒤로 from a 상세 finds the same ten in the same place. */
export const usePickStore = create<PickState>((set) => ({
  ids: [],
  scrollTop: 0,
  deal: (ids) => set({ ids, scrollTop: 0 }),
  leaveAt: (scrollTop) => set({ scrollTop }),
  forget: () => set({ ids: [], scrollTop: 0 }),
}));

/** Whether 추천 10 Pick may show a place: a restaurant or a shop with all its photos. */
export const isPickable = (shop: Shop): boolean =>
  (isIn(shop, HYEHWA_PICK.eat) || isIn(shop, HYEHWA_PICK.shop)) &&
  shopImages(shop).length >= PHOTO_COUNT;

/** Ten places at random, the same ones until the kiosk is back at the home. */
export function useHyehwaPicks(): Shop[] {
  const shops = useShopStore((s) => s.shops);
  const ids = usePickStore((s) => s.ids);
  const deal = usePickStore((s) => s.deal);
  const pickable = useMemo(() => shops.filter(isPickable), [shops]);
  const picks = useMemo(
    () => ids.flatMap((id) => pickable.find((shop) => shop.id === id) ?? []),
    [ids, pickable],
  );

  useEffect(() => {
    if (picks.length > 0 || pickable.length === 0) return;
    deal(
      shuffled(pickable)
        .slice(0, PICK_COUNT)
        .map((shop) => shop.id),
    );
  }, [picks, pickable, deal]);

  return picks;
}
