/**
 * 안녕 '정이' — Figma 오산>안녕정이 (7853:34459 '정이'소개; 7853:34558 / 34628 /
 * 34698 '정이'취미생활 K-POP / 골프 / 테니스). The frames are 제주's 안녕 '하영'
 * redrawn in navy (they are still named 인사>안녕인사-0x).
 *
 * 취미생활 and 건강습관 follow 인사동 and 제주 instead of their frames: all three topics on one card,
 * where the frames had a sub-tab for each (2026-12-23). See HelloPanel.
 *
 * The LAYOUT is the frames'. The DATA is Localization_Osaek's `Greeting_*` rows,
 * which hold 정이's own profile, captions and hashtags in all eight languages —
 * the frames' copy is 하영's carried over (word-for-word K-POP caption, "서울
 * 종로구 정이동", #jeong-i). The authored copy below is only the fallback.
 */
import { useEffect, useState, type CSSProperties } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useLanguageStore } from '@renderer/store/languageStore';
import { osanIconUrl } from '@renderer/assets/icons/osan';
import type { Lang } from '@renderer/lib/i18n';
import { sheetText } from '@renderer/lib/loc';
import { ui } from '@renderer/lib/uiText';
import helloVideo from '@renderer/assets/videos/osan/hello-jeongi.mp4';
import tiktokIcon from '@renderer/assets/photos/osan/hello/tiktok.png';
import instaIcon from '@renderer/assets/photos/osan/hello/insta.png';
import hobbyKpop from '@renderer/assets/photos/osan/hello/hobby-kpop-v2.jpg';
import hobbyGolf from '@renderer/assets/photos/osan/hello/hobby-golf-v2.jpg';
import hobbyTennis from '@renderer/assets/photos/osan/hello/hobby-tennis-v2.jpg';
import healthNeck from '@renderer/assets/photos/osan/hello/health-neck.jpg';
import healthWaist from '@renderer/assets/photos/osan/hello/health-waist.jpg';
import healthRefresh from '@renderer/assets/photos/osan/hello/health-refresh.jpg';
import { OsanHeader } from './OsanHeader';
import { OsanLeftNav } from './OsanLeftNav';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { OsanPageBg } from './OsanPageBg';
import { HelloPanel, type HelloTab } from '@layouts/components/hello/HelloPanel';
import type { HelloTopic } from '@layouts/components/hello/HelloTopics';
import { hashPill } from '@layouts/components/hashPill';
import { BannerSlot } from '@layouts/components/BannerSlot';

type L8 = Partial<Record<Lang, string>>;

/**
 * Tab labels: the sheet's `Greeting_Category1–3` (it writes "정이' 소개" with
 * no opening quote — the sheet is the source of truth). The frame's wording
 * (7853:34517) below is only the per-language fallback.
 */
const TABS: { id: HelloTab; key: string; label: L8 }[] = [
  { id: 'profile', key: 'Greeting_Category1', label: { ko: '‘정이’소개', en: 'About JEONG-I', ja: '‘ジョンイ’紹介', zh: '‘JEONG-I’介绍', vi: 'Giới thiệu ‘JEONG-I’', th: 'แนะนำ ‘จองอี’', ru: 'О ‘Чон-и’', id: 'Tentang ‘JEONG-I’' } },
  { id: 'hobbies', key: 'Greeting_Category2', label: { ko: '‘정이’취미생활', en: 'JEONG-I’s Hobbies', ja: '‘ジョンイ’の趣味', zh: '‘JEONG-I’的爱好', vi: 'Sở thích của ‘JEONG-I’', th: 'งานอดิเรกของ ‘จองอี’', ru: 'Хобби ‘Чон-и’', id: 'Hobi ‘JEONG-I’' } },
  { id: 'health', key: 'Greeting_Category3', label: { ko: '‘정이’건강습관', en: 'JEONG-I’s Health', ja: '‘ジョンイ’の健康習慣', zh: '‘JEONG-I’的健康习惯', vi: 'Thói quen của ‘JEONG-I’', th: 'สุขภาพของ ‘จองอี’', ru: 'Привычки ‘Чон-и’', id: 'Kebiasaan ‘JEONG-I’' } },
];

