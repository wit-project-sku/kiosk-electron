/**
 * 오산시 오색시장 (W004) home — Figma node 7812:106458 (WIT-WITH>디자인, 오산>홈),
 * the 2026-10 redesign.
 *
 * Built from the node via get_design_context; every position/size in
 * OsanHome.module.css is the exact Figma value (1 CSS px = 1 Figma px inside
 * KioskArtboard). All artwork is exported from its OWN Figma node into
 * assets/icons/osan as `home-*` — the older files there still serve the
 * sub-pages, so nothing is matched by filename.
 *
 * Layout, top to bottom: location + clock · 공지 card with live weather ·
 * 오늘의 상점 board · search row · 3 feature cards · 12-tile grid on a white
 * panel · 프로모션 / 사진촬영 / 화장실. The frame is the 제주 home's structure
 * re-skinned in 오색시장 navy, and like that one it draws nothing under the
 * bottom row — the rotating banner (y3267–3840) is no longer part of this screen.
 *
 * Copy: Korean is the frame's own text. Other languages read Localization_Osaek
 * (MainButton_*), with the second lines and the cards' subtitles authored in
 * osanHomeCopy.ts (shared with the 네비게이션 메뉴) where the sheet has no rows yet.
 */
import { useMemo, useRef } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useLanguageStore } from '@renderer/store/languageStore';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useWeatherVideo } from '@renderer/hooks/useWeatherVideo';
import { commonIconUrl } from '@renderer/assets/icons/common';
import { jejuIconUrl } from '@renderer/assets/icons/jeju';
import { osanIconUrl } from '@renderer/assets/icons/osan';
import { useHasDonationTile, useOrderedTiles, type TileKey } from '@renderer/lib/buttonLayout';
import { pick } from '@renderer/lib/i18n';
import { t } from '@renderer/lib/loc';
import { DONATION_COMING_SOON, withComingSoon } from '@shared/config/donation';
import { mascotNotice } from '@layouts/components/notice/mascotNotice';
import { NoticePanel } from '@layouts/components/notice/NoticePanel';
import { useFitText } from '@layouts/components/fitText';
import { FloatingKeyboard } from '@layouts/components/keyboard/FloatingKeyboard';
import { useHomeSearch } from '@layouts/components/search/useHomeSearch';
import { formatDateTime } from '@layouts/components/kioskDate';
import { OsanLeftNav } from './OsanLeftNav';
import { OsanBanner } from './OsanBanner';
import { OsanShopBoard } from './OsanShopBoard';
import { OSAN_NOTICE } from './osanNotice';
import styles from './OsanHome.module.css';
import restroomIcon from '@renderer/assets/icons/common/restroom.png';
import { HomeCard } from '@layouts/components/HomeCard';
import { HomeSearchRow } from '@layouts/components/search/HomeSearchRow';
import { useNow } from '@layouts/components/useNow';
import {
  CARDS,
  PROMO_LABEL,
  TILES,
  osanSub,
  osanTitle,
  type Card,
  type Text,
  type Tile,
} from './osanHomeCopy';

interface OsanHomeProps {
  controller: KioskController;
}

/** Join a home tile to its CMS button row by screen key (see useOrderedTiles). */
const osanTileKey = (tile: Tile): TileKey => ({ screen: tile.screen });

/** 300-wide tile + 180 gap across, 412-tall tile + 80 gap down. */
const COL_STEP = 480;
const ROW_STEP = 492;
const COLS = 4;
/* ♿ low-reach grid (Figma 7894:57306): 6 × 2 tiles, 230 wide, justified across
   1792.059 → 312.41 apart; rows 374.27 apart. */
const LOW_COLS = 6;
const LOW_COL_STEP = (1792.059 - 230) / 5;
const LOW_ROW_STEP = 374.27;

const SEARCH_PLACEHOLDER: Text = {
  ko: '오색시장에 대해 검색해보세요!',
  en: 'Search about Osaek Market!',
  ja: 'オセク市場について検索しましょう！',
  zh: '搜索关于五色市场的内容！',
  vi: 'Tìm kiếm về chợ Osaek!',
  th: 'ค้นหาเกี่ยวกับตลาดโอแซก!',
  ru: 'Поиск о рынке Осэк!',
  id: 'Cari tentang Pasar Osaek!',
};

