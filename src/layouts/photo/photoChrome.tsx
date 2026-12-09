import type { ComponentType, CSSProperties } from 'react';
import {
  getKioskLocation,
  isInsadongLayout,
  isJejuLayout,
  isKadaLayout,
  usesGestureCapture,
} from '@shared/config/kioskLocations';
import { useKioskStore } from '@renderer/store/kioskStore';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { osanIconUrl } from '@renderer/assets/icons/osan';
import { hwaseongIconUrl } from '@renderer/assets/icons/hwaseong';
import { jejuIconUrl } from '@renderer/assets/icons/jeju';
import { kadaIconUrl } from '@renderer/assets/icons/kada';
import { InsadongHeader } from '@layouts/insadong/InsadongHeader';
import { OsanHeader } from '@layouts/osan/OsanHeader';
import { HwaseongHeader } from '@layouts/hwaseong/HwaseongHeader';
import { JejuHeader } from '@layouts/jeju/JejuHeader';
import { LotteHeader } from '../lotte/LotteHeader';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import { KadaHeader } from '@layouts/kada/KadaHeader';

/** Header props common to every location header used by the photo workflow. */
export interface PhotoHeaderProps {
  title: string;
  onHome: () => void;
  onBack?: () => void;
  subtitle?: string;
  /**
   * Drop the description row under the title. Honoured by JejuHeader (its header otherwise resolves a subtitle from the
   * sheet (or a generic fallback) even when none is passed, which is what the
   * AR 한복체험 page uses this to switch off) and by OsanHeader / HwaseongHeader.
   * The 인사동 header draws a subtitle only when one is explicitly given.
   */
  subtitleHidden?: boolean;
  /**
   * Grey out 홈/뒤로 and stop them responding.
   *
   * Every location's header honours this (인사동 / 오산 / 화성 since 2026-10-16,
   * when 틀린그림찾기 went standalone there): the photo wait must not be walked
   * away from — the game runs over a photo that is already generating.
   */
  navDisabled?: boolean;
}

export interface PhotoChrome {
  isOsan: boolean;
  isHwaseong: boolean;
  /** 제주 replaces the whole outfit-selection step — see JejuHanbokSelect. */
  isJeju: boolean;
  isLotte: boolean;
  /** 인사동 W001–W003 (both INSADONG and NAM_INSADONG layouts). */
  isInsadong: boolean;
  /** KADA (W202) — the venue's K-CULTURE CHALLENGE entry into this same flow. */
  isKada: boolean;
  /** Icon resolver for the active location (falls back to insadong). */
  icon: (name: string) => string | undefined;
  /** Mark for a pressed rail toggle whose art has no 'on' twin (롯데: its rail's red ring). */
  railOnStyle: CSSProperties | undefined;
  /** Location-correct content header (OSAEK MARKET / INSADONG / HWASEONG SA). */
  Header: ComponentType<PhotoHeaderProps>;
  /** Title for the outfit/capture page — Figma differs per location. */
  photoTitle: string;
  /** Single promo banner for this location (undefined → insadong rotates its set). */
  banner: string | undefined;

  /* ── Photo-flow capabilities ──────────────────────────────────────────
     These three used to be spelled `isJeju` at each call site in
     PhotoWorkflow. They are separate NAMED capabilities now because 인사동
     adopted the same three together (2026-09-28) and a fourth location may
     well want one without the others — `isJeju` as a stand-in for "has the
     rich flow" stopped being true the moment a second location had it.

     They travel as a set for a reason: see `gestureCapture`. */

  /**
   * Draw the rich outfit picker (JejuHanbokSelect) instead of the legacy
   * HanbokSelect. API-driven throughout — tabs come from
   * `/api/outfits/categories` and cards from `/api/outfits`, both already
   * filtered by kioskId — so it renders the HOST location's catalogue, not
   * 제주's. 인사동 has 7 categories / 72 outfits and no `jeju` category, which
   * simply leaves the background-theme tab unbuilt.
   */
  richOutfit: boolean;
  /**
   * Hand the capture trigger to the visitor's open palm rather than starting
   * the countdown on a timer.
   *
   * ★ Requires `richOutfit`. This went fleet-wide once before (2026-08-24 →
   * 08-26) and was pulled back precisely because the legacy camera screen
   * draws no palm/fist chips: the gate then reads as a silent ~30s stall until
   * the fallback timer fires. Never set this without the screen that explains
   * it.
   */
  gestureCapture: boolean;
  /** Fill the AI wait with the 게임존 instead of a static popup. */
  waitingGames: boolean;
  /**
   * Whether the wait offers the camera games as well as 틀린그림찾기.
   * Off: the jump game (`jeju-run`) is not shown, and the wait opens straight
   * into the find-difference board.
   */
  motionGames: boolean;
}

/**
 * The shared photo (AI 한복) workflow must adopt the host kiosk's chrome —
 * background, header wordmark and nav icons — not insadong's. This resolves the
 * right assets/header from the active kiosk layout. Osan/Hwaseong reuse insadong's
 * hanbok CONTENT (outfit images) but their own THEME (bg/header/icons/colours).
 */
/**
 * Photo-flow icon name → the 제주 asset that actually carries that art.
 *
 * The rail asks for insadong's names (`home-btn` / `back-arrow`), 제주 ships
 * neither, and the resolver below falls through to insadong — which draws its
 * home button as a SOLID #fe6c50 coral disc. Beside 제주's own ♿ button in
 * #ff7f0f, the rail read as one button in the wrong brand colour.
 *
 * 제주 does have the pair, under the names its header uses: hdr-home.svg is
 * filled #FF7F0F and hdr-back.svg is the white outline twin. Aliasing here fixes
 * every photo screen that draws the rail, not just the one it was noticed on,
 * and leaves the other locations untouched.
 */
