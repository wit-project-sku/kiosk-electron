/**
 * 여기는 롯데 — three tabs, each its own frame of the 화면정의서 (2026-11-13):
 *
 * The places come from GET /api/sights?region=LOTTE_* (base '여기는 롯데', 2026-11-24), split by
 * secondCategoryKr: 1-시설 소개 · 2-볼거리 · 3-주변 명소 · 4-건물. A tab whose group is empty falls
 * back to the sheet rows below.
 *
 *   시설 소개 (A-04 8723:2486/2606/2697) — the site map (제주's SpotMap: OSM tiles, opened on the
 *             venue's own pin, plus any facility row that carries coordinates) over place cards:
 *             1-시설 소개, else the 롯데 sheet's `Here_Sight_n_Name/Desc@W0xx` rows, else the
 *             collected list.
 *   볼거리   (B-06 8723:6491) — the site's 4-건물 photos, 롯데 소개 (`Here_About@W0xx`), the history
 *             steps (`Here_History_Title`, `Here_History_1..6@W0xx`, each 'YYYY.MM what'), 시설 안내
 *             (`Here_Facility_Info@W0xx`, shown once the sheet has it), 이용 안내
 *             (`Here_Usage_Info@W0xx`, else the site's opening hours). The 2-볼거리 rows are not
 *             drawn: B-06 has no list, and cards there read as the 주변 명소 tab's. The tab reads 역사,
             not B-06's 볼거리 (2026-12-15).
 *   주변 명소 (B-07 8723:6598) — 3-주변 명소, else the sheet's `Here_Nearby_n_Name/Desc@W0xx` cards.
 *
 * The frames' photos are 인사동/제주 stand-ins and the specs say 사진은 자리 표시, so photos are
 * slots until the content brings its own. Nothing here is made up: a block with no data is left out.
 */
import { belowModeBar } from './lowReach';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useMemo, useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import { useAttractionStore } from '@renderer/store/attractionStore';
import { useDetailStore } from '@renderer/store/detailStore';
import { useLanguageStore } from '@renderer/store/languageStore';
import { shopAddress, shopDescription, shopImages, shopName } from '@renderer/lib/shops';
import type { Lang } from '@renderer/lib/i18n';
import type { Attraction } from '@shared/types/attraction';
import type { KioskId } from '@shared/types/kiosk';
import { getKioskLocation } from '@shared/config/kioskLocations';
import { SpotMap, type MapSpot } from '@layouts/components/SpotMap';
import { LottePageFrame } from './LottePageFrame';
import { LotteTabRow } from './LotteTabRow';
import { shopDetail } from './lotteDetailItem';
import { kioskNumOf, LOTTE_KIOSK_NUMS, lotteAbout, lotteSite, type AboutTab } from './lotteSample';
import { hasLt, lt } from './lotteText';
import { COPY, siteHours, slot, tc, tcRow } from './lotteCopy';
import { useVoiceIntro } from '@layouts/components/voice/intro';
import c from './lotteContent.module.css';
import s from './LotteAbout.module.css';
import { useReportScreen } from './lotteScreenReport';

const TITLE = '여기는 롯데';
const TABS: ReadonlyArray<{ id: AboutTab; key: string; label: string }> = [
  { id: 'facility', key: 'Here_Tab_Facility', label: '시설 소개' },
  { id: 'sights', key: 'Here_Tab_Sights', label: '역사' },
  { id: 'nearby', key: 'Here_Tab_Nearby', label: '주변 명소' },
];
/*
 * The attraction cache holds whatever site last answered with rows, and a site with none never
 * overwrites it — on the test rig that can be 제주's catalogue — so only rows filed under a 롯데
 * kiosk (LOTTE_KIOSK_NUMS) are drawn here.
 */
/** The sheet numbers its rows from 1 and stops at the first missing one. */
const MAX_SHEET_ROWS = 12;
/**
 * B-06 걸어온 길 (10387:15182): each step's picture in its round mark, picked from what the
 * step's Korean line names — the same row reads the same in every language. First match wins
 * (스카이브릿지 is a bridge before it is a tower); a step that names none of these is a shop bag.
 */
