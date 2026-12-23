/**
 * 제주공항 (W008) AR 한복체험 — outfit selection.
 *
 * Figma 6258:48134 · 48264 (개인정보 처리방침) · 48326 · 48469 · 48575 · 48693 ·
 * 49124. A 제주-specific replacement for the shared `HanbokSelect` step: same
 * place in the workflow, same `onCapture` contract, different layout — and,
 * unlike the shared step, no locally-authored category list at all.
 *
 * ── Outfits AND their tabs come from the API ──────────────────────────
 * `GET /api/outfits`, cached in SQLite by OutfitService and grouped by
 * registered `categoryName` in `useOutfitStore`. They used to be a build-time
 * PNG glob, which meant a rebuild and a fleet redeploy to add one; the bundle
 * survives only as the offline fallback.
 *
 * ★ The tab row is `GET /api/outfits/categories` and NOTHING ELSE — one tab per
 * registered category, in the operator's `sortOrder`, labelled in the visitor's
 * language by the operator. No tab is authored here, not even a pinned one: a
 * locally-added tab would outlive the category behind it and a locally-written
 * label would silently contradict the admin web. The eight hardcoded 제주 names
 * (제주 / 한복 / 직업의상 / 일상의상 / 브랜드 / 프로모션 / 기념일 / K-CULTURE) and
 * their merges are gone. Consequences worth knowing:
 *   · `brand` now reads 이벤트 and `w=model` reads 모델 — that is what the
 *     operator actually set, not a translation slip.
 *   · `New Outfit` (12 outfits, the second-largest category) had NO tab and was
 *     unreachable. It is registered and labelled 직업복, so it now has one.
 *   · 제주 IS registered now (`'Jeju'`, id 12 — added late, so the API lists it
 *     last) but carries ZERO outfits (checked 2026-08-24: 65 outfits, none with
 *     that categoryName), so its tab honestly shows 준비 중인 의상입니다. The
 *     moment the operator uploads outfits under it, the tab fills itself AND
 *     jumps to the head of the row as the landing tab with step ② — see the
 *     reorder note above `tabs`. 기념일 remains unregistered entirely.
 *   · An empty tab row means the catalogue has never synced AND the bundled
 *     fallback is empty. There is nothing local left to draw in that case.
 *
 * ── The chip row is the category's own sub-categories ────────────────
 * The design's chip row (6258:48326 / 48134, 1266…1386 on the 한복 frames) was
 * left undrawn for as long as a tab was exactly one category and there was
 * nothing to choose between. The catalogue since grew sub-categories — 한복,
 * 직업의상 and 일상의상 each carry 남자/여자 — so the row draws itself for a
 * category that has them and stays absent for one that does not, which is every
 * category on the older catalogue and the rest of them on the newer one.
 *
 * Nothing is pre-picked and a second tap clears the pick: unpicked means the
 * whole category, which is also the only honest reading where `subCategoryId`
 * is null on every outfit. Like the tabs, not one chip is authored here.
 *
 * ★ The chips are ALSO the gender the AR request is sent with. The merge that
 * created them retired the `w=` / `m=` category prefixes, and the codes beneath
 * them carry no `-F` / `-M` either, so the sub-category is the only signal left
 * — see `genderOf` in OutfitService.
 *
 * ── ← → at the end of that band (7489:67510…67516) ───────────────────
 * The strip has always been draggable and nothing on screen said so, so the
 * 한복 catalogue past the drawn ten was reachable only by a visitor who guessed
 * to swipe. The band now ends in the frame's 85px pair, which pages the strip a
 * whole view at a time (`SwipeNav`, shared with the 인사동 / 오색 / 화성 picker).
 * They are drawn for a tab that overflows even when it has no chips, so the
 * band opens for them alone — which is the one thing `--lr-sub` has to know
 * about in ♿.
 *
 * ── 배경 테마 comes from the API ──────────────────────────────────────
 * The plates are the ACTIVE backgrounds assigned to THIS kiosk
 * (`GET /api/kiosks/{kioskNum}/backgrounds`, cached in SQLite by
 * BackgroundService and served through `useBackgroundStore`). A kiosk with none
 * assigned gets an empty list — a legitimate answer, not a failure — and step
 * ② STILL DRAWS: the heading and the band stay, with 준비 중인 배경입니다 in
 * place of the tiles, the same way an empty tab answers in the strip above.
 * Dropping the step instead (what this did until 2026-08-27) silently re-laid
 * the whole 제주 tab out as a two-row grid, so an operator who had simply not
 * assigned a background yet saw a different PAGE rather than an empty section.
 * The pick reaches the AR request: it rides
 * `onCapture` → `selectStyle` into the workflow and is sent as
 * `background_to_use`. Picking NOTHING is normal (no plate is pre-selected) and
 * sends `change_background=false` — see ARImageTransport for why that field is
 * always sent rather than omitted.
 *
 * ★ Step ② rides the 제주 TAB, not "the first tab" (2026-08-27, Figma
 * 6530:10400). It used to ride the landing tab — where it sat back when the
 * landing tab was a hardcoded 제주 — and prod quietly broke that: `Jeju` is
 * registered (id 12) but carries ZERO outfits, so the reorder below leaves it
 * LAST and step ② landed on 한복 instead, which drew the 제주 tab as a plain
 * two-row grid and 한복 as the one-row-plus-backgrounds view. Both tabs showed
 * the other one's design. Matching on the registered CODE fixes it wherever the
 * operator puts the tab.
 *
 * The 사진촬영안내 card is on EVERY condition — the 제주 tab drops it into the
 * banner band (and draws no banner), every other tab hangs it above the banner
 * — so the 한복 설명 page is reachable from anywhere.
 *
 * ── 2026-09-08 redraw (6258:48134 · 48469) ───────────────────────────
 * Both frames re-issued; every y in the CSS's map still checks out against them,
 * so only three things actually moved:
 *   · the tab row is drawn as 10 tabs in 5 × 350 columns rather than 8 in 4 ×
 *     420, which is a different GAP — see `.catsTight` in the CSS.
 *   · the chip row gained the 박술녀 attribution on the 한복 tab
 *     (HANBOK_BRAND_NOTE below).
 *   · step ② gained a leading 배경 없음 tile there — since DROPPED (2026-09-11)
 *     to match 6530:10400, which draws photo tiles only: the blank plate read
 *     as a broken first image. A second tap on the picked tile clears it.
 *
 * ── ♿ 베리어프리 (Figma 6327:85598 · 6422:25455 · 6418:10583) ─────────
 * The ♿ button on the left rail — the third and last control there — now has a
 * layout to switch to. Both tab conditions get one, and they differ from each
 * other the same way the standard ones do (제주: one outfit row plus the theme
 * band; everything else: two outfit rows and the chip band). The whole reachable
 * stack drops into the visitor's reach, the 사진촬영안내 card takes the band
 * under the header instead of the bottom of the page, the promo banner goes, and
 * 제주's two steps become one heading. The measurements live in the CSS's two y
 * maps; what the markup decides is listed at `lowReachTheme` below.
 */
