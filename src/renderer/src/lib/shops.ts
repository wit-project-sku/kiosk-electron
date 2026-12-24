import type { Lang } from '@renderer/lib/i18n';
import { pick } from '@renderer/lib/i18n';
import type { Shop, ShopBusStop, ShopRoute, ShopTransitLeg } from '@shared/types/shop';

type Suffix = 'Kr' | 'En' | 'Jp' | 'Ch' | 'Vn' | 'Id' | 'Th' | 'Ru';
// All 8 UI languages map to their shop-field suffix. The witteria shops API
// returns every field in all 8; unknown langs fall back to Korean.
const SUFFIX: Record<string, Suffix> = {
  ko: 'Kr',
  en: 'En',
  ja: 'Jp',
  zh: 'Ch',
  vi: 'Vn',
  id: 'Id',
  th: 'Th',
  ru: 'Ru',
};
const sfx = (lang: Lang): Suffix => SUFFIX[lang] ?? 'Kr';

/**
 * Localized shop text, falling back to Korean.
 *
 * ALWAYS returns a string. The API sends null for fields `Shop` declares as
 * `string` (see main/services/normalizeShop.ts), and when BOTH the localized
 * field and its Korean fallback are null this used to hand back `null` typed as
 * `string` — which `.trim()`/`.split()` downstream turn into a white screen.
 * Main sanitizes the payload; this is the second line so a null can never be
 * laundered through the type again.
 */
const field = (s: Shop, base: string, lang: Lang, fallback: string): string =>
  (s[`${base}${sfx(lang)}` as keyof Shop] as string | null) || fallback || '';

export const shopName = (s: Shop, lang: Lang): string => field(s, 'shopName', lang, s.shopNameKr);
/**
 * Shop address for display.
 *
 * Non-Korean UI always uses the English line. Per-language address cells are
 * often empty or poorly romanized, and operators want one Latin address on
 * every translated detail (and list) screen rather than falling back to Korean
 * or a half-filled ja/zh/… cell.
 */
export const shopAddress = (s: Shop, lang: Lang): string =>
  lang === 'ko' ? field(s, 'address', 'ko', s.addressKr) : field(s, 'address', 'en', s.addressKr);
export const shopHashtag = (s: Shop, lang: Lang): string => field(s, 'hashTag', lang, s.hashTagKr);

