/**
 * Draws 혜화 교통안내's area map (src/renderer/src/assets/photos/hyehwa/transport/area-map.png) in the
 * manner of 인사동's: pink streets on white, a lettered frame, the subway in its line colour.
 *
 *   npx electron scripts/make-hyehwa-map.mjs
 *
 * 인사동's own map is CC BY-NC-ND, so none of its art is reused; the drawings here are this file's.
 * Streets, buildings, the wall and the station come from OpenStreetMap (ODbL: the credit on the map
 * must stay); the venues are the 혜화 catalogue's (/api/shops/v2). The PNG is committed, so a build
 * needs neither the network nor this script.
 *
 * KIOSK: fill it in when the kiosk's place is decided, and run again.
 */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { app, BrowserWindow } from 'electron';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'src/renderer/src/assets/photos/hyehwa/transport/area-map.png');
const FONTS = join(ROOT, 'src/renderer/src/features/donation/assets/fonts');

/** [lat, lon] of the kiosk, or null while it is undecided. */
const KIOSK = null;

/* ── Frame ── */
const W = 2200;
const H = 1960;
const EDGE = 28;
const SOUTH = 37.5778;
const NORTH = 37.5868;
const WEST = 126.9958;
const SCALE = (H - 2 * EDGE) / (NORTH - SOUTH);
const LON_SCALE = SCALE * Math.cos((37.582 * Math.PI) / 180);
const EAST = WEST + (W - 2 * EDGE) / LON_SCALE;
const at = (lat, lon) => [EDGE + (lon - WEST) * LON_SCALE, EDGE + (NORTH - lat) * SCALE];
const n = (v) => v.toFixed(1);

const COLOR = {
  street: '#efc3d0',
  lane: '#f5d8e0',
  block: '#ececea',
  park: '#dcebcf',
  line4: '#00a5de',
  stage: '#b3123f',
  art: '#6a2c91',
  site: '#9a6a1e',
  text: '#2b2b2b',
  frameA: '#96245c',
  frameB: '#2a6f97',
};

/* ── What is named ── lat, lon from the 혜화 catalogue. */
const STAGES = `
대학로예술극장|37.58209|127.00318
서울문화재단 대학로극장 쿼드|37.58369|127.00374
예스24스테이지|37.58273|127.00326
예스24아트원|37.58032|127.00399
링크아트센터|37.58469|127.00230
링크아트센터드림|37.58329|127.00329
TOM|37.58227|127.00365
대학로자유극장|37.58274|127.00361
드림시어터|37.58235|127.00285
아르코꿈밭극장|37.58206|127.00372
동덕여자대학교 공연예술센터|37.58363|127.00333
서경대학교 공연예술센터|37.58350|127.00218
NOL 서경스퀘어|37.58352|127.00214
놀 유니플렉스|37.58117|127.00370
한양레퍼토리극장|37.58392|127.00220
상명아트홀|37.58336|127.00274
한성아트홀|37.58376|126.99995
샤봉디씨어터|37.58398|127.00083
컬쳐씨어터|37.58248|127.00326
브릭스씨어터|37.58095|127.00370
플러스씨어터|37.58083|127.00397
미마지아트센터 물빛극장|37.58027|127.00353
미마지아트센터 풀빛극장|37.58033|127.00351
예술공간혜화|37.58664|127.00046
연극실험실 혜화동1번지|37.58637|127.00135
봄날아트홀|37.58000|127.00425
콘텐츠그라운드|37.58096|127.00371
씨어터쿰|37.58442|126.99955
중앙대학교 공연예술원|37.57892|127.00495
마로니에공원 야외공연장|37.58034|127.00251
서연아트홀|37.58391|127.00058
해피씨어터|37.58189|127.00257
스타스테이지|37.58271|127.00282
세우아트센터|37.58189|127.00393
파랑새극장|37.58158|127.00233
예그린씨어터|37.58389|127.00304
대학로우리극장|37.58222|127.00253
공간아울|37.58188|127.00229
JS아트홀|37.58243|127.00435
SH아트홀|37.57989|127.00357
틴틴홀|37.58160|127.00355
지인시어터|37.57984|127.00349
열린극장|37.58369|127.00034
성균소극장|37.58414|126.99799
탑아트홀|37.58144|127.00430
마당세실극장|37.57867|127.00465
라온아트홀|37.58185|127.00280
올래홀|37.58160|127.00355
서울연극센터|37.58339|127.00132
`;
const ARTS = `
아르코미술관|37.58046|127.00324
국립어린이과학관|37.58200|126.99719
짚풀생활사박물관|37.58492|126.99998
혜화아트센터|37.58529|127.00185
낙산전시관|37.58042|127.00713
동숭갤러리|37.58413|127.00080
서울창작예술센터|37.58068|127.00592
갤러리 혜화|37.58616|126.99931`;
const SITES = `
서울경모궁지|37.58049|126.99989
하마비와 탕평비각|37.58480|126.99686`;
const RESTROOMS = [
  [37.58194, 127.0065],
  [37.58041, 127.00252],
  [37.57956, 126.999],
  [37.57861, 127.00603],
  [37.58351, 126.99979],
  [37.57812, 127.00301],
  [37.5861, 127.00139],
  [37.58305, 127.00115],
  [37.57941, 127.00182],
  [37.58017, 127.00713],
  [37.58559, 126.99677],
];

