/**
 * 화성휴게소 (W005) home — Figma node 7904:104580 (WIT-WITH>디자인), the
 * 2026-10 redesign.
 *
 * Built from the node via get_design_context; every position/size in
 * HwaseongHome.module.css is the exact Figma value (1 CSS px = 1 Figma px inside
 * KioskArtboard). Artwork is each layer's own export in assets/icons/hwaseong as
 * `home-*`; the plates' colours are CSS, as in the frame.
 *
 * Layout, top to bottom: location + clock · 공지 card with live weather ·
 * 도로교통상황 board · search row · 3 feature cards · 12-tile grid on a white
 * panel · 스마트관광 / 사진촬영 / 화장실. The frame is the 오산 home's structure
 * in [화성휴게소] main 1 #005AB4, and like it draws no rotating banner.
 *
 * Copy: Korean is the frame's own text, except where the frame still carries
 * 제주 / 오산 leftovers (the notice, the board, four second lines and the
 * cards' subtitles) — those are authored for 화성휴게소 here. Other languages
 * read Localization_Hwaseong (MainButton_*).
 */
import { useMemo, useRef, type CSSProperties } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useLanguageStore } from '@renderer/store/languageStore';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useWeatherVideo } from '@renderer/hooks/useWeatherVideo';
import { commonIconUrl } from '@renderer/assets/icons/common';
import { hwaseongIconUrl } from '@renderer/assets/icons/hwaseong';
import { useHasDonationTile } from '@renderer/lib/buttonLayout';
import { pick } from '@renderer/lib/i18n';
import { t } from '@renderer/lib/loc';
import { DONATION_COMING_SOON } from '@shared/config/donation';
import { mascotNotice } from '@layouts/components/notice/mascotNotice';
import { NoticePanel } from '@layouts/components/notice/NoticePanel';
import { useFitText } from '@layouts/components/fitText';
import { FloatingKeyboard } from '@layouts/components/keyboard/FloatingKeyboard';
import { useHomeSearch } from '@layouts/components/search/useHomeSearch';
import { formatDateTime } from '@layouts/components/kioskDate';
import { HwaseongBanner } from './HwaseongBanner';
import { HwaseongLeftNav } from './HwaseongLeftNav';
import { HwaseongTrafficBoard } from './HwaseongTrafficBoard';
import { HWASEONG_NOTICE } from './hwaseongNotice';
import styles from './HwaseongHome.module.css';
import restroomIcon from '@renderer/assets/icons/common/restroom.png';
import { HomeCard } from '@layouts/components/HomeCard';
import { HomeSearchRow } from '@layouts/components/search/HomeSearchRow';
import { useNow } from '@layouts/components/useNow';
import {
  CARDS,
  TILES,
  hwaseongSub,
  hwaseongTileTitle,
  hwaseongTitle,
  isTileInert,
  smartTourLabel,
  type Card,
  type Text,
  type Tile,
} from './hwaseongHomeCopy';

interface Props {
  controller: KioskController;
}

/** 300-wide tile + 180 gap across, 412-tall tile + 80 gap down. */
const COL_STEP = 480;
const ROW_STEP = 492;
const COLS = 4;
/* ♿ low-reach grid (Figma 7904:105099): 6 × 2 tiles, 230 wide, justified
   across 1792.059 → 312.41 apart; rows 374.27 apart. */
const LOW_COLS = 6;
const LOW_COL_STEP = (1792.059 - 230) / 5;
const LOW_ROW_STEP = 374.27;
/* ♿ the keyboard opens flush under the low search row (1952 + 182 − 1). */
const LOW_KEYBOARD_TOP = 2117;

/**
 * '휴' 뭐사지 plate art — the frame's '인사' 뭐사지 icon group (7904:104783), a
 * stack of layers rather than one export: bag, four leaves, the knot, the band
 * and a 30% photo. Offsets are the group's own (177.62 × 182.7, centred).
 */
