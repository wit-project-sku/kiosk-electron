import { useRef, useState } from 'react';
import type { SupportedLanguage } from '@shared/types/kiosk';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useLanguageStore } from '@renderer/store/languageStore';
import { osanIconUrl } from '@renderer/assets/icons/osan';
import onnuriPaper from '@renderer/assets/photos/osan/localpay/onnuri-paper.png';
import onnuriMascot from '@renderer/assets/photos/osan/localpay/onnuri-mascot.png';
import onnuriBi from '@renderer/assets/photos/osan/localpay/onnuri-bi.png';
import card1 from '@renderer/assets/photos/osan/localpay/card1.png';
import card2 from '@renderer/assets/photos/osan/localpay/card2.png';
import iosQr from '@renderer/assets/photos/osan/localpay/ios.png';
import androidQr from '@renderer/assets/photos/osan/localpay/android.png';
import appQr from '@renderer/assets/photos/osan/localpay/app-qr.png';
import { OsanHeader } from './OsanHeader';
import { sheetText, tExact } from '@renderer/lib/loc';
import { pick } from '@renderer/lib/i18n';
import bannerImg from '@renderer/assets/photos/osan/exchange/exchange-banner.png';
import { OsanLeftNav } from './OsanLeftNav';
import shared from '@layouts/components/localpay/LocalpayPage.module.css';
import styles from './OsanLocalpay.module.css';
import { useFitText } from '@layouts/components/fitText';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { BannerSlot } from '@layouts/components/BannerSlot';
import { ONNURI_COPY, type OnnuriCopy } from '@layouts/components/localpay/onnuriCopy';
import { SHEET_TAG, renderHeading, renderRich } from '@layouts/components/localpay/richText';

type Lang = SupportedLanguage;

interface OsaekCopy {
  title: string;
  introH: string;
  introBody: string[];
  iosLabel: string;
  androidLabel: string;
  applyH: string;
  applyBody: string[];
  usageH: string;
  usageBody: string;
  usageList: string[];
}

interface LocalpayContent {
  title: string;
  tabs: [string, string];
  onnuri: OnnuriCopy;
  osaek: OsaekCopy;
}

/** 오색전 — text verbatim from Figma (오산>지역화폐=오색전); other languages translate the same copy.
 *  온누리상품권 is ONNURI_COPY, which 화성 reads too. */
const LOCALPAY_CONTENT: Partial<
  Record<Lang, { title: string; tab: string; osaek: OsaekCopy }>