const STEP_ICONS: ReadonlyArray<readonly [RegExp, string]> = [
  [/브릿지|다리/, 'hist-bridge'],
  [/인디스페이스|독립영화/, 'hist-reel'],
  [/수퍼플렉스|상영관|스크린/, 'hist-screen'],
  [/와이즈파크|쇼핑몰/, 'hist-mall'],
  [/시네마|영화관|극장/, 'hist-cinema'],
  // 청량리 걸어온 길 (10376:15037): station · garden · demolish · link · store.
  [/철거/, 'hist-demolish'],
  [/민자역사|기차역/, 'hist-station'],
  [/정원|가든/, 'hist-garden'],
  [/뮤지엄|미술관|박물관|문화홀|전시/, 'hist-museum'],
  [/타워|스카이|전망대/, 'hist-tower'],
  [/연결/, 'hist-link'],
  [/개점|점포/, 'hist-store'],
];
function stepIcon(korean: string): string {
  return STEP_ICONS.find(([re]) => re.test(korean))?.[1] ?? 'hist-bag';
}
/**
 * 홍대 걸어온 길 (10370:14573): '3년 8개월 뒤' on the line between two steps. Only where the
 * line has room for it (잠실's six columns leave 171px between marks, the tag is ~190) and both
 * steps carry a month; a zero or backward gap says nothing.
 */
const GAP_MAX_STEPS = 4;
const GAP_WORDS: Partial<Record<Lang, (y: number, m: number) => string>> & { ko: (y: number, m: number) => string } = {
  ko: (y, m) => [y && `${y}년`, m && `${m}개월`].filter(Boolean).join(' ') + ' 뒤',
  en: (y, m) => [y && `${y} yr`, m && `${m} mo`].filter(Boolean).join(' ') + ' later',
  ja: (y, m) => [y && `${y}年`, m && `${m}か月`].filter(Boolean).join('') + '後',
  zh: (y, m) => [y && `${y}年`, m && `${m}个月`].filter(Boolean).join('') + '后',
  zh_cn: (y, m) => [y && `${y}年`, m && `${m}个月`].filter(Boolean).join('') + '后',
  zh_tw: (y, m) => [y && `${y}年`, m && `${m}個月`].filter(Boolean).join('') + '後',
  es: (y, m) => [y && `${y} años`, m && `${m} meses`].filter(Boolean).join(' ') + ' después',
  vi: (y, m) => [y && `${y} năm`, m && `${m} tháng`].filter(Boolean).join(' ') + ' sau',
  th: (y, m) => [y && `${y} ปี`, m && `${m} เดือน`].filter(Boolean).join(' ') + 'ต่อมา',
  ru: (y, m) => 'через ' + [y && `${y} г.`, m && `${m} мес.`].filter(Boolean).join(' '),
  id: (y, m) => [y && `${y} thn`, m && `${m} bln`].filter(Boolean).join(' ') + ' kemudian',
};
function monthIndex(when: string): number | null {
  const m = /^(\d{4})\.(\d{1,2})$/.exec(when);
  return m ? Number(m[1]) * 12 + Number(m[2]) - 1 : null;
}
function stepGap(from: string, to: string, lang: Lang): string | null {
  const a = monthIndex(from);
  const b = monthIndex(to);
  if (a === null || b === null || b <= a) return null;
  const d = b - a;
  return (GAP_WORDS[lang] ?? GAP_WORDS.ko)(Math.floor(d / 12), d % 12);
}
/** B-06 has one large photo and four small ones beside it. */
const THUMBS = 4;
/** The 시설 소개 map: A-04's map box (the old 지도 자리 plate), and the zoom it opens the venue at. */
const MAP_W = 1820;
const MAP_H = 767;
const VENUE_ZOOM = 16;
/** Map id of the venue's own pin — clear of every API row id. */
const SITE_PIN = -1;

interface Place {
  key: string;
  name: string;
  line: string;
  photo?: string;
  sight?: Attraction;
}

