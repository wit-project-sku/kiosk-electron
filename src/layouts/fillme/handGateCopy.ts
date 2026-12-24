/**
 * 손 인식 촬영의 보조 안내 — 시트(Localization_*)에 아직 줄이 없어 8개 언어를 여기에 둔다.
 * 시트에 같은 키가 생기면 sheetText 가 시트를 따른다.
 */
import type { Lang } from '@renderer/lib/i18n';
import { sheetText } from '@renderer/lib/loc';
import type { HandGateHint } from './handGate';

type Copy = Record<'ko' | 'en' | 'ja' | 'zh' | 'vi' | 'th' | 'ru' | 'id', string>;

const SLOW: Copy = {
  ko: '손이 카메라에 보이면 촬영이 시작돼요',
  en: 'The photo starts once the camera sees your hand',
  ja: 'カメラに手が映ると撮影が始まります',
  zh: '摄像头看到您的手后将开始拍摄',
  vi: 'Ảnh sẽ được chụp khi camera nhìn thấy tay bạn',
  th: 'กล้องจะเริ่มถ่ายเมื่อเห็นมือของคุณ',
  ru: 'Съёмка начнётся, когда камера увидит вашу руку',
  id: 'Foto dimulai saat kamera melihat tangan Anda',
};

const LOST: Copy = {
  ko: '손이 빠졌어요. 다시 가이드 안에 올려 주세요',
  en: 'Your hand moved away. Please place it back in the guide',
  ja: '手が外れました。もう一度ガイドの中に置いてください',
  zh: '手移开了，请重新放入引导框内',
  vi: 'Tay đã rời khỏi khung. Vui lòng đặt lại vào khung hướng dẫn',
  th: 'มือเลื่อนออกแล้ว กรุณาวางมือในกรอบอีกครั้ง',
  ru: 'Рука сместилась. Положите её снова в рамку',
  id: 'Tangan Anda bergeser. Letakkan kembali di dalam panduan',
};

const KEYS: Record<Exclude<HandGateHint, 'none'>, { key: string; copy: Copy }> = {
  slow: { key: 'Fillme_handHintWait', copy: SLOW },
  lost: { key: 'Fillme_handHintLost', copy: LOST },
};

/** 보조 안내 한 줄. 'none' 이면 빈 문자열. */
export function handHintText(hint: HandGateHint, lang: Lang): string {
  if (hint === 'none') return '';
  const { key, copy } = KEYS[hint];
  // zh_cn·zh_tw 는 간체 줄로.
  const fallback: Partial<Record<Lang, string>> = { ...copy, zh_cn: copy.zh, zh_tw: copy.zh };
  return sheetText(key, lang, fallback);
}
