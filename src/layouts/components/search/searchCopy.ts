import type { Lang } from '@renderer/lib/i18n';

/** Under an empty field. */
export const SEARCH_PROMPT: Partial<Record<Lang, string>> = {
  ko: '검색어를 입력해보세요',
  en: 'Enter a search term',
  ja: '検索語を入力してください',
  zh: '请输入搜索词',
  vi: 'Nhập từ khóa tìm kiếm',
  th: 'กรุณาป้อนคำค้นหา',
  ru: 'Введите запрос',
  id: 'Masukkan kata pencarian',
};

export const NO_RESULT: Partial<Record<Lang, (query: string) => string>> = {
  ko: (q) => `'${q}' 검색 결과가 없습니다`,
  en: (q) => `No results for '${q}'`,
  ja: (q) => `「${q}」の検索結果がありません`,
  zh: (q) => `没有'${q}'的搜索结果`,
  vi: (q) => `Không có kết quả cho '${q}'`,
  th: (q) => `ไม่พบผลลัพธ์สำหรับ '${q}'`,
  ru: (q) => `Нет результатов по '${q}'`,
  id: (q) => `Tidak ada hasil untuk '${q}'`,
};
