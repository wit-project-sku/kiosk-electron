import { LOCALIZATION } from './localization.generated';
import { LOCALIZATION_HYEHWA_SHEET } from './localization-hyehwa.generated';
import { LOCALIZATION_JEJU } from './localization-jeju.generated';
import { LOCALIZATION_LOTTE_SHEET } from './localization-lotte.generated';

/**
 * Rows 혜화 shows but the 제주 tab keeps: FillMe (롯데 reads them from there too) and the 언어선택
 * screen. They name no venue.
 */
const SHARED_ROWS = Object.fromEntries(
  Object.entries(LOCALIZATION_JEJU).filter(([key]) => /^(Fillme|Language)_/.test(key)),
) as typeof LOCALIZATION_JEJU;

const SCREEN_KEYS = /^(SubHeader_(ToEat|ToBuy|ToHelp|Detail)|Here_Attraction|Search_NoContent|Search_Result_\w+)$/;
/** 뭐하지 (components/course). `Insa_Todo_Title` stays out: it names 인사동. */
const COURSE_KEYS =
  /^(Insa_Todo_(Subtitle1|result_\w+)|(My|Recommended)_Course_\w+|Visitor_\w+|StayTime_\w+|SubmitButton|TotalStayTime|TimeToAdjourn|NotAvailableTime)$/;

/** TAX-FREE. */
const SERVICE_KEYS = /^Taxfree_\w+$/;

/** 인사동's copy of the screens 혜화 shares with it. It names no venue. */
const INSADONG_ROWS = Object.fromEntries(
  Object.entries(LOCALIZATION).filter(([key]) => [SCREEN_KEYS, COURSE_KEYS, SERVICE_KEYS].some((keys) => keys.test(key))),
) as typeof LOCALIZATION;

/** 롯데's copy of 오늘의 사연. It names no venue. */
const LOTTE_ROWS = Object.fromEntries(
  Object.entries(LOCALIZATION_LOTTE_SHEET).filter(([key]) => key.startsWith('Story_')),
) as typeof LOCALIZATION_LOTTE_SHEET;

/**
 * 혜화's bundled UI strings: its own tab over the shared rows (npm run sync:sheet -- --only=hyehwa).
 * No other venue's table is behind it, so a row left empty stays empty instead of showing 인사동's.
 */
export const LOCALIZATION_HYEHWA: typeof LOCALIZATION_JEJU = {
  ...SHARED_ROWS,
  ...INSADONG_ROWS,
  ...LOTTE_ROWS,
  ...LOCALIZATION_HYEHWA_SHEET,
};
