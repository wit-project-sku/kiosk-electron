import { useEffect } from 'react';
import { useKioskController } from '@renderer/hooks/useKioskController';
import { useWeatherSync } from '@renderer/hooks/useWeatherSync';
import { useExchangeSync } from '@renderer/hooks/useExchangeSync';
import { WEB_EMBED_URLS } from '@shared/constants/webEmbeds';
import { DONATION_COMING_SOON } from '@shared/config/donation';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { kdramaAssetUrls } from '@renderer/assets/icons/insadong/kdrama';
import { KioskArtboard } from '../components/KioskScreenImage';
import { PhotoWorkflow } from '../photo/PhotoWorkflow';
import { InsadongHomeRenewal } from './InsadongHomeRenewal';
import { useInsadongMenuItems } from './insadongMenu';
import { SiteMenuProvider } from '@layouts/components/navMenu/siteMenu';
import { InsadongLanguage } from './InsadongLanguage';
import { InsadongAbout } from './InsadongAbout';
import { InsadongListScreen } from './InsadongListScreen';
import { isInsadongList } from './insadongLists';
import { InsadongExchange } from './InsadongExchange';
import { InsadongPalace } from './InsadongPalace';
import { InsadongTransport } from './InsadongTransport';
import { CourseBuilder } from '@layouts/components/course/CourseBuilder';
import { CourseResult } from '@layouts/components/course/CourseResult';
import { INSADONG_COURSE } from './insadongCourse';
import { InsadongAiDetail } from './InsadongAiDetail';
import { InsadongSearch } from './InsadongSearch';
import { InsadongHello } from './InsadongHello';
import { InsadongDetail } from './InsadongDetail';
import { InsadongWebScreen } from './InsadongWebScreen';
import { DonationView } from '@layouts/components/DonationView';
import { InsadongEvents } from './InsadongEvents';
import { InsadongTaxfree } from './InsadongTaxfree';
import { InsadongKdrama } from './InsadongKdrama';
import { InsadongScreen } from './InsadongScreen';
import { BarrierShell } from './barrierFreeChrome';
import { INSADONG_SCREENS } from './screenAssets';
import { WarmLayer } from '@layouts/components/web/WarmLayer';

function readDebugFlag(): boolean {
  try {
    return localStorage.getItem('kioskDebug') === '1';
  } catch {
    return false;
  }
}

function usePreloadScreens(): void {
  useEffect(() => {
    for (const asset of Object.values(INSADONG_SCREENS)) {
      const img = new Image();
      img.src = asset.image;
    }
    // Preload the (large) K-DRAMA promotion images so that page opens instantly.
    for (const url of kdramaAssetUrls) {
      const img = new Image();
      img.src = url;
    }
    // Pre-buffer the K-DRAMA promotion trailer so it plays the instant the page
    // opens (no white flash). The media:// protocol streams from local disk, so
    // preload='auto' warms the browser cache without bundling the 80MB file.
    const promo = document.createElement('video');
    promo.src = 'media://video/insadong/promotion.mp4';
    promo.muted = true;
    promo.preload = 'auto';
    promo.load();
  }, []);
}

/** InsadongWebScreen pages always kept mounted for instant load. */
const WEB_SCREENS = [
  {
    screen: 'market' as const,
    title: '위드마켓',
    url: WEB_EMBED_URLS.market,
    bodyHeight: undefined,
  },
] as const;

type WebScreenKey = (typeof WEB_SCREENS)[number]['screen'];
function isWebScreen(s: string): s is WebScreenKey {
  return s === 'market';
}

