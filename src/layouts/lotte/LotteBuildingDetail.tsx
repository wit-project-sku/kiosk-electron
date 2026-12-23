/**
 * 건물 상세 (W012) — Figma 잠실-W012 (15:1174), 2026-12-01. Opened by a home building tile in place of
 * 건물 안내 (LotteBuilding), which W013 · W014 keep until their frames are done.
 *
 * Photo hero fading into the page, the building's headline and introduction, '어떤 정보를
 * 찾으시나요?' with two buttons, and the '지금 가장 핫한 곳은?' cards. Copy is the frames'
 * (lotteBuildingDetailData.ts) except the cards: GET /api/lotte/buildings' 핫스팟 for this building,
 * all of them (4 ~ 8; the list scrolls, with no scroll bar drawn — 2026-12-03), each opening the shared 상세
 * (LotteDetail, as '롯데' 뭐먹지 does) — the frame's three until the server first answers. The frames
 * differ slightly in type sizes and insets — one layout here, the 월드몰 frame's values.
 *
 * The first button (`opensIntro`) opens the building's 소개 page (잠실-롯데백화점상세 14:1105; 잠실
 * GUI 19:1458 for 월드몰 · 롯데월드 · 타워) — a 4248 ~ 4480-tall frame whose photo rows scroll under
 * its fixed upper part, also without a scroll bar; 뒤로 there returns to the 상세. Each page's tops and photo boxes are in its data.
 * The second (`opensFloors`) opens 층별안내 (LotteFloorGuide) on that building's plans.
 *
 * 음성 안내: lotte.building.detail · lotte.building.intro (key 2 reads the 소개 copy) · lotte.floors.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useFitText } from '@layouts/components/fitText';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import { buildingGuides } from './lotteBuildingData';
import {
  ASK_KEY,
  FOOTER_KEY,
  SORT_KEY,
  buildingDetail,
  detailKey,
  introKey,
  type BuildingDetail,
  type BuildingIntro,
} from './lotteBuildingDetailData';
import { lotteSite } from './lotteSample';
import { lt, ltLines } from './lotteText';
import { useLotteNav } from './lotteNav';
import { LotteBuilding } from './LotteBuilding';
import { useVoiceIntro } from '@layouts/components/voice/intro';
import { formatDate } from '@layouts/components/kioskDate';
import { LotteSideRail } from './LotteSideRail';
import { modeBarVars } from './lowReach';
import { LotteFloorGuide } from './LotteFloorGuide';
import { useFloorGuideUi } from './lotteFloorGuideData';
import { useLotteBuildings } from './lotteLive';
import { shopDetail } from './lotteDetailItem';
import { useDetailStore } from '@renderer/store/detailStore';
import { useLanguageStore } from '@renderer/store/languageStore';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { shopAddress, shopDescription, shopImages, shopName } from '@renderer/lib/shops';
import type { Lang } from '@renderer/lib/i18n';
import type { Attraction } from '@shared/types/attraction';
import { QRCodeSVG } from 'qrcode.react';
import { LOTTE_QR } from './LotteQr';
import { BUILDING_HOMEPAGE } from './lotteLinks';
import styles from './LotteBuildingDetail.module.css';
import { useReportScreen } from './lotteScreenReport';
import { ModeBar } from '@layouts/components/ModeBar';
import { BARRIER_FREE_KO_JEJU_LOTTE, barrierFreeTitle } from '@layouts/components/barrierFree';

/** Card tops: 2454, then every 460 (390 card + 70 gap). */
const SPOT_TOP = 2454;
const SPOT_STEP = 460;
const SPOT_GAP = 70;
/** Under the last card, as the frames leave it (3764 → 3840). */
const PAGE_FOOT = 76;
/**
 * Only the lower part of each page scrolls (2026-12-03): the 상세's cards, the 소개's photo rows and
 * closing line. The window opens this far above its first item and fades its content in over that
 * distance, so a row sliding up under the fixed part dissolves instead of being cut by a line.
 */
const LOWER_FADE = 40;
/** The headline + introduction block's height (CSS .intro): its top is its foot less this. */
const INTRO_BOX = 600;

const ARTBOARD_WIDTH = 2160;

