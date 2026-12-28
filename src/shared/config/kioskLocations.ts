import type { KioskId, KioskLayoutId, KioskScreenId } from '../types/kiosk';

/**
 * Per-location kiosk configuration.
 *
 * The three deployments share ONE visual design (the Insadong theme) — they are
 * NOT separate themes. Only two things differ by location, taken from the Figma
 * frames `#W001=북인사마당 + #W002=인사동쉼터` (홈-01) vs `#W003=남인사마당 (카드단말기 있음)` (홈-02):
 *   1. the 2nd home-grid tile — 인사랑(준비중) for W001/W002, 위드마켓 for W003;
 *   2. W003 has a card-payment terminal.
 *
 * Selected at runtime from the persisted `kioskId` — the single source of truth
 * is electron-store (see KioskConfigStore), set per machine via provision-kiosk.ps1.
 * There is NO env override; one build serves every location.
 */
export type KioskLocationCode = 'W001' | 'W002' | 'W003' | 'W004' | 'W005' | 'W008' | 'W009' | 'W011' | 'W012' | 'W013' | 'W014' | 'W015' | 'W202';

/**
 * Content-branch code the v2 witteria endpoints are keyed by
 * (`/api/kiosks/{region}/banners/v2`, `/api/shops/v2?region=`, …) — it replaced
 * the device number (`kioskId`). The API accepts exactly these eight values
 * (case-insensitive) and answers 400 KIOSK4009 for anything else. The three 롯데 branches joined
 * the list on the server in 2026-11 (stage, checked 2026-11-18); `LOTTE_HONGDAE` (롯데시네마
 * 홍대입구, kiosk 15) followed (stage, checked 2026-12-07).
 */
export type ContentRegion =
  | 'INSADONG_NORTH'
  | 'INSADONG_CENTER'
  | 'INSADONG_SOUTH'
  | 'OSAEK'
  | 'HWASEONG'
  | 'JEJU_AIRPORT'
  | 'JEJU_PORT'
  | 'JEJU_HERITAGE'
  | 'LOTTE_WORLD_MALL'
  | 'LOTTE_CHEONGNYANGNI'
  | 'LOTTE_STARCITY'
  | 'LOTTE_HONGDAE';

export interface KioskLocationTile {
  screen: KioskScreenId;
  label: string;
  icon: string;
}

/** Weather query coordinates (OpenWeatherMap lat/lon) for a deployment. */
export interface GeoCoordinates {
  lat: number;
  lon: number;
}

/**
 * Digicon `together_with` code — the mascot a 같이찍기 (together) photo is
 * composited with: '2'=인사, '3'=정이, '4'=휴, '5'=하영. ('GROUP'=인사+정이 exists
 * but no kiosk uses it.) Each location must send ITS OWN character; the server
 * defaults to '2' when the field is absent, which is right for exactly one
 * venue and wrong for every other.
 */
export type AiCompanionCode = '2' | '3' | '4' | '5';

