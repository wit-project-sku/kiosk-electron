import { useEffect, useMemo, useRef, useState } from 'react';
import type { KioskScreenId, SupportedLanguage } from '@shared/types/kiosk';
import { SearchIcon } from '@layouts/components/SearchIcon';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { trackEvent } from '@renderer/lib/analytics';
import { useLanguageStore } from '@renderer/store/languageStore';
import { useSearchStore } from '@renderer/store/searchStore';
import { useWeatherStore } from '@renderer/store/weatherStore';
import { useWeatherVideo } from '@renderer/hooks/useWeatherVideo';
import { getKioskLocation } from '@shared/config/kioskLocations';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { weatherIconName, weatherIconUrl } from '@renderer/assets/weather';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { useOrderedTiles, type TileKey } from '@renderer/lib/buttonLayout';
import { DONATION_COMING_SOON, withComingSoon } from '@shared/config/donation';
import { t, tExact } from '@renderer/lib/loc';
import { useFitText } from '@layouts/components/fitText';
import { FloatingKeyboard } from './keyboard/FloatingKeyboard';
import { searchIconProps } from './keyboard/searchIcon';
import { HangulComposer } from './keyboard/hangul';
import type { KeyAction } from './keyboard/VirtualKeyboard';
import { InsadongLeftNav } from './InsadongLeftNav';
import styles from './InsadongHome.module.css';

interface HomeTile {
  screen: KioskScreenId;
  label: string;
  icon: string;
}

/**
 * The AI tile is always first — one column wide, like every other tile (the
 * 인사>홈 frames draw a flat 4×4 of 300px tiles; it used to span two).
 */
const AI_TILE: HomeTile = { screen: 'ai_search', label: "'인사' 모하지 (AI검색)", icon: 'ai-search' };

/** Grid slots 2–3. 기부 is on EVERY Insadong kiosk since the 4×4 redesign — both
 *  인사>홈-01 (W001/W002) and 인사>홈-02 (W003) draw it — and the 3rd tile is the
 *  location-specific one (인사랑(준비중) for W001/W002, 위드마켓 for W003; see
 *  getKioskLocation). 지도 keeps slot 12: the two are no longer alternatives. */
const DONATION_TILE: HomeTile = { screen: 'donation', label: '기부', icon: 'donation' };
const MAP_TILE: HomeTile = { screen: 'map', label: '인사동지도', icon: 'map' };

/** Tiles authored between the location tile and 지도 (grid slots 4–11). */
const TILES_BEFORE_SLOT14: HomeTile[] = [
  { screen: 'events', label: '인사동 이벤트', icon: 'events' },
  { screen: 'eat', label: "'인사' 뭐먹지", icon: 'eat' },
  { screen: 'shop', label: "'인사' 뭐사지", icon: 'shop' },
  { screen: 'museum', label: '인사동미술관', icon: 'museum' },
  { screen: 'taxfree', label: 'TAX-FREE', icon: 'taxfree' },
  { screen: 'about', label: '여기는 인사동', icon: 'about' },
  { screen: 'hello', label: "안녕 '인사'", icon: 'hello' },
  { screen: 'help', label: "도와줘 '인사'", icon: 'help' },
];
/** Tiles authored after 지도 (grid slots 13–16). */
const TILES_AFTER_SLOT14: HomeTile[] = [
  { screen: 'exchange', label: '환율', icon: 'exchange' },
  { screen: 'transport', label: '교통안내', icon: 'transport' },
  { screen: 'lodging', label: '숙박안내', icon: 'lodging' },
  { screen: 'palace', label: '고궁안내', icon: 'palace' },
];

/** Home-tile screen id → Localization_Insa key. */
const TILE_LABEL_KEYS: Record<string, string> = {
  ai_search: 'MainButton_AI',
  events: 'MainButton_Event',
  eat: 'MainButton_ToEat',
  shop: 'MainButton_ToBuy',
  museum: 'MainButton_ToGallery',
  taxfree: 'MainButton_TaxFree',
  about: 'MainButton_Here',
  hello: 'MainButton_Greeting',
  help: 'MainButton_ToHelp',
  map: 'MainButton_Map',
  exchange: 'MainButton_Exchange',
  transport: 'MainButton_Transport',
  lodging: 'MainButton_ToStay',
  palace: 'MainButton_Palace',
  restroom: 'MainButton_WC',
  market: 'MainButton_Goods',
  insarang: 'MainButton_Insarang',
  donation: 'MainButton_Donation',
};