const parse = (rows, color) =>
  rows
    .trim()
    .split('\n')
    .map((row) => {
      const [name, lat, lon] = row.split('|');
      return { name, at: at(Number(lat), Number(lon)), color };
    });

/* ── OpenStreetMap ── */
async function loadStreets() {
  const box = `(${SOUTH - 0.0006},${WEST - 0.0006},${NORTH + 0.0006},${EAST + 0.0006})`;
  const kinds = [
    'way["highway"]',
    'way["building"]',
    'way["leisure"="park"]',
    'way["barrier"="city_wall"]',
    'way["railway"="subway"]',
    'node["railway"="subway_entrance"]',
    'node["highway"="bus_stop"]',
  ];
  const query = `[out:json][timeout:60];(${kinds.map((k) => k + box + ';').join('')});out geom;`;
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'User-Agent': 'kiosk-map-build' },
    body: new URLSearchParams({ data: query }),
  });
  if (!res.ok) throw new Error(`Overpass answered ${res.status}`);
  return (await res.json()).elements;
}

const points = (way) => way.geometry.map((g) => at(g.lat, g.lon));
const path = (pts, close = false) =>
  'M' + pts.map(([x, y]) => `${n(x)} ${n(y)}`).join('L') + (close ? 'Z' : '');
const area = (pts) =>
  Math.abs(
    pts.reduce((sum, [x, y], i) => {
      const [u, v] = pts[(i + 1) % pts.length];
      return sum + x * v - u * y;
    }, 0),
  ) / 2;

const STREET_WIDTH = {
  primary: 62,
  primary_link: 34,
  tertiary: 30,
  unclassified: 22,
  pedestrian: 22,
  living_street: 18,
  residential: 17,
};
/** Named alleys OSM files as service or footway: 대학로's theatre lanes are among them. */
const ALLEY_WIDTH = 13;
const streetWidth = ({ highway, name = '' }) =>
  STREET_WIDTH[highway] ?? (/(길|로)$/.test(name) && highway !== 'steps' ? ALLEY_WIDTH : 0);

/* ── Labels ── Greedy: right, left, below, above of the dot; a name with no room is left out, dot and all. */
const taken = [];
const hits = (a) => taken.some((b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]);
const reserve = (x0, y0, x1, y1) => taken.push([x0, y0, x1, y1]);
const textWidth = (s, size) =>
  [...s].reduce((w, ch) => w + (/[ -~]/.test(ch) ? 0.56 : 0.9) * size, 0);
