/**
 * PUBLISHING STAGE (2026-12-02): content for 롯데시네마's '롯데시네마의 모든 것' tab — Figma
 * A-06 상영시간표 (잠실 GUI 27:241 · 청량리 GUI 27:369 · 건대스타시티 GUI 27:442 · 홍대점 GUI
 * 52:487), one frame per site.
 *
 * Each frame draws a lobby photo and one hall in the 상영관 carousel; the other halls sit beside
 * the frame (photo with its caption under it) and are the carousel's next slides. Copy is the
 * frames' Korean for now. Tops are artboard px, as the frames draw them.
 */
import type { KioskId } from '@shared/types/kiosk';

/** A box in artboard px; the photo is centred on the panel, so only its size and top are given. */
export interface CinemaPhoto {
  photo: string;
  top: number;
  width: number;
  height: number;
  /** CSS object-position when the frame crops the photo off-centre. */
  position?: string;
}

export interface CinemaHall {
  photo: string;
  name: string;
  /** Its Localization_Lotte row (the same hall shares one row across sites). */
  key: string;
}

export interface CinemaAbout {
  lobby: CinemaPhoto;
  /** The second heading's line under it. */
  hallsLineTop: number;
  /** The carousel's photo box — every hall is drawn in it (cover). */
  hallBox: Omit<CinemaPhoto, 'photo' | 'position'>;
  halls: readonly CinemaHall[];
}

const ABOUT: Record<string, CinemaAbout> = {
  // 잠실 (27:241): the frame's 샤롯데, then the five drawn beside it (27:342~356).
  W012: {
    lobby: { photo: 'cinema-lobby-w012', top: 1368, width: 1309, height: 877, position: '50% 21.7%' },
    hallsLineTop: 2470,
    hallBox: { top: 2621, width: 1309, height: 737 },
    halls: [
      { photo: 'cinema-hall-charlotte', name: '샤롯데', key: 'Cinema_Hall_Charlotte' },
      { photo: 'cinema-hall-gwangeum', name: '광음시네마', key: 'Cinema_Hall_Gwangeum' },
      { photo: 'cinema-hall-superplex', name: '슈퍼플렉스', key: 'Cinema_Hall_Superplex' },
      { photo: 'cinema-hall-gwangeum-led', name: '광음 LED', key: 'Cinema_Hall_GwangeumLed' },
      { photo: 'cinema-hall-cinefamily', name: '씨네 페밀리', key: 'Cinema_Hall_CineFamily' },
      { photo: 'cinema-hall-cinecouple', name: '씨네커플', key: 'Cinema_Hall_CineCouple' },
    ],
  },
  // 청량리 (27:369): 광음시네마 in the frame, 샤롯데 beside it (27:368 · 27:438). The frame spells
  // the first '광음사네마'; it is 잠실's 광음시네마 photo, so its name is used.
  W013: {
    lobby: { photo: 'cinema-lobby-w013', top: 1301, width: 1436, height: 944 },
    hallsLineTop: 2482,
    hallBox: { top: 2581, width: 1528, height: 774 },
    halls: [
      { photo: 'cinema-hall-gwangeum', name: '광음시네마', key: 'Cinema_Hall_Gwangeum' },
      { photo: 'cinema-hall-charlotte', name: '샤롯데', key: 'Cinema_Hall_Charlotte' },
    ],
  },
  // 건대스타시티 (27:442): 수퍼LED 상영관 in the frame, 리클라이너 beside it (27:475 · 27:477).
  W014: {
    lobby: { photo: 'cinema-lobby-w014', top: 1297, width: 1264, height: 948 },
    hallsLineTop: 2469,
    hallBox: { top: 2591, width: 1214, height: 767 },
    halls: [
      { photo: 'cinema-hall-superled', name: '수퍼LED 상영관', key: 'Cinema_Hall_SuperLed' },
      { photo: 'cinema-hall-recliner', name: '리클라이너', key: 'Cinema_Hall_Recliner' },
    ],
  },
  // 홍대입구 (52:487, 2026-12-07): 청량리's lobby photo at its size (52:517), 씨네커플 in the frame
  // (52:521, 잠실's photo — the frame spells it '싸네커플') and 리클라이너 under it (52:522 ·
  // 52:488, 건대스타시티's photo). The frame leaves the hall photo 15 right of centre, like
  // its arrows a little off; both stay centred as on every other site.
  W015: {
    lobby: { photo: 'cinema-lobby-w013', top: 1301, width: 1436, height: 944 },
    hallsLineTop: 2482,
    hallBox: { top: 2581, width: 1480, height: 750 },
    halls: [
      { photo: 'cinema-hall-cinecouple', name: '씨네커플', key: 'Cinema_Hall_CineCouple' },
      { photo: 'cinema-hall-recliner', name: '리클라이너', key: 'Cinema_Hall_Recliner' },
    ],
  },
};

/** This site's page; 롯데 sites without a frame of their own read 잠실's. */
export const cinemaAbout = (kioskId: KioskId): CinemaAbout => ABOUT[kioskId] ?? ABOUT['W012']!;

/** The panel's copy with its Localization_Lotte rows (`lead` is one cell, its two lines broken). */
export const CINEMA_ABOUT_COPY = {
  title: { key: 'Cinema_About_Title', ko: '영화 그 이상의 즐거움' },
  lead: { key: 'Cinema_About_Lead', ko: '일상 속 즐거움부터 깊은 몰입까지,\n롯데시네마에서 만나보세요.' },
  hallsTitle: { key: 'Cinema_About_HallsTitle', ko: '취향에 따라 즐기는 특별한 영화 경험' },
  hallsLine: { key: 'Cinema_About_HallsLine', ko: '다양한 상영관과 차별화된 관람 환경을 만나보세요.' },
} as const;
