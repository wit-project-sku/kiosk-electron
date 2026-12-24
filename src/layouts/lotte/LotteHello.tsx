/**
 * 안녕 로시 — the 안녕 '하영' page: 소개 is the B-08 card (8723:6681 — LotteHello.module.css), 취미생활 is
 * H-02 (10292:182970: portrait photo and text in turn, the same red band at the foot), 건강습관 the
 * same (10292:183076) closing on a 스마트 헬스케어 banner that opens 필미. 소개's hashtags and SNS QRs sit on B-08's red band at the foot (on the card's last
 * line in ♿, where the tab row takes the foot); the story tabs close on small hashtags.
 *
 * Every line is the 롯데 sheet's `Greeting_*` row (Localization_Lotte, 2026-11-24 — the same keys
 * 제주's 안녕 page reads): the page intro, the three tab names, the profile (label row + its
 * `…Content` row), each hobby and habit as name · headline (`_Desc_1`) · body (`_Desc_2`), and
 * `Greeting_Tag1..3`. 소개's portrait circle loops 로시's clip (hello-loci.mp4, 2026-12-10), as
 * 제주's 하영 does; each hobby and habit has its own photo (STORY_PHOTOS). A row the sheet has not
 * filled shows the slot line instead.
 */
import { belowModeBar } from './lowReach';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useLanguageStore } from '@renderer/store/languageStore';
import { LottePageFrame } from './LottePageFrame';
import { LotteTabRow } from './LotteTabRow';
import { lt } from './lotteText';
import { tc, type CopyKey } from './lotteCopy';
import { useVoiceIntro } from '@layouts/components/voice/intro';
import { LotteQr } from './LotteQr';
import { LOTTE_LINKS } from './lotteLinks';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import helloVideo from '@renderer/assets/videos/lotte/hello-loci.mp4';
import c from './lotteContent.module.css';
import h from './LotteHello.module.css';
import { useReportScreen } from './lotteScreenReport';

type Tab = 'intro' | 'hobby' | 'health';
const TABS: ReadonlyArray<{ id: Tab; label: string }> = [
  { id: 'intro', label: '소개' },
  { id: 'hobby', label: '취미생활' },
  { id: 'health', label: '건강습관' },
];
const SLOT = '자료를 받으면 표시합니다';
/** Tab name rows (Greeting_Category1..3), with the copy table's names as the fallback. */
const TAB_KEYS: Record<Tab, readonly [string, CopyKey]> = {
  intro: ['Greeting_Category1', 'Hello_Tab_Intro'],
  hobby: ['Greeting_Category2', 'Hello_Tab_Hobby'],
  health: ['Greeting_Category3', 'Hello_Tab_Health'],
};
/**
 * Profile rows as B-08 splits them: [label row, authored label]; the value is `<row>Content`.
 * FACTS sit beside the portrait under 이름, DETAILS run full width below the hairline.
 */
const FACTS: ReadonlyArray<readonly [string, string]> = [
  ['Greeting_BirthDay', '생일'],
  ['Greeting_HomeTown', '출신'],
  ['Greeting_Nationality', '국적'],
  ['Greeting_BloodType', '혈액형'],
  ['Greeting_MBTI', 'MBTI'],
];
const DETAILS: ReadonlyArray<readonly [string, string]> = [
  ['Greeting_Specialty', '특기'],
  ['Greeting_Hobby', '취미'],
  ['Greeting_FutureHope', '장래희망'],
  ['Greeting_Introdution', '자기소개'], // the sheet's own spelling
];
/** [name row, authored name]; the headline and body are `<row>_Desc_1` / `<row>_Desc_2`. */
const STORIES: Record<Exclude<Tab, 'intro'>, ReadonlyArray<readonly [string, string]>> = {
  // The 롯데 sheet numbers its hobbies (Greeting_Hobby_1..4, 2026-12) — the First/Second/Third
  // rows are 제주's and other kiosks', which the shared table would otherwise fall back to.
  hobby: [
    ['Greeting_Hobby_1', '한정판 시그니처 아트카드·포스터 수집'],
    ['Greeting_Hobby_2', '심야 영화 혼영(혼자 영화 보기)'],
    ['Greeting_Hobby_3', '영화관 꿀조합 간식 연구'],
    ['Greeting_Hobby_4', '필름 카메라 출사'],
  ],
  health: [
    ['Greeting_Healthy_Habit_First', '목 · 어깨'],
    ['Greeting_Healthy_Habit_Second', '허리'],
    ['Greeting_Healthy_Habit_Third', '기분전환'],
  ],
};
/**
 * Story photos by row, each placed as H-02 crops it in the 400 × 532 slot: [art, left, top, width,
 * height] in px (10292:183136 · 183149 · 183152). A row without one keeps the empty slot.
 */