/**
 * The headline + introduction block where a building's frame is not the layout's (홍대입구): its
 * foot and width here, the headline's size · spacing and the gap under it through the variables
 * the CSS reads (.headline · .body), so the fit's --fit still scales them.
 */
function introBlockStyle(detail: BuildingDetail): CSSProperties {
  const vars: Record<string, string> = {};
  if (detail.headlineSize) vars['--headline-size'] = `${detail.headlineSize}px`;
  if (detail.headlineSpacing) vars['--headline-spacing'] = `${detail.headlineSpacing}em`;
  if (detail.bodyGap) vars['--body-gap'] = `${detail.bodyGap}px`;
  return {
    ...(detail.introFoot ? { top: detail.introFoot - INTRO_BOX } : {}),
    ...(detail.introWidth ? { left: (ARTBOARD_WIDTH - detail.introWidth) / 2, width: detail.introWidth } : {}),
    ...vars,
  };
}

/** 음성 안내 (Text-to-speech_Script): the intro of whichever page of the `building` route shows. */
const VOICE_DETAIL = ['lotte.building.detail'] as const;
const VOICE_INTRO = ['lotte.building.intro'] as const;
const VOICE_FLOORS = ['lotte.floors'] as const;
/** 소개 rows: the copy column's distance from the artboard's edge, and its line heights (CSS). */
const FEATURE_GUTTER = 80;
const EYEBROW_LINE = 58;
const TITLE_LINE = 101.4;

/** The sheet's row for this language, else the frame's Korean. */
/** One cell; a break the sheet marks with the two characters `\n` is a line break (홍대입구's rows). */
const say = (key: string, lang: Lang, ko: string): string => lt(key, lang, ko).replace(/\\n/g, '\n');
/**
 * A hyphenated word stays on one line: a word joiner (U+2060) after its hyphen. The 상세's headline
 * and text are balanced into even lines, which otherwise breaks "high-" / "end".
 */
const unbroken = (text: string): string => text.replace(/(?<=\p{L})-(?=\p{L})/gu, '-\u2060');
/** Multi-line copy: one cell, its lines split at the breaks (`\n` in the sheet). */
const sayLines = (key: string, lang: Lang, ko: readonly string[]): string[] => ltLines(key, lang, ko.join('\n'));

function useDate(): string {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  return formatDate(now);
}

/**
 * ♿ low layout, as on the 롯데 pages that have no layout of their own: the mode bar over the top and
 * the page (photo, header, the window it scrolls) starting under it — `.rootLow` moves the stage.
 */
function DetailModeBar(): JSX.Element | null {
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const lang = useLanguageStore((st) => st.currentLanguage) as Lang;
  if (!lowReach) return null;
  return <ModeBar title={barrierFreeTitle(lang, BARRIER_FREE_KO_JEJU_LOTTE)} layer={3} />;
}
const useRootClass = (): string => {
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  return `${styles.root} ${lowReach ? styles.rootLow : ''}`;
};

/**
 * Top bar, 홈, the title pill and 뒤로 — the same on the 상세 and its 소개 page. The top bar is the
 * home's: the kiosk's own site line (not the building's) at the same place, so it does not jump
 * or change on the way in. 홈 · 뒤로 and the title sit where the shared header (LotteHeader) puts
 * them, with its icons, so they do not jump on the way to 층별안내 either (2026-12-04).
 */
function PageHeader({
  controller,
  detail,
  onHome,
  onBack,
}: {
  controller: KioskController;
  detail: BuildingDetail;
  onHome: () => void;
  onBack: () => void;
}): JSX.Element {
  const date = useDate();
  const lang = useLanguageStore((st) => st.currentLanguage) as Lang;
  /* A long title (other languages: "LOTTE DEPARTMENT STORE") widens the pill, then shrinks (CSS). */
  const title = say(detailKey(detail.code, 'Title'), lang, detail.title);
  const pillRef = useRef<HTMLDivElement>(null);
  useFitText(pillRef, styles.titlePill, true, 0.5, `${lang}|${title}`);
  const light = detail.light ? styles.light : '';
  const location = lotteIconUrl('ico-location');
  return (
    <>
      <div className={styles.topBar}>
        <div className={styles.topLeft}>
          {location && <img src={location} alt="" className={styles.locationIcon} draggable={false} />}
          <span className={styles.siteName}>{lotteSite(controller.kioskId).short}</span>
        </div>
        <span className={`${styles.date} ${light}`}>{date}</span>
      </div>
      <button type="button" className={styles.home} onClick={onHome} aria-label="홈">
        <img src={lotteIconUrl('hdr-home')} alt="" draggable={false} />
      </button>
      <div ref={pillRef} className={`${styles.titlePill} ${light}`}>
        <span className={styles.titleText}>{title}</span>
      </div>
      <button type="button" className={styles.back} onClick={onBack} aria-label="뒤로">
        <img src={lotteIconUrl('hdr-back')} alt="" draggable={false} />
      </button>
    </>
  );
}

