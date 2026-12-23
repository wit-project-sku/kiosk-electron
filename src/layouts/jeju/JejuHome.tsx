/**
 * 제주공항 (W008) home — Figma node 6439:71456 (제주>홈), the 2026-08-24 redesign
 * of 6117:48085.
 *
 * Built from the real node via get_design_context; every position/size in
 * JejuHome.module.css is the exact Figma value. All artwork is exported from its
 * OWN Figma node (see assets/icons/jeju), so no icon is matched by filename —
 * that guesswork is what produced missing icons on the Osan round.
 *
 * Layout, top to bottom: location + clock · 공지 card with live weather ·
 * 운항 정보 board · search row · 3 feature cards · 12-tile grid on a white
 * panel · K-DRAMA / 사진촬영 / 화장실.
 *
 * The redesign moved the bottom action row down into the strip the rotating
 * banner used to own (y3267–3840) and draws NOTHING below it, so the banner is
 * no longer part of this screen — `useRotatingBanner` is gone from here. Other
 * layouts still use it; put it back only with a design that has room for it.
 *
 * The 운항 정보 board was redrawn with six columns and three 현황 conditions
 * (탑승중 / 지연 / 탑승최종) — it lives in JejuFlightBoard.tsx.
 */
import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactElement } from 'react';
import { IDLE_TIMEOUT_MS, type KioskController } from '@renderer/hooks/useKioskController';
import { useInactivityReset } from '@renderer/hooks/useInactivityReset';
import type { KioskScreenId } from '@shared/types/kiosk';
import { commonIconUrl } from '@renderer/assets/icons/common';
import { jejuIconUrl } from '@renderer/assets/icons/jeju';
import { useOrderedTiles, useResolveButton, type TileKey } from '@renderer/lib/buttonLayout';
import { localIso, recordMenuTouch, trackEvent } from '@renderer/lib/analytics';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useWeatherStore } from '@renderer/store/weatherStore';
import { useWeatherVideo } from '@renderer/hooks/useWeatherVideo';
import { useLanguageStore } from '@renderer/store/languageStore';
import { useSearchStore } from '@renderer/store/searchStore';
import { weatherIconUrl, weatherIconName } from '@renderer/assets/weather';
import type { Lang } from '@renderer/lib/i18n';
import { t, sheetText } from '@renderer/lib/loc';
import { DONATION_COMING_SOON } from '@shared/config/donation';
import { JejuFlightBoard } from './JejuFlightBoard';
import { JejuSailingBoard } from './JejuSailingBoard';
import { JejuWeatherPanel } from './JejuWeatherPanel';
import { modeBarVars } from './lowReach';
import { mascotNotice } from '@layouts/components/notice/mascotNotice';
import {
  jejuCardLabel,
  jejuCardsFor,
  jejuFillmeLabel,
  jejuSub,
  jejuTileLabel,
  jejuTileSub,
  jejuTilesFor,
  type CardDef,
  type Tile,
} from './jejuHomeCopy';
import { NoticePanel } from '@layouts/components/notice/NoticePanel';
import { useFitText } from '@layouts/components/fitText';
import { FloatingKeyboard } from '@layouts/components/keyboard/FloatingKeyboard';
import { useSearchTyping } from '@layouts/components/search/useSearchTyping';
import { JEJU_NOTICE } from './jejuNotice';
import styles from './JejuHome.module.css';
import { useVoiceIntro } from '@layouts/components/voice/intro';
import { VoiceToggle } from '@layouts/components/voice/VoiceToggle';
import { SideRail } from '@layouts/components/SideRail';
import { formatDateTime } from '@layouts/components/kioskDate';
import restroomIcon from '@renderer/assets/icons/common/restroom.png';
import { ModeBar } from '@layouts/components/ModeBar';
import { HomeCard } from '@layouts/components/HomeCard';
import { BannerSlot } from '@layouts/components/BannerSlot';
import { HomeSearchRow } from '@layouts/components/search/HomeSearchRow';
import { useNow } from '@layouts/components/useNow';

