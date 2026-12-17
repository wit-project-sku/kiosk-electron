import { LOCALIZATION } from './localization.generated';
import { LOCALIZATION_HYEHWA_SHEET } from './localization-hyehwa.generated';
import { LOCALIZATION_JEJU } from './localization-jeju.generated';

/**
 * Rows 혜화 shows but the 제주 tab keeps: FillMe (롯데 reads them from there too) and the 언어선택
 * screen. They name no venue.
 */
const SHARED_ROWS = Object.fromEntries(
  Object.entries(LOCALIZATION_JEJU).filter(([key]) => /^(Fillme|Language)_/.test(key)),
) as typeof LOCALIZATION_JEJU;

/** 인사동's copy of the list, 상세 and 관광명소 screens 혜화 shares with it. It names no venue. */
const LIST_ROWS = Object.fromEntries(
  Object.entries(LOCALIZATION).filter(([key]) => /^(SubHeader_(ToEat|ToBuy|Detail)|Here_Attraction|Search_NoContent)$/.test(key)),
) as typeof LOCALIZATION;

/**
 * 혜화's bundled UI strings: its own tab over the shared rows (npm run sync:sheet -- --only=hyehwa).
 * No other venue's table is behind it, so a row left empty stays empty instead of showing 인사동's.
 */
export const LOCALIZATION_HYEHWA: typeof LOCALIZATION_JEJU = {
  ...SHARED_ROWS,
  ...LIST_ROWS,
  ...LOCALIZATION_HYEHWA_SHEET,
};
