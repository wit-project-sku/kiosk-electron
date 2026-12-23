import type { Lang } from '@renderer/lib/i18n';
import { toLocalizedLang, type LocalizedLang } from '@shared/config/languages';

/**
 * Every user-visible string the app owns in CODE, in all eight kiosk languages.
 *
 * Copy that exists in a Localization sheet row belongs in the sheet — call
 * `t()`/`tPlain()` for those, so an operator can edit it without a release. This
 * file is only for strings with NO sheet row: error and empty states, loading
 * text, the MBTI panel, and a handful of labels the sheets never carried.
 *
 * WHY A SEPARATE FILE, AND WHY THIS TYPE: the same bug kept recurring — a screen
 * would declare `{ ko, en, ja, zh }` inline and every one of vi/th/ru/id would
 * silently fall back to Korean. `Record<LocalizedLang, string>` is NOT Partial,
 * so omitting a language is a COMPILE ERROR. Adding a ninth language to
 * `LANGUAGES` breaks this file until every entry is translated, which is the
 * point: the gap becomes loud instead of shipping as Korean.
 *
 * `{region}` in a value is substituted by the caller (see `uiParts`).
 */
const UI_TEXT = {
  // ── generic states ────────────────────────────────────────────────────
  comingSoon: {
    ko: '준비 중입니다',
    en: 'Coming soon',
    ja: '準備中です',
    zh: '敬请期待',
    vi: 'Sắp ra mắt',
    th: 'กำลังเตรียมการ',
    ru: 'Скоро открытие',
    id: 'Segera hadir',
  },
  // ── 고궁안내 detail labels ─────────────────────────────────────────────
  // Palace_History / _Attraction / _OpeningTime / _Fee were Localization_Insa rows
  // until the sheet was restructured (2026-09-30) and were dropped without a
  // replacement. PalaceDetailCard still asks the sheet first, so an operator who
  // restores the rows wins; these stop t() printing the bare key in the meantime.
  palaceHistory: {
    ko: '역사', en: 'History', ja: '歴史', zh: '历史',
    vi: 'Lịch sử', th: 'ประวัติ', ru: 'История', id: 'Sejarah',
  },
  palaceAttractions: {
    ko: '볼거리', en: 'Attractions', ja: '見どころ', zh: '看点',
    vi: 'Điểm tham quan', th: 'สิ่งที่น่าสนใจ', ru: 'Что посмотреть', id: 'Tempat Menarik',
  },
  palaceHours: {
    ko: '영업시간', en: 'Business Hours', ja: '営業時間', zh: '营业时间',
    vi: 'Giờ mở cửa', th: 'เวลาทำการ', ru: 'Часы работы', id: 'Jam Operasional',
  },
  palaceFee: {
    ko: '입장료', en: 'Admission Fee', ja: '入場料', zh: '门票',
    vi: 'Phí vào cửa', th: 'ค่าเข้าชม', ru: 'Входная плата', id: 'Biaya Masuk',
  },
  backHome: {
    ko: '← 홈으로',
    en: '← Home',
    ja: '← ホームへ',
    zh: '← 返回主页',
    vi: '← Trang chủ',
    th: '← หน้าแรก',
    ru: '← На главную',
    id: '← Beranda',
  },
  // Accessible name for a bare camera button — used where the design draws a
  // glyph with no visible label (KADA's 한복 설명 capture button).
  takePhoto: {
    ko: '사진 촬영',
    en: 'Take photo',
    ja: '写真撮影',
    zh: '拍照',
    vi: 'Chụp ảnh',
    th: 'ถ่ายภาพ',
    ru: 'Сделать фото',
    id: 'Ambil foto',
  },
  loading: {
    ko: '불러오는 중..',
    en: 'Loading..',
    ja: '読み込み中..',
    zh: '加载中..',
    vi: 'Đang tải..',
    th: 'กำลังโหลด..',
    ru: 'Загрузка..',
    id: 'Memuat..',
  },
  noWebsite: {
    ko: '웹사이트 주소가 설정되지 않았습니다',
    en: 'No website address is configured',
    ja: 'ウェブサイトのアドレスが設定されていません',
    zh: '未设置网站地址',
    vi: 'Chưa thiết lập địa chỉ trang web',
    th: 'ยังไม่ได้ตั้งค่าที่อยู่เว็บไซต์',
    ru: 'Адрес сайта не настроен',
    id: 'Alamat situs web belum diatur',
  },

  // ── 이벤트 (events list + detail) ──────────────────────────────────────
  eventsLoadFailed: {
    ko: '이벤트를 불러오지 못했습니다.',
    en: 'Could not load events.',
    ja: 'イベントを読み込めませんでした。',
    zh: '无法加载活动。',
    vi: 'Không thể tải sự kiện.',
    th: 'ไม่สามารถโหลดกิจกรรมได้',
    ru: 'Не удалось загрузить события.',
    id: 'Tidak dapat memuat acara.',
  },
  eventsEmpty: {
    ko: '등록된 이벤트가 없습니다.',
    en: 'No events registered.',
    ja: '登録されたイベントがありません。',
    zh: '暂无已登记的活动。',
    vi: 'Chưa có sự kiện nào.',
    th: 'ยังไม่มีกิจกรรมที่ลงทะเบียน',
    ru: 'Событий не найдено.',
    id: 'Belum ada acara terdaftar.',
  },
  eventDetailFailed: {
    ko: '이벤트 정보를 불러오지 못했습니다.',
    en: 'Could not load event details.',
    ja: 'イベント情報を読み込めませんでした。',
    zh: '无法加载活动信息。',
    vi: 'Không thể tải thông tin sự kiện.',
    th: 'ไม่สามารถโหลดข้อมูลกิจกรรมได้',
    ru: 'Не удалось загрузить информацию о событии.',
    id: 'Tidak dapat memuat informasi acara.',
  },
  directions: {
    ko: '오시는 길 안내',
    en: 'Directions',
    ja: 'アクセス案内',
    zh: '交通指引',
    vi: 'Chỉ đường',
    th: 'การเดินทาง',
    ru: 'Как добраться',
    id: 'Petunjuk arah',
  },
  // The six fixed info rows of the event-detail card (Figma spec).
  eventPlace: { ko: '장소', en: 'Venue', ja: '場所', zh: '地点', vi: 'Địa điểm', th: 'สถานที่', ru: 'Место', id: 'Lokasi' },
  eventPeriod: { ko: '기간', en: 'Period', ja: '期間', zh: '期间', vi: 'Thời gian', th: 'ระยะเวลา', ru: 'Период', id: 'Periode' },
  eventTarget: { ko: '모집대상', en: 'Who can join', ja: '募集対象', zh: '招募对象', vi: 'Đối tượng', th: 'กลุ่มเป้าหมาย', ru: 'Для кого', id: 'Peserta' },
  eventPrice: { ko: '기본가', en: 'Price', ja: '基本料金', zh: '基本价格', vi: 'Giá cơ bản', th: 'ราคาเริ่มต้น', ru: 'Цена', id: 'Harga dasar' },
  eventInquiry: { ko: '문의', en: 'Contact', ja: 'お問い合わせ', zh: '咨询', vi: 'Liên hệ', th: 'ติดต่อสอบถาม', ru: 'Контакты', id: 'Kontak' },
  eventNotes: { ko: '비고', en: 'Notes', ja: '備考', zh: '备注', vi: 'Ghi chú', th: 'หมายเหตุ', ru: 'Примечание', id: 'Catatan' },
  noMapInfo: {
    ko: '지도 정보가 없습니다.',
    en: 'No map information.',
    ja: '地図情報がありません。',
    zh: '暂无地图信息。',
    vi: 'Không có thông tin bản đồ.',
    th: 'ไม่มีข้อมูลแผนที่',
    ru: 'Нет данных карты.',
    id: 'Tidak ada informasi peta.',
  },
  /** Attribution under the event grid (Figma 7525:77550). */
  eventSource: {
    ko: '※ 출처: 한국문화정보원',
    en: '※ Source: Korea Culture Information Service',
    ja: '※ 出典: 韓国文化情報院',
    zh: '※ 来源：韩国文化信息服务局',
    vi: '※ Nguồn: Viện Thông tin Văn hóa Hàn Quốc',
    th: '※ ที่มา: สำนักงานข้อมูลวัฒนธรรมเกาหลี',
    ru: '※ Источник: Корейская служба культурной информации',
    id: '※ Sumber: Pusat Informasi Budaya Korea',
  },
  /** The MBTI results footer's first line, pointing at the QR beside it. */
  qrTap: {
    ko: 'QR 클릭! ←',
    en: 'Tap the QR! ←',
    ja: 'QRをタップ！←',
    zh: '点击二维码！←',
    vi: 'Chạm vào QR! ←',
    th: 'แตะ QR! ←',
    ru: 'Нажмите на QR! ←',
    id: 'Ketuk QR! ←',
  },
  /** Names the 상점 검색 promo banner (it is only artwork). */
  searchShops: {
    ko: '상점 검색',
    en: 'Search shops',
    ja: '店舗検索',
    zh: '搜索店铺',
    vi: 'Tìm cửa hàng',
    th: 'ค้นหาร้านค้า',
    ru: 'Поиск магазинов',
    id: 'Cari toko',
  },
  /** The 정이 뭐먹지/뭐사지 list when the ㄱ–ㅎ filter leaves no shop. */
  noShopsForInitial: {
    ko: '해당하는 상점이 없습니다',
    en: 'No shops start with this letter',
    ja: '該当する店舗がありません',
    zh: '没有符合的店铺',
    vi: 'Không có cửa hàng phù hợp',
    th: 'ไม่มีร้านค้าที่ตรงกัน',
    ru: 'Нет подходящих магазинов',
    id: 'Tidak ada toko yang sesuai',
  },
  close: {
    ko: '닫기',
    en: 'Close',
    ja: '閉じる',
    zh: '关闭',
    vi: 'Đóng',
    th: 'ปิด',
    ru: 'Закрыть',
    id: 'Tutup',
  },

  // ── MBTI 추천 패널 (이벤트 화면) ───────────────────────────────────────
  mbtiSubmit: {
    ko: '추천 결과 보기',
    en: 'See recommendations',
    ja: 'おすすめを見る',
    zh: '查看推荐结果',
    vi: 'Xem gợi ý',
    th: 'ดูผลลัพธ์แนะนำ',
    ru: 'Показать рекомендации',
    id: 'Lihat rekomendasi',
  },
  mbtiLoading: {
    ko: '결과 로딩중..',
    en: 'Loading results..',
    ja: '結果を読み込み中..',
    zh: '结果加载中..',
    vi: 'Đang tải kết quả..',
    th: 'กำลังโหลดผลลัพธ์..',
    ru: 'Загрузка результатов..',
    id: 'Memuat hasil..',
  },
  /** `{region}` = the localized "<region> 이벤트" phrase, rendered accented. */
  mbtiIntro: {
    ko: 'MBTI 성향과 취향을 반영해 {region}를 맞춤 추천해드립니다!',
    en: 'We recommend {region} tailored to your MBTI type and tastes!',
    ja: 'MBTIの傾向と好みに合わせて{region}をおすすめします！',
    zh: '根据您的MBTI性格和喜好，为您推荐{region}！',
    vi: 'Chúng tôi gợi ý {region} phù hợp với MBTI và sở thích của bạn!',
    th: 'เราแนะนำ{region}ให้เหมาะกับบุคลิก MBTI และความชอบของคุณ!',
    ru: 'Мы подберём {region} по вашему типу MBTI и предпочтениям!',
    id: 'Kami merekomendasikan {region} sesuai tipe MBTI dan selera Anda!',
  },
  mbtiHint: {
    ko: 'MBTI 4가지 유형을 전부 선택하지 않아도\n나만의 추천 결과를 받아볼 수 있어요!',
    en: 'You can still get your own recommendations\nwithout picking all four MBTI axes!',
    ja: 'MBTIの4つのタイプをすべて選ばなくても\nあなただけのおすすめを受け取れます！',
    zh: '即使不选择全部四个MBTI维度，\n也能获得专属推荐！',
    vi: 'Bạn vẫn nhận được gợi ý riêng\ndù không chọn đủ cả 4 nhóm MBTI!',
    th: 'แม้ไม่เลือกครบทั้ง 4 ด้านของ MBTI\nคุณก็ยังรับผลแนะนำเฉพาะคุณได้!',
    ru: 'Вы получите свои рекомендации,\nдаже если выберете не все четыре шкалы MBTI!',
    id: 'Anda tetap bisa mendapat rekomendasi\nmeski tidak memilih keempat sumbu MBTI!',
  },
  mbtiE: { ko: '외향적', en: 'Extroverted', ja: '外向的', zh: '外向', vi: 'Hướng ngoại', th: 'เปิดเผย', ru: 'Экстраверт', id: 'Ekstrovert' },
  mbtiI: { ko: '내향적', en: 'Introverted', ja: '内向的', zh: '内向', vi: 'Hướng nội', th: 'เก็บตัว', ru: 'Интроверт', id: 'Introvert' },
  mbtiS: { ko: '경험적', en: 'Sensing', ja: '現実的', zh: '现实', vi: 'Thực tế', th: 'อิงประสบการณ์', ru: 'Сенсорик', id: 'Penginderaan' },
  mbtiN: { ko: '상상적', en: 'Intuitive', ja: '直感的', zh: '直觉', vi: 'Trực giác', th: 'ใช้สัญชาตญาณ', ru: 'Интуит', id: 'Intuitif' },
  mbtiT: { ko: '이성적', en: 'Thinking', ja: '論理的', zh: '理性', vi: 'Lý trí', th: 'ใช้เหตุผล', ru: 'Логик', id: 'Berpikir' },
  mbtiF: { ko: '감성적', en: 'Feeling', ja: '感情的', zh: '感性', vi: 'Cảm xúc', th: 'ใช้ความรู้สึก', ru: 'Этик', id: 'Perasa' },
  mbtiJ: { ko: '계획적', en: 'Judging', ja: '計画的', zh: '计划', vi: 'Có kế hoạch', th: 'วางแผน', ru: 'Планирующий', id: 'Terencana' },
  mbtiP: { ko: '즉흥적', en: 'Perceiving', ja: '柔軟型', zh: '随性', vi: 'Linh hoạt', th: 'ยืดหยุ่น', ru: 'Спонтанный', id: 'Spontan' },
  viewOnMobile: {
    ko: '모바일에서 확인하기',
    en: 'View on mobile',
    ja: 'スマホで見る',
    zh: '在手机上查看',
    vi: 'Xem trên điện thoại',
    th: 'ดูบนมือถือ',
    ru: 'Открыть на телефоне',
    id: 'Lihat di ponsel',
  },
  noRecommendations: {
    ko: '추천 결과가 없습니다.',
    en: 'No recommendations found.',
    ja: 'おすすめ結果がありません。',
    zh: '没有推荐结果。',
    vi: 'Không có kết quả gợi ý.',
    th: 'ไม่พบผลลัพธ์แนะนำ',
    ru: 'Рекомендаций не найдено.',
    id: 'Tidak ada rekomendasi.',
  },
  qrAlign: {
    ko: 'QR코드를 화면에 맞춰주세요.',
    en: 'Align the QR code with the screen.',
    ja: 'QRコードを画面に合わせてください。',
    zh: '请将二维码对准屏幕。',
    vi: 'Hãy căn mã QR vào màn hình.',
    th: 'กรุณาจัดคิวอาร์โค้ดให้ตรงกับหน้าจอ',
    ru: 'Наведите QR-код на экран.',
    id: 'Sejajarkan kode QR dengan layar.',
  },

  // ── 화성휴게소 ────────────────────────────────────────────────────────
  hwaseongFloorPlan: {
    ko: '화성휴게소 배치도',
    en: 'Hwaseong SA floor plan',
    ja: '華城SA配置図',
    zh: '华城休息站平面图',
    vi: 'Sơ đồ trạm dừng Hwaseong',
    th: 'ผังจุดพักรถฮวาซอง',
    ru: 'План зоны отдыха Хвасон',
    id: 'Denah rest area Hwaseong',
  },
  hwaseongMapSubtitle: {
    ko: '화성휴게소: 먹거리랑 지역 특색 체험까지 가능한 작은 복합공간',
    en: 'Hwaseong SA: a compact complex for food and local specialties',
    ja: '華城SA：グルメから地域の特色体験まで楽しめる小さな複合空間',
    zh: '华城休息站：可以体验美食和地方特色的小型综合空间',
    vi: 'Trạm dừng Hwaseong: không gian phức hợp nhỏ với ẩm thực và đặc sản địa phương',
    th: 'จุดพักรถฮวาซอง: พื้นที่รวมขนาดเล็กที่มีทั้งของกินและของขึ้นชื่อประจำถิ่น',
    ru: 'Зона отдыха Хвасон: компактное пространство с едой и местными деликатесами',
    id: 'Rest area Hwaseong: ruang komplek kecil dengan kuliner dan produk khas daerah',
  },
  /** Appended after a number, hence the leading space on the Latin forms. */
  won: {
    ko: '원',
    en: ' KRW',
    ja: 'ウォン',
    zh: '韩元',
    vi: ' KRW',
    th: ' วอน',
    ru: ' вон',
    id: ' KRW',
  },
  /** 환율 page copy for 오산 / 화성, whose sheets carry no 환율 rows — the same
   *  words 인사동's 환율 page uses. */
  exchangeTabLive: {
    ko: '실시간 환율', en: 'Live Rates', ja: 'リアルタイム為替', zh: '实时汇率',
    vi: 'Tỷ giá trực tiếp', th: 'อัตราเรียลไทม์', ru: 'Курсы валют', id: 'Kurs Terkini',
  },
  exchangeTabCalc: {
    ko: '환율계산기', en: 'Converter', ja: '為替計算機', zh: '汇率计算器',
    vi: 'Máy tính tỷ giá', th: 'เครื่องคำนวณ', ru: 'Калькулятор', id: 'Kalkulator',
  },
  exchangeBaseRate: {
    ko: '기준 환율', en: 'Base rate', ja: '基準為替レート', zh: '基准汇率',
    vi: 'Tỷ giá cơ sở', th: 'อัตราอ้างอิง', ru: 'Базовый курс', id: 'Kurs dasar',
  },
  exchangeAmountLabel: {
    ko: '금액:', en: 'Amount:', ja: '金額:', zh: '金额:',
    vi: 'Số tiền:', th: 'จำนวนเงิน:', ru: 'Сумма:', id: 'Jumlah:',
  },
  exchangeResultLabel: {
    ko: '환전:', en: 'Converted:', ja: '換算:', zh: '兑换:',
    vi: 'Quy đổi:', th: 'แลกเปลี่ยน:', ru: 'Обмен:', id: 'Konversi:',
  },
  /** Rate update stamp — `{t}` is `26.08.30. 19:30`. */
  exchangeAsOf: {
    ko: '{t} 기준', en: 'As of {t}', ja: '{t} 時点', zh: '{t} 基准',
    vi: 'Cập nhật {t}', th: 'ณ {t}', ru: 'На {t}', id: 'Per {t}',
  },
  /** 환율계산기 empty-field hints (오산 / 화성) — the same copy 인사동 and 제주
   *  draw in their calculators. */
  exchangeAmountPlaceholder: {
    ko: '금액을 입력하세요',
    en: 'Enter amount',
    ja: '金額を入力してください',
    zh: '请输入金额',
    vi: 'Nhập số tiền',
    th: 'กรอกจำนวนเงิน',
    ru: 'Введите сумму',
    id: 'Masukkan jumlah',
  },
  exchangeResultPlaceholder: {
    ko: '자동으로 계산됩니다',
    en: 'Calculated automatically',
    ja: '自動で計算されます',
    zh: '自动计算',
    vi: 'Tự động tính',
    th: 'คำนวณอัตโนมัติ',
    ru: 'Рассчитается автоматически',
    id: 'Dihitung otomatis',
  },
  /** Generic fallbacks for the AR-한복 nav buttons. Insadong/오색시장 have
   *  location-specific sheet rows (MainButton_Map / MainButton_WC); 화성휴게소
   *  has neither, and this screen is shared, so `t()` alone would print the raw
   *  key there. Callers read the sheet first and fall back to these. */
  navMap: { ko: '지도', en: 'Map', ja: '地図', zh: '地图', vi: 'Bản đồ', th: 'แผนที่', ru: 'Карта', id: 'Peta' },
  navRestroom: { ko: '화장실', en: 'Restroom', ja: 'トイレ', zh: '洗手间', vi: 'Nhà vệ sinh', th: 'ห้องน้ำ', ru: 'Туалет', id: 'Toilet' },
  blogReviews: {
    ko: '블로그 리뷰',
    en: 'Blog Reviews',
    ja: 'ブログレビュー',
    zh: '博客评价',
    vi: 'Đánh giá blog',
    th: 'รีวิวบล็อก',
    ru: 'Отзывы в блогах',
    id: 'Ulasan blog',
  },

  // ── 위드마켓 ──────────────────────────────────────────────────────────
  marketComingSoon: {
    ko: '위드마켓 준비 중',
    en: 'With Market coming soon',
    ja: 'ウィズマーケット準備中',
    zh: 'With市场敬请期待',
    vi: 'With Market sắp ra mắt',
    th: 'วิธมาร์เก็ตกำลังเตรียมการ',
    ru: 'With Market скоро',
    id: 'With Market segera hadir',
  },
  withMarketSubtitle: {
    ko: '오직 현장에서만 할인받을 수 있는 상품들을 확인해보세요!',
    en: 'Check out the products available at a discount only here, on-site!',
    ja: '現場でしか割引を受けられない商品をぜひチェックしてください！',
    zh: '快来看看只有在现场才能享受折扣的商品吧！',
    vi: 'Khám phá những sản phẩm chỉ được giảm giá tại chỗ!',
    th: 'มาดูสินค้าที่ลดราคาเฉพาะที่หน้างานเท่านั้น!',
    ru: 'Посмотрите товары со скидкой, доступной только здесь!',
    id: 'Lihat produk yang diskonnya hanya tersedia di lokasi!',
  },
  /* 제주큐랑's own page (W008 split it off 탐나오). No sheet row for this line —
     the site's own tagline: "QR 찍고, 내 주변 여행정보 한 눈에". */
  jejuQurangSubtitle: {
    ko: 'QR 찍고, 내 주변 여행정보를 한눈에 확인하세요.',
    en: 'Scan a QR code and see travel info around you at a glance.',
    ja: 'QRを読み取って、周辺の旅行情報をひと目で確認しましょう。',
    zh: '扫一扫二维码，周边旅游信息一目了然。',
    vi: 'Quét mã QR để xem ngay thông tin du lịch quanh bạn.',
    th: 'สแกน QR แล้วดูข้อมูลท่องเที่ยวรอบตัวคุณได้ในพริบตา',
    ru: 'Отсканируйте QR-код — и вся информация о поездке рядом с вами перед глазами.',
    id: 'Pindai QR dan lihat info wisata di sekitar Anda sekaligus.',
  },

  // ── 제주 page-header descriptions ──────────────────────────────────────
  // The row under a 제주 header title. Sheet copy wins wherever a page HAS a
  // SubHeader_ or _Subtitle row (see i18n's TITLE_KEYS); these are the two cases
  // the sheet does not cover, plus the last-resort line that replaced the Figma
  // placeholder 페이지 설명문.

  /**
   * 제주 검색 — passed by JejuSearch as a `subtitle` prop rather than mapped in
   * i18n, because 검색 is also Insadong's, 오산's and 화성's header id and those
   * pages draw no description row (see EXTRA_SUBTITLE_KEYS).
   *
   * No sheet row to use: Localization_Jeju's only search key is `Main_Search`,
   * the home search-bar PLACEHOLDER, and mapping that would print "제주도에 대해
   * 검색해보세요!" as this page's description. Worded off the sheet's own
   * 뭐먹지/뭐사지/숙박 rows, which say the same thing about their result lists,
   * minus the (길찾기) that belongs to those pages.
   */
  searchSubtitle: {
    ko: '검색결과를 클릭하시면 상세정보를 보실 수 있어요.',
    en: 'Tap a search result to see its details.',
    ja: '検索結果をタップすると詳細をご覧いただけます。',
    zh: '点击搜索结果即可查看详细信息。',
    vi: 'Chạm vào kết quả tìm kiếm để xem thông tin chi tiết.',
    th: 'แตะผลการค้นหาเพื่อดูรายละเอียด',
    ru: 'Нажмите на результат поиска, чтобы увидеть подробности.',
    id: 'Ketuk hasil pencarian untuk melihat detailnya.',
  },

  /**
   * Last resort for a 제주 page with no description from any source — what the
   * header used to print the Figma's literal 페이지 설명문 for. Written to be
   * true of EVERY page under this header, since that is the only thing an
   * unmapped id can be assumed to be.
   */
  pageSubtitleFallback: {
    ko: '제주 여행에 필요한 정보를 확인해 보세요.',
    en: 'Find the information you need for your trip to Jeju.',
    ja: '済州旅行に必要な情報をご確認ください。',
    zh: '查看济州旅行所需的各类信息。',
    vi: 'Xem những thông tin bạn cần cho chuyến đi Jeju.',
    th: 'ดูข้อมูลที่คุณต้องการสำหรับการเดินทางในเชจู',
    ru: 'Здесь вы найдёте информацию, нужную для поездки по Чеджу.',
    id: 'Temukan informasi yang Anda perlukan untuk perjalanan ke Jeju.',
  },
  // ── 인사동 상세 card: distance from this kiosk + the 도보 pill ──────────────
  /** `{place}` = this kiosk (kioskPlaceName), `{km}` = "1.6". */
  distanceFrom: {
    ko: '{place}에서 {km} km', en: '{km} km from {place}', ja: '{place}から {km} km', zh: '距{place} {km} km',
    vi: 'Cách {place} {km} km', th: 'ห่างจาก {place} {km} กม.', ru: '{km} км от точки «{place}»', id: '{km} km dari {place}',
  },
  walkMode: {
    ko: '도보', en: 'Walk', ja: '徒歩', zh: '步行', vi: 'Đi bộ', th: 'เดิน', ru: 'Пешком', id: 'Jalan kaki',
  },
  /** `{n}` = minutes. */
  walkAbout: {
    ko: '약 {n}분', en: 'about {n} min', ja: '約{n}分', zh: '约{n}分钟',
    vi: 'khoảng {n} phút', th: 'ประมาณ {n} นาที', ru: 'около {n} мин', id: 'sekitar {n} menit',
  },
  // ── Monitor 2 camera guide (인사동 / 오산 / 화성, CustomerDisplay) ────────
  /** The title is split around the '10' countdown, which is drawn in its own
   *  colour: `camTitleBefore` + '10' + `camTitleAfter`. */
  camTitleBefore: {
    ko: '', en: 'Photo in ', ja: '', zh: '', vi: 'Chụp ảnh sau ', th: 'ถ่ายภาพใน ', ru: 'Снимок через ', id: 'Foto dalam ',
  },
  camTitleAfter: {
    ko: ' 초후에 촬영이 됩니다.', en: ' seconds', ja: ' 秒後に撮影します', zh: ' 秒后拍照', vi: ' giây', th: ' วินาที', ru: ' секунд', id: ' detik',
  },
  camTipGlasses: {
    ko: '안경은 벗고 찍어주세요.',
    en: 'Please take off your glasses.',
    ja: 'メガネを外して撮影してください。',
    zh: '请摘下眼镜后拍摄。',
    vi: 'Vui lòng tháo kính khi chụp.',
    th: 'กรุณาถอดแว่นตาก่อนถ่ายภาพ',
    ru: 'Пожалуйста, снимите очки.',
    id: 'Mohon lepas kacamata saat berfoto.',
  },
  camTipCircle: {
    ko: '원안에 ‘얼굴’과 ‘손’을 넣어주세요.',
    en: 'Keep your ‘face’ and ‘hands’ inside the circles.',
    ja: '円の中に「顔」と「手」を入れてください。',
    zh: '请将“脸”和“手”放进圆圈内。',
    vi: 'Đặt ‘khuôn mặt’ và ‘bàn tay’ vào trong vòng tròn.',
    th: 'วาง ‘ใบหน้า’ และ ‘มือ’ ไว้ในวงกลม',
    ru: 'Держите «лицо» и «руки» внутри кругов.',
    id: 'Letakkan ‘wajah’ dan ‘tangan’ di dalam lingkaran.',
  },
  camTipOutside: {
    ko: '원 밖으로 나가면 이상하게 합성될 수 있어요.',
    en: 'Stepping outside the circles can distort the photo.',
    ja: '円の外に出ると、不自然に合成されることがあります。',
    zh: '离开圆圈可能导致合成效果不自然。',
    vi: 'Ra ngoài vòng tròn, ảnh ghép có thể bị lỗi.',
    th: 'หากออกนอกวงกลม ภาพอาจผสานออกมาผิดเพี้ยน',
    ru: 'Если выйти за круги, фото может исказиться.',
    id: 'Keluar dari lingkaran bisa membuat foto tampak aneh.',
  },
  camDisclaimer: {
    ko: '# 날씨가 어둡거나 흐린날은 AI 사진 합성이 어색할 수 있어요',
    en: '# On dark or cloudy days, the AI photo may look less natural',
    ja: '# 暗い日や曇りの日は、AI写真の合成が不自然になることがあります',
    zh: '# 天色昏暗或阴天时，AI照片合成可能不太自然',
    vi: '# Khi trời tối hoặc nhiều mây, ảnh AI có thể kém tự nhiên',
    th: '# วันที่มืดหรือมีเมฆมาก ภาพ AI อาจดูไม่เป็นธรรมชาติ',
    ru: '# В тёмную или пасмурную погоду ИИ-фото может выглядеть неестественно',
    id: '# Saat gelap atau mendung, hasil foto AI bisa kurang alami',
  },
  /** Over the outfit picker when the photo could not be taken or made. Same
   *  wording as the spoken `shoot.failed` line. */
  photoFailed: {
    ko: '사진을 만들지 못했습니다.\n다시 촬영해 주세요.',
    en: 'We couldn’t create your photo.\nPlease try again.',
    ja: '写真を作成できませんでした。\nもう一度撮影してください。',
    zh: '照片制作失败。\n请重新拍摄。',
    vi: 'Không tạo được ảnh.\nVui lòng chụp lại.',
    th: 'สร้างภาพไม่สำเร็จ\nกรุณาถ่ายใหม่',
    ru: 'Не удалось создать фото.\nПопробуйте снова.',
    id: 'Foto gagal dibuat.\nSilakan ulangi.',
  },
  // ── 화성휴게소 home 도로교통상황 board (GET /api/traffic/expressway) ─────
  // No Localization_Hwaseong rows exist for the board. The server's typeName /
  // road / direction / location / message are Korean source text; only the
  // headers and the type labels (현황 outside Korean) are translated here.
  trafficBoardTitle: {
    ko: '도로교통상황', en: 'Road Traffic', ja: '道路交通状況', zh: '道路交通状况',
    vi: 'Giao thông', th: 'สภาพจราจร', ru: 'Дорожная обстановка', id: 'Lalu Lintas Jalan',
  },
  trafficHeadRoad: {
    ko: '노선', en: 'Route', ja: '路線', zh: '路线',
    vi: 'Tuyến', th: 'เส้นทาง', ru: 'Трасса', id: 'Rute',
  },
  trafficHeadDirection: {
    ko: '방향', en: 'Direction', ja: '方向', zh: '方向',
    vi: 'Hướng', th: 'ทิศทาง', ru: 'Направление', id: 'Arah',
  },
  trafficHeadLocation: {
    ko: '위치', en: 'Location', ja: '場所', zh: '位置',
    vi: 'Vị trí', th: 'ตำแหน่ง', ru: 'Место', id: 'Lokasi',
  },
  trafficHeadStatus: {
    ko: '현황', en: 'Status', ja: '状況', zh: '状况',
    vi: 'Tình trạng', th: 'สถานะ', ru: 'Ситуация', id: 'Status',
  },
  trafficNone: {
    ko: '특이사항 없음', en: 'No incidents', ja: '特になし', zh: '暂无异常',
    vi: 'Không có sự cố', th: 'ไม่มีเหตุการณ์ผิดปกติ', ru: 'Без происшествий', id: 'Tidak ada gangguan',
  },
  trafficMore: {
    ko: '교통정보 더보기', en: 'More traffic info', ja: '交通情報をもっと見る', zh: '查看更多路况',
    vi: 'Xem thêm thông tin giao thông', th: 'ดูข้อมูลจราจรเพิ่มเติม', ru: 'Подробнее о дорогах', id: 'Info lalu lintas selengkapnya',
  },
  trafficTypeCongestion: {
    ko: '정체', en: 'Congestion', ja: '渋滞', zh: '拥堵',
    vi: 'Ùn tắc', th: 'รถติด', ru: 'Пробка', id: 'Kemacetan',
  },
  trafficTypeAccident: {
    ko: '사고', en: 'Accident', ja: '事故', zh: '事故',
    vi: 'Tai nạn', th: 'อุบัติเหตุ', ru: 'ДТП', id: 'Kecelakaan',
  },
  trafficTypeWork: {
    ko: '작업', en: 'Roadwork', ja: '工事', zh: '施工',
    vi: 'Thi công', th: 'งานซ่อมถนน', ru: 'Ремонт дороги', id: 'Perbaikan jalan',
  },
  trafficTypeObstacle: {
    ko: '장애물', en: 'Obstacle', ja: '障害物', zh: '障碍物',
    vi: 'Chướng ngại vật', th: 'สิ่งกีดขวาง', ru: 'Препятствие', id: 'Rintangan',
  },
  trafficTypeWeather: {
    ko: '기상', en: 'Weather', ja: '気象', zh: '天气',
    vi: 'Thời tiết', th: 'สภาพอากาศ', ru: 'Погода', id: 'Cuaca',
  },
  trafficTypeNotice: {
    ko: '공지', en: 'Notice', ja: 'お知らせ', zh: '公告',
    vi: 'Thông báo', th: 'ประกาศ', ru: 'Объявление', id: 'Pemberitahuan',
  },
  trafficTypeOther: {
    ko: '교통정보', en: 'Traffic info', ja: '交通情報', zh: '交通信息',
    vi: 'Giao thông', th: 'ข้อมูลจราจร', ru: 'Дорожная информация', id: 'Info lalu lintas',
  },
} satisfies Record<string, Record<LocalizedLang, string>>;

export type UiTextKey = keyof typeof UI_TEXT;

/** Localized code-owned string. Always defined — the type guarantees all 8. */
export function ui(key: UiTextKey, lang: Lang): string {
  return UI_TEXT[key][toLocalizedLang(lang)];
}

/**
 * Split a `{region}`-style template into [before, after] so the caller can wrap
 * the substituted value in its own element (the MBTI line accents the region).
 * Falls back to [whole, ''] if a translation forgot the placeholder.
 */
export function uiParts(key: UiTextKey, lang: Lang, token = '{region}'): [string, string] {
  const s = ui(key, lang);
  const i = s.indexOf(token);
  return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + token.length)];
}