export interface KioskLocation {
  code: KioskLocationCode;
  /** Human name of the physical location. */
  name: string;
  /**
   * Content branch for the v2 endpoints. `null` for a venue that has no CMS rows
   * (KADA W202) — its services skip the fetch rather than send a region the API
   * would reject.
   */
  region: ContentRegion | null;
  /** React layout family — W001/W002 = INSADONG, W003 = NAM_INSADONG (separable
   *  design), W008/W009 = JEJU_AIRPORT (one 제주 design, two venues). */
  layout: KioskLayoutId;
  /**
   * The 2nd home-grid tile (the only home difference between locations).
   *
   * Optional because not every venue HAS a home grid: KADA (W202) draws a
   * single bespoke home screen with one destination, so there is no slot for
   * this to fill. Only InsadongHome consumes it.
   */
  secondTile?: KioskLocationTile;
  /** Has a physical card-payment terminal (남인사마당 W003, 오색시장 W004). */
  hasCardTerminal: boolean;
  /**
   * Whether this kiosk runs the 기부 (donation) web app — it takes the 지도 tile's
   * grid slot, so the two are mutually exclusive.
   *
   * This is the AUTHORED default, used only until the buttons API is cached
   * (cold start / offline). The live CMS is the real authority: see
   * useHasDonationTile, which prefers a 기부 row in the API response. Keep this
   * in sync with the CMS so a first boot with no network still looks right.
   */
  hasDonation: boolean;
  /** Mascot for 같이찍기 photos at this location — see {@link AiCompanionCode}.
   *  Applies to BOTH the kiosk's own photo flow and donation-initiated captures.
   *  (Note the donation app's own CHROME is deliberately identical everywhere —
   *  see WEB_EMBED_URLS.donation. This is the photo character, not the palette.) */
  aiCompanion: AiCompanionCode;
  /** Weather coordinates for this physical location (OpenWeatherMap query). */
  coordinates: GeoCoordinates;
  /**
   * Degrees CLOCKWISE the APP must turn the raw camera frame to stand upright.
   *
   * One value drives BOTH consumers, which must never disagree:
   *   · the live preview  (JejuCameraGuide .feed)
   *   · the captured JPEG (useKioskCamera.capture) — the AR API must receive
   *     the upright photo, not the raw sideways frame
   *
   * ── 제주 is 0 even though its cameras are mounted sideways ─────────────
   * The 제주 Elgatos are mounted rotated 90°, but the rotation is applied in
   * WINDOWS (Settings > Bluetooth & devices > Cameras), so the driver already
   * hands over an upright portrait frame — 1080x1920 rather than 1920x1080.
   * Rotating again here would turn it a second time and land every AR photo on
   * its side. Exactly one of the two may rotate, and as of 2026-09-02 that is
   * the driver (changed from 90 on the operator's decision).
   *
   * THE COST OF THAT CHOICE, so it is not a surprise later: this value ships
   * with the build, the Windows setting does not. A driver update, an OS
   * reimage or a swapped camera silently drops the rotation, and the symptom is
   * sideways photos with no code change to blame. If a 제주 kiosk starts
   * producing sideways AR results, check the camera's rotation in Windows
   * BEFORE looking anywhere else.
   *
   * ── And never rotate the ZED ──────────────────────────────────────────
   * The same Windows setting exists for the ZED 2i and must stay at 0. It does
   * not turn that camera, it restacks the two stereo eyes in the buffer
   * (2560x720 side by side becomes 720x2560 stacked), and the ZED SDK can then
   * no longer split them: it refuses the device outright with CAMERA NOT
   * DETECTED. The height pipeline needs no rotation of any kind — it derives
   * up from the fitted floor plane. See zed-height/README.md.
   */
  cameraRotation: 0 | 90 | 180 | 270;
  /**
   * The rotation WINDOWS applies to the Elgato (Settings > Bluetooth & devices >
   * Cameras), in degrees clockwise — the 제주 Elgatos are set to "rotate 90°
   * left", i.e. 270. Absent where the driver does not rotate.
   *
   * Nothing in the photo path reads this: the driver already hands over an
   * upright portrait frame and `cameraRotation` stays 0 (see above). It exists
   * for the one consumer that can recover when that Windows setting is lost.
   * 유동인구 counting knows a quarter-turned driver must produce a PORTRAIT frame;
   * when it gets a landscape one instead, the setting has been dropped (driver
   * update, reimage, swapped camera), and it turns the frame itself rather than
   * watching people walk up and down a sideways picture and counting nobody.
   */
  cameraDriverRotation?: 90 | 180 | 270;
  /**
   * Offer this site in the 지점 설정 window only on a build that talks to a STAGE
   * server (2026-11-26, 롯데 W012~W014): the stage server has these kiosks
   * (V224) and the production server does not yet, so a production PC set to one
   * would send every shot and touch to an id the server rejects. The office test
   * kiosk previews it with its pin either way (testRig.ts).
   */
  setupStageOnly?: true;
  /**
   * The content sheets' per-site row suffix (`Key@W010`) when it is not this
   * site's own code. The 제주 sheet was written before the 2026-11-25 server
   * renumber (V224) — 유산본부 rows are `@W010` — and the production app still
   * reads them that way, so it keeps the old suffix and the app maps to it here.
   * The 롯데 sheet moved to the sites' own codes (`@W012`~`@W015`) on 2026-12-07
   * and needs no entry. See {@link sheetSiteOf}.
   */
  sheetSite?: string;
  /**
   * Fewest photos this venue must have each day (2026-11-13, agreed with the
   * venue). When the day's count is short the kiosk takes the photo itself —
   * only on an untouched home screen with nobody in front of the camera — 10:00
   * to 19:59, spread so the minimum is reached by 19:00 (AutoShotService). The
   * shot is counted like any other and marked `autoShot` in its record.
   */
  autoShotDailyMin?: number;
  /**
   * Count only the kiosk's own 자동 촬영 toward `autoShotDailyMin`, so the venue
   * gets that many on top of whatever visitors take (북인사광장, 2026-12-28).
   * Without it visitor photos count first and the kiosk only fills the gap (제주).
   * Not a guarantee: a square with somebody always in frame gets fewer, because
   * the kiosk never photographs people on its own.
   */
  autoShotSeparate?: true;
  /**
   * `kioskId` to send to the SHOP API (`/api/shops?kioskId=`) when it differs
   * from this kiosk's own W-code number.
   *
   * Normally the two are the same — W004's shops are at `?kioskId=4`. The old
   * 제주공항 code (then W006) was the exception when its catalogue was filed
   * under 7 (2026-08-12: `?kioskId=6` returned `data: []`, `?kioskId=7` returned
   * 310 rows). Re-checked 2026-08-24, id 6 carried the rows again and the
   * override was dropped.
   *
   * 2026-10-26 the device ids moved: 제주공항 W008 → 8, 여객터미널 W009 → 9,
   * 유산본부 W011 → 11 (W010 → 10 is the HQ 1-monitor PC since V224). Id 6 is the office rig WITH-I-001, not a 제주 venue.
   * Each 제주 kiosk uses its plain W-code number.
   * Do NOT copy an override onto a new 제주 kiosk without re-checking which
   * number actually carries the rows and the right route origin.
   *
   * ⚠ SUPERSEDED (2026-10-02): the shop catalogue moved to `/api/shops/v2?region=`
   * (see {@link KioskLocation.region}), which ignores this field and the
   * per-machine `shopApiKioskId` override. Kept only so provisioned machines that
   * still carry it keep loading their config.
   *
   * This is SHOP-ONLY. The per-kiosk endpoints (`/api/kiosks/{n}/banners`,
   * `/buttons`, `/subtitles`, stats, update-command) still key off the W-code
   * number — W008 → 8, W009 → 9, W011 → 11 — so `KioskService.kioskNum()`
   * deliberately ignores this field. See ShopService.
   */
  shopApiKioskId?: number;
}