import { useEffect, useMemo, useState } from 'react';
import { Camera } from 'lucide-react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Grid, FreeMode } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/grid';
import 'swiper/css/free-mode';
import { usePhotoChrome } from './photoChrome';
import { getKioskLocation } from '@shared/config/kioskLocations';
import { HANBOK_INFO, PRIVACY } from './photoTexts';
import hanbokInfo from '@renderer/assets/photos/insadong/hanbok/hanbok-info.png';
import { t, sheetText, tExact } from '@renderer/lib/loc';
import type { CaptureMode } from './HanbokSelect';
import { SwipeNav, useSwipeNav } from './SwipeNav';
import { useOutfitStore } from '@renderer/store/outfitStore';
import type { PickerOutfit } from '@renderer/store/outfitStore';
import type { OutfitSubCategory } from '@shared/types/outfit';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { usePhotoStore } from '@renderer/store/photoStore';
import { useBackgroundStore } from '@renderer/store/backgroundStore';
import { backgroundName } from '@renderer/lib/backgrounds';
import { trackEvent } from '@renderer/lib/analytics';
import type { KioskBackground } from '@shared/types/background';
import {
  outfitCategoryLabel,
  outfitLabel,
  outfitSubCategoryLabel,
} from '@renderer/lib/outfitCategories';
import { cameraIconUrl } from '@renderer/assets/icons/insadong/camera';
import { pick, useLang, type Lang } from '@renderer/lib/i18n';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { modeBarVars } from '@layouts/jeju/lowReach';
import { useKioskStore } from '@renderer/store/kioskStore';
import { jejuMascot, type JejuMascot } from '@layouts/jeju/jejuMascot';
import { JejuBgMotion } from '@layouts/jeju/JejuBgMotion';
/* The privacy modal and the camera-direction popup are identical on every
   layout, so their styles are reused from the shared step rather than copied. */
import shared from './HanbokSelect.module.css';
import styles from './RichHanbokSelect.module.css';
import { useVoiceIntro } from '@layouts/components/voice/intro';
import { VoiceToggle } from '@layouts/components/voice/VoiceToggle';
import { ModeBar } from '@layouts/components/ModeBar';
import { BARRIER_FREE_KO_JEJU_LOTTE, barrierFreeTitle } from '@layouts/components/barrierFree';
import { NavMenuButton } from '@layouts/components/navMenu/NavMenu';
import { LottePhotoMenu } from '@layouts/lotte/LottePhotoMenu';
import { LotteCamPopup } from '@layouts/lotte/LotteCamPopup';
import { BannerSlot } from '@layouts/components/BannerSlot';

interface Props {
  /** Third argument: the step ② 배경 테마 plate, or null when none was tapped. */
  onCapture: (mode: CaptureMode, category: string, backgroundId?: number | null) => void;
  onHome: () => void;
  countdownActive?: boolean;
}

/** 한복 설명 and 개인정보 처리방침 are long reads: their intro offers key 2. */
const VOICE_INFO = ['hanbok.info', 'global.more.hint'] as const;
const VOICE_PRIVACY = ['hanbok.privacy', 'global.more.hint'] as const;
/** The 제주 tab is where the photo background is chosen. */
const VOICE_BACKGROUND = ['hanbok.background'] as const;

/** One tab in the row. Every one of them is a registered category. */
interface Tab {
  /**
   * The registered `categoryName` — the filter code, e.g. "w=hannbok". Also the
   * selection key. NOT a display label; matching an outfit against it is exact
   * (case-insensitive).
   */
  id: string;
  /** Already resolved to the terminal's language. */
  label: string;
  /** Korean label, for matching an `initialCategory` handed over by another page. */
  ko: string;
  /** This tab's chips, in `sortOrder`. Empty for a category with none. */
  subs: OutfitSubCategory[];
}

/**
 * The 한복 설명 page's own illustration strip — NOT a tab.
 *
 * That page is specifically about 한복 (its copy is `HANBOK_INFO`), so its
 * carousel shows 한복 whatever tab it was opened from. These are the two
 * registered category names the garments live under; if neither is registered
 * the carousel is simply empty and the page still reads.
 */
/**
 * ★ Matched by SHAPE, not by a fixed list of names.
 *
 * This was `['w=hannbok', 'm=hanbok']` — the two categories PROD registers — and
 * on the newer catalogue it found nothing at all, so the page opened with an
 * EMPTY carousel and only the text card. Stage merged the gender-split pair into
 * a single `hanbok` (22 outfits, verified 2026-08-27), and a name the list did
 * not spell simply did not exist as far as this page was concerned.
 *
 * The regex covers every spelling either catalogue has used: the `w=` / `m=`
 * prefixes that the merge retired, and the server-side double-n in "hannbok".
 * A future respelling of the same category keeps working; an unrelated category
 * still cannot match, which is what keeps 직업의상 and 글로벌 out of a page whose
 * copy is specifically about 한복.
 */
const isHanbokCategory = (name: string): boolean => /^(?:[wm]=)?hann?bok$/i.test(name.trim());

/**
 * The registered category name of the 제주 tab — the ONE tab that carries the
 * ② 배경 테마 step and the one-row outfit strip (6530:10400); every other tab
 * draws the two-row strip and no step ② at all (6258:48326).
 *
 * Matched on the registered CODE (`Jeju`, lower-cased here) and never on a
 * label: 제주 is the operator's Korean display name for it, editable in the
 * admin web and absent in the other seven languages.
 */
const JEJU_CATEGORY = 'jeju';

/**
 * The same tab, spelled as the API registers it — what a caller hands to
 * `photoStore.setInitialCategory` to open this picker on 제주. Exported so the
 * home screen's JEJU ISLAND button cannot drift from `JEJU_CATEGORY` above;
 * the two are compared case-insensitively, so only the spelling travels.
 */
export const JEJU_OUTFIT_CATEGORY = 'Jeju';

/**
 * Tab-row geometry. Figma 6258:48134 draws 8 tabs as 2 rows of 4 — 420-wide
 * buttons in the 1820 column, so the gaps are (1820 − 4×420) / 3.
 *
 * The count is no longer ours to fix: the API decides how many tabs there are,
 * and the operator can register another one tomorrow. The ROWS stay at 2,
 * because everything below (the strip at 1385, step ② at 1978, the capture
 * buttons) is absolutely positioned and a third row would land on top of it —
 * so the columns are what grows, and the button width is derived from them in
 * CSS (`--cat-cols`). At 4 columns that arithmetic gives back the exact 420.
 */
const TAB_ROWS = 2;
/** The design's own column count — also the floor, see `tabColumns`. */
const TAB_MIN_COLUMNS = 4;
/** Past this the labels are cramped enough to want the smaller type. */
const TAB_TIGHT_FROM = 5;

/**
 * Outfit-strip geometry, straight off the 2026-08-27 frames (6530:10400 and
 * 6258:48326) — 350-wide cards on a 17 gap, five across the 1820 column
 * (5 × 350 + 4 × 17 = 1818, the two left over being the design's own rounding).
 * Swiper divides the container by `slidesPerView` after taking the gaps out, so
 * a whole 5 lands cards at 350.4: the design's width, and no sliver of a sixth
 * card peeking in.
 *
 * The redraw also hung a NAME under every card — 16 below the plate, 25 tall —
 * so the CARD is still 350 but the SLIDE is 391. See `.outfitSlide` in the CSS.
 */
const CARD_GAP = 17;
const CARDS_PER_VIEW = 5;

const SUBTITLE = {
  ko: '원하시는 의상을 고르고 하단의 버튼을 눌러주세요',
  en: 'Pick an outfit, then press a button below',
  ja: 'お好みの衣装を選び、下のボタンを押してください',
  zh: '选择您喜欢的服装后，请按下方按钮',
  vi: 'Chọn trang phục rồi nhấn nút bên dưới',
  th: 'เลือกชุดที่ต้องการแล้วกดปุ่มด้านล่าง',
  ru: 'Выберите наряд и нажмите кнопку ниже',
  id: 'Pilih busana lalu tekan tombol di bawah',
};

