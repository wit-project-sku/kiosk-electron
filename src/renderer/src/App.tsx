import { useEffect, useMemo } from 'react';
import { resolveLayout } from '@layouts/index';
import { useBootstrap } from '@renderer/hooks/useBootstrap';
import { useKioskTheme } from '@renderer/hooks/useKioskTheme';
import { useKioskStore } from '@renderer/store/kioskStore';
import { preloadAllImages } from '@renderer/lib/preloadAssets';
import { useShopStore } from '@renderer/store/shopStore';
import { useAttractionStore } from '@renderer/store/attractionStore';
import { useButtonStore } from '@renderer/store/buttonStore';
import { useBannerStore } from '@renderer/store/bannerStore';
import { useBackgroundStore } from '@renderer/store/backgroundStore';
import { useOutfitStore } from '@renderer/store/outfitStore';
import { KioskSwitcher } from '@renderer/components/kiosk/KioskSwitcher';
import { FootfallCounter } from '@renderer/features/footfall/FootfallCounter';
import { isSelfTestWindow } from '@renderer/lib/selfTestMode';
import { SelfTestDriver } from '@renderer/features/selfTest/SelfTestDriver';
import { SelfTestCamera } from '@renderer/features/selfTest/SelfTestCamera';
import { AutoShotCamera } from '@renderer/features/autoShot/AutoShotCamera';

/**
 * Root application shell. Reads kiosk config from synchronously-hydrated store
 * and renders the correct layout instantly — no spinners, no network waits.
 */
export function App(): JSX.Element {
  const layout = useKioskStore((s) => s.config.layout);
  // A fresh PC is no kiosk yet: only the 지점 설정 screen until a site is picked.
  // Re-render the whole tree (no remount, so an open photo session keeps its
  // state) when a sheet sync swaps the translation table. t()/sheetText() read
  // the table with getState(), and most screens subscribe only to the language.
  useKioskStore((s) => s.translations);

  useBootstrap();
  useKioskTheme();
   //just test comment
  // Warm the image cache after first paint so every page is instant thereafter.
  useEffect(() => preloadAllImages(), []);
  // Load the shop catalogue from the SQLite-cached API data, and reload when main
  // signals it refreshed (so first-launch data appears without an app restart).
  useEffect(() => {
    void useShopStore.getState().load();
    const off = window.api.events.onShopsChanged(() => {
      void useShopStore.getState().reload();
    });
    return off;
  }, []);
  // 제주 관광명소, the same way. Loaded for every location rather than gated on
  // the layout: the IPC returns an empty array where the cache was never filled,
  // which costs one round-trip and keeps this block identical to its four
  // neighbours instead of being the one that needs a condition.
  useEffect(() => {
    void useAttractionStore.getState().load();
    const off = window.api.events.onAttractionsChanged(() => {
      void useAttractionStore.getState().reload();
    });
    return off;
  }, []);
  // Load the home button layout from the SQLite-cached API data, and reload when
  // main signals it refreshed (first-launch data appears without an app restart).
  useEffect(() => {
    void useButtonStore.getState().load();
    const off = window.api.events.onButtonsChanged(() => {
      void useButtonStore.getState().reload();
    });
    return off;
  }, []);
  // Load the bottom promo banners from the SQLite-cached API data, and reload
  // when main signals a refresh (first-launch/nightly data without a restart).
  useEffect(() => {
    void useBannerStore.getState().load();
    const off = window.api.events.onBannersChanged(() => {
      void useBannerStore.getState().reload();
    });
    return off;
  }, []);

  // Load the AR 배경 테마 set the same way — the 제주 outfit screen reads it, and
  // loading it here means the plates are already in memory when that step opens.
  useEffect(() => {
    void useBackgroundStore.getState().load();
    const off = window.api.events.onBackgroundsChanged(() => {
      void useBackgroundStore.getState().reload();
    });
    return off;
  }, []);

  // Load the AR 한복 outfit catalogue from SQLite at boot (main refreshes the API
  // on launch + nightly). Pre-warming here means the picker opens instantly
  // instead of waiting for the first IPC round-trip when someone taps AR 한복체험.
  useEffect(() => {
    void useOutfitStore.getState().load();
    const off = window.api.events.onOutfitsChanged(() => {
      void useOutfitStore.getState().reload();
    });
    return off;
  }, []);

  console.log('App.tsx: layout - 1');

  const KioskLayout = useMemo(() => resolveLayout(layout), [layout]);
  const selfTestWindow = useMemo(() => isSelfTestWindow(), []);

  return (
    <>
      <KioskLayout />
      {/* DEV_MODE only (see .env): in-app W001–W005 location switcher. Renders
          null on every normal deployment, so no layout is affected. */}
      <KioskSwitcher />
      {selfTestWindow ? (
        // The boot self-test's invisible copy of this screen: walk the menus, no cameras.
        <SelfTestDriver />
      ) : (
        <>
          {/* 유동인구 — counts people walking past, invisibly. Renders a single
              transparent pixel and nothing else; it yields the camera whenever the
              photo flow needs it (see FootfallService). */}
          <FootfallCounter />
          {/* 자동 촬영 — only 북인사광장·제주국제공항·제주국제여객터미널 (kioskLocations.autoShotDailyMin):
              one transparent pixel; opens the camera only on an idle home screen with
              nobody in front of it (see AutoShotService). */}
          <AutoShotCamera />
          {/* 자동 점검 — the boot self-test's camera / AR frame (see SelfTestService). */}
          <SelfTestCamera />
        </>
      )}
    </>
  );
}
