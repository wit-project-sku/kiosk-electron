/**
 * 롯데 건물 안 길안내 — the 매장 상세's way from the kiosk's floor to the shop's cell (Figma 개인 작업
 * 페이지 9999:75 "롯데 건물 안 길안내 — 프론트 전달용", 2026-12-16): LotteIndoorDirections 10000:250
 * and LotteRoutePlans 10001:150.
 *
 * Data: the shop's `route.indoor` (shops/v2) and the 층별안내 plans (`/api/lotte/floor-guide`,
 * already cached by LotteService). Nothing draws without `route.indoor` — the 상세 stays as it was.
 *
 * Look: 제주's AirportDirections.module.css as is (the memo: no new values), tinted #F6E3E0.
 *  · Line: "{출발지}에서 N개 층 아래|위" / "{출발지}와 같은 층"; time slot "7F → 3F" / "같은 층 7F".
 *  · Steps: 출발 "{출발지} {층}" (· "현위치 · 지도의 {수단}로 이동", "현위치" when the kiosk's spot or
 *    the boarding point is unknown) → 수단 + pill + "N개 층 아래로" → the shop (hollow dot) with
 *    "{층} · 내려서 지도의 빨간 칸". Same floor: no 수단 step and the 출발 line is dashed.
 *  · Floors are counted in the floor-guide's order (5F → B1F = 5 floors down).
 *  · Plans: 출발 · 도착 side by side (one when the floors are the same) — the 현위치 pin and the
 *    boarding circle on the first, the getting-off circle and the shop's cell in red on the second.
 *    No coordinates → no pin / circle; no plan → that plan is left out; no plans → no plans row.
 *  · QR (top right of the card): direction-fe `?shopdirection&id=&lang=` plus the way itself
 *    (k · ib · if · it · iv · fv · tv · ic — detailCardSave), since the phone's shop API has no route.
 *
 * Words: the 롯데 sheet's Route_* rows (8 languages); these until a row is there.
 */
import type { CSSProperties } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { Lang } from '@renderer/lib/i18n';
import { kioskPlaceName } from '@renderer/lib/kioskName';
import { buildDetailCardSaveUrlForQr } from '@renderer/lib/detailCardSave';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import type { ShopIndoorRoute } from '@shared/types/shop';
import type { LotteFloorGuide, LotteFloorMap } from '@shared/types/lotte';
import { floorChip, useFloorGuides } from './lotteFloorGuideData';
import { lt } from './lotteText';
import d from '@layouts/components/AirportDirections.module.css';
import s from './LotteIndoorDirections.module.css';

type Text = Partial<Record<Lang, string>>;