// ── Date / time ────────────────────────────────────────────────────────

/** Search row geometry (mirrors .searchRow) — the keyboard tray opens flush under it. */
const SEARCH_ROW_TOP = 1136;
const SEARCH_ROW_HEIGHT = 182;

export function OsanHome({ controller }: OsanHomeProps): JSX.Element {
  const { navigate, startPhoto, kioskId } = controller;
  const playWeatherVideo = useWeatherVideo();
  const lang = useLanguageStore((s) => s.currentLanguage);
  const low = useAccessibilityStore((s) => s.lowReach);

  const now = useNow();
  const clock = useMemo(() => formatDateTime(now), [now]);

  // Inline search keyboard — the field never navigates on tap, only on Enter.

  const search = useHomeSearch(controller);

  /**
   * 기부 is in the frame on every 오산 kiosk, but the flow only exists where the
   * donation app runs (a card terminal + a 기부 CMS row — useHasDonationTile) and
   * is live (DONATION_COMING_SOON). Anywhere else the tile stays drawn, coloured
   * and labelled 준비중, but does nothing: OsanKiosk mounts no donation layer to
   * navigate to.
   */
  const hasDonation = useHasDonationTile(kioskId);
  const donationPending = DONATION_COMING_SOON || !hasDonation;

  /*
   * Grid order from the buttons CMS, falling back to the frame's order. The CMS
   * still carries the old grid (시장화폐 / 전국 시장, no 지도 row), so today the
   * join misses and the authored order — the frame's — is what renders.
   */
  const orderedTiles = useOrderedTiles(kioskId, TILES, osanTileKey);

  // Every language follows the sheet's own cell first (Korean included); the
  // frame's title / authored copy covers a cell that is empty (osanHomeCopy.ts).
  const titleOf = (item: Tile | Card): string => osanTitle(item, lang);
  const subOf = (item: Tile | Card): string => osanSub(item, lang);
  const tileTitle = (tile: Tile): string => {
    const base = titleOf(tile);
    return tile.screen === 'donation' && donationPending ? withComingSoon(base, lang) : base;
  };

  /**
   * ── Other languages ─────────────────────────────────────────────────────
   * Korean is laid out exactly as the frame draws it. Every other language runs
   * longer, and three blocks have nowhere to grow — the notice band above the
   * board, the 310-tall cards, and a tile's text under its plate. In `wide` mode
   * each block's text wraps through the whole band it has (see "Other languages"
   * at the foot of the CSS) and only copy that still outgrows it scales down, by
   * one factor per block. Nothing is clamped. See fitText.ts.
   */
  const wide = lang !== 'ko';
  const cardsRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const fitKey = [
    lang,
    CARDS.map((c) => titleOf(c) + subOf(c)).join('|'),
    orderedTiles.map((tile) => tileTitle(tile) + subOf(tile)).join('|'),
  ].join('§');
  useFitText(cardsRef, styles.cardText, wide, 0.75, fitKey);
  useFitText(gridRef, styles.tileText, wide, 0.7, fitKey);

  const icon = osanIconUrl;

  return (
    <div className={low ? `${styles.root} ${styles.homeLow}` : styles.root}>
      {/* ── Top bar: location + date/time ── */}
      <div className={styles.topBar}>
        <div className={styles.topLeft}>
          <span className={styles.locationIcon}>
            {icon('home-location') && (
              <img
                src={icon('home-location')}
                alt=""
                className={styles.locationIconImg}
                draggable={false}
              />
            )}
          </span>
          <span className={styles.siteName}>OSAEK MARKET</span>
        </div>
        <span className={styles.dateTime}>{clock}</span>
      </div>

      {/* ── 공지 + weather. Tapping the weather plays today's clip on the customer display. ── */}
      <NoticePanel
        {...mascotNotice(OSAN_NOTICE, lang)}
        wide={wide}
        low={low}
        weather={{ label: '오늘 날씨 영상', onClick: playWeatherVideo }}
      />

      {/* ── 오늘의 상점 board + 상점 정보 더보기 ── */}
      <OsanShopBoard controller={controller} lang={lang} now={now} low={low} />

      {/* ── Search row ── */}
      <HomeSearchRow
        search={search}
        placeholder={pick(SEARCH_PLACEHOLDER, lang)}
        homeIcon={icon('home-search-home')}
        onHome={() => navigate('home', '홈')}
        onLanguage={() => navigate('language', '언어선택')}
        low={low}
      />

      {/* ── Three feature cards ── */}
      <div className={styles.cards} ref={cardsRef}>
        {CARDS.map((card) => (
          <HomeCard
            key={card.screen}
            styles={styles}
            variant={card.variant}
            title={titleOf(card)}
            sub={subOf(card)}
            wide={wide}
            onClick={() => navigate(card.screen, card.label)}
            art={
              <img
                src={osanIconUrl(card.icon) ?? jejuIconUrl(card.icon)}
                alt=""
                className={styles.cardArt}
                draggable={false}
              />
            }
          />
        ))}
      </div>

      {/* ── Menu grid on its white panel ── */}
      <div className={styles.panel} />
      <div className={styles.grid} ref={gridRef}>
        {orderedTiles.map((tile, i) => {
          const art = commonIconUrl(tile.icon) ?? icon(tile.icon);
          const inert = tile.screen === 'donation' && donationPending;
          return (
            <button
              key={tile.screen}
              type="button"
              className={inert ? `${styles.tile} ${styles.tileInert}` : styles.tile}
              style={
                low
                  ? {
                      left: (i % LOW_COLS) * LOW_COL_STEP,
                      top: Math.floor(i / LOW_COLS) * LOW_ROW_STEP,
                    }
                  : { left: (i % COLS) * COL_STEP, top: Math.floor(i / COLS) * ROW_STEP }
              }
              onClick={inert ? undefined : () => navigate(tile.screen, tile.label)}
              aria-disabled={inert || undefined}
            >
              {art ? (
                <img src={art} alt="" className={styles.tileArt} draggable={false} />
              ) : (
                <span className={styles.tileArtMissing}>{tile.title[0]}</span>
              )}
              <span className={`${styles.tileText} ${wide ? styles.tileTextFit : ''}`}>
                <span
                  className={styles.tileTitle}
                  style={!wide && tile.tracking ? { letterSpacing: tile.tracking } : undefined}
                >
                  {tileTitle(tile)}
                </span>
                <span className={styles.tileSub}>{subOf(tile)}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* ── Left nav: home · back · ♿ (shared with every content screen) ── */}
      <OsanLeftNav onHome={() => navigate('home', '홈')} onBack={() => navigate('home', '뒤로')} />

      {/* ── Bottom actions: 프로모션 · 사진촬영 · 화장실 ── */}
      {/* 프로모션 (K-DRAMA slot) is gated 준비중: full colour, not tappable. */}
      <div className={styles.promo} aria-disabled="true">
        {icon('home-kdrama') && (
          <img src={icon('home-kdrama')} alt="" className={styles.promoLogo} draggable={false} />
        )}
      </div>
      <span className={`${styles.actionLabel} ${styles.labelPromo}`}>
        {withComingSoon(pick(PROMO_LABEL, lang), lang)}
      </span>

      <button type="button" className={styles.camera} onClick={startPhoto} aria-label="사진 촬영">
        {icon('home-camera') && (
          <img src={icon('home-camera')} alt="" className={styles.actionImg} draggable={false} />
        )}
      </button>

      <button
        type="button"
        className={styles.restroom}
        onClick={() => navigate('restroom', '화장실')}
        aria-label="화장실"
      >
        <img src={restroomIcon} alt="" className={styles.actionImg} draggable={false} />
      </button>
      <span className={`${styles.actionLabel} ${styles.labelRestroom}`}>
        {t('MainButton_WC', lang)}
      </span>

      <FloatingKeyboard
        open={search.typing}
        onKey={search.applyKey}
        onClose={search.closeKeyboard}
        lang={lang}
        /* ♿ 오산>검색-01 7894:58134 draws the keyboard at 2133, 1 over the row. */
        top={low ? 2117 : SEARCH_ROW_TOP + SEARCH_ROW_HEIGHT}
      />

      {/* ♿ the promo moves up under the mode bar (Figma 7894:57182). */}
      {low && <OsanBanner onClick={startPhoto} />}
    </div>
  );
}
