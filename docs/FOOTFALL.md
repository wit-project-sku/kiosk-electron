# 유동인구 — anonymous passer-by counting

The kiosk camera watches the walkway and counts how many people cross an
imaginary line in front of it. Counts are stored locally by the hour and pushed
to the backend once a night at **21:30 local time** (production), or **every hour at :05** on
beta builds so test kiosks report within the hour (`FOOTFALL_UPLOAD_SCHEDULE=hourly|nightly`
overrides either way). Visitors are not told and
do not need to be: nothing about a person is recorded.

---

## What is and is not stored

| | |
|---|---|
| **Stored** | An integer per kiosk per hour: how many crossed, which way, and how long the counter was actually watching. |
| **Not stored** | Frames, stills, video, faces, embeddings, identifiers, anything that could distinguish one person from another. |

A camera frame exists only inside the renderer's counting loop. It is handed to
the detector, reduced to bounding boxes, matched against the previous frame's
boxes, and discarded. The only thing that leaves that loop is `+1`.

Nothing is written to disk, nothing crosses the IPC bridge but integers, and
there is no code path that can turn an hourly total back into a person.

---

## How it works

```
 renderer (touch-screen window)                       main process
┌──────────────────────────────────────┐            ┌────────────────────────┐
│ Elgato, native mode (upright)         │            │ FootfallService        │
│   ↓ MotionGate (64×48 diff)           │  crossings │  hourly buckets        │
│   ↓ EfficientDet-Lite0 ('person')     │ ─────────► │  flush → SQLite / 60s  │
│     full frame + zoom on the line     │            │                        │
│   ↓ ObjectTracker (ByteTrack assoc.)  │            │                        │
│   ↓ LineCrossingCounter               │  ◄──────── │ runtime (active?)      │
└──────────────────────────────────────┘   runtime   └───────────┬────────────┘
                                                                 │ 21:30 daily
                                                     ┌───────────▼────────────┐
                                                     │ FootfallUploader       │
                                                     │  POST FOOTFALL_API_URL │
                                                     └────────────────────────┘
```

**Detection** — MediaPipe `ObjectDetector` with EfficientDet-Lite0, filtered to
the COCO `person` class inside the graph. The model and the WASM runtime are
vendored into the installer (`npm run vendor:mediapipe`) and served over
`appres://`, the same way the 손동작 게이트's hand landmarker is. Nothing is
fetched from a CDN at runtime.

**Far field** — the model resizes its input to 320×320, so a 640×480 frame is
seen at half scale and someone ~10 m away shrinks below what it reliably finds.
Every counted person is on the counting line at the moment they count, so the
detector runs a second time on a square crop around the line (`FOOTFALL_ZOOM`,
half the frame by default), which it sees at twice the scale. The two passes are
merged with NMS; zoom boxes cut by the crop's inner edge are dropped (the full
pass sees those people whole). Small boxes must also be taller than wide, which
removes most of the bags, bins and benches a low size floor would let in. See
`lib/footfall/farField.ts`.

**Tracking** — ByteTrack-style double association ported from the standalone
counting prototype. Strong detections match tracks and can start new ones; weak
detections may only continue an existing track. That asymmetry is what stops a
person who briefly blurs or is occluded from being counted twice under a new id.

One thing the port had to add: association cannot be IoU alone. At 30 fps a
walking person's box always overlaps its own previous position, but at the 6 fps
this runs at the boxes can be disjoint — and two boxes that do not touch have an
IoU of exactly zero, which is indistinguishable from "different person". Every
track was one frame long and nothing was counted at all. `ObjectTracker` now
scores overlap first and falls back to size-relative proximity, which only ever
matters for the first association of a track (after that the velocity prediction
lands on the detection). `npm run footfall:selftest` is the check that caught it
and the check that keeps it fixed.

**Counting** — each track remembers which side of the line it was first
*observed* on, and is counted the first time a real detection (never a coasted
prediction) puts it clearly on the other side — past a band of a tenth of its box
width, so jitter on the line cannot assign a side — and only once it has been
seen at least three times. This replaced "the last step straddled the line",
which missed exactly the weak, distant tracks: one missed detection on the line,
or a third sighting that arrived after the line, and the person was never counted. Each track id can be counted **once**, ever: a person waiting by the line
drifts back and forth across it and must not become a dozen visitors.

---

## Edge cases it handles

