/**
 * 건물 상세 (W012) — Figma 잠실-W012 (15:1174), 2026-12-01. Opened by a home building tile in place of
 * 건물 안내 (LotteBuilding), which W013 · W014 keep until their frames are done.
 *
 * Photo hero fading into the page, the building's headline and introduction, '어떤 정보를
 * 찾으시나요?' with two buttons, and the '지금 가장 핫한 곳은?' cards. Copy is the frames'
 * (lotteBuildingDetailData.ts) except the cards: GET /api/lotte/buildings' 핫스팟 for this building,
 * all of them (4 ~ 8; the page scrolls under the 롯데 scroll bar), each opening the shared 상세
 * (LotteDetail, as '롯데' 뭐먹지 does) — the frame's three until the server first answers. The frames
 * differ slightly in type sizes and insets — one layout here, the 월드몰 frame's values.
 *
 * The first button (`opensIntro`) opens the building's 소개 page (잠실-롯데백화점상세 14:1105; 잠실
 * GUI 19:1458 for 월드몰 · 롯데월드 · 타워) — a 4248 ~ 4480-tall page that scrolls under the 롯데
 * scroll bar; 뒤로 there returns to the 상세. Each page's tops and photo boxes are in its data.
 * The second (`opensFloors`) opens 층별안내 (LotteFloorGuide) on that building's plans.
 */
