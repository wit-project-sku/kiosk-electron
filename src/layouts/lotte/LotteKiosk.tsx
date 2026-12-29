/**
 * Screen router for the 롯데 venues (W012~W014) — publishing stage: real layouts, sample data
 * (lotteSample.ts and the per-screen lotte*.ts modules). The shared flows are the same ones 제주
 * uses: PhotoWorkflow; FillMe is a recoloured copy in ./fillme.
 *
 * 화면정의서 (2026-11-13): '롯데' 뭐하지 opens 영화 전후 코스; 영화 나눔, 오늘의 사연 and the
 * 건물 단추 (건물 안내) are new. 롯데 미션 (2026-11-16) is on hold until it is decided — its screens
 * (LotteMission.tsx) are kept but not routed.
 */
import { useEffect, type CSSProperties } from 'react';
import { useKioskController } from '@renderer/hooks/useKioskController';
import { useWeatherSync } from '@renderer/hooks/useWeatherSync';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useKioskStore } from '@renderer/store/kioskStore';
import { useShopStore } from '@renderer/store/shopStore';
import { WEB_EMBED_URLS } from '@shared/constants/webEmbeds';
import { KioskArtboard } from '../components/KioskScreenImage';
import { useJejuKeypad } from '@layouts/components/keypad/useJejuKeypad';
import { useJejuVoice } from '@layouts/components/voice/useJejuVoice';
import { PhotoWorkflow } from '../photo/PhotoWorkflow';
import { LotteFillme } from './LotteFillme';
import { LOTTE_MENU_RED, useLotteMenuItems } from './lotteMenu';
import { SiteMenuProvider } from '@layouts/components/navMenu/siteMenu';
import { LotteAbout } from './LotteAbout';
import { LotteBuildingScreen } from './LotteBuildingDetail';
import { LotteCinema } from './LotteCinema';
import { LotteDetail } from './LotteDetail';
import { LotteEvents } from './LotteEvents';
import { LotteHello } from './LotteHello';
import { LotteHome } from './LotteHome';
import { LotteRestroomGuide } from './LotteFloorGuide';
import { LotteLanguage } from './LotteLanguage';
import { LotteListScreen } from './LotteListScreen';
import { LotteMovieCourse } from './LotteMovieCourse';
import { useLotteNav } from './lotteNav';
import { LotteMovieShare } from './LotteMovieShare';
import { ShopSearch } from '@layouts/components/search/ShopSearch';
import { LOTTE_SEARCH } from './lotteSearch';
import { LotteStories } from './LotteStories';
import { LottePageFrame } from './LottePageFrame';
import { WebScreen } from '@layouts/components/web/WebScreen';
import { withLotteFallback } from './lotteFacilities';
import { OnAirTouch } from './onair/OnAirTouch';
import { onAirAct, useOnAirState } from './onair/useOnAirState';
import { LotteStoryHome } from './storyhome/LotteStoryHome';

const PHOTO_THEME = {
  '--photo-accent': '#DA291C',
} as CSSProperties;

export function LotteKiosk(): JSX.Element {
  const controller = useKioskController();
  const menuItems = useLotteMenuItems(controller);
  useWeatherSync();
  // 음성 안내 (the 롯데 sheet's Text-to-speech_Script): 제주's engine on 롯데's lines — see
  // lotteVoice.ts. Off until the 🔊 button or a keypad press turns it on. The keypad hook is
  // inert without the JD-KP100 attached; the voice script's key help assumes one.
  useJejuKeypad(controller);
  useJejuVoice(controller);
  const cur = controller.screen;
  /* 오늘의 사연 메인 화면 시험 — stage builds only; production keeps LotteStories. */
  const stageServer = useKioskStore((s) => s.config.stageServer === true);
  const onAir = useOnAirState();
  /* On Air 시험 모드 (stage builds) lies over the home and ends when the home is left — or re-laid
     for ♿, which its veils do not fit and which has no 홈 button to leave the test by. */
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const awayFromHome = cur !== 'home' || controller.photoActive || lowReach;
  const onAirOn = onAir.phase !== 'off';
  useEffect(() => {
    if (onAirOn && awayFromHome) onAirAct({ type: 'close' });
  }, [onAirOn, awayFromHome]);

  /* The catalogue is the server's (region-keyed, like every kiosk), topped up with the collected
     rows it does not carry yet — see withLotteFallback. Re-applied whenever the store changes. */
  useEffect(() => {
    const fill = (): void => {
      const { shops } = useShopStore.getState();
      const merged = withLotteFallback(shops, controller.kioskId);
      // Not `loaded`: that flag is App's — setting it here would make its load() skip the API.
      if (merged !== shops) useShopStore.setState({ shops: merged });
    };
    fill();
    return useShopStore.subscribe(fill);
  }, [controller.kioskId]);

  /* A 뭐하지 result survives only the trip to one of its rows' 상세 and back (lotteNav). */
  useEffect(() => {
    if (cur !== 'ai_search' && cur !== 'detail') useLotteNav.getState().keepCourse(null);
  }, [cur]);

  const foreground = controller.photoActive ? (
    <div style={{ position: 'absolute', inset: 0, ...PHOTO_THEME }}>
      {/* The rail's "Menu" opens 롯데's 네비게이션 메뉴 from the SiteMenuProvider below. */}
      <PhotoWorkflow />
    </div>
  ) : cur === 'home' ? (
    <LotteHome controller={controller} />
  ) : cur === 'language' ? (
    <LotteLanguage controller={controller} />
  ) : cur === 'ai_search' ? (
    <LotteMovieCourse controller={controller} />
  ) : cur === 'search' ? (
    <ShopSearch controller={controller} site={LOTTE_SEARCH} />
  ) : cur === 'detail' ? (
    <LotteDetail controller={controller} />
  ) : cur === 'eat' || cur === 'shop' || cur === 'help' ? (
    <LotteListScreen screen={cur} controller={controller} />
  ) : cur === 'events' ? (
    <LotteEvents controller={controller} />
  ) : cur === 'cinema' ? (
    <LotteCinema controller={controller} />
  ) : cur === 'movie_share' ? (
    <LotteMovieShare controller={controller} />
  ) : cur === 'stories' ? (
    stageServer ? (
      <LotteStoryHome controller={controller} />
    ) : (
      <LotteStories controller={controller} />
    )
  ) : cur === 'building' ? (
    <LotteBuildingScreen controller={controller} />
  ) : cur === 'fillme' ? (
    <LotteFillme controller={controller} />
  ) : cur === 'about' ? (
    <LotteAbout controller={controller} />
  ) : cur === 'hello' ? (
    <LotteHello controller={controller} />
  ) : cur === 'restroom' ? (
    <LotteRestroomGuide controller={controller} />
  ) : cur === 'market' ? (
    <WebScreen
      controller={controller}
      Frame={LottePageFrame}
      scrollbarColor="#DA291C"
      title="위드마켓"
      subtitleKey="withMarketSubtitle"
      url={WEB_EMBED_URLS.market}
    />
  ) : (
    <LotteHome controller={controller} />
  );

  return (
    <SiteMenuProvider menu={{ items: menuItems, panelColor: LOTTE_MENU_RED }}>
      <KioskArtboard>
        {foreground}
        {onAirOn && !awayFromHome && <OnAirTouch state={onAir} />}
      </KioskArtboard>
    </SiteMenuProvider>
  );
}
