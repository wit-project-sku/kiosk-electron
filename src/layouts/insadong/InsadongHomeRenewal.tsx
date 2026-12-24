import { useMemo, useRef } from 'react';
import type { SupportedLanguage } from '@shared/types/kiosk';
import { pick } from '@renderer/lib/i18n';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useLanguageStore } from '@renderer/store/languageStore';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useWeatherVideo } from '@renderer/hooks/useWeatherVideo';
import { commonIconUrl } from '@renderer/assets/icons/common';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { jejuIconUrl } from '@renderer/assets/icons/jeju';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { useHasDonationTile } from '@renderer/lib/buttonLayout';
import { DONATION_COMING_SOON, withComingSoon } from '@shared/config/donation';
import { t } from '@renderer/lib/loc';
import { mascotNotice } from '@layouts/components/notice/mascotNotice';
import { NoticePanel } from '@layouts/components/notice/NoticePanel';
import { useFitText } from '@layouts/components/fitText';
import { FloatingKeyboard } from '@layouts/components/keyboard/FloatingKeyboard';
import { useHomeSearch } from '@layouts/components/search/useHomeSearch';
import { formatDateTime } from '@layouts/components/kioskDate';
import { InsadongLeftNav } from './InsadongLeftNav';
import { INSADONG_NOTICE } from './insadongNotice';
import styles from './InsadongHomeRenewal.module.css';
import {
  DONATION_TILE,
  GRID_TILES,
  KDRAMA_COMING_SOON,
  MAP_TILE,
  QUICK_SECOND,
  SLOT_10,
  insadongLabel,
  insadongSub,
  stripParenthetical,
  type HomeTile,
} from './insadongHomeCopy';
import restroomIcon from '@renderer/assets/icons/common/restroom.png';
import { ModeBar } from '@layouts/components/ModeBar';
import { barrierFreeTitle } from '@layouts/components/barrierFree';
import { BannerSlot } from '@layouts/components/BannerSlot';
import { HomeSearchRow } from '@layouts/components/search/HomeSearchRow';
import { useNow } from '@layouts/components/useNow';

/**
 * 인사동 리뉴얼 홈 — Figma page `인사동 리뉴얼`:
 *   · 7516:63421 — the 지도 variant
 *   · 7574:68827 — the 기부 variant
 *
 * The two frames are the SAME screen; they differ in exactly one grid cell, and
 * that cell is the 지도/기부 swap the CMS already decides per kiosk
 * ({@link useHasDonationTile}). So one component draws both frames.
 *
 * W001, W002 and W003 all draw this frame. W003 only swaps the middle quick
 * card label (위드마켓) and, when the CMS says so, grid slot 10 (기부).
 * The three quick-card illustrations are the Jeju home art: card-ai, card-market, card-events.
 *   · AI검색 · 인사랑 · 인사동 이벤트 leave the tile grid for three wide quick cards;
 *   · the grid drops 4×4 → 3×4 and every tile gains a grey sub-caption;
 *   · the tile squircles are repainted in a lighter pastel palette;
 *   · the scalloped bottom bar is gone — K-DRAMA is back in place of 스마트관광;
 *   · the header date carries the clock, and 공지's vertical lettering becomes a rule.
 */

/** Jeju home card art, reused on the three quick cards.
 *  뭐하지 → card-ai, 인사랑 and 위드마켓 → card-market, 이벤트 → card-events. */
const QUICK_ART = {
  ai: jejuIconUrl('card-ai'),
  market: jejuIconUrl('card-market'),
  events: jejuIconUrl('card-events'),
};

type Lang = SupportedLanguage;

/** Search field placeholder per language. */
const SEARCH_PLACEHOLDER: Partial<Record<Lang, string>> = {
  ko: '인사동에 대해 검색해보세요!',
  en: 'Search about Insadong!',
  ja: '仁寺洞について検索してみましょう！',
  zh: '搜索关于仁寺洞的内容！',
  vi: 'Tìm kiếm về Insadong!',
  th: 'ค้นหาเกี่ยวกับอินซาดง!',
  ru: 'Поиск об Инсадоне!',
  id: 'Cari tentang Insadong!',
};