const STEP_OUTFIT = {
  ko: '의상 선택하기',
  en: 'Choose an outfit',
  ja: '衣装を選ぶ',
  zh: '选择服装',
  vi: 'Chọn trang phục',
  th: 'เลือกชุด',
  ru: 'Выбор наряда',
  id: 'Pilih busana',
};

/**
 * The ♿ 베리어프리 heading for the 제주 tab, which is ONE step there instead of
 * two: 6422:25455 / 6418:10583 draw a single ① 의상 / 테마 선택하기 and no ②
 * badge at all, because the low-reach stack has no room for a second heading
 * between the outfit row and the theme band. Same two choices, one label.
 */
const STEP_OUTFIT_THEME = {
  ko: '의상 / 테마 선택하기',
  en: 'Choose an outfit / background',
  ja: '衣装 / テーマを選ぶ',
  zh: '选择服装 / 主题',
  vi: 'Chọn trang phục / phông nền',
  th: 'เลือกชุด / ธีม',
  ru: 'Выбор наряда и фона',
  id: 'Pilih busana / tema',
};

const STEP_THEME = {
  ko: '배경 테마 선택하기',
  en: 'Choose a background',
  ja: '背景テーマを選ぶ',
  zh: '选择背景主题',
  vi: 'Chọn nền',
  th: 'เลือกธีมพื้นหลัง',
  ru: 'Выбор фона',
  id: 'Pilih tema latar',
};

const SOLO = {
  ko: '사진촬영 (혼자 찍기)',
  en: 'Take a photo (alone)',
  ja: '写真撮影（ひとりで）',
  zh: '拍照（单人）',
  vi: 'Chụp ảnh (một mình)',
  th: 'ถ่ายรูป (คนเดียว)',
  ru: 'Фото (одному)',
  id: 'Foto (sendiri)',
};

/**
 * Built per mascot: 하영 on W008/W009, 유산 on W011. Only the LAST-RESORT
 * fallback — the sheet's Photo_SelectTogether row is already venue-split
 * (see LocalizationSyncParser.VENUE_MASCOTS) and wins whenever it has a cell.
 *
 * ★ That "wins" is enforced by {@link togetherText}, not by this literal. Until
 * 2026-09-28 the button rendered this map DIRECTLY and never consulted the
 * sheet at all, which was invisible while 제주 was the only caller — the
 * fallback and the row agree there. 인사동 took this picker over from the
 * legacy HanbokSelect (which has always read the row), and on 인사동
 * `jejuMascot()` resolves to its non-heritage default 하영 — so the button
 * would have promised a 제주 mascot on an 인사동 kiosk.
 */
const togetherLabel = (m: Pick<JejuMascot, 'ko' | 'mixed' | 'ru'>) => ({
  ko: `사진촬영(with '${m.ko}')`,
  en: `Take a photo (with '${m.mixed}')`,
  ja: `写真撮影（${m.ko}と）`,
  zh: `拍照（与'${m.ko}'）`,
  vi: `Chụp ảnh (với '${m.mixed}')`,
  th: `ถ่ายรูป (กับ '${m.mixed}')`,
  ru: `Фото (с «${m.ru}»)`,
  id: `Foto (dengan '${m.mixed}')`,
});

/**
 * The 같이찍기 button's label: the venue's own sheet row, else the mascot
 * literal above. `tExact` returns '' for a missing cell, which is precisely the
 * "has a cell" test the row's precedence is defined in terms of.
 *
 * 인사동 carries no generated override file — it reads the BASE Localization
 * tab, where this row is its own '인사' copy, so the sheet answers there and the
 * 제주 fallback is never reached.
 */
const togetherText = (lang: Lang): string =>
  tExact('Photo_SelectTogether', lang) || pick(togetherLabel(isLotteKiosk() ? LOTTE_MASCOT : jejuMascot()), lang);

/** 롯데's ambassador — 로시 in Korean, LOCI everywhere else (the 롯데 voice script's rule). */
const LOTTE_MASCOT = { ko: '로시', mixed: 'LOCI', ru: 'LOCI' } as const;
const isLotteKiosk = (): boolean =>
  getKioskLocation(useKioskStore.getState().config.kioskId).layout === 'LOTTE';

/**
 * 제주공항 (W008) and 여객터미널 (W009) offer 같이찍기 on the 제주 tab only for
 * now — the 하영 composite is not working with the other tabs' outfits yet, so
 * they get 혼자 찍기 alone. Remove once it is fixed.
 */
const TOGETHER_ON_JEJU_TAB_ONLY: ReadonlySet<string> = new Set(['W008', 'W009']);
/**
 * 롯데 (W012~W014) shows 같이찍기 on every tab, like the other venues (2026-11-19 request).
 * ⚠ Digicon has no 로시 mascot code yet: until kioskLocations' `aiCompanion` for W012~W014
 * changes, the composite is made with the API default ('2').
 */
const hidesTogether = (isThemeTab: boolean): boolean => {
  const kioskId = useKioskStore.getState().config.kioskId;
  return !isThemeTab && TOGETHER_ON_JEJU_TAB_ONLY.has(kioskId);
};

const NO_OUTFITS = {
  ko: '준비 중인 의상입니다.',
  en: 'These outfits are on the way.',
  ja: '準備中の衣装です。',
  zh: '服装正在准备中。',
  vi: 'Trang phục đang được chuẩn bị.',
  th: 'ชุดกำลังจัดเตรียม',
  ru: 'Наряды готовятся.',
  id: 'Busana sedang disiapkan.',
};

/**
 * The attribution the 2026-09-08 redraw hung off the end of the chip row
 * (6258:48134 · 6862:10120) — 한복 tab only, see `isHanbokCategory`.
 *
 * Authored here AND looked up by key: the sheet has no `Photo_HanbokBrandNote`
 * row today (its only 박술녀 copy is the long 한복 설명 paragraph), so these
 * carry the page until an operator adds one. Same shape as `BARRIER_FREE`.
 */
const HANBOK_BRAND_NOTE: Partial<Record<Lang, string>> = {
  ko: 'WITH의 모든 한복은 박술녀 한복입니다.',
  en: 'Every hanbok at WITH is a Park Sul-nyeo hanbok.',
  ja: 'WITHの韓服はすべてパク・スルニョ韓服です。',
  zh: 'WITH的所有韩服均为朴述女韩服。',
  vi: 'Mọi hanbok tại WITH đều là hanbok Park Sul-nyeo.',
  th: 'ฮันบกทุกชุดของ WITH เป็นฮันบกของพัคซุลนยอ',
  ru: 'Весь ханбок в WITH — от Пак Суль Нё.',
  id: 'Semua hanbok di WITH adalah hanbok Park Sul-nyeo.',
};

/**
 * Step ②'s empty state — a kiosk with no ACTIVE background assigned to it.
 *
 * Worded like NO_OUTFITS on purpose: both are "the operator has not put content
 * here yet", not "something failed", and a visitor who meets one on the strip
 * and the other on the band should read the same sentence twice.
 */
const NO_BACKGROUNDS = {
  ko: '준비 중인 배경입니다.',
  en: 'Backgrounds are on the way.',
  ja: '準備中の背景です。',
  zh: '背景正在准备中。',
  vi: 'Phông nền đang được chuẩn bị.',
  th: 'พื้นหลังกำลังจัดเตรียม',
  ru: 'Фоны готовятся.',
  id: 'Latar sedang disiapkan.',
};

const PRIVACY_LINK = {
  ko: '[개인정보처리방침]',
  en: '[Privacy Policy]',
  ja: '[個人情報処理方針]',
  zh: '[隐私政策]',
  vi: '[Chính sách bảo mật]',
  th: '[นโยบายความเป็นส่วนตัว]',
  ru: '[Политика конфиденциальности]',
  id: '[Kebijakan Privasi]',
};

