/**
 * 롯데 home (W012~W014) — Figma A-01 (화면정의서 2026-11-13; W012 8746:1402 · W013 8746:1585 ·
 * W014 8746:1754). 롯데시네마-led: 3 cards (뭐하지 = 영화 전후 코스 · 위드마켓 · 이벤트), 4 tiles
 * (롯데시네마 · 영화 나눔 · 뭐먹지 · 뭐사지), 3 cards (여기는 롯데 · 안녕 · 오늘의 사연), one 건물 단추
 * per building (→ 건물 안내; 청량리 · 홍대 have none — site.trailerFoot), and the bottom actions.
 *
 * ♿ (배리어프리) re-lays the page low for a seated visitor — the 제주 home's low-reach shape
 * (mode bar · 573 promo · everything touchable re-stacked lower), in 롯데 colours. The 4 tiles
 * and the 3 cards under them share ONE icon row there, as 제주 sets its tiles 6 to a row. See the
 * LOW-REACH block at the end of LotteHome.module.css.
 *
 * The left rail carries ♿ and 음성 안내 as the frame draws them. 음성 안내 turns voice guidance on
 * and off (LotteVoiceButton; lines from the 롯데 sheet's Text-to-speech_Script).
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactElement } from 'react';
import type { Lang } from '@renderer/lib/i18n';
import type { KioskController } from '@renderer/hooks/useKioskController';
import type { KioskScreenId } from '@shared/types/kiosk';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { weatherIconName, weatherIconUrl } from '@renderer/assets/weather';
import { useWeatherVideo } from '@renderer/hooks/useWeatherVideo';
import { useLanguageStore } from '@renderer/store/languageStore';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useSearchStore } from '@renderer/store/searchStore';
import { useWeatherStore } from '@renderer/store/weatherStore';
import { useFitText } from '@layouts/components/fitText';
import { FloatingKeyboard } from '@layouts/components/keyboard/FloatingKeyboard';
import { searchIconProps } from '@layouts/components/keyboard/searchIcon';
import { HangulComposer } from '@layouts/components/keyboard/hangul';
import type { KeyAction } from '@layouts/components/keyboard/VirtualKeyboard';
import { LotteCinemaBoard } from './LotteCinemaBoard';
import { LotteVoiceButton } from './LotteVoiceButton';
import { LotteWeatherPanel } from './LotteWeatherPanel';
import { guideIndexFor } from './lotteBuildingData';
import { useLotteNav } from './lotteNav';
import { lt } from './lotteText';
import { COPY, SHEET_KEYS, openLotteRestroom } from './lotteHomeCopy';
import { LOTTE_MENU_RED, useLotteMenuItems } from './lotteMenu';
import { NavMenu, NavMenuButton } from '@layouts/components/navMenu/NavMenu';
import { parseNotice } from './lotteNotice';
import { lotteSite } from './lotteSample';
import { useVoiceIntro } from '@layouts/components/voice/intro';
import { formatDateTime } from '@layouts/components/kioskDate';
import { langCode } from '@layouts/components/langCode';
import { typeKey } from '@layouts/components/keyboard/typeKey';
import { modeBarVars } from './lowReach';
import styles from './LotteHome.module.css';
import restroomIcon from '@renderer/assets/icons/common/restroom.png';
import { ModeBar } from '@layouts/components/ModeBar';
import { BARRIER_FREE_KO_JEJU_LOTTE, barrierFreeTitle } from '@layouts/components/barrierFree';
import { HomeCard } from '@layouts/components/HomeCard';

import type { Copy } from './lotteHomeCopy';

const SEARCH_PLACEHOLDER: Copy = {
  ko: '롯데에 대해 검색해보세요!',
  en: 'Search about LOTTE!',
  ja: 'ロッテについて検索してみてください！',
  zh: '搜索关于乐天的信息！',
};

/** 건물 단추 rows, in site.buildings order. A one-building site's button is `Building_Btn@W013`. */
const BUILDING_KEYS: Record<string, readonly string[]> = {
  W012: ['Building_Btn_LotteWorld', 'Building_Btn_Dept', 'Building_Btn_Tower', 'Building_Btn_Mall'],
};