/** This site's `stem_n_Name` / `stem_n_Desc` rows. A shared row would be another site's place. */
function sheetPlaces(stem: string, kioskId: KioskId, lang: Lang): Place[] {
  const out: Place[] = [];
  for (let n = 1; n <= MAX_SHEET_ROWS; n++) {
    const name = `${stem}_${n}_Name`;
    if (!hasLt(name, kioskId)) break;
    const text = lt(name, lang, '', kioskId);
    if (!text) break;
    out.push({ key: `sheet-${stem}-${n}`, name: text, line: lt(`${stem}_${n}_Desc`, lang, '', kioskId) });
  }
  return out;
}

/** `Here_History_n@W0xx` rows, 'YYYY.MM what' split into the step's two lines. Empty rows skipped. */
function historySteps(kioskId: KioskId, lang: Lang): Array<{ when: string; what: string; icon: string }> {
  const out: Array<{ when: string; what: string; icon: string }> = [];
  for (let n = 1; n <= MAX_SHEET_ROWS; n++) {
    const key = `Here_History_${n}`;
    if (!hasLt(key, kioskId)) break;
    // A '\n' in the sheet breaks the line where the design does ('청량리역 민자역사 / 새 점포 개점').
    const row = lt(key, lang, '', kioskId).trim().replace(/\\n/g, '\n');
    if (!row) continue;
    const m = /^(\d{4}(?:\.\d{1,2})?)\s+(.+)$/s.exec(row);
    const icon = stepIcon(lt(key, 'ko', '', kioskId));
    out.push(m ? { when: m[1]!, what: m[2]!, icon } : { when: '', what: row, icon });
  }
  return out;
}

/**
 * A list card with no photo: the 상세's no-image picture (LotteDetail), drawn whole — see
 * .noImageSlot. The '사진 자리' words stand in only if the picture itself is missing.
 */
function NoImage({ lang }: { lang: Lang }): JSX.Element {
  const src = lotteIconUrl('noimage');
  return src ? <img className={c.noImage} src={src} alt="" draggable={false} /> : <>{slot('사진 자리', lang)}</>;
}

/** 음성 안내 per tab (the 롯데 sheet's Text-to-speech_Script). */
const VOICE_INTROS: Record<AboutTab, readonly string[]> = {
  facility: ['lotte.about.list'],
  sights: ['lotte.about.sights'],
  nearby: ['lotte.about.nearby'],
};

