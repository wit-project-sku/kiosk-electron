/**
 * 롯데 뭐먹지 / 뭐사지 / 시설안내 (Figma 목록-W012~W014): the 인사 list — category chips, 초성, scrolling
 * rows. The categories come from this venue's own catalogue, so the chips differ by branch.
 */
import { belowModeBar } from './lowReach';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFitText } from '@layouts/components/fitText';
import type { KioskController } from '@renderer/hooks/useKioskController';
import type { KioskId, KioskScreenId } from '@shared/types/kiosk';
import type { Lang } from '@renderer/lib/i18n';
import { useDetailStore } from '@renderer/store/detailStore';
import { useLanguageStore } from '@renderer/store/languageStore';
import { useShopStore } from '@renderer/store/shopStore';
import { leadingChosung, type Chosung } from '@renderer/lib/chosung';
import { shopName, shopSecondCategory, shopsForBase } from '@renderer/lib/shops';
import { LotteChosungRow } from './LotteChosungRow';
import { LottePageFrame } from './LottePageFrame';
import { LotteShopRow } from './LotteShopRow';
import { useLotteNav } from './lotteNav';
import { shopDetail } from './lotteDetailItem';
import { LOTTE_EAT, LOTTE_FACILITY, LOTTE_SHOP, compareListShops } from './lotteSample';
import c from './lotteContent.module.css';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';

/** Figma's ▲▼ (Group 310 — the red disc with a white chevron), turned ±90°. */
const arrow = lotteIconUrl('scroll-arrow');
import { lt } from './lotteText';
import { tc } from './lotteCopy';
import { useVoiceIntro } from '../jeju/voice/intro';

/**
 * 롯데 시설안내's line. Not a route intro (lotteVoice): only 홍대입구 opens this list today, and its
 * rows are 홍대입구's own (Voice_lotte.help.list@W015) — the other sites have no line for it.
 */
const VOICE_HELP = ['lotte.help.list'] as const;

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

/** The line under a list's title — a site's own row first (`SubHeader_ToHelp@W015`), without its '* '. */
export const listSubtitle = (screen: LotteListScreenId, lang: Lang, kioskId: KioskId): string =>
  lt(SUBHEADER[screen], lang, { ko: '종류를 골라 찾아보세요', en: 'Filter by category.' }, kioskId).replace(
    /^\s*[*•]\s*/,
    '',
  );

export function LotteListScreen({
  screen,
  controller,
}: {
  screen: LotteListScreenId;
  controller: KioskController;
}): JSX.Element {
  const lang = useLanguageStore((s) => s.currentLanguage);
  const setDetail = useDetailStore((s) => s.setItem);
  const shops = useShopStore((s) => s.shops);
  const [category, setCategory] = useState<string | null>(null);
  const [jamo, setJamo] = useState<Chosung | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  /* 시설안내 opened from the home's 화장실 is titled 화장실, and one opened from a 건물 상세 goes back
     to it (lotteNav); otherwise it is 롯데 시설안내 and 뒤로 is home. */
  const listBack = useLotteNav((s) => s.listBack);
  const listTitle = useLotteNav((s) => s.listTitle);
  const title = (screen === 'help' && listTitle) || TITLE[screen];
  const onBack = screen === 'help' && listBack ? () => controller.navigate(listBack, '뒤로') : undefined;
  useVoiceIntro(screen === 'help' ? VOICE_HELP : null);
  const showChosung = lang === 'ko';

  useEffect(() => {
    if (!showChosung && jamo !== null) setJamo(null);
  }, [showChosung, jamo]);
  useEffect(() => {
    void window.api.kiosk.setScreen(category ? `${screen}_category` : screen);
  }, [category, screen]);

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
  /* 뭐먹지 · 뭐사지 open on the whole list with no chip picked, and tapping the picked chip clears it
     again — as 제주's lists do (JejuListScreen; there is no 전체 chip). 시설안내 keeps its first
     category picked, as its frames draw it. */
  const clearable = screen !== 'help';
  const active = category ?? (clearable ? null : (categories[0]?.[0] ?? null));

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
      subtitle={listSubtitle(screen, lang, controller.kioskId)}
      showBanner={false}
      onBack={onBack}
      /* ♿ (제주 목록's shape): header under the bar, list on top, the category chips and
         초성 row pinned at the foot — see .bodyLow in lotteContent.module.css. */
      lowReachModeBar
      lowReachShift={belowModeBar()}
    >
      <div className={`${c.body} ${c.bodyFull} ${lowReach ? c.bodyLow : ''}`}>
        <div className={`${c.catGrid} ${active === null ? c.catsIdle : ''}`} ref={catsRef} lang={lang}>
          {categories.map(([kr, label]) => (
            <button
              key={kr}
              type="button"
              className={`${c.cat} ${active === kr ? c.catOn : ''}`}
              aria-pressed={active === kr}
              onClick={() => setCategory(clearable && active === kr ? null : kr)}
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
                  bareWithoutPhoto={screen === 'help'}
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