> = {
  ko: {
    title: '지역화폐',
    tab: '오색전',
    osaek: {
      title: '오산화폐 「오색전」이란?',
      introH: '오산화폐 오색전이란?',
      introBody: [
        '**오산시 내에서만 사용할 수 있는 카드형 지역화폐 입니다.**',
        '대형마트, 기업형 슈퍼마켓, 유흥업소, 사행성 업소, 오산에 주소지를 두고 있지 않은 프랜차이즈 직영점을 제외한 **관내 IC 카드 단말기를 사용하는 업소 어디에서나 사용 가능**합니다. 또한 경기지역화폐 APP과 연동하여 언제, 어디서나 편리하게 충전하고 잔액을 관리 할 수 있습니다.',
      ],
      iosLabel: 'iOS',
      androidLabel: 'Android',
      applyH: '누구나 신청 가능 하나요?',
      applyBody: [
        '**본인 명의의 은행계좌를 가지고 있는 만14세 이상이면 신청 가능합니다.**',
        '오산 자금의 역외유출을 방지하여 우리 지역경제 활성화와 지역공동체 강화를 도모하는 오산시 지역화폐로, **거주지역에 상관없이 오산시에서 소비하고 추가 포인트 혜택 받고싶은 누구나 신청 가능합니다.**',
        '신청방법은 **모바일앱(경기지역화폐APP)** 또는 **관내 NH농협은행, 오산농협, 새마을금고, 새오산신협**에서 신청해주세요.',
      ],
      usageH: '지역화폐사용처',
      usageBody: '백화점, 대형마트, 기업형슈퍼마켓(SSM), 프랜차이즈 직영점 및 유흥 사행업소는 사용이 제한되며 **연 매출 10억 이하인 소상공인 점포에서만 사용 가능합니다.**',
      usageList: [
        '주유소 · 전통시장 · 골목상권 · 레저업소 (헬스클럽, 필라테스, 수영장, 골프연습장, 볼링장)',
        '병·의원 (치과, 한의원 등) · 편의점 · 학원 (기능학원, 보습학원 등) · 보건위생 (안경, 미용원 등)',
        '기타의료기관 (동물병원 등)',
      ],
    },
  },
  en: {
    title: 'Local Currency',
    tab: 'Osaek-jeon',
    osaek: {
      title: 'Osan Currency “Osaek-jeon”',
      introH: 'What is Osan currency Osaek-jeon?',
      introBody: [
        '**A card-type local currency that can be used only within Osan City.**',
        'Except for large marts, corporate supermarkets, entertainment and gambling venues, and franchise direct stores not based in Osan, it can be used at **any store with an in-city IC card terminal**. It also links with the Gyeonggi Local Currency app, so you can top up and manage your balance anytime, anywhere.',
      ],
      iosLabel: 'iOS',
      androidLabel: 'Android',
      applyH: 'Can anyone apply?',
      applyBody: [
        '**Anyone aged 14+ with a bank account in their own name can apply.**',
        'As Osan’s local currency it prevents capital outflow and boosts the local economy and community — **anyone who wants to spend in Osan and earn extra points can apply, regardless of where they live.**',
        'Apply via the **mobile app (Gyeonggi Local Currency app)** or at **local NH Bank, Osan Nonghyup, Saemaeul Geumgo or Sae-Osan Credit Union**.',
      ],
      usageH: 'Where to use',
      usageBody: 'Use is restricted at department stores, large marts, corporate supermarkets (SSM), franchise direct stores and entertainment/gambling venues; **usable only at small-business stores with annual sales of ₩1 billion or less.**',
      usageList: [
        'Gas stations · traditional markets · alley shops · leisure (gym, pilates, pool, golf range, bowling)',
        'Clinics (dental, oriental medicine, etc.) · convenience stores · academies · health & beauty (optical, salon)',
        'Other medical facilities (animal hospitals, etc.)',
      ],
    },
  },
  ja: {
    title: '地域通貨',
    tab: '五色銭',
    osaek: {
      title: '烏山貨幣「五色銭」',
      introH: '烏山貨幣 五色銭とは？',
      introBody: [
        '**烏山市内でのみ使えるカード型地域通貨です。**',
        '大型マート、企業型スーパー、遊興業所、射幸業所、烏山に住所のないフランチャイズ直営店を除き、**市内のICカード端末を使う店舗ならどこでも使用可能**です。京畿地域通貨アプリと連動し、いつでもどこでもチャージと残高管理ができます。',
      ],
      iosLabel: 'iOS',
      androidLabel: 'Android',
      applyH: '誰でも申請できますか？',
      applyBody: [
        '**本人名義の銀行口座を持つ満14歳以上なら申請可能です。**',
        '烏山資金の域外流出を防ぎ地域経済の活性化と地域共同体の強化を図る烏山市の地域通貨で、**居住地に関係なく烏山市で消費し追加ポイント特典を受けたい方は誰でも申請可能です。**',
        '申請は、**モバイルアプリ（京畿地域通貨APP）**または**市内のNH農協銀行、烏山農協、セマウル金庫、セ烏山信協**で行ってください。',
      ],
      usageH: '地域通貨の使用先',
      usageBody: 'デパート、大型マート、企業型スーパー(SSM)、フランチャイズ直営店および遊興・射幸業所は使用が制限され、**年間売上10億ウォン以下の小商工人店舗でのみ使用可能です。**',
      usageList: [
        'ガソリンスタンド・伝統市場・路地商圏・レジャー施設（ジム、ピラティス、プール、ゴルフ練習場、ボウリング場）',
        '病院（歯科、韓医院など）・コンビニ・学院・保健衛生（眼鏡、美容院など）',
        'その他医療機関（動物病院など）',
      ],
    },
  },
  zh: {
    title: '地区货币',
    tab: '五色钱',
    osaek: {
      title: '乌山货币「五色钱」',
      introH: '什么是乌山货币五色钱？',
      introBody: [
        '**仅限在乌山市内使用的卡片式地区货币。**',
        '除大型超市、企业型超市、娱乐场所、博彩场所以及非乌山注册地的连锁直营店外，**市内配备IC卡终端的店铺均可使用**。同时与京畿地区货币APP联动，可随时随地方便地充值并管理余额。',
      ],
      iosLabel: 'iOS',
      androidLabel: 'Android',
      applyH: '人人都能申请吗？',
      applyBody: [
        '**持有本人名义银行账户、年满14岁即可申请。**',
        '作为防止乌山资金外流、促进本地经济活力与社区强化的乌山市地区货币，**无论居住地，凡希望在乌山消费并获得额外积分优惠者均可申请。**',
        '申请方式：通过**手机App（京畿地区货币App）**或在**市内NH农协银行、乌山农协、新村金库、新乌山信协**办理。',
      ],
      usageH: '地区货币使用处',
      usageBody: '百货店、大型超市、企业型超市(SSM)、连锁直营店及娱乐博彩场所限制使用，**仅可在年销售额10亿韩元以下的小工商户店铺使用。**',
      usageList: [
        '加油站 · 传统市场 · 街巷商圈 · 休闲场所（健身房、普拉提、游泳池、高尔夫练习场、保龄球馆）',
        '医院（牙科、韩医院等）· 便利店 · 学院 · 保健卫生（眼镜、美容院等）',
        '其他医疗机构（动物医院等）',
      ],
    },
  },
  vi: {
    title: 'Tiền tệ địa phương',
    tab: 'Osaek-jeon',
    osaek: {
      title: 'Tiền Osan「Osaek-jeon」',
      introH: 'Tiền Osan Osaek-jeon là gì?',
      introBody: [
        '**Là tiền tệ địa phương dạng thẻ, chỉ dùng được trong thành phố Osan.**',
        'Có thể dùng tại **mọi cửa hàng trong thành phố có thiết bị đọc thẻ IC**, ngoại trừ đại siêu thị, siêu thị doanh nghiệp, quán giải trí và cờ bạc, cùng các cửa hàng nhượng quyền trực thuộc không có địa chỉ tại Osan. Liên kết với ứng dụng tiền tệ địa phương Gyeonggi, giúp nạp tiền và quản lý số dư mọi lúc, mọi nơi.',
      ],
      iosLabel: 'iOS',
      androidLabel: 'Android',
      applyH: 'Ai cũng có thể đăng ký không?',
      applyBody: [
        '**Người từ 14 tuổi trở lên có tài khoản ngân hàng đứng tên chính mình đều có thể đăng ký.**',
        'Là tiền tệ địa phương của thành phố Osan nhằm ngăn dòng vốn Osan chảy ra ngoài, thúc đẩy kinh tế địa phương và củng cố cộng đồng, **bất kỳ ai muốn tiêu dùng tại Osan và nhận thêm điểm ưu đãi đều có thể đăng ký, không phân biệt nơi cư trú.**',
        'Cách đăng ký: qua **ứng dụng di động (Ứng dụng Tiền tệ địa phương Gyeonggi)** hoặc tại **ngân hàng NH Nonghyup trong khu vực, Osan Nonghyup, Saemaeul Geumgo, Sae-Osan Sinhyup**.',
      ],
      usageH: 'Nơi sử dụng tiền tệ địa phương',
      usageBody: 'Bị hạn chế sử dụng tại bách hóa, đại siêu thị, siêu thị doanh nghiệp (SSM), cửa hàng trực thuộc chuỗi nhượng quyền và các quán giải trí, cờ bạc; **chỉ có thể dùng tại các cửa hàng tiểu thương có doanh thu năm từ 1 tỷ won trở xuống.**',
      usageList: [
        'Trạm xăng · chợ truyền thống · phố buôn bán nhỏ · cơ sở giải trí (phòng gym, pilates, hồ bơi, sân tập golf, sân bowling)',
        'Bệnh viện · phòng khám (nha khoa, đông y v.v.) · cửa hàng tiện lợi · trung tâm dạy học · vệ sinh sức khỏe (kính mắt, thẩm mỹ v.v.)',
        'Cơ sở y tế khác (bệnh viện thú y v.v.)',
      ],
    },
  },
  th: {
    title: 'สกุลเงินท้องถิ่น',
    tab: 'Osaek-jeon',
    osaek: {
      title: 'สกุลเงินโอซาน「Osaek-jeon」',
      introH: 'สกุลเงินโอซาน Osaek-jeon คืออะไร?',
      introBody: [
        '**สกุลเงินท้องถิ่นแบบบัตรที่ใช้ได้เฉพาะภายในเมืองโอซานเท่านั้น**',
        'ยกเว้นห้างค้าปลีกขนาดใหญ่ ซูเปอร์มาร์เก็ตแบบองค์กร สถานบันเทิง สถานพนัน และร้านสาขาแฟรนไชส์ที่ไม่มีที่อยู่ในโอซาน **สามารถใช้ได้ที่ร้านค้าทุกแห่งในเมืองที่มีเครื่องอ่านบัตร IC** และเชื่อมต่อกับแอปสกุลเงินท้องถิ่นของจังหวัดคย็องกี ทำให้เติมเงินและจัดการยอดคงเหลือได้ทุกที่ทุกเวลา',
      ],
      iosLabel: 'iOS',
      androidLabel: 'Android',
      applyH: 'ใครก็สมัครได้หรือไม่?',
      applyBody: [
        '**ผู้ที่มีอายุตั้งแต่ 14 ปีขึ้นไปและมีบัญชีธนาคารในชื่อของตนเองสามารถสมัครได้**',
        'เป็นสกุลเงินท้องถิ่นของเมืองโอซานที่ช่วยป้องกันการไหลออกของเงินทุนจากโอซาน ส่งเสริมเศรษฐกิจท้องถิ่นและเสริมสร้างชุมชน **ไม่ว่าจะอาศัยอยู่ที่ใด ผู้ที่ต้องการใช้จ่ายในโอซานและรับสิทธิ์คะแนนเพิ่มเติมสามารถสมัครได้ทุกคน**',
        'วิธีสมัคร: ผ่าน**แอปมือถือ (แอปสกุลเงินท้องถิ่นคยองกี)** หรือที่**ธนาคาร NH Nonghyup ในพื้นที่ Osan Nonghyup, Saemaeul Geumgo, Sae-Osan Sinhyup**',
      ],
      usageH: 'สถานที่ใช้สกุลเงินท้องถิ่น',
      usageBody: 'ห้ามใช้ที่ห้างสรรพสินค้า ห้างค้าปลีกขนาดใหญ่ ซูเปอร์มาร์เก็ตแบบองค์กร (SSM) ร้านสาขาแฟรนไชส์ และสถานบันเทิงหรือสถานพนัน **สามารถใช้ได้เฉพาะที่ร้านค้าผู้ประกอบการรายย่อยที่มียอดขายต่อปีไม่เกิน 1 พันล้านวอนเท่านั้น**',
      usageList: [
        'ปั๊มน้ำมัน · ตลาดดั้งเดิม · ย่านร้านค้าเล็ก · สถานที่พักผ่อน (ฟิตเนส พิลาทิส สระว่ายน้ำ สนามซ้อมกอล์ฟ ลานโบว์ลิ่ง)',
        'โรงพยาบาล/คลินิก (ทันตกรรม แพทย์แผนเกาหลี ฯลฯ) · ร้านสะดวกซื้อ · โรงเรียนกวดวิชา · สุขอนามัย (ร้านแว่น ร้านเสริมสวย ฯลฯ)',
        'สถานพยาบาลอื่น ๆ (โรงพยาบาลสัตว์ ฯลฯ)',
      ],
    },
  },
  ru: {
    title: 'Местная валюта',
    tab: 'Осэк-чон',
    osaek: {
      title: 'Валюта Осана «Осэк-чон»',
      introH: 'Что такое валюта Осана Осэк-чон?',
      introBody: [
        '**Местная валюта в виде карты, которую можно использовать только в городе Осан.**',
        'Её можно использовать в **любом магазине города с терминалом для IC-карт**, кроме крупных гипермаркетов, корпоративных супермаркетов, развлекательных и азартных заведений и фирменных магазинов сетей, не зарегистрированных в Осане. Связана с приложением местной валюты Кёнги, поэтому баланс можно пополнять и контролировать в любое время и в любом месте.',
      ],
      iosLabel: 'iOS',
      androidLabel: 'Android',
      applyH: 'Может ли подать заявку кто угодно?',
      applyBody: [
        '**Подать заявку могут лица от 14 лет, имеющие банковский счёт на своё имя.**',
        'Это местная валюта города Осан, призванная предотвратить отток капитала из Осана, оживить местную экономику и укрепить сообщество, **и подать заявку может любой, кто хочет тратить деньги в Осане и получать дополнительные бонусные баллы, независимо от места проживания.**',
        'Способ подачи заявки: через **мобильное приложение (приложение местной валюты Кёнги)** или в **местных отделениях банка NH Nonghyup, Osan Nonghyup, Saemaeul Geumgo, Sae-Osan Sinhyup**.',
      ],
      usageH: 'Где использовать местную валюту',
      usageBody: 'Использование ограничено в универмагах, крупных гипермаркетах, корпоративных супермаркетах (SSM), фирменных франчайзинговых магазинах и развлекательных/азартных заведениях; **использовать можно только в магазинах малого бизнеса с годовым оборотом не более 1 млрд вон.**',
      usageList: [
        'АЗС · традиционные рынки · местные торговые районы · досуговые заведения (фитнес-клуб, пилатес, бассейн, гольф-площадка, боулинг)',
        'Больницы и клиники (стоматология, восточная медицина и т. д.) · мини-маркеты · учебные центры · санитария и красота (оптика, салоны и т. д.)',
        'Прочие медицинские учреждения (ветклиники и т. д.)',
      ],
    },
  },
  id: {
    title: 'Mata Uang Lokal',
    tab: 'Osaek-jeon',
    osaek: {
      title: 'Mata Uang Osan「Osaek-jeon」',
      introH: 'Apa itu mata uang Osan Osaek-jeon?',
      introBody: [
        '**Mata uang lokal berbentuk kartu yang hanya dapat digunakan di Kota Osan.**',
        'Dapat digunakan di **toko mana pun di kota yang memiliki terminal kartu IC**, kecuali hipermarket besar, supermarket korporat, tempat hiburan dan perjudian, serta gerai waralaba langsung yang tidak beralamat di Osan. Terhubung dengan aplikasi Mata Uang Lokal Gyeonggi sehingga saldo dapat diisi dan dikelola kapan saja, di mana saja.',
      ],
      iosLabel: 'iOS',
      androidLabel: 'Android',
      applyH: 'Apakah semua orang bisa mendaftar?',
      applyBody: [
        '**Siapa pun yang berusia 14 tahun ke atas dan memiliki rekening bank atas nama sendiri dapat mendaftar.**',
        'Sebagai mata uang lokal Kota Osan yang mencegah arus keluar dana Osan serta mendorong perekonomian lokal dan penguatan komunitas, **siapa pun yang ingin berbelanja di Osan dan mendapatkan bonus poin tambahan dapat mendaftar, tanpa memandang tempat tinggal.**',
        'Cara mendaftar: melalui **aplikasi ponsel (Aplikasi Mata Uang Lokal Gyeonggi)** atau di **Bank NH Nonghyup setempat, Osan Nonghyup, Saemaeul Geumgo, Sae-Osan Sinhyup**.',
      ],
      usageH: 'Tempat penggunaan mata uang lokal',
      usageBody: 'Penggunaan dibatasi di department store, hipermarket besar, supermarket korporat (SSM), gerai waralaba langsung, serta tempat hiburan dan perjudian; **hanya dapat digunakan di toko usaha kecil dengan omzet tahunan 1 miliar won atau kurang.**',
      usageList: [
        'SPBU · pasar tradisional · kawasan pertokoan kecil · tempat rekreasi (pusat kebugaran, pilates, kolam renang, lapangan latihan golf, arena boling)',
        'Rumah sakit/klinik (gigi, pengobatan oriental, dll.) · minimarket · lembaga bimbingan belajar · kesehatan & kecantikan (optik, salon, dll.)',
        'Fasilitas medis lainnya (rumah sakit hewan, dll.)',
      ],
    },
  },
};