interface CardDef {
  screen: KioskScreenId;
  /** Analytics label — navigate() joins it to the buttons table. */
  label: string;
  icon: string;
  variant: 'cardAi' | 'cardMarket' | 'cardEvents' | 'cardWide1' | 'cardWide2' | 'cardWide3';
}

const TOP_CARDS: readonly CardDef[] = [
  { screen: 'ai_search', label: '롯데 뭐하지', icon: 'card-ai', variant: 'cardAi' },
  { screen: 'market', label: '위드마켓', icon: 'card-market', variant: 'cardMarket' },
  { screen: 'events', label: '롯데 이벤트', icon: 'card-events', variant: 'cardEvents' },
];
const MID_CARDS: readonly CardDef[] = [
  { screen: 'about', label: '여기는 롯데', icon: 'card-about', variant: 'cardWide1' },
  { screen: 'hello', label: '안녕 롯데', icon: 'card-hello', variant: 'cardWide2' },
  { screen: 'stories', label: '오늘의 사연', icon: 'card-story', variant: 'cardWide3' },
];

const COL_STEP = 480;
/** ♿: 7 icons of 210 across the low panel's 1780 inner width — (1780 − 210) / 6. */
const COL_STEP_LOW = 261.67;
/** ♿ with the 잠실 scene (10128:32606): 7 icons of 180, centres 294 … 1861 — (1861 − 294) / 6. */
const COL_STEP_SCENE_LOW = 261.2;
/** ♿ with the square buttons (롯데>홈_청량리,홍대(베리에프리모드) 9935:31277): 230 buttons, lefts 272.4 … 1666.4. */
const COL_STEP_SQUARE_LOW = 464.67;
/**
 * `plate` tiles draw their plate in CSS with the art centred on it (the A-01 frame's own build);
 * the others are the bundled 300×300 plate exports.
 */
const TILES: readonly {
  screen: KioskScreenId;
  label: string;
  icon: string;
  plate?: 'tilePlateCinema' | 'tilePlateShare' | 'tilePlateAbout' | 'tilePlateHello' | 'tilePlateStory';
}[] = [
  { screen: 'cinema', label: '롯데시네마', icon: 'tile-cinema-logo-white', plate: 'tilePlateCinema' },
  { screen: 'movie_share', label: '영화 나눔', icon: 'tile-share', plate: 'tilePlateShare' },
  { screen: 'eat', label: '롯데 뭐먹지', icon: 'tile-eat' },
  { screen: 'shop', label: '롯데 뭐사지', icon: 'tile-shop' },
];
/** ♿: the second card row (여기는 롯데 · 안녕 · 오늘의 사연) joins the tiles — card art on a plate
 *  in its card's colour (the art carries that colour as its own background). */
const CARD_PLATE = { about: 'tilePlateAbout', hello: 'tilePlateHello', stories: 'tilePlateStory' } as const;
const TILES_LOW: typeof TILES = [
  ...TILES,
  ...MID_CARDS.map((c) => ({
    screen: c.screen,
    label: c.label,
    icon: c.icon,
    plate: CARD_PLATE[c.screen as keyof typeof CARD_PLATE],
  })),
];

/** site.squareTiles: each button's 300×300 export (plate and art in one picture). */
/** …whose plate is rounded 60 (btn_02 · btn_06) instead of 85.8. */
const SQUARE_SOFT = new Set<KioskScreenId>(['movie_share', 'hello']);
const squareArtClass = (screen: KioskScreenId): string =>
  `${styles.tileArt} ${styles.tileArtSquare} ${SQUARE_SOFT.has(screen) ? styles.tileArtSquareSoft : ''}`;
const SQUARE_ART: Partial<Record<KioskScreenId, string>> = {
  cinema: 'home-btn-cinema',
  movie_share: 'home-btn-share',
  eat: 'home-btn-eat',
  shop: 'home-btn-shop',
  about: 'home-btn-about',
  hello: 'home-btn-hello',
  stories: 'home-btn-stories',
};