const VOICE_WEATHER = ['jeju.weather'] as const;

interface Props {
  controller: KioskController;
  /** Pointer-up on the small plane in the top bar — the hidden 시스템 점검 switch
   *  (five quick mouse clicks, see maintenance.ts). Without it the plane is not
   *  drawn. The date does nothing, and the top-left pin opens the site switcher on
   *  stage builds (KioskSwitcher). */
  onPlaneTap?: (e: PointerEvent<HTMLElement>) => void;
}

/**
 * Last-resort copy of the sheet's `Main_Search`, used only when neither the synced nor the bundled
 * table has a value for the language and `t()` would otherwise render the raw key.
 */
const SEARCH_PLACEHOLDER_FALLBACK = {
  ko: '제주에 대해 검색해보세요!',
  en: 'Search about Jeju!',
  ja: '済州について検索してみてください！',
  zh: '搜索关于济州的信息！',
  vi: 'Tìm kiếm về Jeju!',
  th: 'ค้นหาเกี่ยวกับเชจู!',
  ru: 'Поиск о Чеджу!',
  id: 'Cari tentang Jeju!',
};

/** Sheet key → local fallback, resolved by {@link sheetText}. */
const FALLBACKS: Record<string, Partial<Record<Lang, string>>> = {
  Main_Search: SEARCH_PLACEHOLDER_FALLBACK,
  BarrierFree_Title: {
    ko: '지금은 배리어프리 모드입니다.',
    en: 'Currently in Barrier-Free Mode.',
    ja: '現在はバリアフリーモードです。',
    zh: '现在是无障碍模式。',
    vi: 'Hiện tại là chế độ không rào cản.',
    th: 'ขณะนี้อยู่ในโหมดไร้อุปสรรค',
    ru: 'В настоящее время используется безбарьерный режим.',
    id: 'Saat ini dalam mode bebas hambatan.',
  },
};

/**
 * Localized sheet string, resolved PER LANGUAGE rather than per key.
 *
 * `sheetText` (lib/loc) does the resolving — sheet cell for this language, then
 * the authored fallback for the SAME language, then `t()`'s Korean chain. A
 * plain `t()` would hide a real regression: Localization_Jeju fills
 * `Main_Search` in Korean only, while the copy authored here has all eight, so
 * `t()` would answer Korean to an English visitor and look like it worked.
 * Checked 2026-08-13: of the keys this screen uses, Main_Search is 1/8 languages
 * and MainButton_ToEat / ToBuy / AI are 2/8 — the sheet still has gaps.
 */
const homeText = (key: string, lang: Lang): string => sheetText(key, lang, FALLBACKS[key]);

/**
 * Dwell time on each half of a paired tile title, in ms. Long enough to read
 * and re-read the name at kiosk distance; short enough that a visitor walking
 * past the grid still sees both within one pass.
 */
const TILE_TITLE_CYCLE_MS = 4_500;

/**
 * The middle dot the sheet pairs two names with — U+00B7 in ko/en/zh/vi/th/ru/id
 * and U+30FB in ja, with or without spaces around it. Surrounding whitespace is
 * eaten with the dot so the halves need no trimming.
 */
const TITLE_PAIR_SEPARATOR = /\s*[·・]\s*/;

/** The halves of a paired title, or a single-element list for an ordinary one. */
const titleParts = (label: string): string[] => {
  const parts = label.split(TITLE_PAIR_SEPARATOR).filter(Boolean);
  return parts.length > 1 ? parts : [label];
};

