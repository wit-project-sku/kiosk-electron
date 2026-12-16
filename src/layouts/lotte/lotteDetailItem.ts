import type { Shop } from '@shared/types/shop';
import type { DetailItem } from '@renderer/store/detailStore';
import type { KioskScreenId } from '@shared/types/kiosk';
import type { Lang } from '@renderer/lib/i18n';
import { sheetText } from '@renderer/lib/loc';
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

/**
 * What the 상세 QR opens: the shop's own `naverLink`, and nothing when the server has none — then
 * the QR is not drawn, as on 제주's 상세 (JejuSpotDetailCard). The app makes up no link of its own
 * (it once built a Naver Map search, 2026-11-20 ~ 2026-12-10); a link appears once the server's
 * row has one.
 */
export function lotteShopLink(shop: Shop): string {
  return isUrl(shop.naverLink) ? shop.naverLink.trim() : '';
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
