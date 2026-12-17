import type { Lang } from '@renderer/lib/i18n';
import { buildDetailCardSaveUrlForQr } from '@renderer/lib/detailCardSave';
import { kioskPlaceName } from '@renderer/lib/kioskName';
import {
  shopAddress,
  shopDescription,
  shopHashtag,
  shopImages,
  shopName,
  shopSecondCategory,
} from '@renderer/lib/shops';
import type { DetailItem } from '@renderer/store/detailStore';
import type { KioskScreenId } from '@shared/types/kiosk';
import type { Shop } from '@shared/types/shop';
import type { SpotDetailData } from './SpotDetailCard';

/** The 상세 payload for one witteria shop. `title` is the Korean id of the list it belongs to. */
export function shopDetailItem(
  shop: Shop,
  lang: Lang,
  from: KioskScreenId,
  title: string,
  noImage: string | undefined,
): DetailItem {
  const photos = shopImages(shop);
  return {
    from,
    shopId: shop.id,
    title,
    name: shopName(shop, lang),
    category: shopSecondCategory(shop, lang),
    photos: photos.length > 0 ? photos : noImage ? [noImage] : [],
    address: shopAddress(shop, lang),
    hours: shop.openTime ?? '',
    phone: shop.tel ?? '',
    description: shopDescription(shop, lang),
    tags: shopHashtag(shop, lang),
    rating: shop.naverRating != null ? String(shop.naverRating) : '',
    instagram: '',
    blogReviews: shop.naverLink ?? '',
    /* Drives the 거리 + 도보 pair (Figma 7516:74320 / 74334). */
    route: shop.route ?? null,
  };
}

/** A stored 상세 payload as SpotDetailCard draws it. */
export function spotDetailData(item: DetailItem, lang: Lang, kioskId: string): SpotDetailData {
  return {
    name: item.name,
    category: item.category,
    photos: item.photos,
    address: item.address,
    hours: [
      ...item.hours
        .split(/\n+/)
        .map((h) => h.trim())
        .filter(Boolean),
      ...(item.breaktime ? [`(${item.breaktime})`] : []),
    ],
    phone: item.phone,
    description: item.description,
    tags: item.tags,
    rating: item.rating,
    instagram: item.instagram,
    blog: item.blogReviews,
    /* 7516:74320 reads "남인사마당에서 1.6 km" — the origin is THIS kiosk. */
    originName: kioskPlaceName(kioskId, lang),
    distanceKm: item.route?.distanceKm ?? null,
    walkMin: item.route?.walkMin ?? null,
    /* 7537:81399 — the code on the 도보 pill; null for a row with no shopId, which hides it. */
    saveQrUrl:
      item.shopId != null
        ? buildDetailCardSaveUrlForQr({ lang, from: item.from, shopId: item.shopId })
        : null,
  };
}