/** Insadong, Seoul — W001–W003 (북/남인사마당, 인사동쉼터). */
const INSADONG_COORDS: GeoCoordinates = { lat: 37.5744, lon: 126.9849 };
/** 오산시 오색시장 — W004. */
const OSAN_COORDS: GeoCoordinates = { lat: 37.1499, lon: 127.0773 };
/** 화성휴게소 (화성시) — W005. */
const HWASEONG_COORDS: GeoCoordinates = { lat: 37.1996, lon: 126.8312 };
/** 제주국제공항 (제주시 용담이동) — W008. */
const JEJU_AIRPORT_COORDS: GeoCoordinates = { lat: 33.5104, lon: 126.493 };
/** 제주국제여객터미널 (제주시 임항로) — W009. Its own coordinates, ~5km east of the
 *  airport: close enough that the weather usually agrees, far enough that reusing
 *  the airport's would be a guess rather than this kiosk's location. */
const JEJU_TERMINAL_COORDS: GeoCoordinates = { lat: 33.5237, lon: 126.5427 };
/** 세계자연유산본부 — W011. Coordinates are the 제주세계자연유산센터 (거문오름,
 *  제주시 조천읍 선교로 569-36), the venue's visitor building — inland and ~25km
 *  east of 제주시내, so its weather genuinely differs from the other two 제주
 *  kiosks'. Weather-grade precision; re-verify against the machine's actual
 *  site at provisioning if the kiosk lands elsewhere in the complex. */