function DetailPage({
  controller,
  detail,
  onIntro,
  onFloors,
  onFacilities,
}: {
  controller: KioskController;
  detail: BuildingDetail;
  onIntro: () => void;
  onFloors: () => void;
  onFacilities: () => void;
}): JSX.Element {
  const goHome = (): void => controller.navigate('home', '홈');
  const rootClass = useRootClass();
  const lang = useLanguageStore((st) => st.currentLanguage) as Lang;
  const setDetail = useDetailStore((st) => st.setItem);
  const buildings = useLotteBuildings();
  /* The server's 핫스팟 once it has answered (all of them, the list scrolls); until then the frame's. */
  const live = buildings && detail.floors ? buildings.find((x) => x.building === detail.floors)?.hotspots ?? [] : null;
  const count = live ? live.length : detail.spots.length;
  /* The cards' window: from just above the first card to the page's foot; its content is the list. */
  const listHeight = LOWER_FADE + count * SPOT_STEP - SPOT_GAP + PAGE_FOOT;
  /* Other languages: the 상세 button labels shrink together to fit; '인기순' within its box. */
  const infoRef = useRef<HTMLDivElement>(null);
  useFitText(infoRef, styles.infoLabel, true, 0.55, lang);
  const sortRef = useRef<HTMLSpanElement>(null);
  useFitText(sortRef, styles.hotSort, lang !== 'ko', 0.5, lang);
  /* Headline + introduction grow upward from the frames' foot (ja · ru run 3 lines) and shrink
     together only past the box's 600 or a three-line headline (CSS .intro · .headline). */
  const introRef = useRef<HTMLDivElement>(null);
  useFitText(introRef, styles.introFit, true, 0.6, `${lang}|${detail.code}`, 'height');
  const openSpot = (row: Attraction): void => {
    setDetail(shopDetail(row, 'building', detail.title, lang));
    controller.navigate('detail', `${detail.title}-${shopName(row, lang)}`);
  };

  return (
    <div className={rootClass} lang={lang} style={modeBarVars}>
      <DetailModeBar />
      <div className={styles.stage}>
        <div className={styles.detailPage}>
          <img
            src={lotteIconUrl(detail.hero)}
            alt=""
            className={styles.hero}
            style={{ opacity: detail.heroOpacity, ...(detail.heroHeight ? { height: detail.heroHeight } : {}) }}
            draggable={false}
          />
          <div className={`${styles.fade} ${styles[detail.fade]}`} />

          <PageHeader controller={controller} detail={detail} onHome={goHome} onBack={goHome} />

          <div
            className={`${styles.intro} ${styles.introFit}`}
            ref={introRef}
            style={introBlockStyle(detail)}
          >
            <p className={`${styles.headline} ${styles.introFit}`}>
              {unbroken(say(detailKey(detail.code, 'Headline'), lang, detail.headline))}
            </p>
            {/* A wider introduction than the block: centred on it, overhanging both sides alike (the
                rule's auto margins would leave it at the block's left edge). */}
            <p
              className={styles.body}
              style={detail.bodyWidth ? { width: detail.bodyWidth, marginLeft: `calc(50% - ${detail.bodyWidth / 2}px)` } : undefined}
            >
              {unbroken(say(detailKey(detail.code, 'Body'), lang, detail.body))}
            </p>
          </div>

          <div className={styles.infoCard} ref={infoRef}>
            <p className={styles.infoTitle}>{say(ASK_KEY, lang, '어떤 정보를 찾으시나요?')}</p>
            {detail.buttons.map((b, i) => {
              const cls = `${styles.infoBtn} ${i === 0 ? styles.infoBtnLeft : styles.infoBtnRight}`;
              const content = (
                <>
                  <span className={styles.infoIcon}>
                    <img src={lotteIconUrl(b.icon)} alt="" style={{ width: b.size, height: b.size }} draggable={false} />
                  </span>
                  <span className={styles.infoLabel}>{say(b.key, lang, b.label)}</span>
                </>
              );
              /* 소개 → the intro page, 층별안내 → the floor guide, 시설안내 → the 시설안내 list; a button
                 with none is drawn only. */
              const go =
                b.opensIntro && detail.intro
                  ? onIntro
                  : b.opensFloors && detail.floors
                    ? onFloors
                    : b.opensFacilities
                      ? onFacilities
                      : null;
              return go ? (
                <button key={i} type="button" className={`${cls} ${styles.infoBtnAction}`} onClick={go}>
                  {content}
                </button>
              ) : (
                <div key={i} className={cls}>
                  {content}
                </div>
              );
            })}
          </div>

          <p className={styles.hotTitle}>{say(detail.hotKey, lang, detail.hotTitle)}</p>
          <span className={styles.hotSort} ref={sortRef}>
            {say(SORT_KEY, lang, '인기순')}
          </span>
          {/* Everything above stays put; the cards scroll in this window. */}
          <div className={styles.lower} style={{ top: SPOT_TOP - LOWER_FADE }}>
            <div className={styles.lowerInner} style={{ height: listHeight }}>
              {live
                ? live.map((row, i) => (
                    <button
                      key={row.id}
                      type="button"
                      className={`${styles.spot} ${styles.spotAction}`}
                      style={{ top: LOWER_FADE + i * SPOT_STEP }}
                      onClick={() => openSpot(row)}
                    >
                      <span className={styles.spotName}>{shopName(row, lang)}</span>
                      <span className={styles.spotAddress}>{shopAddress(row, lang)}</span>
                      <span className={styles.spotDesc}>
                        <span className={styles.spotDescText}>{shopDescription(row, lang)}</span>
                      </span>
                      {/* A shop with no photo shows the 상세's no-image picture (LotteDetail · LotteShopRow). */}
                      {shopImages(row)[0] ? (
                        <img src={shopImages(row)[0]} alt="" className={styles.spotThumb} draggable={false} />
                      ) : (
                        <img
                          src={lotteIconUrl('noimage')}
                          alt=""
                          className={`${styles.spotThumb} ${styles.spotThumbNone}`}
                          draggable={false}
                        />
                      )}
                    </button>
                  ))
                : detail.spots.map((s, i) => (
                    <div key={s.name} className={styles.spot} style={{ top: LOWER_FADE + i * SPOT_STEP }}>
                      <span className={styles.spotName}>{s.name}</span>
                      <span className={styles.spotAddress}>{s.address}</span>
                      <span className={styles.spotDesc}>
                        <span className={styles.spotDescText}>{s.desc}</span>
                      </span>
                      <img
                        src={lotteIconUrl('noimage')}
                        alt=""
                        className={`${styles.spotThumb} ${styles.spotThumbNone}`}
                        draggable={false}
                      />
                    </div>
                  ))}
            </div>
          </div>
        </div>
      </div>
      <LotteSideRail controller={controller} onBack={goHome} />
    </div>
  );
}

