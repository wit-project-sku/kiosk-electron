// Scenario checks for the 유동인구 counting logic.
//
//   npm run footfall:selftest
//
// The tracker and the line counter are pure functions of a sequence of boxes,
// which makes them the one part of this feature that can be verified without a
// camera, a kiosk, or a person willing to walk past one. Run it after touching
// ObjectTracker, LineCrossingCounter, or the tuning defaults — several of those
// numbers only look reasonable until you simulate a walk with them. The
// proximity fallback in ObjectTracker exists BECAUSE of the third case below:
// with plain IoU association at these frame rates it counted nothing at all.
//
// No test framework: this project has none, and one command that prints
// PASS/FAIL lines is worth more here than a dependency.

import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';
import { transform } from 'esbuild';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LIB = join(ROOT, 'src', 'renderer', 'src', 'lib', 'footfall');

/** Load one .ts module. Both files import only TYPES, so stripping is enough. */
async function loadModule(file) {
  const source = await readFile(join(LIB, file), 'utf8');
  const { code } = await transform(source, { loader: 'ts', format: 'esm' });
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

const { ObjectTracker } = await loadModule('ObjectTracker.ts');
const { LineCrossingCounter } = await loadModule('LineCrossingCounter.ts');
const { zoomWindow, mapZoomDetections, mergeDetections, filterPeople } =
  await loadModule('farField.ts');
const { hasMotion } = await loadModule('MotionGate.ts');
const { frameRotation, uprightSize, tuningForFrame } = await loadModule('orientation.ts');

const W = 640;
const H = 480;
const VERTICAL = { orientation: 'vertical', position: 0.5 };
const HORIZONTAL = { orientation: 'horizontal', position: 0.5 };
// Mirrors DEFAULT_FOOTFALL_TUNING — update both together.
const OPTS = { matchThreshold: 0.3, trackScoreThreshold: 0.45, maxAge: 18 };
const MIN_HITS = 3;

let failures = 0;
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${label}` +
      (ok ? '' : ` — got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`),
  );
}

function run(frames, line = VERTICAL) {
  const tracker = new ObjectTracker();
  const counter = new LineCrossingCounter();
  const events = [];
  const ids = new Set();
  for (const detections of frames) {
    const tracks = tracker.update(detections, OPTS);
    tracks.forEach((t) => ids.add(t.id));
    for (const crossing of counter.check(tracks, line, W, H, MIN_HITS)) {
      events.push(crossing.direction);
    }
  }
  return { events, distinctIds: ids.size };
}

/** A person ~2 m away: 110 px wide. At 6 fps a walking step is ~45 px here. */
const near = (x) => ({ bbox: [x, 150, 110, 260], confidence: 0.8 });
/** Smaller and faster: 60 px wide moving 50 px a frame — boxes barely touch. */
const fast = (x) => ({ bbox: [x, 200, 60, 160], confidence: 0.8 });

const walk = [40, 85, 130, 175, 220, 265, 310, 355, 400, 445, 490];

check('walk L→R at walking pace', run(walk.map((x) => [near(x)])).events, ['in']);
check('walk R→L at walking pace', run([...walk].reverse().map((x) => [near(x)])).events, ['out']);
check(
  'walk L→R, small box, big steps',
  run([50, 100, 150, 200, 250, 300, 350, 400, 450].map((x) => [fast(x)])).events,
  ['in'],
);
check('one identity for the whole walk', run(walk.map((x) => [near(x)])).distinctIds, 1);

// Someone waiting by the line, drifting back and forth across it. Only the
// COUNT is asserted: a track that reaches its min-hits bar while already past
// the line records whichever way it next goes, which for a loiterer is
// arbitrary. A walker entering at the frame edge meets the bar long before the
// line, which is why the direction assertions above are safe.
check(
  'loiterer counted once, not once per drift',
  run([250, 270, 300, 275, 250, 285, 310, 280, 255, 295, 320, 270, 245].map((x) => [near(x)]))
    .events.length,
  1,
);

check('single flickering box rejected', run([[near(250)], [], [near(360)], [], [near(250)], []]).events, []);
check(
  'approach and stop is not a crossing',
  run([40, 85, 130, 175, 200, 210, 212, 212, 212].map((x) => [near(x)])).events,
  [],
);
check(
  'two people side by side count twice',
  run(walk.map((x) => [near(x), { bbox: [x + 30, 20, 110, 260], confidence: 0.8 }])).events,
  ['in', 'in'],
);
check(
  'two frames of occlusion keep one count',
  run([
    [near(40)],
    [near(85)],
    [near(130)],
    [near(175)],
    [],
    [],
    [near(310)],
    [near(355)],
    [near(400)],
  ]).events,
  ['in'],
);
check(
  'weak detections alone never start a track',
  run(
    [250, 295, 340, 385].map((x) => [{ bbox: [x, 150, 110, 260], confidence: 0.3 }]),
  ).events,
  [],
);
check(
  'horizontal line counts someone walking toward the kiosk',
  run(
    [20, 70, 120, 170, 220, 270, 320].map((y) => [{ bbox: [260, y, 110, 130], confidence: 0.8 }]),
    HORIZONTAL,
  ).events,
  ['in'],
);

// ── Far-field: distant passers-by ─────────────────────────────────────
// ~10 m out: a 20×50 box, weak scores, moving ~12 px per frame at 6 fps.
const far = (x, confidence = 0.5) => ({ bbox: [x, 210, 20, 50], confidence });
const farWalk = [200, 212, 224, 236, 248, 260, 272, 284, 296, 308, 320, 332, 344, 356, 368, 380];

check('distant walker L→R is counted', run(farWalk.map((x) => [far(x)])).events, ['in']);
check(
  'distant walker missed for two frames ON the line still counted',
  run(farWalk.map((x) => (x >= 296 && x <= 308 ? [] : [far(x)]))).events,
  ['in'],
);
check(
  'distant walker with flickery weak boxes still counted once',
  run(farWalk.map((x, i) => [far(x, i % 3 === 1 ? 0.3 : 0.5)])).events,
  ['in'],
);
check(
  'track confirmed only AFTER the line still counts (late min-hits)',
  // The only step that straddles the line is the 1→2 hit step, while the
  // track is still too young; the old last-segment test never counted it.
  run([[near(220)], [near(280)], [near(330)], [near(380)]]).events,
  ['in'],
);
check(
  'distant person standing on the line is not counted',
  run(Array.from({ length: 20 }, (_, i) => [far(310 + (i % 2 ? 2 : -2))])).events,
  [],
);
check(
  'distant person that turns back before the line is not counted',
  run([200, 215, 230, 245, 260, 275, 260, 245, 230, 215].map((x) => [far(x)])).events,
  [],
);

// ── Zoom window + merging ────────────────────────────────────────────
const zw = zoomWindow(VERTICAL, W, H, 0.5);
check('zoom window centred on a vertical line', zw, { x: 160, y: 80, width: 320, height: 320 });
check('zoom off when fraction is 0', zoomWindow(VERTICAL, W, H, 0), null);
check(
  'zoom window clamped inside the frame for an edge line',
  zoomWindow({ orientation: 'vertical', position: 0.1 }, W, H, 0.5)?.x,
  0,
);
check(
  'zoom boxes map back to frame pixels',
  mapZoomDetections([{ bbox: [100, 100, 20, 50], confidence: 0.6 }], zw, 1, W, H).map((d) => d.bbox),
  [[260, 180, 20, 50]],
);
check(
  'zoom box cut by the crop edge is dropped',
  mapZoomDetections([{ bbox: [0, 100, 40, 100], confidence: 0.6 }], zw, 1, W, H).length,
  0,
);
check(
  'same person in both passes merges to one box',
  mergeDetections(
    [{ bbox: [300, 200, 22, 52], confidence: 0.4 }],
    [{ bbox: [301, 201, 20, 50], confidence: 0.7 }],
  ).map((d) => d.confidence),
  [0.7],
);
check(
  'two separate people in different passes both kept',
  mergeDetections([near(40)], [far(300)]).length,
  2,
);
check(
  'small wide box (bag, bench) filtered, small tall box kept',
  filterPeople(
    [
      { bbox: [0, 0, 40, 20], confidence: 0.6 },
      { bbox: [100, 0, 20, 50], confidence: 0.6 },
    ],
    W * H,
    0.002,
  ).length,
  1,
);

// ── Motion gate ──────────────────────────────────────────────────────
const grid = (n = 64 * 48) => new Float32Array(n).fill(100);
const moved = grid();
for (const i of [500, 564, 628, 692]) moved[i] = 140; // a small figure, 4 cells
check('motion gate wakes for one small distant figure', hasMotion(grid(), moved), true);
const noisy = grid().map((v, i) => v + ((i * 7) % 5) - 2); // ±2 sensor noise
check('motion gate stays shut on sensor noise', hasMotion(grid(), noisy), false);

// ── 제주 Elgato: portrait frame, Windows rotation, and the rate it needs ─
// The Elgato is turned 90° left in Windows → upright 1080×1920.
const JEJU = { app: 0, driver: 270 };
check('Windows rotation in place: portrait frame is left alone', frameRotation(1080, 1920, JEJU), 0);
check('Windows rotation lost: landscape frame is turned left 90°', frameRotation(1920, 1080, JEJU), 270);
check('upright size after that turn is portrait', uprightSize(1920, 1080, 270), { width: 1080, height: 1920 });
check('venue without a driver turn uses the app rotation', frameRotation(1920, 1080, { app: 90, driver: null }), 90);
check('upright landscape venue untouched', frameRotation(1280, 720, { app: 0, driver: null }), 0);

const BASE = { targetFps: 6, maxTrackAge: 18, warmupFrames: 8 };
const portraitTuning = tuningForFrame(BASE, 1080, 1920);
check(
  'portrait frame samples 16/9 faster, same seconds of coast and warm-up',
  [Math.round(portraitTuning.targetFps * 10) / 10, portraitTuning.maxTrackAge, portraitTuning.warmupFrames],
  [10.7, 32, 14],
);
check('landscape tuning unchanged', tuningForFrame(BASE, 640, 480), BASE);

check(
  'portrait zoom window: square, on the line, around the horizon',
  zoomWindow(VERTICAL, 1080, 1920, 0.5),
  { x: 270, y: 690, width: 540, height: 540 },
);

/**
 * Someone walking across the portrait frame at `distance` metres, simulated at
 * `fps`. The 제주 Elgato's portrait view is ~43° wide (the landscape vertical
 * FOV); a person is ~0.5 m wide and ~1.7 m tall.
 */
function portraitWalk({ distance, speed, fps }) {
  const PW = 1080;
  const PH = 1920;
  const viewWidthM = 2 * distance * Math.tan((43 / 2) * (Math.PI / 180));
  const pxPerM = PW / viewWidthM;
  const boxW = 0.5 * pxPerM;
  const boxH = Math.min(PH, 1.7 * pxPerM);
  const step = (speed / fps) * pxPerM;
  const frames = [];
  for (let x = -boxW * 0.6; x < PW - boxW * 0.4; x += step) {
    // Detector boxes are clipped to the frame, as MediaPipe returns them.
    const left = Math.max(0, x);
    const right = Math.min(PW, x + boxW);
    frames.push([{ bbox: [left, (PH - boxH) / 2, right - left, boxH], confidence: 0.8 }]);
  }
  const tracker = new ObjectTracker();
  const counter = new LineCrossingCounter();
  const events = [];
  for (const detections of frames) {
    const tracks = tracker.update(detections, OPTS);
    for (const c of counter.check(tracks, VERTICAL, PW, PH, MIN_HITS)) events.push(c.direction);
  }
  return { events, frames: frames.length };
}

for (const [label, distance, speed] of [
  ['walker 3 m out', 3, 1.4],
  ['walker 1.5 m out', 1.5, 1.4],
  ['brisk walker 1 m out', 1, 1.8],
]) {
  const slow = portraitWalk({ distance, speed, fps: 6 });
  const tuned = portraitWalk({ distance, speed, fps: portraitTuning.targetFps });
  console.log(
    `      ${label}: ${slow.frames} sightings at 6 fps → ${JSON.stringify(slow.events)}, ` +
      `${tuned.frames} at ${portraitTuning.targetFps.toFixed(1)} fps → ${JSON.stringify(tuned.events)}`,
  );
  check(`portrait: ${label} counted once at the portrait rate`, tuned.events, ['in']);
}

console.log(failures === 0 ? '\nAll footfall scenarios passed.' : `\n${failures} scenario(s) FAILED.`);
process.exit(failures === 0 ? 0 : 1);