/* ── Localization_Osaek → this page ─────────────────────────────────────────
 * The sheet marks emphasis `<b>…</b>` and colour `<color=#hex>…</color>`; the
 * page uses `**…**` (renderRich) and renderHeading's navy/black split. A tag
 * the sheet leaves unmatched never breaks the text: a stray `</b>` is dropped,
 * an unclosed `<b>` closes at the end of its line, any other `<color>` goes. */

/** A cell's literal "\n" (typed into the cell as text) as a real break. */
const sheetBreaks = (cell: string): string => cell.replace(/\\n/g, '\n');

/** All markup gone — for lines the page draws without emphasis. */
const plainText = (cell: string): string =>
  sheetBreaks(cell).replace(SHEET_TAG, '').replace(/\s*\n\s*/g, ' ').trim();

/** Same words as the authored copy, ignoring markup and spacing. */
const sameWords = (a: string, b: string): boolean => {
  const norm = (x: string): string => x.replace(SHEET_TAG, '').replace(/\*\*/g, '').replace(/\s+/g, '');
  return norm(a) === norm(b);
};

/** A body cell as renderRich lines, one per sheet line; bold that spans a
 *  line break is closed and reopened so each line stands alone. */
function sheetLines(cell: string): string[] {
  const out: string[] = [];
  let open = false;
  for (const raw of sheetBreaks(cell).replace(/<\/?color(?:=[^>]*)?>/gi, '').split(/\r?\n/)) {
    let line = open ? '**' : '';
    for (const part of raw.split(/(<\/?b>)/i)) {
      const tag = part.toLowerCase();
      if (tag === '<b>') {
        if (!open) line += '**';
        open = true;
      } else if (tag === '</b>') {
        if (open) line += '**';
        open = false;
      } else {
        line += part;
      }
    }
    if (open) line += '**';
    line = line.replace(/\*\*\*\*/g, '').trim();
    if (line.replace(/\*\*/g, '').trim()) out.push(line);
  }
  return out;
}

