/**
 * Screen router for 제주공항 (W008).
 *
 * Structure mirrors OsanKiosk/HwaseongKiosk so the Jeju screens can be filled in
 * one at a time: add a `cur === '<screen>'` branch as each Figma frame is built,
 * and everything still unbuilt falls through to the JejuScreen scaffold.
 *
 * The shared flows are already wired and need no Jeju-specific code:
 *  - PhotoWorkflow (한복/사진) — themed via CSS vars, see PHOTO_THEME below and
 *    photoChrome.tsx for the per-layout header/icon resolution.
 *  - DonationView (기부) — W008 has hasDonation; native screens or the web app (DONATION_NATIVE).
 */
import { useCallback, useState, type CSSProperties } from 'react';
import type { KioskScreenId } from '@shared/types/kiosk';
import { useKioskController } from '@renderer/hooks/useKioskController';
import { useWeatherSync } from '@renderer/hooks/useWeatherSync';
import { useFlightSync } from '@renderer/hooks/useFlightSync';
import { useSailingSync } from '@renderer/hooks/useSailingSync';
import { useExchangeSync } from '@renderer/hooks/useExchangeSync';
import { WEB_EMBED_URLS } from '@shared/constants/webEmbeds';
import { DONATION_COMING_SOON } from '@shared/config/donation';
import { useHasDonationTile } from '@renderer/lib/buttonLayout';
import type { UiTextKey } from '@renderer/lib/uiText';
import { KioskArtboard } from '../components/KioskScreenImage';
import { DonationView } from '../components/DonationView';
import { PhotoWorkflow } from '../photo/PhotoWorkflow';
import { JejuAiSearch } from './JejuAiSearch';
import { JejuAiResult } from './JejuAiResult';
import { JejuAiDetail } from './JejuAiDetail';
import { JejuHome } from './JejuHome';
import { JejuLanguage } from './JejuLanguage';
import { JejuScreen } from './JejuScreen';
import { ShopSearch } from '@layouts/components/search/ShopSearch';
import { JEJU_SEARCH } from './jejuSearch';
import { JejuDetail } from './JejuDetail';
import { JejuListScreen } from './JejuListScreen';
import { JejuTaxFree } from './JejuTaxFree';
import { JejuAbout } from './JejuAbout';
import { JejuHeritage } from './JejuHeritage';
import { JejuGeomun } from './JejuGeomun';
import { JejuHello } from './JejuHello';
import { JejuHelp } from './JejuHelp';
import { JejuLocalpay } from './JejuLocalpay';
import { WebScreen, type EmbedTab } from '@layouts/components/web/WebScreen';
import { JejuPageFrame } from './JejuPageFrame';
import { JEJU_QURANG_LABEL, TAMNAO_LABEL } from './jejuEmbedLabels';
import { JejuEvents } from './JejuEvents';
import { JejuFlights } from './JejuFlights';
import { JejuCruise } from './JejuCruise';
import { JejuExchange } from './JejuExchange';
import { JejuRentcar } from './JejuRentcar';
import { JejuFillme } from './JejuFillme';
import { useJejuKeypad } from '@layouts/components/keypad/useJejuKeypad';
import { useJejuVoice } from '@layouts/components/voice/useJejuVoice';
import maintenanceUrl from '@renderer/assets/icons/jeju/maintenance.jpg';
import { MAINTENANCE_KIOSKS, readMaintenanceLifted, useMultiTap, writeMaintenanceLifted } from './maintenance';

/** The 시스템 점검 notice art — icons/제주_운항정보=도착.png scaled to the 2160×3840 canvas. */
const MAINTENANCE_STYLE: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
};

/** The notice's hidden switch: the small plane in the sky of the art (x588–679,
 *  y764–805 on the 2160×3840 canvas), padded a little for a mouse. Move it with the
 *  art if the image changes. */
const MAINTENANCE_SWITCH_STYLE: CSSProperties = {
  position: 'absolute',
  left: 558,
  top: 734,
  width: 151,
  height: 101,
};

/** Theme the shared AR 한복 photo workflow with the 제주 orange (#ff7f0f, the
 *  Figma `[제주] main 01` token). photoChrome.tsx resolves Jeju's icons, header
 *  and banner, so the flow wears 제주 chrome throughout. */
const PHOTO_THEME = {
  '--photo-accent': '#ff7f0f',
  '--photo-accent-soft': '#f5f1ef',
  '--photo-tint': '#fdf4ec',
  '--photo-accent-alt': '#616161',
} as CSSProperties;

