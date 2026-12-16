import { useEffect, useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { getKioskTitle } from '@shared/config/kioskLocations';
import { SearchIcon } from '@layouts/components/SearchIcon';
import { hyehwaIconUrl } from '@renderer/assets/icons/hyehwa';
import { jejuIconUrl } from '@renderer/assets/icons/jeju';
import { weatherIconName, weatherIconUrl } from '@renderer/assets/weather';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useWeatherStore } from '@renderer/store/weatherStore';
import { InsadongLeftNav } from '../insadong/InsadongLeftNav';
import { barrierFreeTitle } from '../insadong/barrierFree';
import styles from './HyehwaHome.module.css';

/** The twelve grid tiles in 인사동's order. Their art is blank until the 혜화 icons are drawn. */
const GRID_TILES: ReadonlyArray<{ label: string; sub: string }> = [
  { label: "'혜화' 뭐먹지", sub: '맛집 추천' },
  { label: "'혜화' 뭐사지", sub: '쇼핑 추천' },
  { label: '숙박안내', sub: '혜화 숙소 모음' },
  { label: '고궁안내', sub: '한국의 전통 궁' },
  { label: '여기는 혜화', sub: '관광지 추천' },
  { label: "안녕 '혜화'", sub: "'혜화' 소개" },
  { label: "도와줘 '혜화'", sub: '편의시설 안내' },
  // 인사동 미술관's slot: the server files 혜화's venues under `혜화 극장`.
  { label: '혜화 극장', sub: '공연장 안내' },
  { label: '환율', sub: '환율 계산기' },
  { label: '혜화 지도', sub: '혜화 안내' },
  { label: '교통안내', sub: '대중교통' },
  { label: 'TAX-FREE', sub: '면세 혜택' },
];

/** The three quick cards — the same art 인사동's home uses. */
const QUICK_CARDS = [
  { art: 'card-ai', label: "'혜화' 뭐하지", sub: 'AI 검색하기', className: styles.quickAi },
  { art: 'card-market', label: '위드마켓', sub: '마켓 구경하기', className: styles.quickMarket },
  { art: 'card-events', label: '혜화 이벤트', sub: '혜화 행사', className: styles.quickEvents },
] as const;

/** 혜화 has no bundled promo: without server banners the plate stays blank, never 인사동's ads. */
const NO_BUNDLED_BANNER: readonly string[] = [];

const RAIL_ICONS = { home: hyehwaIconUrl('home-btn'), back: hyehwaIconUrl('back-arrow') };

const CLOCK_TICK_MS = 30_000;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** `2026-12-16(Wed)  ㅣ  06:00`, as 인사동's header writes it. */
function formatDateTime(d: Date): string {
  const p2 = (n: number): string => String(n).padStart(2, '0');
  const date = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}(${WEEKDAYS[d.getDay()]})`;
  return `${date}  ㅣ  ${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), CLOCK_TICK_MS);
    return () => clearInterval(id);
  }, []);
  return now;
}

function Art({ src, className }: { src: string | undefined; className?: string }): JSX.Element | null {
  return src ? <img className={className} src={src} alt="" draggable={false} /> : null;
}

/** The kiosk's own weather — main asks for it at W015's coordinates (혜화역). */
function WeatherCard(): JSX.Element {
  const weather = useWeatherStore((s) => s.weather);
  return (
    <div className={styles.weather} data-testid="hyehwa-weather">
      <div className={styles.weatherInner}>
        <span className={styles.temp}>{weather ? `${weather.tempC}˚` : '—'}</span>
        {weather && (
          <Art
            className={styles.weatherGlyph}
            src={weatherIconUrl(weatherIconName(weather.icon, weather.main))}
          />
        )}
      </div>
    </div>
  );
}

/**
 * 혜화 (W015) home, laid out as 인사동's (InsadongHomeRenewal).
 *
 * Only the side rail is live (홈 · 뒤로 · ♿). The rest are not buttons yet: the screens
 * behind them do not exist. Give an item its handler when its screen is built.
 */
export function HyehwaHome({ controller }: { controller: KioskController }): JSX.Element {
  const { kioskId, navigate } = controller;
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const now = useNow();
  const banner = useRotatingBanner(NO_BUNDLED_BANNER);

  return (
    <div className={lowReach ? `${styles.home} ${styles.homeLow}` : styles.home}>
      {lowReach && <div className={styles.modeBar}>{barrierFreeTitle('ko')}</div>}
      <header className={styles.header}>
        <div className={styles.brand}>
          <Art className={styles.pin} src={hyehwaIconUrl('location-pin')} />
          <span>{getKioskTitle(kioskId)}</span>
        </div>
        <span className={styles.date}>{formatDateTime(now)}</span>
      </header>

      <div className={styles.infoCard}>
        <span className={styles.noticeRule} />
        {/* 공지 — left empty on request (2026-12-16) until the venue's copy is written. */}
        <p className={styles.noticeText} data-testid="hyehwa-notice" />
        <WeatherCard />
      </div>

      <div className={styles.searchRow}>
        <div className={styles.homeBtn}>
          <Art src={hyehwaIconUrl('home-btn')} />
        </div>
        <div className={styles.searchInput}>
          <span className={styles.inputPlaceholder}>혜화에 대해 검색해보세요!</span>
          <SearchIcon className={styles.searchIcon} />
        </div>
        <div className={styles.krBtn}>KR</div>
      </div>

      <div className={styles.quickRow}>
        {QUICK_CARDS.map((card) => (
          <div
            key={card.art}
            className={`${styles.quickCard} ${card.className}`}
            data-testid="hyehwa-quick"
          >
            <Art className={styles.quickArt} src={jejuIconUrl(card.art)} />
            <div className={styles.quickCopy}>
              <span className={styles.quickTitle}>{card.label}</span>
              <span className={styles.quickSub}>{card.sub}</span>
            </div>
          </div>
        ))}
      </div>

      <div className={styles.gridCard}>
        <div className={styles.grid}>
          {GRID_TILES.map((tile) => (
            <div key={tile.label} className={styles.tile} data-testid="hyehwa-tile">
              <span className={styles.tileArt} />
              <span className={styles.tileCaption}>
                <span className={styles.tileLabel}>{tile.label}</span>
                <span className={styles.tileSub}>{tile.sub}</span>
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 필미 (FillMe) — the same tile and caption as 제주 and 롯데's homes. */}
      <div className={`${styles.navItem} ${styles.navFillme}`} data-testid="hyehwa-fillme">
        <Art src={jejuIconUrl('btn-fillme')} />
      </div>
      <div className={`${styles.navItem} ${styles.navCamera}`}>
        <Art src={hyehwaIconUrl('nav-camera')} />
      </div>
      <div className={`${styles.navItem} ${styles.navRestroom}`}>
        <Art src={hyehwaIconUrl('nav-restroom')} />
      </div>
      <div className={`${styles.navLabel} ${styles.navLabelFillme}`}>스마트 헬스케어</div>
      <div className={`${styles.navLabel} ${styles.navLabelRestroom}`}>화장실</div>

      <div className={styles.banner}>
        <Art className={styles.bannerImg} src={banner} />
      </div>

      <InsadongLeftNav
        icons={RAIL_ICONS}
        onHome={() => navigate('home', 'Home')}
        onBack={() => navigate('home', 'Back')}
      />
    </div>
  );
}