| Situation | Behaviour |
|---|---|
| **A visitor is in the photo flow** | Counting stops when the photo workflow leaves `idle` (의상 선택), before the preview opens, and stays off through 촬영, **waiting for the AI result**, and the result screen, until the flow is reset. Chromium gives the second opener of a device whatever format the first negotiated, so counting never shares the camera with a capture. |
| **Any other camera flow** (자동 촬영, the self-test camera check, FillMe, a motion game) | The flow calls `claimCamera()` (`lib/cameraLease.ts`) before it opens a camera. In the touch window the counter stops its stream inside that call, before the flow's `getUserMedia`. Main also records the claim (`camera-claim`) and resumes counting only after the last claim is released plus the cool-down. Claims of a window that reloads or crashes are dropped, and a claim never released expires after 20 minutes with a warning. |
| **Which camera** | The Elgato only (`lib/footfall/camera.ts`). The ZED (height sidecar) and the Arducam (FillMe) are never opened: they are rejected by the opened track's label, or by the stereo frame shape when the label is empty. A venue with no Elgato at all falls back to another webcam. The kiosk log line `Footfall camera opened` names the camera, frame size and rotation. |
| **The 제주 Elgato is rotated 90° left in Windows** | The driver delivers an upright 1080×1920 portrait frame. Counting opens it at its native mode, without the old 640×480 request that made Chromium crop the portrait frame to a strip across its middle, and does not turn it again. If the Windows rotation is lost (driver update, reimage, swapped camera), the frame arrives landscape. At a venue with `cameraDriverRotation` (W008/W009/W011) the counter then applies the same 90°-left turn itself, instead of watching people walk up and down a sideways picture. |
| **Portrait frames are narrow** | A portrait view is 9/16 as wide as a landscape one, so a walker is in view for 9/16 of the time. Someone passing about 1 m from the kiosk got only 3 sightings at 6 fps, exactly the minimum needed to count. Portrait frames run at 16/9 of `FOOTFALL_FPS` (6 → 10.7, capped at 15), and the coast and warm-up windows scale with it, so they keep the same length in seconds. |
| **The customer display opens the camera** | Same release, triggered independently off `DisplayState.mode`. A capture path added later (operator controls, the donation web view) cannot compete for the device without this seeing it. A motion game has its own `motion-game` reason, so the game ending cannot clear the display's. |
| **The photo session just ended** | A 6-second cool-down before counting resumes. The group that was just photographed walks away across the line together; without the pause they would spike the busiest hours. |
| **Tracks across a suspend** | Tracker and counted-id set are cleared on every restart. Ids only mean something within one continuous view; carrying them across a gap would let a track "cross" by teleporting. |
| **Camera unplugged / in use / missing** | Retry with backoff (2s → 60s). Recorded for diagnostics but never used to disable the feature — a blocker there would mean nothing could ever switch it back on. |
| **Model unavailable** | A load failure leaves counting off and the kiosk otherwise untouched. Nothing here is on the path of anything a visitor waits for. The detector runs on the CPU only: with the GPU delegate EfficientDet-Lite0 returns no people at all in Electron's Chromium (measured 2026-12-16), which is why every hour read 0 before beta.222. |
| **Camera warm-up** | The first 8 frames after a (re)start are discarded while auto-exposure settles — the detector hallucinates on that noise. |
| **Nothing is moving** | A 64×48 luma diff gates the detector: it opens on a whole-frame mean change *or* on a few cells changing a lot, so a single distant walker still wakes it. On an empty corridor the loop costs a thumbnail and a subtraction, not a neural network. |
| **Kiosk screen stays smooth** | The motion check and the person detector run in a worker thread (`lib/footfall/detector.worker.ts`) with its own core. The screen's thread only starts an `ImageBitmap` of each frame and hands it over without a pixel copy; it never waits for a detection. If the worker cannot start, detection falls back to the page and the minute line says `detector: 'page'`. |
| **Machine busy** | The rate follows the measured cost of a detecting frame: at most 40% of the renderer's time, never below 3 fps (fewer sightings than a count needs). The zoomed far-field pass runs only while a frame costs under 45 ms; on CPU it is dropped first. While the orientation is being decided, the two turns alternate frames. |
| **Only one window counts** | The counter is mounted in the touch-screen window, which always exists. The customer display opens only when a second monitor is present. |
| **Hour / midnight rollover** | Every crossing is bucketed by its own timestamp, so a batch spanning 14:59:58 → 15:00:01 splits correctly. |
| **Power loss** | Buffered counts flush to SQLite every 60 s and on shutdown; at most one minute is at risk. |
| **Backend down or not built yet** | Rows stay `pending` and accumulate. Two retries inside the nightly window, then tomorrow. A kiosk offline for a week sends the week. |
| **Upload partially succeeded** | Buckets are keyed by `(kioskId, bucketStart)` and re-sent; the server upsert makes a duplicate a no-op. |
| **An uploaded hour gains a visitor** | The row flips back to `pending` and is re-sent with the corrected total. |
| **Disk growth** | 24 rows a day, and synced rows older than 180 days are pruned at each nightly run. |

---

## Data

`footfall_buckets` (migration 007), one row per kiosk per local hour:

| column | meaning |
|---|---|
| `kiosk_id`, `bucket_start` | Identity. `bucket_start` is local ISO-8601 with offset, e.g. `2026-08-24T14:00:00+09:00`. |
| `local_date`, `hour` | Denormalized for day queries. |
| `in_count` / `out_count` | Direction across the line. For a vertical line, `in` = left→right. Which physical direction that is depends on the camera mount, so both are kept. |
| `total_count` | `in + out` — the number this feature exists to produce. |
| `active_seconds` | How long the counter was actually watching that hour. Distinguishes "nobody walked past" from "the camera was busy taking photos". |
| `sync_state`, `synced_at` | Upload state. |

