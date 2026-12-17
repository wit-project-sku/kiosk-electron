/**
 * 안녕 로시 — the 안녕 '하영' page: 소개 is the B-08 card (8723:6681 — LotteHello.module.css), 취미생활 and 건강습관 stack text and
 * photo in turn. 소개's hashtags and SNS QRs sit on B-08's red band at the foot (on the card's last
 * line in ♿, where the tab row takes the foot); the story tabs close on small hashtags.
 *
 * Every line is the 롯데 sheet's `Greeting_*` row (Localization_Lotte, 2026-11-24 — the same keys
 * 제주's 안녕 page reads): the page intro, the three tab names, the profile (label row + its
 * `…Content` row), each hobby and habit as name · headline (`_Desc_1`) · body (`_Desc_2`), and
 * `Greeting_Tag1..3`. 소개's portrait circle loops 로시's clip (hello-loci.mp4, 2026-12-10), as
 * 제주's 하영 does; the hobby and habit photos are slots until the character team's material
 * arrives. A row the sheet has not filled shows the slot line instead.
 */
import { belowModeBar } from './lowReach';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useLanguageStore } from '@renderer/store/languageStore';
import { LottePageFrame } from './LottePageFrame';
import { LotteTabRow } from './LotteTabRow';
import { lt } from './lotteText';
import { slot, tc, type CopyKey } from './lotteCopy';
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
const TAG_KEYS = ['Greeting_Tag1', 'Greeting_Tag2', 'Greeting_Tag3'] as const;
/** B-08's photo grid: six slots, 3 across. */
const PHOTO_SLOTS = [1, 2, 3, 4, 5, 6];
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
        <div className={`${c.scroll} ${tab === 'intro' ? (lowReach ? h.scrollIntroLow : h.scrollIntro) : ''}`}>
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
              {/* B-08: the longer rows, then a 3 × 2 photo grid (grey slots until the character
                  team's pictures arrive). The whole card scrolls; LotteScrollbar draws the thumb. */}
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
                    <div key={n} className={h.photo} />
                  ))}
                </div>
              </div>
              {/* ♿ keeps the hashtags + SNS on the card's last line: the tab row sits at the foot. */}
              {lowReach && <div className={h.foot}>{footItems(h.tag)}</div>}
            </div>
          ) : (
            STORIES[tab].map(([key, authored], i) => {
              const head = lt(`${key}_Desc_1`, lang, '');
              return (
                <div key={key} className={c.panel}>
                  <div className={`${c.storyRow} ${i % 2 ? c.storyRowRev : ''}`}>
                    <div className={c.storyPhoto}>{slot('사진 자리', lang)}</div>
                    <div className={c.storyText}>
                      <b>{lt(key, lang, authored)}</b>
                      {head && <strong className={c.storyHead}>{head}</strong>}
                      <span>{value(`${key}_Desc_2`)}</span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
          {tab !== 'intro' && (
            <div className={c.tags}>
              {(tags.length > 0 ? tags : TAG_SLOT).map((t, i) => (
                <span key={`${t}-${i}`} className={c.hash}>
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
      {/* B-08: the hashtags and SNS on a red band across the artboard's foot (y3641). */}
      {tab === 'intro' && !lowReach && <div className={h.band}>{footItems(h.bandTag)}</div>}
    </LottePageFrame>
  );
}