const halo = `paint-order="stroke" stroke="#fff" stroke-width="6" stroke-linejoin="round"`;

function label({ name, at: [x, y], color }, size = 19) {
  const w = textWidth(name, size);
  const h = size * 1.15;
  const spots = [
    [x + 11, y - h / 2, 'start', x + 11, y + size * 0.35],
    [x - 11 - w, y - h / 2, 'end', x - 11, y + size * 0.35],
    [x - w / 2, y + 9, 'middle', x, y + 9 + size * 0.85],
    [x - w / 2, y - 9 - h, 'middle', x, y - 9 - size * 0.25],
    [x + 8, y + 3, 'start', x + 8, y + 3 + size * 0.85],
    [x + 8, y - 3 - h, 'start', x + 8, y - 3 - size * 0.25],
    [x - 8 - w, y + 3, 'end', x - 8, y + 3 + size * 0.85],
    [x - 8 - w, y - 3 - h, 'end', x - 8, y - 3 - size * 0.25],
  ];
  const dot = `<circle cx="${n(x)}" cy="${n(y)}" r="6.5" fill="${color}"/>`;
  for (const [x0, y0, anchor, tx, ty] of spots) {
    const box = [x0, y0, x0 + w, y0 + h];
    if (x0 < EDGE + 4 || x0 + w > W - EDGE - 4 || hits(box)) continue;
    reserve(...box);
    return `${dot}<text x="${n(tx)}" y="${n(ty)}" text-anchor="${anchor}" font-size="${size}" font-weight="600" fill="${color}" ${halo}>${name}</text>`;
  }
  console.log(`no room: ${name}`);
  return '';
}

/** Bold black names of the large places, set by hand. */
function title(name, [x, y], size = 25, extra = '') {
  const lines = name.split('/');
  const w = Math.max(...lines.map((l) => textWidth(l, size)));
  reserve(x - w / 2 - 4, y - size, x + w / 2 + 4, y + size * 1.2 * (lines.length - 1) + 8);
  return lines
    .map(
      (l, i) =>
        `<text x="${n(x)}" y="${n(y + i * size * 1.2)}" text-anchor="middle" font-size="${size}" font-weight="700" fill="${COLOR.text}" ${halo} ${extra}>${l}</text>`,
    )
    .join('');
}

/* ── Drawings ── each stands on (0, 0), its middle foot. */
const place = (art, [x, y], scale = 1) =>
  `<g transform="translate(${n(x)} ${n(y)}) scale(${scale})">${art}</g>`;
const ink = 'stroke="#5b534e" stroke-width="2" stroke-linejoin="round"';
const windows = (cols, rows, x, y, dx, dy, w, h, fill = '#cfe3ee') =>
  Array.from({ length: cols * rows }, (_, i) => {
    const cx = x + (i % cols) * dx;
    const cy = y + Math.floor(i / cols) * dy;
    return `<rect x="${cx}" y="${cy}" width="${w}" height="${h}" fill="${fill}" stroke="#7d746e" stroke-width="1"/>`;
  }).join('');