/**
 * Pre-warmed web screens — the same treatment 위드마켓 gets on Insadong and Osan.
 *
 * Each <webview> guest is a separate process that has to boot, fetch and paint
 * its site from scratch. Mounting one only when its screen is current means the
 * visitor taps the tile and stares at an empty panel while that happens; the
 * other kiosks keep it in the DOM from boot so the site is already painted when
 * they arrive. Three guests run here (witteria + tamnao + jejuqrang — the last
 * two are the tabs of one screen, and both stay mounted so switching tabs does
 * not restart a guest), all idle after load.
 */
interface JejuWeb {
  screen: Extract<KioskScreenId, 'market' | 'tamnao' | 'jejuqrang'>;
  url: string;
  /** Header title id — JejuHeader localizes it (see i18n TITLE_KEYS). */
  title: string;
  /** Omit to let the sheet supply it, or hide the row when it has none. */
  /** Description from uiText, in all eight languages — see WebScreen. */
  subtitleKey?: UiTextKey;
  subtitleColor?: string;
  subtitleStar?: boolean;
  /** 탐나오&제주큐랑 only — the QR row + that frame's panel metrics. */
  showMobileQr?: boolean;
  /** Several sites behind a tab row — see WebScreen's `tabs`. */
  tabs?: readonly EmbedTab[];
  /** Off for a frame whose content runs past the banner at y3267. */
  showBanner?: boolean;
}

const WEB_SCREENS: readonly JejuWeb[] = [
  {
    screen: 'market',
    url: WEB_EMBED_URLS.market,
    // 제주's own chrome for this screen — Figma 6050:149556 titles it "WIT Store"
    // with the store's brown subtitle and no ★, unlike Insadong/Osan's 위드마켓.
    title: 'WIT Store',
    // No sheet row for this line, so it is uiText's withMarketSubtitle — the
    // same sentence in all eight languages. It was a Korean literal, which every
    // visitor read in Korean.
    subtitleKey: 'withMarketSubtitle',
    subtitleColor: '#8b7355',
    subtitleStar: false,
  },
  {
    // 탐나오&제주큐랑 — the same treatment WIT Store gets: the live sites in a
    // <webview> under 제주's own header/nav. 6493:118287 turned what was one
    // 탐나오 page into a two-tab one, so the header title is the pair and the
    // tile still opens on 탐나오. No subtitle is passed: neither site has a
    // SubHeader_* row in Localization_Jeju, and JejuHeader falls back to the
    // frame's own 페이지 설명문 placeholder, which is what 6493:118287 draws.
    screen: 'tamnao',
    url: WEB_EMBED_URLS.tamnao,
    title: '탐나오&제주큐랑',
    tabs: [
      { id: 'tamnao', labelKey: 'Tamnao_Tab', label: TAMNAO_LABEL, url: WEB_EMBED_URLS.tamnao },
      { id: 'jejuqrang', labelKey: 'JejuQurang_Tab', label: JEJU_QURANG_LABEL, url: WEB_EMBED_URLS.jejuqrang },
    ],
    // 6516:71785 hangs a "모바일에서 확인하기" QR under the panel so a visitor
    // can carry the site away on their phone. WIT Store's frame has no such row.
    showMobileQr: true,
    // The panel (973 + 2291) and that QR row end at y3592, so there is no room
    // left for the y3267 banner — and 6493:118287 draws none.
    showBanner: false,
  },
];

/**
 * 제주공항 W008 (2026-10-29) and 여객터미널 W009: 탐나오 and 제주큐랑 are two home
 * buttons now, so each opens its OWN page — the site alone, no tab row. Same
 * chrome as the two-tab page (the QR row hands over whichever site is showing);
 * the panel takes the tab row's band (see WebScreen's single-site metrics).
 * W011 keeps the two-tab page above.
 */
const WEB_SCREENS_SPLIT: readonly JejuWeb[] = WEB_SCREENS.flatMap((web): JejuWeb[] =>
  web.screen === 'tamnao'
    ? [
        { ...web, title: '탐나오', tabs: undefined },
        {
          ...web,
          screen: 'jejuqrang',
          url: WEB_EMBED_URLS.jejuqrang,
          title: '제주큐랑',
          subtitleKey: 'jejuQurangSubtitle',
          tabs: undefined,
        },
      ]
    : [web],
);