/** Field labels — the sheet's `Greeting_<Field>` rows; the frame's wording
 *  (이름 / 출생 / 출신 …, 8 languages) is the fallback. */
const LABEL_KEY = {
  name: 'Greeting_Name',
  born: 'Greeting_BirthDay',
  from: 'Greeting_HomeTown',
  nationality: 'Greeting_Nationality',
  blood: 'Greeting_BloodType',
  mbti: 'Greeting_MBTI',
  hobby: 'Greeting_Hobby',
  specialty: 'Greeting_Specialty',
  dream: 'Greeting_FutureHope',
  about: 'Greeting_Introdution',
} as const;
type LabelId = keyof typeof LABEL_KEY;
const LABEL = {
  name: { ko: '이름', en: 'Name', ja: '名前', zh: '姓名', vi: 'Tên', th: 'ชื่อ', ru: 'Имя', id: 'Nama' },
  born: { ko: '출생', en: 'Born', ja: '生年月日', zh: '出生', vi: 'Ngày sinh', th: 'วันเกิด', ru: 'Дата рождения', id: 'Lahir' },
  from: { ko: '출신', en: 'From', ja: '出身', zh: '籍贯', vi: 'Quê quán', th: 'ภูมิลำเนา', ru: 'Родом из', id: 'Asal' },
  nationality: { ko: '국적', en: 'Nationality', ja: '国籍', zh: '国籍', vi: 'Quốc tịch', th: 'สัญชาติ', ru: 'Гражданство', id: 'Kebangsaan' },
  blood: { ko: '혈액형', en: 'Blood type', ja: '血液型', zh: '血型', vi: 'Nhóm máu', th: 'กรุ๊ปเลือด', ru: 'Группа крови', id: 'Gol. darah' },
  mbti: { ko: 'MBTI', en: 'MBTI', ja: 'MBTI', zh: 'MBTI', vi: 'MBTI', th: 'MBTI', ru: 'MBTI', id: 'MBTI' },
  hobby: { ko: '취미', en: 'Hobbies', ja: '趣味', zh: '爱好', vi: 'Sở thích', th: 'งานอดิเรก', ru: 'Хобби', id: 'Hobi' },
  specialty: { ko: '특기', en: 'Specialty', ja: '特技', zh: '特长', vi: 'Sở trường', th: 'ความสามารถพิเศษ', ru: 'Особенности', id: 'Keahlian' },
  dream: { ko: '장래희망', en: 'Dream', ja: '将来の夢', zh: '理想', vi: 'Ước mơ', th: 'ความฝัน', ru: 'Мечта', id: 'Cita-cita' },
  about: { ko: '자기소개', en: 'About me', ja: '自己紹介', zh: '自我介绍', vi: 'Giới thiệu', th: 'แนะนำตัว', ru: 'О себе', id: 'Tentang saya' },
} satisfies Record<LabelId, L8>;

/** Profile rows (7853:34465) — the value is the sheet's 정이 row. */
const PROFILE: { label: LabelId; key: string; ko: string }[] = [
  { label: 'born', key: 'Greeting_BirthDayContent', ko: '2006년 7월 31일' },
  { label: 'from', key: 'Greeting_HomeTownContent', ko: '대한민국 경기도' },
  { label: 'nationality', key: 'Greeting_NationalityContent', ko: '대한민국' },
  { label: 'blood', key: 'Greeting_BloodTypeContent', ko: 'O형' },
  { label: 'mbti', key: 'Greeting_MBTIContent', ko: 'ENTJ' },
];

/**
 * Detail rows (7853:34487): 취미 / 특기 / 장래희망 / 자기소개, each a sheet
 * label row (`Greeting_Hobby`, `Greeting_Specialty` …) over its `…Content` row.
 */