const TREE = `<path d="M-4 0V-22H4V0Z" fill="#8a6846"/><circle cx="-13" cy="-32" r="15" fill="#86b661"/><circle cx="13" cy="-32" r="15" fill="#79aa55"/><circle cy="-46" r="18" fill="#92c06c"/>`;
const PINE = `<path d="M-3 0V-14H3V0Z" fill="#8a6846"/><path d="M-20 -12 0 -44 20 -12Z" fill="#5f9150"/><path d="M-16 -30 0 -60 16 -30Z" fill="#6da05c"/>`;
const ART = {
  /** 아르코: 김수근's red brick. */
  brick: `<path d="M-70 0V-62H-22V-88H34V-50H70V0Z" fill="#b9614a" ${ink}/><path d="M-70 -46H-22M-22 -70H34M34 -34H70" stroke="#8f4635" stroke-width="2"/><path d="M-12 0V-34H22V0Z" fill="#f4e3c8" ${ink}/>${windows(2, 1, -60, -34, 18, 0, 11, 16, '#f4e3c8')}`,
  /** 대한의원: the clock tower. */
  clock: `<path d="M-78 0V-48H78V0Z" fill="#c4705a" ${ink}/><path d="M-84 -48 -70 -66H70L84 -48Z" fill="#6f7f86" ${ink}/><path d="M-20 0V-98H20V0Z" fill="#d08670" ${ink}/><path d="M-24 -98C-22 -126 22 -126 24 -98Z" fill="#5d7d78" ${ink}/><path d="M0 -119V-134" stroke="#5b534e" stroke-width="3"/><circle cy="-78" r="12" fill="#fff" ${ink}/><path d="M0 -86V-78H6" stroke="#5b534e" stroke-width="2" fill="none"/>${windows(2, 1, -66, -34, 22, 0, 12, 20)}${windows(2, 1, 32, -34, 22, 0, 12, 20)}<path d="M-9 0V-26H9V0Z" fill="#6a4a38"/>`,
  hospital: `<path d="M-64 0V-104H20V0Z" fill="#eef1f3" ${ink}/><path d="M20 0V-70H74V0Z" fill="#dfe6ea" ${ink}/>${windows(4, 5, -54, -80, 18, 16, 11, 9)}${windows(3, 3, 27, -58, 15, 16, 10, 9)}<circle cx="-22" cy="-92" r="9" fill="#d33a3a"/><path d="M-22 -97V-87M-27 -92H-17" stroke="#fff" stroke-width="3.5"/>`,
  church: `<path d="M-52 0V-54L-6 -76V0Z" fill="#e6ddd0" ${ink}/><path d="M-6 0V-110H34V0Z" fill="#f1eade" ${ink}/><path d="M14 -110V-138M4 -128H24" stroke="#5b534e" stroke-width="4"/><path d="M6 0V-26A8 8 0 0 1 22 -26V0Z" fill="#7a5a44"/>${windows(1, 3, 8, -94, 0, 20, 12, 12, '#a9c6d8')}${windows(2, 1, -42, -36, 18, 0, 10, 20, '#a9c6d8')}`,
  hanok: `<path d="M-60 0V-32H60V0Z" fill="#efe6d6" ${ink}/><path d="M-44 0V-32M-15 0V-32M15 0V-32M44 0V-32" stroke="#8d3f2c" stroke-width="6"/><path d="M-84 -30C-58 -36 -50 -52 -46 -66H46C50 -52 58 -36 84 -30Z" fill="#6c7780" ${ink}/><path d="M-50 -66H50" stroke="#4b545b" stroke-width="7" stroke-linecap="round"/>`,
  campus: `<path d="M-70 0V-56H70V0Z" fill="#e9dccb" ${ink}/><path d="M-24 0V-82H24V0Z" fill="#dcc9b2" ${ink}/>${windows(2, 2, -62, -46, 18, 22, 11, 13)}${windows(2, 2, 32, -46, 18, 22, 11, 13)}${windows(2, 2, -15, -72, 18, 20, 12, 12)}<path d="M-8 0V-22H8V0Z" fill="#6a4a38"/>`,
  stage: `<path d="M-50 0C-54 -40 -28 -62 0 -62S54 -40 50 0Z" fill="#f6efe2" ${ink}/><path d="M-36 0C-38 -30 -20 -46 0 -46S38 -30 36 0Z" fill="#8f2f4c"/><path d="M-36 0C-30 -14 -30 -26 -22 -38M36 0C30 -14 30 -26 22 -38" stroke="#c4617d" stroke-width="5" fill="none"/>`,
};

