import type { KioskId } from '@shared/types/kiosk';
import { AI_COURSE_SAVE_ORIGIN } from '@renderer/lib/aiCourseSave';
import { kioskNumOf, LOTTE_KIOSK_NUMS } from './lotteSample';

/**
 * Where the 롯데 screens' QR codes point.
 *
 *  - 영화 전후 코스 → the direction-fe phone page `/lotte` (same site as the 제주 AI 코스 QR).
 *  - 영화 나눔 · 오늘의 사연 → the WITS web pages, one per site (2026-11-25):
 *    https://www.witsapp.net/with/kiosks/{n}/movie-share · /today-story, n the kiosk's server
 *    number (W012~W015 → 12~15; the WITS app reads /api/kiosks/{n} with it).
 *    These are the web version for now; when the app claims witsapp.net links, the same QR opens
 *    the app instead.
 *  - 롯데 미션 has no link yet.
 *
 * While a value is null the screen draws the Figma QR artwork (`qr-placeholder`) — nothing a
 * visitor can scan to a dead page. Set the URL here and every screen renders a live QR instead.
 */
export const LOTTE_LINKS: {
  /** 영화 전후 코스 on the phone (C-02). The query is built by lotteCourseLink.ts. */
  course: string | null;
  /** WITS app — 롯데 미션 home (M-01). */
  missions: string | null;
  /** WITS app — one mission's detail (M-02 · M-03). Receives `?mission=<id>`. */
  missionDetail: string | null;
  /** 안녕 로시 (B-08) — the character's TikTok / Instagram, the QR beside each logo. */
  snsTiktok: string | null;
  snsInstagram: string | null;
} = {
  course: `${AI_COURSE_SAVE_ORIGIN}/lotte`,
  missions: null,
  missionDetail: null,
  snsTiktok: null,
  snsInstagram: null,
};

const WITS_WEB = 'https://www.witsapp.net/with/kiosks';

/** This 롯데 kiosk's WITS page; null off the 롯데 kiosks (the QR artwork stays). */
function witsPage(kioskId: KioskId, page: string): string | null {
  const n = kioskNumOf(kioskId);
  return LOTTE_KIOSK_NUMS.has(n) ? `${WITS_WEB}/${n}/${page}` : null;
}

/** 영화 나눔 (C-03) — this site's WITS page. */
export const movieShareLink = (kioskId: KioskId): string | null => witsPage(kioskId, 'movie-share');
/** 오늘의 사연 보내기 (C-05 · C-06 · C-07) — this site's WITS page. */
export const storySubmitLink = (kioskId: KioskId): string | null => witsPage(kioskId, 'today-story');

export const withQuery = (base: string | null, key: string, value: string): string | null =>
  base ? `${base}${base.includes('?') ? '&' : '?'}${key}=${encodeURIComponent(value)}` : null;