/** 건물 단추 lefts (A-01 W012, y3194). */
const BUILDING_X = [306, 805, 1193, 1533];
/**
 * Other languages place the same four 건물 단추 by their CENTRES — Korean's left + half its
 * rendered width (229.9 · 262.8 · 295.6 · 262.8 in Pretendard Bold 38) — so a longer label grows
 * evenly both ways instead of running into the next button. Each may be at most as wide as the
 * distance to its nearest neighbour's centre, less a 14px gutter; past that the label wraps to two
 * lines and then shrinks (useFitText). Korean keeps the frame's lefts exactly (BUILDING_X).
 */
const BUILDING_CX = [420.95, 936.4, 1340.8, 1664.4];
const buildingMaxWidth = (i: number): number => {
  const gaps = [BUILDING_CX[i]! - (BUILDING_CX[i - 1] ?? -Infinity), (BUILDING_CX[i + 1] ?? Infinity) - BUILDING_CX[i]!];
  return Math.min(...gaps, 2 * (BUILDING_CX[i]! - 150)) - 14;
};
const SEARCH_ROW_BOTTOM = 1318;
/** 홈-W011 (8869:21862): the search row sits at y1146 (the frame's 1169 less 23, 2026-12-16). */
const SEARCH_ROW_BOTTOM_TILES = 1328;
/** Subtitle under a building tile — sheet row `MainButton_Building`; this is the fallback. */
const BUILDING_SUB: Copy = { ko: '건물 안내', en: 'Building guide', ja: '館内案内', zh: '建筑指南' };
/** ♿: the search row drops to y1796 (182 tall). */
const SEARCH_ROW_BOTTOM_LOW = 1978;
/** ♿ with the 잠실 scene: the search row is at y2024. */
const SEARCH_ROW_BOTTOM_SCENE_LOW = 2206;
/** ♿: 건물 단추 tops — the art drops 24 (2663 → 2687), the buttons with it. */
const BUILDING_TOP_LOW = 3218;
const FILLME_LABEL: Copy = {
  ko: '스마트 헬스케어',
  en: 'Smart Healthcare',
  ja: 'スマートヘルスケア',
  zh: '智能健康',
};
/** The caption under the button — A-01 writes it without the space the button's name has. */
const FILLME_CAPTION: Copy = { ...FILLME_LABEL, ko: '스마트헬스케어' };
const RESTROOM_LABEL: Copy = { ko: '화장실', en: 'Restroom', ja: 'トイレ', zh: '洗手间' };

const VOICE_WEATHER = ['lotte.weather'] as const;