/** Join a home tile to its CMS button by screen key (see useOrderedTiles). */
const tileKey = (t: HomeTile): TileKey => ({ screen: t.screen });

type Lang = SupportedLanguage;
type Run = { t: string; b?: boolean };
function pick<T>(map: Partial<Record<Lang, T>>, lang: Lang): T {
  return (map[lang] ?? map.ko ?? (Object.values(map)[0] as T)) as T;
}

/**
 * Parse the sheet-driven `NoticeContent` string into lines of normal/bold runs.
 * Convention (from Localization_Insa): `\n` = line break, `<b>…</b>` = bold.
 * Bold may span a line break, so tokenize across the whole string rather than
 * splitting by line first.
 */
function parseNotice(text: string): Run[][] {
  const lines: Run[][] = [[]];
  let bold = false;
  for (const tok of text.split(/(<b>|<\/b>|\n)/g)) {
    if (tok === '') continue;
    if (tok === '<b>') bold = true;
    else if (tok === '</b>') bold = false;
    else if (tok === '\n') lines.push([]);
    else lines[lines.length - 1]!.push({ t: tok, b: bold });
  }
  return lines;
}

/** Bottom-bar left caption — 스마트관광(준비중), which replaced 프로모션/K-DRAMA on
 *  that bump in the 인사>홈 redesign. Read from the sheet's MainButton_SmartTour
 *  row, whose copy already carries the (준비중) marker in every language, so it
 *  does NOT go through `withComingSoon`. This fallback only covers a kiosk whose
 *  table predates the row. */
const SMART_TOUR_LABEL: Partial<Record<Lang, string>> = {
  ko: '스마트관광(준비중)',
  en: 'Attraction (Preparing)',
  ja: 'スマート観光（準備中）',
  zh: '智慧旅游（准备中）',
  vi: 'Du lịch thông minh',
  th: 'สมาร์ททัวร์',
  ru: 'Достопримечательности (В разработке)',
  id: 'Wisata Pintar',
};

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

/** Language-selector button label per language. Must match the 언어선택 picker
 *  pill codes (LANG_META in InsadongLanguage.tsx): ja → JP, zh → CN. */