const T = {
  fromPlace: {
    key: 'Route_FromPlace',
    t: {
      ko: '{place}에서 {move}',
      en: '{move} from {place}',
      ja: '{place}から{move}',
      zh: '从{place}{move}',
      vi: '{move} từ {place}',
      th: '{move}จาก{place}',
      ru: '{move} от {place}',
      id: '{move} dari {place}',
    },
  },
  sameFloor: {
    key: 'Route_SameFloor',
    t: {
      ko: '{place}와 같은 층',
      en: 'Same floor as {place}',
      ja: '{place}と同じ階',
      zh: '与{place}同一层',
      vi: 'Cùng tầng với {place}',
      th: 'ชั้นเดียวกับ{place}',
      ru: 'Тот же этаж, что {place}',
      id: 'Lantai yang sama dengan {place}',
    },
  },
  floorsDown: {
    key: 'Route_FloorsDown',
    t: {
      ko: '{n}개 층 아래',
      en: '{n} floor(s) down',
      ja: '{n}階下',
      zh: '向下{n}层',
      vi: 'Xuống {n} tầng',
      th: 'ลง {n} ชั้น',
      ru: 'на {n} эт. ниже',
      id: '{n} lantai ke bawah',
    },
  },
  floorsUp: {
    key: 'Route_FloorsUp',
    t: {
      ko: '{n}개 층 위',
      en: '{n} floor(s) up',
      ja: '{n}階上',
      zh: '向上{n}层',
      vi: 'Lên {n} tầng',
      th: 'ขึ้น {n} ชั้น',
      ru: 'на {n} эт. выше',
      id: '{n} lantai ke atas',
    },
  },
  goDown: {
    key: 'Route_GoDown',
    t: {
      ko: '{n}개 층 아래로',
      en: 'Go down {n} floor(s)',
      ja: '{n}階下へ',
      zh: '下行{n}层',
      vi: 'Đi xuống {n} tầng',
      th: 'ลงไป {n} ชั้น',
      ru: 'Спуститесь на {n} эт.',
      id: 'Turun {n} lantai',
    },
  },
  goUp: {
    key: 'Route_GoUp',
    t: {
      ko: '{n}개 층 위로',
      en: 'Go up {n} floor(s)',
      ja: '{n}階上へ',
      zh: '上行{n}层',
      vi: 'Đi lên {n} tầng',
      th: 'ขึ้นไป {n} ชั้น',
      ru: 'Поднимитесь на {n} эт.',
      id: 'Naik {n} lantai',
    },
  },
  sameFloorAt: {
    key: 'Route_SameFloorAt',
    t: {
      ko: '같은 층 {floor}',
      en: 'Same floor {floor}',
      ja: '同じ階 {floor}',
      zh: '同一层 {floor}',
      vi: 'Cùng tầng {floor}',
      th: 'ชั้นเดียวกัน {floor}',
      ru: 'Тот же этаж {floor}',
      id: 'Lantai sama {floor}',
    },
  },
  walk: {
    key: 'Route_Walk',
    t: {
      ko: '도보',
      en: 'Walk',
      ja: '徒歩',
      zh: '步行',
      vi: 'Đi bộ',
      th: 'เดิน',
      ru: 'Пешком',
      id: 'Jalan kaki',
    },
  },
  elevator: {
    key: 'Route_Elevator',
    t: {
      ko: '엘리베이터',
      en: 'Elevator',
      ja: 'エレベーター',
      zh: '电梯',
      vi: 'Thang máy',
      th: 'ลิฟต์',
      ru: 'Лифт',
      id: 'Lift',
    },
  },
  escalator: {
    key: 'Route_Escalator',
    t: {
      ko: '에스컬레이터',
      en: 'Escalator',
      ja: 'エスカレーター',
      zh: '自动扶梯',
      vi: 'Thang cuốn',
      th: 'บันไดเลื่อน',
      ru: 'Эскалатор',
      id: 'Eskalator',
    },
  },
  here: {
    key: 'Route_Here',
    t: {
      ko: '현위치',
      en: 'You are here',
      ja: '現在地',
      zh: '当前位置',
      vi: 'Vị trí hiện tại',
      th: 'ตำแหน่งปัจจุบัน',
      ru: 'Вы здесь',
      id: 'Anda di sini',
    },
  },
  goVia: {
    key: 'Route_GoVia',
    t: {
      ko: '현위치 · 지도의 {via}로 이동',
      en: 'You are here · Go to the {via} on the map',
      ja: '現在地 · 地図の{via}へ',
      zh: '当前位置 · 前往地图上的{via}',
      vi: 'Vị trí hiện tại · Đến {via} trên bản đồ',
      th: 'ตำแหน่งปัจจุบัน · ไปที่{via}บนแผนที่',
      ru: 'Вы здесь · Идите к: {via} (см. карту)',
      id: 'Anda di sini · Menuju {via} di peta',
    },
  },
  arriveDown: {
    key: 'Route_ArriveDown',
    t: {
      ko: '{floor} · 내려서 지도의 빨간 칸',
      en: '{floor} · Get off, then the red cell on the map',
      ja: '{floor} · 降りて地図の赤い区画',
      zh: '{floor} · 下来后前往地图上的红色区域',
      vi: '{floor} · Xuống rồi đến ô đỏ trên bản đồ',
      th: '{floor} · ลงแล้วไปที่ช่องสีแดงบนแผนที่',
      ru: '{floor} · Выйдите, затем к красной ячейке на карте',
      id: '{floor} · Turun, lalu ke kotak merah di peta',
    },
  },
  arriveUp: {
    key: 'Route_ArriveUp',
    t: {
      ko: '{floor} · 올라가서 지도의 빨간 칸',
      en: '{floor} · Get off, then the red cell on the map',
      ja: '{floor} · 上がって地図の赤い区画',
      zh: '{floor} · 上去后前往地图上的红色区域',
      vi: '{floor} · Lên rồi đến ô đỏ trên bản đồ',
      th: '{floor} · ขึ้นไปแล้วไปที่ช่องสีแดงบนแผนที่',
      ru: '{floor} · Выйдите, затем к красной ячейке на карте',
      id: '{floor} · Naik, lalu ke kotak merah di peta',
    },
  },
  arriveSame: {
    key: 'Route_ArriveSame',
    t: {
      ko: '{floor} · 지도의 빨간 칸',
      en: '{floor} · The red cell on the map',
      ja: '{floor} · 地図の赤い区画',
      zh: '{floor} · 地图上的红色区域',
      vi: '{floor} · Ô đỏ trên bản đồ',
      th: '{floor} · ช่องสีแดงบนแผนที่',
      ru: '{floor} · Красная ячейка на карте',
      id: '{floor} · Kotak merah di peta',
    },
  },
  depart: {
    key: 'Route_Depart',
    t: {
      ko: '출발 · {floor}',
      en: 'Start · {floor}',
      ja: '出発 · {floor}',
      zh: '出发 · {floor}',
      vi: 'Xuất phát · {floor}',
      th: 'ออกเดินทาง · {floor}',
      ru: 'Старт · {floor}',
      id: 'Berangkat · {floor}',
    },
  },
  arrive: {
    key: 'Route_Arrive',
    t: {
      ko: '도착 · {floor}',
      en: 'Arrive · {floor}',
      ja: '到着 · {floor}',
      zh: '到达 · {floor}',
      vi: 'Đến nơi · {floor}',
      th: 'ถึง · {floor}',
      ru: 'Прибытие · {floor}',
      id: 'Tiba · {floor}',
    },
  },
  foot: {
    key: 'Route_Foot',
    t: {
      ko: '엘리베이터 운행 층은 매장 사정에 따라 다를 수 있습니다',
      en: 'Elevator stops may vary by store',
      ja: 'エレベーターの停止階は店舗の事情により異なる場合があります',
      zh: '电梯停靠楼层可能因商场情况而异',
      vi: 'Các tầng thang máy dừng có thể thay đổi tùy cửa hàng',
      th: 'ชั้นที่ลิฟต์จอดอาจแตกต่างกันตามร้านค้า',
      ru: 'Этажи остановки лифта могут отличаться',
      id: 'Lantai pemberhentian lift dapat berbeda',
    },
  },
} as const satisfies Record<string, { key: string; t: Text }>;