const STORY_PHOTOS: Partial<Record<string, readonly [string, number, number, number, number]>> = {
  // 취미생활: H-02 sets each 4:5 shot at 440 × 550, centred in the slot (10488:25800 · 10474:23632 ·
  // 10488:25802 · 10474:23636).
  Greeting_Hobby_1: ['hello-hobby-1', -20, -9.18, 440, 550],
  Greeting_Hobby_2: ['hello-hobby-2', -20, -9.18, 440, 550],
  Greeting_Hobby_3: ['hello-hobby-3', -20, -9.18, 440, 550],
  Greeting_Hobby_4: ['hello-hobby-4', -20, -9.18, 440, 550],
  Greeting_Healthy_Habit_First: ['hello-health-1', -12.4, -0.25, 425.8, 532.25],
  Greeting_Healthy_Habit_Second: ['hello-health-2', -26.6, -16.75, 452.6, 565.75],
  Greeting_Healthy_Habit_Third: ['hello-health-3', -65.2, -66.25, 531.4, 664.25],
};
const TAG_KEYS = ['Greeting_Tag1', 'Greeting_Tag2', 'Greeting_Tag3'] as const;
/** B-08's photo grid: six slots, 3 across — 로시's portraits (hello-photo-1..6, 2026-12-23). */
const PHOTO_SLOTS = [1, 2, 3, 4, 5, 6];
/**
 * 건강습관's 필미 card (WIT 스마트 헬스케어 → AI 손톱). No sheet rows yet, so every language is
 * written here; a Greeting_Healthcare_* row in the sheet takes over when it is added.
 */
const CARE = {
  brand: {
    ko: 'WIT 스마트 헬스케어',
    en: 'WIT Smart Healthcare',
    ja: 'WIT スマートヘルスケア',
    zh: 'WIT 智能健康',
    vi: 'WIT Sức khỏe thông minh',
    th: 'WIT สมาร์ทเฮลธ์แคร์',
    ru: 'WIT Умное здоровье',
    id: 'WIT Kesehatan Pintar',
  },
  title: {
    ko: '스트레칭 후, 내 몸 상태가 궁금하다면?',
    en: 'Curious how your body is doing after stretching?',
    ja: 'ストレッチの後、体の調子が気になったら？',
    zh: '拉伸之后，想知道身体状态吗？',
    vi: 'Giãn cơ xong, muốn biết cơ thể thế nào?',
    th: 'ยืดเส้นเสร็จแล้ว อยากรู้สภาพร่างกายไหม?',
    ru: 'Хотите узнать, как вы себя чувствуете?',
    id: 'Habis peregangan, penasaran kondisi tubuh?',
  },
  desc: {
    ko: '손톱 사진 한 장이면 AI가 건강 상태를 바로 체크해 드려요.',
    en: 'One photo of your nails is all AI needs to check your health.',
    ja: '爪の写真1枚で、AIがすぐに健康状態をチェックします。',
    zh: '只需一张指甲照片，AI即可立即检查健康状况。',
    vi: 'Chỉ cần một tấm ảnh móng tay, AI sẽ kiểm tra sức khỏe ngay.',
    th: 'แค่รูปเล็บหนึ่งรูป AI ก็ตรวจสุขภาพให้ได้ทันที',
    ru: 'Одно фото ногтей — и ИИ сразу проверит ваше здоровье.',
    id: 'Cukup satu foto kuku, AI langsung cek kondisi kesehatan Anda.',
  },
  button: {
    ko: '손톱으로 건강체크',
    en: 'Nail health check',
    ja: '爪で健康チェック',
    zh: '指甲健康检查',
    vi: 'Kiểm tra sức khỏe qua móng',
    th: 'ตรวจสุขภาพจากเล็บ',
    ru: 'Здоровье по ногтям',
    id: 'Cek kesehatan kuku',
  },
} as const;
const TAG_SLOT = ['#해시태그 자리', '#해시태그 자리'];