/** The 소개 page's QR caption (sheet row BuildingIntro_HomeQr when it is added). */
const QR_LABEL = {
  ko: '공식홈 보기',
  en: 'Official site',
  ja: '公式サイト',
  zh: '官方网站',
  vi: 'Trang chính thức',
  th: 'เว็บไซต์ทางการ',
  ru: 'Официальный сайт',
  id: 'Situs resmi',
};

/** The building's 소개 page — Figma 잠실-롯데백화점상세 (14:1105), 2160 × 4375, scrolled. */
function IntroPage({
  controller,
  detail,
  intro,
  onBack,
}: {
  controller: KioskController;
  detail: BuildingDetail;
  intro: BuildingIntro;
  onBack: () => void;
}): JSX.Element {
  const rootClass = useRootClass();
  const goHome = (): void => controller.navigate('home', '홈');
  const lang = useLanguageStore((st) => st.currentLanguage) as Lang;
  /* The section title keeps its one line (the body sits under it), shrinking if it must. */
  const sectionTitleRef = useRef<HTMLParagraphElement>(null);
  useFitText(sectionTitleRef, styles.introSectionTitle, true, 0.55, `${lang}|${detail.code}`);
  /* The photo rows' window: from just above the first row (photo or copy, whichever is higher) to the
     page's foot. Rows keep the frame's tops, measured from the window's own top. */
  const lowerTop = Math.min(...intro.features.map((f) => Math.min(f.box?.top ?? f.tops[0], f.tops[0]))) - LOWER_FADE;
  const homepage = BUILDING_HOMEPAGE[detail.code];
  /* '공식홈 보기' keeps one line in the card; a longer language shrinks to it. */
  const qrLabelRef = useRef<HTMLSpanElement>(null);
  useFitText(qrLabelRef, styles.introQrLabel, lang !== 'ko', 0.5, `${lang}|qr`);

  return (
    <div className={rootClass} lang={lang} style={modeBarVars}>
      <DetailModeBar />
      <div className={styles.stage}>
        <div className={styles.introPage}>
          <img
            src={lotteIconUrl(detail.hero)}
            alt=""
            className={styles.hero}
            style={{
              opacity: intro.heroOpacity ?? detail.heroOpacity,
              ...(detail.heroHeight ? { height: detail.heroHeight } : {}),
            }}
            draggable={false}
          />
          <div className={`${styles.introFade} ${styles[intro.fade]}`} />

          <PageHeader controller={controller} detail={detail} onHome={goHome} onBack={onBack} />

          {/* Prata (not shipped) — the frame's own render of the line (14:1122 · 19:1509/1510/1543 ·
              21:1744 · 21:1691), centred on the frame's 1293-wide headline box. */}
          <div className={styles.introHeadline} style={{ top: intro.headlineTop }}>
            <img
              src={lotteIconUrl(intro.headlineArt)}
              alt={say(introKey(detail.code, 'Headline'), lang, intro.headline)}
              draggable={false}
            />
          </div>
          <p className={styles.introLead} style={{ top: intro.leadTop }} data-voice-more>
            {sayLines(introKey(detail.code, 'Lead'), lang, intro.lead).map((l) => (
              <span key={l}>{l}</span>
            ))}
          </p>
          <p
            className={styles.introSectionTitle}
            style={{ top: intro.sectionTop }}
            ref={sectionTitleRef}
            data-voice-more
          >
            {say(introKey(detail.code, 'SectionTitle'), lang, intro.sectionTitle)}
          </p>
          <p className={styles.introSectionBody} style={{ top: intro.bodyTop }} data-voice-more>
            {sayLines(introKey(detail.code, 'SectionBody'), lang, intro.sectionBody).map((l) => (
              <span key={l}>{l}</span>
            ))}
          </p>

          {/* 261215 수정: the building's official site, its card 270 in from the right, top 1114 on every
              building (9882:12606). */}
          {homepage && (
            <div className={styles.introQr}>
              <div className={styles.introQrCode}>
                <QRCodeSVG value={homepage} {...LOTTE_QR} />
              </div>
              <span className={styles.introQrLabel} ref={qrLabelRef}>
                {lt('BuildingIntro_HomeQr', lang, QR_LABEL)}
              </span>
            </div>
          )}

          {/* Everything above stays put; the photo rows and the closing line scroll in this window. */}
          <div className={styles.lower} style={{ top: lowerTop }}>
            <div className={styles.lowerInner} style={{ height: intro.height - lowerTop }}>
              {intro.features.map((f, i) => {
                /* A flipped row's copy ends at textX (right-aligned); the others start there. The column
                   runs to FEATURE_GUTTER from the artboard's edge, where other languages wrap. */
                const col = f.flip
                  ? { right: ARTBOARD_WIDTH - f.textX, width: f.textX - FEATURE_GUTTER }
                  : { left: f.textX, width: ARTBOARD_WIDTH - f.textX - FEATURE_GUTTER };
                const flip = f.flip ? styles.featureFlip : '';
                const n = (i + 1) as 1 | 2 | 3;
                /* The title's height as the frame sets it: one TITLE_LINE, or its typed lines at their own. */
                const titleBlock = f.titleLine ? f.title.split('\n').length * f.titleLine : TITLE_LINE;
                return (
                  <div key={i}>
                    {f.photo && f.box && (
                      <img
                        src={lotteIconUrl(f.photo)}
                        alt=""
                        className={styles.featurePhoto}
                        style={{ ...f.box, top: f.box.top - lowerTop, objectPosition: f.photoPosition }}
                        draggable={false}
                      />
                    )}
                    {/* Eyebrow, title and line flow in one column, spaced so one-line copy sits at the
                        frame's tops; a second line (other languages) pushes the rest down. */}
                    <div className={`${styles.featureText} ${flip}`} style={{ ...col, top: f.tops[0] - lowerTop }}>
                      <span className={styles.featureEyebrow}>
                        {say(introKey(detail.code, `F${n}_Eyebrow`), lang, f.eyebrow)}
                      </span>
                      <span
                        className={styles.featureTitle}
                        style={{
                          marginTop: f.tops[1] - f.tops[0] - EYEBROW_LINE,
                          ...(f.titleLine ? { lineHeight: `${f.titleLine}px` } : {}),
                        }}
                        data-voice-more
                      >
                        {say(introKey(detail.code, `F${n}_Title`), lang, f.title)}
                      </span>
                      <span
                        className={styles.featureDesc}
                        style={{ marginTop: f.tops[2] - f.tops[1] - titleBlock }}
                        data-voice-more
                      >
                        {say(introKey(detail.code, `F${n}_Desc`), lang, f.desc)}
                      </span>
                    </div>
                  </div>
                );
              })}

              <p className={styles.introFooter} style={{ top: intro.footerTop - lowerTop }}>
                {say(FOOTER_KEY, lang, intro.footer)}
              </p>
            </div>
          </div>
        </div>
      </div>
      <LotteSideRail controller={controller} onBack={onBack} />
    </div>
  );
}

