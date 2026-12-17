import type { Lang } from '@renderer/lib/i18n';
import { tExact } from '@renderer/lib/loc';
import type { CourseTransport } from '@shared/types/insaCourse';

/*
 * ── Copy ──────────────────────────────────────────────────────────────────
 * Every string on this page resolves through {@link courseText}: the Localization_Insa
 * row for THIS language first, then the authored table for the same language,
 * then Korean. That order is what makes a partly-filled sheet safe — a plain
 * Korean fallback answered 한국어 to an English visitor and looked like the
 * language switch was broken, which is exactly what it was.
 *
 * The KEYS are the renewal vocabulary Localization_Jeju already uses for the
 * identical screens (Visitor_*, StayTime_*, Transportation_*, Things_to_enjoy,
 * SubmitButton, 1st_day…, My_Course_*, Recommended_Course_*), because that is
 * what the operator fills in when these rows reach the 인사 tab. Several of
 * them are absent from Localization_Insa today; each one steps aside for the
 * sheet the moment its row lands, with no release.
 *
 * Deliberately NOT read (the 인사 tab has the row, but it says something else):
 *   · `StayTime`  — "체류 시간 / How long are you planning to be here", a whole
 *                   question where this frame draws a 체류 기간 label.
 *   · `JoyContent`— "즐길 거리 (3개를 선택해주세요!)"; the renewal builder lets a
 *                   visitor pick as many as the day fits, so the count is wrong.
 *   · `AI_SubmitButton` — "인사에게 추천받기"; the frame says 코스 추천받기.
 */

export type L8 = Partial<Record<Lang, string>>;

/**
 * Sheet row for this language → authored copy for this language → Korean.
 * Extra keys are tried in order, so a row the operator files under either the
 * renewal name or the 인사 tab's older name is picked up either way.
 */
export const courseText = (key: string, lang: Lang, authored: L8, ...also: string[]): string => {
  const exact = tExact(key, lang);
  if (exact) return exact;
  for (const alt of also) {
    const legacy = tExact(alt, lang);
    if (legacy) return legacy;
  }
  return authored[lang] ?? authored.ko ?? '';
};

/** Sheet copy may carry its line break as a literal "\n"; draw it as one. */
export const sheetLines = (text: string): string => text.replace(/\\n/g, '\n');

export interface Chip {
  /** The canonical KOREAN value — what travels to the API and the AI store. */
  ko: string;
  key: string;
  label: L8;
  width?: number;
}

/**
 * 방문 인원 chips — Figma widths, and the label the API matches on.
 *
 * ⚠ Localization_Insa's `Visitor_5` / `Visitor_6` read 5명 / 6명, the OLD AI
 * search's six-chip row. This frame's last two chips are 5 ~ 9명 and 10명~, so
 * those two rows need their values updated on the 인사 tab; until then the
 * sheet wins and shows the narrower wording. The other four already agree.
 */
export const PARTY_CHIPS: Chip[] = [
  { ko: '1명', key: 'Visitor_1', width: 268, label: { ko: '1명', en: '1 person', ja: '1人', zh: '1人', vi: '1 người', th: '1 คน', ru: '1 человек', id: '1 orang' } },
  { ko: '2명', key: 'Visitor_2', width: 269, label: { ko: '2명', en: '2 people', ja: '2人', zh: '2人', vi: '2 người', th: '2 คน', ru: '2 человека', id: '2 orang' } },
  { ko: '3명', key: 'Visitor_3', width: 268, label: { ko: '3명', en: '3 people', ja: '3人', zh: '3人', vi: '3 người', th: '3 คน', ru: '3 человека', id: '3 orang' } },
  { ko: '4명', key: 'Visitor_4', width: 268, label: { ko: '4명', en: '4 people', ja: '4人', zh: '4人', vi: '4 người', th: '4 คน', ru: '4 человека', id: '4 orang' } },
  { ko: '5 ~ 9명', key: 'Visitor_5', width: 311, label: { ko: '5 ~ 9명', en: '5~9 pax', ja: '5~9人', zh: '5~9人', vi: '5~9 người', th: '5~9 คน', ru: '5~9 чел.', id: '5~9 orang' } },
  { ko: '10명~', key: 'Visitor_6', width: 290, label: { ko: '10명~', en: '10+ pax', ja: '10人~', zh: '10人~', vi: '10 người~', th: '10 คน~', ru: '10+ чел.', id: '10 orang~' } },
];