function GoodsArt(): JSX.Element {
  const i = hwaseongIconUrl;
  const leaf = (icon: string, box: CSSProperties, inner: string): JSX.Element => (
    <span className={styles.goodsLeafBox} style={box}>
      <img
        src={i(icon)}
        alt=""
        className={styles.goodsLeaf}
        style={{ transform: inner }}
        draggable={false}
      />
    </span>
  );
  return (
    <span className={styles.goods}>
      <img src={i('home-tile-goods-bag')} alt="" className={styles.goodsBag} draggable={false} />
      {leaf(
        'home-tile-goods-leaf1',
        { left: 89.94, top: 1.6, width: 87.682, height: 80.498 },
        'rotate(-29.94deg)',
      )}
      {leaf(
        'home-tile-goods-leaf2',
        { left: 0, top: 5.75, width: 87.682, height: 80.498 },
        'scaleY(-1) rotate(-150.06deg)',
      )}
      {leaf(
        'home-tile-goods-leaf3',
        { left: 89.36, top: 0, width: 85.551, height: 74.734 },
        'rotate(-21.97deg)',
      )}
      {leaf(
        'home-tile-goods-leaf4',
        { left: 2.72, top: 4.15, width: 85.551, height: 74.734 },
        'scaleY(-1) rotate(-158.03deg)',
      )}
      <img src={i('home-tile-goods-knot')} alt="" className={styles.goodsKnot} draggable={false} />
      <span className={styles.goodsBand} />
      <span className={styles.goodsBandLight} />
      <span className={styles.goodsClasp} />
      <img
        src={i('home-tile-goods-photo')}
        alt=""
        className={styles.goodsPhoto}
        draggable={false}
      />
    </span>
  );
}

// ── Feature cards ──────────────────────────────────────────────────────
/** 화성시 이벤트 card art (Layer_4, 7904:104639) — ten layers, two of them masked. */
function EventsArt(): JSX.Element {
  const i = hwaseongIconUrl;
  const mask = `url("${i('home-card-events-mask') ?? ''}")`;
  return (
    <span className={styles.eventsArt}>
      <img src={i('home-card-events-a')} alt="" className={styles.evA} draggable={false} />
      <img src={i('home-card-events-b')} alt="" className={styles.evB} draggable={false} />
      <img src={i('home-card-events-c')} alt="" className={styles.evC} draggable={false} />
      <span className={styles.evD} style={{ maskImage: mask, WebkitMaskImage: mask }}>
        <img src={i('home-card-events-d')} alt="" draggable={false} />
      </span>
      <span className={styles.evE} style={{ maskImage: mask, WebkitMaskImage: mask }}>
        <img src={i('home-card-events-e')} alt="" draggable={false} />
      </span>
      <img src={i('home-card-events-f')} alt="" className={styles.evF} draggable={false} />
      <img src={i('home-card-events-g')} alt="" className={styles.evG} draggable={false} />
      <img src={i('home-card-events-h')} alt="" className={styles.evH} draggable={false} />
      <img src={i('home-card-events-i')} alt="" className={styles.evI} draggable={false} />
    </span>
  );
}

const CARD_ICONS: Partial<Record<Card['variant'], string>> = {
  cardTraffic: 'home-card-traffic',
  cardRest: 'home-card-reststop',
};

function CardArt({ variant }: { variant: Card['variant'] }): JSX.Element | null {
  if (variant === 'cardEvents') return <EventsArt />;
  const src = hwaseongIconUrl(CARD_ICONS[variant] ?? '');
  return src ? <img src={src} alt="" className={styles.cardArt} draggable={false} /> : null;
}

// ── Copy ───────────────────────────────────────────────────────────────
const SEARCH_PLACEHOLDER: Text = {
  ko: '화성휴게소에 대해 검색해보세요!',
  en: 'Search about Hwaseong Service Area!',
  ja: '華城SAについて検索してみてください！',
  zh: '搜索关于华城休息站的信息！',
  vi: 'Tìm kiếm về trạm dừng Hwaseong!',
  th: 'ค้นหาเกี่ยวกับจุดพักรถฮวาซอง!',
  ru: 'Поиск о зоне отдыха Хвасон!',
  id: 'Cari tentang Rest Area Hwaseong!',
};

// ── Date / time ────────────────────────────────────────────────────────

/** 키보드 tray top — Figma 7956:82920 draws it at 1315, 3 over the search row
 *  (1136 + 182). */
const KEYBOARD_TOP = 1315;