/** A grid tile: exported Figma squircle + label + the renewal's sub-caption. */
function Tile({
  tile,
  label,
  sub,
  onClick,
  disabled,
  longLang,
}: {
  tile: HomeTile;
  label: string;
  sub: string;
  onClick: () => void;
  disabled?: boolean;
  /** lang !== 'ko' — the caption band grows and joins the shared shrink. */
  longLang: boolean;
}): JSX.Element {
  const url = commonIconUrl(tile.icon) ?? iconUrl(tile.icon);
  return (
    <button
      type="button"
      className={styles.tile}
      aria-disabled={disabled || undefined}
      onClick={disabled ? (e) => e.preventDefault() : onClick}
    >
      <span className={styles.tileArt}>
        {url ? <img src={url} alt="" draggable={false} /> : <span className={styles.tileFallback}>{label}</span>}
      </span>
      <span className={`${styles.tileCaption} ${longLang ? styles.tileCaptionLong : ''}`}>
        <span className={styles.tileLabel}>{label}</span>
        <span className={styles.tileSub}>{sub}</span>
      </span>
    </button>
  );
}

interface InsadongHomeRenewalProps {
  controller: KioskController;
  debug?: boolean;
}

/** 검색장 — `.searchRow` in the CSS; the keyboard tray opens flush under it. */
const SEARCH_ROW_TOP = 778;
const SEARCH_ROW_HEIGHT = 182;
/** What ♿ adds to the upper block (the mode bar + the promo) — see `.homeLow`. */
const LOW_REACH_SHIFT = 708;

