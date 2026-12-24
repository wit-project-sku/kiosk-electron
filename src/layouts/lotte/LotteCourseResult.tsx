/**
 * '롯데' 뭐하지 결과 — Figma 10273:180313: 제주 · 인사동 코스 결과의 모양. 커스텀 + 영화 (10273:180335)는
 * 영화 카드가 들어가고, 추천 코스 (10273:181096)는 고른 즐길 거리 줄이 없어 흰 시트가 요약 띠 바로 아래
 * (y975)에서 시작한다.
 * 위에 다시 짜기 · 제목 · 태그 · QR, 요약 띠 4칸 (총 소요시간 · 이동거리 · 방문 인원 · 일정), 고른 즐길
 * 거리, 아래 흰 시트에 출발 지점과 카드 줄. 장소는 번호 원, 영화는 ▶ 검은 원 + 포스터 카드 (누르면
 * 아무 일 없음). 카드의 시계 줄은 도착 ~ 떠날 시각, 막대 줄은 머무는 시간.
 *
 * The course is the server's (POST /api/lotte/courses/recommend, via courseFromServer), the same one the older result draws: 지금 여기 is
 * the 출발 지점 bar, 상영관 입장 folds into the movie card ('상영 10분 전에 5관 앞에 …'), and
 * each place is a card. The planner works in floors, not metres, so 이동거리 is the walk in minutes.
 *
 * The icons are the 인사동 · 제주 course result's (CourseIcons, the ai marker · alarm art).
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import type { Lang } from '@renderer/lib/i18n';
import type { Shop } from '@shared/types/shop';
import { shopDescription, shopImages } from '@renderer/lib/shops';
import { aboutMinutesLabel } from '@renderer/lib/jejuCourse';
import iconMarker from '@renderer/assets/photos/insadong/ai/icon-marker.png';
import iconAlarm from '@renderer/assets/photos/insadong/ai/icon-alarm.png';
import { DwellIcon, RefreshIcon } from '@layouts/components/course/CourseIcons';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import { LottePageFrame } from './LottePageFrame';
import { LOTTE_QR } from './LotteQr';
import { lt } from './lotteText';
import { hallName, interestLabel, minutes, ratingLabel } from './lotteCopy';
import { interestOf, toHm, toMin, type Course, type CourseStop, type Interest } from './lotteCoursePlan';
import type { CinemaMovie, CinemaSession } from './lotteSample';
import { LineIcon } from '@layouts/components/LineIcon';
import s from './LotteCourseResult.module.css';

interface Props {
  controller: KioskController;
  lang: Lang;
  title: string;
  /** '나만의 코스 · 영화 앞뒤' / '롯데 추천 코스' — after the ★. */
  heading: string;
  /** '#영화 #맛집' / '#많이찾는곳 #지금영업'. */
  tags: readonly string[];
  /** 요약 띠's 일정: '영화 앞뒤' / '1 ~ 2시간'. */
  schedule: string;
  /** The film, on a 영화 course. */
  movie?: CinemaMovie;
  session?: CinemaSession;
  /** null: the server could not be reached — the sheet says so instead of a timeline. */
  course: Course | null;
  /** 이동거리 in metres when the server planned it; else the walk in minutes is shown. */
  meters?: number | null;
  /** 방문 인원, already in the visitor's language. */
  partyLabel: string;
  picks: readonly Interest[];
  cinemaName: string;
  /** 출발 지점 — this kiosk ('롯데월드몰 키오스크'). */
  originName: string;
  qr: string | null;
  onBack: () => void;
  /** 다시 짜기 — back to the questions. */
  onRefresh: () => void;
  onOpenShop: (shop: Shop) => void;
}

/** One card on the sheet: a place, or the film (with the 상영관 입장 row folded in). */
type Card =
  | { kind: 'place'; stop: CourseStop; walk: number | undefined; walkMeters?: number }
  | { kind: 'movie'; enter: CourseStop | undefined; walk: number | undefined; walkMeters?: number };

/**
 * No course to draw — nothing open now, or the course API failed or could not be reached: the
 * words 인사동 · 오색 뭐하지 show for both (Localization_Insa `NotAvailableTime`, courseResultCopy
 * `notAvailable`).
 */
const NOT_AVAILABLE = {
  ko: '지금은 너무 이르거나 늦은 시간입니다! 잠시 후 다시 이용해 주세요.',
  en: 'It is currently too early or too late! Please try again in a moment.',
  ja: '現在は時間が早すぎるか遅すぎます！しばらくしてからもう一度ご利用ください。',
  zh: '现在时间太早或太晚！请稍后再试。',
  vi: 'Hiện tại quá sớm hoặc quá muộn! Vui lòng thử lại sau giây lát.',
  th: 'ตอนนี้ยังเช้าเกินไปหรือดึกเกินไป! กรุณาลองใหม่อีกครั้งในอีกสักครู่ค่ะ',
  ru: 'Сейчас слишком рано или слишком поздно! Пожалуйста, попробуйте еще раз позже.',
  id: 'Saat ini terlalu awal atau terlalu larut! Silakan coba lagi beberapa saat lagi.',
};

