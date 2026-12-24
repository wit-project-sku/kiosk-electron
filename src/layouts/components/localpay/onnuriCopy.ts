import type { SupportedLanguage } from '@shared/types/kiosk';

export interface OnnuriCopy {
  /** The page tab's label. */
  tab: string;
  title: string;
  introH: string;
  introBody: string;
  paperH: string;
  digitalH: string;
  digitalBefore: string[];
  digitalAfter: string;
  digitalNote: string;
  usageH: string;
  usageBody: string;
  /** Benefit bullets in the light box (Korean only for now). */
  benefits?: string[];
}

/**
 * 온누리상품권 of 지역화폐 on 오색 and 화성: text verbatim from Figma (오산>지역화폐=온누리상품권), and its
 * translations. Each site lays its own sheet's cells over this. `**…**` is bold: see richText.tsx.
 */
export const ONNURI_COPY: Partial<Record<SupportedLanguage, OnnuriCopy>> = {
  ko: {
    tab: '온누리상품권',
    title: '온누리상품권',
    introH: '온누리상품권이란?',
    introBody: '전통시장과 상점가의 활성화를 위해 발행된 전용 상품권으로, 전국의 온누리상품권 가맹점에서 다양한 상품과 서비스를 구매할 때 사용할 수 있습니다. 전통시장과 지역 상점가를 이용하면서 할인 혜택도 받고, 지역 경제 활성화에도 도움을 줄 수 있는 편리한 상품권입니다.',
    paperH: '지류상품권 권종',
    digitalH: '디지털 온누리상품권이란?',
    digitalBefore: [
      '스마트폰을 이용해 더욱 편리하게 사용할 수 있는 디지털 형태의 온누리상품권입니다. 모바일 앱을 통해 상품권을 충전하고, 가맹점에서 QR 또는 카드 결제 방식으로 간편하게 사용할 수 있습니다.',
    ],
    digitalAfter: '상품권 금액의 **10% 할인가**로 충전 가능! **최대 보유한도금액**은 **200만원**입니다.',
    digitalNote: '※ 할인율 및 혜택은 정책 및 판매 상황에 따라 변경될 수 있습니다.',
    usageH: '온누리상품권 사용처',
    usageBody: '**온누리상품권 가맹점 스티커**가 있는 곳에서 사용이 가능합니다.',
    benefits: [
      '· 할인 혜택 : 충전 시 약 10% 할인 적용됨',
      '· 소득공제 혜택 : 전통시장 사용 시 최대 40% 소득공제 가능',
      '· 사용처 확대 : 전통시장, 소상공인 매장뿐 아니라 온라인몰·배달앱까지',
      '· 간편하게 사용 가능 (카드 또는 QR코드 결제)',
    ],
  },
  en: {
    tab: 'Onnuri Voucher',
    title: 'Onnuri Gift Voucher',
    introH: 'What is the Onnuri voucher?',
    introBody: 'An Onnuri voucher made to support traditional markets and shopping streets. It can be used at Onnuri voucher member stores nationwide for a wide range of goods and services. Shopping at traditional markets and local shopping streets earns discounts while supporting the local economy.',
    paperH: 'Paper voucher denominations',
    digitalH: 'What is the digital Onnuri voucher?',
    digitalBefore: [
      'The digital form of the Onnuri voucher, made for more convenient use on your smartphone. Top up through the mobile app and pay at member stores by QR code or card.',
    ],
    digitalAfter: 'Top up at a **10% discount** on the voucher amount! The **maximum balance** is **₩2,000,000**.',
    digitalNote: '※ Discount rates and benefits may change depending on policy and sales conditions.',
    usageH: 'Where to use',
    usageBody: 'Can be used at places displaying the **Onnuri voucher member-store sticker**.',
    benefits: [
      '· Discount: about 10% off when you top up',
      '· Income deduction: up to 40% deduction for use at traditional markets',
      '· Wider use: traditional markets, small-business stores, online malls and delivery apps',
      '· Easy to use (card or QR-code payment)',
    ],
  },
  ja: {
    tab: 'オンヌリ商品券',
    title: 'オンヌリ商品券',
    introH: 'オンヌリ商品券とは？',
    introBody: '伝統市場と商店街の活性化のために発行された専用商品券で、全国のオンヌリ商品券加盟店で多様な商品やサービスを購入するときに使えます。伝統市場や地域の商店街を利用しながら割引特典も受けられ、地域経済の活性化にも役立ちます。',
    paperH: '紙商品券の券種',
    digitalH: 'デジタルオンヌリ商品券とは？',
    digitalBefore: [
      'スマートフォンでより便利に使えるデジタル形式のオンヌリ商品券です。モバイルアプリでチャージし、加盟店でQRコードまたはカードで手軽に支払えます。',
    ],
    digitalAfter: '商品券金額の**10%割引価格**でチャージ可能！**最大保有限度額**は**200万ウォン**です。',
    digitalNote: '※ 割引率および特典は政策や販売状況により変更される場合があります。',
    usageH: 'オンヌリ商品券の使用先',
    usageBody: '**オンヌリ商品券加盟店ステッカー**のある場所で使用できます。',
    benefits: [
      '· 割引特典：チャージ時に約10%割引',
      '· 所得控除特典：伝統市場での利用時、最大40%の所得控除',
      '· 利用先の拡大：伝統市場、小商工人の店舗に加え、オンラインモールや配達アプリまで',
      '· 手軽に利用可能（カードまたはQRコード決済）',
    ],
  },
  zh: {
    tab: '온누리商品券',
    title: 'Onnuri商品券',
    introH: '什么是Onnuri商品券？',
    introBody: '为振兴传统市场和商店街而发行的专用商品券，可在全国Onnuri商品券加盟店购买多样商品和服务时使用。在传统市场和本地商店街消费还能享受优惠，同时有助于地区经济活跃。',
    paperH: '纸质商品券面额',
    digitalH: '什么是数字Onnuri商品券？',
    digitalBefore: [
      '更便捷的数字形式Onnuri商品券，可通过手机应用充值，并在加盟店以二维码或卡片支付。',
    ],
    digitalAfter: '可按商品券金额的**9折**充值！**最高持有额度**为**200万韩元**。',
    digitalNote: '※ 折扣率及优惠内容可能因政策和销售情况而变更。',
    usageH: 'Onnuri商品券使用处',
    usageBody: '可在贴有**Onnuri商品券加盟店贴纸**的地方使用。',
    benefits: [
      '· 优惠：充值时约9折',
      '· 所得扣除：在传统市场使用时最高可享40%所得扣除',
      '· 扩大使用范围：传统市场、小商户店铺，以及网络商城和外卖应用',
      '· 使用便捷（卡片或二维码支付）',
    ],
  },
  vi: {
    tab: 'Phiếu quà tặng Onnuri',
    title: 'Phiếu quà tặng Onnuri',
    introH: 'Phiếu Onnuri là gì?',
    introBody: 'Phiếu quà tặng được phát hành để hỗ trợ chợ truyền thống và các phố buôn bán, có thể dùng tại các cửa hàng liên kết phiếu Onnuri trên toàn quốc để mua nhiều loại hàng hóa và dịch vụ. Mua sắm tại chợ truyền thống và phố buôn bán địa phương vừa được giảm giá vừa góp phần phát triển kinh tế địa phương.',
    paperH: 'Các mệnh giá phiếu giấy',
    digitalH: 'Phiếu Onnuri kỹ thuật số là gì?',
    digitalBefore: [
      'Phiên bản kỹ thuật số của phiếu quà tặng Onnuri, tiện dụng hơn khi dùng trên điện thoại thông minh. Nạp tiền qua ứng dụng di động và thanh toán tại cửa hàng liên kết bằng mã QR hoặc thẻ.',
    ],
    digitalAfter: 'Nạp tiền với giá **giảm 10%** trên mệnh giá phiếu! **Hạn mức số dư tối đa** là **2.000.000 won**.',
    digitalNote: '※ Mức giảm giá và quyền lợi có thể thay đổi tùy theo chính sách và tình hình bán hàng.',
    usageH: 'Nơi sử dụng phiếu Onnuri',
    usageBody: 'Có thể dùng tại những nơi có **nhãn dán cửa hàng liên kết phiếu Onnuri**.',
    benefits: [
      '· Ưu đãi: giảm khoảng 10% khi nạp tiền',
      '· Khấu trừ thu nhập: tối đa 40% khi dùng tại chợ truyền thống',
      '· Mở rộng nơi sử dụng: chợ truyền thống, cửa hàng tiểu thương, mua sắm trực tuyến và ứng dụng giao hàng',
      '· Thanh toán tiện lợi (thẻ hoặc mã QR)',
    ],
  },
  th: {
    tab: 'บัตรกำนัล Onnuri',
    title: 'บัตรกำนัล Onnuri',
    introH: 'บัตรกำนัล Onnuri คืออะไร?',
    introBody: 'บัตรกำนัลที่ออกเพื่อส่งเสริมตลาดดั้งเดิมและถนนการค้า ใช้ซื้อสินค้าและบริการหลากหลายได้ที่ร้านค้าสมาชิกบัตรกำนัล Onnuri ทั่วประเทศ การจับจ่ายในตลาดดั้งเดิมและย่านการค้าท้องถิ่นยังได้รับส่วนลดและช่วยให้เศรษฐกิจท้องถิ่นเติบโต',
    paperH: 'มูลค่าบัตรกำนัลแบบกระดาษ',
    digitalH: 'บัตรกำนัล Onnuri แบบดิจิทัลคืออะไร?',
    digitalBefore: [
      'บัตรกำนัล Onnuri รูปแบบดิจิทัลที่ใช้งานบนสมาร์ทโฟนได้สะดวกยิ่งขึ้น เติมเงินผ่านแอปมือถือ แล้วชำระที่ร้านค้าสมาชิกด้วย QR code หรือบัตร',
    ],
    digitalAfter: 'เติมเงินในราคาลด **10%** จากมูลค่าบัตรกำนัล! **วงเงินถือครองสูงสุด**คือ **2,000,000 วอน**',
    digitalNote: '※ ส่วนลดและสิทธิประโยชน์อาจเปลี่ยนแปลงตามนโยบายและสถานการณ์การขาย',
    usageH: 'สถานที่ใช้บัตรกำนัล Onnuri',
    usageBody: 'สามารถใช้ได้ในสถานที่ที่มี **สติกเกอร์ร้านค้าสมาชิกบัตรกำนัล Onnuri**',
    benefits: [
      '· สิทธิส่วนลด: ลดประมาณ 10% เมื่อเติมเงิน',
      '· สิทธิหักลดหย่อนรายได้: สูงสุด 40% เมื่อใช้ในตลาดดั้งเดิม',
      '· ขยายการใช้งาน: ตลาดดั้งเดิม ร้านผู้ประกอบการรายย่อย ร้านค้าออนไลน์และแอปส่งอาหาร',
      '· ใช้งานง่าย (ชำระด้วยบัตรหรือ QR code)',
    ],
  },
  ru: {
    tab: 'Ваучер Onnuri',
    title: 'Подарочный ваучер Onnuri',
    introH: 'Что такое ваучер Onnuri?',
    introBody: 'Ваучер для поддержки традиционных рынков и торговых улиц, который можно использовать в магазинах-участниках ваучера Onnuri по всей стране для покупки самых разных товаров и услуг. Покупки на традиционных рынках и местных торговых улицах дают скидки и помогают местной экономике.',
    paperH: 'Номиналы бумажных ваучеров',
    digitalH: 'Что такое цифровой ваучер Onnuri?',
    digitalBefore: [
      'Цифровая форма ваучера Onnuri, которой удобнее пользоваться на смартфоне. Пополняйте её через мобильное приложение и расплачивайтесь в магазинах-участниках по QR-коду или картой.',
    ],
    digitalAfter: 'Пополнение со **скидкой 10%** от суммы ваучера! **Максимальный остаток** — **2 000 000 вон**.',
    digitalNote: '※ Размер скидки и условия могут меняться в зависимости от политики и условий продаж.',
    usageH: 'Где использовать ваучер Onnuri',
    usageBody: 'Можно использовать в местах с **наклейкой магазина-участника ваучера Onnuri**.',
    benefits: [
      '· Скидка: около 10% при пополнении',
      '· Налоговый вычет: до 40% при покупках на традиционных рынках',
      '· Больше мест: традиционные рынки, малый бизнес, интернет-магазины и приложения доставки',
      '· Удобная оплата (картой или QR-кодом)',
    ],
  },
  id: {
    tab: 'Voucher Onnuri',
    title: 'Voucher Hadiah Onnuri',
    introH: 'Apa itu voucher Onnuri?',
    introBody: 'Voucher untuk mendukung pasar tradisional dan kawasan pertokoan, yang dapat digunakan di toko mitra voucher Onnuri di seluruh negeri untuk berbagai produk dan layanan. Berbelanja di pasar tradisional dan kawasan pertokoan lokal memberi potongan harga sekaligus membantu ekonomi lokal.',
    paperH: 'Pecahan voucher kertas',
    digitalH: 'Apa itu voucher Onnuri digital?',
    digitalBefore: [
      'Bentuk digital voucher Onnuri yang lebih praktis digunakan di ponsel pintar. Isi saldo melalui aplikasi seluler, lalu bayar di toko mitra dengan kode QR atau kartu.',
    ],
    digitalAfter: 'Isi saldo dengan **diskon 10%** dari nilai voucher! **Batas saldo maksimum** adalah **2.000.000 won**.',
    digitalNote: '※ Besaran diskon dan manfaat dapat berubah sesuai kebijakan dan kondisi penjualan.',
    usageH: 'Tempat penggunaan voucher Onnuri',
    usageBody: 'Dapat digunakan di tempat yang memiliki **stiker toko mitra voucher Onnuri**.',
    benefits: [
      '· Diskon: sekitar 10% saat mengisi saldo',
      '· Pengurangan pajak penghasilan: hingga 40% saat digunakan di pasar tradisional',
      '· Tempat penggunaan diperluas: pasar tradisional, toko usaha kecil, serta mal daring dan aplikasi antar',
      '· Mudah digunakan (pembayaran kartu atau kode QR)',
    ],
  },
};
