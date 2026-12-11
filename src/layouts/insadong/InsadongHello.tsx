import { Fragment, useEffect, useRef, useState } from 'react';
import type { SupportedLanguage } from '@shared/types/kiosk';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useLang } from '@renderer/lib/i18n';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { t } from '@renderer/lib/loc';
import { useFitText } from '@layouts/components/fitText';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import portrait from '@renderer/assets/photos/insadong/hello/portrait.png';
import helloVideo from '@renderer/assets/videos/insadong/hello-insa.mp4';
import tiktokIcon from '@renderer/assets/photos/insadong/hello/asset-1.png';
import instaIcon from '@renderer/assets/photos/insadong/hello/asset-2.png';
import hobbyKpop from '@renderer/assets/photos/insadong/hello/hobby-kpop.jpg';
import hobbyGolf from '@renderer/assets/photos/insadong/hello/hobby-golf.jpg';
import hobbyTennis from '@renderer/assets/photos/insadong/hello/hobby-tennis.jpg';
import stretch1 from '@renderer/assets/photos/insadong/hello/stretch-1.jpg';
import stretch2 from '@renderer/assets/photos/insadong/hello/stretch-2.jpg';
import stretch3 from '@renderer/assets/photos/insadong/hello/stretch-3.jpg';
import { QRCodeSVG } from 'qrcode.react';
import { InsadongHeader } from './InsadongHeader';
import { InsadongLeftNav } from './InsadongLeftNav';
import styles from './InsadongHello.module.css';

type Lang = SupportedLanguage;

/** Sheet cells are one block with newlines. Each line is a row on the card. */
function sheetLines(keys: readonly string[], lang: Lang): string[] {
  /* A few cells carry a typed backslash-n rather than a real line break
     (Greeting_Hobby_Second_Desc_2, Greeting_IntrodutionContent), so split on both. */
  return keys
    .flatMap((key) => t(key, lang).split(/\\n|\n+/))
    .map((s) => s.trim())
    .filter(Boolean);
}

const TABS = ['Greeting_Category1', 'Greeting_Category2', 'Greeting_Category3'] as const;

const PROFILE_ROWS: [string, string][] = [
  ['Greeting_BirthDay', 'Greeting_BirthDayContent'],
  ['Greeting_HomeTown', 'Greeting_HomeTownContent'],
  ['Greeting_Nationality', 'Greeting_NationalityContent'],
  ['Greeting_BloodType', 'Greeting_BloodTypeContent'],
  ['Greeting_MBTI', 'Greeting_MBTIContent'],
];

/** Figma profile order. The words come from Localization (Greeting_*). */
const DETAIL_ROWS: [string, string][] = [
  ['Greeting_Specialty', 'Greeting_SpecialtyContent'],
  ['Greeting_Hobby', 'Greeting_HobbyContent'],
  ['Greeting_FutureHope', 'Greeting_FutureHopeContent'],
  ['Greeting_Introdution', 'Greeting_IntrodutionContent'],
];

/**
 * 취미생활 cards. Titles are correct — the sheet carries
 * `Greeting_Hobby_First/Second/Third` 8/8.
 *
 * The bodies are `_Desc_1` (a one-line hook) + `_Desc_2` (the paragraph); the
 * old single `_Content` cell no longer exists. Each renders as its own row on
 * the card, which is how `sheetLines` already lays out a multi-line cell.
 */
const HOBBIES = [
  { title: 'Greeting_Hobby_First', body: ['Greeting_Hobby_First_Desc_1', 'Greeting_Hobby_First_Desc_2'], image: hobbyKpop },
  { title: 'Greeting_Hobby_Second', body: ['Greeting_Hobby_Second_Desc_1', 'Greeting_Hobby_Second_Desc_2'], image: hobbyGolf },
  { title: 'Greeting_Hobby_Third', body: ['Greeting_Hobby_Third_Desc_1', 'Greeting_Hobby_Third_Desc_2'], image: hobbyTennis },
] as const;

