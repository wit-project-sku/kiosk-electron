import { hyehwaIconUrl } from '@renderer/assets/icons/hyehwa';
import type { MascotNotice } from '@layouts/components/notice/mascotNotice';

/** 혜화's 공지 (2026-12-21): the mascot, a title and lines that roll to the next every minute. */
export const HYEHWA_NOTICE: MascotNotice = {
  title: {
    ko: '여기는 혜화',
    en: 'This is Hyehwa',
    ja: 'ここは恵化',
    zh: '这里是惠化',
    vi: 'Đây là Hyehwa',
    th: 'ที่นี่คือฮเยฮวา',
    ru: 'Это Хехва',
    id: 'Ini Hyehwa',
  },
  lines: [
    {
      art: hyehwaIconUrl('notice-mascot'),
      text: {
        ko: '혜화의 마스코트 ‘HYEHWA’와 함께 연극 무대 의상을 입고 주인공이 되어보세요!',
        en: "Put on a stage costume with Hyehwa's mascot 'HYEHWA' and be the star!",
        ja: '恵化のマスコット「HYEHWA」と一緒に、舞台衣装を着て主人公になってみましょう！',
        zh: '和惠化的吉祥物“HYEHWA”一起，穿上舞台服装，成为主角吧！',
        vi: "Cùng linh vật 'HYEHWA' của Hyehwa, khoác trang phục sân khấu và trở thành nhân vật chính!",
        th: "สวมชุดละครเวทีกับมาสคอต 'HYEHWA' ของฮเยฮวา แล้วมาเป็นตัวเอกกัน!",
        ru: 'Наденьте театральный костюм вместе с талисманом «HYEHWA» и станьте главным героем!',
        id: "Kenakan kostum panggung bersama maskot Hyehwa 'HYEHWA' dan jadilah bintangnya!",
      },
    },
    {
      art: hyehwaIconUrl('notice-stories'),
      text: {
        ko: '오늘의 따뜻한 사연을 확인하고, 여러분만의 특별한 이야기도 함께 나눠보세요!',
        en: "Read today's heartwarming stories, and share a special story of your own!",
        ja: '今日のあたたかいエピソードを読んで、あなただけの特別なお話もシェアしてみましょう！',
        zh: '看看今天温暖的故事，也来分享属于你的特别故事吧！',
        vi: 'Đọc những câu chuyện ấm áp hôm nay và chia sẻ câu chuyện đặc biệt của riêng bạn!',
        th: 'อ่านเรื่องราวอบอุ่นของวันนี้ แล้วมาแบ่งปันเรื่องราวพิเศษของคุณด้วยกัน!',
        ru: 'Прочитайте тёплые истории дня и поделитесь своей особенной историей!',
        id: 'Baca kisah hangat hari ini, dan bagikan juga kisah istimewamu!',
      },
    },
    {
      art: hyehwaIconUrl('notice-stage'),
      text: {
        ko: '연극과 낭만이 가득한 이곳, 혜화 지점에서 다채로운 문화와 휴식을 만나보세요!',
        en: 'Here in Hyehwa, full of theatre and romance, enjoy rich culture and a moment of rest!',
        ja: '演劇とロマンにあふれる恵化で、多彩な文化とくつろぎのひとときを楽しみましょう！',
        zh: '在充满戏剧与浪漫的惠化，感受丰富多彩的文化与休闲吧！',
        vi: 'Tại Hyehwa, nơi đầy kịch nghệ và lãng mạn, hãy tận hưởng văn hóa đa sắc và phút nghỉ ngơi!',
        th: 'ที่ฮเยฮวา ย่านแห่งละครเวทีและความโรแมนติก มาสัมผัสวัฒนธรรมหลากหลายและการพักผ่อนกัน!',
        ru: 'В Хехва, полном театра и романтики, откройте для себя яркую культуру и отдых!',
        id: 'Di Hyehwa yang penuh teater dan romansa, nikmati beragam budaya dan waktu santai!',
      },
    },
    {
      art: hyehwaIconUrl('notice-ar'),
      text: {
        ko: '거울 앞에 서지 않아도 괜찮아요, AR로 다양한 한복과 무대 의상을 간편하게 입어보세요!',
        en: 'No mirror needed: try on hanbok and stage costumes with AR in a snap!',
        ja: '鏡の前に立たなくても大丈夫。ARでさまざまな韓服や舞台衣装を手軽に試着してみましょう！',
        zh: '不用站在镜子前，用AR轻松试穿各式韩服和舞台服装吧！',
        vi: 'Không cần đứng trước gương, hãy thử hanbok và trang phục sân khấu bằng AR thật dễ dàng!',
        th: 'ไม่ต้องยืนหน้ากระจกก็ได้ ลองสวมฮันบกและชุดละครเวทีหลากหลายแบบง่าย ๆ ด้วย AR!',
        ru: 'Без зеркала: примерьте ханбок и театральные костюмы с помощью AR!',
        id: 'Tak perlu berdiri di depan cermin, coba hanbok dan kostum panggung dengan AR dengan mudah!',
      },
    },
  ],
};