const say = (
  c: { key: string; t: Text },
  lang: Lang,
  slots: Record<string, string | number> = {},
): string =>
  Object.entries(slots).reduce(
    (text, [k, v]) => text.replace(`{${k}}`, String(v)),
    lt(c.key, lang, c.t),
  );

/** Floor order from the plans when this building has them, else read off the name (B2F < B1F < 1F). */
function floorIndex(floor: string, guide: LotteFloorGuide | null): number {
  const i = guide?.floors.findIndex((f) => f.floor === floor) ?? -1;
  if (i >= 0) return i;
  const m = /^(B)?(\d+)/i.exec(floor);
  if (!m) return NaN;
  return m[1] ? -Number(m[2]) : Number(m[2]) - 1;
}

const isIndoor = (v: unknown): v is ShopIndoorRoute => {
  const r = v as ShopIndoorRoute | null;
  return (
    !!r &&
    typeof r.fromFloor === 'string' &&
    !!r.fromFloor &&
    typeof r.toFloor === 'string' &&
    !!r.toFloor
  );
};
const isPoint = (p: unknown): p is { x: number; y: number } => {
  const q = p as { x?: unknown; y?: unknown } | null;
  return !!q && Number.isFinite(q.x) && Number.isFinite(q.y);
};

/** Plans are drawn 826 wide (two of them and the 28 gap fill the 1680 card body, 10001:150). */
const PLAN_W = 826;
/** The boarding / getting-off circle in the plan's own units (the memo: r 44, line 9). */
const VIA_R = 44;
const VIA_LINE = 9;