const LANG_CODE: Partial<Record<Lang, string>> = {
  ko: 'KR', en: 'EN', ja: 'JP', vi: 'VN', zh: 'CN',
  th: 'TH', ru: 'RU', id: 'ID',
};
const langCode = (lang: Lang): string => LANG_CODE[lang] ?? lang.toUpperCase();

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function formatDate(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}(${WEEKDAYS[d.getDay()]})`;
}

/** A real grid tile: exported Figma illustration (or fallback) + real label. */
function Tile({
  tile,
  label,
  onClick,
  disabled,
  longLang,
}: {
  tile: HomeTile;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  /** lang !== 'ko' — the label gets its band and joins the shared shrink. */
  longLang: boolean;
}): JSX.Element {
  const url = iconUrl(tile.icon);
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
      <span className={`${styles.tileLabel} ${longLang ? styles.tileLabelLong : ''}`}>{label}</span>
    </button>
  );
}

interface InsadongHomeProps {
  controller: KioskController;
  debug?: boolean;
}

/** Insadong home screen — real components + real Figma assets + exact colours. */
export function InsadongHome({ controller }: InsadongHomeProps): JSX.Element {
  const { navigate, startPhoto, kioskId } = controller;
  const weather = useWeatherStore((s) => s.weather);
  const playWeatherVideo = useWeatherVideo();
  const lang = useLanguageStore((s) => s.currentLanguage);
  /* Korean is what the grid pitch and the bottom bar were drawn around; every
     other language runs longer. See "Other languages" at the foot of the CSS.
     (`longLang` is about the COPY, not the tile: every tile is one column now.) */
  const longLang = lang !== 'ko';
  const gridRef = useRef<HTMLDivElement>(null);
  const smartTourRef = useRef<HTMLDivElement>(null);
  const restroomRef = useRef<HTMLButtonElement>(null);

  // Sheet-driven (Localization_Insa): NoticeContent = body, Notice = vertical badge.
  const noticeLines = parseNotice(t('NoticeContent', lang));
  const badge = t('Notice', lang).split('\n').map((s) => s.trim()).filter(Boolean);
  const placeholder = pick(SEARCH_PLACEHOLDER, lang);

  // The 3rd home tile is location-specific (인사랑(준비중) vs 위드마켓); everything
  // else is the same 4×4 on all three kiosks — 기부 and 지도 both ship now.
  const tiles: HomeTile[] = useMemo(
    () => [
      AI_TILE,
      DONATION_TILE,
      // Optional since KADA (W202) has no home grid — every INSADONG-family
      // location still defines it, so this filter never fires here.
      ...(getKioskLocation(kioskId).secondTile ? [getKioskLocation(kioskId).secondTile as HomeTile] : []),
      ...TILES_BEFORE_SLOT14,
      MAP_TILE,
      ...TILES_AFTER_SLOT14,
    ],
    [kioskId],
  );
  /* Re-order the tiles to match the CMS layout (line/position); the 4-column grid
     auto-flows them. Falls back to the authored order when the layout isn't
     cached — see useOrderedTiles.
     NOTE: since the redesign put 기부 AND 지도 on every Insadong kiosk, that
     fallback is what runs today: the CMS still carries only one of the two per
     kiosk (기부 on W003, 지도 on W001/W002), and one unmatched tile drops the whole
     grid to authored order by design. The authored order above IS the Figma
     order, so the grid is correct either way; CMS re-ordering starts working
     again once the missing rows are added. */
  const orderedTiles = useOrderedTiles(kioskId, tiles, tileKey);

  const setSearchQuery = useSearchStore((s) => s.setQuery);
  const composer = useRef(new HangulComposer());
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [now, setNow] = useState(() => new Date());
  // Bottom promo banner rotates every 30 minutes, synced across all screens.
  const banner = useRotatingBanner();

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const submitSearch = (): void => {
    const q = composer.current.value.trim();
    setFocused(false);
    if (q) {
      trackEvent({ name: 'button_clicked', payload: { screen: 'search_submit', query: q, kioskId } });
      setSearchQuery(q);
      navigate('search', '검색');
    }
  };

  const applyKey = (action: KeyAction): void => {
    const c = composer.current;
    switch (action.type) {
      case 'jamo':
        c.inputJamo(action.value);
        break;
      case 'literal':
        c.inputLiteral(action.value);
        break;
      case 'space':
        c.inputLiteral(' ');
        break;
      case 'backspace':
        c.backspace();
        break;
      case 'enter':
        submitSearch();
        return;
    }
    setQuery(c.value);
  };

  const weatherSrc = weather ? weatherIconUrl(weatherIconName(weather.icon, weather.main)) : undefined;
  const cameraSrc = iconUrl('camera');
  /* The three-dome bar the redesign restored — the same `Union` shape the
     한복 선택 screen already uses. (`bottom-bar.png` is the retired variant whose
     left bump was a wide square, sized for the K-DRAMA logo.) */
  const bottomBarSrc = iconUrl('bottom-bar-classic');
  const smartTourLabel = tExact('MainButton_SmartTour', lang) || pick(SMART_TOUR_LABEL, lang);

  /* One factor for the sixteen tile labels, one for the two bottom-bar captions —
     each group keeps a single text size rather than a patchwork. */
  useFitText(gridRef, styles.tileLabel, longLang, 0.7, `${lang}|${orderedTiles.map((tile) => (TILE_LABEL_KEYS[tile.screen] ? t(TILE_LABEL_KEYS[tile.screen] as string, lang) : tile.label)).join('|')}`);
  /* The two captions are fitted apart, not as a set: they sit on their own
     bumps with the camera dome between them, so the long 스마트관광 caption has no
     business shrinking 화장실 with it. */
  useFitText(smartTourRef, styles.navLabel, longLang, 0.55, `${lang}|${smartTourLabel}`);
  useFitText(restroomRef, styles.navLabel, longLang, 0.55,
    `${lang}|${t('MainButton_WC', lang)}`);

  return (
    <>
      {iconUrl('bg') && <img className={styles.bgImage} src={iconUrl('bg')} alt="" draggable={false} />}
      <div className={styles.home}>
        <div className={styles.topBlock}>
        <header className={styles.header}>
          <div className={styles.brand}>
            {iconUrl('location-pin') && (
              <img className={styles.pin} src={iconUrl('location-pin')} alt="" draggable={false} />
            )}
            <span>INSADONG</span>
          </div>
          <span className={styles.date}>{formatDate(now)}</span>
        </header>

        <div className={styles.infoRow}>
          <div className={styles.notice}>
            <span className={styles.noticeBadge}>
              {badge.map((ch, i) => (
                <span key={i}>{ch}</span>
              ))}
            </span>
            <span className={styles.noticeDivider} />
            <p className={styles.noticeText}>
              {noticeLines.map((line, i) => (
                <span key={i} className={styles.noticeLine}>
                  {line.map((run, j) => (
                    <span key={j} className={run.b ? styles.noticeBold : undefined}>
                      {run.t}
                    </span>
                  ))}
                </span>
              ))}
            </p>
          </div>
          <button
            type="button"
            className={styles.weather}
            onClick={playWeatherVideo}
            aria-label="오늘 날씨 영상"
          >
            {weatherSrc && <img className={styles.weatherGlyph} src={weatherSrc} alt="" draggable={false} />}
            <span className={styles.temp}>{weather ? `${weather.tempC}°` : '—'}</span>
          </button>
        </div>
        </div>

        <div className={styles.content}>
        <div className={styles.searchRow}>
          <button type="button" className={styles.homeBtn} aria-label="홈">
            {iconUrl('home-btn') && <img src={iconUrl('home-btn')} alt="" draggable={false} />}
          </button>
          <button type="button" className={styles.searchInput} onClick={() => setFocused(true)}>
            <span className={styles.inputTextWrap}>
              {query ? (
                <span className={styles.inputText}>{query}</span>
              ) : (
                <span className={styles.inputPlaceholder}>{placeholder}</span>
              )}
              {focused && <span className={styles.caret} />}
            </span>
            <SearchIcon className={styles.searchIcon} {...searchIconProps(query, applyKey, () => setFocused(true))} />
          </button>
          <button type="button" className={styles.krBtn} onClick={() => navigate('language', '언어선택')}>
            {langCode(lang)}
          </button>
        </div>


        <div ref={gridRef} className={styles.grid}>
          {orderedTiles.map((tile) => {
            const key = TILE_LABEL_KEYS[tile.screen];
            // 인사랑(준비중) and — while soft-launching — 기부(준비중) are not ready:
            // they look normal (same slot + colour) but do nothing on tap.
            const donationSoon = tile.screen === 'donation' && DONATION_COMING_SOON;
            const comingSoon = tile.screen === 'insarang' || donationSoon;
            const base = key ? t(key, lang) : tile.label;
            const label = donationSoon ? withComingSoon(base, lang) : base;
            return (
              <Tile
                key={tile.screen}
                tile={tile}
                label={label}
                disabled={comingSoon}
                longLang={longLang}
                onClick={() => navigate(tile.screen, tile.label)}
              />
            );
          })}
        </div>
        </div>

        <div className={styles.bottomRow}>
          {bottomBarSrc && <img className={styles.bottomBarBg} src={bottomBarSrc} alt="" draggable={false} />}
          {/* 스마트관광 준비중: keeps its full colour, but is not tappable. */}
          <div ref={smartTourRef} className={`${styles.smartTourItem} ${styles.navSoon}`} aria-disabled="true">
            <span className={styles.navIcon}>{iconUrl('smart-tour') && <img src={iconUrl('smart-tour')} alt="" draggable={false} />}</span>
            <span className={`${styles.navLabel} ${longLang ? styles.navLabelLong : ''}`}>{smartTourLabel}</span>
          </div>
          <button type="button" className={styles.cameraBtn} onClick={startPhoto} aria-label="AI 한복 촬영">
            {cameraSrc && <img src={cameraSrc} alt="" draggable={false} />}
          </button>
          <button ref={restroomRef} type="button" className={styles.restroomItem} onClick={() => navigate('restroom', '화장실')}>
            <span className={styles.navIcon}>{iconUrl('restroom') && <img src={iconUrl('restroom')} alt="" draggable={false} />}</span>
            <span className={`${styles.navLabel} ${longLang ? styles.navLabelLong : ''}`}>{t('MainButton_WC', lang)}</span>
          </button>
        </div>

        {banner && (
          <button type="button" className={styles.banner} onClick={startPhoto} aria-label="가상 한복 체험">
            <img src={banner} className={styles.bannerImg} alt="" draggable={false} />
          </button>
        )}
      </div>

      <InsadongLeftNav
        onHome={() => navigate('home', 'Home')}
        onBack={() => navigate('home', 'Back')}
      />

      <FloatingKeyboard open={focused} onKey={applyKey} onClose={() => setFocused(false)} lang={lang} />
    </>
  );
}
