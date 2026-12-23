import { hwaseongIconUrl } from '@renderer/assets/icons/hwaseong';
import type { MascotNotice } from '@layouts/components/notice/mascotNotice';

/** 화성휴게소's 공지, on 혜화's layout since 2026-12-23. */
export const HWASEONG_NOTICE: MascotNotice = {
  title: {
    ko: '여기는 화성휴게소',
    en: 'This is Hwaseong Rest Area',
    ja: 'ここは華城サービスエリア',
    zh: '这里是华城服务区',
    vi: 'Đây là Trạm dừng nghỉ Hwaseong',
    th: 'ที่นี่คือจุดพักรถฮวาซอง',
    ru: 'Это зона отдыха Хвасон',
    id: 'Ini Rest Area Hwaseong',
  },
  lines: [
    {
      art: hwaseongIconUrl('notice-with'),
      text: {
        ko: '‘WITH’ (WIT AI TOURISM Hardware)가 설치 되었습니다. 한복은 물론 다양한 의상을 체험해보세요.',
        en: "“WITH” (WIT AI TOURISM Hardware) is here. Try on hanbok and many other outfits.",
        ja: '「WITH」(WIT AI TOURISM Hardware)が設置されました。韓服はもちろん、さまざまな衣装を体験してみてください。',
        zh: '“WITH”（WIT AI TOURISM Hardware）已安装。除了韩服，还可以体验各式服装。',
        vi: '“WITH” (WIT AI TOURISM Hardware) đã được lắp đặt. Hãy thử hanbok và nhiều trang phục khác.',
        th: "ติดตั้ง 'WITH' (WIT AI TOURISM Hardware) แล้ว ลองสวมฮันบกและชุดหลากหลายได้เลย",
        ru: 'Установлена система «WITH» (WIT AI TOURISM Hardware). Примерьте ханбок и другие костюмы.',
        id: '“WITH” (WIT AI TOURISM Hardware) telah terpasang. Coba hanbok dan beragam kostum lainnya.',
      },
    },
    {
      art: hwaseongIconUrl('notice-rest'),
      text: {
        ko: '여행길에 만나는 특별한 문화와 휴식! 화성휴게소 지점에서 잠시 쉬어가며 다채로운 즐거움을 만나보세요!',
        en: 'Special culture and rest along your journey! Take a break at Hwaseong Rest Area and enjoy all kinds of fun!',
        ja: '旅の途中で出会う特別な文化とくつろぎ！華城サービスエリアでひと休みしながら、多彩な楽しみを見つけましょう！',
        zh: '旅途中邂逅特别的文化与休憩！在华城服务区稍作停留，感受丰富多彩的乐趣吧！',
        vi: 'Văn hóa đặc sắc và phút nghỉ ngơi trên đường đi! Hãy dừng chân tại Trạm dừng nghỉ Hwaseong và tận hưởng nhiều niềm vui!',
        th: 'วัฒนธรรมสุดพิเศษและการพักผ่อนระหว่างทาง! แวะพักที่จุดพักรถฮวาซองแล้วสนุกกับความเพลิดเพลินหลากหลาย!',
        ru: 'Особая культура и отдых в пути! Сделайте паузу в зоне отдыха Хвасон и найдите развлечения на любой вкус!',
        id: 'Budaya istimewa dan istirahat di tengah perjalanan! Singgahlah di Rest Area Hwaseong dan nikmati beragam keseruan!',
      },
    },
    {
      art: hwaseongIconUrl('notice-ar'),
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
      art: hwaseongIconUrl('notice-photo'),
      text: {
        ko: '특별한 의상을 입고 여행의 설렘을 담아 화성휴게소에서 잊지 못할 추억 사진을 남겨보세요!',
        en: 'Put on a special outfit and capture the excitement of your trip in an unforgettable photo at Hwaseong Rest Area!',
        ja: '特別な衣装を着て、旅のときめきを込めた忘れられない思い出の写真を華城サービスエリアで残しましょう！',
        zh: '穿上特别的服装，带着旅行的期待，在华城服务区留下难忘的纪念照吧！',
        vi: 'Hãy mặc trang phục đặc biệt và lưu lại niềm háo hức của chuyến đi trong bức ảnh khó quên tại Trạm dừng nghỉ Hwaseong!',
        th: 'สวมชุดสุดพิเศษ แล้วเก็บความตื่นเต้นของการเดินทางไว้ในภาพถ่ายที่ไม่มีวันลืมที่จุดพักรถฮวาซอง!',
        ru: 'Наденьте особый костюм и сохраните радость путешествия на незабываемом фото в зоне отдыха Хвасон!',
        id: 'Kenakan kostum istimewa dan abadikan serunya perjalanan dalam foto tak terlupakan di Rest Area Hwaseong!',
      },
    },
  ],
};