const JEJU_HERITAGE_COORDS: GeoCoordinates = { lat: 33.4557, lon: 126.7126 };

/**
 * KADA W202 — Học viện Công nghệ Bưu chính Viễn thông (PTIT), Hà Đông, Hà Nội.
 * The first deployment outside Korea, so this is the only entry whose weather
 * query leaves the KMA's coverage; OpenWeatherMap answers for Hanoi the same way
 * it does for the domestic venues.
 */
/** 롯데월드몰 (서울 송파구 올림픽로 300) — W012. Weather-grade precision. */
const LOTTE_WORLD_MALL_COORDS: GeoCoordinates = { lat: 37.5126, lon: 127.1025 };
/** 롯데백화점 청량리점 — W013. Weather-grade precision. */
const LOTTE_CHEONGNYANGNI_COORDS: GeoCoordinates = { lat: 37.5803, lon: 127.0469 };
/** 롯데백화점 건대스타시티점 — W014. Weather-grade precision. */
const LOTTE_KONKUK_COORDS: GeoCoordinates = { lat: 37.5376, lon: 127.073 };
/** 롯데시네마 홍대입구점 (와이즈파크, 서울 마포구 양화로 176) — W015. Weather-grade precision. */
const LOTTE_HONGDAE_COORDS: GeoCoordinates = { lat: 37.5563, lon: 126.9234 };

const KADA_COORDS: GeoCoordinates = { lat: 20.9806, lon: 105.7876 };

const INSARANG_TILE: KioskLocationTile = { screen: 'insarang', label: '인사랑(준비중)', icon: 'insarang' };
const MARKET_TILE: KioskLocationTile = { screen: 'market', label: '위드마켓', icon: 'market' };

