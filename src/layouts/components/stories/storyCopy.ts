import type { Lang } from '@renderer/lib/i18n';
import { sheetText } from '@renderer/lib/loc';

/**
 * The page's lines, each named as its sheet row. The sheet's cell wins in every language; the copy
 * here stands in where the sheet has none. `{…}` is filled in by `storyText`.
 */
const COPY = {
  Story_Title: { ko: '오늘의 사연' },
  Story_Subtitle: { ko: '방문객이 보낸 사연을 볼 수 있어요' },
  Story_Send: { ko: '내 사연 보내기' },
  Story_Empty: { ko: '아직 사연이 없습니다' },
  Story_Type_Photo: { ko: '사진' },
  Story_Type_Video: { ko: '영상' },
  Story_Type_Text: { ko: '글' },
  Story_Prev: { ko: '이전' },
  Story_Next: { ko: '다음' },
  Story_QR_Sub: {
    ko: 'WITS 앱에서 보낼 수 있어요. 검수를 거쳐 이 화면에 올라옵니다.',
    en: 'Send one from the WITS app. After review it appears on this screen.',
    ja: 'WITSアプリから送れます。確認後、この画面に表示されます。',
    zh: '可在WITS应用中发送，审核后显示在此屏幕上。',
    vi: 'Gửi từ ứng dụng WITS. Sau khi duyệt sẽ hiển thị trên màn hình này.',
    th: 'ส่งได้จากแอป WITS หลังตรวจสอบแล้วจะแสดงบนหน้าจอนี้',
    ru: 'Отправьте через приложение WITS. После проверки история появится здесь.',
    id: 'Kirim dari aplikasi WITS. Setelah ditinjau, akan tampil di layar ini.',
  },
  Story_Empty_Sub: {
    ko: '첫 사연을 보내 보세요.',
    en: 'Be the first to send a story.',
    ja: '最初のストーリーを送ってみましょう。',
    zh: '来发送第一个故事吧。',
    vi: 'Hãy gửi câu chuyện đầu tiên.',
    th: 'ส่งเรื่องราวแรกกันเลย',
    ru: 'Отправьте первую историю.',
    id: 'Kirim cerita pertama.',
  },
  Story_Count: {
    ko: '사연 {n}개',
    en: '{n} stories',
    ja: 'ストーリー {n}件',
    zh: '{n}个故事',
    vi: '{n} câu chuyện',
    th: '{n} เรื่องราว',
    ru: 'Историй: {n}',
    id: '{n} cerita',
  },
  Story_Order: {
    ko: '최근 순',
    en: 'Newest first',
    ja: '新しい順',
    zh: '最新优先',
    vi: 'Mới nhất',
    th: 'ล่าสุด',
    ru: 'Сначала новые',
    id: 'Terbaru',
  },
  Story_View: {
    ko: '보기 ›',
    en: 'View ›',
    ja: '見る ›',
    zh: '查看 ›',
    vi: 'Xem ›',
    th: 'ดู ›',
    ru: 'Открыть ›',
    id: 'Lihat ›',
  },
  Story_Media: {
    ko: '사연 사진 · 영상 (30초)',
    en: 'Story photo · video (30 s)',
    ja: '写真・動画（30秒）',
    zh: '照片·视频（30秒）',
    vi: 'Ảnh · video (30 giây)',
    th: 'รูปภาพ · วิดีโอ (30 วินาที)',
    ru: 'Фото · видео (30 с)',
    id: 'Foto · video (30 dtk)',
  },
  Story_Author: {
    ko: '— {name} 님',
    en: '— {name}',
    ja: '— {name} さん',
    zh: '— {name}',
    vi: '— {name}',
    th: '— คุณ{name}',
    ru: '— {name}',
    id: '— {name}',
  },
  Story_SendMine: {
    ko: '내 사연도 보내기',
    en: 'Send your story too',
    ja: '私のストーリーも送る',
    zh: '也发送我的故事',
    vi: 'Gửi câu chuyện của bạn',
    th: 'ส่งเรื่องราวของฉัน',
    ru: 'Отправить свою историю',
    id: 'Kirim ceritamu juga',
  },
  Story_SendSub: {
    ko: 'WITS 앱에서 보낼 수 있어요',
    en: 'Send it from the WITS app',
    ja: 'WITSアプリから送れます',
    zh: '可在WITS应用中发送',
    vi: 'Gửi từ ứng dụng WITS',
    th: 'ส่งได้จากแอป WITS',
    ru: 'Через приложение WITS',
    id: 'Kirim dari aplikasi WITS',
  },
} satisfies Record<string, Partial<Record<Lang, string>>>;

export type StoryCopyKey = keyof typeof COPY;

export function storyText(
  key: StoryCopyKey,
  lang: Lang,
  vars: Readonly<Record<string, string | number>> = {},
): string {
  return Object.entries(vars).reduce(
    (text, [name, value]) => text.replaceAll(`{${name}}`, String(value)),
    sheetText(key, lang, COPY[key]),
  );
}