const DETAILS: { label: LabelId; key: string; ko: string }[] = [
  { label: 'hobby', key: 'Greeting_HobbyContent', ko: 'K-POP 댄스, 맛집 탐방, 디저트 카페 방문, 테니스, 골프' },
  { label: 'specialty', key: 'Greeting_SpecialtyContent', ko: '다국어 회화 능력, 노래 등' },
  { label: 'dream', key: 'Greeting_FutureHopeContent', ko: '' },
  { label: 'about', key: 'Greeting_IntrodutionContent', ko: '' },
];

/** One topic of 취미생활 or 건강습관: a photo and a caption read from the sheet,
 *  with authored copy (8 languages) behind it where the sheet has none. */
interface Topic {
  id: string;
  labelKey: string;
  label: L8;
  photo: string;
  titleKey: string;
  bodyKey: string;
  title?: L8;
  body?: L8;
}

/** 취미생활: the name is the sheet's `Greeting_Hobby_<n>` row, the caption its `…_Desc_1` (title) /
 *  `…_Desc_2` (body). */
const HOBBIES: Topic[] = [
  {
    id: 'kpop',
    labelKey: 'Greeting_Hobby_First',
    label: { ko: 'K-POP', en: 'K-POP', ja: 'K-POP', zh: 'K-POP', vi: 'K-POP', th: 'K-POP', ru: 'K-POP', id: 'K-POP' },
    photo: hobbyKpop,
    titleKey: 'Greeting_Hobby_First_Desc_1',
    bodyKey: 'Greeting_Hobby_First_Desc_2',
  },
  {
    id: 'golf',
    labelKey: 'Greeting_Hobby_Second',
    label: { ko: '골프', en: 'Golf', ja: 'ゴルフ', zh: '高尔夫', vi: 'Golf', th: 'กอล์ฟ', ru: 'Гольф', id: 'Golf' },
    photo: hobbyGolf,
    titleKey: 'Greeting_Hobby_Second_Desc_1',
    bodyKey: 'Greeting_Hobby_Second_Desc_2',
  },
  {
    id: 'tennis',
    labelKey: 'Greeting_Hobby_Third',
    label: { ko: '테니스', en: 'Tennis', ja: 'テニス', zh: '网球', vi: 'Tennis', th: 'เทนนิส', ru: 'Теннис', id: 'Tenis' },
    photo: hobbyTennis,
    titleKey: 'Greeting_Hobby_Third_Desc_1',
    bodyKey: 'Greeting_Hobby_Third_Desc_2',
  },
];
/** 건강습관: the same, from `Greeting_Healthy_Habit_<n>`. The authored copy is the per-language fallback. */
const HEALTH: Topic[] = [
  {
    id: 'neck',
    labelKey: 'Greeting_Healthy_Habit_First',
    label: { ko: '목·어깨', en: 'Neck & shoulders', ja: '首・肩', zh: '颈部·肩膀', vi: 'Cổ & vai', th: 'คอ·ไหล่', ru: 'Шея и плечи', id: 'Leher & bahu' },
    photo: healthNeck,
    titleKey: 'Greeting_Healthy_Habit_First_Desc_1',
    bodyKey: 'Greeting_Healthy_Habit_First_Desc_2',
    title: {
      ko: '오색시장을 즐기는 만큼 몸도 가볍게 풀어보세요.',
      en: 'Enjoy Osaek Market — and loosen up your body too.',
      ja: 'オセク市場を楽しむ分、体も軽くほぐしましょう。',
      zh: '尽情逛五色市场，也让身体轻松舒展一下吧。',
      vi: 'Vui chơi ở chợ Osaek, và thả lỏng cơ thể nữa nhé.',
      th: 'เที่ยวตลาดโอแซกให้สนุก แล้วยืดเหยียดร่างกายให้สบายด้วย',
      ru: 'Гуляете по рынку Осаек — дайте отдых и телу.',
      id: 'Nikmati Pasar Osaek, dan regangkan tubuh juga.',
    },
    body: {
      ko: '오색시장 곳곳을 둘러보며 쌓인 목과 어깨의 긴장을 가볍게 풀어보세요. 화면 속 동작을 천천히 따라 하며 몸을 리프레시하고, 더욱 편안하게 오색시장을 즐겨보세요.',
      en: 'Ease the tension in your neck and shoulders from exploring the market. Follow the moves on screen slowly to refresh your body, then enjoy Osaek Market in comfort.',
      ja: '市場を巡って溜まった首と肩の緊張を軽くほぐしましょう。画面の動きをゆっくり真似して体をリフレッシュし、もっと快適にオセク市場を楽しんでください。',
      zh: '逛市场累积的颈肩紧张，来轻轻放松一下吧。跟着画面中的动作慢慢做，让身体焕然一新，更舒适地享受五色市场。',
      vi: 'Thả lỏng cổ và vai sau khi dạo quanh chợ. Chậm rãi làm theo động tác trên màn hình để làm mới cơ thể và tận hưởng chợ Osaek thoải mái hơn.',
      th: 'คลายความตึงที่คอและไหล่หลังเดินเที่ยวทั่วตลาด ทำตามท่าบนหน้าจออย่างช้า ๆ เพื่อให้ร่างกายสดชื่น แล้วเที่ยวตลาดโอแซกได้สบายยิ่งขึ้น',
      ru: 'Снимите напряжение в шее и плечах после прогулки по рынку. Медленно повторяйте движения с экрана, освежитесь и наслаждайтесь рынком Осаек с удобством.',
      id: 'Lemaskan leher dan bahu yang tegang setelah berkeliling pasar. Ikuti gerakan di layar perlahan untuk menyegarkan tubuh, lalu nikmati Pasar Osaek dengan nyaman.',
    },
  },
  {
    id: 'waist',
    labelKey: 'Greeting_Healthy_Habit_Second',
    label: { ko: '허리', en: 'Back', ja: '腰', zh: '腰部', vi: 'Lưng', th: 'หลัง', ru: 'Спина', id: 'Pinggang' },
    photo: healthWaist,
    titleKey: 'Greeting_Healthy_Habit_Second_Desc_1',
    bodyKey: 'Greeting_Healthy_Habit_Second_Desc_2',
    title: {
      ko: '지친 몸, 잠시 쉬어가세요.',
      en: 'Tired? Take a short break.',
      ja: '疲れた体、少しひと休みしましょう。',
      zh: '身体累了，稍微休息一下吧。',
      vi: 'Mệt rồi, nghỉ ngơi một chút nhé.',
      th: 'เหนื่อยแล้ว พักสักครู่นะ',
      ru: 'Устали? Сделайте небольшую паузу.',
      id: 'Lelah? Istirahat sejenak, yuk.',
    },
    body: {
      ko: '오색시장 곳곳을 둘러보느라 뻐근해진 몸을 가볍게 풀어보세요.\n간단한 스트레칭으로 몸의 긴장을 풀고, 편안한 마음으로 오색시장 여행을 이어가세요.',
      en: 'Loosen up a body stiff from walking around the market.\nA few simple stretches ease the tension, so you can carry on exploring Osaek Market relaxed.',
      ja: '市場を巡ってこわばった体を軽くほぐしましょう。\n簡単なストレッチで緊張をほぐし、ゆったりした気分でオセク市場の旅を続けてください。',
      zh: '逛市场逛得身体僵硬了，来轻轻舒展一下吧。\n简单的拉伸让身体放松，带着轻松的心情继续五色市场之旅。',
      vi: 'Thả lỏng cơ thể mỏi nhừ sau khi dạo quanh chợ.\nVài động tác giãn cơ đơn giản giúp bạn thư giãn để tiếp tục khám phá chợ Osaek.',
      th: 'ยืดร่างกายที่ปวดเมื่อยจากการเดินเที่ยวตลาด\nยืดเหยียดง่าย ๆ ช่วยคลายความตึง แล้วเที่ยวตลาดโอแซกต่ออย่างสบายใจ',
      ru: 'Разомните тело, уставшее от прогулки по рынку.\nПростая растяжка снимет напряжение — и можно спокойно продолжать путешествие по рынку Осаек.',
      id: 'Regangkan tubuh yang pegal setelah berkeliling pasar.\nPeregangan sederhana melepas ketegangan, agar bisa lanjut menjelajahi Pasar Osaek dengan santai.',
    },
  },
  {
    id: 'refresh',
    labelKey: 'Greeting_Healthy_Habit_Third',
    label: { ko: '기분전환', en: 'Refresh', ja: '気分転換', zh: '换换心情', vi: 'Thư giãn', th: 'เปลี่ยนอารมณ์', ru: 'Перезагрузка', id: 'Segarkan diri' },
    photo: healthRefresh,
    titleKey: 'Greeting_Healthy_Habit_Third_Desc_1',
    bodyKey: 'Greeting_Healthy_Habit_Third_Desc_2',
    title: {
      ko: '잠시 멈춰, 기분 좋은 에너지를 채워보세요.',
      en: 'Pause for a moment and recharge.',
      ja: 'ちょっと立ち止まって、心地よいエネルギーを満たしましょう。',
      zh: '停下片刻，补充满满的好能量吧。',
      vi: 'Dừng lại một chút và nạp năng lượng tích cực.',
      th: 'หยุดพักสักครู่ แล้วเติมพลังดี ๆ ให้ตัวเอง',
      ru: 'Остановитесь на минуту и наберитесь сил.',
      id: 'Berhenti sejenak dan isi ulang energi.',
    },
    body: {
      ko: '간단한 스트레칭을 따라 하며 긴장을 풀고, 여행 중 쌓인 피로를 자연스럽게 덜어보세요. 잠깐의 휴식이 여행을 더욱 즐겁게 만드는 특별한 시간이 될 거예요.',
      en: 'Follow some simple stretches to unwind and let the tiredness of the trip fade. A short break can make the rest of your trip even more enjoyable.',
      ja: '簡単なストレッチを真似して緊張をほぐし、旅の疲れを自然に和らげましょう。少しの休憩が旅をもっと楽しくする特別な時間になります。',
      zh: '跟着简单的拉伸放松身心，自然缓解旅途中积累的疲劳。短暂的休息会让旅程更加愉快。',
      vi: 'Làm theo vài động tác giãn cơ để thư giãn và xua tan mệt mỏi của chuyến đi. Một chút nghỉ ngơi sẽ khiến chuyến đi thêm vui vẻ.',
      th: 'ทำตามท่ายืดง่าย ๆ เพื่อผ่อนคลายและคลายความเหนื่อยล้าจากการเดินทาง การพักสั้น ๆ จะทำให้การเที่ยวสนุกยิ่งขึ้น',
      ru: 'Повторите простую растяжку, расслабьтесь и снимите усталость в дороге. Короткий перерыв сделает поездку ещё приятнее.',
      id: 'Ikuti peregangan sederhana untuk rileks dan hilangkan lelah perjalanan. Istirahat singkat membuat perjalanan makin menyenangkan.',
    },
  },
];