export function HwaseongHome({ controller }: Props): JSX.Element {
  const { navigate, startPhoto, kioskId } = controller;
  const playWeatherVideo = useWeatherVideo();
  const lang = useLanguageStore((s) => s.currentLanguage);
  const low = useAccessibilityStore((s) => s.lowReach);

  const now = useNow();
  const clock = useMemo(() => formatDateTime(now), [now]);

  // Inline search keyboard — the field never navigates on tap, only on Enter.

  const search = useHomeSearch(controller);

  /**
   * 기부 is in the frame, but the flow only exists where the donation app runs
   * (useHasDonationTile) and is live. Anywhere else it stays drawn and coloured,
   * labelled 준비중, and inert. The old grid's 화성휴게소 지도 alternative for
   * slot 14 is not in the redesign.
   */
  const hasDonation = useHasDonationTile(kioskId);
  const donationPending = DONATION_COMING_SOON || !hasDonation;

  /*
   * The grid renders in the frame's order. The buttons CMS still carries the
   * pre-redesign layout (the wide traffic card in row 1, 지도 in slot 14), so
   * ordering by it would scramble the new grid — re-enable useOrderedTiles once
   * the CMS rows match this frame.
   */

  const titleOf = (item: Tile | Card): string => hwaseongTitle(item, lang);
  const subOf = (item: Tile | Card): string => hwaseongSub(item, lang);
  const isInert = (tile: Tile): boolean => isTileInert(tile, donationPending);
  const tileTitle = (tile: Tile): string => hwaseongTileTitle(tile, lang, donationPending);

  const smartTour = smartTourLabel(lang);

  /**
   * Other languages: Korean is laid out exactly as the frame draws it. Every
   * other language runs longer, so the notice, the cards and the tile text wrap
   * through the band each has and then scale down together (fitText).
   */
  const wide = lang !== 'ko';
  const cardsRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const fitKey = [
    lang,
    CARDS.map((c) => titleOf(c) + subOf(c)).join('|'),
    TILES.map((tile) => tileTitle(tile) + subOf(tile)).join('|'),
  ].join('§');
  useFitText(cardsRef, styles.cardText, wide, 0.75, fitKey);
  useFitText(gridRef, styles.tileText, wide, 0.7, fitKey);

  const icon = hwaseongIconUrl;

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
          <span className={styles.siteName}>HWASEONG S/A</span>
        </div>
        <span className={styles.dateTime}>{clock}</span>
      </div>

      {/* ── 공지 + weather. Tapping the weather plays today's clip on the customer display. ── */}
      <NoticePanel
        {...mascotNotice(HWASEONG_NOTICE, lang)}
        wide={wide}
        low={low}
        weather={{ label: '오늘 날씨 영상', onClick: playWeatherVideo }}
      />

      {/* ── 도로교통상황 board + 교통정보 더보기 ── */}
      <HwaseongTrafficBoard controller={controller} lang={lang} low={low} />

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
            art={<CardArt variant={card.variant} />}
          />
        ))}
      </div>

      {/* ── Menu grid on its white panel ── */}
      <div className={styles.panel} />
      <div className={styles.grid} ref={gridRef}>
        {TILES.map((tile, i) => {
          const inert = isInert(tile);
          const art = tile.art;
          const src = art ? (commonIconUrl(art.icon) ?? icon(art.icon)) : undefined;
          return (
            <button
              key={tile.label}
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
              <span className={styles.plate} style={{ background: tile.plate }}>
                {art === null ? (
                  <GoodsArt />
                ) : src ? (
                  <img
                    src={src}
                    alt=""
                    className={styles.plateArt}
                    style={{ left: art.left, top: art.top, width: art.width, height: art.height }}
                    draggable={false}
                  />
                ) : null}
              </span>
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
      <HwaseongLeftNav
        onHome={() => navigate('home', '홈')}
        onBack={() => navigate('home', '뒤로')}
      />

      {/* ── Bottom actions: 스마트관광 · 사진촬영 · 화장실 ── */}
      {/* 스마트관광 is 준비중: full colour, not tappable. */}
      <div className={styles.smartTour} aria-disabled="true">
        {icon('home-smarttour') && (
          <img
            src={icon('home-smarttour')}
            alt=""
            className={styles.smartTourImg}
            draggable={false}
          />
        )}
      </div>
      <span className={`${styles.actionLabel} ${styles.labelSmartTour}`}>{smartTour}</span>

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
        {/* The kiosks' common restroom icon (WIT-WITH 9882:2374, 2026-12-15) as one picture. */}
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
        lightBackspace
        top={low ? LOW_KEYBOARD_TOP : KEYBOARD_TOP}
      />

      {/* ♿ the 가상 한복 promo moves up under the mode bar (Figma 7904:105362). */}
      {low && <HwaseongBanner onClick={startPhoto} />}
    </div>
  );
}