/** '0.05km' — the legs inside one building are tens of metres (as 시안 '0.05km'). */
const legKm = (m: number): string => `${Number((m / 1000).toFixed(m < 100 ? 2 : 1))}km`;

export function LotteCourseResult({
  controller,
  lang,
  title,
  heading,
  tags,
  schedule,
  movie,
  session,
  course,
  meters,
  partyLabel,
  picks,
  cinemaName,
  originName,
  qr,
  onBack,
  onRefresh,
  onOpenShop,
}: Props): JSX.Element {
  /* The sheet is as tall as the course; one that reaches the foot of the page scrolls, and meets
     the screen edge there with square corners. */
  const sheetRef = useRef<HTMLDivElement>(null);
  const [sheetFull, setSheetFull] = useState(false);
  useLayoutEffect(() => {
    const el = sheetRef.current;
    if (!el) return undefined;
    const check = (): void => setSheetFull(el.scrollHeight > el.clientHeight + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [course]);
  const stops = course?.stops ?? [];
  const skipped = course?.skipped ?? [];
  const cards: Card[] = [];
  let enter: CourseStop | undefined;
  for (const stop of stops) {
    if (stop.kind === 'place')
      cards.push({ kind: 'place', stop, walk: stop.walk, ...(stop.walkMeters != null ? { walkMeters: stop.walkMeters } : {}) });
    else if (stop.kind === 'enter') enter = stop;
    else if (stop.kind === 'movie') cards.push({ kind: 'movie', enter, walk: enter?.walk });
  }
  const here = stops.find((x) => x.kind === 'here');
  const start = session ? toMin(session.start) : (here?.at ?? 0);
  const end = movie ? start + movie.runtimeMin : start;
  const lastEnd = Math.max(
    end,
    ...stops.filter((x) => x.kind === 'place').map((x) => x.at + (x.stay ?? 0)),
  );
  const total = lastEnd - (here?.at ?? start);
  const walked = cards.reduce((n, c) => n + (c.walk ?? 0), 0);
  let n = 0;

  return (
    <LottePageFrame controller={controller} title={title} subtitleHidden showBanner={false} onBack={onBack}>
      <button
        type="button"
        className={s.refresh}
        onClick={onRefresh}
        aria-label={lt('Course_Result_Refresh', lang, '다시 짜기')}
      >
        <RefreshIcon className={s.refreshIcon} />
      </button>
      <p className={s.heading}>
        <span className={s.star}>★</span> {heading}
      </p>
      <p className={s.tags}>{tags.join(' ')}</p>
      <div className={s.qr}>
        {qr ? (
          <QRCodeSVG value={qr} {...LOTTE_QR} style={{ width: '100%', height: '100%' }} />
        ) : (
          /* No course to carry (the server could not be reached), or no phone page link set. */
          <img className={s.qrPlaceholder} src={lotteIconUrl('qr-placeholder')} alt="" draggable={false} />
        )}
      </div>

      <div className={s.summary}>
        {[
          /* No course (failed call): 약 0분 · 약 0.0Km, as 인사동 · 오색 show it. */
          [lt('Course_Result_Total', lang, '총 소요시간'), aboutMinutesLabel(course ? total : 0, lang)],
          [
            lt('Course_Result_Walk', lang, '이동거리'),
            !course || meters != null
              ? `${lt('Course_Result_About', lang, '약')} ${((meters ?? 0) / 1000).toFixed(1)}Km`
              : `${lt('Course_Result_WalkValue', lang, '도보')} ${minutes(walked, lang)}`,
          ],
          [lt('Visitor_Title', lang, '방문 인원'), partyLabel],
          [lt('Course_Result_Schedule', lang, '일정'), schedule],
        ].map(([label, value], i) => (
          <div key={label} className={s.cellWrap}>
            {i > 0 && <span className={s.rule} />}
            <div className={s.cell}>
              <span className={s.cellLabel}>{label}</span>
              {/* A long value ('Sekitar 5 jam 16 menit', 'Khoảng 5 giờ 31 phút') steps down a size rather
                  than run past its quarter of the bar. */}
              <span className={`${s.cellValue} ${(value?.length ?? 0) > 19 ? s.cellValueLong : ''}`}>{value}</span>
            </div>
          </div>
        ))}
      </div>

      {picks.length > 0 && (
        <div className={s.chips}>
          {picks.map((i) => (
            <span key={i} className={s.chip}>
              {interestLabel(i, lang)}
            </span>
          ))}
        </div>
      )}

      <div
        ref={sheetRef}
        className={`${s.sheet} ${picks.length > 0 ? '' : s.sheetNoChips} ${sheetFull ? s.sheetFull : ''}`}
      >
        <div className={s.origin}>
          {lt('Course_Result_Start', lang, '출발 지점')} &gt; {originName}
          {here?.floor ? ` (${here.floor})` : ''}
        </div>
        <div className={s.timeline}>
          {cards.length > 1 && <span className={s.rail} />}
          {cards.map((c, i) => {
            const isMovie = c.kind === 'movie';
            if (!isMovie) n += 1;
            const shop = c.kind === 'place' ? c.stop.shop : undefined;
            const photo = shop ? shopImages(shop)[0] : undefined;
            const next = cards[i + 1];
            if (c.kind === 'movie' && (!movie || !session)) return null;
            const label = c.kind === 'place' ? c.stop.name : movie!.title;
            const category =
              c.kind === 'place'
                ? c.stop.interest && c.stop.interest !== 'default'
                  ? interestLabel(c.stop.interest, lang)
                  : (() => {
                      const i = shop ? interestOf(shop) : null;
                      return i ? interestLabel(i, lang) : (c.stop.detail.split(' · ')[0] ?? '');
                    })()
                : [lt('Course_Result_Movie', lang, '영화'), movie!.grade ? ratingLabel(movie!.grade, lang) : null]
                    .filter(Boolean)
                    .join(' · ');
            const desc =
              c.kind === 'place'
                ? shop
                  ? shopDescription(shop, lang)
                  : ''
                : lt('Course_Result_MovieDesc', lang, `상영 {n}분 전에 {hall} 앞에 도착하도록 짰어요`)
                    .replace('{n}', String(c.enter ? start - c.enter.at : 10))
                    .replace('{hall}', hallName(session!.screen, lang));
            const place =
              c.kind === 'place'
                ? (c.stop.floor ?? '')
                : [c.enter?.floor, `${cinemaName} ${hallName(session!.screen, lang)}`].filter(Boolean).join(' · ');
            const time =
              c.kind === 'place'
                ? `${toHm(c.stop.at)} ~ ${toHm(c.stop.at + (c.stop.stay ?? 0))}`
                : `${session!.start} ~ ${toHm(end)}`;
            const stay =
              c.kind === 'place'
                ? `${lt('Course_Result_Stay', lang, '머무는 시간')} : ${minutes(c.stop.stay ?? 0, lang)}`
                : `${lt('Course_Result_Runtime', lang, '상영 시간')} : ${minutes(movie!.runtimeMin, lang)}`;
            return (
              <div key={`${c.kind}-${i}`} className={s.row}>
                <span className={`${s.marker} ${isMovie ? s.markerMovie : ''}`}>{isMovie ? '▶' : n}</span>
                <button
                  type="button"
                  className={s.card}
                  data-stop={c.kind}
                  data-name={label}
                  onClick={shop ? () => onOpenShop(shop) : undefined}
                  aria-disabled={shop ? undefined : true}
                >
                  {isMovie ? (
                    movie!.posterUrl ? (
                      <img className={s.photo} src={movie!.posterUrl} alt="" draggable={false} />
                    ) : (
                      <span className={`${s.photo} ${s.poster}`}>{movie!.title}</span>
                    )
                  ) : photo ? (
                    <img className={s.photo} src={photo} alt="" draggable={false} loading="lazy" />
                  ) : (
                    /* A place with no photo shows the 상세's no-image picture (LotteDetail · LotteShopRow). */
                    <img
                      className={`${s.photo} ${s.photoNone}`}
                      src={lotteIconUrl('noimage')}
                      alt=""
                      draggable={false}
                    />
                  )}
                  <span className={s.body}>
                    <span className={s.titleRow}>
                      <span className={s.name}>{label}</span>
                      <span className={s.category}>{category}</span>
                    </span>
                    <span className={s.desc}>{desc}</span>
                    <span className={s.metaRow}>
                      <LineIcon className={s.metaIcon} src={iconMarker} />
                      <span className={s.metaText}>{place}</span>
                    </span>
                    <span className={s.hoursRow}>
                      <span className={s.hoursCell}>
                        <LineIcon className={s.hoursIcon} src={iconAlarm} />
                        <span className={s.time}>{time}</span>
                      </span>
                      <span className={s.dwellCell}>
                        <DwellIcon className={s.hoursIcon} />
                        <span className={s.metaText}>{stay}</span>
                      </span>
                    </span>
                  </span>
                </button>
                {next?.walk != null && next.walk > 0 && (
                  <span className={s.travel}>
                    <span>{minutes(next.walk, lang)}</span>
                    {next.walkMeters != null && next.walkMeters > 0 && (
                      <span className={s.travelKm}>{legKm(next.walkMeters)}</span>
                    )}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        {(!course || cards.length === 0) && (
          <p className={s.empty} data-voice-state="empty">
            {lt('Course_Result_NotAvailable', lang, NOT_AVAILABLE)}
          </p>
        )}
        {skipped.length > 0 && (
          <p className={s.skipped}>
            {lt('Course_Result_Skipped', lang, '{list}은(는) 지금 시간에 맞는 곳이 없어 뺐어요').replace(
              '{list}',
              skipped.map((i) => interestLabel(i, lang)).join(', '),
            )}
          </p>
        )}
      </div>
    </LottePageFrame>
  );
}
