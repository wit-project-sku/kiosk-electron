import { osanIconUrl } from '@renderer/assets/icons/osan';
import type { MascotNotice } from '@layouts/components/notice/mascotNotice';

/** 오색시장's 공지, on 혜화's layout since 2026-12-23. */
export const OSAN_NOTICE: MascotNotice = {
  title: {
    ko: '여기는 오색시장',
    en: 'This is Osaek Market',
    ja: 'ここはオセク市場',
    zh: '这里是五色市场',
    vi: 'Đây là Chợ Osaek',
    th: 'ที่นี่คือตลาดโอแซก',
    ru: 'Это рынок Осаек',
    id: 'Ini Pasar Osaek',
  },
  lines: [
    {
      art: osanIconUrl('notice-mascot'),
      text: {
        ko: '오색시장의 마스코트 ‘정이’가 박술녀 한복을 입고 나와요. 여러분도 체험할 수 있도록 할게요. 한복을 입어보세요~',
        en: "Osaek Market's mascot 'JEONG-I' is wearing a Park Sul-nyeo hanbok. You can try one on too!",
        ja: 'オセク市場のマスコット「JEONG-I」がパク・スルニョの韓服を着て登場します。皆さんもぜひ韓服を着てみてください！',
        zh: '五色市场吉祥物“JEONG-I”身穿朴述女韩服亮相。您也可以亲自体验，快来试穿韩服吧！',
        vi: "Linh vật 'JEONG-I' của Chợ Osaek diện hanbok Park Sul-nyeo. Bạn cũng hãy mặc thử hanbok nhé!",
        th: "มาสคอต 'JEONG-I' ของตลาดโอแซกมาในชุดฮันบกของพัคซุลนยอ คุณก็ลองสวมฮันบกได้เช่นกัน!",
        ru: 'Талисман рынка Осаек «JEONG-I» одет в ханбок от Пак Суль Нё. Примерьте ханбок и вы!',
        id: "Maskot Pasar Osaek 'JEONG-I' tampil dengan hanbok Park Sul-nyeo. Yuk, coba kenakan hanbok juga!",
      },
    },
    {
      art: osanIconUrl('notice-market'),
      text: {
        ko: '정겨운 오감과 맛있는 추억이 가득한 이곳, 오색시장 지점에서 다채로운 문화와 휴식을 만나보세요!',
        en: 'Here at Osaek Market, full of warm sights and tasty memories, enjoy rich culture and a moment of rest!',
        ja: '心あたたまる五感とおいしい思い出があふれるオセク市場で、多彩な文化とくつろぎのひとときを楽しみましょう！',
        zh: '在充满温情与美味回忆的五色市场，感受丰富多彩的文化与休闲吧！',
        vi: 'Tại Chợ Osaek, nơi đầy cảm xúc thân thương và kỷ niệm ngon miệng, hãy tận hưởng văn hóa đa sắc và phút nghỉ ngơi!',
        th: 'ที่ตลาดโอแซก ที่เต็มไปด้วยความอบอุ่นและความทรงจำแสนอร่อย มาสัมผัสวัฒนธรรมหลากหลายและการพักผ่อนกัน!',
        ru: 'На рынке Осаек, полном тепла и вкусных воспоминаний, откройте для себя яркую культуру и отдых!',
        id: 'Di Pasar Osaek yang penuh kehangatan dan kenangan lezat, nikmati beragam budaya dan waktu santai!',
      },
    },
    {
      art: osanIconUrl('notice-ar'),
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
      art: osanIconUrl('notice-photo'),
      text: {
        ko: '고운 한복 차림으로 오색시장 곳곳을 배경 삼아 잊지 못할 특별한 추억을 사진으로 남겨보세요!',
        en: 'Dress up in a lovely hanbok and take unforgettable photos all around Osaek Market!',
        ja: '美しい韓服姿で、オセク市場のあちこちを背景に忘れられない特別な思い出を写真に残しましょう！',
        zh: '穿上精美的韩服，以五色市场各处为背景，用照片留下难忘的特别回忆吧！',
        vi: 'Hãy diện hanbok xinh đẹp và chụp lại những kỷ niệm khó quên ở khắp Chợ Osaek!',
        th: 'สวมฮันบกแสนสวย แล้วถ่ายภาพเก็บความทรงจำสุดพิเศษทั่วตลาดโอแซกกัน!',
        ru: 'Наденьте красивый ханбок и сделайте незабываемые фото на рынке Осаек!',
        id: 'Kenakan hanbok yang indah dan abadikan foto kenangan tak terlupakan di berbagai sudut Pasar Osaek!',
      },
    },
  ],
};