/** A heading cell: a leading `<color>` span is kept for renderHeading (that
 *  part navy, the rest black); every other tag and break goes. */
function sheetHeading(cell: string): string {
  const text = sheetBreaks(cell).replace(/\s*\n\s*/g, ' ').trim();
  const m = /^(<color=[^>]*>[\s\S]*?<\/color>)([\s\S]*)$/i.exec(text);
  return m ? (m[1] ?? '').replace(/<\/?b>/gi, '') + (m[2] ?? '').replace(SHEET_TAG, '') : text.replace(SHEET_TAG, '').trim();
}

/**
 * 오산's copy for one language: the Localization_Osaek cell wherever the sheet
 * has one, else the authored field. Where the sheet's words
 * match the authored line exactly the authored line stays — it carries the
 * Figma emphasis the sheet does not mark (디지털 할인 line, 7878:42744).
 * 화성 lays its own sheet over ONNURI_COPY; this is 오산-only.
 */
function osanContent(lang: Lang): LocalpayContent {
  const { tab, ...authored } = pick(LOCALPAY_CONTENT, lang);
  const onnuri = pick(ONNURI_COPY, lang);
  const base = { ...authored, onnuri, tabs: [tab, onnuri.tab] as const };
  const cell = (key: string): string => tExact(`MarketPaper_${key}`, lang);
  const lines = (key: string, fb: string[]): string[] => {
    const v = cell(key);
    if (!v) return fb;
    const l = sheetLines(v);
    return l.length === 0 || sameWords(l.join(''), fb.join('')) ? fb : l;
  };
  const para = (key: string, fb: string): string => lines(key, [fb]).join(' ');
  const plain = (key: string, fb: string): string => {
    const v = cell(key);
    return (v && plainText(v)) || fb;
  };
  const heading = (key: string, fb: string): string => {
    const v = cell(key);
    return (v && sheetHeading(v)) || fb;
  };
  /* 온누리 benefits: one bullet per "· " — the ko cell runs two onto one line. */
  const benefits = ((): string[] | undefined => {
    const v = cell('Onnuri_Content_5_2');
    if (!v) return base.onnuri.benefits;
    const l = sheetBreaks(v)
      .replace(SHEET_TAG, '')
      .split(/\r?\n|\s+(?=·\s)/)
      .map((x) => x.trim())
      .filter(Boolean);
    const fb = base.onnuri.benefits ?? [];
    return l.length === 0 || sameWords(l.join(''), fb.join('')) ? base.onnuri.benefits : l;
  })();
  /* 신청 body = Content_2_1 (eligibility) + Content_2_2 (how to apply). */
  const applyBody = [
    ...lines('Osaekjeon_Content_2_1', base.osaek.applyBody.slice(0, 2)),
    ...lines('Osaekjeon_Content_2_2', base.osaek.applyBody.slice(2)),
  ];
  const osaekIntroH = heading('Osaekjeon_Content_1', base.osaek.introH);

  return {
    ...base,
    tabs: [plain('Osaekjeon_Content', base.tabs[0]), plain('Onnuri', base.tabs[1])],
    onnuri: {
      ...base.onnuri,
      introH: heading('Onnuri_Content_1', base.onnuri.introH),
      introBody: para('Onnuri_Content_1_1', base.onnuri.introBody),
      paperH: plain('Onnuri_Content_2', base.onnuri.paperH),
      digitalH: heading('Onnuri_Content_3', base.onnuri.digitalH),
      digitalBefore: lines('Onnuri_Content_3_1', base.onnuri.digitalBefore),
      digitalAfter: para('Onnuri_Content_3_2', base.onnuri.digitalAfter),
      digitalNote: plain('Onnuri_Content_5_1', base.onnuri.digitalNote),
      usageH: plain('Onnuri_Content_4', base.onnuri.usageH),
      usageBody: para('Onnuri_Content_4_1', base.onnuri.usageBody),
      benefits,
    },
    osaek: {
      ...base.osaek,
      /* The card's heading draws `title`; the sheet's 오색전 heading row is
         Content_1, so it drives both. */
      title: cell('Osaekjeon_Content_1') ? osaekIntroH : base.osaek.title,
      introH: osaekIntroH,
      introBody: lines('Osaekjeon_Content_1_1', base.osaek.introBody),
      applyH: plain('Osaekjeon_Content_2', base.osaek.applyH),
      applyBody,
      usageH: plain('Osaekjeon_Content_3', base.osaek.usageH),
      usageBody: para('Osaekjeon_Content_3_1', base.osaek.usageBody),
      usageList: lines('Osaekjeon_Content_3_2', base.osaek.usageList).map((l) => l.replace(/\*\*/g, '')),
    },
  };
}

