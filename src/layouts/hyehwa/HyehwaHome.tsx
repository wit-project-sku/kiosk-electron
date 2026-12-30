import { useRef } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { getKioskTitle } from '@shared/config/kioskLocations';
import { FloatingKeyboard } from '@layouts/components/keyboard/FloatingKeyboard';
import { useHomeSearch } from '@layouts/components/search/useHomeSearch';
import restroomIcon from '@renderer/assets/icons/common/restroom.png';
import { hyehwaIconUrl } from '@renderer/assets/icons/hyehwa';
import { jejuIconUrl } from '@renderer/assets/icons/jeju';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { useLang } from '@renderer/lib/i18n';
import { useDetailStore } from '@renderer/store/detailStore';
import type { Shop } from '@shared/types/shop';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { mascotNotice } from '@layouts/components/notice/mascotNotice';
import { NoticePanel } from '@layouts/components/notice/NoticePanel';
import { ShopBoard } from '@layouts/components/ShopBoard';
import { useFitText } from '@layouts/components/fitText';
import { SideRail } from '@layouts/components/SideRail';
import { formatDateTime } from '@layouts/components/kioskDate';
import { HYEHWA_PICK, hyehwaShopDetail } from './hyehwaShops';
import {
  FILLME_LABEL,
  GRID_TILES,
  QUICK_CARDS,
  RESTROOM_LABEL,
  hyehwaText,
  tileLabel,
  tileScreenTitle,
} from './hyehwaHomeCopy';
import { HYEHWA_NOTICE } from './hyehwaNotice';
import styles from './HyehwaHome.module.css';
import { ModeBar } from '@layouts/components/ModeBar';
import { barrierFreeTitle } from '@layouts/components/barrierFree';
import { BannerSlot } from '@layouts/components/BannerSlot';
import { HomeSearchRow } from '@layouts/components/search/HomeSearchRow';
import { useNow } from '@layouts/components/useNow';

/** Each quick card's place in the row (its colour and art position). */
const QUICK_CLASS: Record<(typeof QUICK_CARDS)[number]['key'], string | undefined> = {
  MainButton_AI: styles.quickAi,
  MainButton_Play: styles.quickPlay,
  MainButton_Story: styles.quickStories,
};

/** 혜화 has no bundled promo: without server banners the illustration shows, never 인사동's ads. */
const NO_BUNDLED_BANNER: readonly string[] = [];

/** 오늘의 상점 draws from these; 극장 · 숙박 · 도와줘 are not shops to feature. */
const BOARD_CATEGORIES = [HYEHWA_PICK.eat.baseCategory, HYEHWA_PICK.shop.baseCategory];

const RAIL_BACK = hyehwaIconUrl('back-arrow');

/** The search field's foot (`.searchRow` + 182), where the keyboard opens. */
const SEARCH_FOOT = 1318;
const SEARCH_FOOT_LOW = 2117;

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
 * FillMe, the camera and 화장실. The rest are not buttons yet: the screens behind them do not exist. Give an item its handler when its screen is built.
 */
export function HyehwaHome({ controller }: { controller: KioskController }): JSX.Element {
  const { kioskId, navigate, startPhoto } = controller;
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const lang = useLang();
  const now = useNow();
  const setDetail = useDetailStore((s) => s.setItem);
  const banner = useRotatingBanner(NO_BUNDLED_BANNER);

  const text = (key: string, ko: string): string => hyehwaText(key, ko, lang);
  const fillmeLabel = text(FILLME_LABEL.key, FILLME_LABEL.ko);

  const restroomLabel = text(RESTROOM_LABEL.key, RESTROOM_LABEL.ko);

  const search = useHomeSearch(controller);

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
        {...mascotNotice(HYEHWA_NOTICE, lang)}
        wide={wide}
        low={lowReach}
        weather={{ label: '오늘 날씨' }}
      />
      <ShopBoard
        baseCategories={BOARD_CATEGORIES}
        lang={lang}
        now={now}
        low={lowReach}
        onOpen={openShop}
      />

      <HomeSearchRow
        search={search}
        placeholder={text('Search_Placeholder', '혜화에 대해 검색해보세요!')}
        homeIcon={hyehwaIconUrl('home-btn')}
        onLanguage={() => navigate('language', '언어선택')}
        low={lowReach}
      />

      <div className={styles.quickRow} ref={quickRef}>
        {QUICK_CARDS.map((card) => {
          const className = `${styles.quickCard} ${QUICK_CLASS[card.key]}`;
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
            const title = tileScreenTitle(tile);
            const content = (
              <>
                <span className={styles.tileArt}>
                  <Art src={tile.art} />
                </span>
                <span className={styles.tileCaption}>
                  <span className={styles.tileLabel}>{tileLabel(tile, lang)}</span>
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
      <button
        type="button"
        className={`${styles.navItem} ${styles.navCamera}`}
        onClick={startPhoto}
        aria-label="AI 한복 촬영"
      >
        <Art src={hyehwaIconUrl('nav-camera')} />
      </button>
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
      {lowReach && <BannerSlot src={banner} />}

      <SideRail
        backIcon={RAIL_BACK}
        onHome={() => navigate('home', 'Home')}
        onBack={() => navigate('home', 'Back')}
      />

      <FloatingKeyboard
        open={search.typing}
        onKey={search.applyKey}
        onClose={search.closeKeyboard}
        lang={lang}
        top={lowReach ? SEARCH_FOOT_LOW : SEARCH_FOOT}
      />
    </div>
  );
}
