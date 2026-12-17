import { useEffect, useMemo, useState } from 'react';
import { leadingChosung, type Chosung } from '@renderer/lib/chosung';
import { useLang, type Lang } from '@renderer/lib/i18n';
import { shopName, shopSecondCategory, shopsForBase, stripPrefix } from '@renderer/lib/shops';
import { useShopStore } from '@renderer/store/shopStore';
import type { Shop } from '@shared/types/shop';

/** A tab drawn whether or not it has rows, matched by how their second category begins. */
export interface FixedTab {
  id: string;
  /** Its name until a row brings the catalogue's own. */
  label: (lang: Lang) => string;
}

export interface ShopTab {
  id: string;
  label: string;
}

export interface ShopListQuery {
  /** witteria `baseCategoryKr` of the rows to list. */
  baseCategory: string;
  /** List only this second category (Korean, without its number). */
  category?: string;
  /** The tab to put first, ahead of the server's order (Korean, without its number). */
  firstTab?: string;
  /** The tab open on entry, in its place (Korean, without its number). Default: the first. */
  openTab?: string;
  /** Tabs drawn in this order even without rows; any other category follows them. Pass a constant. */
  fixedTabs?: readonly FixedTab[];
  /** Open on every row with no tab picked, and tapping the picked tab clears it. */
  clearable?: boolean;
  /** Keep the picked 초성 when another tab is picked. */
  keepInitial?: boolean;
  /** Order of the rows on screen. Returns a new array; pass a constant function. */
  order: (shops: readonly Shop[]) => Shop[];
}

export interface ShopListState {
  /** Every row of the list, before the tab and the 초성. */
  all: Shop[];
  tabs: ShopTab[];
  /** The open tab, '' for none. */
  tab: string;
  /** The tab the visitor picked, '' before that. */
  picked: string;
  pickTab: (id: string) => void;
  /** The picked 초성, '' for none. */
  initial: Chosung | '';
  /** Picking the picked one clears it. */
  pickInitial: (initial: Chosung) => void;
  visible: Shop[];
}

/** The tab a second category belongs to: a fixed one's id, else the category itself. */
const tabOf = (category: string | null | undefined, fixedTabs?: readonly FixedTab[]): string => {
  const name = stripPrefix(category ?? '');
  return fixedTabs?.find((tab) => name.startsWith(tab.id))?.id ?? category ?? '';
};

/**
 * What every site's 뭐먹지 · 뭐사지 does: the rows of one base category, a tab for each second
 * category they carry, and the 초성 filter. Drawing it is the caller's.
 */
export function useShopList({
  baseCategory,
  category,
  firstTab,
  openTab,
  fixedTabs,
  clearable = false,
  keepInitial = false,
  order,
}: ShopListQuery): ShopListState {
  const lang = useLang();
  const shops = useShopStore((s) => s.shops);
  const [picked, setPicked] = useState('');
  const [initial, setInitial] = useState<Chosung | ''>('');

  /* The 초성 index the Korean names, so it is drawn in Korean only. A picked one goes with it:
     otherwise a visitor who switches language is left on a narrowed list with no way to clear it. */
  useEffect(() => {
    if (lang !== 'ko') setInitial('');
  }, [lang]);

  const all = useMemo(
    () =>
      shopsForBase(shops, baseCategory).filter(
        (s) => !category || shopSecondCategory(s, 'ko') === category,
      ),
    [shops, baseCategory, category],
  );

  const tabs = useMemo(() => {
    const labels = new Map<string, string>();
    for (const s of all) {
      const id = tabOf(s.secondCategoryKr, fixedTabs);
      if (id && !labels.has(id)) labels.set(id, shopSecondCategory(s, lang));
    }
    const fixed = (fixedTabs ?? []).map(({ id, label }) => ({
      id,
      label: labels.get(id) || label(lang),
    }));
    const rank = (id: string): number =>
      stripPrefix(id) === firstTab ? 0 : parseInt(id, 10) || 999;
    const others = [...labels.entries()]
      .filter(([id]) => !fixed.some((tab) => tab.id === id))
      .map(([id, label]) => ({ id, label }))
      .sort((a, b) => rank(a.id) - rank(b.id));
    return [...fixed, ...others];
  }, [all, lang, firstTab, fixedTabs]);

  const entryTab = tabs.find(({ id }) => stripPrefix(id) === openTab) ?? tabs[0];
  const tab = picked || (clearable ? '' : (entryTab?.id ?? ''));

  const visible = useMemo(
    () =>
      order(
        all.filter(
          (s) =>
            (!tab || tabOf(s.secondCategoryKr, fixedTabs) === tab) &&
            (!initial || leadingChosung(shopName(s, 'ko')) === initial),
        ),
      ),
    [all, fixedTabs, tab, initial, order],
  );

  return {
    all,
    tabs,
    tab,
    picked,
    pickTab: (id) => {
      setPicked(clearable && id === picked ? '' : id);
      if (!keepInitial) setInitial('');
    },
    initial,
    pickInitial: (next) => setInitial((cur) => (cur === next ? '' : next)),
    visible,
  };
}