// 기부 is deployed on W001–W005. W003/W004/W005 have carried it from the start;
// W001/W002 joined with the 인사>홈 4×4 redesign, whose 홈-01 frame draws 기부 and
// 인사동 지도 side by side (they used to share one slot). The `buttons` CMS has not
// caught up — it still carries a 기부 row only for kiosks 3/4/5 (line 6 position 2),
// with 지도 dropped there and the reverse on 1/2 — so on Insadong this flag, not the
// CMS, is what puts the tile on screen (see InsadongHome).
//
// CAUTION for W001/W002: hasCardTerminal is still false there. The donation webview
// loads and the tile works, but card payment posts to the embedded loopback agent
// (127.0.0.1:8080) and there is no TL-3800 on those two machines to answer it — the
// flow cannot complete until terminals are fitted. W003/W004/W005 have one.
export const KIOSK_LOCATIONS: Record<KioskLocationCode, KioskLocation> = {
  W001: { code: 'W001', name: '북인사광장', region: 'INSADONG_NORTH', layout: 'INSADONG', secondTile: INSARANG_TILE, hasCardTerminal: false, hasDonation: true, aiCompanion: '2', coordinates: INSADONG_COORDS, cameraRotation: 0, autoShotDailyMin: 10, autoShotSeparate: true },
  W002: { code: 'W002', name: '인사동쉼터', region: 'INSADONG_CENTER', layout: 'INSADONG', secondTile: INSARANG_TILE, hasCardTerminal: false, hasDonation: true, aiCompanion: '2', coordinates: INSADONG_COORDS, cameraRotation: 0 },
  W003: { code: 'W003', name: '남인사광장', region: 'INSADONG_SOUTH', layout: 'NAM_INSADONG', secondTile: MARKET_TILE, hasCardTerminal: true, hasDonation: true, aiCompanion: '2', coordinates: INSADONG_COORDS, cameraRotation: 0 },
  // 오색시장 also has a physical card-payment terminal (like 남인사마당 W003), so it
  // takes the payment result flow (위드마켓 webview + save QR, result image on Monitor 2).
  W004: { code: 'W004', name: '오산시 오색시장', region: 'OSAEK', layout: 'OSAN', secondTile: MARKET_TILE, hasCardTerminal: true, hasDonation: true, aiCompanion: '3', coordinates: OSAN_COORDS, cameraRotation: 0 },
  // 화성휴게소's TL-3800 exists for the 기부 (donation) app ONLY — unlike W003/W004
  // the terminal does NOT put the photo flow onto the 위드마켓 result screen; its
  // photo result stays the plain image + save QR (see PhotoWorkflow's
  // showsMarketResult).
  W005: { code: 'W005', name: '화성휴게소', region: 'HWASEONG', layout: 'HWASEONG', secondTile: INSARANG_TILE, hasCardTerminal: true, hasDonation: true, aiCompanion: '4', coordinates: HWASEONG_COORDS, cameraRotation: 0 },
  // 제주공항 W008 — has a TL-3800 terminal and runs 기부, like W003–W005.
  // The terminal does NOT put the photo flow onto the 위드마켓 result screen;
  // the finished photo is the plain image + save QR (see PhotoWorkflow's
  // showsMarketResult), and the home 위드마켓 card does not open.
  // TODO(제주): `secondTile` is provisional — the home grid is redefined by the
  // Jeju Figma (it only matters for layouts that consume it).
  //
  // `aiCompanion` is now 하영('5'), the venue's own mascot: Digicon added the code
  // in the 2026-08-25 AR spec, closing the gap this line used to carry. Until
  // then it sent 인사('2'), so 같이찍기 photos composited the Insadong character
  // while the screen next to them said "사진촬영 (with '하영')" — the UI has always
  // promised 하영 (see Photo_SelectTogether and the two 하영 home tiles).
  W008: { code: 'W008', name: '제주국제공항', region: 'JEJU_AIRPORT', layout: 'JEJU_AIRPORT', secondTile: MARKET_TILE, hasCardTerminal: true, hasDonation: true, aiCompanion: '5', coordinates: JEJU_AIRPORT_COORDS, cameraRotation: 0, cameraDriverRotation: 270, autoShotDailyMin: 10 },
  // 제주국제여객터미널 W009 — the CMS name is `#W009-제주시=제주국제여객터미널`. It runs
  // the SAME design as 제주공항: one JEJU_AIRPORT layout, one Localization_Jeju tab,
  // the same 하영 mascot rows, the same 310-row 제주 shop catalogue.
  //
  // Verified against the live CMS on 2026-08-24, `/api/kiosks/7/buttons` (21 rows,
  // ids 150–170) is byte-for-byte 제주공항's grid with ONE row changed: line 6
  // position 4 is 크루즈 운항 where W008 has 렌트카. Everything else — 기부 (hence
  // hasDonation), 탐나오, 지역화폐, TAX-FREE, the two 하영 tiles — is identical.
  //
  // No `shopApiKioskId`: the plain W-code number (9) is this terminal's device id.
  // `aiCompanion` is 하영('5'), exactly like W008 — same venue mascot, same
  // Localization_Jeju rows, and the two were always meant to move together.
  W009: { code: 'W009', name: '제주국제여객터미널', region: 'JEJU_PORT', layout: 'JEJU_AIRPORT', secondTile: MARKET_TILE, hasCardTerminal: true, hasDonation: true, aiCompanion: '5', coordinates: JEJU_TERMINAL_COORDS, cameraRotation: 0, cameraDriverRotation: 270, autoShotDailyMin: 10 },
  // 세계자연유산본부 W011 — the CMS name is `#W011-제주시=세계자연유산본부` (the sheet's
  // 비고 column calls the venue 제주유산문화센터). Same 제주 design, but its OWN
  // JEJU_HERITAGE layout because its mascot is 유산, not 하영 — the shared
  // Localization_Jeju tab is disambiguated per layout (see
  // LocalizationSyncParser.VENUE_MASCOTS), so the two mascots cannot share one
  // layout id.
  //
  // Verified against the live CMS on 2026-08-24: `/api/kiosks/8/buttons` (21 rows,
  // ids 171–191) is byte-for-byte W009's grid — 크루즈 운항 included, NOT 렌트카 —
  // with the two mascot rows renamed: line 6 positions 2/3 are 안녕 '유산' /
  // 도와줘 '유산'. 기부 is seeded (id 186), hence hasDonation.
  //
  // No `shopApiKioskId`: the plain W-code number (10) is this venue's device id.
  // (2026-08-24 the same catalogue answered `?kioskId=8`, the id this venue had then.)
  // TODO(제주 W011): hasCardTerminal mirrors W008/W009 (the 기부 flow pays through
  // the loopback agent) — confirm the venue actually receives a TL-3800 at install.
  // TODO(제주 W011): `aiCompanion` still sends 인사('2'). W008/W009 moved to
  // 하영('5') when Digicon added that code (2026-08-25), but there is STILL no
  // 유산 code, and this venue's mascot is 유산 — so both options are wrong here.
  // '2' is kept deliberately rather than borrowing W008/W009's '5': this kiosk
  // has its own JEJU_HERITAGE layout precisely to keep 하영 off a 유산 machine
  // (LocalizationSyncParser.VENUE_MASCOTS rewrites every 하영 row to 유산), so
  // compositing 하영 would contradict the one rule this layout exists to enforce.
  // Revisit when Digicon ships a 유산 code.
  W011: { code: 'W011', name: '세계자연유산본부', region: 'JEJU_HERITAGE', layout: 'JEJU_HERITAGE', secondTile: MARKET_TILE, hasCardTerminal: true, hasDonation: true, aiCompanion: '2', coordinates: JEJU_HERITAGE_COORDS, cameraRotation: 0, cameraDriverRotation: 270, sheetSite: 'W010' },
  // 롯데 W012~W014 — the server has these three branches since 2026-11 (stage), so shops,
  // banners, buttons, backgrounds, subtitles and outfits come through the same region-keyed
  // services as every other kiosk. The 롯데-only endpoints (상영 시간표 · 오늘의 사연 · 영화 나눔)
  // are keyed by kiosk number — see LotteService. `aiCompanion` is the API's default only:
  // Digicon has no 롯데 mascot (로시) yet. The 롯데 photo flow shows 같이찍기 anyway (2026-11-19
  // request), so its composites use '2' (인사) until Digicon gives 로시 a code — change it here.
  W012: { code: 'W012', name: '롯데월드몰', region: 'LOTTE_WORLD_MALL', layout: 'LOTTE', hasCardTerminal: true, hasDonation: false, aiCompanion: '2', coordinates: LOTTE_WORLD_MALL_COORDS, cameraRotation: 0, setupStageOnly: true },
  W013: { code: 'W013', name: '롯데백화점 청량리점', region: 'LOTTE_CHEONGNYANGNI', layout: 'LOTTE', hasCardTerminal: true, hasDonation: false, aiCompanion: '2', coordinates: LOTTE_CHEONGNYANGNI_COORDS, cameraRotation: 0, setupStageOnly: true },
  W014: { code: 'W014', name: '롯데백화점 건대스타시티점', region: 'LOTTE_STARCITY', layout: 'LOTTE', hasCardTerminal: true, hasDonation: false, aiCompanion: '2', coordinates: LOTTE_KONKUK_COORDS, cameraRotation: 0, setupStageOnly: true },
  // W015 롯데시네마 홍대입구점 (와이즈파크) — added 2026-12-07 as a COPY of W014: the same design and,
  // until its own content arrives, W014's bundled pictures; its sheet rows are its own (`@W015`).
  // Its server data is its own: region LOTTE_HONGDAE, kiosk 15 (stage, checked 2026-12-07).
  W015: { code: 'W015', name: '롯데시네마 홍대입구점', region: 'LOTTE_HONGDAE', layout: 'LOTTE', hasCardTerminal: true, hasDonation: false, aiCompanion: '2', coordinates: LOTTE_HONGDAE_COORDS, cameraRotation: 0, setupStageOnly: true },
  // KADA W202 — Korea-ASEAN Digital Academy, Vietnam Chapter (PTIT, Hà Nội).
  //
  // The first NON-KOREAN deployment, and the first that is not a tourism kiosk.
  // It is deliberately the thinnest entry in this table:
  //   · no `secondTile`      — the KADA home is one bespoke screen, not a grid
  //   · hasCardTerminal false — no TL-3800 ships with this machine
  //   · hasDonation false     — 기부 is a Korean-market flow with no VN equivalent
  //
  // `aiCompanion` is 인사('2'). That is NOT a considered choice of character so
  // much as the only safe one: Digicon's `together_with` enum has no KADA code,
  // and '2' is what the AR server already defaults to when the field is absent,
  // so sending it changes nothing. The KADA photo screen never offers 같이찍기
  // (see KadaKiosk's PHOTO_MODES), so no visitor should ever see a composited
  // mascot here — revisit only if that flow is switched on for this venue.
  W202: { code: 'W202', name: 'Korea-ASEAN Digital Academy', region: null, layout: 'KADA', hasCardTerminal: false, hasDonation: false, aiCompanion: '2', coordinates: KADA_COORDS, cameraRotation: 0 },
};