/**
 * 체류 기간 chips (7519:75132) — the four slots the API takes. `ko` holds the
 * SLOT CODE (what travels to the API and lives in the store), the label is what
 * the chip shows.
 */
export const DURATION_CHIPS: Chip[] = [
  { ko: '0-2', key: 'StayTime_02', label: { ko: '0 ~ 2시간', en: '0 ~ 2 hours', ja: '0〜2時間', zh: '0~2小时', vi: '0 ~ 2 giờ', th: '0 ~ 2 ชั่วโมง', ru: '0 ~ 2 часа', id: '0 ~ 2 jam' } },
  { ko: '2-4', key: 'StayTime_24', label: { ko: '2 ~ 4시간', en: '2 ~ 4 hours', ja: '2〜4時間', zh: '2~4小时', vi: '2 ~ 4 giờ', th: '2 ~ 4 ชั่วโมง', ru: '2 ~ 4 часа', id: '2 ~ 4 jam' } },
  { ko: '4-6', key: 'StayTime_46', label: { ko: '4 ~ 6시간', en: '4 ~ 6 hours', ja: '4〜6時間', zh: '4~6小时', vi: '4 ~ 6 giờ', th: '4 ~ 6 ชั่วโมง', ru: '4 ~ 6 часов', id: '4 ~ 6 jam' } },
  { ko: '6+', key: 'StayTime_66', label: { ko: '6시간 ~', en: '6 hours ~', ja: '6時間〜', zh: '6小时以上', vi: 'Từ 6 giờ', th: '6 ชั่วโมงขึ้นไป', ru: 'От 6 часов', id: '6 jam ke atas' } },
];

/** 이동수단 chips — `ko` holds the API code. Legs within 1 km are walked whatever is picked. */
export const TRANSPORT_CHIPS: Chip[] = [
  { ko: 'WALK', key: 'Transportation_1', label: { ko: '도보', en: 'Walking', ja: '徒歩', zh: '步行', vi: 'Đi bộ', th: 'เดิน', ru: 'Пешком', id: 'Jalan kaki' } },
  { ko: 'BIKE', key: 'Transportation_2', label: { ko: '자전거', en: 'Bicycle', ja: '自転車', zh: '自行车', vi: 'Xe đạp', th: 'จักรยาน', ru: 'Велосипед', id: 'Sepeda' } },
  { ko: 'TRANSIT', key: 'Transportation_3', label: { ko: '대중교통', en: 'Public transport', ja: '公共交通', zh: '公共交通', vi: 'Phương tiện công cộng', th: 'ขนส่งสาธารณะ', ru: 'Общественный транспорт', id: 'Transportasi umum' } },
  { ko: 'CAR', key: 'Transportation_4', label: { ko: '자동차', en: 'Car', ja: '車', zh: '汽车', vi: 'Ô tô', th: 'รถยนต์', ru: 'Автомобиль', id: 'Mobil' } },
];

/** The stored 이동수단 as the API's code; 도보 when there is none. */
export const transportOf = (answer: string | undefined): CourseTransport =>
  (TRANSPORT_CHIPS.find((c) => c.ko === answer)?.ko as CourseTransport | undefined) ?? 'WALK';

