import { useEffect, useRef, useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { getKioskTitle } from '@shared/config/kioskLocations';
import { SearchIcon } from '@layouts/components/SearchIcon';
import { FloatingKeyboard } from '@layouts/components/keyboard/FloatingKeyboard';
import { searchIconProps } from '@layouts/components/keyboard/searchIcon';
import { useHomeSearch } from '@layouts/components/search/useHomeSearch';
import restroomIcon from '@renderer/assets/icons/common/restroom.png';
import { commonIconUrl } from '@renderer/assets/icons/common';
import { hyehwaIconUrl } from '@renderer/assets/icons/hyehwa';
import { iconUrl as insadongIconUrl } from '@renderer/assets/icons/insadong';
import { jejuIconUrl } from '@renderer/assets/icons/jeju';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { screenTitle, useLang } from '@renderer/lib/i18n';
import { sheetText } from '@renderer/lib/loc';
import { useDetailStore } from '@renderer/store/detailStore';
import type { Shop } from '@shared/types/shop';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { NoticePanel } from '@layouts/components/notice/NoticePanel';
import { ShopBoard } from '@layouts/components/ShopBoard';
import { useFitText } from '@layouts/components/fitText';
import { langCode } from '@layouts/components/langCode';
import { SideRail } from '@layouts/components/SideRail';
import { formatDateTime } from '@layouts/components/kioskDate';
import {
  HYEHWA_LISTS,
  HYEHWA_SIGHTS,
  hyehwaShopDetail,
  isHyehwaList,
  type HyehwaListId,
} from './hyehwaShops';
import styles from './HyehwaHome.module.css';
import { ModeBar } from '@layouts/components/ModeBar';
import { barrierFreeTitle } from '@layouts/components/barrierFree';
import { BannerSlot } from '@layouts/components/BannerSlot';

/** A button's two lines: sheet keys, and the Korean shown while the sheet has no such row. */
interface HomeItem {
  key: string;
  label: string;
  subKey: string;
  sub: string;
}

const item = (key: string, label: string, sub: string, subKey = `${key}_Subtext`): HomeItem => ({
  key,
  label,
  subKey,
  sub,
});

/**
 * The twelve grid tiles. `opens` is the tile's screen; without it the tile is drawn but inert. `art`
 * is its picture: 롯데's for 뭐먹지, 뭐사지 and 오늘의 사연, 인사동's for 숙박안내 and 기부, the
 * common ones for 교통안내 and TAX-FREE, 혜화's own for the rest (2026-12-18).
 */
const GRID_TILES: ReadonlyArray<
  HomeItem & {
    opens?: HyehwaListId | 'about' | 'donation' | 'stories' | 'taxfree';
    art?: string | undefined;
  }
> = [
  {
    ...item('MainButton_ToEat', "'혜화' 뭐먹지", '맛집 추천'),
    opens: 'eat',
    art: lotteIconUrl('home-btn-eat'),
  },
  // The sheets spell this one row with a capital T.
  {
    ...item('MainButton_ToBuy', "'혜화' 뭐사지", '쇼핑 추천', 'MainButton_ToBuy_SubText'),
    opens: 'shop',
    art: lotteIconUrl('home-btn-shop'),
  },
  {
    ...item('MainButton_ToStay', '숙박안내', '혜화 숙소 모음'),
    opens: 'lodging',
    art: insadongIconUrl('renewal-lodging'),
  },
  // 고궁안내 until 2026-12-17.
  {
    ...item('MainButton_Theater', '극장안내', '혜화 공연장 모음'),
    opens: 'theater',
    art: hyehwaIconUrl('tile-theater'),
  },
  {
    ...item('MainButton_Here', '여기는 혜화', '관광지 추천'),
    opens: 'about',
    art: hyehwaIconUrl('tile-here'),
  },
  {
    ...item('MainButton_Greeting', "안녕 '혜화'", "'혜화' 소개"),
    art: hyehwaIconUrl('tile-hello'),
  },
  {
    ...item('MainButton_ToHelp', "도와줘 '혜화'", '편의시설 안내'),
    opens: 'help',
    art: hyehwaIconUrl('tile-help'),
  },
  // 혜화 극장 until 2026-12-17.
  {
    ...item('MainButton_ToGallery', '혜화 미술관', '전시관·미술관 안내'),
    opens: 'museum',
    art: hyehwaIconUrl('tile-museum'),
  },
  {
    // 기부 until 2026-12-21; 오늘의 사연 is the third quick card now.
    ...item('MainButton_Event', '혜화 이벤트', '혜화 행사'),
    art: hyehwaIconUrl('tile-events'),
  },
  {
    ...item('MainButton_Transport', '교통안내', '대중교통'),
    art: commonIconUrl('common-transport'),
  },
  {
    ...item('MainButton_Donation', '기부', '교복 기부'),
    opens: 'donation',
    art: insadongIconUrl('renewal-donation'),
  },
  {
    ...item('MainButton_TaxFree', 'TAX-FREE', '면세 혜택'),
    opens: 'taxfree',
    art: commonIconUrl('common-taxfree'),
  },
];

/** The three quick cards: 뭐하지 (혜화's own robot), 위드마켓 and 오늘의 사연. */
const QUICK_CARDS = [
  {
    ...item('MainButton_AI', "'혜화' 뭐하지", 'AI 검색하기'),
    art: hyehwaIconUrl('card-ai'),
    className: styles.quickAi,
    opens: 'ai_search',
  },
  {
    ...item('MainButton_WITH_Market', '위드마켓', '굿즈 만들기'),
    art: jejuIconUrl('card-market'),
    className: styles.quickMarket,
  },
  {
    // 혜화 이벤트 until 2026-12-21 (now a tile). The card version of 롯데's 사연 art.
    ...item('MainButton_Story', '오늘의 사연', '여러분의 이야기'),
    art: lotteIconUrl('card-story'),
    className: styles.quickStories,
    opens: 'stories',
  },
] as const;

/**
 * The 공지 (2026-12-21): the mascot, a title and two lines. Sheet rows first, so the operators can
 * change them; these until the rows exist. Korean breaks where the 시안 does.
 */
const NOTICE_TITLE = {
  ko: '여기는 혜화',
  en: 'This is Hyehwa',
  ja: 'ここは恵化',
  zh: '这里是惠化',
  vi: 'Đây là Hyehwa',
  th: 'ที่นี่คือฮเยฮวา',
  ru: 'Это Хехва',
  id: 'Ini Hyehwa',
};
const NOTICE_BODY = {
  ko: '혜화의 마스코트 ‘HYEHWA’와 함께\n연극 무대 의상을 입고 주인공이 되어요!',
  en: "Put on a stage costume with Hyehwa's mascot 'HYEHWA' and be the star!",
  ja: '恵化のマスコット「HYEHWA」と一緒に、舞台衣装を着て主人公になろう！',
  zh: '和惠化的吉祥物“HYEHWA”一起，穿上舞台服装，成为主角吧！',
  vi: "Cùng linh vật 'HYEHWA' của Hyehwa, khoác trang phục sân khấu và trở thành nhân vật chính!",
  th: "สวมชุดละครเวทีกับมาสคอต 'HYEHWA' ของฮเยฮวา แล้วมาเป็นตัวเอกกัน!",
  ru: 'Наденьте театральный костюм вместе с талисманом «HYEHWA» и станьте главным героем!',
  id: "Kenakan kostum panggung bersama maskot Hyehwa 'HYEHWA' dan jadilah bintangnya!",
};

/** 혜화 has no bundled promo: without server banners the illustration shows, never 인사동's ads. */
const NO_BUNDLED_BANNER: readonly string[] = [];

/** 오늘의 상점 draws from these; 극장 · 숙박 · 도와줘 are not shops to feature. */
const BOARD_CATEGORIES = [HYEHWA_LISTS.eat.baseCategory, HYEHWA_LISTS.shop.baseCategory];

const RAIL_ICONS = { home: hyehwaIconUrl('home-btn'), back: hyehwaIconUrl('back-arrow') };

/** The search field's foot (`.searchRow` + 182), where the keyboard opens. */
const SEARCH_FOOT = 1318;
const SEARCH_FOOT_LOW = 2117;

const CLOCK_TICK_MS = 30_000;

function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), CLOCK_TICK_MS);
    return () => clearInterval(id);
  }, []);
  return now;
}