/**
 * True for every 제주-design layout (JEJU_AIRPORT W008/W009, JEJU_HERITAGE W011).
 * The two layout ids exist only to split the mascot rows of one shared sheet —
 * design-family checks (photo chrome and friends) must treat them as one.
 */
export function isJejuLayout(layout: KioskLayoutId): boolean {
  return layout === 'JEJU_AIRPORT' || layout === 'JEJU_HERITAGE';
}

/**
 * True for the 인사동 design family — W001/W002 (INSADONG) and W003
 * (NAM_INSADONG). The two ids split the home grid, not the design; anything
 * asking "is this 인사동" wants both.
 */
export function isInsadongLayout(layout: KioskLayoutId): boolean {
  return layout === 'INSADONG' || layout === 'NAM_INSADONG';
}

/**
 * True where the photo countdown waits for the visitor's OPEN PALM instead of
 * starting on a timer.
 *
 * ★ This lives here, rather than being spelled out at each call site, because
 * it is read from BOTH processes' windows and they must never disagree:
 *   · Monitor 1 (PhotoWorkflow → photoChrome.gestureCapture) arms the gate
 *   · Monitor 2 (CustomerDisplay) runs detection on the camera guide
 * Arming the gate on a screen that draws no chips is not a cosmetic mismatch —
 * it is a silent ~30s stall until the fallback timer fires, which is exactly
 * why the 2026-08-24 fleet-wide rollout was reverted two days later.
 *
 * ── 제주-only again (2026-09-29) ───────────────────────────────────────
 * 인사동 took this on 2026-09-28 and gave it back a day later: the venue wants
 * its ORIGINAL Monitor 2 camera screen, and that screen cannot host the gate.
 * JejuCameraGuide is the screen that hosts the gate, while the legacy screen tells the visitor
 * "10초후에 촬영이 됩니다" — timer copy that a palm gate would contradict. So the
 * pair travels together, both reverted rather than half.
 *
 * ★ Only the COUNTDOWN and the camera screen went back. 인사동 keeps the rich
 * outfit picker (photoChrome.richOutfit) and the 게임존
 * (photoChrome.waitingGames) — those are separate capabilities for exactly this
 * reason, so one can be withdrawn without disturbing the others.
 *
 * ── 롯데 joined 2026-11-20 ─────────────────────────────────────────────
 * 롯데 has both halves the gate needs: the rich outfit picker (photoChrome.richOutfit) and, by this
 * same predicate, JejuCameraGuide on Monitor 2 with its palm / fist guide (capture-guide.png — no
 * 제주 branding in it). Its camera is mounted upright (cameraRotation 0).
 */