/**
 * 건강습관 cards.
 *
 * ★ `Greeting_Healthy_Habit_*`, not `Greeting_Stretching_*` (corrected
 * 2026-09-30). The sheet has never carried a single `Stretching` row, so every
 * title AND body on this tab fell back to its authored Korean in all eight
 * languages. The content was there the whole time under this name — verified
 * 8/8 in the kiosk's own translations table ("목·어깨" / "Neck and shoulders" /
 * "首・肩").
 *
 * The bodies follow the same `_Desc_1` + `_Desc_2` split as HOBBIES.
 */
const HEALTH = [
  { title: 'Greeting_Healthy_Habit_First', body: ['Greeting_Healthy_Habit_First_Desc_1', 'Greeting_Healthy_Habit_First_Desc_2'], image: stretch1 },
  { title: 'Greeting_Healthy_Habit_Second', body: ['Greeting_Healthy_Habit_Second_Desc_1', 'Greeting_Healthy_Habit_Second_Desc_2'], image: stretch2 },
  { title: 'Greeting_Healthy_Habit_Third', body: ['Greeting_Healthy_Habit_Third_Desc_1', 'Greeting_Healthy_Habit_Third_Desc_2'], image: stretch3 },
] as const;

const TAGS = ['Greeting_Tag1', 'Greeting_Tag2', 'Greeting_Tag3'] as const;
/** 인사's accounts. The codes are generated from these URLs — the shipped PNG
 *  codes they replace no longer opened the accounts. */
const SOCIAL_LINKS = [
  { id: 'tiktok', icon: tiktokIcon, url: 'https://www.tiktok.com/@insa.world' },
  { id: 'instagram', icon: instaIcon, url: 'https://www.instagram.com/insa_stagram' },
];