const ICON = {
  bus: `<rect x="-13" y="-13" width="26" height="26" rx="5" fill="#1e9e5a"/><rect x="-8" y="-8" width="16" height="13" rx="2.5" fill="#fff"/><path d="M-6 -5H6V0H-6Z" fill="#1e9e5a"/><circle cx="-5" cy="7" r="2.4" fill="#fff"/><circle cx="5" cy="7" r="2.4" fill="#fff"/>`,
  wc: `<rect x="-13" y="-13" width="26" height="26" rx="5" fill="#2b2b2b"/><g fill="#fff"><circle cx="-5.5" cy="-7" r="2.6"/><path d="M-9 -3H-2V3H-3.6V9H-7.4V3H-9Z"/><circle cx="5.5" cy="-7" r="2.6"/><path d="M3.4 -3H7.6L10 4H7.6V9H3.4V4H1Z"/></g>`,
  kiosk: `<path d="M0 0C-22 -26 -26 -36 -26 -46A26 26 0 0 1 26 -46C26 -36 22 -26 0 0Z" fill="#00584e" stroke="#fff" stroke-width="4"/><circle cy="-46" r="11" fill="#fff"/>`,
};
const icon = (name, [x, y], scale = 1) => {
  const r = 14 * scale;
  reserve(x - r, y - r, x + r, y + r);
  return `<g transform="translate(${n(x)} ${n(y)}) scale(${scale})">${ICON[name]}</g>`;
};

/* ── The subway ── */
function subway(elements) {
  const entrances = elements
    .filter((e) => e.tags?.railway === 'subway_entrance')
    .map((e) => ({ ref: e.tags.ref, at: at(e.lat, e.lon) }))
    // 한성대입구's stand past the frame.
    .filter(({ at: [, y] }) => y > 200);
  if (entrances.length !== 4) throw new Error(`혜화역 has 4 exits, found ${entrances.length}`);
  const track = elements
    .filter((e) => e.tags?.railway === 'subway')
    .map((e) => `<path d="${path(points(e))}"/>`)
    .join('');
  const top =
    (entrances.find((e) => e.ref === '1').at[1] + entrances.find((e) => e.ref === '4').at[1]) / 2;
  const foot = entrances.find((e) => e.ref === '2').at[1];
  const midX = (refs) => refs.reduce((s, r) => s + entrances.find((e) => e.ref === r).at[0], 0) / 2;
  const [xTop, xFoot] = [midX(['1', '4']), midX(['2', '3'])];
  const angle = (Math.atan2(foot - top, xFoot - xTop) * 180) / Math.PI;
  const [cx, cy] = [(xTop + xFoot) / 2, (top + foot) / 2];
  reserve(Math.min(xTop, xFoot) - 30, top - 10, Math.max(xTop, xFoot) + 30, foot + 10);
  const exits = entrances
    .map(({ ref, at: [, y] }) => {
      const side = ref === '1' || ref === '2' ? 1 : -1;
      const barX = xTop + ((xFoot - xTop) * (y - top)) / (foot - top);
      const [ex, ey] = [barX + side * 82, y];
      reserve(Math.min(barX, ex) - 24, ey - 24, Math.max(barX, ex) + 24, ey + 24);
      return `<path d="M${n(barX)} ${n(y)}H${n(ex)}" stroke="${COLOR.line4}" stroke-width="13"/><circle cx="${n(ex)}" cy="${n(ey)}" r="22" fill="${COLOR.line4}" stroke="#fff" stroke-width="3"/><text x="${n(ex)}" y="${n(ey + 10)}" text-anchor="middle" font-size="28" font-weight="700" fill="#fff">${ref}</text>`;
    })
    .join('');
  return `<g fill="none" stroke="${COLOR.line4}" stroke-width="11" stroke-linecap="round">${track}</g>
    <path d="M${n(xTop)} ${n(top - 26)}L${n(xFoot)} ${n(foot + 26)}" stroke="${COLOR.line4}" stroke-width="54"/>${exits}
    <text transform="translate(${n(cx)} ${n(cy)}) rotate(${n(angle)})" y="10" text-anchor="middle" font-size="28" font-weight="700" fill="#fff">4호선 혜화역</text>`;
}

