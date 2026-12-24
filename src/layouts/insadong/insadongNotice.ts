import { iconUrl } from '@renderer/assets/icons/insadong';
import type { MascotNotice } from '@layouts/components/notice/mascotNotice';

/** 인사동's 공지, on 혜화's layout since 2026-12-23. */
export const INSADONG_NOTICE: MascotNotice = {
  title: {
    ko: '여기는 인사동',
    en: 'This is Insadong',
    ja: 'ここは仁寺洞',
    zh: '这里是仁寺洞',
    vi: 'Đây là Insadong',
    th: 'ที่นี่คืออินซาดง',
    ru: 'Это Инсадон',
    id: 'Ini Insadong',
  },
  lines: [
    {
      art: iconUrl('notice-mascot'),
      text: {
        ko: '인사동의 마스코트 ‘INSA’가 박술녀 한복을 입고 나와요. 여러분도 체험할 수 있도록 할게요. 한복을 입어보세요~',
        en: "Insadong's mascot 'INSA' is wearing a Park Sul-nyeo hanbok. You can try one on too!",
        ja: '仁寺洞のマスコット「INSA」がパク・スルニョの韓服を着て登場します。皆さんもぜひ韓服を着てみてください！',
        zh: '仁寺洞吉祥物“INSA”身穿朴述女韩服亮相。您也可以亲自体验，快来试穿韩服吧！',
        vi: "Linh vật 'INSA' của Insadong diện hanbok Park Sul-nyeo. Bạn cũng hãy mặc thử hanbok nhé!",
        th: "มาสคอต 'INSA' ของอินซาดงมาในชุดฮันบกของพัคซุลนยอ คุณก็ลองสวมฮันบกได้เช่นกัน!",
        ru: 'Талисман Инсадона «INSA» одет в ханбок от Пак Суль Нё. Примерьте ханбок и вы!',
        id: "Maskot Insadong 'INSA' tampil dengan hanbok Park Sul-nyeo. Yuk, coba kenakan hanbok juga!",
      },
    },
    {
      art: iconUrl('notice-hanok'),
      text: {
        ko: '전통의 멋과 낭만이 가득한 이곳, 인사동 지점에서 다채로운 문화와 휴식을 만나보세요!',
        en: 'Here in Insadong, full of tradition and romance, enjoy rich culture and a moment of rest!',
        ja: '伝統の趣とロマンにあふれる仁寺洞で、多彩な文化とくつろぎのひとときを楽しみましょう！',
        zh: '在充满传统韵味与浪漫的仁寺洞，感受丰富多彩的文化与休闲吧！',
        vi: 'Tại Insadong, nơi đầy nét truyền thống và lãng mạn, hãy tận hưởng văn hóa đa sắc và phút nghỉ ngơi!',
        th: 'ที่อินซาดง ย่านแห่งเสน่ห์ดั้งเดิมและความโรแมนติก มาสัมผัสวัฒนธรรมหลากหลายและการพักผ่อนกัน!',
        ru: 'В Инсадоне, полном традиций и романтики, откройте для себя яркую культуру и отдых!',
        id: 'Di Insadong yang penuh pesona tradisi dan romansa, nikmati beragam budaya dan waktu santai!',
      },
    },
    {
      art: iconUrl('notice-ar'),
      text: {
        ko: '거울 앞에 서지 않아도 괜찮아요, AR로 고운 박술녀 한복을 간편하게 입어보세요!',
        en: 'No mirror needed: try on a beautiful Park Sul-nyeo hanbok with AR in a snap!',
        ja: '鏡の前に立たなくても大丈夫。ARで美しいパク・スルニョの韓服を手軽に試着してみましょう！',
        zh: '不用站在镜子前，用AR轻松试穿精美的朴述女韩服吧！',
        vi: 'Không cần đứng trước gương, hãy thử hanbok Park Sul-nyeo tuyệt đẹp bằng AR thật dễ dàng!',
        th: 'ไม่ต้องยืนหน้ากระจกก็ได้ ลองสวมฮันบกแสนสวยของพัคซุลนยอแบบง่าย ๆ ด้วย AR!',
        ru: 'Без зеркала: примерьте прекрасный ханбок от Пак Суль Нё с помощью AR!',
        id: 'Tak perlu berdiri di depan cermin, coba hanbok indah Park Sul-nyeo dengan AR dengan mudah!',
      },
    },
    {
      art: iconUrl('notice-photo'),
      text: {
        ko: '고운 한복 차림으로 인사동 곳곳을 배경 삼아 잊지 못할 특별한 추억을 남겨보세요!',
        en: 'Dress up in a lovely hanbok and make unforgettable memories all around Insadong!',
        ja: '美しい韓服姿で、仁寺洞のあちこちを背景に忘れられない特別な思い出を残しましょう！',
        zh: '穿上精美的韩服，以仁寺洞各处为背景，留下难忘的特别回忆吧！',
        vi: 'Hãy diện hanbok xinh đẹp và lưu lại kỷ niệm khó quên ở khắp Insadong!',
        th: 'สวมฮันบกแสนสวย แล้วเก็บความทรงจำสุดพิเศษทั่วอินซาดงกัน!',
        ru: 'Наденьте красивый ханбок и сохраните незабываемые воспоминания на фоне Инсадона!',
        id: 'Kenakan hanbok yang indah dan abadikan kenangan tak terlupakan di berbagai sudut Insadong!',
      },
    },
  ],
};