export function usesGestureCapture(layout: KioskLayoutId): boolean {
  return isJejuLayout(layout) || layout === 'LOTTE';
}

/**
 * True where a ZED 2i measures the visitor during the photo (HeightService) and the
 * sizes ride the shot upload (StatsService → /api/stats/shots/measurement).
 *
 * ★ One predicate for both, because they must agree: sampling without the v2 upload
 * throws every measurement away, and the v2 upload without sampling sends nulls.
 *
 * 제주 (W008/W009/W011) since 2026-10; 롯데 (W012–W014) joined 2026-11-25. Both arm
 * the palm gate first (usesGestureCapture), which is what gives the sidecar its
 * 15–30 s still window. A kiosk with no ZED plugged in only costs a null height.
 * HEIGHT_ENABLED=false still switches it off per machine.
 */
export function usesHeightMeasurement(layout: KioskLayoutId): boolean {
  return isJejuLayout(layout) || layout === 'LOTTE';
}

/**
 * True for the KADA design family (W202). Used wherever a subsystem built for
 * the Korean venues has to be switched OFF rather than reconfigured — the CMS
 * localization sheets, the buttons/banners catalogues, the 8-language selector.
 */
export function isKadaLayout(layout: KioskLayoutId): boolean {
  return layout === 'KADA';
}