/** The `building` screen: the new 건물 상세 (or its 소개 / 층별안내) when this building has one, else 건물 안내. */
export function LotteBuildingScreen({ controller }: { controller: KioskController }): JSX.Element {
  const building = useLotteNav((s) => s.building);
  const guides = buildingGuides(controller.kioskId);
  const detail = buildingDetail((guides[building] ?? guides[0]!).name);
  if (!detail) return <LotteBuilding controller={controller} />;
  return <BuildingPages controller={controller} detail={detail} />;
}

/**
 * The 상세 and the pages it opens. They swap without a route change, so this one component, which
 * stays mounted across them, declares the voice intro (a page mounting by itself would not be
 * announced — see useVoiceIntro).
 */
function BuildingPages({ controller, detail }: { controller: KioskController; detail: BuildingDetail }): JSX.Element {
  const page = useLotteNav((s) => s.buildingPage);
  const setPage = useLotteNav((s) => s.setBuildingPage);
  const showIntro = page === 'intro' && !!detail.intro;
  const showFloors = page === 'floors' && !!detail.floors;
  useVoiceIntro(showIntro ? VOICE_INTRO : showFloors ? VOICE_FLOORS : VOICE_DETAIL);
  // 지점 소개 plays Building-1; back on the 상세 it is Building-2 again. 층별 안내 has no clip
  // of its own, so the 상세's keeps playing.
  useReportScreen(showIntro ? 'building_intro' : showFloors ? null : 'building');
  const back = (): void => setPage('detail');
  if (page === 'intro' && detail.intro) {
    return <IntroPage controller={controller} detail={detail} intro={detail.intro} onBack={back} />;
  }
  if (page === 'floors' && detail.floors) {
    return <LotteFloorGuide controller={controller} onBack={back} only={detail.floors} />;
  }
  return (
    <DetailPage
      controller={controller}
      detail={detail}
      onIntro={() => setPage('intro')}
      onFacilities={() => {
        useLotteNav.getState().enterList('building');
        controller.navigate('help', '시설안내');
      }}
      onFloors={() => {
        useFloorGuideUi.getState().open(detail.floors!);
        setPage('floors');
      }}
    />
  );
}
