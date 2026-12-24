import type { Shop } from '@shared/types/shop';
import type { DetailItem } from '@renderer/store/detailStore';
import type { KioskScreenId } from '@shared/types/kiosk';
import type { Lang } from '@renderer/lib/i18n';
import { sheetText } from '@renderer/lib/loc';
import { useKioskStore } from '@renderer/store/kioskStore';
import { getKioskLocation } from '@shared/config/kioskLocations';
import { LOTTE_EAT, LOTTE_SHOP } from './lotteSample';
import {
  shopAddress,
  shopDescription,
  shopHashtag,
  shopImages,
  shopName,
  shopOpenTime,
  shopSecondCategory,
} from '@renderer/lib/shops';

const isUrl = (v: string | null | undefined): v is string => !!v && /^https?:\/\//i.test(v.trim());

/**
 * The catalogue's hours as written, without the crawl's "Open>" lead and with its line breaks
 * kept ("Open> Mon~Thu 11:00-21:00\nFri~Sun 11:00-21:30" → two lines, as 100:1408 draws them).
 */
export const lotteHours = (openTime: string | null | undefined): string =>
  (openTime ?? '')
    .split(/\r?\n/)
    .map((line) => shopOpenTime(line.replace(/^\s*open\s*>\s*/i, '')))
    .filter(Boolean)
    .join('\n');

/** The 롯데 buildings a shop's 주소 names, most specific first — the place half of a Naver Map search. */
const LOTTE_BUILDINGS: ReadonlyArray<[inAddress: string, search: string]> = [
  ['롯데백화점 잠실점', '롯데백화점 잠실점'],
  ['롯데백화점 청량리점', '롯데백화점 청량리점'],
  ['에비뉴엘', '롯데 에비뉴엘 월드타워'],
  ['롯데월드몰', '롯데월드몰'],
  ['롯데월드타워', '롯데월드타워'],
  ['롯데시네마 홍대입구', '롯데시네마 홍대입구'],
];

/**
 * The words a Naver Map search for this shop uses: the 롯데 building its 주소 names, else the 구 of a
 * street address (홍대's shops are on the street: "마포구 <shop>"), else this kiosk's venue.
 */
export function lotteSearchQuery(shop: Shop): string {
  const address = shop.addressKr ?? '';
  const place =
    LOTTE_BUILDINGS.find(([inAddress]) => address.includes(inAddress))?.[1] ??
    /(?:^|\s)(\S+구)(?=\s)/.exec(address)?.[1] ??
    getKioskLocation(useKioskStore.getState().config.kioskId).name;
  return `${place} ${shop.shopNameKr ?? ''}`.trim();
}

/**
 * What the 상세 QR opens: the shop's own `naverLink` when the server has one. A 뭐사지·뭐먹지 shop
 * with none gets a Naver Map search for "<building> <shop>" (사용자 결정 2026-12-22 — most 롯데 rows
 * have no place link, and Naver could not be searched for all of them; 2026-12-10 ~ 12-22 such a
 * 상세 drew no QR). 시설·핫스팟 rows make up no link: a search for "화장실" finds nothing useful.
 */
export function lotteShopLink(shop: Shop): string {
  if (isUrl(shop.naverLink)) return shop.naverLink.trim();
  if (shop.baseCategoryKr !== LOTTE_SHOP && shop.baseCategoryKr !== LOTTE_EAT) return '';
  return `https://map.naver.com/p/search/${encodeURIComponent(lotteSearchQuery(shop))}`;
}

/**
 * The first sentence of a description, for one line under a name. A sentence ends at '.', '!' or
 * '?' followed by a space or the end (so '3.5' and 'www.x.com' do not cut it), or at once at the
 * full-width '。！？' and the Devanagari '।'. No such mark (Thai writes none): the whole text, which
 * the row cuts with '…'. A line break ends a sentence too — the catalogue often writes one fact a line.
 */
export function firstSentence(text: string | null | undefined): string {
  const t = (text ?? '').trim().replace(/^\s*[*•·-]\s*/, '');
  if (!t) return '';
  const line = t.split(/\r?\n/).find((l) => l.trim())?.trim() ?? '';
  const m = /^(.*?(?:[.!?](?=\s|$)|[。！？।]))/su.exec(line);
  return (m ? m[1]! : line).trim();
}

/** A 뭐하지 course row's extras: one photo (none → no slot at all) and one line of description. */
export const courseCard = (shop: Shop, lang: Lang): { photo: string | null; line: string } => ({
  photo: shopImages(shop)[0] ?? null,
  line: firstSentence(shopDescription(shop, lang)),
});

/** A shop as the shared detail store wants it. Every 롯데 list opens 상세 through this. */
export const shopDetail = (
  shop: Shop,
  from: KioskScreenId,
  title: string,
  lang: Lang,
): DetailItem => ({
  from,
  shopId: shop.id,
  title,
  name: shopName(shop, lang),
  category: shopSecondCategory(shop, lang).replace(/^\d+-/, ''),
  photos: shopImages(shop),
  address: shopAddress(shop, lang),
  hours: lotteHours(shop.openTime),
  phone: shop.tel ?? '',
  description: shopDescription(shop, lang),
  tags: shopHashtag(shop, lang),
  rating: '',
  instagram: '',
  // The 상세 QR's link (as on every venue, the field is not a review count — see JejuDetail).
  blogReviews: lotteShopLink(shop),
  ...(isUrl(shop.homepage) ? { homepageUrl: shop.homepage.trim() } : {}),
  // 건물 안 길안내 (route.indoor) — LotteIndoorDirections draws it when the server has one.
  route: shop.route ?? null,
});

/**
 * A 건물 안내 핫스팟 card (Figma A-07) as the shared 상세 (B-04, LotteDetail): its photo, name, the
 * one-line intro as the 소개, the floor chip as the address and its hours. The header reads
 * "<지점> > 상세" and 뒤로 returns to 건물 안내, which keeps its building and 핫스팟 tab (lotteNav).
 */
export const hotspotDetail = (
  spot: {
    name: string;
    intro?: string;
    place: string;
    hours?: string;
    category?: string;
    description?: string;
    tel?: string;
  },
  photo: string | undefined,
  title: string,
  lang: Lang,
): DetailItem => ({
  from: 'building',
  title,
  name: spot.name,
  category: spot.category ?? (lang === 'ko' ? '핫스팟' : sheetText('Building_Tab_Hotspot', lang, { en: 'Hot spots' })),
  photos: photo ? [photo] : [],
  address: spot.place,
  hours: spot.hours ?? '',
  phone: spot.tel ?? '',
  description: spot.description ?? spot.intro ?? '',
  tags: '',
  rating: '',
  instagram: '',
  // A 핫스팟 is sheet / Figma data with no link of its own, so its 상세 has no QR.
  blogReviews: '',
});
