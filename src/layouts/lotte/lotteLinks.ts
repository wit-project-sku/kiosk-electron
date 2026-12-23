import type { KioskId } from '@shared/types/kiosk';
import type { ShopIndoorRoute } from '@shared/types/shop';
import type { Lang } from '@renderer/lib/i18n';
import type { BuildingCode } from './lotteBuildingDetailData';
import { AI_COURSE_SAVE_ORIGIN } from '@renderer/lib/aiCourseSave';
import { kioskNumOf, LOTTE_KIOSK_NUMS } from './lotteSample';

/**
 * Where the 롯데 screens' QR codes point.
 *
 *  - '롯데' 뭐하지 결과 (영화 · 추천 · 커스텀) → the direction-fe phone page `/lotte` (same site as the
 *    제주 AI 코스 QR); the query is built by lotteCourseLink.ts.
 *  - 매장 상세 → direction-fe `/lotte/shop` with the 건물 안 길안내 ({@link lotteShopPageUrl}).
 *  - 영화 나눔 → the WITS web page, one per site (2026-11-25; 오늘의 사연's is components/stories):
 *    https://www.witsapp.net/with/kiosks/{n}/movie-share, n the kiosk's server
 *    number (W012~W014 → 12~14; the WITS app reads /api/kiosks/{n} with it).
 *    These are the web version for now; when the app claims witsapp.net links, the same QR opens
 *    the app instead.
 *  - 롯데 미션 has no link yet.
 *
 * While a value is null the screen draws the Figma QR artwork (`qr-placeholder`) — nothing a
 * visitor can scan to a dead page. Set the URL here and every screen renders a live QR instead.
 */
export const LOTTE_LINKS: {
  /** '롯데' 뭐하지 결과 on the phone. The query is built by lotteCourseLink.ts. */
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

export const withQuery = (base: string | null, key: string, value: string): string | null =>
  base ? `${base}${base.includes('?') ? '&' : '?'}${key}=${encodeURIComponent(value)}` : null;

/**
 * 건물 소개 page — the '공식홈 보기' QR (261215 수정, WIT-WITH 9882:12529 · 9882:12606): each
 * building's own official page, checked 2026-12-16.
 *  - 백화점: lotteshopping.com's branch page (cstrCd 0002 잠실 · 0004 청량리 · 0028 건대스타시티).
 *  - 롯데월드몰: lwt.co.kr ("롯데월드타워 • 몰"). 롯데월드타워's 소개 page is 서울스카이 → its own site.
 *  - 롯데월드: adventure.lotteworld.com.
 *  - 롯데시네마 홍대입구: lottecinema.co.kr cinema 1005 (its cinema list API).
 */
export const BUILDING_HOMEPAGE: Record<BuildingCode, string | null> = {
  Dept: 'https://www.lotteshopping.com/store/main?cstrCd=0002',
  Mall: 'https://www.lwt.co.kr/',
  World: 'https://adventure.lotteworld.com/',
  Tower: 'https://seoulsky.lotteworld.com/',
  Cheongnyangni: 'https://www.lotteshopping.com/store/main?cstrCd=0004',
  StarCity: 'https://www.lotteshopping.com/store/main?cstrCd=0028',
  Hongdae: 'https://www.lottecinema.co.kr/NLCHS/Cinema/Detail?divisionCode=1&detailDivisionCode=1&cinemaID=1005',
};

/** A plan point as `x,y` with 4 decimals (~0.1 px on a 1000 px plan). */
const point = (p: { x: number; y: number } | null | undefined): string | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? `${+p.x.toFixed(4)},${+p.y.toFixed(4)}` : null;

/**
 * The 매장 상세 QR (LotteIndoorDirections): the store on direction-fe `/lotte/shop` (src/lotte/ShopPage
 * there — keep the two in step), in the 롯데 colours, with the way from this kiosk.
 *
 *   /lotte/shop?id=6056&k=13[&l=en][&ib=…&if=7F&it=B2F&iv=ELEVATOR&fv=x,y&tv=x,y&ic=B2-037]
 *
 *   k  kiosk number — the phone's floor-guide `kioskId` and 출발지 name
 *   ib building · if / it from / to floor · iv WALK|ESCALATOR|ELEVATOR
 *   fv / tv boarding / getting-off point (left out when null) · ic arrival cell id (left out when null)
 *
 * The way rides in the QR because the phone's GET /api/shops/{id} has no `route`; names, photos
 * and plans come from the API in the phone's language. ASCII only.
 */
export function lotteShopPageUrl(args: {
  shopId: number;
  kioskId: KioskId;
  lang: Lang;
  indoor?: ShopIndoorRoute | null;
  origin?: string;
}): string | null {
  const { shopId, kioskId, lang, indoor, origin = AI_COURSE_SAVE_ORIGIN } = args;
  if (!Number.isFinite(shopId)) return null;
  const q = new URLSearchParams({ id: String(shopId) });
  const n = kioskNumOf(kioskId);
  if (Number.isFinite(n) && n > 0) q.set('k', String(n));
  const phoneLang = lang.startsWith('zh') ? 'zh' : lang;
  if (phoneLang !== 'ko') q.set('l', phoneLang);
  if (indoor?.fromFloor && indoor.toFloor) {
    q.set('ib', indoor.building);
    q.set('if', indoor.fromFloor);
    q.set('it', indoor.toFloor);
    q.set('iv', indoor.via);
    const fv = point(indoor.fromVia);
    const tv = point(indoor.toVia);
    if (fv) q.set('fv', fv);
    if (tv) q.set('tv', tv);
    if (indoor.cellId) q.set('ic', indoor.cellId);
  }
  return `${origin.replace(/\/+$/, '')}/lotte/shop?${q.toString()}`;
}