/**
 * A tile title that names TWO things — MainButton_Tamnao reads 탐나오·제주큐랑
 * in all eight languages, and it is the only such row today — shown one name at
 * a time instead of wrapped onto a second line.
 *
 * Low-reach narrows every tile from 300px to 230px (`.tileLow`), and the pair
 * does not fit that column on one line in ANY language: it wrapped, and since
 * `.tileTextLow` is a fixed box that starts 260px down a 303px tile, the second
 * row ran off the bottom of the tile. Alternating the halves keeps the single
 * row the frame draws.
 *
 * Only the DISPLAY splits. `navigate()` still receives the CMS's 탐나오 (see
 * TILE_LABEL_KEYS), so the analytics label and the buttons-table join are
 * untouched by this.
 *
 * The timer is per-tile and starts on mount, so the halves of different tiles
 * would not be in step if the sheet ever pairs a second one — that is fine, and
 * cheaper than a shared clock the whole grid would re-render on.
 */
function CyclingTileTitle({ label }: { label: string }): ReactElement {
  const parts = useMemo(() => titleParts(label), [label]);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
    if (parts.length < 2) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % parts.length), TILE_TITLE_CYCLE_MS);
    return () => clearInterval(id);
  }, [parts]);

  const shown = parts[index] ?? parts[0] ?? label;
  /* `key` restarts the fade on every swap — without it React reuses the node,
     the animation never re-runs and the name changes in one hard cut. */
  return (
    <span key={`${shown}-${index}`} className={parts.length > 1 ? styles.tileTitleCycle : undefined}>
      {shown}
    </span>
  );
}

// ── Date / time ────────────────────────────────────────────────────────

/** Join a home tile to its CMS button row by screen key (see useOrderedTiles). */
const jejuTileKey = (tile: Tile): TileKey => ({ screen: tile.screen });

/** 300-wide tile + 180 gap across, 412-tall tile + 80 gap down. */
const COL_STEP = 480;
const ROW_STEP = 492;
/* Low-reach reflows the grid to 6 columns × 2 rows of 230px tiles: columns step
   by 312.4 ((1792 − 230) / 5), rows by 374 (Figma 6442:105429, 2026-08 rev). */
const COL_STEP_LOW = 312.4;
const ROW_STEP_LOW = 374;
const COLS = 4;
const COLS_LOW = 6;

/*
 * The W008 4 · 3 · 4 grid (2026-10-29). The middle row is cards, drawn outside
 * the grid (see MID_CARD_VARIANTS), so the grid only places the two tile rows:
 * standard keeps the tiles' own 480 × 492 steps with row 2's band left to the
 * cards; low-reach draws 150px plates under a 34px title (192 tall) at rows 0
 * and 574, the cards' 310 between them with a 36 gap either side.
 */
const WIDE_COLS = 3;
const PLATE_LOW_3 = 150;
const ROW_STEP_LOW_3 = (192 + 36 + 310 + 36) / 2;
const COL_STEP_LOW_3 = (1792 - PLATE_LOW_3) / 3;

/** The top row's three card slots, reused in order for the middle row's cards. */
const MID_CARD_VARIANTS: readonly CardDef['variant'][] = ['cardAi', 'cardTamnao', 'cardEvents'];

interface GridSlot {
  left: number;
  top: number;
}

/**
 * Where each tile sits. A grid with no wide tile is the plain `cols`-across
 * flow every 제주 home has always drawn. Once one is wide (W008), the grid runs
 * in ROWS: consecutive wide tiles take a row of three (drawn as cards, outside
 * the grid), ordinary tiles a row of four, and a change of kind starts a new row.
 */