Inspect a live kiosk without stopping it:

```bash
node scripts/db-inspect.mjs footfall_buckets 50
```

---

## Backend contract

`POST {WITTERIA_API_BASE}/api/stats/footfall`, no auth (`FOOTFALL_API_URL`
overrides the URL; `FOOTFALL_API_URL=off` keeps the counts local). `kioskId` /
`kioskNum` are the machine's own identity (W007 on the test rig, even while it
previews another site):

```json
{
  "kioskId": "W008",
  "kioskNum": 6,
  "sentAt": "2026-08-24T21:30:00+09:00",
  "buckets": [
    {
      "bucketStart": "2026-08-24T14:00:00+09:00",
      "localDate": "2026-08-24",
      "hour": 14,
      "in": 37,
      "out": 34,
      "total": 71,
      "activeSeconds": 3480
    }
  ]
}
```

Server behaviour and how the kiosk reacts:

1. **Upsert on `(kioskNum, bucketStart)`**, replacing the stored totals. The
   kiosk re-sends any hour whose total changed, and re-sends everything after a
   timeout it could not confirm. `localDate`/`hour` are recomputed server-side.
2. **2xx** = every bucket handled (`data.saved` / `data.skipped`). The kiosk
   marks the batch synced; skipped buckets (before launch day, or ahead of the
   server clock) would be skipped again, so they are not re-sent.
3. **500 / network error** → retried after 1 and 5 minutes, then next night.
4. **503 `STATS5032`** (before launch day), **404 `STATS4041`** (unknown
   kioskNum), **400** → no retry in this run; rows stay pending for next night.
5. Batches are 1–200 buckets; counts are clamped to 100000 and `activeSeconds`
   to 3600 before sending. A kiosk that was offline sends several batches.

---

## Reading the kiosk log

`%APPDATA%\kiosk-app(-beta)\logs\main.log`, all lines tagged `(footfall)`:

- `Footfall camera opened { label, width, height, rotation }`: the camera in use and
  the upright frame size. Logged again when the orientation probe settles.
- `Footfall minute { … }`: the counter's own account of the last minute. Logged
  every minute with movement or an error, else every 10th minute.

| field | a zero here means |
|---|---|
| `frames` | the loop is not running on a ready frame (camera dark or not playing) |
| `motionFrames` | nothing moved in front of the camera, or the picture is a still image |
| `personFrames` / `bestScore` (per rotation) | the detector found no person: wrong camera, the picture on its side, too dark |
| `confirmed` | people were seen but never long enough (3 sightings) to become a track |
| `crossings` | tracks existed but nobody crossed the line (walking toward the camera, standing still) |
| `detector` | `worker` normally. `page` means the worker could not start (`fallbackReason` says why); counting still works but costs the screen's thread each pass |
| `mainMsMax` | the longest the kiosk screen's thread spent on one counting frame; a few ms with the worker |
| `detectMs` / `zoom` | cost of one detecting frame and whether the far-field pass runs; `fps` follows from `detectMs` |
| `errors` / `lastError` | (non-zero) the detector fails on frames; the message says why |

`rotation: 'deciding'` with `probe: { '270': n, '0': m }` means the frame is landscape where a
rotated camera was expected. Both turns run until one finds people clearly more often
(6 frames at tracking strength, at least twice the other). Crossings are held back
until then and only the winner's are kept.

Virtual cameras (Elgato Camera Hub's "EƖgato Virtual Camera", OBS, …) are never used:
they show a still picture whenever their program is not feeding them.

## Tuning a site

All of it is env, no rebuild — see the 유동인구 block in `.env.example`. The two
that matter most:

- `FOOTFALL_LINE` — `vertical:0.5` counts people walking across the frame (a
  camera facing a corridor). `horizontal:0.5` counts people walking toward the
  kiosk. Move the position if the camera is not centred on the walkway.
- `FOOTFALL_MIN_BOX` — default 0.002 (about someone 10 m out), so people on the
  far side of a wide walkway are counted. Raise it (e.g. back to 0.015) where
  the camera looks far down a concourse whose far end is not traffic past
  *this* kiosk — counting them adds a constant nobody downstream can subtract.
- `FOOTFALL_ZOOM` — width of the far-field zoom pass (default 0.5). Smaller
  zooms harder on a narrower band; `0` turns it off on a machine that cannot
  afford the second pass.

After changing any of them — or anything in `ObjectTracker` /
`LineCrossingCounter` — run the scenario checks:

```bash
npm run footfall:selftest
```

They simulate walks, loiterers, occlusions, and noise against the real tracker
and counter. Several of the tuning numbers only look reasonable until a walk is
simulated with them.

To check what a kiosk is doing right now, `window.api.footfall.getStats()`
returns today's totals per hour, the current runtime (including why counting is
suspended, if it is), and how many buckets are waiting to upload.