interface PlanProps {
  caption: string;
  map: LotteFloorMap;
  here?: { x: number; y: number } | null;
  hereText: string;
  via?: { x: number; y: number } | null;
  cellId?: string | null;
  shopName?: string;
}

function Plan({ caption, map, here, hereText, via, cellId, shopName }: PlanProps): JSX.Element {
  const w = PLAN_W;
  const h = map.width > 0 ? Math.round((PLAN_W * map.height) / map.width) : PLAN_W;
  const cell = cellId ? (map.labels.find((l) => l.id === cellId) ?? null) : null;
  const box = cell?.box ?? null;
  return (
    <div className={s.plan}>
      <p className={s.planCaption}>{caption}</p>
      <div className={s.planBox} style={{ width: w, height: h }}>
        <img
          src={map.mapUrl}
          alt=""
          className={s.planImg}
          style={{ width: w, height: h }}
          draggable={false}
        />
        <svg
          className={s.planMarks}
          viewBox={`0 0 ${map.width} ${map.height}`}
          style={{ width: w, height: h }}
          aria-hidden
        >
          {cell?.shape ? (
            <path className={s.cell} d={cell.shape} />
          ) : box ? (
            <rect
              className={s.cell}
              x={box[0] * map.width}
              y={box[1] * map.height}
              width={(box[2] - box[0]) * map.width}
              height={(box[3] - box[1]) * map.height}
            />
          ) : null}
          {via && (
            <circle
              className={s.via}
              cx={via.x * map.width}
              cy={via.y * map.height}
              r={VIA_R}
              strokeWidth={VIA_LINE}
            />
          )}
        </svg>
        {cell && shopName && (
          <span
            className={s.cellName}
            style={{ left: cell.x * w, top: (box ? box[1] : cell.y) * h } as CSSProperties}
          >
            {shopName}
          </span>
        )}
        {here && (
          <div className={s.here} style={{ left: here.x * w, top: here.y * h }}>
            <img src={lotteIconUrl('fg-here')} alt="" className={s.hereIcon} draggable={false} />
            <span className={s.hereLabel}>{hereText}</span>
          </div>
        )}
      </div>
    </div>
  );
}

interface Props {
  indoor: ShopIndoorRoute | null | undefined;
  /** The shop's name in the visitor's language — the last step and its cell on the plan. */
  shopName: string;
  shopId?: number;
  from: string;
  kioskId: string;
  lang: Lang;
}