export function LotteHome({ controller }: { controller: KioskController }): JSX.Element {
  const lang = useLanguageStore((s) => s.currentLanguage);
  const weather = useWeatherStore((s) => s.weather);
  const setStoreQuery = useSearchStore((s) => s.setQuery);
  const playWeatherVideo = useWeatherVideo();
  const site = lotteSite(controller.kioskId);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuItems = useLotteMenuItems(controller);
  const toggleLowReach = useAccessibilityStore((s) => s.toggleLowReach);
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const openBuilding = useLotteNav((s) => s.openBuilding);
  /** `base` always, plus `alt` while ♿ is on. */
  const low = (base?: string, alt?: string): string => `${base ?? ''} ${lowReach ? alt ?? '' : ''}`;
  const promo = useRotatingBanner(lotteIconUrl('banner-page'));
  const tiles = lowReach && !site.squareTiles ? TILES_LOW : TILES;
  /** 홈-W011 (8869:21862): buildings as a third tile row instead of the art. */
  const tileHome = !lowReach && !!site.buildingTiles;
  /** ♿ on such a site: the same building tiles, in the low panel under its icon row (no frame —
   *  the art + small 건물 단추 it used to keep did not match the home it is the low layout of). */
  const buildingTiles = site.buildingTiles;
  /** ♿ on a site with the night scene (롯데>홈(베리어프리모드) 10128:32606): the scene stays, scaled
   *  into the low panel, and the page above it is re-laid to that frame (.sceneHomeLow). */
  const sceneLow = lowReach && !!site.buildingScene;
  /** ♿ on a square-button site (9935:31277): the same two rows of four, smaller, in the low panel;
   *  the 영화 예고편 box drops out and the page above is laid like the scene's (.sceneHomeLow). */
  const squareLow = lowReach && !!site.squareTiles;
  /** Either ♿ frame of 2026-12 — they share the page above the panel and the bottom row. */
  const frameLow = sceneLow || squareLow;
  /** 261215 홈: two rows of four square buttons (site.squareTiles) instead of tiles + wide cards. */
  const squareTiles = lowReach && !squareLow ? undefined : site.squareTiles;
  const colStep = squareLow ? COL_STEP_SQUARE_LOW : sceneLow ? COL_STEP_SCENE_LOW : lowReach ? COL_STEP_LOW : COL_STEP;
  const homeBg = site.homeBg ? lotteIconUrl(site.homeBg) : undefined;

  const [weatherOpen, setWeatherOpen] = useState(false);
  useVoiceIntro(weatherOpen ? VOICE_WEATHER : null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  const clock = useMemo(() => formatDateTime(now), [now]);

  const composer = useRef(new HangulComposer());
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const applyKey = (action: KeyAction): void => {
    const c = composer.current;
    if (action.type !== 'enter') {
      typeKey(c, action);
      setQuery(c.value);
      return;
    }
    setStoreQuery(c.value.trim());
    setSearching(false);
    controller.navigate('search', '검색');
  };

  const go = (screen: KioskScreenId, label: string): void => controller.navigate(screen, label);
  const wide = lang !== 'ko';
  const cardsRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  /* The 건물 단추 share one --fit: four labels at four sizes would read as broken. */
  const buildingsRef = useRef<HTMLDivElement>(null);
  const buildingGridRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const squareRowRef = useRef<HTMLDivElement>(null);
  useFitText(cardsRef, styles.cardText, wide, 0.75, lang);
  /* lowReach is in the key: ♿ swaps the 4-tile grid for the 7-icon row, a different column. */
  useFitText(gridRef, styles.tileText, wide, 0.7, `${lang}|${lowReach}`);
  /* The label, not the pill: it is capped at two lines (max-height), so a third line or a word
     wider than its button reads as overflow and the group shrinks. */
  useFitText(buildingsRef, styles.buildingLabel, wide, 0.7, `${lang}|${lowReach}`);
  useFitText(buildingGridRef, styles.tileText, wide, 0.7, `${lang}|${lowReach}`);
  useFitText(sceneRef, styles.sceneLabel, wide, 0.6, `${lang}|${lowReach}`);
  useFitText(squareRowRef, styles.tileText, wide, 0.7, `${lang}|${lowReach}`);

  const kioskId = controller.kioskId;
  const titleOf = (screen: string): string =>
    lt(SHEET_KEYS[screen]![0], lang, screen === 'hello' ? { ...COPY.hello!.title, ko: site.helloTitle } : COPY[screen]!.title, kioskId);
  const subOf = (screen: string): string => lt(SHEET_KEYS[screen]![1], lang, COPY[screen]!.sub, kioskId);
  const buildingLabel = (b: string, i: number): string =>
    lt(BUILDING_KEYS[kioskId]?.[i] ?? 'Building_Btn', lang, b, kioskId);

  const renderCard = (c: CardDef): ReactElement => {
    const art = lotteIconUrl(c.icon);
    return (
      <HomeCard
        key={c.screen}
        styles={styles}
        variant={c.variant}
        title={titleOf(c.screen)}
        sub={subOf(c.screen)}
        wide={wide}
        onClick={() => go(c.screen, c.label)}
        art={art && <img src={art} alt="" className={styles.cardArt} draggable={false} />}
      />
    );
  };

  const weatherIcon = weather
    ? weatherIconUrl(weatherIconName(weather.icon, weather.main))
    : lotteIconUrl('weather-sun');

  return (
    /* --lotte-mode-bar sizes the ♿ bar and places the promo flush under it (lowReach.ts). */
    <div
      className={`${styles.root} ${homeBg ? styles.rootPhoto : ''} ${tileHome ? styles.tileHome : ''} ${frameLow ? styles.sceneHomeLow : ''} ${squareLow ? styles.squareHomeLow : ''}`}
      style={modeBarVars}
      lang={lang}
    >
      {homeBg && <img src={homeBg} alt="" className={styles.homeBg} draggable={false} />}
      {lowReach && (
        <ModeBar title={barrierFreeTitle(lang as Lang, BARRIER_FREE_KO_JEJU_LOTTE)} layer={2} />
      )}
      {lowReach && promo && (
        <div className={styles.hero}>
          <img src={promo} alt="" className={styles.heroImg} draggable={false} />
        </div>
      )}

      <div className={low(styles.topBar, styles.topBarLow)}>
        <div className={styles.topLeft}>
          {lotteIconUrl('ico-location') && (
            <img
              src={lotteIconUrl('ico-location')}
              alt=""
              className={styles.locationIcon}
              draggable={false}
            />
          )}
          <span className={styles.siteName}>{site.short}</span>
        </div>
        <span className={styles.dateTime}>{clock}</span>
      </div>

      <div
        className={
          weatherOpen ? `${styles.noticeGroup} ${styles.noticeGroupBehind}` : styles.noticeGroup
        }
      >
        <div className={low(styles.notice, styles.noticeLow)}>
          <div className={styles.noticeLead}>
            <div className={styles.noticeRule} />
            <p className={styles.noticeText}>
              {parseNotice(lt('Home_Notice', lang, site.notice, kioskId)).map((run, i) =>
                run.bold ? <b key={i}>{run.text}</b> : <span key={i}>{run.text}</span>,
              )}
            </p>
          </div>
          <div
            className={styles.weather}
            role="button"
            aria-label={lt('Weather_Title', lang, '날씨')}
            aria-expanded={weatherOpen}
            onClick={() => {
              playWeatherVideo();
              setWeatherOpen((open) => !open);
            }}
          >
            <span className={styles.weatherTemp}>
              {weather ? `${Math.round(weather.tempC)}˚` : '--˚'}
            </span>
            {weatherIcon && (
              <img src={weatherIcon} alt="" className={styles.weatherIcon} draggable={false} />
            )}
          </div>
        </div>
        <LotteCinemaBoard controller={controller} lang={lang} tall={tileHome || frameLow} />
      </div>

      <div className={low(styles.searchRow, styles.searchRowLow)}>
        <button
          type="button"
          className={styles.searchHome}
          onClick={() => go('home', '홈')}
          aria-label="홈"
        >
          {lotteIconUrl('ico-home-search') && (
            <img
              src={lotteIconUrl('ico-home-search')}
              alt=""
              className={styles.searchHomeImg}
              draggable={false}
            />
          )}
        </button>
        <div className={low(styles.searchField, styles.searchFieldLow)} onClick={() => setSearching(true)} role="button">
          <span
            className={`${styles.searchText} ${query ? styles.searchValue : styles.searchPlaceholder}`}
          >
            {query || lt('Main_Search', lang, SEARCH_PLACEHOLDER)}
            {searching && <span className={styles.searchCaret} />}
          </span>
          {lotteIconUrl('ico-search') && (
            <img
              src={lotteIconUrl('ico-search')}
              alt=""
              className={styles.searchIcon}
              draggable={false}
              {...searchIconProps(query, applyKey, () => setSearching(true))}
            />
          )}
        </div>
        <button
          type="button"
          className={low(styles.langBtn, styles.langBtnLow)}
          onClick={() => go('language', '언어선택')}
          aria-label="언어선택"
        >
          {langCode(lang)}
        </button>
      </div>

      <div className={styles.cardRows} ref={cardsRef}>
        <div className={low(styles.cards, styles.cardsLow)}>{TOP_CARDS.map(renderCard)}</div>
        {/* ♿: these three sit in the icon row instead (TILES_LOW). */}
        {!lowReach && !squareTiles && <div className={`${styles.cards} ${styles.cardsMid}`}>{MID_CARDS.map(renderCard)}</div>}
      </div>

      <div className={low(styles.panel, styles.panelLow)} />
      <div className={low(styles.grid, styles.gridLow)} ref={gridRef}>
        {tiles.map((tile, i) => (
          <button
            key={tile.screen}
            type="button"
            className={low(styles.tile, styles.tileLow)}
            style={{ left: i * colStep, top: 0 }}
            onClick={() => go(tile.screen, tile.label)}
          >
            {squareTiles && SQUARE_ART[tile.screen] ? (
              <img
                src={lotteIconUrl(SQUARE_ART[tile.screen]!)}
                alt=""
                className={squareArtClass(tile.screen)}
                draggable={false}
              />
            ) : tile.plate ? (
              <span className={`${styles.tilePlate} ${styles[tile.plate]} ${lowReach ? styles.tilePlateLow : ''}`}>
                {/* 홈-W011 draws 영화 나눔's icon 260 on the full squircle (A-01: 190 on a 60 radius). */}
                <img
                  src={lotteIconUrl(tileHome && tile.icon === 'tile-share' ? 'tile-share-a02' : tile.icon)}
                  alt=""
                  draggable={false}
                />
              </span>
            ) : (
              <img
                src={lotteIconUrl(tile.icon)}
                alt=""
                className={low(styles.tileArt, styles.tileArtLow)}
                draggable={false}
              />
            )}
            <span
              className={`${styles.tileText} ${tile.plate && !squareTiles ? styles[`${tile.plate}Text`] : ''} ${wide ? styles.tileTextFit : ''} ${lowReach ? styles.tileTextLow : ''}`}
            >
              <span className={styles.tileTitle}>{titleOf(tile.screen)}</span>
              <span className={styles.tileSub}>{subOf(tile.screen)}</span>
            </span>
          </button>
        ))}
      </div>

      {/* 261215 홈: the second row of square buttons — 여기는 롯데 · 안녕 · 오늘의 사연 · the building. */}
      {squareTiles && (
        <div className={`${styles.grid} ${styles.gridSquareRow2}`} ref={squareRowRef}>
          {MID_CARDS.map((c, i) => (
            <button
              key={c.screen}
              type="button"
              className={styles.tile}
              style={{ left: i * colStep, top: 0 }}
              onClick={() => go(c.screen, c.label)}
            >
              <img
                src={lotteIconUrl(SQUARE_ART[c.screen]!)}
                alt=""
                className={squareArtClass(c.screen)}
                draggable={false}
              />
              <span className={`${styles.tileText} ${wide ? styles.tileTextFit : ''}`}>
                <span className={styles.tileTitle}>{titleOf(c.screen)}</span>
                <span className={styles.tileSub}>{subOf(c.screen)}</span>
              </span>
            </button>
          ))}
          {site.buildings[0] && (
            <button
              type="button"
              className={styles.tile}
              style={{ left: 3 * colStep, top: 0 }}
              onClick={() => {
                openBuilding(guideIndexFor(controller.kioskId, site.buildings[0]!));
                go('building', `건물 안내-${site.buildings[0]!}`);
              }}
            >
              <img
                src={lotteIconUrl(squareTiles.building)}
                alt=""
                className={`${styles.tileArt} ${styles.tileArtSquare}`}
                draggable={false}
              />
              <span className={`${styles.tileText} ${wide ? styles.tileTextFit : ''}`}>
                {/* Rows Home_BuildingTile_*@<site> carry the design's short words (청량리점 / 백화점 안내);
                    a site without them keeps the building name and 건물 안내. */}
                <span className={styles.tileTitle}>
                  {lt('Home_BuildingTile_Title', lang, buildingLabel(site.buildings[0]!, 0), kioskId)}
                </span>
                <span className={styles.tileSub}>
                  {lt('Home_BuildingTile_Sub', lang, lt('MainButton_Building', lang, BUILDING_SUB, kioskId), kioskId)}
                </span>
              </span>
            </button>
          )}
        </div>
      )}

      {/* 청량리 · 홍대: the foot waits for its 영화 예고편 — a placeholder until the video comes. */}
      {site.trailerFoot ? (
        squareLow ? null : (
        <div className={low(styles.trailerSlot, styles.trailerSlotLow)} aria-hidden="true">
          영화 예고편 자리
        </div>
        )
      ) : site.buildingScene ? (
        /* 홈-W011 (10128:27168): the 잠실 night scene across the panel's foot, one tap zone per
           building; the names are live text so they follow the language. */
        <div className={low(styles.scene, styles.sceneLow)} ref={sceneRef}>
          {lotteIconUrl(site.buildingScene.art) && (
            <img src={lotteIconUrl(site.buildingScene.art)} alt="" className={styles.sceneArt} draggable={false} />
          )}
          {lotteIconUrl(site.buildingScene.buildings.art) && (
            <img
              src={lotteIconUrl(site.buildingScene.buildings.art)}
              alt=""
              className={styles.sceneBuildings}
              style={{
                left: site.buildingScene.buildings.x,
                top: site.buildingScene.buildings.y,
                width: site.buildingScene.buildings.w,
                height: site.buildingScene.buildings.h,
              }}
              draggable={false}
            />
          )}
          {site.buildingScene.spots.map((s) => {
            const i = site.buildings.indexOf(s.building);
            const label = buildingLabel(s.building, i);
            return (
              <button
                key={s.building}
                type="button"
                className={styles.sceneSpot}
                style={{ left: s.x, top: s.y, width: s.w, height: s.h }}
                aria-label={label}
                onClick={() => {
                  openBuilding(guideIndexFor(controller.kioskId, s.building));
                  go('building', `건물 안내-${s.building}`);
                }}
              />
            );
          })}
          {site.buildingScene.spots.map((s) => (
            <span
              key={s.building}
              className={`${styles.sceneLabel} ${wide ? styles.sceneLabelFit : ''}`}
              style={{ left: s.labelX - (s.w - 24) / 2, width: s.w - 24 }}
            >
              {buildingLabel(s.building, site.buildings.indexOf(s.building))}
            </span>
          ))}
        </div>
      ) : buildingTiles ? (
        <div className={low(styles.buildingGrid, styles.buildingGridLow)} ref={buildingGridRef}>
          {site.buildings.map((b, i) => {
            const t = buildingTiles[i];
            if (!t) return null;
            return (
              <button
                key={b}
                type="button"
                className={styles.tile}
                style={{ left: i * COL_STEP, top: 0 }}
                onClick={() => {
                  openBuilding(guideIndexFor(controller.kioskId, b));
                  go('building', `건물 안내-${b}`);
                }}
              >
                <span className={`${styles.tilePlate} ${styles.tilePlateBuilding}`} style={{ background: t.plate }}>
                  <img
                    src={lotteIconUrl(t.icon)}
                    alt=""
                    draggable={false}
                    style={{ width: t.size, height: t.size }}
                  />
                </span>
                <span className={`${styles.tileText} ${wide ? styles.tileTextFit : ''}`}>
                  <span className={styles.tileTitle}>{buildingLabel(b, i)}</span>
                  <span className={styles.tileSub}>{lt('MainButton_Building', lang, BUILDING_SUB, kioskId)}</span>
                </span>
              </button>
            );
          })}
        </div>
      ) : site.art && lotteIconUrl(site.art) ? (
        <img
          src={lotteIconUrl(site.art)}
          alt=""
          className={low(styles.skyline, styles.skylineLow)}
          draggable={false}
        />
      ) : (
        <div className={`${styles.skyline} ${styles.skylineHold} ${lowReach ? styles.skylineLow : ''}`}>
          {site.buildings[0]} 건물 그림 자리
        </div>
      )}
      <div ref={buildingsRef}>
      {!buildingTiles && !site.trailerFoot && site.buildings.map((b, i) => {
        const pos: CSSProperties = wide
          ? {
              left: BUILDING_CX[i] ?? BUILDING_X[i],
              maxWidth: buildingMaxWidth(i),
              transform: 'translateX(-50%)',
              ...(lowReach ? { top: BUILDING_TOP_LOW } : {}),
            }
          : { left: BUILDING_X[i], ...(lowReach ? { top: BUILDING_TOP_LOW } : {}) };
        return (
          <button
            key={b}
            type="button"
            className={styles.buildingBtn}
            style={pos}
            onClick={() => {
              openBuilding(guideIndexFor(controller.kioskId, b));
              go('building', `건물 안내-${b}`);
            }}
          >
            <span className={styles.buildingLabel}>{buildingLabel(b, i)}</span>
            <span className={styles.buildingChevron}>›</span>
          </button>
        );
      })}
      </div>

      <div className={styles.rail}>
        {lotteIconUrl('nav-left') && (
          <img src={lotteIconUrl('nav-left')} alt="" className={`${styles.railImg} ${styles.railImgBack}`} draggable={false} />
        )}
        {/* "Menu" opens the shared 네비게이션 메뉴 (LotteSideRail does the same on every page). */}
        <NavMenuButton className={styles.railMenu} onClick={() => setMenuOpen(true)} />
        <button
          type="button"
          className={`${styles.railZone} ${styles.railBack}`}
          onClick={() => go('home', '홈')}
          aria-label="뒤로"
        />
      </div>
      <button
        type="button"
        className={`${styles.railBtn} ${styles.railA11y}`}
        onClick={toggleLowReach}
        aria-label="낮은 화면"
        aria-pressed={lowReach}
      >
        {/* Inverted while on (white disc, red ring and figure), as 인사동's ♿ — see LotteSideRail. */}
        <img src={lotteIconUrl(lowReach ? 'rail-a11y-on' : 'rail-a11y')} alt="" draggable={false} />
      </button>
      {/* 음성 안내 (the 롯데 sheet's Text-to-speech_Script) — see lotteVoice.ts. */}
      <LotteVoiceButton className={`${styles.railBtn} ${styles.railVoice}`} />

      <button
        type="button"
        className={low(styles.fillme, styles.fillmeLow)}
        onClick={() => go('fillme', '필미')}
        aria-label={lt('MainButton_SmartHealthCare', lang, FILLME_LABEL)}
      >
        <img
          src={lotteIconUrl('btn-fillme')}
          alt=""
          className={styles.actionImg}
          draggable={false}
        />
      </button>
      <span className={`${styles.actionLabel} ${styles.labelFillme} ${lowReach ? styles.actionLabelLow : ''}`}>
        {lt('MainButton_SmartHealthCare', lang, FILLME_CAPTION)}
      </span>

      <button
        type="button"
        className={low(styles.camera, styles.cameraLow)}
        onClick={() => controller.startPhoto()}
        aria-label="사진촬영"
      >
        <img
          src={lotteIconUrl('btn-camera-a01')}
          alt=""
          className={styles.actionImg}
          draggable={false}
        />
      </button>

      <button
        type="button"
        className={low(styles.restroom, styles.restroomLow)}
        onClick={() => openLotteRestroom(controller)}
        aria-label="화장실"
      >
        <img
          src={restroomIcon}
          alt=""
          className={styles.actionImg}
          draggable={false}
        />
      </button>
      <span className={`${styles.actionLabel} ${styles.labelRestroom} ${lowReach ? styles.actionLabelLow : ''}`}>
        {lt('MainButton_WC', lang, RESTROOM_LABEL)}
      </span>

      <NavMenu open={menuOpen} onClose={() => setMenuOpen(false)} items={menuItems} color={LOTTE_MENU_RED} />

      {weatherOpen && <LotteWeatherPanel lang={lang} onClose={() => setWeatherOpen(false)} />}

      <FloatingKeyboard
        open={searching}
        onKey={applyKey}
        onClose={() => setSearching(false)}
        lang={lang}
        top={frameLow ? SEARCH_ROW_BOTTOM_SCENE_LOW : lowReach ? SEARCH_ROW_BOTTOM_LOW : tileHome ? SEARCH_ROW_BOTTOM_TILES : SEARCH_ROW_BOTTOM}
      />
    </div>
  );
}