function gridSlots(tiles: readonly Tile[], lowReach: boolean): GridSlot[] {
  if (!tiles.some((tile) => tile.wide)) {
    const cols = lowReach ? COLS_LOW : COLS;
    const colStep = lowReach ? COL_STEP_LOW : COL_STEP;
    const rowStep = lowReach ? ROW_STEP_LOW : ROW_STEP;
    return tiles.map((_, i) => ({ left: (i % cols) * colStep, top: Math.floor(i / cols) * rowStep }));
  }
  const slots: GridSlot[] = [];
  let row = -1;
  let col = 0;
  let rowWide: boolean | null = null;
  for (const tile of tiles) {
    const wide = !!tile.wide;
    const perRow = wide ? WIDE_COLS : COLS;
    if (wide !== rowWide || col >= perRow) {
      row += 1;
      col = 0;
      rowWide = wide;
    }
    // A wide tile's slot is never used — the card row draws it.
    slots.push({ left: col * (lowReach ? COL_STEP_LOW_3 : COL_STEP), top: row * (lowReach ? ROW_STEP_LOW_3 : ROW_STEP) });
    col += 1;
  }
  return slots;
}

/** Search row geometry (mirrors .searchRow/.searchRowLow in the CSS) — the
 *  inline keyboard tray is positioned from it, so the two can't drift apart. */
const SEARCH_ROW_TOP = 1136;
const SEARCH_ROW_TOP_LOW = 1936;
const SEARCH_ROW_HEIGHT = 182;