/* ── Frame, legend ── */
function frame() {
  const cols = 5;
  const parts = [];
  for (let i = 0; i < cols; i++) {
    const w = W / cols;
    const h = H / cols;
    const [a, b] = i % 2 ? [COLOR.frameB, COLOR.frameA] : [COLOR.frameA, COLOR.frameB];
    const letter = 'ABCDE'[i];
    const text = (x, y, s) =>
      `<text x="${n(x)}" y="${n(y)}" text-anchor="middle" font-size="20" font-weight="700" fill="#fff">${s}</text>`;
    parts.push(
      `<rect x="${i * w}" y="0" width="${w}" height="${EDGE}" fill="${a}"/><rect x="${i * w}" y="${H - EDGE}" width="${w}" height="${EDGE}" fill="${a}"/>`,
      `<rect x="0" y="${i * h}" width="${EDGE}" height="${h}" fill="${b}"/><rect x="${W - EDGE}" y="${i * h}" width="${EDGE}" height="${h}" fill="${b}"/>`,
      text((i + 0.5) * w, 21, i + 1),
      text((i + 0.5) * w, H - 7, i + 1),
      text(EDGE / 2, (i + 0.5) * h + 7, letter),
      text(W - EDGE / 2, (i + 0.5) * h + 7, letter),
    );
    if (i)
      parts.push(
        `<path d="M${i * w} ${EDGE}V${H - EDGE}M${EDGE} ${i * h}H${W - EDGE}" stroke="#c9b87c" stroke-width="1.5" stroke-dasharray="5 6"/>`,
      );
  }
  return parts.join('');
}