function Art({
  src,
  className,
}: {
  src: string | undefined;
  className?: string;
}): JSX.Element | null {
  return src ? <img className={className} src={src} alt="" draggable={false} /> : null;
}

/**
 * 혜화 (W015) home, laid out as 오색시장's (OsanHome): the 공지 card holds the notice, the weather
 * and the 오늘의 상점 board, in 오색시장's style with the 혜화 green as accent (2026-12-17).
 *
 * Live: the side rail (홈 · 뒤로 · ♿), the language button, the search field, 오늘의 상점, the tiles and cards with `opens`,
 * FillMe and 화장실. The rest are not buttons yet: the screens behind them do not exist. Give an item its handler when its screen is built.
 */
export function HyehwaHome({ controller }: { controller: KioskController }): JSX.Element {
  const { kioskId, navigate } = controller;
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const lang = useLang();
  const now = useNow();
  const setDetail = useDetailStore((s) => s.setItem);
  const banner = useRotatingBanner(NO_BUNDLED_BANNER);

  const text = (key: string, ko: string): string => sheetText(key, lang, { ko });
  const fillmeLabel = text('MainButton_SmartHealthCare', '스마트 헬스케어');

  const restroomLabel = text('MainButton_WC', '화장실');

  const { query, typing, openKeyboard, closeKeyboard, applyKey } = useHomeSearch(controller);

  const openShop = (shop: Shop): void => {
    const detail = hyehwaShopDetail(shop, lang, 'home');
    setDetail(detail);
    navigate('detail', `${detail.title} 상세`);
  };

  /* Longer than Korean: the text takes the whole band it has, then shrinks as a group (fitText.ts). */
  const wide = lang !== 'ko';
  const quickRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  useFitText(quickRef, styles.quickCopy, wide, 0.7, `${lang}|${lowReach}`);
  useFitText(gridRef, styles.tileCaption, wide, 0.7, `${lang}|${lowReach}`);

  const homeClass = [styles.home, lowReach && styles.homeLow, wide && styles.homeWide]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={homeClass}>
      <Art className={styles.bgImage} src={hyehwaIconUrl('bg')} />
      {lowReach && <ModeBar title={barrierFreeTitle(lang)} />}
      <header className={styles.header}>
        <div className={styles.brand}>
          <Art className={styles.pin} src={hyehwaIconUrl('location-pin')} />
          <span>{getKioskTitle(kioskId)}</span>
        </div>
        <span className={styles.date}>{formatDateTime(now)}</span>
      </header>

      <NoticePanel
        text={sheetText('Notice_Mascot_Content', lang, NOTICE_BODY)}
        wide={wide}
        low={lowReach}
        className={styles.notice}
        feature={{
          art: hyehwaIconUrl('notice-mascot'),
          title: sheetText('Notice_Mascot_Title', lang, NOTICE_TITLE),
        }}
        weather={{ label: '오늘 날씨' }}
      />
      <ShopBoard
        baseCategories={BOARD_CATEGORIES}
        lang={lang}
        now={now}
        low={lowReach}
        onOpen={openShop}
      />

      <div className={styles.searchRow}>
        <div className={styles.homeBtn}>
          <Art src={hyehwaIconUrl('home-btn')} />
        </div>
        <button type="button" className={styles.searchInput} onClick={openKeyboard}>
          <span className={styles.inputText}>
            {query ? (
              <span className={styles.inputQuery}>{query}</span>
            ) : (
              <span className={styles.inputPlaceholder}>
                {text('Search_Placeholder', '혜화에 대해 검색해보세요!')}
              </span>
            )}
            {typing && <span className={styles.caret} />}
          </span>
          <SearchIcon
            className={styles.searchIcon}
            {...searchIconProps(query, applyKey, openKeyboard)}
          />
        </button>
        <button
          type="button"
          className={styles.krBtn}
          onClick={() => navigate('language', '언어선택')}
          aria-label="언어선택"
        >
          {langCode(lang)}
        </button>
      </div>

      <div className={styles.quickRow} ref={quickRef}>
        {QUICK_CARDS.map((card) => {
          const className = `${styles.quickCard} ${card.className}`;
          const content = (
            <>
              <Art className={styles.quickArt} src={card.art} />
              <span className={styles.quickCopy}>
                <span className={styles.quickTitle}>{text(card.key, card.label)}</span>
                <span className={styles.quickSub}>{text(card.subKey, card.sub)}</span>
              </span>
            </>
          );
          return 'opens' in card ? (
            <button
              key={card.key}
              type="button"
              className={className}
              onClick={() => navigate(card.opens, card.label)}
              data-testid="hyehwa-quick"
            >
              {content}
            </button>
          ) : (
            <div key={card.key} className={className} data-testid="hyehwa-quick">
              {content}
            </div>
          );
        })}
      </div>

      <div className={styles.gridCard}>
        <div className={styles.grid} ref={gridRef}>
          {GRID_TILES.map((tile) => {
            const { opens } = tile;
            const title =
              opens === 'about'
                ? HYEHWA_SIGHTS.title
                : opens && isHyehwaList(opens)
                  ? HYEHWA_LISTS[opens].title
                  : undefined;
            const content = (
              <>
                <span className={styles.tileArt}>
                  <Art src={tile.art} />
                </span>
                <span className={styles.tileCaption}>
                  <span className={styles.tileLabel}>
                    {title ? screenTitle(title, lang) : text(tile.key, tile.label)}
                  </span>
                  <span className={styles.tileSub}>{text(tile.subKey, tile.sub)}</span>
                </span>
              </>
            );
            return opens ? (
              <button
                key={tile.key}
                type="button"
                className={styles.tile}
                onClick={() => navigate(opens, title ?? tile.label)}
                data-testid="hyehwa-tile"
              >
                {content}
              </button>
            ) : (
              <div key={tile.key} className={styles.tile} data-testid="hyehwa-tile">
                {content}
              </div>
            );
          })}
        </div>
      </div>

      {/* 필미 (FillMe) — the same tile and caption as 제주 and 롯데's homes. */}
      <button
        type="button"
        className={`${styles.navItem} ${styles.navFillme}`}
        onClick={() => navigate('fillme', '필미')}
        aria-label={fillmeLabel}
        data-testid="hyehwa-fillme"
      >
        <Art src={jejuIconUrl('btn-fillme')} />
      </button>
      <div className={`${styles.navItem} ${styles.navCamera}`}>
        <Art src={hyehwaIconUrl('nav-camera')} />
      </div>
      <button
        type="button"
        className={`${styles.navItem} ${styles.navRestroom}`}
        onClick={() => navigate('restroom', '화장실')}
        aria-label={restroomLabel}
      >
        <Art src={restroomIcon} />
      </button>
      <div className={`${styles.navLabel} ${styles.navLabelFillme}`}>{fillmeLabel}</div>
      <div className={`${styles.navLabel} ${styles.navLabelRestroom}`}>{restroomLabel}</div>

      {/* As on 오색시장, only ♿ has room for the banner: under the mode bar. */}
      {lowReach && (
        <BannerSlot src={banner} />
      )}

      <SideRail
        icons={RAIL_ICONS}
        onHome={() => navigate('home', 'Home')}
        onBack={() => navigate('home', 'Back')}
      />

      <FloatingKeyboard
        open={typing}
        onKey={applyKey}
        onClose={closeKeyboard}
        lang={lang}
        top={lowReach ? SEARCH_FOOT_LOW : SEARCH_FOOT}
      />
    </div>
  );
}