/** Section headings (7519:75120 · 75132 · 75145 · 75160). */
export const SECTION = {
  visitors: {
    key: 'Visitor_Title', also: ['VisitorCount'],
    label: { ko: '방문 인원', en: 'Group size', ja: '訪問人数', zh: '同行人数', vi: 'Số người', th: 'จำนวนผู้มา', ru: 'Количество гостей', id: 'Jumlah orang' } as L8,
  },
  stay: {
    key: 'StayTime_Title', also: [],
    label: { ko: '체류 기간', en: 'Length of stay', ja: '滞在期間', zh: '停留时间', vi: 'Thời gian lưu trú', th: 'ระยะเวลาพำนัก', ru: 'Срок пребывания', id: 'Lama menginap' } as L8,
  },
  interests: {
    key: 'Things_to_enjoy', also: [],
    label: { ko: '즐길 거리', en: 'What to enjoy', ja: '楽しみ方', zh: '体验项目', vi: 'Hoạt động yêu thích', th: 'กิจกรรมที่สนใจ', ru: 'Что интересно', id: 'Aktivitas' } as L8,
  },
  transport: {
    key: 'Transportation', also: [],
    label: { ko: '이동수단', en: 'Getting around', ja: '移動手段', zh: '交通方式', vi: 'Phương tiện di chuyển', th: 'การเดินทาง', ru: 'Транспорт', id: 'Transportasi' } as L8,
  },
};

/** The gauge on the day-tab row (7519:75170, "3시간 30분 소요"). */
export const USED: Partial<Record<Lang, (t: string) => string>> = {
  ko: (t) => `${t} 소요`, en: (t) => `${t} planned`, ja: (t) => `所要 ${t}`, zh: (t) => `需时 ${t}`,
  vi: (t) => `Mất ${t}`, th: (t) => `ใช้เวลา ${t}`, ru: (t) => `Занято ${t}`, id: (t) => `Butuh ${t}`,
};

/** The orange note over the builder — the slice of the day courses fit inside. */
export const HOURS_NOTE: Partial<Record<Lang, (from: string, to: string) => string>> = {
  ko: (f, t) => `*${f}부터 ${t}까지 이용 가능한 코스를 추천해드립니다.`,
  en: (f, t) => `*We recommend courses you can enjoy from ${f} to ${t}.`,
  ja: (f, t) => `*${f}から${t}まで利用できるコースをおすすめします。`,
  zh: (f, t) => `*为您推荐${f}至${t}期间可游玩的路线。`,
  vi: (f, t) => `*Chúng tôi gợi ý các lộ trình có thể đi từ ${f} đến ${t}.`,
  th: (f, t) => `*เราแนะนำเส้นทางที่เที่ยวได้ตั้งแต่ ${f} ถึง ${t}`,
  ru: (f, t) => `*Рекомендуем маршруты, доступные с ${f} до ${t}.`,
  id: (f, t) => `*Kami merekomendasikan rute yang bisa dinikmati dari ${f} hingga ${t}.`,
};

/** 7519:74985 — where every course on this page starts, i.e. THIS kiosk. */
export const START_NOTE: Partial<Record<Lang, (place: string) => string>> = {
  ko: (p) => `*모든 추천코스는 ${p}을 기준으로 제작되었습니다.`,
  en: (p) => `*All recommended courses start from ${p}.`,
  ja: (p) => `*すべてのおすすめコースは${p}を起点に作成されています。`,
  zh: (p) => `*所有推荐路线均以${p}为起点制作。`,
  vi: (p) => `*Tất cả lộ trình gợi ý đều lấy ${p} làm điểm xuất phát.`,
  th: (p) => `*เส้นทางแนะนำทั้งหมดเริ่มต้นจาก ${p}`,
  ru: (p) => `*Все рекомендованные маршруты начинаются от «${p}».`,
  id: (p) => `*Semua rute rekomendasi berangkat dari ${p}.`,
};

export const CUSTOM_SECTION: L8 = {
  ko: '커스텀 코스', en: 'Custom course', ja: 'カスタムコース', zh: '自定义路线',
  vi: 'Lộ trình tuỳ chỉnh', th: 'เส้นทางที่กำหนดเอง', ru: 'Свой маршрут', id: 'Rute kustom',
};

export const RECOMMENDED_SECTION: L8 = {
  ko: '추천코스', en: 'Recommended Course', ja: 'おすすめコース', zh: '推荐路线',
  vi: 'Lộ trình gợi ý', th: 'เส้นทางแนะนำ', ru: 'Рекомендованный маршрут', id: 'Rute rekomendasi',
};