export function JejuHome({ controller, onPlaneTap }: Props): JSX.Element {
  const weather = useWeatherStore((s) => s.weather);
  const forecast = useWeatherStore((s) => s.forecast);
  const [weatherOpen, setWeatherOpen] = useState(false);
  useVoiceIntro(weatherOpen ? VOICE_WEATHER : null);
  /* The controller's own idle reset early-returns while the kiosk is already on
     home, so it would never take this overlay down — it would still be open for
     the next visitor. Armed only while the panel is up, on the same clock. */
  useInactivityReset({
    enabled: weatherOpen,
    timeoutMs: IDLE_TIMEOUT_MS,
    onIdle: () => setWeatherOpen(false),
  });
  const playWeatherVideo = useWeatherVideo();
  /*
   * 오늘의 날씨 tile → the same 날씨 panel the weather card opens. It never
   * leaves home, so the controller's menu-touch session (opened on navigation)
   * never sees it: the tile keeps its own, opened on the tap and reported when
   * the panel closes — the way the 사진촬영 overlay does in useKioskController.
   */
  const resolveBtn = useResolveButton(controller.kioskId);
  const weatherTouchRef = useRef<string | null>(null);
  useEffect(() => {
    if (weatherOpen || !weatherTouchRef.current) return;
    const btn = resolveBtn('weather');
    if (btn?.id != null) {
      recordMenuTouch({
        buttonId: btn.id,
        buttonType: btn.buttonType,
        touchedAt: weatherTouchRef.current,
        backToHomeAt: localIso(),
      });
    }
    weatherTouchRef.current = null;
  }, [weatherOpen, resolveBtn]);
  function openWeatherFromTile(label: string): void {
    const btn = resolveBtn('weather');
    void trackEvent({
      name: 'button_clicked',
      payload: {
        screen: 'weather',
        label,
        buttonId: btn?.id ?? null,
        buttonName: btn?.buttonName ?? null,
        position: btn?.position ?? null,
        kioskId: controller.kioskId,
      },
    });
    if (!weatherTouchRef.current) weatherTouchRef.current = localIso();
    playWeatherVideo();
    setWeatherOpen(true);
  }
  const lang = useLanguageStore((s) => s.currentLanguage);
  const setStoreQuery = useSearchStore((s) => s.setQuery);

  const now = useNow();
  const clock = useMemo(() => formatDateTime(now), [now]);

  // Inline search keyboard — the field never navigates on tap, only on Enter.

  const search = useSearchTyping('', (entered) => {
    setStoreQuery(entered);
    controller.navigate('search', '검색');
  });

  /** Always navigate through the controller — that is what resolves the DB
   *  button id and fires the click/menu-touch analytics. Never trackEvent here. */
  function go(screen: KioskScreenId, label: string): void {
    controller.navigate(screen, label);
  }

  const weatherIcon = weather
    ? weatherIconUrl(weatherIconName(weather.icon, weather.main))
    : jejuIconUrl('weather-sun');

  const donationPending = DONATION_COMING_SOON;
  /* The two lines of each tile and card — see jejuHomeCopy.ts, shared with the 네비게이션 메뉴. */
  const subFor = (screen: string, authored: string): string => jejuSub(screen, authored, lang);
  const tileLabel = (tile: Tile): string => jejuTileLabel(tile, lang);
  const tileSub = (tile: Tile): string => jejuTileSub(tile, lang);
  const cardLabel = (card: CardDef): string => jejuCardLabel(card, lang);
  const fillmeLabel = jejuFillmeLabel(lang);

  /**
   * Grid order from the buttons CMS (`/api/kiosks/{6,7}/buttons`), falling back to
   * the authored order when the layout is not cached or any tile fails to match.
   *
   * Both venues' 12 seeded rows agree with their Figma today — lines 5/6/7 are
   * 뭐먹지·뭐사지·숙박·TAX-FREE / 여기는·안녕·도와줘·(렌트카|크루즈 운항) /
   * 환율·기부·탐나오·지역화폐 — so this changes nothing on screen right now. It is
   * wired so a CMS reorder moves the grid without a release, which is how the
   * other kiosks behave.
   */
  const tiles = jejuTilesFor(controller.kioskId);
  const cmsOrderedTiles = useOrderedTiles(controller.kioskId, tiles, jejuTileKey);
  /* W008/W009's grid was rearranged on purpose and their CMS rows were not — see
     cardsGrid. Keep the authored order there. */
  const hasCardRow = tiles.some((tile) => tile.wide);
  const orderedTiles = hasCardRow ? tiles : cmsOrderedTiles;
  const cards = jejuCardsFor(tiles);

  /* Low-reach: the shared mode bar (lowReach.ts) + a 573px 한복 promo flush
     under it, then the frame's own coordinates — see the block at the foot of
     JejuHome.module.css. */
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  /* Params are optional because CSS Module lookups are typed `string | undefined`. */
  const low = (base?: string, alt?: string): string => `${base ?? ''} ${lowReach ? alt ?? '' : ''}`;
  const slots = gridSlots(orderedTiles, lowReach);
  /* The 4 · 3 · 4 grid has its own low-reach metrics (see gridSlots). */
  const rowsLayout = orderedTiles.some((tile) => tile.wide);
  const midTiles = orderedTiles.filter((tile) => tile.wide);

  /** One feature card — the top row's, and W008's middle row's. */
  const renderCard = (c: {
    key: string;
    variant: CardDef['variant'];
    label: string;
    sub: string;
    icon: string;
    cycle: boolean;
    onClick: () => void;
  }): ReactElement => {
    const art = c.icon ? jejuIconUrl(c.icon) : undefined;
    return (
      <HomeCard
        key={c.key}
        styles={styles}
        variant={c.variant}
        title={c.cycle ? <CyclingTileTitle label={c.label} /> : c.label}
        sub={c.sub}
        wide={wide}
        onClick={c.onClick}
        art={art && <img src={art} alt="" className={styles.cardArt} draggable={false} />}
      />
    );
  };

  /**
   * ── Other languages ─────────────────────────────────────────────────────
   * Korean is laid out exactly as the frame draws it. Every other language runs
   * longer — this month's notice is 118 characters in Korean and 213 in Russian —
   * and three blocks here have nowhere to grow: the notice sits in a fixed band
   * above the 운항 정보 board, the feature cards are 310 tall, and a tile's text
   * has only the gap above the next row's plate. So in `wide` mode each block's
   * text WRAPS through the whole band it has (see the "Other languages" notes at
   * the foot of the CSS), and only copy that still outgrows it is scaled down —
   * by one factor per block, so the twelve tiles (and the three cards) keep one
   * text size as a set. Nothing is clamped. See fitText.ts.
   */
  const wide = lang !== 'ko';
  /* Both card rows (W008 draws its middle grid row as cards) fit as ONE group,
     so the six keep one text size — the wrapper is display:contents. */
  const cardsRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  /* Everything the three fits depend on — re-fit when any of it changes. */
  const fitKey = [
    lang,
    lowReach,
    cards.map((c) => cardLabel(c) + subFor(c.screen, c.sub)).join('|'),
    orderedTiles.map((tile) => tileLabel(tile) + (tile.comingSoon ? '' : tileSub(tile))).join('|'),
  ].join('§');
  useFitText(cardsRef, styles.cardText, wide, 0.75, fitKey);
  useFitText(gridRef, styles.tileText, wide, 0.7, fitKey);

  return (
    /* --jeju-mode-bar sizes the ♿ bar and places the 한복 hero flush under it;
       one value shared with every sub-page frame (see lowReach.ts). */
    <div className={styles.root} style={modeBarVars}>
      {jejuIconUrl('bg') && (
        <img src={jejuIconUrl('bg')} alt="" className={styles.bgImage} draggable={false} />
      )}

      {lowReach && (
        <ModeBar title={homeText('BarrierFree_Title', lang)} layer="auto" />
      )}
      {lowReach && jejuIconUrl('banner-page') && (
        <BannerSlot src={jejuIconUrl('banner-page')} />
      )}

      {/* ── Top bar ── */}
      <div className={low(styles.topBar, styles.topBarLow)}>
        <div className={styles.topLeft}>
          {jejuIconUrl('ico-location') && (
            <img src={jejuIconUrl('ico-location')} alt="" className={styles.locationIcon} draggable={false} />
          )}
          <span className={styles.siteName}>JEJU</span>
        </div>
        {onPlaneTap && jejuIconUrl('bg-plane') && (
          <span className={styles.planeSwitch} onPointerUp={onPlaneTap}>
            <img src={jejuIconUrl('bg-plane')} alt="" draggable={false} />
          </span>
        )}
        <span className={styles.dateTime}>{clock}</span>
      </div>

      {/* 공지 card, its weather card and the 운항 정보 board — Figma's group
          6516:74628. While the 날씨 popup is up the frame blurs exactly this
          group (and nothing else on the home screen): see .noticeGroupBehind. */}
      <div className={weatherOpen ? `${styles.noticeGroup} ${styles.noticeGroupBehind}` : styles.noticeGroup}>
        {/* Tapping the weather opens the 날씨 panel (Figma 6516:74521) on this screen AND plays
            today's condition clip on the customer display, as on the other kiosks. */}
        <NoticePanel
          {...mascotNotice(JEJU_NOTICE, lang)}
          wide={wide}
          low={lowReach}
          weather={{
            label: '제주 날씨',
            expanded: weatherOpen,
            fallbackIcon: jejuIconUrl('weather-sun'),
            onClick: () => {
              playWeatherVideo();
              setWeatherOpen((open) => !open);
            },
          }}
        />

        {/* ── 운항 정보 board — W008 flights, W009 ferry sailings ── */}
        {controller.kioskId === 'W009' ? (
          <JejuSailingBoard controller={controller} lang={lang} />
        ) : (
          <JejuFlightBoard controller={controller} lang={lang} />
        )}
      </div>

      {/* ── Search row ── */}
      <HomeSearchRow
        search={search}
        placeholder={homeText('Main_Search', lang)}
        homeIcon={jejuIconUrl('ico-home-search')}
        onHome={() => go('home', '홈')}
        onLanguage={() => go('language', '언어선택')}
        low={lowReach}
      />

      {/* ── Three feature cards (+ W008's middle row, below) ── */}
      <div className={styles.cardRows} ref={cardsRef}>
        <div className={low(styles.cards, styles.cardsLow)}>
          {cards.map((card) =>
            renderCard({
              key: card.screen,
              variant: card.variant,
              label: cardLabel(card),
              sub: subFor(card.screen, card.sub),
              icon: card.icon,
              /* 탐나오·제주큐랑 is too wide for a card's title line, so the card
                 alternates the two names the same way the low-reach tile does. */
              cycle: card.screen === 'tamnao',
              onClick: () => go(card.screen, card.label),
            }),
          )}
        </div>
        {midTiles.length > 0 && (
          <div className={`${low(styles.cards, styles.cardsLow)} ${low(styles.cardsMid, styles.cardsMidLow)}`}>
            {midTiles.map((tile, i) =>
              renderCard({
                key: tile.screen,
                variant: MID_CARD_VARIANTS[i] ?? 'cardEvents',
                label: tileLabel(tile),
                sub: tileSub(tile),
                icon: tile.icon,
                cycle: false,
                onClick: () => go(tile.screen, tile.label),
              }),
            )}
          </div>
        )}
      </div>

      {/* ── Menu grid ── */}
      <div className={low(styles.panel, styles.panelLow)} />
      <div className={`${low(styles.grid, styles.gridLow)} ${rowsLayout && lowReach ? styles.gridLow3 : ''}`} ref={gridRef}>
        {orderedTiles.map((tile, i) => {
          if (tile.wide) return null; // drawn in the card row above
          const art = tile.comingSoon || !tile.icon ? undefined : commonIconUrl(tile.icon) ?? jejuIconUrl(tile.icon);
          const disabled = tile.comingSoon || (tile.screen === 'donation' && donationPending);
          const onTap = disabled
            ? undefined
            : tile.liveWeather
              ? () => openWeatherFromTile(tile.label)
              : () => go(tile.screen, tile.label);
          const textClass = `${low(styles.tileText, styles.tileTextLow)} ${wide ? styles.tileTextFit : ''}`;

          const weatherArt = tile.liveWeather ? weatherIcon : undefined;
          return (
            <button
              key={tile.screen}
              type="button"
              className={[
                styles.tile,
                lowReach ? (rowsLayout ? styles.tileLow3 : styles.tileLow) : '',
                tile.comingSoon ? styles.tileComingSoon : disabled ? styles.tileDisabled : '',
              ]
                .filter(Boolean)
                .join(' ')}
              style={slots[i]}
              onClick={onTap}
              disabled={disabled}
              // Its first visible text is the temperature, not what the tile is.
              data-voice-label={tile.liveWeather ? tileLabel(tile) : undefined}
            >
              {tile.liveWeather ? (
                /* 오늘의 날씨: a sky plate with the live condition and temperature —
                   the weather card's own two readings, at tile size. */
                <span className={`${low(styles.tilePlate, styles.tilePlateLow)} ${styles.weatherPlate}`}>
                  {weatherArt && <img src={weatherArt} alt="" className={styles.weatherPlateIcon} draggable={false} />}
                  <span className={styles.weatherPlateTemp}>
                    {weather ? `${Math.round(weather.tempC)}˚` : '--˚'}
                  </span>
                </span>
              ) : art ? (
                <>
                  {tile.plate && (
                    <span className={low(styles.tilePlate, styles.tilePlateLow)} style={{ background: tile.plate }} />
                  )}
                  <img src={art} alt="" className={low(styles.tileArt, styles.tileArtLow)} draggable={false} />
                </>
              ) : tile.comingSoon ? (
                <span className={`${low(styles.tilePlate, styles.tilePlateLow)} ${styles.tilePlateBlank}`} />
              ) : !tile.icon ? (
                /* No art yet (제주큐랑, 2026-10-29): an empty plate, not the
                   missing-asset placeholder below. */
                <span className={`${low(styles.tilePlate, styles.tilePlateLow)} ${styles.tilePlateEmpty}`} />
              ) : (
                <span className={styles.tileArtMissing}>{tile.label[0]}</span>
              )}
              {/* Non-Korean: the text box spans the whole gap above the next
                  row, and the grid's type is fitted to it — see .tileTextFit. */}
              <span className={textClass}>
                <span className={styles.tileTitle}>
                  {/* Low-reach only: at 300px the pair still fits one line, so the
                     full label stays on the standard grid. */}
                  {lowReach ? <CyclingTileTitle label={tileLabel(tile)} /> : tileLabel(tile)}
                </span>
                {!tile.comingSoon && <span className={styles.tileSub}>{tileSub(tile)}</span>}
              </span>
            </button>
          );
        })}
      </div>

      {/* ── Bottom actions — low-reach shifts +79 (Figma 6442:105429) ── */}
      {/* 필미 — AI 손톱 건강분석 (FillMe). The slot was JEJU ISLAND, a placeholder
          wordmark on a circle that already led here; the button now says what
          it opens, with FillMe's own tile (icons/fillme.png → btn-fillme).
          A plain `navigate()` like every other destination on this screen. */}
      <button
        type="button"
        className={low(styles.fillme, styles.fillmeLow)}
        onClick={() => go('fillme', '필미')}
        aria-label={fillmeLabel}
      >
        {jejuIconUrl('btn-fillme') && (
          <img src={jejuIconUrl('btn-fillme')} alt="" className={styles.actionImg} draggable={false} />
        )}
      </button>
      {/* Localization_Jeju MainButton_SmartHealthCare (스마트 헬스케어) — see
          fillmeLabel. `navigate()` above keeps the analytics label 필미. */}
      <span className={low(`${styles.actionLabel} ${styles.labelFillme}`, styles.actionLabelLow)}>
        {fillmeLabel}
      </span>

      <button
        type="button"
        className={low(styles.camera, styles.cameraLow)}
        onClick={() => controller.startPhoto()}
        aria-label="사진촬영"
      >
        {jejuIconUrl('btn-camera') && (
          <img src={jejuIconUrl('btn-camera')} alt="" className={styles.actionImg} draggable={false} />
        )}
      </button>

      <button
        type="button"
        className={low(styles.restroom, styles.restroomLow)}
        onClick={() => go('restroom', '화장실')}
        aria-label="화장실"
      >
        <img src={restroomIcon} alt="" className={styles.actionImg} draggable={false} />
      </button>
      {/* MainButton_WC is fully translated in Localization_Jeju (8/8 langs);
          this label was the one home-screen string still hardcoded Korean.
          `navigate()` above keeps receiving the Korean '화장실' — that string is
          the analytics label and the buttons-table join, like every tile. */}
      <span className={low(`${styles.actionLabel} ${styles.labelRestroom}`, styles.actionLabelLow)}>
        {t('MainButton_WC', lang)}
      </span>

      {/* Menu · 뒤로 · ♿ · 음성 안내 — the shared rail (공통/좌측네비 10128:21400). */}
      <SideRail
        backIcon={jejuIconUrl('rail-back')}
        onHome={() => go('home', '홈')}
        onBack={() => go('home', '뒤로')}
        renderVoice={(className) => <VoiceToggle className={className} />}
      />

      {/* 날씨 panel — the weather card's overlay. Its layer is z-index 20, over
          the whole (unlayered) home screen; the keyboard below is 2000, so it
          still opens on top. */}
      {weatherOpen && (
        <JejuWeatherPanel
          forecast={forecast}
          lang={lang}
          onClose={() => setWeatherOpen(false)}
        />
      )}

      {/* Inline search keyboard — shows in place, no navigation until Enter.
          `top` must track the search row (1136 + 182 = 1318, or 2024 + 182 in
          low-reach) so the tray opens flush UNDER it; the shared default of 900
          is Insadong's position and would put it above Jeju's search bar. */}
      <FloatingKeyboard
        open={search.typing}
        onKey={search.applyKey}
        onClose={search.closeKeyboard}
        lang={lang}
        top={(lowReach ? SEARCH_ROW_TOP_LOW : SEARCH_ROW_TOP) + SEARCH_ROW_HEIGHT}
      />
    </div>
  );
}