export function InsadongHomeRenewal({ controller }: InsadongHomeRenewalProps): JSX.Element {
  const { navigate, startPhoto, kioskId } = controller;
  const playWeatherVideo = useWeatherVideo();
  const lang = useLanguageStore((s) => s.currentLanguage);
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  /* Korean is what every band in the stylesheet was drawn around; every other
     language runs longer. See "Other languages" at the foot of the CSS. */
  const longLang = lang !== 'ko';
  /* The bottom-left caption is the sheet's MainButton_Promotion ("PROMOTION(준비중)").
     The tab lists that key twice — the home-button row, and again beside the
     promotion page's rows — and the FIRST row wins (LocalizationSyncParser /
     sync-sheet). `t` returns the key itself when no table has the row, so that
     case keeps the Figma "K-DRAMA". */
  const promoLabel = t('MainButton_Promotion', lang);
  const kdramaLabel = promoLabel === 'MainButton_Promotion' ? 'K-DRAMA' : promoLabel;
  const gridRef = useRef<HTMLDivElement>(null);
  const quickRef = useRef<HTMLDivElement>(null);
  const kdramaRef = useRef<HTMLDivElement>(null);
  const restroomRef = useRef<HTMLDivElement>(null);

  /* 지도 ⇄ 기부 — restored as alternatives by the renewal (the pre-renewal 4×4
     carried both). The CMS is the authority; the authored `hasDonation` flag
     covers a cold start with no cached buttons. */
  const hasDonation = useHasDonationTile(kioskId);
  /* Optional in the type because KADA has no home grid; every INSADONG-family
     location defines it, so the 인사랑 default never actually fires here. */
  /* 인사랑(준비중) on EVERY kiosk, per the sheet: full colour, not tappable. W003 used to
     swap this card for a live 위드마켓 shop screen; the sheet no longer carries that row
     and calls the card 인사랑(준비중), so it is inert there too. */
  const second = QUICK_SECOND.insarang!;
  const tiles: HomeTile[] = useMemo(() => {
    const out = [...GRID_TILES];
    out.splice(SLOT_10, 0, hasDonation ? DONATION_TILE : MAP_TILE);
    return out;
  }, [hasDonation]);

  const now = useNow();
  // Bottom promo banner rotates every 30 minutes, synced across all screens.
  const banner = useRotatingBanner();

  const search = useHomeSearch(controller);


  /** Label/sub for a tile — insadongHomeCopy.ts, shared with the menu. */
  const labelOf = (screen: string, fallback: string): string => insadongLabel(screen, fallback, lang);
  const subOf = (screen: string, fallback: string): string => insadongSub(screen, fallback, lang);

  /* One shrink factor per group, never per box — see fitText's "One factor per
     group". The grid's twelve captions are one group; the three quick cards are
     another; each bottom caption is fitted alone because they sit on separate
     buttons with the camera between them. */
  useFitText(gridRef, styles.tileCaptionLong, longLang, 0.62,
    `${lang}|${tiles.map((x) => `${labelOf(x.screen, x.label)}/${subOf(x.screen, x.sub)}`).join('|')}`);
  useFitText(quickRef, styles.quickCopyLong, longLang, 0.6,
    `${lang}|${labelOf('ai_search', "'인사' 뭐하지")}|${labelOf('insarang', second.label)}|${labelOf('events', '인사동 이벤트')}`);
  useFitText(kdramaRef, styles.navLabelLong, longLang, 0.55, `${lang}|${kdramaLabel}`);
  useFitText(restroomRef, styles.navLabelLong, longLang, 0.55, `${lang}|${t('MainButton_WC', lang)}`);

  return (
    <>
      {/* No plate here: 인사>홈 is a flat #FBF8F3 frame. The blossom background
          belongs to the sub-pages (언어선택 / 검색 / 검색상세), which load bg.png. */}
      <div className={lowReach ? `${styles.home} ${styles.homeLow}` : styles.home}>
        {lowReach && <ModeBar title={barrierFreeTitle(lang)} />}
        {/* ── 상단 위치/날짜 ── */}
        <header className={styles.header}>
          <div className={styles.brand}>
            {iconUrl('location-pin') && (
              <img className={styles.pin} src={iconUrl('location-pin')} alt="" draggable={false} />
            )}
            <span>INSADONG</span>
          </div>
          <span className={styles.date}>{formatDateTime(now)}</span>
        </header>

        {/* ── 공지 / 날씨 ── */}
        <NoticePanel
          {...mascotNotice(INSADONG_NOTICE, lang)}
          wide={longLang}
          className={`${styles.noticeVars} ${lowReach ? styles.noticeVarsLow : ''}`}
          weather={{ label: '오늘 날씨 영상', onClick: playWeatherVideo }}
        />

        {/* ── 검색장 ── */}
        <HomeSearchRow
          search={search}
          placeholder={pick(SEARCH_PLACEHOLDER, lang)}
          homeIcon={iconUrl('home-btn')}
          onLanguage={() => navigate('language', '언어선택')}
        />

        {/* ── 퀵 카드 3종 ── */}
        <div ref={quickRef} className={styles.quickRow}>
          <button
            type="button"
            className={`${styles.quickCard} ${styles.quickAi}`}
            onClick={() => navigate('ai_search', "'인사' 뭐하지")}
          >
            {QUICK_ART.ai && (
              <img className={styles.quickArt} src={QUICK_ART.ai} alt="" draggable={false} />
            )}
            <span className={`${styles.quickCopy} ${longLang ? styles.quickCopyLong : ''}`}>
              <span className={`${styles.quickTitle} ${longLang ? styles.quickTitleLong : ''}`}>
                {stripParenthetical(labelOf('ai_search', "'인사' 뭐하지"))}
              </span>
              <span className={`${styles.quickSub} ${longLang ? styles.quickSubLong : ''}`}>
                {subOf('ai_search', 'AI 검색하기')}
              </span>
            </span>
          </button>

          {/* 인사랑(준비중) — full colour, simply not tappable. */}
          <div className={`${styles.quickCard} ${styles.quickInsarang} ${styles.soon}`} aria-disabled="true">
            {QUICK_ART.market && (
              <img className={styles.quickArt} src={QUICK_ART.market} alt="" draggable={false} />
            )}
            <span className={`${styles.quickCopy} ${longLang ? styles.quickCopyLong : ''}`}>
              <span className={`${styles.quickTitle} ${longLang ? styles.quickTitleLong : ''}`}>
                {/* Read from the sheet's 인사랑 rows (MainButton_Insarang); the old 위드마켓 row
                    MainButton_Goods is gone from Localization_Insa. */}
                {labelOf('insarang', second.label)}
              </span>
              <span className={`${styles.quickSub} ${longLang ? styles.quickSubLong : ''}`}>
                {subOf('insarang', second.sub)}
              </span>
            </span>
          </div>

          <button
            type="button"
            className={`${styles.quickCard} ${styles.quickEvents}`}
            onClick={() => navigate('events', '인사동 이벤트')}
          >
            {QUICK_ART.events && (
              <img className={styles.quickArt} src={QUICK_ART.events} alt="" draggable={false} />
            )}
            <span className={`${styles.quickCopy} ${longLang ? styles.quickCopyLong : ''}`}>
              <span className={`${styles.quickTitle} ${longLang ? styles.quickTitleLong : ''}`}>
                {stripParenthetical(labelOf('events', '인사동 이벤트'))}
              </span>
              <span className={`${styles.quickSub} ${longLang ? styles.quickSubLong : ''}`}>
                {subOf('events', '인사동 행사')}
              </span>
            </span>
          </button>
        </div>

        {/* ── 메인 그리드 ── */}
        <div className={styles.gridCard}>
          <div ref={gridRef} className={styles.grid}>
            {tiles.map((tile) => {
              // 기부 is soft-launching: normal slot + colour, but inert.
              const disabled = tile.screen === 'donation' && DONATION_COMING_SOON;
              const base = labelOf(tile.screen, tile.label);
              return (
                <Tile
                  key={tile.screen}
                  tile={tile}
                  label={disabled ? withComingSoon(base, lang) : base}
                  sub={subOf(tile.screen, tile.sub)}
                  disabled={disabled}
                  longLang={longLang}
                  onClick={() => navigate(tile.screen, tile.label)}
                />
              );
            })}
          </div>
        </div>

        {/* ── 하단 버튼 3종 (no scalloped bar in the renewal) ── */}
        <div className={styles.bottomRow}>
          <button
            type="button"
            className={`${styles.navItem} ${styles.navKdrama}`}
            /* K-DRAMA is not ready — see KDRAMA_COMING_SOON. Deliberately
               `aria-disabled` + a swallowed click, NOT the `disabled`
               attribute and NOT the `.soon` class: the button must look
               EXACTLY as it does today (same art, same colour, no 준비중
               marker) and simply not go anywhere. Same treatment the grid
               tiles use for 기부 / 인사랑. */
            aria-disabled={KDRAMA_COMING_SOON || undefined}
            onClick={
              KDRAMA_COMING_SOON ? (e) => e.preventDefault() : () => navigate('kdrama', 'K-DRAMA')
            }
            aria-label={kdramaLabel}
          >
            {iconUrl('nav-kdrama') && <img src={iconUrl('nav-kdrama')} alt="" draggable={false} />}
          </button>
          <button
            type="button"
            className={`${styles.navItem} ${styles.navCamera}`}
            onClick={startPhoto}
            aria-label="AI 한복 촬영"
          >
            {iconUrl('nav-camera') && <img src={iconUrl('nav-camera')} alt="" draggable={false} />}
          </button>
          <button
            type="button"
            className={`${styles.navItem} ${styles.navRestroom}`}
            onClick={() => navigate('restroom', '화장실')}
            aria-label="화장실"
          >
            <img src={restroomIcon} alt="" draggable={false} />
          </button>
          <div
            ref={kdramaRef}
            className={`${styles.navLabel} ${styles.navLabelKdrama} ${longLang ? styles.navLabelLong : ''}`}
          >
            {/* The promoted drama's title (Localization_Insa MainButton_Promotion —
                "취사병 전설이 되다"), so the operators retitle it with the show. */}
            {kdramaLabel}
          </div>
          <div
            ref={restroomRef}
            className={`${styles.navLabel} ${styles.navLabelRestroom} ${longLang ? styles.navLabelLong : ''}`}
          >
            {t('MainButton_WC', lang)}
          </div>
        </div>

        <BannerSlot src={banner} onClick={startPhoto} label="가상 한복 체험" />
      </div>

      <InsadongLeftNav
        onHome={() => navigate('home', 'Home')}
        onBack={() => navigate('home', 'Back')}
      />

      {/* `top` must track the search bar or the tray opens ON it: the shared
          default is 900, which is where the OLD home's bar ended, but the
          renewal's runs 778..960 — so the keyboard covered its bottom 59px.
          ♿ carries the bar down with the rest of the upper block. */}
      <FloatingKeyboard
        open={search.typing}
        onKey={search.applyKey}
        onClose={search.closeKeyboard}
        lang={lang}
        top={SEARCH_ROW_TOP + SEARCH_ROW_HEIGHT + (lowReach ? LOW_REACH_SHIFT : 0)}
      />
    </>
  );
}