interface OsanLocalpayProps {
  controller: KioskController;
}

/** 시장화폐 — 오색전 (local card currency) and 온누리상품권 (Figma 7878:42763 / 7878:42732). */
export function OsanLocalpay({ controller }: OsanLocalpayProps): JSX.Element {
  const goHome = (): void => controller.navigate('home', 'Back');
  const lang = useLanguageStore((s) => s.currentLanguage);
  /* Korean tab names fit the tab on one line; the other languages do not.
     See "Other languages" in the CSS. */
  const wide = lang !== 'ko';
  const tabsRef = useRef<HTMLDivElement>(null);
  const c = osanContent(lang);
  const [tab, setTab] = useState(0);

  useFitText(tabsRef, shared.tab, wide, 0.72, lang);
  /* 온누리 benefit bullets: a translation that wraps past the light box shrinks
     the list together (keyed on the tab — the box only exists on 온누리). */
  const lightBoxRef = useRef<HTMLDivElement>(null);
  useFitText(lightBoxRef, shared.benefits, wide, 0.7, `${lang}|${tab}`, 'height');
  /* ♿ (지역화폐 오색전 7894:56717, 온누리상품권 7894:56838): the page keeps
     OsanKiosk's shift, the card starts at 944, the tabs drop to 3438 and the
     promo goes. */
  const low = useAccessibilityStore((s) => s.lowReach);

  return (
    <div className={low ? styles.low : undefined} style={{ display: 'contents' }}>
      {osanIconUrl('page-bg') && <img className={styles.bg} src={osanIconUrl('page-bg')} alt="" draggable={false} />}

      {/* Localization_Osaek's MarketPaper_SubHeader ("오산시장에서 사용할 수 있는 시장화폐
          입니다."). Passed here rather than through the shared 지역화폐 header id,
          which 화성 and 제주 resolve against their own rows. */}
      <OsanHeader title={c.title} subtitle={sheetText('MarketPaper_SubHeader', lang) || undefined} onHome={goHome} />

      <div className={`${shared.page} ${styles.page}`}>
        <div ref={tabsRef} className={`${shared.tabs} ${styles.tabs}`}>
          {c.tabs.map((label, i) => (
            <button
              key={i}
              type="button"
              className={`${shared.tab} ${wide ? shared.tabLong : ''} ${tab === i ? shared.tabSelected : ''}`}
              onClick={() => setTab(i)}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 0 ? (
          /* ── 오색전 — Figma 7878:42763: title, intro, card images + QR, apply, usage ── */
          <div className={styles.cardOsaek}>
            <p className={shared.heading}>{renderHeading(c.osaek.title, shared.headBlack)}</p>

            <div className={styles.introBlock}>
              {c.osaek.introBody.map((line, i) => (
                <p key={i} className={shared.body}>
                  {renderRich(line, shared.bodyBold)}
                </p>
              ))}
            </div>

            <div className={styles.imageBox}>
              <img className={styles.cardA2} src={card2} alt="" draggable={false} />
              <img className={styles.cardA1} src={card1} alt="" draggable={false} />
              <div className={styles.qrAndroid}>
                <img src={androidQr} alt="" draggable={false} />
                <span className={styles.qrLabel}>{c.osaek.androidLabel}</span>
              </div>
              <div className={styles.qrIos}>
                <img src={iosQr} alt="" draggable={false} />
                <span className={styles.qrLabel}>{c.osaek.iosLabel}</span>
              </div>
            </div>

            <section className={styles.sectionBlock}>
              <p className={styles.h}>{c.osaek.applyH}</p>
              {c.osaek.applyBody.map((line, i) => (
                <p key={i} className={shared.body}>
                  {renderRich(line, shared.bodyBold)}
                </p>
              ))}
            </section>

            <section className={styles.sectionBlock}>
              <p className={styles.h}>{c.osaek.usageH}</p>
              <p className={shared.body}>{renderRich(c.osaek.usageBody, shared.bodyBold)}</p>
              <div className={styles.note}>
                {c.osaek.usageList.map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>
            </section>
          </div>
        ) : (
          /* ── 온누리상품권 — Figma 7878:42732: two cards (paper vouchers; digital) ── */
          <>
            <div className={`${shared.cardOnnuriTop} ${styles.cardOnnuriTop} ${wide ? shared.onnuriLong : ''}`}>
              <div className={shared.topText}>
                <p className={shared.heading}>{renderHeading(c.onnuri.introH, shared.headBlack)}</p>
                <p className={shared.body}>{renderRich(c.onnuri.introBody, shared.bodyBold)}</p>
              </div>
              <div className={shared.paperBox}>
                <p className={shared.paperLabel}>{c.onnuri.paperH}</p>
                {/* The frame crops the photo to fill its 1210×440 slot (7878:42854). */}
                <div className={shared.paperImg}>
                  <img src={onnuriPaper} alt="" draggable={false} />
                </div>
              </div>
            </div>

            <div className={`${shared.cardOnnuriBottom} ${wide ? shared.onnuriLong : ''}`}>
              <div className={shared.bottomText}>
                <p className={shared.heading}>{renderHeading(c.onnuri.digitalH, shared.headBlack)}</p>
                {/* One text block in the frame (7878:42744): no gap between paragraphs. */}
                <div>
                  {c.onnuri.digitalBefore.map((line, i) => (
                    <p key={i} className={shared.body}>
                      {renderRich(line, shared.bodyBold)}
                    </p>
                  ))}
                  <p className={shared.body}>{renderRich(c.onnuri.digitalAfter, shared.bodyStrong)}</p>
                </div>
              </div>

              <div className={shared.onnuriUsage}>
                <div className={shared.usageSection}>
                  <p className={shared.subHeading}>{c.onnuri.usageH}</p>
                  <p className={shared.body}>{renderRich(c.onnuri.usageBody, shared.bodyBold)}</p>
                </div>

                <img className={shared.mascot} src={onnuriMascot} alt="" draggable={false} />
              </div>

              <div ref={lightBoxRef} className={`${shared.lightBox} ${wide ? shared.lightBoxLong : ''}`}>
                <p className={shared.lightNote}>{c.onnuri.digitalNote}</p>
                {(c.onnuri.benefits ?? []).length > 0 && (
                  <div className={shared.benefits}>
                    {(c.onnuri.benefits ?? []).map((line, i) => (
                      <p key={i}>{line}</p>
                    ))}
                  </div>
                )}
                <img className={shared.lightBi} src={onnuriBi} alt="" draggable={false} />
                <div className={shared.lightQr}>
                  <img src={appQr} alt="" draggable={false} />
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {!low && (
        <BannerSlot src={bannerImg}>
          <div className={styles.bannerBar} />
          <div className={styles.bannerCream} />
        </BannerSlot>
      )}

      <OsanLeftNav onHome={goHome} />
    </div>
  );
}
