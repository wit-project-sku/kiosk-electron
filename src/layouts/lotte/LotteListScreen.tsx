/**
 * 롯데 뭐먹지 / 뭐사지 / 시설안내 (Figma 목록-W012~W015): the 인사 list — category chips, 초성, scrolling
 * rows. The categories come from this venue's own catalogue, so the chips differ by branch.
 */
import { belowModeBar } from './lowReach';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFitText } from '@layouts/components/fitText';
import type { KioskController } from '@renderer/hooks/useKioskController';
import type { KioskScreenId } from '@shared/types/kiosk';
import { useDetailStore } from '@renderer/store/detailStore';
import { useLanguageStore } from '@renderer/store/languageStore';
import { useShopStore } from '@renderer/store/shopStore';
import { leadingChosung, type Chosung } from '@renderer/lib/chosung';
import { shopName, shopSecondCategory, shopsForBase } from '@renderer/lib/shops';
import { LotteChosungRow } from './LotteChosungRow';
import { LottePageFrame } from './LottePageFrame';
import { isCategory, useLotteNav } from './lotteNav';
import { LotteShopRow } from './LotteShopRow';
import { shopDetail } from './lotteDetailItem';
import { LOTTE_EAT, LOTTE_FACILITY, LOTTE_SHOP, compareListShops } from './lotteSample';
import c from './lotteContent.module.css';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';

/** Figma's ▲▼ (Group 310 — the red disc with a white chevron), turned ±90°. */
const arrow = lotteIconUrl('scroll-arrow');
import { lt } from './lotteText';
import { tc } from './lotteCopy';

export type LotteListScreenId = Extract<KioskScreenId, 'eat' | 'shop' | 'help'>;
const BASE: Record<LotteListScreenId, string> = {
  eat: LOTTE_EAT,
  shop: LOTTE_SHOP,
  help: LOTTE_FACILITY,
};
const TITLE: Record<LotteListScreenId, string> = {
  eat: "'롯데' 뭐먹지?",
  shop: "'롯데' 뭐사지?",
  help: '롯데 시설안내',
};
/** The sheet's line under each list's title (written with a leading '* '). */
const SUBHEADER: Record<LotteListScreenId, string> = {
  eat: 'SubHeader_ToEat',
  shop: 'SubHeader_ToBuy',
  help: 'SubHeader_ToHelp',
};
const SCROLL_STEP = 760;

export function LotteListScreen({
  screen,
  controller,
  initialCategory,
}: {
  screen: LotteListScreenId;
  controller: KioskController;
  /** Category to open on, by name ('화장실'); else the one a home button left in useLotteNav. */
  initialCategory?: string;
}): JSX.Element {
  const lang = useLanguageStore((s) => s.currentLanguage);
  const setDetail = useDetailStore((s) => s.setItem);
  const shops = useShopStore((s) => s.shops);
  /* Asked for by name: resolved to its key ('1-화장실') once this venue's categories are known. */
  const [wanted] = useState(() => initialCategory ?? useLotteNav.getState().listCategory);
  /* Read once — leaving the list (or opening it from anywhere else) starts on the first category. */
  useEffect(() => {
    useLotteNav.getState().setListCategory(null);
  }, []);
  const [category, setCategory] = useState<string | null>(null);
  const [jamo, setJamo] = useState<Chosung | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const title = TITLE[screen];
  const showChosung = lang === 'ko';

  useEffect(() => {
    if (!showChosung && jamo !== null) setJamo(null);
  }, [showChosung, jamo]);

  const base = useMemo(() => shopsForBase(shops, BASE[screen]), [shops, screen]);
  const categories = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of base)
      if (s.secondCategoryKr && !map.has(s.secondCategoryKr))
        map.set(s.secondCategoryKr, shopSecondCategory(s, lang));
    return [...map.entries()].sort(
      (a, b) => (parseInt(a[0], 10) || 999) - (parseInt(b[0], 10) || 999),
    );
  }, [base, lang]);
  /* The asked-for category, else the first, as the frames draw it. */
  const preset = wanted ? (categories.find(([k]) => isCategory(k, wanted))?.[0] ?? null) : null;
  const active = category ?? preset ?? categories[0]?.[0] ?? null;
  useEffect(() => {
    void window.api.kiosk.setScreen(category || preset ? `${screen}_category` : screen);
  }, [category, preset, screen]);

  const visible = useMemo(() => {
    let list = active ? base.filter((s) => s.secondCategoryKr === active) : base;
    if (jamo) list = list.filter((s) => leadingChosung(shopName(s, 'ko')) === jamo);
    return [...list].sort(compareListShops);
  }, [base, active, jamo]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [active, jamo]);

  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const scrollBy = (delta: number): void =>
    scrollRef.current?.scrollBy({ top: delta, behavior: 'smooth' });
  const en = lang !== 'ko';
  /* Category chips: wrap first, then shrink the row as one ("Culture·Convenience" in a 340 chip). */
  const catsRef = useRef<HTMLDivElement>(null);
  useFitText(catsRef, c.cat, en, 0.6, `${lang}|${categories.map(([k]) => k).join(',')}`, 'ink');

  return (
    <LottePageFrame
      controller={controller}
      title={title}
      subtitle={lt(SUBHEADER[screen], lang, { ko: '종류를 골라 찾아보세요', en: 'Filter by category.' }).replace(/^\s*[*•]\s*/, '')}
      showBanner={false}
      /* ♿ (제주 목록's shape): header under the bar, list on top, the category chips and
         초성 row pinned at the foot — see .bodyLow in lotteContent.module.css. */
      lowReachModeBar
      lowReachShift={belowModeBar()}
    >
      <div className={`${c.body} ${c.bodyFull} ${lowReach ? c.bodyLow : ''}`}>
        <div className={c.catGrid} ref={catsRef} lang={lang}>
          {categories.map(([kr, label]) => (
            <button
              key={kr}
              type="button"
              className={`${c.cat} ${active === kr ? c.catOn : ''}`}
              aria-pressed={active === kr}
              onClick={() => setCategory(kr)}
            >
              {label.replace(/^\d+-/, '')}
            </button>
          ))}
        </div>
        {showChosung && <LotteChosungRow value={jamo} onChange={setJamo} />}
        <div className={c.listWrap}>
          {visible.length > 0 ? (
            <div className={c.list1col} ref={scrollRef}>
              {visible.map((shop) => (
                <LotteShopRow
                  key={shop.id}
                  shop={shop}
                  lang={lang}
                  onClick={() => {
                    setDetail(shopDetail(shop, screen, title, lang));
                    controller.navigate('detail', BASE[screen]);
                  }}
                />
              ))}
            </div>
          ) : (
            <div className={c.empty} data-voice-state="empty">
              {tc('List_Empty', lang)}
            </div>
          )}
        </div>
      </div>
      <div className={`${c.scrollBtns} ${lowReach ? c.scrollBtnsLow : ''}`}>
        <button
          type="button"
          className={c.scrollBtn}
          aria-label="위로"
          onClick={() => scrollBy(-SCROLL_STEP)}
        >
          <img src={arrow} alt="" className={`${c.scrollBtnImg} ${c.scrollBtnImgUp}`} draggable={false} />
        </button>
        <button
          type="button"
          className={c.scrollBtn}
          aria-label="아래로"
          onClick={() => scrollBy(SCROLL_STEP)}
        >
          <img src={arrow} alt="" className={`${c.scrollBtnImg} ${c.scrollBtnImgDown}`} draggable={false} />
        </button>
      </div>
    </LottePageFrame>
  );
}
