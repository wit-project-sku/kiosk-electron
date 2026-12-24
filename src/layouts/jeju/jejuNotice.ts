import { jejuIconUrl } from '@renderer/assets/icons/jeju';
import type { MascotNotice } from '@layouts/components/notice/mascotNotice';

/** 제주's 공지 (공항 · 여객터미널 · 유산본부), on 혜화's layout since 2026-12-23. No longer the month's. */
export const JEJU_NOTICE: MascotNotice = {
  title: {
    ko: '여기는 제주도',
    en: 'This is Jeju Island',
    ja: 'ここは済州島',
    zh: '这里是济州岛',
    vi: 'Đây là đảo Jeju',
    th: 'ที่นี่คือเกาะเชจู',
    ru: 'Это остров Чеджу',
    id: 'Ini Pulau Jeju',
  },
  lines: [
    {
      art: jejuIconUrl('notice-season'),
      text: {
        ko: '제주를 대표하는 신선한 은갈치와 고등어, 상큼한 감귤까지! 입안 가득 퍼지는 제주의 다채로운 맛을 만나보세요!',
        en: 'Fresh silver hairtail, mackerel and tangy tangerines, the pride of Jeju! Enjoy the many flavors of the island!',
        ja: '済州を代表する新鮮なタチウオとサバ、さわやかなみかんまで！口いっぱいに広がる済州の多彩な味を楽しみましょう！',
        zh: '济州代表美味：新鲜的银带鱼、青花鱼，还有清爽的柑橘！尽情品尝济州的丰富滋味吧！',
        vi: 'Cá hố bạc, cá thu tươi ngon và quýt thanh mát, đặc sản của Jeju! Hãy thưởng thức hương vị đa dạng của Jeju!',
        th: 'ปลาดาบเงินและปลาซาบะสดใหม่ พร้อมส้มรสสดชื่น ของขึ้นชื่อแห่งเชจู! มาลิ้มลองรสชาติหลากหลายของเชจูกัน!',
        ru: 'Свежая рыба-сабля, скумбрия и сочные мандарины — гордость Чеджу! Откройте для себя многообразие вкусов острова!',
        id: 'Ikan layur perak dan makarel segar, hingga jeruk yang menyegarkan, kebanggaan Jeju! Nikmati beragam cita rasa Jeju!',
      },
    },
    {
      art: jejuIconUrl('notice-island'),
      text: {
        ko: '푸른 바다와 설렘이 가득한 제주, 여객터미널과 공항에서 여행의 기분 좋은 시작과 마무리를 함께하세요!',
        en: 'Jeju, full of blue sea and excitement: start and end your trip on a happy note at the ferry terminal and airport!',
        ja: '青い海とときめきにあふれる済州。旅客ターミナルと空港で、旅の心地よい始まりと締めくくりをご一緒に！',
        zh: '济州，充满碧海与期待。在客运码头和机场，愉快地开启并结束您的旅程吧！',
        vi: 'Jeju đầy biển xanh và háo hức! Hãy bắt đầu và kết thúc chuyến đi thật vui tại bến phà và sân bay!',
        th: 'เชจู ดินแดนแห่งทะเลสีครามและความตื่นเต้น เริ่มต้นและปิดท้ายทริปอย่างมีความสุขที่ท่าเรือโดยสารและสนามบิน!',
        ru: 'Чеджу — синее море и радость путешествий. Приятно начните и завершите поездку в морском вокзале и аэропорту!',
        id: 'Jeju, penuh laut biru dan semangat! Awali dan akhiri perjalananmu dengan menyenangkan di terminal feri dan bandara!',
      },
    },
    {
      art: jejuIconUrl('notice-ar'),
      text: {
        ko: '거울 앞에 서지 않아도 괜찮아요, AR로 고운 한복과 다양한 의상을 간편하게 입어보세요!',
        en: 'No mirror needed: try on beautiful hanbok and many other outfits with AR in a snap!',
        ja: '鏡の前に立たなくても大丈夫。ARで美しい韓服やさまざまな衣装を手軽に試着してみましょう！',
        zh: '不用站在镜子前，用AR轻松试穿精美的韩服和各式服装吧！',
        vi: 'Không cần đứng trước gương, hãy thử hanbok xinh đẹp và nhiều trang phục khác bằng AR thật dễ dàng!',
        th: 'ไม่ต้องยืนหน้ากระจกก็ได้ ลองสวมฮันบกแสนสวยและชุดหลากหลายแบบง่าย ๆ ด้วย AR!',
        ru: 'Без зеркала: примерьте прекрасный ханбок и другие костюмы с помощью AR!',
        id: 'Tak perlu berdiri di depan cermin, coba hanbok indah dan beragam kostum dengan AR dengan mudah!',
      },
    },
    {
      art: jejuIconUrl('notice-photo'),
      text: {
        ko: '고운 의상을 입고 제주 여행의 특별한 추억을 담아 잊지 못할 인생 사진을 남겨보세요!',
        en: 'Dress up beautifully and capture the special memories of your Jeju trip in the photo of a lifetime!',
        ja: '美しい衣装を着て、済州旅行の特別な思い出を込めた忘れられない一枚を残しましょう！',
        zh: '穿上精美的服装，将济州之旅的特别回忆定格成难忘的人生照片吧！',
        vi: 'Hãy diện trang phục xinh đẹp và lưu giữ kỷ niệm đặc biệt của chuyến đi Jeju trong bức ảnh để đời!',
        th: 'สวมชุดแสนสวย แล้วเก็บความทรงจำสุดพิเศษของทริปเชจูไว้ในภาพถ่ายที่ไม่มีวันลืม!',
        ru: 'Наденьте красивый костюм и сохраните особые воспоминания о поездке на Чеджу на незабываемом фото!',
        id: 'Kenakan kostum yang indah dan abadikan kenangan istimewa perjalanan Jeju dalam foto tak terlupakan!',
      },
    },
  ],
};