/** 정이's Instagram, and 인사's TikTok in the other slot (정이 has none) — QR
 *  codes are generated from these, inside the frame's navy tile. */
const SOCIAL_LINKS = [
  { id: 'tiktok', icon: tiktokIcon, url: 'https://www.tiktok.com/@insa.world' },
  { id: 'instagram', icon: instaIcon, url: 'https://www.instagram.com/jeong.i_stagram' },
];

/** Sheet text with the sheet's literal two-character "\\n" (sometimes followed
 *  by a real line break) turned into one real newline — the text nodes render
 *  newlines with `white-space: pre-line`. */
const st = (key: string, lang: Lang, fallback?: L8): string =>
  sheetText(key, lang, fallback).replace(/\\n(\r?\n)?/g, '\n');
const fromSheet = (key: string, lang: Lang, ko: string): string => st(key, lang, ko ? { ko } : undefined);
const labelText = (id: LabelId, lang: Lang): string => st(LABEL_KEY[id], lang, LABEL[id]);

/** The tags are what visitors search for on TikTok/Instagram, so they are never translated: Korean on
 *  the Korean screen, English on every other (Figma note on the other-language frames: 한국어/영어만 사용). */
function hashtags(lang: Lang): string[] {
  const tagLang: Lang = lang === 'ko' ? 'ko' : 'en';
  return [
    hashPill(sheetText('Greeting_Tag1', tagLang, { ko: 'JEONGE', en: 'JEONGE' })),
    hashPill(sheetText('Greeting_Tag2', tagLang, { ko: '정이', en: 'JEONG-I' })),
    hashPill(sheetText('Greeting_Tag3', tagLang, { ko: '안녕 정이', en: 'Hello Jeong-i' })),
  ].filter(Boolean);
}