/** Resolve a location by kiosk id, falling back to W001 (북인사마당). */
/** The suffix this site's rows carry in the content sheets (`Key@<suffix>`) — see {@link KioskLocation.sheetSite}. */
export function sheetSiteOf(kioskId: string): string {
  return (KIOSK_LOCATIONS as Record<string, KioskLocation | undefined>)[kioskId]?.sheetSite ?? kioskId;
}

export function getKioskLocation(kioskId: KioskId): KioskLocation {
  return KIOSK_LOCATIONS[kioskId as KioskLocationCode] ?? KIOSK_LOCATIONS.W001;
}

/**
 * The English site title each layout's header shows (INSADONG, OSAEK MARKET, …) —
 * screens that sit outside the layout header (기부) reuse it so the two match.
 */
const LAYOUT_TITLES: Record<KioskLayoutId, string> = {
  INSADONG: 'INSADONG',
  NAM_INSADONG: 'INSADONG',
  OSAN: 'OSAEK MARKET',
  HWASEONG: 'HWASEONG S/A',
  JEJU_AIRPORT: 'JEJU',
  JEJU_HERITAGE: 'JEJU',
  KADA: 'KADA',
  LOTTE: 'LOTTE',
};

/** English site title for a kiosk's header — see {@link LAYOUT_TITLES}. */
export function getKioskTitle(kioskId: KioskId): string {
  return LAYOUT_TITLES[getKioskLayout(kioskId)];
}

/** React layout family for a kiosk — derived from kioskId. */
export function getKioskLayout(kioskId: KioskId): KioskLayoutId {
  return getKioskLocation(kioskId).layout;
}

/** Weather coordinates for a kiosk — derived from kioskId (falls back to Insadong). */
export function getKioskCoordinates(kioskId: KioskId): GeoCoordinates {
  return getKioskLocation(kioskId).coordinates;
}

/**
 * Camera mount rotation for a kiosk — see {@link KioskLocation.cameraRotation}.
 * 0 (upright, the W001 fallback) until the display window's kioskId resolves,
 * which is long before any camera mode can be reached.
 */
export function getCameraRotation(kioskId: KioskId): 0 | 90 | 180 | 270 {
  return getKioskLocation(kioskId).cameraRotation;
}

/**
 * The shop API's `kioskId` for a kiosk, or `undefined` when it is just the
 * W-code number. Authored in {@link KIOSK_LOCATIONS} so a machine works from a
 * plain `provision-kiosk.ps1 W008` with no `-ShopId` — see
 * {@link KioskLocation.shopApiKioskId} for why this is shop-only.
 */
export function getShopApiKioskId(kioskId: KioskId): number | undefined {
  return getKioskLocation(kioskId).shopApiKioskId;
}

/** The v2 API `region` for a kiosk, or `null` when the venue has no CMS content. */
export function getKioskRegion(kioskId: KioskId): ContentRegion | null {
  return getKioskLocation(kioskId).region;
}
