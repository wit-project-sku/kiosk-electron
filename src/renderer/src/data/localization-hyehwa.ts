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

const SCREEN_KEYS = /^(SubHeader_(ToEat|ToBuy|ToHelp|Detail)|Here_Attraction|Search_NoContent|Search_Result_\w+)$/;
/** 뭐하지 (components/course). `Insa_Todo_Title` stays out: it names 인사동. */
const COURSE_KEYS =
  /^(Insa_Todo_(Subtitle1|result_\w+)|(My|Recommended)_Course_\w+|Visitor_\w+|StayTime_\w+|SubmitButton|TotalStayTime|TimeToAdjourn|NotAvailableTime)$/;

/** 환율 and TAX-FREE. `Exchange_Subtitle` stays out: it welcomes to 인사동 (see OWN_ROWS). */
const SERVICE_KEYS = /^(Exchange_(tab|desc)_\d|Taxfree_\w+)$/;

/** Rows the 혜화 tab does not have yet; once it does, the tab's wins. */
const OWN_ROWS: typeof LOCALIZATION_JEJU = {
  Exchange_Subtitle: {
    ko: '혜화에 오신걸 환영합니다. 오늘의 환율 정보입니다.',
    en: "Welcome to Hyehwa. Here is today's exchange rate information.",
    ja: '恵化へようこそ。本日の為替レート情報です。',
    zh: '欢迎来到惠化。这是今日的汇率信息。',
    vi: 'Chào mừng bạn đến với Hyehwa. Đây là thông tin tỷ giá hôm nay.',
    th: 'ยินดีต้อนรับสู่ฮเยฮวา นี่คือข้อมูลอัตราแลกเปลี่ยนของวันนี้',
    ru: 'Добро пожаловать в Хехва. Информация о курсах валют на сегодня.',
    id: 'Selamat datang di Hyehwa. Berikut informasi nilai tukar hari ini.',
  },
};

/** 인사동's copy of the screens 혜화 shares with it. It names no venue. */
const INSADONG_ROWS = Object.fromEntries(
  Object.entries(LOCALIZATION).filter(([key]) => [SCREEN_KEYS, COURSE_KEYS, SERVICE_KEYS].some((keys) => keys.test(key))),
) as typeof LOCALIZATION;

/**
 * 혜화's bundled UI strings: its own tab over the shared rows (npm run sync:sheet -- --only=hyehwa).
 * No other venue's table is behind it, so a row left empty stays empty instead of showing 인사동's.
 */
export const LOCALIZATION_HYEHWA: typeof LOCALIZATION_JEJU = {
  ...SHARED_ROWS,
  ...INSADONG_ROWS,
  ...OWN_ROWS,
  ...LOCALIZATION_HYEHWA_SHEET,
};