export function LotteAbout({ controller }: { controller: KioskController }): JSX.Element {
  const [tab, setTab] = useState<AboutTab>('facility');
  useVoiceIntro(VOICE_INTROS[tab]);
  useReportScreen(`about_${tab}`);
  const setDetail = useDetailStore((st) => st.setItem);
  const lang = useLanguageStore((st) => st.currentLanguage);
  const attractions = useAttractionStore((st) => st.attractions);
  const { kioskId } = controller;
  const site = lotteSite(kioskId);
  /* This site's /api/sights rows by group: 1-시설 소개 · 2-볼거리 · 3-주변 명소 · 4-건물. */
  const groups = useMemo(() => groupSights(attractions, kioskId), [attractions, kioskId]);
  const title = lt('MainButton_Here', lang, TITLE);
  const tabs = TABS.map((t) => ({ id: t.id, label: lt(t.key, lang, t.label) }));
  const tabLabel = tabs.find((t) => t.id === tab)?.label ?? '';

  /* Each tab: the API's group when it has rows, else the sheet rows, else the collected list. */
  const facilities = useMemo((): Place[] => {
    if (groups.facility.length > 0) return apiPlaces(groups.facility, lang);
    const fromSheet = sheetPlaces('Here_Sight', kioskId, lang);
    if (fromSheet.length > 0) return fromSheet;
    return lotteAbout(kioskId)
      .filter((a) => a.tab === 'facility')
      .map((a) => ({ key: a.name, name: a.name, line: a.place }));
  }, [groups, kioskId, lang]);
  const nearby = useMemo(
    (): Place[] => (groups.nearby.length > 0 ? apiPlaces(groups.nearby, lang) : sheetPlaces('Here_Nearby', kioskId, lang)),
    [groups, kioskId, lang],
  );
  /* This site's own building row (4-건물) — the one named like the site, else the first. */
  const siteRow = useMemo(
    () => groups.building.find((b) => b.shopNameKr === site.title) ?? groups.building[0],
    [groups, site.title],
  );
  /* B-06's photos come from it. */
  const sitePhotos = useMemo(() => (siteRow ? shopImages(siteRow) : []), [siteRow]);

  /*
   * 시설 소개's map. The venue's own pin always (kioskLocations' coordinates — the API's 롯데 rows
   * carry none yet, 2026-11-24), plus every facility row that does carry coordinates, so the pins
   * fill in on their own once the server adds them.
   */
  const location = getKioskLocation(kioskId);
  const [pinned, setPinned] = useState<number | null>(null);
  const mapSpots = useMemo((): MapSpot[] => {
    const venue: MapSpot = {
      id: SITE_PIN,
      lat: location.coordinates.lat,
      lng: location.coordinates.lon,
      name: siteRow ? shopName(siteRow, lang) : location.name,
      address: siteRow ? shopAddress(siteRow, lang) : '',
      photo: sitePhotos[0],
    };
    const rows = groups.facility.flatMap((a): MapSpot[] =>
      typeof a.latitude === 'number' && typeof a.longitude === 'number' && (a.latitude !== 0 || a.longitude !== 0)
        ? [{ id: a.id, lat: a.latitude, lng: a.longitude, name: shopName(a, lang), address: shopAddress(a, lang), photo: shopImages(a)[0] }]
        : [],
    );
    return [venue, ...rows];
  }, [groups, lang, location, siteRow, sitePhotos]);

  const open = (place: Place): void => {
    if (place.sight) {
      setDetail(shopDetail(place.sight, 'about', title, lang));
    } else {
      const fromSheet = place.key.startsWith('sheet-');
      setDetail({
        from: 'about',
        title,
        name: place.name,
        category: tabLabel,
        photos: [],
        // A sheet row's line is its description, not a place.
        address: fromSheet ? '' : place.line,
        hours: '',
        phone: '',
        description: fromSheet ? place.line : '',
        tags: '',
        rating: '',
        instagram: '',
        blogReviews: '',
      });
    }
    controller.navigate('detail', TITLE);
  };

  const openPin = (id: number): void => {
    const row = id === SITE_PIN ? siteRow : groups.facility.find((a) => a.id === id);
    if (row) open({ key: `api-${row.id}`, name: shopName(row, lang), line: '', sight: row });
  };

  const empty = (
    <div className={c.empty} data-voice-state="preparing">
      {tc('Content_Soon', lang)}
      <small>{tc('Content_Soon_Note', lang, { tab: tabLabel })}</small>
    </div>
  );

  let content: JSX.Element;
  if (tab === 'facility') {
    content = (
      <>
        <SpotMap
          className={c.map}
          spots={mapSpots}
          width={MAP_W}
          height={MAP_H}
          activeId={pinned}
          onSelect={setPinned}
          onOpen={openPin}
          lang={lang}
          fallbackCenter={{ lat: location.coordinates.lat, lng: location.coordinates.lon }}
          fallbackZoom={VENUE_ZOOM}
        />
        <div className={c.scroll}>
          {facilities.length > 0 ? (
            <div className={c.grid3}>
              {facilities.map((p) => (
                <button key={p.key} type="button" className={c.card} onClick={() => open(p)}>
                  <span className={`${c.cardThumb} ${c.cardThumbSmall} ${p.photo ? '' : c.noImageSlot}`}>
                    {p.photo ? <img src={p.photo} alt="" draggable={false} /> : <NoImage lang={lang} />}
                  </span>
                  <span className={c.cardBody}>
                    <span className={c.cardName}>{p.name}</span>
                    <span className={`${c.placeTag} ${c.cardLine}`}>{p.line}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            empty
          )}
        </div>
      </>
    );
  } else if (tab === 'sights') {
    content = (
      <SightsPanel
        kioskId={kioskId}
        lang={lang}
        hours={site.hours}
        photos={sitePhotos}
      />
    );
  } else {
    content = (
      <div className={c.scroll}>
        {nearby.length > 0 ? (
          <div className={`${s.panel} ${s.nearby}`}>
            <span className={s.heading}>{tabLabel}</span>
            <div className={s.cards}>
              {nearby.map((p) => (
                <button key={p.key} type="button" className={s.card} onClick={() => open(p)}>
                  <span className={`${s.cardPhoto} ${p.photo ? '' : c.noImageSlot}`}>
                    {p.photo ? <img src={p.photo} alt="" draggable={false} /> : <NoImage lang={lang} />}
                  </span>
                  <span className={s.cardName}>{p.name}</span>
                  <p className={`${s.text} ${s.cardText}`}>{p.line}</p>
                </button>
              ))}
            </div>
          </div>
        ) : (
          empty
        )}
      </div>
    );
  }

  const lowReach = useAccessibilityStore((s) => s.lowReach);
  return (
    <LottePageFrame
      controller={controller}
      title={title}
      subtitle={tcRow('MainButton_Here_Subtext', 'Here_Subtitle', lang)}
      /* 볼거리 · 주변 명소 end well above y3267, so the bottom promo fills the gap. */
      showBanner={tab === 'sights' || tab === 'nearby'}
      /* ♿: header under the bar, the tab row at the foot (LotteTabRow .tabsLow). */
      lowReachModeBar
      lowReachShift={belowModeBar()}
    >
      <LotteTabRow tabs={tabs} value={tab} onChange={setTab} />
      <div className={`${c.body} ${lowReach ? c.bodyAboveTabs : c.bodyBelowTabs}`}>{content}</div>
    </LottePageFrame>
  );
}

/**
 * B-06: photos · 롯데 소개 · 역사 흐름 · 시설 안내 · 이용 안내, each only when the sheet has it.
 * Photos are the site's 4-건물 row: the first large, the next four in the thumbnail column.
 */
function SightsPanel({
  kioskId,
  lang,
  hours,
  photos,
}: {
  kioskId: KioskId;
  lang: Lang;
  hours: string;
  photos: readonly string[];
}): JSX.Element {
  const about = lt('Here_About', lang, '', kioskId);
  const steps = historySteps(kioskId, lang);
  const facilityInfo = hasLt('Here_Facility_Info', kioskId) ? lt('Here_Facility_Info', lang, '', kioskId) : '';
  const usageInfo = hasLt('Here_Usage_Info', kioskId)
    ? lt('Here_Usage_Info', lang, '', kioskId)
    : hours
      ? `${lt('Hotspot_Hours', lang, '영업시간')} ${siteHours(hours, lang)}`
      : '';
  /*
   * Which photo sits where: order[0] is the large one, order[1..4] the thumbnails. Tapping a
   * thumbnail swaps it with the large photo. Starts over when the site's photos change.
   */
  const shown = Math.min(photos.length, THUMBS + 1);
  const [order, setOrder] = useState<{ photos: readonly string[]; idx: number[] }>({ photos, idx: [] });
  const idx = order.photos === photos && order.idx.length === shown ? order.idx : Array.from({ length: shown }, (_, i) => i);
  const swap = (slotIdx: number): void => {
    if (slotIdx >= idx.length) return;
    const next = [...idx];
    [next[0], next[slotIdx]] = [next[slotIdx]!, next[0]!];
    setOrder({ photos, idx: next });
  };
  const big = idx[0] !== undefined ? photos[idx[0]] : undefined;
  return (
    <div className={c.scroll}>
      <div className={`${s.panel} ${s.sights}`}>
        <div className={s.top}>
          <div className={s.thumbs}>
            {Array.from({ length: THUMBS }, (_, i) => {
              const src = idx[i + 1] !== undefined ? photos[idx[i + 1]!] : undefined;
              return src ? (
                <button key={i} type="button" className={s.thumb} onClick={() => swap(i + 1)}>
                  <img src={src} alt="" draggable={false} />
                </button>
              ) : (
                <span key={i} className={s.thumb} aria-hidden />
              );
            })}
          </div>
          <div className={s.photo}>
            {big ? <img key={big} className={s.photoIn} src={big} alt="" draggable={false} /> : slot('사진 자리', lang)}
          </div>
          {about && (
            <div className={s.intro} data-voice-more>
              <span className={s.heading}>{lt('Here_About_Title', lang, COPY.Here_About_Title, kioskId)}</span>
              <p className={`${s.text} ${s.introText}`}>{about}</p>
            </div>
          )}
        </div>

        {steps.length > 0 && (
          <div className={s.section} data-voice-more>
            <span className={s.heading}>{lt('Here_History_Title', lang, COPY.Here_History_Title, kioskId)}</span>
            {/*
              10387:15182: one column per step — the year, a round mark on the line that joins
              them, and what happened. The newest step (the last) is drawn in the main red.
            */}
            <div
              className={`${s.history} ${steps.length <= GAP_MAX_STEPS ? s.historyWide : ''}`}
              style={{ ['--steps' as string]: steps.length }}
            >
              {steps.map((st, i) => {
                const icon = lotteIconUrl(st.icon);
                const next = steps[i + 1];
                const gap = next && steps.length <= GAP_MAX_STEPS ? stepGap(st.when, next.when, lang) : null;
                return (
                  <div key={i} className={`${s.step} ${i === steps.length - 1 ? s.stepNow : ''}`}>
                    {/* The line runs from this mark to the next one, under both marks. */}
                    {next && (
                      <span className={s.stepLink} aria-hidden>
                        {gap && <span className={s.stepGap}>{gap}</span>}
                      </span>
                    )}
                    <span className={s.stepWhen}>{st.when}</span>
                    <span className={s.stepMark} aria-hidden>
                      {icon && <img src={icon} alt="" width={50} height={50} draggable={false} />}
                    </span>
                    <span className={`${s.stepWhat} ${st.what.includes('\n') ? s.stepWhatBroken : ''} ${/^(ja|zh)/.test(lang) ? s.stepWhatCjk : ''}`}>
                      {st.what}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {facilityInfo && (
          <div className={s.section}>
            <span className={s.heading}>{lt('Here_Facility_Title', lang, COPY.Here_Facility_Title, kioskId)}</span>
            <p className={s.text}>{facilityInfo}</p>
          </div>
        )}
        {usageInfo && (
          <div className={s.section}>
            <span className={s.heading}>{lt('Here_Usage_Title', lang, COPY.Here_Usage_Title, kioskId)}</span>
            <p className={s.text}>{usageInfo}</p>
          </div>
        )}
      </div>
    </div>
  );
}

type SightGroup = 'facility' | 'sights' | 'nearby' | 'building';
/** The API's secondCategoryKr number → its place on this page. */
const GROUP_BY_NUMBER: Record<string, SightGroup> = { '1': 'facility', '2': 'sights', '3': 'nearby', '4': 'building' };

/**
 * This site's /api/sights rows (region LOTTE_*, base '여기는 롯데'), split by the number in front of
 * secondCategoryKr. Only rows filed under THIS kiosk: the attraction cache keeps whatever site last
 * answered with rows, and on the test rig that can be another 롯데 site or 제주.
 */
function groupSights(rows: readonly Attraction[], kioskId: KioskId): Record<SightGroup, Attraction[]> {
  const out: Record<SightGroup, Attraction[]> = { facility: [], sights: [], nearby: [], building: [] };
  const num = kioskNumOf(kioskId);
  for (const a of rows) {
    if (!LOTTE_KIOSK_NUMS.has(a.kioskId) || a.kioskId !== num) continue;
    const group = GROUP_BY_NUMBER[/^(\d+)-/.exec(a.secondCategoryKr ?? '')?.[1] ?? ''];
    if (group) out[group].push(a);
  }
  return out;
}

/** API rows as cards, a row with a photo first (stable, so the feed's order holds otherwise). */
function apiPlaces(rows: readonly Attraction[], lang: Lang): Place[] {
  return [...rows]
    .sort((a, b) => Number(shopImages(b).length > 0) - Number(shopImages(a).length > 0))
    .map((a) => ({
      key: `api-${a.id}`,
      name: shopName(a, lang),
      line: shopDescription(a, lang) || shopAddress(a, lang),
      photo: shopImages(a)[0],
      sight: a,
    }));
}