const toTopic = (topic: Topic, lang: Lang): HelloTopic => ({
  id: topic.id,
  name: st(topic.labelKey, lang, topic.label),
  title: st(topic.titleKey, lang, topic.title),
  body: st(topic.bodyKey, lang, topic.body),
  photo: topic.photo,
});

/** Customer-display clips (재생조건 Greeting-2 / Greeting-3): each tab plays its own in turn. */
const DISPLAY_SCREEN: Record<HelloTab, string> = {
  profile: 'hello',
  hobbies: 'hello_hobby',
  health: 'hello_stretch',
};

const PANEL_VARS = {
  '--hello-mode-push': 'var(--osan-mode-push, 0px)',
  '--hello-name-tint': '#d3dfec',
} as CSSProperties;

interface OsanHelloProps {
  controller: KioskController;
}

export function OsanHello({ controller }: OsanHelloProps): JSX.Element {
  const goHome = (): void => controller.navigate('home', 'Back');
  const lang = useLanguageStore((s) => s.currentLanguage);
  const low = useAccessibilityStore((s) => s.lowReach);
  const [tab, setTab] = useState<HelloTab>('profile');

  useEffect(() => {
    void window.api.kiosk.setScreen(DISPLAY_SCREEN[tab]);
  }, [tab]);

  const field = (row: { label: LabelId; key: string; ko: string }) => ({
    label: labelText(row.label, lang),
    value: fromSheet(row.key, lang, row.ko),
  });

  return (
    <div style={{ display: 'contents' }}>
      <OsanPageBg />

      <OsanHeader title="안녕 '정이'" onHome={goHome} />

      <HelloPanel
        tabs={TABS.map(({ id, key, label }) => ({ id, label: st(key, lang, label) }))}
        tab={tab}
        onTab={setTab}
        video={helloVideo}
        name={field({ label: 'name', key: 'Greeting_NameContent', ko: '정이' })}
        profile={PROFILE.map(field)}
        details={DETAILS.map(field)}
        hobbies={HOBBIES.map((topic) => toTopic(topic, lang))}
        health={HEALTH.map((topic) => toTopic(topic, lang))}
        tags={hashtags(lang)}
        socials={SOCIAL_LINKS}
        vars={PANEL_VARS}
      />

      <OsanLeftNav onHome={goHome} />

      {/* 7853:34567 — the 상점 검색 promo (orange strip), which opens 검색. */}
      {!low && (
        <BannerSlot
          src={osanIconUrl('banner-course')}
          onClick={() => controller.navigate('search', '검색')}
          label={ui('searchShops', lang)}
        />
      )}
    </div>
  );
}