export function LotteIndoorDirections({
  indoor,
  shopName,
  shopId,
  from,
  kioskId,
  lang,
}: Props): JSX.Element | null {
  const { guides } = useFloorGuides();
  if (!isIndoor(indoor)) return null;

  const guide = guides?.find((g) => g.building === indoor.building) ?? null;
  const place = kioskPlaceName(kioskId, lang);
  const fromChip = floorChip(indoor.fromFloor, lang);
  const toChip = floorChip(indoor.toFloor, lang);
  const a = floorIndex(indoor.fromFloor, guide);
  const b = floorIndex(indoor.toFloor, guide);
  const same = indoor.fromFloor === indoor.toFloor;
  const n = Number.isFinite(a) && Number.isFinite(b) ? Math.abs(b - a) : 0;
  const down = b < a;

  const line = same
    ? say(T.sameFloor, lang, { place })
    : n > 0
      ? say(T.fromPlace, lang, { place, move: say(down ? T.floorsDown : T.floorsUp, lang, { n }) })
      : place;
  const time = same ? say(T.sameFloorAt, lang, { floor: fromChip }) : `${fromChip} → ${toChip}`;
  const viaName = indoor.via === 'ELEVATOR' ? say(T.elevator, lang) : say(T.escalator, lang);

  const hereSpot =
    guide?.here && guide.here.floor === indoor.fromFloor && isPoint(guide.here)
      ? { x: guide.here.x!, y: guide.here.y! }
      : null;
  const fromVia = isPoint(indoor.fromVia) ? indoor.fromVia : null;
  const toVia = isPoint(indoor.toVia) ? indoor.toVia : null;
  const hereText = say(T.here, lang);
  const departMeta = !same && hereSpot && fromVia ? say(T.goVia, lang, { via: viaName }) : hereText;
  const arriveMeta = say(same ? T.arriveSame : down ? T.arriveDown : T.arriveUp, lang, {
    floor: toChip,
  });

  // The way rides in the QR (k · ib · if · it · iv · fv · tv · ic): the phone's shop API has no route.
  const kioskNo = Number(/\d+/.exec(kioskId)?.[0]);
  const qr =
    shopId != null
      ? buildDetailCardSaveUrlForQr({
          lang,
          from,
          shopId,
          indoor,
          kioskNo: Number.isFinite(kioskNo) ? kioskNo : undefined,
        })
      : null;

  const fromMap = guide?.floors.find((f) => f.floor === indoor.fromFloor) ?? null;
  const toMap = guide?.floors.find((f) => f.floor === indoor.toFloor) ?? null;

  return (
    <div className={s.root}>
      <div className={d.wrap}>
        <p className={d.distance}>{line}</p>
        <div className={d.busCard}>
          {qr && (
            <div className={d.cardQr}>
              <QRCodeSVG value={qr} level="M" size={132} />
            </div>
          )}
          <div className={d.modeHead}>
            <span className={d.modeHeadLeft}>
              <span className={d.modeIcon} aria-hidden="true">
                🚶
              </span>
              <span className={d.modeLabel}>{say(T.walk, lang)}</span>
            </span>
            <span className={`${d.modeTime} ${d.modeTimeAccent}`}>{time}</span>
          </div>
          <div className={`${d.timeline} ${s.timeline}`}>
            <div className={`${d.stop} ${same ? d.stopDashed : ''}`}>
              <div className={d.rail}>
                <span className={d.dot} aria-hidden="true" />
              </div>
              <div className={d.stopBody}>
                <div className={d.stopTop}>
                  <p className={d.stopName}>{`${place} ${fromChip}`}</p>
                </div>
                <p className={d.stopMeta}>{departMeta}</p>
              </div>
            </div>
            {!same && (
              <div className={d.stop}>
                <div className={d.rail}>
                  <span className={d.dot} aria-hidden="true" />
                </div>
                <div className={d.stopBody}>
                  <div className={d.stopTop}>
                    <p className={d.stopName}>{viaName}</p>
                    <span className={d.pill}>{time}</span>
                  </div>
                  {n > 0 && (
                    <p className={d.stopMeta}>{say(down ? T.goDown : T.goUp, lang, { n })}</p>
                  )}
                </div>
              </div>
            )}
            <div className={`${d.stop} ${d.stopLast} ${d.stopDest}`}>
              <div className={d.rail}>
                <span className={`${d.dot} ${d.dotHollow}`} aria-hidden="true" />
              </div>
              <div className={d.stopBody}>
                <div className={d.stopTop}>
                  <p className={`${d.stopName} ${d.stopNameDest}`}>{shopName}</p>
                </div>
                <p className={d.stopMeta}>{arriveMeta}</p>
              </div>
            </div>
          </div>
          {indoor.via === 'ELEVATOR' && <p className={d.busFoot}>{say(T.foot, lang)}</p>}
        </div>
      </div>
      {(fromMap || toMap) && (
        <div className={s.plans}>
          {same ? (
            (toMap ?? fromMap) && (
              <Plan
                caption={say(T.arrive, lang, { floor: toChip })}
                map={(toMap ?? fromMap)!}
                here={hereSpot}
                hereText={hereText}
                cellId={indoor.cellId}
                shopName={shopName}
              />
            )
          ) : (
            <>
              {fromMap && (
                <Plan
                  caption={say(T.depart, lang, { floor: fromChip })}
                  map={fromMap}
                  here={hereSpot}
                  hereText={hereText}
                  via={fromVia}
                />
              )}
              {toMap && (
                <Plan
                  caption={say(T.arrive, lang, { floor: toChip })}
                  map={toMap}
                  hereText={hereText}
                  via={toVia}
                  cellId={indoor.cellId}
                  shopName={shopName}
                />
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