/** Which pages a 제주 kiosk keeps warm. Mirrors JejuHome's grid choice: the
 *  airport layout is the default (a test rig previewing 제주 gets it too), and
 *  only W011 — whose home still draws the 탐나오·제주큐랑 tile — keeps the
 *  two-tab page. */
const webScreensFor = (kioskId: string): readonly JejuWeb[] =>
  kioskId === 'W011' ? WEB_SCREENS : WEB_SCREENS_SPLIT;

type WebScreenKey = JejuWeb['screen'];

function isWebScreen(s: string): s is WebScreenKey {
  return s === 'market' || s === 'tamnao' || s === 'jejuqrang';
}

export function JejuKiosk(): JSX.Element {
  const controller = useKioskController();
  useWeatherSync();
  useFlightSync();
  useSailingSync();
  useExchangeSync();
  const hasDonation = useHasDonationTile(controller.kioskId);
  // 배리어프리 키패드 (JD-KP100) — arrow/OK/back control of every 제주 screen.
  // 제주 only: no other venue has the hardware. See the hook's header.
  useJejuKeypad(controller);

  const [maintenanceLifted, setMaintenanceLifted] = useState(() =>
    readMaintenanceLifted(controller.kioskId),
  );
  const maintenanceKiosk = MAINTENANCE_KIOSKS.has(controller.kioskId);
  // 음성 안내 — off until the keypad turns it on. See voice/useJejuVoice.
  useJejuVoice(controller, !maintenanceKiosk || maintenanceLifted);
  // Five quick mouse clicks flip between the notice and the app — the small plane
  // in the home screen's top bar and the one in the notice's art (maintenance.ts).
  const toggleMaintenance = useCallback(() => {
    setMaintenanceLifted((lifted) => {
      writeMaintenanceLifted(!lifted);
      return !lifted;
    });
  }, []);
  const onMaintenanceSwitchTap = useMultiTap(toggleMaintenance);

  const cur = controller.screen;

  // Under system maintenance the whole screen is the 점검 중 notice and nothing
  // behind it can be reached by a visitor (touch or keypad). Staff switch it off
  // with five quick MOUSE clicks on the plane in the art and back on the same way
  // from the plane in the home screen's top bar (maintenance.ts).
  // Only that plane listens, and only to a mouse.
  if (maintenanceKiosk && !maintenanceLifted) {
    return (
      <KioskArtboard>
        <img src={maintenanceUrl} alt="" draggable={false} style={MAINTENANCE_STYLE} />
        <div style={MAINTENANCE_SWITCH_STYLE} onPointerUp={onMaintenanceSwitchTap} />
      </KioskArtboard>
    );
  }

  const foreground = controller.photoActive ? (
    <div style={{ position: 'absolute', inset: 0, ...PHOTO_THEME }}>
      <PhotoWorkflow />
    </div>
  ) : cur === 'home' ? (
    <JejuHome
      controller={controller}
      onPlaneTap={maintenanceKiosk ? onMaintenanceSwitchTap : undefined}
    />
  ) : cur === 'language' ? (
    <JejuLanguage controller={controller} />
  ) : cur === 'ai_search' ? (
    <JejuAiSearch controller={controller} />
  ) : cur === 'ai_result' ? (
    <JejuAiResult controller={controller} />
  ) : cur === 'ai_detail' ? (
    <JejuAiDetail controller={controller} />
  ) : cur === 'search' ? (
    <ShopSearch controller={controller} site={JEJU_SEARCH} />
  ) : cur === 'detail' ? (
    <JejuDetail controller={controller} />
  ) : cur === 'eat' || cur === 'shop' || cur === 'lodging' ? (
    <JejuListScreen screen={cur} controller={controller} />
  ) : cur === 'events' ? (
    <JejuEvents controller={controller} />
  ) : cur === 'flights' ? (
    <JejuFlights controller={controller} />
  ) : cur === 'cruise' ? (
    // 여객터미널 W009's ferry board. Reachable only there — W008's home draws
    // 렌트카 in the slot that navigates here.
    <JejuCruise controller={controller} />
  ) : cur === 'exchange' ? (
    <JejuExchange controller={controller} />
  ) : cur === 'rentcar' ? (
    <JejuRentcar controller={controller} />
  ) : cur === 'fillme' ? (
    // AI 손톱 건강분석 — the home screen's 필미 button. Its own camera
    // (a USB nail camera), separate from 사진촬영's; see layouts/fillme.
    <JejuFillme controller={controller} />
  ) : cur === 'taxfree' ? (
    <JejuTaxFree controller={controller} />
  ) : cur === 'about' ? (
    <JejuAbout controller={controller} />
  ) : cur === 'heritage' ? (
    // W011's 제주세계유산 home tile (6792:126444) → 제주 유네스코 유산.
    <JejuHeritage controller={controller} />
  ) : cur === 'geomun' ? (
    // W011's 거문오름 예약 home tile → 소개/안내 tabs (6935:69555 / 69554).
    <JejuGeomun controller={controller} />
  ) : cur === 'hello' ? (
    <JejuHello controller={controller} />
  ) : cur === 'help' || cur === 'restroom' ? (
    // 화장실 is always the lead chip when the sheet lists it. The home 화장실
    // button still passes it explicitly so a future reorder cannot leave that
    // shortcut on a different chip; plain 도와줘 falls through to CATEGORIES[0].
    <JejuHelp
      controller={controller}
      initialCategory={cur === 'restroom' ? '화장실' : undefined}
    />
  ) : cur === 'localpay' ? (
    <JejuLocalpay controller={controller} />
  ) : // WIT Store · 탐나오 · 기부 all render from the pre-warmed layers below, so
  // the foreground deliberately draws nothing for them.
  isWebScreen(cur) || cur === 'donation' ? null : (
    <JejuScreen screen={cur} controller={controller} />
  );

  // No background is painted here: 제주 uses a DIFFERENT one per screen — the home
  // screen's flat cream `bg`, and `bg-page` (an illustration at 70% over white)
  // on every sub-page. Each screen owns its own, so nothing paints a background
  // that the next layer immediately covers.
  return (
    <KioskArtboard>
      {foreground}

      {/*
        Always in the DOM so the webview guest process stays alive and the site
        is loaded before the visitor navigates here.

        Inactive screens collapse to 0×0 + overflow:hidden rather than
        `visibility: hidden` — Electron <webview> paints at the OS compositor
        level and BLEEDS THROUGH CSS visibility on its parent, so a hidden one
        would sit on top of the home screen. Same reason Insadong and Osan do it
        this way.
      */}
      {webScreensFor(controller.kioskId).map((web) => {
        const active = !controller.photoActive && cur === web.screen;
        return (
          <div
            key={web.screen}
            // Collapsed to 0×0 but still laid out, so this layer's own header
            // and tab row keep real rects that the keypad's spatial search
            // would otherwise treat as landing spots on a screen the visitor
            // cannot see. See spatialNav's collectTargets.
            data-keypad-inert={active ? undefined : ''}
            style={
              active
                ? { position: 'absolute', inset: 0, zIndex: 1 }
                : {
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: 0,
                    height: 0,
                    overflow: 'hidden',
                    pointerEvents: 'none',
                    zIndex: 0,
                  }
            }
          >
            <WebScreen
              controller={controller}
              Frame={JejuPageFrame}
              scrollbarColor="#ff7f0f"
              title={web.title}
              subtitleKey={web.subtitleKey}
              subtitleColor={web.subtitleColor}
              subtitleStar={web.subtitleStar}
              url={web.url}
              showMobileQr={web.showMobileQr}
              tabs={web.tabs}
              showBanner={web.showBanner}
            />
          </div>
        );
      })}

      {/*
        기부 — the same pre-warmed layer, and for the same reason. It used to be
        mounted inline the moment `cur === 'donation'`, so the guest process was
        booting, fetching and painting the remote app WHILE the visitor watched:
        that is the flash. Insadong and Osan have always kept it mounted from
        boot, which is why 기부 opens smoothly there and only here it did not.

        zIndex 2 (not 1) so it covers the kiosk chrome and reads as a native page.
        Mounted only where 기부 exists and is live — the layer loads the remote
        page immediately, so on a kiosk without the tile it would fetch for
        nothing.
      */}
      {hasDonation &&
        !DONATION_COMING_SOON &&
        (() => {
          const active = !controller.photoActive && cur === 'donation';
          return (
            <div
              // Same reason as the web layers above — see that comment.
              data-keypad-inert={active ? undefined : ''}
              style={
                active
                  ? { position: 'absolute', inset: 0, zIndex: 2 }
                  : {
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: 0,
                      height: 0,
                      overflow: 'hidden',
                      pointerEvents: 'none',
                      zIndex: 0,
                    }
              }
            >
              <DonationView controller={controller} active={active} />
            </div>
          );
        })()}
    </KioskArtboard>
  );
}