export const MY_COURSE_TITLE: L8 = {
  ko: '나만의 코스', en: 'My own course', ja: '自分だけのコース', zh: '专属路线',
  vi: 'Lộ trình của riêng tôi', th: 'เส้นทางของฉัน', ru: 'Мой маршрут', id: 'Rute saya sendiri',
};
export const MY_COURSE_SUB: L8 = {
  ko: '원하는 대로 골라 만드는', en: 'Pick and choose as you like', ja: '思いのままに選んで作る',
  zh: '随心所欲挑选制作', vi: 'Chọn và tạo theo ý bạn', th: 'เลือกสร้างได้ตามใจ',
  ru: 'Выбирайте как хотите', id: 'Pilih dan susun sesukamu',
};
export const MY_COURSE_BODY: L8 = {
  ko: '취향·동행·일정까지 원하는\n내가 원하는 여행 코스를 만들어 보세요.',
  en: 'Build the trip you want — your tastes,\nyour companions, your schedule.',
  ja: '好み・同行者・日程まで、\n自分だけの旅コースを作ってみましょう。',
  zh: '从喜好、同伴到行程，\n打造属于你的旅行路线。',
  vi: 'Từ sở thích, bạn đồng hành đến lịch trình —\nhãy tạo lộ trình bạn muốn.',
  th: 'ตั้งแต่ความชอบ เพื่อนร่วมทาง ไปจนถึงตารางเวลา\nมาสร้างเส้นทางของคุณกัน',
  ru: 'Вкусы, компания, расписание —\nсоздайте свой маршрут.',
  id: 'Dari selera, teman jalan, hingga jadwal —\nbuat rute perjalananmu sendiri.',
};

export const SUBMIT_LABEL: L8 = {
  ko: '코스 추천받기', en: 'Get course recommendations', ja: 'コースをおすすめしてもらう',
  zh: '获取路线推荐', vi: 'Nhận gợi ý lộ trình', th: 'รับเส้นทางแนะนำ',
  ru: 'Получить маршрут', id: 'Dapatkan rekomendasi rute',
};

/**
 * One aiStore answer (stored KOREAN) → the label to show, in this language.
 *
 * The store keeps every answer in Korean because the API and the shop matching
 * downstream are keyed on it; the result page has to translate it back before
 * drawing it, and it must land on the SAME string the chip showed. So both go
 * through the chip tables above rather than through a second copy of them.
 */
export const localizeCoursePick = (ko: string, lang: Lang): string => {
  const chip = [...PARTY_CHIPS, ...DURATION_CHIPS].find((c) => c.ko === ko);
  return chip ? courseText(chip.key, lang, chip.label) : ko;
};

/** The day-reset button draws only a glyph (7519:75178); this names it. */
export const RESET_LABEL: L8 = {
  ko: '선택 초기화', en: 'Clear picks', ja: '選択をリセット', zh: '重置选择',
  vi: 'Chọn lại từ đầu', th: 'ล้างการเลือก', ru: 'Сбросить выбор', id: 'Atur ulang pilihan',
};

/** After the 방문 인원 label where the chips show numbers alone. */
export const VISITORS_UNIT: L8 = {
  ko: ' (명)', en: ' (person/people)', ja: '（人）', zh: '（人）',
  vi: ' (người)', th: ' (คน)', ru: ' (чел.)', id: ' (orang)',
};

/** "5 ~ 9명" → "5 ~ 9". */
export const bareParty = (ko: string): string => ko.replace('명', '');

/** ♿, two pages: from the questions to the 즐길 거리. */
export const NEXT_LABEL: L8 = {
  ko: '다음으로', en: 'Next', ja: '次へ', zh: '下一步',
  vi: 'Tiếp theo', th: 'ถัดไป', ru: 'Далее', id: 'Berikutnya',
};

/** "Женщины/Лекарственные травы" has no break point until the space: let a line end after "/". */
export const breakAfterSlash = (text: string): string => text.replace(/\/(?!\s)/g, '/\u200B');

/** `YYYY-MM-DDTHH:mm:ss` in the kiosk's own clock — the API's `startAt`. */
export const localIso = (d: Date): string => {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};