export function InsadongKiosk(): JSX.Element {
  const controller = useKioskController();
  const debug = readDebugFlag();
  useWeatherSync();
  useExchangeSync();
  usePreloadScreens();

  const cur = controller.screen;
  const photoActive = controller.photoActive;
  const menuItems = useInsadongMenuItems(controller);

  // The "foreground" slot — null when a pre-warmed web screen is active.
  const foreground = photoActive ? (
    <PhotoWorkflow />
  ) : cur === 'home' ? (
    /* 인사동 리뉴얼 (Figma 7516:63421 / 7574:68827) — W001 북인사마당 · W002 인사동쉼터
       · W003 남인사마당 all draw it. The only per-location difference is the 2nd
       quick card (인사랑 vs 위드마켓), which the renewal reads from `secondTile`,
       and grid slot 10 (지도 ⇄ 기부), which the CMS decides. */
    <InsadongHomeRenewal controller={controller} debug={debug} />
  ) : cur === 'language' ? (
    <InsadongLanguage controller={controller} debug={debug} />
  ) : cur === 'about' ? (
    <InsadongAbout controller={controller} debug={debug} />
  ) : isInsadongList(cur) ? (
    <InsadongListScreen key={cur} screen={cur} controller={controller} />
  ) : cur === 'exchange' ? (
    <InsadongExchange controller={controller} debug={debug} />
  ) : cur === 'palace' ? (
    <InsadongPalace controller={controller} debug={debug} />
  ) : cur === 'transport' ? (
    <InsadongTransport controller={controller} debug={debug} />
  ) : cur === 'map' ? (
    <InsadongTransport controller={controller} debug={debug} initialTab={1} />
  ) : cur === 'ai_search' ? (
    /* 인사동 리뉴얼 7519:74937 (landing) + 76902 / 74960 (커스텀 코스 builder).
       Replaces the pre-renewal questionnaire; one screen holds both steps. */
    <CourseBuilder controller={controller} site={INSADONG_COURSE} />
  ) : cur === 'ai_result' ? (
    /* 인사동 리뉴얼 7519:75267 (76503 is a duplicate of the same frame). */
    <CourseResult controller={controller} site={INSADONG_COURSE} />
  ) : cur === 'search' ? (
    <InsadongSearch controller={controller} />
  ) : cur === 'ai_detail' ? (
    <InsadongAiDetail controller={controller} debug={debug} />
  ) : cur === 'hello' ? (
    <InsadongHello controller={controller} debug={debug} />
  ) : cur === 'kdrama' ? (
    <InsadongKdrama controller={controller} debug={debug} />
  ) : cur === 'detail' ? (
    <InsadongDetail controller={controller} debug={debug} />
  ) : cur === 'events' ? (
    <InsadongEvents controller={controller} />
  ) : isWebScreen(cur) || cur === 'taxfree' || cur === 'donation' ? null : ( // handled by pre-warmed layer below
    <InsadongScreen screen={cur} controller={controller} debug={debug} />
  );

  return (
    <SiteMenuProvider menu={{ items: menuItems }}>
      <KioskArtboard>
        {/* Persistent background — stays mounted across navigation so the page
          background never flashes/blinks while the foreground swaps. */}
        {iconUrl('bg') && (
          <img
            src={iconUrl('bg')}
            alt=""
            draggable={false}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              zIndex: 0,
              pointerEvents: 'none',
            }}
          />
        )}
        {foreground && (
          <BarrierShell screen={photoActive ? 'photo' : cur}>{foreground}</BarrierShell>
        )}

        {/* Always in the DOM: see WarmLayer. */}
        {WEB_SCREENS.map(({ screen, title, url, bodyHeight }) => (
          <WarmLayer key={screen} active={!photoActive && cur === screen}>
            <BarrierShell screen={screen}>
              <InsadongWebScreen
                title={title}
                url={url}
                controller={controller}
                bodyHeight={bodyHeight}
              />
            </BarrierShell>
          </WarmLayer>
        ))}

        {/* InsadongTaxfree has its own internal webview slots. */}
        <WarmLayer active={!photoActive && cur === 'taxfree'}>
          <BarrierShell screen="taxfree">
            <InsadongTaxfree controller={controller} />
          </BarrierShell>
        </WarmLayer>

        {/* Donation web app — fullscreen embed, pre-warmed so it opens instantly.
          zIndex 2 so it covers the kiosk chrome and reads as a native page.
          Every Insadong kiosk draws the 기부 tile since the 4×4 redesign (인사>홈-01
          and -02 both show it), so the only gate left is whether 기부 is live: the
          layer loads the remote page immediately, and while 기부 is 준비중 — i.e.
          unreachable — it would sit there fetching for nothing. */}
        {!DONATION_COMING_SOON && (
          <WarmLayer active={!photoActive && cur === 'donation'} layer={2}>
            <DonationView controller={controller} active={!photoActive && cur === 'donation'} />
          </WarmLayer>
        )}
      </KioskArtboard>
    </SiteMenuProvider>
  );
}
