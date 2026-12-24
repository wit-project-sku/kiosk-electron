import type { Lang } from '@renderer/lib/i18n';
import { sheetText } from '@renderer/lib/loc';

/**
 * Height of the ♿ mode bar, in Figma px (7574:67298): full-bleed 2160 wide, pinned to y0. Every
 * site's low-reach pages stack off it, so this is the one place the number is written in TS.
 */
export const MODE_BAR_HEIGHT = 145.759;

/** The 573px promo banner some low-reach pages keep, flush under the bar. */
export const LOW_REACH_BANNER_HEIGHT = 573;

/**
 * A y coordinate `gap` px below the bottom edge of the mode bar.
 *
 * Every low-reach `lowReachShift` / `lowReachBodyShift` that sits ON the bar
 * goes through here, so the offsets stay welded to the bar's height instead of
 * being independently-measured numbers that agree by luck. The `gap` is what
 * the page's own frame draws between the two — usually 0 (flush), and the
 * banner/hero heights for the pages that keep one.
 */
export const belowModeBar = (gap = 0): number => MODE_BAR_HEIGHT + gap;

const FALLBACK: Partial<Record<Lang, string>> = {
  ko: '지금은 베리어프리 모드입니다.',
  en: 'Currently in Barrier-Free Mode.',
  ja: '現在はバリアフリーモードです。',
  zh: '现在是无障碍模式。',
  vi: 'Hiện tại là chế độ không rào cản.',
  th: 'ขณะนี้อยู่ในโหมดไร้อุปสรรค',
  ru: 'В настоящее время используется безбарьерный режим.',
  id: 'Saat ini dalam mode bebas hambatan.',
};

/** 제주 and 롯데's frames spell the Korean line 배리어프리. */
export const BARRIER_FREE_KO_JEJU_LOTTE = '지금은 배리어프리 모드입니다.';

/** The bar's line: the sheet's `BarrierFree_Title`, else this copy (`ko` = the site's own Korean). */
export function barrierFreeTitle(lang: Lang, ko?: string): string {
  return sheetText('BarrierFree_Title', lang, ko ? { ...FALLBACK, ko } : FALLBACK);
}