/** 음성 안내 per tab (the 롯데 sheet's Text-to-speech_Script). */
const VOICE_INTROS: Record<Tab, readonly string[]> = {
  intro: ['lotte.hello'],
  hobby: ['lotte.hello.hobby'],
  health: ['lotte.hello.health'],
};

export function LotteHello({ controller }: { controller: KioskController }): JSX.Element {
  const [tab, setTab] = useState<Tab>('intro');
  useVoiceIntro(VOICE_INTROS[tab]);
  useReportScreen(`hello_${tab}`);
  const lang = useLanguageStore((s) => s.currentLanguage);
  const tags = TAG_KEYS.map((k) => lt(k, lang, '')).filter(Boolean);
  /** A row's cell in this language, or the 준비 중 line while the sheet has none. */
  const value = (key: string): string => lt(key, lang, { ko: SLOT, [lang]: tc('Data_Soon', lang) });
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  /** The hashtag pills, then the TikTok · Instagram logos with their QRs. */
  const footItems = (tagClass: string | undefined): JSX.Element => (
    <>
      {(tags.length > 0 ? tags : TAG_SLOT).map((t, i) => (
        <span key={`${t}-${i}`} className={tagClass}>
          {t}
        </span>
      ))}
      <div className={h.sns}>
        <img className={`${h.snsLogo} ${h.snsLogoRound}`} src={lotteIconUrl('sns-tiktok')} alt="TikTok" draggable={false} />
        <LotteQr className={h.qr} value={LOTTE_LINKS.snsTiktok} />
        <img className={h.snsLogo} src={lotteIconUrl('sns-instagram')} alt="Instagram" draggable={false} />
        <LotteQr className={h.qr} value={LOTTE_LINKS.snsInstagram} />
      </div>
    </>
  );
  return (
    <LottePageFrame
      controller={controller}
      title={lt('MainButton_Greeting', lang, '안녕 롯데')}
      subtitle={lt('Greeting_Introduce', lang, lt('MainButton_Greeting_Subtext', lang, '캐릭터를 소개합니다'))}
      showBanner={false}
      /* ♿: header under the bar, the tab row at the foot (LotteTabRow .tabsLow). */
      lowReachModeBar
      lowReachShift={belowModeBar()}
    >
      <LotteTabRow
        tabs={TABS.map((x) => ({
          ...x,
          label: lt(TAB_KEYS[x.id][0], lang, { [lang]: tc(TAB_KEYS[x.id][1], lang) }),
        }))}
        value={tab}
        onChange={setTab}
      />
      <div className={`${c.body} ${lowReach ? c.bodyAboveTabs : c.bodyBelowTabs}`}>
        <div
          className={`${c.scroll} ${
            tab === 'intro'
              ? lowReach
                ? h.scrollIntroLow
                : h.scrollIntro
              : `${h.storyList} ${lowReach ? '' : h.storyListBand}`
          }`}
        >
          {tab === 'intro' ? (
            <div className={`${h.card} ${lowReach ? '' : h.cardBelowTabs}`}>
              <div className={h.top}>
                {/* Muted + playsInline so Chromium autoplays it (an unmuted clip is blocked and
                    sits on its first frame); no controls, as on 제주's 하영 (JejuHello). */}
                <video
                  className={h.portrait}
                  src={helloVideo}
                  poster={lotteIconUrl('hello-portrait')}
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="auto"
                  disablePictureInPicture
                />
                <div className={h.facts}>
                  <div className={`${h.fact} ${h.factName}`}>
                    <span className={h.key}>{lt('Greeting_Name', lang, '이름')}</span>
                    <span className={h.nameChip}>{lt('Greeting_NameContent', lang, '캐릭터 이름')}</span>
                  </div>
                  {FACTS.map(([label, authored]) => (
                    <div key={label} className={h.fact}>
                      <span className={h.key}>{lt(label, lang, authored)}</span>
                      <span className={h.val}>{value(`${label}Content`)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <img className={h.divider} src={lotteIconUrl('hello-divider')} alt="" draggable={false} />
              {/* B-08: the longer rows, then a 3 × 2 grid of 로시's portraits. The whole card
                  scrolls; LotteScrollbar draws the thumb. */}
              <div className={h.lower}>
                <div className={h.details}>
                  {DETAILS.map(([label, authored]) => (
                    <div key={label} className={h.detail}>
                      <span className={h.key}>{lt(label, lang, authored)}</span>
                      <span className={h.val}>{value(`${label}Content`)}</span>
                    </div>
                  ))}
                </div>
                <div className={h.photos}>
                  {PHOTO_SLOTS.map((n) => (
                    <img
                      key={n}
                      className={h.photo}
                      src={lotteIconUrl(`hello-photo-${n}`)}
                      alt=""
                      draggable={false}
                    />
                  ))}
                </div>
              </div>
              {/* ♿ keeps the hashtags + SNS on the card's last line: the tab row sits at the foot. */}
              {lowReach && <div className={h.foot}>{footItems(h.tag)}</div>}
            </div>
          ) : (
            /* H-02 취미생활 (10292:182970) · 건강습관 (10292:183076): white panels, a 400 × 532
               portrait photo and the text in turn left · right, each row's photo from STORY_PHOTOS. 건강습관 closes on the 스마트 헬스케어 banner → 필미. */
            <>
              {STORIES[tab].map(([key, authored], i) => {
                const head = lt(`${key}_Desc_1`, lang, '');
                const photo = STORY_PHOTOS[key];
                return (
                  <div key={key} className={`${h.story} ${i % 2 ? h.storyRev : ''}`} data-story={key}>
                    <div className={h.storyPhoto}>
                      {photo && (
                        <img
                          src={lotteIconUrl(photo[0])}
                          alt=""
                          draggable={false}
                          style={{ left: photo[1], top: photo[2], width: photo[3], height: photo[4] }}
                        />
                      )}
                    </div>
                    <div className={h.storyText}>
                      <div className={h.storyTitle}>
                        <b className={h.storyName}>{lt(key, lang, authored)}</b>
                        {head && <strong className={h.storyHead}>{head}</strong>}
                      </div>
                      <p className={h.storyBody}>{value(`${key}_Desc_2`)}</p>
                    </div>
                  </div>
                );
              })}
              {tab === 'health' && (
                <div className={h.care} data-voice-state="healthcare">
                  <div className={h.careText}>
                    <div className={h.careBrand}>
                      <span className={h.careBadge}>
                        <img src={lotteIconUrl('hello-fillme-badge')} alt="" draggable={false} />
                      </span>
                      {lt('Greeting_Healthcare_Brand', lang, CARE.brand)}
                    </div>
                    <b className={h.careTitle}>
                      {lt('Greeting_Healthcare_Title', lang, CARE.title)}
                    </b>
                    <p className={h.careBody}>
                      {lt('Greeting_Healthcare_Desc', lang, CARE.desc)}
                    </p>
                    <button type="button" className={h.careCta} onClick={() => controller.navigate('fillme', '필미')}>
                      {lt('Greeting_Healthcare_Button', lang, CARE.button)}
                      {'  →'}
                    </button>
                  </div>
                  <img className={h.careIcon} src={lotteIconUrl('hello-health')} alt="" draggable={false} />
                </div>
              )}
              {lowReach && <div className={h.foot}>{footItems(h.tag)}</div>}
            </>
          )}
        </div>
      </div>
      {/* B-08: the hashtags and SNS on a red band across the artboard's foot (y3641). */}
      {!lowReach && <div className={h.band}>{footItems(h.bandTag)}</div>}
    </LottePageFrame>
  );
}
