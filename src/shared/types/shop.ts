/** A shop image (S3 webp URL) ordered by sortOrder. */
export interface ShopImage {
  id: number;
  imageUrl: string;
  sortOrder: number;
}

/** One bus leg in a rentcar `route.transit` itinerary. */
export interface ShopTransitLeg {
  routeNum: string;
  boardStopNameKr: string;
  boardStopNameEn?: string;
  boardStopNameCh?: string;
  boardStopNameJp?: string;
  rideStops: number;
  rideMin: number;
}

/** Public-transit summary from Jeju Airport (witteria `route.transit`). */
export interface ShopTransit {
  status: string;
  transferCount?: number | null;
  totalMin?: number | null;
  basedOn?: string | null;
  legs: ShopTransitLeg[];
}

/** Nearest bus stop before the final walk to a rentcar shop. */
export interface ShopBusStop {
  nameKr: string;
  nameEn?: string;
  nameCh?: string;
  nameJp?: string;
  routes?: string;
  walkMin?: number | null;
}

/** A spot on a floor plan, as ratios (0~1) of the plan's width / height. */
export interface ShopPlanPoint {
  x: number;
  y: number;
}

/**
 * 롯데 건물 안 길안내 (route.indoor, 2026-12-16): from the kiosk's floor by escalator or elevator to
 * the shop's floor and cell. Only on shops in the same building as a 롯데 kiosk (12 · 13); null
 * elsewhere. Floors are spelled as the 층별안내 (`/api/lotte/floor-guide`) spells them.
 */
export interface ShopIndoorRoute {
  /** The floor-guide building code (DEPT_CHEONGNYANGNI …). */
  building: string;
  fromFloor: string;
  toFloor: string;
  /** WALK same floor · ESCALATOR 1~2 floors · ELEVATOR 3 or more (the server picks). */
  via: 'WALK' | 'ESCALATOR' | 'ELEVATOR' | string;
  /** Where to board on the kiosk's floor; null while the kiosk's spot is undecided, or WALK. */
  fromVia: ShopPlanPoint | null;
  /** Where to get off on the shop's floor; null with no shop cell, or WALK. */
  toVia: ShopPlanPoint | null;
  /** The shop's cell on the arrival plan (floor-guide `labels[].id`); null when unmatched. */
  cellId: string | null;
}

/** Driving / transit directions from Jeju Airport to a rentcar shop (witteria `route`). */
export interface ShopRoute {
  distanceKm: number | null;
  durationMin: number | null;
  guideType?: string | null;
  walkable?: boolean;
  bikeable?: boolean;
  bikeMin?: number | null;
  walkMin?: number | null;
  busStop?: ShopBusStop | null;
  transit?: ShopTransit | null;
  /** 롯데 건물 안 길안내 — see ShopIndoorRoute. */
  indoor?: ShopIndoorRoute | null;
}

/**
 * A shop record from the witteria shops API (multilingual).
 *
 * Each text field exists in all 8 UI languages via a suffix: Kr, En, Jp, Ch,
 * Vn, Id, Th, Ru. The renderer resolves the right one by language through the
 * `field()` helper in lib/shops.ts, so all 8 must be declared here. Optional
 * (`?`) on the newer languages so older cached rows that predate them still fit.
 */
export interface Shop {
  id: number;
  no: string;
  kioskId: number;
  // Korean (always present — the canonical fallback)
  shopNameKr: string;
  baseCategoryKr: string | null;
  secondCategoryKr: string | null;
  aiCategoryKr: string | null;
  addressKr: string;
  hashTagKr: string;
  descriptionKr: string;
  // English
  shopNameEn: string;
  baseCategoryEn: string | null;
  secondCategoryEn: string | null;
  aiCategoryEn?: string | null;
  addressEn: string;
  hashTagEn: string;
  descriptionEn: string;
  // Japanese
  shopNameJp: string;
  baseCategoryJp: string | null;
  secondCategoryJp: string | null;
  aiCategoryJp?: string | null;
  addressJp: string;
  hashTagJp: string;
  descriptionJp: string;
  // Chinese
  shopNameCh: string;
  baseCategoryCh: string | null;
  secondCategoryCh: string | null;
  aiCategoryCh?: string | null;
  addressCh: string;
  hashTagCh: string;
  descriptionCh: string;
  // Vietnamese
  shopNameVn?: string;
  baseCategoryVn?: string | null;
  secondCategoryVn?: string | null;
  aiCategoryVn?: string | null;
  addressVn?: string;
  hashTagVn?: string;
  descriptionVn?: string;
  // Indonesian
  shopNameId?: string;
  baseCategoryId?: string | null;
  secondCategoryId?: string | null;
  aiCategoryId?: string | null;
  addressId?: string;
  hashTagId?: string;
  descriptionId?: string;
  // Thai
  shopNameTh?: string;
  baseCategoryTh?: string | null;
  secondCategoryTh?: string | null;
  aiCategoryTh?: string | null;
  addressTh?: string;
  hashTagTh?: string;
  descriptionTh?: string;
  // Russian
  shopNameRu?: string;
  baseCategoryRu?: string | null;
  secondCategoryRu?: string | null;
  aiCategoryRu?: string | null;
  addressRu?: string;
  hashTagRu?: string;
  descriptionRu?: string;
  openTime: string | null;
  tel: string | null;
  /** Association member — list name-dot is drawn red (#FF3737). */
  fromAssociation?: boolean;
  naverLink: string | null;
  /** Shop homepage URL — rentcar detail “홈페이지” QR when set. */
  homepage?: string | null;
  naverRating: number | null;
  images: ShopImage[];
  /** Present on rentcar rows — distance/duration from the kiosk. */
  route?: ShopRoute | null;
}