const LEGEND = { x: 1838, y: 120, w: 306, h: 330 };
function legend() {
  const { x, y, w, h } = LEGEND;
  const dot = (c) => `<circle r="8" fill="${c}"/>`;
  const rows = [
    [`<rect x="-15" y="-7" width="30" height="14" fill="${COLOR.line4}"/>`, '지하철 4호선'],
    [ICON.bus, '버스정류장'],
    [ICON.wc, '개방화장실'],
    [dot(COLOR.stage), '공연장'],
    [dot(COLOR.art), '미술관 · 박물관'],
    [dot(COLOR.site), '유적지'],
    [`<path d="M-15 0H15" stroke="#8b8378" stroke-width="9" stroke-dasharray="8 4"/>`, '한양도성'],
  ];
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#faeee9"/>${rows
    .map(
      ([mark, words], i) =>
        `<g transform="translate(${x + 38} ${y + 36 + i * 43})">${mark}<text x="30" y="8" font-size="23" font-weight="600" fill="${COLOR.text}">${words}</text></g>`,
    )
    .join('')}
    <text x="${x + w / 2}" y="${y - 58}" text-anchor="middle" font-size="24" font-weight="700" fill="${COLOR.text}">N</text>
    <path d="M${x + w / 2} ${y - 50}l13 34-13-9-13 9Z" fill="${COLOR.text}"/>
    <text x="${x + w}" y="${y + h + 28}" text-anchor="end" font-size="17" font-weight="500" fill="#666" ${halo}>지도 데이터 © OpenStreetMap contributors</text>`;
}

function streetName(name, [lat, lon], angle, size = 21) {
  const [x, y] = at(lat, lon);
  const half = textWidth(name, size) / 2;
  const [c, s] = [
    Math.abs(Math.cos((angle * Math.PI) / 180)),
    Math.abs(Math.sin((angle * Math.PI) / 180)),
  ];
  reserve(x - half * c - 10, y - half * s - 10, x + half * c + 10, y + half * s + 10);
  return `<text transform="translate(${n(x)} ${n(y)}) rotate(${angle})" y="7" text-anchor="middle" font-size="${size}" font-weight="500" fill="#7a5562">${name}</text>`;
}

function draw(elements) {
  const ways = elements.filter((e) => e.type === 'way');
  const buildings = ways
    .filter((w) => w.tags.building)
    .map(points)
    .filter((p) => area(p) > 900)
    .map((p) => `<path d="${path(p, true)}"/>`)
    .join('');
  const parks = ways
    .filter((w) => w.tags.leisure === 'park')
    .map((w) => `<path d="${path(points(w), true)}"/>`)
    .join('');
  const streets = ways
    .filter((w) => streetWidth(w.tags))
    .sort((a, b) => streetWidth(a.tags) - streetWidth(b.tags))
    .map(
      (w) =>
        `<path d="${path(points(w))}" stroke="${w.tags.highway.startsWith('primary') || w.tags.highway === 'tertiary' ? COLOR.street : COLOR.lane}" stroke-width="${streetWidth(w.tags)}"/>`,
    )
    .join('');
  const wall = ways
    // 창경궁's own wall, in the west, is tagged the same.
    .filter((w) => w.tags.barrier === 'city_wall' && w.geometry[0].lon > 127.004)
    .map((w) => `<path d="${path(points(w))}"/>`)
    .join('');

  reserve(LEGEND.x - 10, EDGE, W, LEGEND.y + LEGEND.h + 40);

  const landmarks = [
    ['brick', [37.58092, 127.00302], 0.85, '아르코예술극장', [0, 24]],
    ['clock', [37.57835, 126.99905], 1, '대한의원', [0, 26]],
    ['hospital', [37.57985, 126.99868], 1.15, '서울대학교병원', [0, 30]],
    ['church', [37.58545, 127.00275], 1, '혜화동성당', [0, 28]],
    ['hanok', [37.58575, 126.99625], 0.95, '성균관', [0, 28]],
    ['hanok', [37.57905, 127.00545], 0.8, '이화장', [0, 26]],
    ['campus', [37.57845, 127.00325], 1, '한국방송통신대학교', [0, 28]],
  ];
  const art = landmarks.map(([kind, [lat, lon], scale, name, offset]) => {
    const p = at(lat, lon);
    reserve(p[0] - 82 * scale, p[1] - 120 * scale, p[0] + 82 * scale, p[1] + 4);
    const words = offset ? title(name, [p[0] + offset[0], p[1] + offset[1]]) : '';
    return place(ART[kind], p, scale) + words;
  });
  const trees = [
    [TREE, 37.58055, 127.00232, 1],
    [TREE, 37.5803, 127.00272, 0.9],
    [TREE, 37.5801, 127.00242, 0.8],
    [PINE, 37.5812, 127.00695, 1.1],
    [PINE, 37.58075, 127.0066, 1],
    [TREE, 37.58105, 127.0076, 1],
    [PINE, 37.57985, 127.0072, 0.9],
    [PINE, 37.58385, 126.9962, 1.1],
    [TREE, 37.5834, 126.99655, 1],
    [TREE, 37.5806, 126.99615, 1.1],
    [PINE, 37.5801, 126.99635, 1],
    [TREE, 37.5797, 126.9961, 0.9],
  ].map(([kind, lat, lon, s]) => {
    const p = at(lat, lon);
    reserve(p[0] - 26 * s, p[1] - 60 * s, p[0] + 26 * s, p[1]);
    return place(kind, p, s);
  });

  const station = subway(elements);
  const names = [
    title('마로니에공원', at(37.57988, 127.00285)),
    title('낙산공원', at(37.5815, 127.00725), 28),
    title('창경궁', at(37.5812, 126.9963), 28),
    title('혜화동로터리', at(37.58625, 127.00115), 24),
    title('서울대학교/의과대학', at(37.58115, 126.99925), 23),
    title('가톨릭대학교/성신교정', at(37.58555, 127.0046), 23),
    title('동성중 · 고등학교', at(37.58512, 127.0033), 21),
    title('홍익대학교/대학로캠퍼스', at(37.57835, 127.00115), 21),
  ];
  const streetNames = [
    streetName('대학로', [37.5796, 127.00193], 88),
    streetName('창경궁로', [37.5823, 126.99815], -58),
    streetName('혜화로', [37.5865, 127.0004], -60, 19),
  ];
  const stops = elements
    .filter(
      (e) =>
        e.tags?.highway === 'bus_stop' &&
        !/병원현관|지과대학|장례식장|응급실|^창경궁$/.test(e.tags.name),
    )
    .map((e) => at(e.lat, e.lon))
    .filter(([x, y]) => x > EDGE + 15 && y > EDGE + 15 && y < H - EDGE - 15)
    .map((p) => icon('bus', p));
  const restrooms = RESTROOMS.map(([lat, lon]) => icon('wc', at(lat, lon), 0.85));
  const venues = [
    ...parse(ARTS, COLOR.art),
    ...parse(SITES, COLOR.site),
    ...parse(STAGES, COLOR.stage),
  ];
  for (const v of venues) reserve(v.at[0] - 6, v.at[1] - 6, v.at[0] + 6, v.at[1] + 6);
  const labels = venues.map((v) => label(v));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <clipPath id="in"><rect x="${EDGE}" y="${EDGE}" width="${W - 2 * EDGE}" height="${H - 2 * EDGE}"/></clipPath>
    <filter id="wash" x="0" y="0" width="100%" height="100%" filterUnits="userSpaceOnUse">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="4"/>
      <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.5 -0.55"/>
      <feComposite in2="SourceGraphic" operator="in" result="fade"/>
      <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="fade"/></feMerge>
    </filter>
  </defs>
  <rect width="${W}" height="${H}" fill="#fff"/>
  <g clip-path="url(#in)" font-family="Paperlogy">
    <g fill="${COLOR.park}">${parks}</g>
    <g fill="${COLOR.block}">${buildings}</g>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round" filter="url(#wash)">${streets}</g>
    <g fill="none" stroke="#8b8378" stroke-width="13" stroke-dasharray="13 5">${wall}</g>
    ${station}${streetNames.join('')}${trees.join('')}${art.join('')}${stops.join('')}${restrooms.join('')}
    ${labels.join('')}${names.join('')}${legend()}
    ${KIOSK ? place(ICON.kiosk, at(...KIOSK), 1.4) : ''}
  </g>
  <g font-family="Paperlogy">${frame()}</g>
</svg>`;
}