/** True when the shop's Korean hashtag line includes `#tag` (with or without `#`). */
export function shopHasHashtag(s: Shop, tag: string): boolean {
  const bare = tag.replace(/^#+/, '');
  return (s.hashTagKr ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .some((token) => token.replace(/^#+/, '') === bare);
}

/** Normalized witteria rentcar `route.guideType` (`SHUTTLE`, `ROAD`, `FERRY`, …). */
export function shopRentcarGuideType(shop: Shop): string | null {
  const guideType = shop.route?.guideType;
  if (typeof guideType !== 'string' || !guideType.trim()) return null;
  return guideType.trim().toUpperCase();
}

/** `route.guideType === SHUTTLE` — airport shuttle available. */
export function shopHasRentcarShuttle(shop: Shop): boolean {
  return shopRentcarGuideType(shop) === 'SHUTTLE';
}

/** `route.guideType === ROAD` — no airport shuttle (self-drive from the kiosk). */
export function shopHasRentcarRoad(shop: Shop): boolean {
  return shopRentcarGuideType(shop) === 'ROAD';
}

/** Non-shuttle rentcar rows — `ROAD` plus ferry-access `FERRY` (셔틀 없음 filter). */
export function shopHasRentcarNoShuttle(shop: Shop): boolean {
  const guideType = shopRentcarGuideType(shop);
  return guideType === 'ROAD' || guideType === 'FERRY';
}

/** True when the shop's Korean address mentions 우도 (ferry-access rentcar). */
export function shopHasUdoAddress(s: Shop): boolean {
  return (s.addressKr ?? '').includes('우도');
}

/** Ferry-access rentcar (`FERRY` guide or 우도 address). */
export function shopHasRentcarFerry(shop: Shop): boolean {
  return shopRentcarGuideType(shop) === 'FERRY' || shopHasUdoAddress(shop);
}

const RENTCAR_GUIDE_SHUTTLE = {
  ko: '공항 셔틀 이용', en: 'Airport shuttle', ja: '空港シャトル利用', zh: '机场班车',
  vi: 'Xe đưa sân bay', th: 'รถรับส่งสนามบิน', ru: 'Аэропортный шаттл', id: 'Antar-jemput bandara',
};

const RENTCAR_GUIDE_WALK = {
  ko: '도보 이용', en: 'On foot', ja: '徒歩', zh: '步行',
  vi: 'Đi bộ', th: 'เดิน', ru: 'Пешком', id: 'Jalan kaki',
};

const RENTCAR_GUIDE_FERRY = {
  ko: '배편 이용', en: 'Ferry access', ja: 'フェリー利用', zh: '渡轮',
  vi: 'Đi phà', th: 'เรือข้ามฟาก', ru: 'На пароме', id: 'Akses feri',
};

/** Rentcar detail route line — how to reach the shop from the kiosk. */
export function shopRentcarGuideModeLabel(shop: Shop, lang: Lang): string {
  if (shopHasRentcarShuttle(shop)) return pick(RENTCAR_GUIDE_SHUTTLE, lang);
  if (shopHasRentcarFerry(shop)) return pick(RENTCAR_GUIDE_FERRY, lang);
  if (shopHasRentcarRoad(shop)) return pick(RENTCAR_GUIDE_WALK, lang);
  return pick(RENTCAR_GUIDE_WALK, lang);
}

export function shopRentcarGuideDistanceKm(shop: Shop): number | null {
  const km = shop.route?.distanceKm;
  return typeof km === 'number' && Number.isFinite(km) ? km : null;
}

type StopLangSuffix = 'Kr' | 'En' | 'Jp' | 'Ch';

/** Rentcar route/transit API ships Kr · En · Jp · Ch only — other UI langs → En. */
const RENTCAR_API_LANG: Record<string, StopLangSuffix> = {
  ko: 'Kr',
  en: 'En',
  ja: 'Jp',
  zh: 'Ch',
  zh_cn: 'Ch',
  zh_tw: 'Ch',
};

function rentcarApiSuffix(lang: Lang): StopLangSuffix {
  return RENTCAR_API_LANG[lang] ?? 'En';
}

function rentcarShopField(s: Shop, base: string, lang: Lang): string {
  const suffix = rentcarApiSuffix(lang);
  const primary = s[`${base}${suffix}` as keyof Shop] as string | null | undefined;
  if (typeof primary === 'string' && primary.trim()) return primary;
  const en = s[`${base}En` as keyof Shop] as string | null | undefined;
  if (typeof en === 'string' && en.trim()) return en;
  const kr = s[`${base}Kr` as keyof Shop] as string | null | undefined;
  return typeof kr === 'string' ? kr : '';
}

/** Rentcar shop name — API has Kr/En/Jp/Ch; vi/th/ru/id/… fall back to En. */
export const shopRentcarName = (s: Shop, lang: Lang): string => rentcarShopField(s, 'shopName', lang);

/** Rentcar address — same English-for-non-Korean rule as {@link shopAddress}. */
export const shopRentcarAddress = (s: Shop, lang: Lang): string =>
  rentcarShopField(s, 'address', lang === 'ko' ? 'ko' : 'en');

export const shopRentcarSecondCategory = (s: Shop, lang: Lang): string =>
  stripPrefix(rentcarShopField(s, 'secondCategory', lang) || (s.secondCategoryKr ?? ''));

function rentcarNamedField(
  record: Record<string, unknown>,
  prefix: string,
  krKey: string,
  lang: Lang,
): string {
  const suffix = rentcarApiSuffix(lang);
  const primary = record[`${prefix}${suffix}`];
  if (typeof primary === 'string' && primary.trim()) return primary;
  const en = record[`${prefix}En`];
  if (typeof en === 'string' && en.trim()) return en;
  const kr = record[krKey];
  return typeof kr === 'string' ? kr : '';
}

/** Localized transit-leg boarding stop — En fallback for unsupported UI langs. */
export function shopTransitLegBoardStop(leg: ShopTransitLeg, lang: Lang): string {
  return rentcarNamedField(leg as unknown as Record<string, unknown>, 'boardStopName', 'boardStopNameKr', lang);
}

/** Localized alighting bus stop — En fallback for unsupported UI langs. */
export function shopBusStopName(stop: ShopBusStop, lang: Lang): string {
  return rentcarNamedField(stop as unknown as Record<string, unknown>, 'name', 'nameKr', lang);
}

/** Minutes for the bike row when `bikeable` — API field first, else distance estimate. */
export function shopRentcarBikeMin(route: ShopRoute): number | null {
  if (!route.bikeable) return null;
  if (typeof route.bikeMin === 'number' && Number.isFinite(route.bikeMin)) return route.bikeMin;
  const km = route.distanceKm;
  if (typeof km !== 'number' || !Number.isFinite(km)) return null;
  return Math.max(1, Math.round((km / 15) * 60));
}

/** Minutes for the walk row when `walkable` — API field first, else distance estimate. */
export function shopRentcarWalkMin(route: ShopRoute): number | null {
  if (!route.walkable) return null;
  if (typeof route.walkMin === 'number' && Number.isFinite(route.walkMin)) return route.walkMin;
  const km = route.distanceKm;
  if (typeof km !== 'number' || !Number.isFinite(km)) return null;
  return Math.max(1, Math.round((km / 5) * 60));
}

/**
 * Rentcar list distance/drive row — km · drive time only (no tel).
 * e.g. `3.8 km ・ 차로 5분`
 */
export function shopRentcarRouteMeta(s: Shop, lang: Lang): string {
  const parts: string[] = [];
  const route = s.route;
  if (route) {
    const { distanceKm, durationMin } = route;
    if (typeof distanceKm === 'number' && Number.isFinite(distanceKm)) {
      parts.push(`${distanceKm.toFixed(1)} km`);
    }
    if (typeof durationMin === 'number' && Number.isFinite(durationMin)) {
      const drive = DRIVE_DURATION[lang]?.(durationMin) ?? DRIVE_DURATION.ko(durationMin);
      parts.push(drive);
    }
  }
  return parts.join(' ・ ');
}

/**
 * Rentcar list line from `route` + `tel`.
 * e.g. `5.5 km ・ 차로 15분 ・ 064-751-8000`
 */
export function shopRentcarRouteSummary(s: Shop, lang: Lang): string {
  const meta = shopRentcarRouteMeta(s, lang);
  const tel = s.tel?.trim();
  if (meta && tel) return `${meta} ・ ${tel}`;
  return meta || tel || '';
}

const DRIVE_DURATION: Record<Lang, (min: number) => string> = {
  ko: (min) => `차로 ${min}분`,
  en: (min) => `${min} min by car`,
  ja: (min) => `車で${min}分`,
  zh: (min) => `驾车 ${min} 分钟`,
  zh_cn: (min) => `驾车 ${min} 分钟`,
  zh_tw: (min) => `駕車 ${min} 分鐘`,
  vi: (min) => `${min} phút lái xe`,
  th: (min) => `ขับรถ ${min} นาที`,
  ru: (min) => `${min} мин на машине`,
  id: (min) => `${min} menit berkendara`,
  es: (min) => `${min} min en coche`,
};
export const shopDescription = (s: Shop, lang: Lang): string => field(s, 'description', lang, s.descriptionKr);

/**
 * Display-ready opening hours from `Shop.openTime`.
 *
 * The witteria API sometimes sends the literal string `null : null` when
 * start/end times are missing on the backend. Swap those tokens for `-` and
 * collapse an all-missing value to a single dash so the detail card never
 * draws the word "null".
 */
export function shopOpenTime(openTime: string | null | undefined): string {
  if (openTime == null) return '';
  const trimmed = openTime.trim();
  if (!trimmed) return '';

  const sanitized = trimmed.replace(/\bnull\b/gi, '-').replace(/\s+/g, ' ').trim();
  if (!/[0-9가-힣a-zA-Z]/.test(sanitized)) return '-';

  return sanitized;
}

const WEEKDAY_EN = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const WEEKDAY_KO = ['일', '월', '화', '수', '목', '금', '토'];
const HHMM = String.raw`(\d{1,2}):(\d{2})`;
const RANGE = new RegExp(`${HHMM}\\s*[~\\-–]\\s*${HHMM}`);
const BREAK = new RegExp(`(?:break|브레이크|휴게)[^0-9]*${HHMM}\\s*[~\\-–]\\s*${HHMM}`, 'i');

const minutesOf = (h: string, m: string): number => Number(h) * 60 + Number(m);

/**
 * Whether a shop is open at `now`, read from its free-text `openTime`, or null
 * when the text gives no hours to judge by.
 *
 * The witteria rows are hand-typed, so this reads only what it can be sure of:
 * the FIRST `HH:MM ~ HH:MM` range (a close at or before the open, `24:00` or
 * "next day" runs past midnight), "Open 24 hours" / 24시간, a weekly closing day
 * ("Closed Mondays", 월요일 휴무) and a "Break 13:00-14:00" pause. Everything
 * else — "closed on the 4th and 19th", weekend-only hours — is not modelled, so
 * those days read as their weekday hours.
 */
export function shopOpenNow(openTime: string | null | undefined, now: Date): boolean | null {
  const text = shopOpenTime(openTime);
  if (!text || text === '-') return null;
  const closedOn = (day: number): boolean =>
    new RegExp(`closed[^.;)]*\\b${WEEKDAY_EN[day]}`, 'i').test(text) ||
    new RegExp(`${WEEKDAY_KO[day]}요일[^.;)]*휴무`).test(text);
  const today = now.getDay();
  if (/open 24 hours|24\s*시간/i.test(text)) return !closedOn(today);

  const range = RANGE.exec(text);
  if (!range) return closedOn(today) ? false : null;
  const open = minutesOf(range[1]!, range[2]!);
  let close = minutesOf(range[3]!, range[4]!);
  if (close <= open || /next day|익일/i.test(text)) close += 24 * 60;

  // Past midnight inside an overnight session, it is still YESTERDAY's opening —
  // and yesterday's closing day is the one that applies.
  let at = now.getHours() * 60 + now.getMinutes();
  let day = today;
  if (at < open && at + 24 * 60 < close) {
    at += 24 * 60;
    day = (today + 6) % 7;
  }
  if (closedOn(day)) return false;
  if (at < open || at >= close) return false;

  const pause = BREAK.exec(text);
  if (pause) {
    const from = minutesOf(pause[1]!, pause[2]!);
    const to = minutesOf(pause[3]!, pause[4]!);
    const t = at % (24 * 60);
    if (t >= from && t < to) return false;
  }
  return true;
}

export const shopSecondCategory = (s: Shop, lang: Lang): string =>
  stripPrefix(field(s, 'secondCategory', lang, s.secondCategoryKr ?? ''));
export const shopBaseCategory = (s: Shop, lang: Lang): string =>
  field(s, 'baseCategory', lang, s.baseCategoryKr ?? '');

/**
 * Category label shown beside a shop name (after the bullet). Prefers the
 * localized second category, but many base categories (e.g. 뭐사지) carry no
 * second category — those shops are tagged with an AI category instead
 * (Korean-only in the data), so fall back to it so the label is never blank.
 */
export const shopCategoryLabel = (s: Shop, lang: Lang): string =>
  shopSecondCategory(s, lang) || stripPrefix(s.aiCategoryKr ?? '');

/**
 * Free-text search across name/tag/description (live + KR), ranked by where the
 * match lands: title first, then hashtag, then description/category/address.
 */
export function searchShops(
  shops: Shop[],
  query: string,
  lang: Lang,
  limit = 60,
  /**
   * rentcar: 제주 렌트카 names. english: also match the English name and tags — for screens whose
   * keyboard types only Korean and Latin, so a visitor in Japanese, Chinese, Thai or Russian can
   * still find a store by typing its English name (롯데, 2026-12-22).
   */
  opts?: { rentcar?: boolean; english?: boolean },
): Shop[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const scored: Array<{ shop: Shop; rank: number }> = [];
  for (const s of shops) {
    const title = opts?.rentcar
      ? `${shopRentcarName(s, lang)} ${s.shopNameKr ?? ''} ${s.shopNameEn ?? ''}`.toLowerCase()
      : `${shopName(s, lang)} ${s.shopNameKr}${opts?.english ? ` ${s.shopNameEn ?? ''}` : ''}`.toLowerCase();
    const tag =
      `${shopHashtag(s, lang)} ${s.hashTagKr}${opts?.english ? ` ${s.hashTagEn ?? ''}` : ''}`.toLowerCase();
    const rest = opts?.rentcar
      ? `${shopRentcarAddress(s, lang)} ${s.addressKr ?? ''} ${s.addressEn ?? ''}`.toLowerCase()
      : `${shopDescription(s, lang)} ${shopSecondCategory(s, lang)} ${shopAddress(s, lang)} ${s.addressKr}`.toLowerCase();

    // 1 = title, 2 = tag, 3 = description/other; lower is better.
    const rank = title.includes(q) ? 1 : tag.includes(q) ? 2 : rest.includes(q) ? 3 : 0;
    if (rank > 0) scored.push({ shop: s, rank });
  }

  // Stable sort by rank keeps the original catalogue order within each tier.
  scored.sort((a, b) => a.rank - b.rank);
  return scored.slice(0, limit).map((e) => e.shop);
}

/**
 * Strip a leading order prefix from a category label.
 *
 * The source data numbers categories for ordering, and the translators carried
 * that number into the localized cells inconsistently — "1-안내소" (Korean),
 * "1. ศูนย์ข้อมูล" (Thai), "5 bank" (Indonesian). All three forms are the same
 * prefix, so all three are stripped.
 *
 * The bare-space form requires a NON-digit after it, so a name that legitimately
 * starts with a number ("24시 편의점") is left alone. A trailing number
 * ("Ngân hàng 5") is NOT stripped — that is bad source data, not a prefix, and
 * guessing at it would risk mangling real names.
 */
export const stripPrefix = (s: string): string =>
  s.replace(/^\s*\d+\s*(?:[-.)]+\s*|\s+(?=\D))/, '').trim();

/** Keep a card's hashtag line compact — at most `max` tags so it never runs
 *  into the QR/photo. Shared by the 도와줘 / 뭐사지 / 전국시장 cards. */
export function firstTags(raw: string, max = 3): string {
  return (raw ?? '').split(/\s+/).filter(Boolean).slice(0, max).join(' ');
}

/** Image URLs ordered by sortOrder. Tolerates a missing `images` array — the
 *  spread throws "is not iterable" on null, which would take the list page down
 *  rather than just dropping one card's photos. */
export const shopImages = (s: Shop): string[] =>
  (Array.isArray(s.images) ? [...s.images] : [])
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((i) => i.imageUrl)
    .filter(Boolean);

/**
 * Exactly `count` image URLs for a card grid — real images first, then the
 * no-image placeholder repeated to fill the remaining slots (so the 2×2 layout
 * always holds its shape). Returns the first `count` if there are more.
 */
export function padImages(urls: string[], noImage: string | undefined, count = 4): string[] {
  const out = urls.slice(0, count);
  if (noImage) while (out.length < count) out.push(noImage);
  return out;
}

/** Thumbnails fetched at a time. All at once, 혜화's 1,200 held up the photos on screen for seconds. */
const PREFETCH_PARALLEL = 4;

/**
 * Warm the browser/disk cache with shop card thumbnails (the first image of each
 * shop) in the background so list pages render instantly after the first launch.
 * Runs deferred, a few at a time, so a list the visitor opens meanwhile gets its photos first.
 */
export function prefetchShopThumbnails(shops: Shop[]): void {
  const urls = shops.map((s) => shopImages(s)[0]).filter((url) => url !== undefined);
  const queue = urls.values();
  const next = (): void => {
    const { value: url, done } = queue.next();
    if (done) return;
    const img = new Image();
    img.decoding = 'async';
    img.fetchPriority = 'low';
    // A photo that fails is simply not cached; the card loads it again itself.
    img.onload = next;
    img.onerror = next;
    img.src = url;
  };
  const run = (): void => {
    for (let i = 0; i < PREFETCH_PARALLEL; i += 1) next();
  };
  const ric = (globalThis as { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback;
  if (ric) ric(run);
  else setTimeout(run, 500);
}

/**
 * The home boards' 오늘의 상점: from `pool`, the richest tier that has members —
 * readable hours AND photos, then hours, then anything — sorted by id so the
 * tier is stable, and indexed by a hash of the date so every restart on the same
 * day lands on the same shop and the pick changes overnight.
 */
export function pickDailyShop(pool: readonly Shop[], now: Date): Shop | null {
  const sorted = [...pool].sort((a, b) => a.id - b.id);
  const withHours = sorted.filter((s) => shopOpenNow(s.openTime, now) !== null);
  const withPhotos = withHours.filter((s) => shopImages(s).length > 0);
  const tier = [withPhotos, withHours, sorted].find((list) => list.length > 0);
  if (!tier) return null;
  let hash = 0;
  for (const ch of `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`) {
    hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  }
  return tier[hash % tier.length] ?? null;
}

export function shopsForBase(shops: Shop[], baseKr: string): Shop[] {
  return shops.filter((s) => s.baseCategoryKr === baseKr);
}

/** Ordered distinct secondCategoryKr (raw "N-name") values for a base category. */
export function secondCategoriesKr(shops: Shop[], baseKr: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of shopsForBase(shops, baseKr)) {
    const c = s.secondCategoryKr;
    if (c && !seen.has(c)) {
      seen.add(c);
      out.push(c);
    }
  }
  return out.sort((a, b) => (parseInt(a, 10) || 999) - (parseInt(b, 10) || 999));
}