const JEJU_PHOTO_ICON_ALIASES: Record<string, string> = {
  'home-btn': 'hdr-home',
  'back-arrow': 'hdr-back',
};

/** The 롯데 rail's 'on' mark (LotteSideRail.module.css `.on`). */
const LOTTE_RAIL_ON: CSSProperties = { borderRadius: '50%', boxShadow: '0 0 0 6px rgba(218, 41, 28, 0.35)' };

export function usePhotoChrome(): PhotoChrome {
  const kioskId = useKioskStore((s) => s.config.kioskId);
  const layout = getKioskLocation(kioskId).layout;
  const isOsan = layout === 'OSAN';
  const isHwaseong = layout === 'HWASEONG';
  const isJeju = isJejuLayout(layout);
  const isKada = isKadaLayout(layout);
  const isInsadong = isInsadongLayout(layout);
  /* 롯데's promo, as its home draws it (LotteHome `promo`): the server's banners for this region,
     else the bundled stand-in. Asked on every layout — a hook cannot be conditional — and used on 롯데's. */
  const lottePromo = useRotatingBanner(lotteIconUrl('banner-page'));
  const isLotte = layout === 'LOTTE';

  const icon = isOsan
    // Osan's content pages draw page-bg (the 70% 한옥 art), so the picker uses it too.
    ? (name: string) => osanIconUrl(name === 'bg' ? 'page-bg' : name) ?? iconUrl(name)
    : isHwaseong
      ? (name: string) => hwaseongIconUrl(name) ?? iconUrl(name)
      : isJeju || isLotte
        ? (name: string) =>
            // 롯데 draws ♿ on every page (기획 2026-12-03), in its own rail's art — one image for
            // on and off, marked by `railOnStyle` while on.
            isLotte && name.startsWith('ico-accessibility')
              ? lotteIconUrl('rail-a11y')
              : ((isLotte ? lotteIconUrl(JEJU_PHOTO_ICON_ALIASES[name] ?? name) : undefined) ??
                jejuIconUrl(JEJU_PHOTO_ICON_ALIASES[name] ?? name) ??
                iconUrl(name))
        : isKada
          ? // KADA ships no AR-screen art of its own — only the home furniture in
            // assets/icons/kada. Everything the capture/result steps ask for
            // (bg, camera-popup, nav-circle, …) therefore falls through to
            // insadong, exactly as Osan and Hwaseong did before their own sets
            // were drawn. Drop KADA versions into assets/icons/kada under the
            // SAME base names to override one at a time.
            (name: string) => kadaIconUrl(name) ?? iconUrl(name)
          : iconUrl;

  const Header = (
    isOsan
      ? OsanHeader
      : isHwaseong
        ? HwaseongHeader
        : isLotte
          ? LotteHeader
          : isJeju
          ? JejuHeader
          : isKada
            ? KadaHeader
            : InsadongHeader
  ) as ComponentType<PhotoHeaderProps>;

  return {
    isOsan,
    isHwaseong,
    isJeju,
    isInsadong,
    isKada,
    isLotte,
    // 인사동 joined 제주 on all three 2026-09-28; Osan/Hwaseong/KADA keep the
    // legacy picker and the timer countdown.
    richOutfit: isJeju || isInsadong || isLotte,
    // Shared with the customer display, which draws the chips — see the helper.
    gestureCapture: usesGestureCapture(layout),
    // 화성 joined 2026-10-16 (틀린그림찾기 only, like 오산 / 인사동). Its CMS has no
    // puzzles yet, so SpotDiffService serves its generated placeholder round.
    // 롯데 joined 2026-11-20. Its CMS has no puzzles yet either (stage: 0 for LOTTE_WORLD_MALL),
    // so it plays the placeholder round until some are uploaded for its region.
    waitingGames: isJeju || isInsadong || isOsan || isHwaseong || isLotte,
    // The jump game stays off the wait screen. 틀린그림찾기 is the only game shown.
    motionGames: false,
    icon,
    railOnStyle: isLotte ? LOTTE_RAIL_ON : undefined,
    Header,
    // KADA's audience reads English and Vietnamese, not Korean — this string is
    // drawn straight into the photo header, so it is the one place the shared
    // flow would otherwise show Korean to a Hanoi visitor.
    // Every KADA header carries the venue wordmark, not a per-screen name —
    // Figma 4618:2742 and the partner pages all draw 'KADA' in the centre slot.
    // It doubles as the one string here that must never be Korean: KADA has no
    // Localization sheet, so a t() lookup would fall back to it.
    photoTitle: isKada ? 'KADA' : 'AR 한복체험',
    banner: isKada
      ? // No promo banner at this venue, and '' is the only way to SAY that:
        // consumers resolve `chromeBanner ?? rotating`, so undefined would fall
        // back to insadong's rotating set — 인사동 shop advertising on a Hanoi
        // kiosk. '' is non-nullish so it wins the ??, and every render site
        // guards with `{banner && …}`, so nothing is drawn.
        ''
      : isLotte
        ? // The home's promo (2026-12-08), never insadong's set: '' when there is none.
          (lottePromo ?? '')
      : isOsan
        ? osanIconUrl('banner')
        : isHwaseong
          ? hwaseongIconUrl('fg-banner')
          : isJeju
            ? // `fg-banner` is HWASEONG's asset name — 제주's is `banner-hanbok`, the
              // 가상 한복 착장 art every AR 한복체험 frame draws. Asking for the wrong
              // name resolved to undefined, so the Jeju photo flow silently fell back
              // to INSADONG's rotating banners.
              jejuIconUrl('banner-hanbok')
            : undefined,
  };
}