const FACES = [
  ['5Medium', 500],
  ['6SemiBold', 600],
  ['7Bold', 700],
]
  .map(
    ([file, weight]) =>
      `@font-face{font-family:Paperlogy;font-weight:${weight};src:url("${pathToFileURL(join(FONTS, `Paperlogy-${file}.woff2`))}")}`,
  )
  .join('');

/** The drawing as a PNG of W × H, whatever the screen's own scale. */
async function render(svg) {
  const dir = await mkdtemp(join(tmpdir(), 'hyehwa-map-'));
  try {
    const page = join(dir, 'map.html');
    await writeFile(
      page,
      `<meta charset="utf-8"><style>${FACES}body{margin:0}svg{display:block}</style>${svg}`,
    );
    const window = new BrowserWindow({
      show: false,
      width: W,
      height: H,
      webPreferences: { offscreen: true },
    });
    await window.loadFile(page);
    await window.webContents.executeJavaScript(
      'document.fonts.ready.then(() => new Promise((done) => setTimeout(done, 500)))',
    );
    const image = await window.webContents.capturePage({ x: 0, y: 0, width: W, height: H });
    return image.resize({ width: W, height: H, quality: 'best' }).toPNG();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function main() {
  const svg = draw(await loadStreets());
  await app.whenReady();
  const png = await render(svg);
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, png);
  console.log(OUT);
}

main().then(
  () => app.exit(0),
  (error) => {
    console.error(error);
    app.exit(1);
  },
);