export function RichHanbokSelect({
  onCapture,
  onHome,
  countdownActive = false,
}: Props): JSX.Element {
  const lang = useLang();
  const rotating = useRotatingBanner();
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const toggleLowReach = useAccessibilityStore((s) => s.toggleLowReach);
  const { icon, Header, photoTitle, banner: chromeBanner } = usePhotoChrome();
  /* 롯데 keeps the flat page colour: the drifting petals and trees are 제주's art. */
  const isLotte = getKioskLocation(useKioskStore((s) => s.config.kioskId)).layout === 'LOTTE';
  const banner = chromeBanner ?? rotating;
  const camPopupSrc = icon('camera-popup') || cameraIconUrl('camera-popup');
  /* 롯데: the rail's top button is "Menu", as on every other 롯데 page (LotteSideRail) — the art
     shows only its 뒤로 half under it. The panel draws at the page root (LottePhotoMenu). */
  const [menuOpen, setMenuOpen] = useState(false);
  const leftNav = (onBack: () => void): JSX.Element => (
    <>
      <div className={styles.leftNav}>
        {icon('nav-left') && (
          <img
            src={icon('nav-left')}
            alt=""
            className={`${styles.leftNavImg} ${isLotte ? styles.leftNavImgBack : ''}`}
            draggable={false}
          />
        )}
        {isLotte ? (
          <NavMenuButton className={styles.leftNavMenu} onClick={() => setMenuOpen(true)} />
        ) : (
          <button
            type="button"
            className={`${styles.leftNavZone} ${styles.leftNavHome}`}
            onClick={onHome}
            aria-label="홈"
          />
        )}
        <button
          type="button"
          className={`${styles.leftNavZone} ${styles.leftNavBack}`}
          onClick={onBack}
          aria-label="뒤로"
        />
      </div>
      {isLotte && <LottePhotoMenu open={menuOpen} onClose={() => setMenuOpen(false)} />}
    </>
  );

  // The 배경 테마 plates for THIS kiosk, already ACTIVE-filtered and in
  // `sortOrder`. Loaded once at app start (App.tsx) and refreshed on the
  // nightly sync, so this read is instant and offline-safe.
  const backgrounds = useBackgroundStore((s) => s.backgrounds);

  // The outfit catalogue, grouped by registered category name. Same deal as the
  // backgrounds: SQLite-cached API content, loaded at app start and refreshed on
  // the nightly sync, so switching tabs never touches the network. Falls back to
  // the bundled PNGs on a kiosk that has never synced — see outfitStore.
  const byCategory = useOutfitStore((s) => s.byCategory);
  const categories = useOutfitStore((s) => s.categories);

  /**
   * The tab row: exactly the registered categories, in the operator's
   * `sortOrder` (OutfitService sorts on it) — with ONE reorder left over. The
   * operator registered 제주 late (`'Jeju'`, id 12) on the catalogue that has no
   * sortOrder at all, so THAT one lists it LAST while the design (6431:31052)
   * draws it FIRST as the landing tab with the ② 배경테마 step. When the 제주
   * category actually has outfits it moves to the head of the row, and
   * everything keyed off "the first tab" (the landing default, step ②) follows
   * it for free. While it is
   * still EMPTY it stays where the API puts it: promoting a bare 준비중 tab to
   * the landing slot would open the whole feature on an apology. On the newer
   * catalogue this is already a no-op — 제주 is sortOrder 1 and carries outfits,
   * so it lands first on the operator's say-so rather than on ours.
   *
   * Labels are resolved here, so a language switch relabels the row without
   * touching the selection — `id` is the filter code, never a label.
   */
  const tabs: Tab[] = useMemo(() => {
    /* 롯데 uses the same hanbok as every other venue, without the 제주 outfits (2026-11-09). */
    const shown = isLotte ? categories.filter((c) => c.categoryName.toLowerCase() !== JEJU_CATEGORY) : categories;
    const all = shown.map((c) => ({
      id: c.categoryName,
      label: outfitCategoryLabel(c, lang),
      ko: c.labelKr,
      subs: c.subCategories,
    }));
    const i = all.findIndex(
      (t) => t.id.toLowerCase() === 'jeju' && (byCategory[t.id.toLowerCase()]?.length ?? 0) > 0,
    );
    if (i > 0) {
      const [jeju] = all.splice(i, 1) as [Tab];
      all.unshift(jeju);
    }
    return all;
  }, [categories, byCategory, lang, isLotte]);

  // A session can be opened with a pre-selected tab (e.g. 프로모션 from K-DRAMA).
  const initialCategory = usePhotoStore((s) => s.initialCategory);
  const setInitialCategory = usePhotoStore((s) => s.setInitialCategory);
  /** Empty until the tabs arrive; resolved to the landing tab below. */
  const [categoryId, setCategoryId] = useState('');
  /**
   * The picked chip, or null for the whole category. Null by default: 6258:48326
   * draws the row with nothing active and 48134 with one chip active, so the two
   * frames are the before and after of a single tap.
   */
  const [subId, setSubId] = useState<number | null>(null);
  useEffect(() => {
    // The row arrives asynchronously, so neither the default nor the hand-over
    // can be settled in a state initialiser — wait for it, then decide once.
    if (tabs.length === 0) return;
    const landing = tabs[0] as Tab;
    if (initialCategory) {
      // The caller names the tab in Korean (`프로모션`), which is a label rather
      // than a code, so both are accepted. The CODE compares case-insensitively
      // — the rest of this file already lower-cases before matching it (see
      // JEJU_CATEGORY and the `tabs` reorder), and an operator who registers
      // `jeju` rather than `Jeju` should not silently drop the caller on the
      // landing tab. The label is matched as authored.
      const wanted = initialCategory.toLowerCase();
      const match = tabs.find((t) => t.id.toLowerCase() === wanted || t.ko === initialCategory);
      setCategoryId((match ?? landing).id);
      setInitialCategory(null);
      return;
    }
    // Also re-runs when the operator un-registers the selected category mid-
    // session: the row changes under us and the selection falls back to landing.
    if (!tabs.some((t) => t.id === categoryId)) setCategoryId(landing.id);
  }, [initialCategory, tabs, categoryId, setInitialCategory]);

  const [outfitCode, setOutfitCode] = useState('');
  // No background is pre-selected — the frames draw every plate unhighlighted.
  const [backgroundId, setBackgroundId] = useState<number | null>(null);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  // 한복 설명 plays its own display clip (HanbokExplain); the AR selection page
  // stays on 'photo'. Mirrors the shared HanbokSelect's effect — 제주 draws its
  // own picker, so it needs its own copy.
  useEffect(() => {
    void window.api.kiosk.setScreen(infoOpen ? 'hanbok_explain' : 'photo');
  }, [infoOpen]);

  // Cards whose image fails to load are dropped rather than left as empty boxes.
  const [brokenCodes, setBrokenCodes] = useState<Set<string>>(new Set());
  const markBroken = (code: string): void => setBrokenCodes((s) => new Set(s).add(code));

  // Undefined only for the frame before the tabs arrive — the effect above
  // settles the selection as soon as there is a row to settle it against.
  const category = tabs.find((c) => c.id === categoryId);

  /** The chip row for the selected tab, in `sortOrder`. Empty → no row. */
  // Memoised on the tab rather than recomputed: the fallback would otherwise be
  // a fresh array every render and re-run the effect below with it.
  const subs = useMemo(() => category?.subs ?? [], [category]);
  useEffect(() => {
    // The row is CMS content: the operator can retire the picked chip mid-
    // session, and switching tabs lands on a row that never had it.
    if (subId !== null && !subs.some((sc) => sc.id === subId)) setSubId(null);
  }, [subId, subs]);

  const outfits: PickerOutfit[] = (byCategory[category?.id.toLowerCase() ?? ''] ?? []).filter(
    (o) =>
      Boolean(o.url) &&
      !brokenCodes.has(o.code) &&
      // No chip picked → the whole category, chips or not.
      (subId === null || o.subCategoryId === subId),
  );

  /**
   * 2 rows, columns derived from the count — see TAB_ROWS. The first row takes
   * the remainder, so an odd list leaves the gap at the end of the SECOND row,
   * which is where the design's own short row would be.
   *
   * Never fewer than the design's 4, so a short row (or the empty one before the
   * catalogue arrives) keeps the design's button size instead of stretching one
   * tab across the full 1820.
   */
  const tabColumns = Math.max(TAB_MIN_COLUMNS, Math.ceil(tabs.length / TAB_ROWS));
  const tabRows = Array.from({ length: TAB_ROWS }, (_, r) =>
    tabs.slice(r * tabColumns, r * tabColumns + tabColumns),
  ).filter((row) => row.length > 0);

  /**
   * NOTHING is selected until the visitor taps a card: 6258:48693 draws all four
   * cards plain and 6258:48575 draws the tapped one orange/cream, so the two
   * frames are the before and after of one choice. The shared step defaults to
   * the first card; 제주 deliberately does not, because its subtitle asks for the
   * choice ("원하시는 의상을 고르고 하단의 버튼을 눌러주세요") and a pre-selected
   * card would silently decide it.
   */
  const selectedOutfit = outfits.find((o) => o.code === outfitCode);
  /** The AR clothing key: `gender|code`, exactly as the shared step builds it. */
  const outfitKey = selectedOutfit ? `${selectedOutfit.gender ?? ''}|${selectedOutfit.code}` : '';

  /**
   * Each tap is logged with what it picked: the outfit code and the image the
   * visitor actually saw. `sourceUrl` is the CMS url — `url` is usually a local
   * `media://` mirror that means nothing off this machine.
   */
  const pickOutfit = (o: PickerOutfit): void => {
    setOutfitCode(o.code);
    trackEvent({
      name: 'outfit_selected',
      payload: {
        screen: 'jeju_hanbok',
        outfitCode: o.code,
        gender: o.gender ?? null,
        category: category?.id ?? null,
        subCategoryId: o.subCategoryId,
        imageUrl: o.sourceUrl ?? o.url,
      },
    });
  };

  /** Tapping the picked plate again clears it — logged as `selected: false`. */
  const pickBackground = (bg: KioskBackground): void => {
    const selected = bg.backgroundId !== backgroundId;
    setBackgroundId(selected ? bg.backgroundId : null);
    trackEvent({
      name: 'background_selected',
      payload: {
        screen: 'jeju_hanbok',
        selected,
        backgroundId: bg.backgroundId,
        name: bg.nameKr,
        outfitCode: selectedOutfit?.code ?? null,
        imageUrl: bg.sourceImageUrl ?? bg.imageUrl,
      },
    });
  };

  /**
   * Straight to the camera. The 정보 입력 step (JejuPhotoRegister — 국적/키 plus
   * a consent tick) used to stand here; removed 2026-08-24 by request. The two
   * fields were collected-but-never-sent anyway, and dropping the step is also
   * what every other location does — their capture buttons have always fired
   * directly. The component file stays in the repo should the step return.
   */
  const startCapture = (mode: CaptureMode): void => {
    if (!captureReady) return; // nothing chosen — never send a bare category
    // Only forward a plate that is STILL in the active set. The set is CMS
    // content refreshed on launch and nightly, so an operator retiring a 배경
    // 테마 mid-session can leave the tapped id pointing at nothing — and the AR
    // API answers a missing background by silently falling back to the plain
    // template, which would look like the choice was honoured. Drop it here
    // instead, so the request says what it means.
    const chosen = backgrounds.some((b) => b.backgroundId === backgroundId) ? backgroundId : null;
    onCapture(mode, outfitKey, chosen);
  };

  /**
   * The page's illustrated 제주 plate — the orange branch at the top, the
   * 돌하르방 and lighthouse along the bottom, exactly as every frame draws it.
   *
   * ★ `bg-page`, NOT `bg`. Both are 2160×3840 and both resolve, so this looked
   * like it was working: `bg.png` is a BLANK #faf7f2 plate (41KB) and `bg-page`
   * is the artwork (4.7MB). Asking for `bg` therefore painted a flat
   * yellowish-white over the whole body and dropped the illustration without
   * failing. Every other 제주 page gets `bg-page` from JejuPageFrame; this step
   * is the one screen that draws its own chrome, and it asked for the wrong key.
   *
   * `bg` stays as the fallback: it is at least the right base colour if the
   * artwork is ever missing from the bundle.
   */
  const pageBg = icon('bg-page') || icon('bg');

  /* Resolved through the CHROME, not jejuIconUrl: this picker serves 인사동 as
     well as 제주 now, and the rail art in particular is hard-filled with the
     brand colour (nav-left.svg), so a direct 제주 lookup drew an orange rail on
     a coral kiosk. Each location overrides by dropping a file of the same base
     name into its own icons folder — the mechanism photoChrome documents.
     Names 인사동 does not carry resolve to undefined and are simply not drawn,
     which is what silences 제주's decorative star and ♿ button there. */
  const star = icon('star');
  const accessibilityIcon =
    (lowReach ? icon('ico-accessibility-on') : undefined) ?? icon('ico-accessibility');
  /**
   * Which tab owns step ② — the 제주 one, wherever the operator has put it.
   *
   * ★ This is the tab's registered CODE, not its position. It used to be
   * `tabs[0]`, and on prod that is wrong today: `Jeju` is registered with zero
   * outfits, so the reorder in `tabs` leaves it last and 한복 inherited the 제주
   * design while 제주 itself drew the plain two-row grid — each tab showing the
   * other's frame.
   *
   * NO fallback: a venue that registers no 제주 category has no 배경 테마 step,
   * full stop.
   *
   * ★ This used to fall back to `tabs[0]` (2026-09-29). The reasoning was that a
   * catalogue with no 제주 category would otherwise strand whatever backgrounds
   * the kiosk had been assigned behind a tab that does not exist. In practice
   * the fallback did something much worse: 인사동 registers no 제주 category, so
   * it promoted 인사동's FIRST tab — 한복 — to the theme tab, and the
   * 배경 테마 선택하기 band drew there. On stage that band is not even empty; the
   * kiosk is assigned five backgrounds and every one of them is 제주 scenery
   * (해안 풍력단지 · 억새밭 언덕 · 유채꽃밭 · 한라산과 귤밭 · 노을 목장). A 인사동
   * visitor picking a 한복 was being offered 제주 backdrops to wear it against.
   *
   * Stranding those five is the POINT, not a regression: they are 제주 content
   * that should never have been reachable from 인사동. If 인사동 is ever given
   * its own backdrops, give it its own registered category and make the lookup
   * below per-location — do not resurrect a positional fallback, which cannot
   * tell "this venue's theme tab" from "whatever happens to be first".
   *
   * 제주 is untouched: its 제주 category IS registered, so the `find` succeeds.
   */
  const themeTabId = useMemo(
    () => tabs.find((t) => t.id.toLowerCase() === JEJU_CATEGORY)?.id,
    [tabs],
  );
  /**
   * ★ The 제주 tab's layout, and NOTHING about the background list decides it:
   * one outfit row, then step ② directly under it, on every condition
   * (6258:48469). This used to be `isThemeTab && backgrounds.length > 0`, which
   * made an empty API list re-lay the whole page out as the two-row non-제주
   * grid — an operator who had not assigned a background yet got a different
   * PAGE rather than an empty section, and there was no way to tell the two
   * apart from the kiosk. The band now always draws; only its CONTENTS depend
   * on the list.
   */
  const isThemeTab = themeTabId !== undefined && categoryId === themeTabId;
  // Null while capturing: this page stays mounted behind the camera popup, and
  // the flow's own intro (usePhotoVoice) is the one key 1 should repeat.
  useVoiceIntro(
    countdownActive ? null : infoOpen ? VOICE_INFO : privacyOpen ? VOICE_PRIVACY : isThemeTab ? VOICE_BACKGROUND : null,
  );
  /** Tiles, or the 준비 중 message in the same 1820×700 band. */
  const hasBackgrounds = backgrounds.length > 0;

  /**
   * Whether the capture buttons fire. Every tab needs an outfit; the 제주 tab
   * ALSO needs a 배경 테마 (2026-10-26 request) — its step ② is part of the
   * choice, not decoration, so a capture without one was half a session. A
   * kiosk with no backgrounds assigned keeps the outfit-only rule: there is
   * nothing to pick, and 준비 중 must not dead-lock the camera.
   */
  const captureReady = !!selectedOutfit && (!isThemeTab || !hasBackgrounds || backgroundId !== null);

  /*
   * ── ← → on the chip band (7489:67510…67516) ──────────────────────────
   * The strip has always been draggable and said so nowhere, so a catalogue
   * past the drawn ten was reachable only by guessing. Counted off the
   * CATALOGUE rather than measured: the strip shows exactly `CARDS_PER_VIEW`
   * columns of 1 row (제주 tab) or 2, so anything longer is what the buttons
   * are for — and one page-load answer keeps the band from appearing a frame
   * late, or flickering as Swiper re-measures on a tab change.
   */
  const nav = useSwipeNav();
  const canSwipe = outfits.length > CARDS_PER_VIEW * (isThemeTab ? 1 : 2);
  /** The band is drawn for the chips OR for the buttons — either fills it. */
  const hasChipBand = subs.length > 0 || canSwipe;

  /**
   * ── ♿ 베리어프리 ───────────────────────────────────────────────────────
   * The ♿ button on the left rail has always toggled `lowReach`; this page had
   * nothing to switch to until 6327:85598 (every tab but 제주) and 6422:25455 /
   * 6418:10583 (the 제주 tab) arrived. The geometry is entirely in the CSS — see
   * the y maps there. Only three things are decisions the markup has to make.
   *
   * ① The 제주 tab is ONE step in low-reach, not two: the frames draw a single
   *    ① 의상 / 테마 선택하기 and no ② badge, since there is no room for a
   *    second heading between the outfit row and the theme band.
   */
  const lowReachTheme = lowReach && isThemeTab;
  /**
   * ② The chip band the 제주 low-reach frames leave out. 제주 registers no
   *    sub-categories today, so the frame closes the band; the row is CMS
   *    content and the operator can add one, so `--lr-sub` re-opens it and
   *    pushes the outfit row, the theme band and the capture buttons down 110 —
   *    a 30px gap either side of the row, with the buttons still landing inside
   *    the 3840 artboard (3667…3817).
   */
  const lowReachSubShift = lowReachTheme && hasChipBand ? '110px' : '0px';
  /* ③ No promo banner on either condition — see the render. */

  /*
   * ── 한복 설명 (opened from the 사진촬영안내 card) ──
   *
   * 제주 has its OWN frame for this page — 6258:49124 — and it is not the
   * shared step's: it hand-places two blocks in the same 1820 column the picker
   * uses, both of which fit the 3840 artboard above the banner, so the page does
   * not scroll and its outfit strip is the picker's own two-row grid rather than
   * the shared 478×490 carousel. See the `한복 설명 page` block in the CSS for
   * the y map. The copy is still the fleet-wide `HANBOK_INFO`, and the privacy
   * modal and camera popup below still come from the shared sheet; 뒤로 in
   * JejuHeader closes the page.
   */
  if (infoOpen) {
    const info = pick(HANBOK_INFO, lang);
    // Walk the catalogue's OWN keys rather than probing for names we guessed:
    // whatever the operator registered 한복 under is what gets drawn. Sorted so
    // a catalogue with two 한복 categories (prod's w=/m= pair) keeps a stable
    // order between renders rather than following object insertion.
    const allHanbok = Object.keys(byCategory)
      .filter(isHanbokCategory)
      .sort()
      .flatMap((name) => byCategory[name] ?? [])
      .filter((o) => Boolean(o.url) && !brokenCodes.has(o.code));
    return (
      <div className={`${styles.root} ${lowReach ? styles.rootLowInfo : ''} ${isLotte ? styles.rootLotte : ''}`} style={modeBarVars}>
        {pageBg && <img src={pageBg} alt="" className={styles.bg} draggable={false} />}
      {icon('bg-page') && !isLotte && <JejuBgMotion />}
        {/* No low-reach frame of its own: ♿ stacks it as every page with a banner — the bar, the
            banner, then the header and both blocks (.rootLowInfo). */}
        {lowReach && <ModeBar title={barrierFreeTitle(lang, BARRIER_FREE_KO_JEJU_LOTTE)} layer={3} />}
        <Header
          title={t('MainButton_Hanbok', lang)}
          onHome={onHome}
          onBack={() => setInfoOpen(false)}
        />
        {/*
         * The strip is the PICKER's card, not a page-local one: 6258:49124 draws
         * the same 350 plate on the same 391 cell and 441 pitch as 48326, two
         * rows of five across the 1820 column, each with the outfit's name under
         * it — so it reuses `.outfits` / `.outfitsGrid` / `.outfit` and moves
         * only the strip's top (`.infoOutfits`). It replaces the free-scrolling
         * 478×490 row the shared step draws, which was never this frame.
         *
         * Swiper for the same reason the picker uses it: the frame draws exactly
         * ten cards and the catalogue carries twice that (22 한복 outfits on stage),
         * so the eleventh onward has to be reachable by drag.
         *
         * Nothing here is tappable — this is the explanation page, and the
         * capture happens on the picker — so the plate is a plain div. On 제주 the
         * first card carries the frame's orange/cream fill as a still life: it is
         * what 49124 draws, not a selection anyone made or can change. 롯데 draws
         * every card plain (2026-12-10): a picked-looking card on a page with
         * nothing to pick read as a selection.
         */}
        {allHanbok.length > 0 && (
          <Swiper
            className={`${styles.outfits} ${styles.outfitsGrid} ${styles.infoOutfits}`}
            modules={[Grid, FreeMode]}
            grid={{ rows: 2, fill: 'row' }}
            slidesPerView={CARDS_PER_VIEW}
            spaceBetween={CARD_GAP}
            freeMode
          >
            {allHanbok.map((o, i) => (
              <SwiperSlide key={o.code} className={styles.outfitSlide}>
                <div className={`${styles.outfit} ${i === 0 && !isLotte ? styles.outfitActive : ''}`}>
                  <img
                    src={o.url}
                    alt=""
                    className={styles.outfitImg}
                    draggable={false}
                    decoding="async"
                    onError={() => markBroken(o.code)}
                  />
                </div>
                <p className={styles.outfitName}>{outfitLabel(o, lang)}</p>
              </SwiperSlide>
            ))}
          </Swiper>
        )}
        <div className={styles.infoCard} data-voice-more>
          <p className={styles.infoHeading}>{info.heading}</p>
          <div className={styles.infoBody}>
            {info.paragraphs.map((p, i) => (
              <p key={i} className={styles.infoPara}>
                {p}
              </p>
            ))}
          </div>
        </div>
        <BannerSlot src={banner} />

        {leftNav(() => setInfoOpen(false))}
        {accessibilityIcon && (
          <button
            type="button"
            className={styles.accessibility}
            onClick={toggleLowReach}
            aria-label="저상 화면"
            aria-pressed={lowReach}
          >
            <img src={accessibilityIcon} alt="" className={styles.accessibilityImg} draggable={false} />
          </button>
        )}
        <VoiceToggle className={styles.voiceToggle} />
      </div>
    );
  }

  return (
    <div
      className={[
        styles.root,
        isThemeTab ? styles.rootTheme : '',
        lowReach ? styles.rootLowReach : '',
        lowReachTheme ? styles.rootLowReachTheme : '',
        isLotte ? styles.rootLotte : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={
        {
          ...modeBarVars,
          // The chip band's slot on the 제주 tab — 170px when the band draws
          // (sub-category chips or the ← → pair), reclaimed by the 2026-10-26
          // frame otherwise. See `.rootTheme` in the CSS.
          '--jeju-band': hasChipBand ? '170px' : '0px',
          ...(lowReach ? { '--lr-sub': lowReachSubShift } : null),
        } as React.CSSProperties
      }
    >
      {pageBg && <img src={pageBg} alt="" className={styles.bg} draggable={false} />}
      {icon('bg-page') && !isLotte && <JejuBgMotion />}

      {lowReach && <ModeBar title={barrierFreeTitle(lang, BARRIER_FREE_KO_JEJU_LOTTE)} layer={3} />}

      {/* Title only — the description row is dropped on this page by request
          (2026-09-03); without the flag JejuHeader would draw the sheet's
          subtitle for 'AR 한복체험', or the generic fallback line.
          ★ Dropped in ♿ too, even though all three low-reach frames still show
          the header component's own 페이지 설명문 placeholder: that is the
          instance's default, not copy anyone wrote, and the request was about
          the page rather than about one of its layouts. */}
      {/* The title is Localization_Jeju's Photo_HanbokTry ("AR 한복체험"); the
          shared photo chrome's literal only covers an empty cell. */}
      <Header title={tExact('Photo_HanbokTry', lang) || photoTitle} onHome={onHome} subtitleHidden />

      <>
        {/* ── ① 의상 선택하기 ── */}
        <div className={`${styles.step} ${styles.stepOutfit}`}>
          <span className={styles.stepBadge}>1</span>
          {/* ♿ on the 제주 tab this ONE heading covers both choices — the ②
              badge below is not drawn there. Every other condition keeps the
              standard 의상 선택하기. */}
          <p className={styles.stepTitle}>
            {pick(lowReachTheme ? STEP_OUTFIT_THEME : STEP_OUTFIT, lang)}
          </p>
        </div>
        <div className={styles.subtitle}>
          {star && <img src={star} alt="" className={styles.subtitleStar} draggable={false} />}
          <p className={styles.subtitleText}>{pick(SUBTITLE, lang)}</p>
        </div>

        {/* The column count drives the button width in CSS, so the row still
              measures the design's 420 at 8 tabs and simply divides the same
              1820 differently when the operator registers more. */}
        <div
          className={`${styles.cats} ${tabColumns >= TAB_TIGHT_FROM ? styles.catsTight : ''}`}
          style={{ '--cat-cols': tabColumns } as React.CSSProperties}
        >
          {tabRows.map((row, i) => (
            <div key={i} className={styles.catRow}>
              {row.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`${styles.cat} ${c.id === categoryId ? styles.catActive : ''}`}
                  onClick={() => {
                    setCategoryId(c.id);
                    setSubId(null);
                    setOutfitCode('');
                  }}
                >
                  {c.label}
                </button>
              ))}
            </div>
          ))}
        </div>

        {/* ── sub-category chips (1266…1386) and the ← → pair (7489:67516) ──
              The chips are drawn only where the category has them, which is
              what kept this row out of the layout until the API began sending
              them; the buttons hang off the band's right edge whether or not it
              has chips in it, so a chipless tab with a long catalogue still
              gets them. The chips scroll INSIDE their own track (`.subcatList`)
              rather than in the band, so a long row can never carry a chip
              under the buttons. */}
        {hasChipBand && (
          <div className={styles.subcats}>
            <div className={styles.subcatList}>
              {subs.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  className={`${styles.subcat} ${sc.id === subId ? styles.subcatActive : ''}`}
                  onClick={() => {
                    // Tapping the picked chip clears it — the only way back to
                    // the whole category, since nothing here is pre-picked.
                    setSubId((cur) => (cur === sc.id ? null : sc.id));
                    setOutfitCode('');
                  }}
                >
                  {outfitSubCategoryLabel(sc, lang)}
                </button>
              ))}
              {/* 한복 only — 6258:48469 draws the same row on 제주 without it. */}
              {isHanbokCategory(categoryId) && (
                <p
                  className={`${styles.subcatNote} ${lang === 'ko' ? '' : styles.subcatNoteLong}`}
                >
                  {sheetText('Photo_HanbokBrandNote', lang, HANBOK_BRAND_NOTE)}
                </p>
              )}
            </div>
            {canSwipe && <SwipeNav nav={nav} />}
          </div>
        )}

        {outfits.length > 0 ? (
          <Swiper
            className={`${styles.outfits} ${isThemeTab ? '' : styles.outfitsGrid}`}
            modules={[Grid, FreeMode]}
            /* The TAB decides, not the background list: the 제주 tab hands
               1855 onward to step ②, so the strip gets ONE row there; every
               other tab takes that space back as a second. See `.outfits`. */
            grid={{ rows: isThemeTab ? 1 : 2, fill: 'row' }}
            slidesPerView={CARDS_PER_VIEW}
            spaceBetween={CARD_GAP}
            freeMode
            /* The ← → pair above drives this strip and follows a drag — see
               useSwipeNav. */
            {...nav.bind}
            /* Remount on a tab change so the strip starts back at the first card
             and Swiper re-measures the new (possibly shorter) list. The row count
             is in the key because Swiper does not re-grid an existing instance. */
            key={`${categoryId}-${isThemeTab ? 1 : 2}`}
          >
            {outfits.map((o) => (
              <SwiperSlide key={o.code} className={styles.outfitSlide}>
                <button
                  type="button"
                  className={`${styles.outfit} ${o.code === selectedOutfit?.code ? styles.outfitActive : ''}`}
                  onClick={() => pickOutfit(o)}
                >
                  <img
                    src={o.url}
                    alt=""
                    className={styles.outfitImg}
                    draggable={false}
                    decoding="async"
                    onError={() => markBroken(o.code)}
                  />
                </button>
                {/* The outfit's name, added by the 2026-08-27 redraw. It is
                      OUTSIDE the button on purpose: the plate is the tap target
                      and the caption sits under it, so the selected card's
                      cream fill and orange rule stop at the plate edge exactly
                      as both frames draw them. Resolved per language like the
                      tabs and chips — the row's `name` is a slug, not a name —
                      and never empty, the store falls back to the AR code. */}
                <p className={styles.outfitName}>{outfitLabel(o, lang)}</p>
              </SwiperSlide>
            ))}
          </Swiper>
        ) : (
          /* Only once there IS a tab: before the catalogue arrives every tab
               is empty, and "준비 중" would flash on a screen that is merely
               still loading. */
          category && <p className={styles.emptyCat}>{pick(NO_OUTFITS, lang)}</p>
        )}

        {/* ── Step ② — the landing tab gets the background themes WHEN this
             kiosk has any; the 사진촬영안내 card is on EVERY condition since the
             2026-08-24 redraw, just lower on the landing tab (where it takes the
             banner's band — see .guideLanding). ── */}
        {isThemeTab && (
          <>
            {/* ♿ folds this heading into step ①'s label — see STEP_OUTFIT_THEME. */}
            {!lowReach && (
              <div className={`${styles.step} ${styles.stepTheme}`}>
                <span className={styles.stepBadge}>2</span>
                <p className={styles.stepTitle}>{pick(STEP_THEME, lang)}</p>
              </div>
            )}
            {/* Plates are the API's 9:16 previews; `object-fit: cover` fits
                  them to the design's 340×680 tile, under the 20% black wash
                  that carries the white name (see `.theme::after` in the CSS).
                  See the note above `.themes` for why the pick does not travel
                  with the capture. A plate whose photo 404s keeps its name and
                  falls back to the bare washed plate on its own — the wash and
                  the label sit over the button, not over the image element. */}
            {!hasBackgrounds ? (
              /* Same band, same 700 height, so nothing below it moves — the
                 capture row is at 2883 whether the tiles are there or not. */
              <p className={styles.emptyThemes}>{pick(NO_BACKGROUNDS, lang)}</p>
            ) : (
              <div className={styles.themes}>
                {/* Photo tiles only, first scene first — 6530:10400. There is
                    no blank 배경 없음 plate any more: it drew as an empty white
                    box at the head of the row. Tapping the picked tile again
                    clears it instead, which is the way back to the plain
                    template (the null pick → change_background=false). */}
                {backgrounds.map((bg) => {
                  const on = bg.backgroundId === backgroundId;
                  return (
                    <button
                      key={bg.backgroundId}
                      type="button"
                      className={`${styles.theme} ${on ? styles.themeActive : ''}`}
                      aria-pressed={on}
                      onClick={() => pickBackground(bg)}
                    >
                      <img
                        src={bg.imageUrl}
                        alt=""
                        className={styles.themeImg}
                        draggable={false}
                        decoding="async"
                      />
                      <p className={styles.themeLabel}>{backgroundName(bg, lang)}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* On every condition — landing drops it into the banner band. */}
        <div className={`${styles.guide} ${isThemeTab ? styles.guideLanding : ''}`}>
          <div className={styles.guideMain}>
            <div className={styles.guideTitle}>
              <span className={styles.guideDot} />
              <p className={styles.guideTitleText}>{t('Photo_TakePhoto', lang)}</p>
            </div>
            <div className={styles.guideSub}>
              {star && <img src={star} alt="" className={styles.guideStar} draggable={false} />}
              <div className={styles.guideLines}>
                {t('Photo_TakePhotoContent', lang)
                  .split('\n')
                  .map((line, i) => (
                    <span key={i}>{line.trim()}</span>
                  ))}
              </div>
            </div>
            <button
              type="button"
              className={styles.guidePrivacy}
              onClick={() => setPrivacyOpen(true)}
            >
              {pick(PRIVACY_LINK, lang)}
            </button>
          </div>
          <button type="button" className={styles.guideInfo} onClick={() => setInfoOpen(true)}>
            <span className={styles.guideInfoCircle}>
              <img src={hanbokInfo} alt="" draggable={false} />
            </span>
            <span className={styles.guideInfoLabel}>{t('MainButton_Hanbok', lang)}</span>
          </button>
        </div>

        {/* ── Capture ── */}
        <div
          className={`${styles.captureRow} ${isThemeTab ? '' : styles.captureRowGuide} ${hidesTogether(isThemeTab) ? styles.captureRowSolo : ''}`}
        >
          <button
            type="button"
            className={`${styles.capture} ${captureReady ? '' : styles.captureDisabled}`}
            disabled={!captureReady}
            onClick={() => startCapture('solo')}
          >
            <Camera className={styles.captureIcon} strokeWidth={2} />
            {pick(SOLO, lang)}
          </button>
          {!hidesTogether(isThemeTab) && (
            <button
              type="button"
              className={`${styles.capture} ${captureReady ? '' : styles.captureDisabled}`}
              disabled={!captureReady}
              onClick={() => startCapture('withInsa')}
            >
              <Camera className={styles.captureIcon} strokeWidth={2} />
              {togetherText(lang)}
            </button>
          )}
        </div>
      </>

      {/* No banner on the landing outfit view — its 사진촬영안내 card occupies
          the banner band (6258:48575/48469 draw none).

          ♿ drops it on EVERY condition: none of the three low-reach frames
          carries one, and the band it would sit in (y3267) now holds the
          capture buttons on the 제주 tab. */}
      {banner && !isThemeTab && !lowReach && (
        <BannerSlot src={banner} atFoot />
      )}

      {leftNav(onHome)}
      {accessibilityIcon && (
        <button
          type="button"
          className={styles.accessibility}
          onClick={toggleLowReach}
          aria-label="저상 화면"
          aria-pressed={lowReach}
        >
          <img src={accessibilityIcon} alt="" className={styles.accessibilityImg} draggable={false} />
        </button>
      )}
      <VoiceToggle className={styles.voiceToggle} />

      {/* Camera-direction popup — shown while capturing / generating. */}
      {/* 롯데 builds the popup's band in code (LotteCamPopup); the other sites show the baked PNG. */}
      {countdownActive && isLotte && (
        <>
          <div className={shared.camBackdrop} />
          <LotteCamPopup lang={lang} />
        </>
      )}
      {countdownActive && !isLotte && camPopupSrc && (
        <>
          <div className={shared.camBackdrop} />
          <div className={shared.camPopup}>
            <img src={camPopupSrc} className={shared.camPopupImg} alt="" draggable={false} />
          </div>
        </>
      )}

      {/* 개인정보 처리방침 — Figma 6258:48264. Same copy and chrome as every
          other layout, so it reuses the shared modal styles verbatim. */}
      {privacyOpen && (
        <div
          className={`${shared.privacyOverlay} ${styles.privacyOverlayJeju}`}
          onClick={() => setPrivacyOpen(false)}
        >
          <div
            className={`${shared.privacyModal} ${styles.privacyModalJeju}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={shared.privacyHead}>
              <span className={shared.privacyTitle}>{pick(PRIVACY, lang).title}</span>
              <button
                type="button"
                className={shared.privacyClose}
                onClick={() => setPrivacyOpen(false)}
                aria-label="닫기"
                data-pad-dismiss
              >
                <svg
                  className={shared.privacyCloseIcon}
                  viewBox="0 0 129 129"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <circle
                    cx="64.3496"
                    cy="64.3496"
                    r="62.2046"
                    stroke="#333333"
                    strokeWidth="4.28997"
                  />
                  <line
                    x1="37.3533"
                    y1="34.3203"
                    x2="94.9892"
                    y2="91.9562"
                    stroke="black"
                    strokeWidth="4.28997"
                    strokeLinecap="round"
                  />
                  <line
                    x1="94.3794"
                    y1="37.3538"
                    x2="36.7435"
                    y2="94.9897"
                    stroke="black"
                    strokeWidth="4.28997"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
            <div className={shared.privacyBody} data-voice-more>
              {pick(PRIVACY, lang).sections.map((s, i) => (
                <div key={i} className={shared.privacySection}>
                  <p className={shared.privacySecTitle}>{s.title}</p>
                  {s.lines.map((line, j) => (
                    <p key={j} className={shared.privacySecLine}>
                      {line}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