function HelloFooter({ lang, wide }: { lang: Lang; wide: boolean }): JSX.Element {
  return (
    <div className={styles.footer}>
      {TAGS.map((key) => (
        <span key={key} className={`${styles.hashtag} ${wide ? styles.hashtagLong : ''}`}>
          {t(key, lang)}
        </span>
      ))}
      <div className={styles.socials}>
        {SOCIAL_LINKS.map((s) => (
          <Fragment key={s.id}>
            <img className={styles.socialIcon} src={s.icon} alt="" draggable={false} />
            <div className={styles.socialQr}>
              <QRCodeSVG value={s.url} level="M" />
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );
}

interface InsadongHelloProps {
  controller: KioskController;
  debug?: boolean;
}

/** 안녕 '인사' — profile / hobbies / health. Copy is Localization Greeting_*. */
export function InsadongHello({ controller }: InsadongHelloProps): JSX.Element {
  const banner = useRotatingBanner();
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const goHome = (): void => controller.navigate('home', 'Back');
  const lang = useLang();
  const wide = lang !== 'ko';
  const tabsRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState(0);

  useEffect(() => {
    const key = tab === 1 ? 'hello_hobby' : tab === 2 ? 'hello_stretch' : 'hello';
    void window.api.kiosk.setScreen(key);
  }, [tab]);

  useFitText(tabsRef, styles.tab, wide, 0.72, TABS.map((key) => t(key, lang)).join('|'));
  useFitText(cardRef, styles.profileCard, wide && tab === 0, 0.6, `${lang}|${tab}`, 'height');

  return (
    <>
      {iconUrl('bg') && <img className={styles.bg} src={iconUrl('bg')} alt="" draggable={false} />}

      {/* The ID, not `t('MainButton_Greeting')`. InsadongHeader looks its prop up
          in i18n's TITLE_KEYS to resolve BOTH the title and the description, and
          a pre-localized string only matches that table in Korean — where the
          sheet's value happens to equal the id — so every other language lost
          the description even once the key was wired. Every other 인사동 page
          passes the id ("여기는 인사동", "환율", …); this one was the exception. */}
      <InsadongHeader title="안녕 '인사'" onHome={goHome} />

      <div className={styles.content}>
        <div ref={tabsRef} className={lowReach ? `${styles.tabs} ${styles.tabsLow}` : styles.tabs}>
          {TABS.map((key, i) => (
            <button
              key={key}
              type="button"
              className={`${styles.tab} ${wide ? styles.tabLong : ''} ${tab === i ? styles.tabSelected : ''}`}
              onClick={() => setTab(i)}
            >
              {t(key, lang)}
            </button>
          ))}
        </div>

        {tab === 0 && (
          <div ref={cardRef} className={`${styles.profileCard} ${wide ? styles.cardLong : ''}`}>
            <div className={styles.topRow}>
              <div className={styles.portrait}>
                {/* A looping, muted clip of 인사 (Hello_INSA_square, 6s) in place of the still.
                    The still stays as the poster so the circle is never empty while it loads. */}
                <video
                  src={helloVideo}
                  poster={portrait}
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="auto"
                  disablePictureInPicture
                />
              </div>
              <div className={styles.infoCol}>
                <div className={styles.nameRow}>
                  <span className={styles.label}>{t('Greeting_Name', lang)}</span>
                  <span className={styles.namePill}>{t('Greeting_NameContent', lang)}</span>
                </div>
                {PROFILE_ROWS.map(([labelKey, valueKey]) => (
                  <div key={labelKey} className={styles.field}>
                    <span className={styles.label}>{t(labelKey, lang)}</span>
                    <span className={styles.value}>{t(valueKey, lang)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className={styles.divider} />

            <div className={styles.detailsCol}>
              {DETAIL_ROWS.map(([labelKey, valueKey]) => (
                <div key={labelKey} className={styles.detail}>
                  <span className={styles.label}>{t(labelKey, lang)}</span>
                  <div className={styles.detailValue}>
                    {sheetLines([valueKey], lang).map((line, i) => (
                      <span key={i}>{line}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <HelloFooter lang={lang} wide={wide} />
          </div>
        )}

        {tab === 1 && (
          <div className={styles.stretchWrap}>
            <div className={`${styles.card} ${styles.stackCard} ${wide ? styles.cardLong : ''}`}>
              {HOBBIES.map((item, i) => (
                <div key={item.title} className={`${styles.hobby} ${i % 2 === 1 ? styles.hobbyReverse : ''}`}>
                  <div className={styles.hobbyText}>
                    <p className={styles.hobbyTitle}>{t(item.title, lang)}</p>
                    <div className={styles.hobbyBody}>
                      {sheetLines(item.body, lang).map((line, j) => (
                        <span key={j}>{line}</span>
                      ))}
                    </div>
                  </div>
                  <div className={styles.hobbyImg}>
                    <img src={item.image} alt="" draggable={false} />
                  </div>
                </div>
              ))}
              <HelloFooter lang={lang} wide={wide} />
            </div>
          </div>
        )}

        {tab === 2 && HEALTH[0] && (
          <div className={styles.stretchWrap}>
            <div className={`${styles.card} ${styles.stackCard} ${wide ? styles.cardLong : ''}`}>
              <div className={styles.stretchPhotos}>
                {HEALTH.map((item) => (
                  <div key={item.title} className={styles.stretchPhoto}>
                    <img src={item.image} alt="" draggable={false} />
                  </div>
                ))}
              </div>
              <div className={styles.stretchIntro}>
                <p className={styles.stretchIntroTitle}>{t(HEALTH[0].title, lang)}</p>
                <div className={styles.stretchIntroBody}>
                  {sheetLines(HEALTH[0].body, lang).map((line, j) => (
                    <span key={j}>{line}</span>
                  ))}
                </div>
              </div>
              <div className={styles.stretchSections}>
                {HEALTH.slice(1).map((item) => (
                  <div key={item.title} className={styles.stretchSection}>
                    <p className={styles.stretchSecTitle}>{t(item.title, lang)}</p>
                    <div className={styles.stretchSecBody}>
                      {sheetLines(item.body, lang).map((line, j) => (
                        <span key={j}>{line}</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <HelloFooter lang={lang} wide={wide} />
            </div>
          </div>
        )}
      </div>

      <InsadongLeftNav onHome={goHome} />

      {banner && !lowReach && (
        <button type="button" className={styles.banner} onClick={() => controller.startPhoto()} aria-label="가상 한복 체험">
          <img src={banner} alt="" draggable={false} />
        </button>
      )}
    </>
  );
}