import { useEffect, useRef, useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import { buildingGuides } from './lotteBuildingData';
import { buildingDetail, type BuildingDetail, type BuildingIntro } from './lotteBuildingDetailData';
import { useLotteNav } from './lotteNav';
import { LotteBuilding } from './LotteBuilding';
import { LotteScrollbar } from './LotteScrollbar';
import { LotteFloorGuide } from './LotteFloorGuide';
import { useFloorGuideUi } from './lotteFloorGuideData';
import { useLotteBuildings } from './lotteLive';
import { shopDetail } from './lotteDetailItem';
import { useDetailStore } from '@renderer/store/detailStore';
import { useLanguageStore } from '@renderer/store/languageStore';
import { shopAddress, shopDescription, shopImages, shopName } from '@renderer/lib/shops';
import type { Lang } from '@renderer/lib/i18n';
import type { Attraction } from '@shared/types/attraction';
import styles from './LotteBuildingDetail.module.css';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad = (n: number): string => String(n).padStart(2, '0');
/** The frames' top bar: the date alone, '2026-11-09(Mon)'. */
const formatDate = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}(${DAY_NAMES[d.getDay()]})`;

/** Card tops: 2454, then every 460 (390 card + 70 gap). */
const SPOT_TOP = 2454;
const SPOT_STEP = 460;
const SPOT_GAP = 70;
/** Under the last card, as the frames leave it (3764 → 3840). */
const PAGE_FOOT = 76;
const ARTBOARD_HEIGHT = 3840;

const ARTBOARD_WIDTH = 2160;

function useDate(): string {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  return formatDate(now);
}

/** Top bar, 홈, the title pill and 뒤로 — the same on the 상세 and its 소개 page. */
function PageHeader({
  detail,
  onHome,
  onBack,
}: {
  detail: BuildingDetail;
  onHome: () => void;
  onBack: () => void;
}): JSX.Element {
  const date = useDate();
  const light = detail.light ? styles.light : '';
  const location = lotteIconUrl('ico-location');
  return (
    <>
      <div className={styles.topBar}>
        <div className={styles.topLeft}>
          {location && <img src={location} alt="" className={styles.locationIcon} draggable={false} />}
          <span className={styles.siteName}>{detail.header}</span>
        </div>
        <span className={`${styles.date} ${light}`}>{date}</span>
      </div>
      <button type="button" className={styles.home} onClick={onHome} aria-label="홈">
        <img src={lotteIconUrl('bldg-hdr-home')} alt="" draggable={false} />
      </button>
      <div className={`${styles.titlePill} ${light}`}>{detail.title}</div>
      <button type="button" className={styles.back} onClick={onBack} aria-label="뒤로">
        <img src={lotteIconUrl('bldg-hdr-back')} alt="" draggable={false} />
      </button>
    </>
  );
}

function DetailPage({
  controller,
  detail,
  onIntro,
  onFloors,
}: {
  controller: KioskController;
  detail: BuildingDetail;
  onIntro: () => void;
  onFloors: () => void;
}): JSX.Element {
  const goHome = (): void => controller.navigate('home', '홈');
  const rootRef = useRef<HTMLDivElement>(null);
  const lang = useLanguageStore((st) => st.currentLanguage) as Lang;
  const setDetail = useDetailStore((st) => st.setItem);
  const buildings = useLotteBuildings();
  /* The server's 핫스팟 once it has answered (all of them, the page scrolls); until then the frame's. */
  const live = buildings && detail.floors ? buildings.find((x) => x.building === detail.floors)?.hotspots ?? [] : null;
  const count = live ? live.length : detail.spots.length;
  const height = Math.max(ARTBOARD_HEIGHT, SPOT_TOP + count * SPOT_STEP - SPOT_GAP + PAGE_FOOT);
  const openSpot = (row: Attraction): void => {
    setDetail(shopDetail(row, 'building', detail.title, lang));
    controller.navigate('detail', `${detail.title}-${shopName(row, lang)}`);
  };

  return (
    <div className={styles.root} ref={rootRef}>
      <div className={styles.scroller}>
        <div className={styles.detailPage} style={{ height }}>
          <img
            src={lotteIconUrl(detail.hero)}
            alt=""
            className={styles.hero}
            style={{ opacity: detail.heroOpacity }}
            draggable={false}
          />
          <div className={`${styles.fade} ${styles[detail.fade]}`} />

          <PageHeader detail={detail} onHome={goHome} onBack={goHome} />

          <div className={styles.intro}>
            <p className={styles.headline}>{detail.headline}</p>
            <p className={styles.body}>{detail.body}</p>
          </div>

          <div className={styles.infoCard}>
            <p className={styles.infoTitle}>어떤 정보를 찾으시나요?</p>
            {detail.buttons.map((b, i) => {
              const cls = `${styles.infoBtn} ${i === 0 ? styles.infoBtnLeft : styles.infoBtnRight}`;
              const content = (
                <>
                  <span className={styles.infoIcon}>
                    <img src={lotteIconUrl(b.icon)} alt="" style={{ width: b.size, height: b.size }} draggable={false} />
                  </span>
                  <span className={styles.infoLabel}>{b.label}</span>
                </>
              );
              /* 소개 → the intro page, 층별안내 → the floor guide; a button with neither is drawn only. */
              const go = b.opensIntro && detail.intro ? onIntro : b.opensFloors && detail.floors ? onFloors : null;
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

          <p className={styles.hotTitle}>{detail.hotTitle}</p>
          <span className={styles.hotSort}>인기순</span>
          {live
            ? live.map((row, i) => (
                <button
                  key={row.id}
                  type="button"
                  className={`${styles.spot} ${styles.spotAction}`}
                  style={{ top: SPOT_TOP + i * SPOT_STEP }}
                  onClick={() => openSpot(row)}
                >
                  <span className={styles.spotName}>{shopName(row, lang)}</span>
                  <span className={styles.spotAddress}>{shopAddress(row, lang)}</span>
                  <span className={styles.spotDesc}>{shopDescription(row, lang)}</span>
                  <img
                    src={shopImages(row)[0] ?? lotteIconUrl('bldg-thumb-sample')}
                    alt=""
                    className={styles.spotThumb}
                    draggable={false}
                  />
                </button>
              ))
            : detail.spots.map((s, i) => (
                <div key={s.name} className={styles.spot} style={{ top: SPOT_TOP + i * SPOT_STEP }}>
                  <span className={styles.spotName}>{s.name}</span>
                  <span className={styles.spotAddress}>{s.address}</span>
                  <span className={styles.spotDesc}>{s.desc}</span>
                  <img src={lotteIconUrl('bldg-thumb-sample')} alt="" className={styles.spotThumb} draggable={false} />
                </div>
              ))}
        </div>
      </div>
      <LotteScrollbar rootRef={rootRef} />
    </div>
  );
}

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
  const rootRef = useRef<HTMLDivElement>(null);
  const goHome = (): void => controller.navigate('home', '홈');

  return (
    <div className={styles.root} ref={rootRef}>
      <div className={styles.scroller}>
        <div className={styles.introPage} style={{ height: intro.height }}>
          <img
            src={lotteIconUrl(detail.hero)}
            alt=""
            className={styles.hero}
            style={{ opacity: detail.heroOpacity }}
            draggable={false}
          />
          <div className={`${styles.introFade} ${styles[intro.fade]}`} />

          <PageHeader detail={detail} onHome={goHome} onBack={onBack} />

          <p className={styles.introHeadline} style={{ top: intro.headlineTop }}>
            {intro.headline}
          </p>
          <p className={styles.introLead} style={{ top: intro.leadTop }}>
            {intro.lead.map((l) => (
              <span key={l}>{l}</span>
            ))}
          </p>
          <p className={styles.introSectionTitle} style={{ top: intro.sectionTop }}>
            {intro.sectionTitle}
          </p>
          <p className={styles.introSectionBody} style={{ top: intro.bodyTop }}>
            {intro.sectionBody.map((l) => (
              <span key={l}>{l}</span>
            ))}
          </p>

          {intro.features.map((f, i) => {
            /* A flipped row's copy ends at textX (right-aligned); the others start there. */
            const x = f.flip ? { right: ARTBOARD_WIDTH - f.textX } : { left: f.textX };
            const flip = f.flip ? styles.featureFlip : '';
            return (
              <div key={i}>
                {f.photo && f.box && (
                  <img
                    src={lotteIconUrl(f.photo)}
                    alt=""
                    className={styles.featurePhoto}
                    style={{ ...f.box, objectPosition: f.photoPosition }}
                    draggable={false}
                  />
                )}
                <span className={`${styles.featureEyebrow} ${flip}`} style={{ ...x, top: f.tops[0] }}>
                  {f.eyebrow}
                </span>
                <span className={`${styles.featureTitle} ${flip}`} style={{ ...x, top: f.tops[1] }}>
                  {f.title}
                </span>
                <span className={`${styles.featureDesc} ${flip}`} style={{ ...x, top: f.tops[2] }}>
                  {f.desc}
                </span>
              </div>
            );
          })}

          <p className={styles.introFooter} style={{ top: intro.footerTop }}>
            {intro.footer}
          </p>
        </div>
      </div>
      <LotteScrollbar rootRef={rootRef} />
    </div>
  );
}

/** The `building` screen: the new 건물 상세 (or its 소개 / 층별안내) when this building has one, else 건물 안내. */
export function LotteBuildingScreen({ controller }: { controller: KioskController }): JSX.Element {
  const building = useLotteNav((s) => s.building);
  const page = useLotteNav((s) => s.buildingPage);
  const setPage = useLotteNav((s) => s.setBuildingPage);
  const guides = buildingGuides(controller.kioskId);
  const detail = buildingDetail((guides[building] ?? guides[0]!).name);
  if (!detail) return <LotteBuilding controller={controller} />;
  const back = (): void => setPage('detail');
  if (page === 'intro' && detail.intro) {
    return <IntroPage controller={controller} detail={detail} intro={detail.intro} onBack={back} />;
  }
  if (page === 'floors' && detail.floors) {
    return <LotteFloorGuide controller={controller} onBack={back} />;
  }
  return (
    <DetailPage
      controller={controller}
      detail={detail}
      onIntro={() => setPage('intro')}
      onFloors={() => {
        useFloorGuideUi.getState().open(detail.floors!);
        setPage('floors');
      }}
    />
  );
}
