# ZED 2i height and body measurement — technical audit

Audit date 2026-12-14 · `kiosk-app` HEAD `81f3ded` (`sub-dev`) · scope `zed-height/` and its Electron integration.
Investigation only: no production code, settings or algorithm were changed. Section numbers (01–09) are used for cross-references.

## Contents

- [09 — Executive summary](#09--executive-summary)
- [01 — Architecture and execution flow](#01--architecture-and-execution-flow)
- [02 — Height algorithm (pose path)](#02--height-algorithm-pose-path)
- [03 — Floor-plane calibration and coordinate frames](#03--floor-plane-calibration-and-coordinate-frames)
- [04 — ZED depth processing](#04--zed-depth-processing)
- [05 — Body widths and circumferences](#05--body-widths-and-circumferences)
- [06 — Logging and diagnostics](#06--logging-and-diagnostics)
- [07 — Root-cause analysis of the 2–3 cm height error](#07--root-cause-analysis-of-the-23-cm-height-error)
- [08 — Controlled physical validation plan](#08--controlled-physical-validation-plan)
- [10 — Follow-up (2026-12-14): origin of the 6 cm offset, and a real-frame check](#10--follow-up-2026-12-14-origin-of-the-6-cm-offset-and-a-real-frame-check)


---

## 09 — Executive summary

Audit of the ZED 2i height and body-measurement sidecar (`zed-height/`) and its Electron
integration, 2026-12-14, HEAD `81f3ded`. Investigation only: no production code,
settings or algorithm was changed. (Uncommitted diagnostic tooling added earlier the same
day is listed in 01 and kept separate.)

### What the system is

A Python process the kiosk spawns over an NDJSON pipe. While the photo flow's camera is
live (`preview` + `countdown`, about 15–30 s), it samples the ZED at 4 frames/s:
- **Pose path, in service:** MediaPipe Pose Heavy on the left image finds people and
  their outlines.
- **Height:** the head outline's top pixel is cast as a ray to an estimated head depth,
  then measured above a floor plane that is fitted once and corrected per frame by the
  floor beside the shoes.
- **Widths:** taken from the segmentation outline at landmark-defined body levels.
- **Girths:** an ellipse fitted to the torso's front depth, with its depth clamped to
  0.5–0.75 of the half-width.
- **Summary:** per-frame heights are reduced to the densest 4 cm band.
- A point-cloud fallback runs if MediaPipe is missing.

### Main findings

**Confirmed (code or runtime):**

1. **"Face depth" is not the face.** It is the median depth of everything from the crown
   row to the shoulder line (hair, face, neck, trapezius), plus a fixed, unsourced 6 cm
   (body.py:468–472).
2. **The exact error law of the height computation is Δh = Δz_head·(H_crown − H_camera)/z_head.**
   Any head-depth error is amplified by the camera's elevation angle, and its sign flips
   between a camera below and above the crown. That is the only code-level mechanism found
   that matches the field report ("high camera reads short, low reads tall") when the feet
   are visible.
3. **The summary is not a median.** It is the densest 4 cm band with an **upward** tie-break
   (estimator.py:547–578). Confidence = share of frames in that band, which measures
   consistency, not accuracy. A stable but biased measurement scores 1.0.
4. **The documented test tools measure a different algorithm.** `height:measure` and
   `height:diagnose` run the fallback, not the pose path.
5. **Key evidence is discarded.** `method`, girths, `floorAtFeetCm`, `armsTouching` and
   `waistDraped` are emitted but dropped by the app. Packaged kiosks log nothing per frame.
   No depth mode, SDK version or camera serial is recorded. **Circumferences are computed
   and never stored.**
6. **Depth runs on SDK defaults beyond the mode.** `ULTRA` (the SDK's own default would be
   `NEURAL`), depth stabilization 30, confidence threshold 95, texture threshold 100, fill
   off, all unset in code.
7. **Calibration hygiene on the dev PC.** The repository `calibration.json` is from the
   opposite orientation. The app's calibration (2026-10-08) predates the camera unit now
   attached. The tape reference point for the camera height is not defined in code, and a
   ≤ 10 cm misread passes the guard.
8. **Doc drift.** Gravity's role is misdescribed in two docstrings. The README says 제주
   only, but the code also enables 롯데.

**Hypotheses (not yet verified; full ranking in 07):**

H1 head-depth bias × elevation · H2 stale or misreferenced floor in frames without feet ·
H3 global depth scale (stature-proportional, independent of camera height) · H4 hair and
footwear (always +) · H5 the summary's upward tie-break · H6 a raised hand above the head
(제주 requires an open-palm gesture in the same window) · H7–H10 smaller effects.

### Recommended investigation priorities

| # | Action | Why first | Cost |
|---|---|---|---|
| 1 | Run Block A of 08 at ≥ 3 camera heights incl. ≈ crown height, with stadiometer references; regress error on k | Proves or kills H1 directly; nothing else explains O2 when feet are visible | one session day |
| 2 | Record barefoot **and** shod stature; hair pressed vs light | H4 can account for 2–3 cm on its own and needs no code | minutes per person |
| 3 | Re-tape the left-lens height, recalibrate, then compare with-feet vs without-feet frames | Removes H2 and the C7 hygiene problems before judging anything else | 30 min |
| 4 | Add the numeric diagnostics of 06 §4 (no images) | Makes 1–3 measurable on real kiosks, not just in a lab | small code change (out of scope here) |
| 5 | Replay recorded captures through ULTRA / NEURAL / NEURAL_PLUS (Block C) | Shows whether a depth model reduces bias, not just noise, on identical frames | after 1 |
| 6 | Re-run the summary offline on the same frames: plateau vs median vs trimmed mean | Quantifies H5 at zero hardware cost | after 4 |
| 7 | Persist `method`, `floorAtFeetCm`, and the device/config fingerprint | Without them historical rows cannot be corrected or filtered | small (out of scope here) |

### What this audit could not establish

UNKNOWN — requires runtime verification:
- the actual size and sign of Δz_head on real people;
- the kiosk machines' SDK, GPU and frame timing;
- which lens is "left" on the 제주 mount;
- the frame in which the IMU acceleration is reported;
- whether neural depth modes reduce bias;
- how often the girth clamp or the guessed arm cuts are active.

### Document map

01 architecture · 02 height algorithm and equations · 03 floor calibration · 04 depth
configuration · 05 widths and girths · 06 logging and missing diagnostics · 07 ranked root
causes · 08 validation protocol.

---

## 01 — Architecture and execution flow

Audit date: 2026-12-14. Source: working tree of `kiosk-app` at HEAD `81f3ded`
(`sub-dev`). Line numbers refer to that working tree.

> **Uncommitted session additions (NOT part of the production algorithm).**
> On 2026-12-14, before this audit, diagnostics were added that are not committed:
> `main.py --measure/--svo/--record/--depth-mode` (`run_measure`, main.py:799–886),
> `ZedCamera(svo_path=…)`, `RecordingEnded`, `start_recording` (zed.py:56, 69, 177),
> and `crownSlope` / `headZ` in the per-frame `drawing` dict (body.py:308, 380–381,
> 476–480). They change no measured value: `_crown` still computes `height` exactly
> as before; the added lines only compute and return two extra numbers. Everything
> below describes the production path and marks these where they appear.

### 1. Files involved

| File | Role | Needs hardware |
|---|---|---|
| `zed-height/main.py` | Entry point, NDJSON protocol, calibration, sampling loop, `Session` aggregation, CLI modes | yes (via `zed.py`) |
| `zed-height/zed.py` | Only module that imports `pyzed`; opens the camera, grabs XYZ + left image + IMU | yes |
| `zed-height/body.py` | **Primary path** (`method: "pose"`): MediaPipe pose + mask, height, widths, girths, floor at feet | no |
| `zed-height/estimator.py` | **Fallback path** (`method: "cloud"`): cluster-based subject finding and crown search; also `summarise` (used by BOTH paths) | no |
| `zed-height/widths.py` | Fallback widths; `SHOULDER_PER_HEIGHT` constant also used by `body.py` | no |
| `zed-height/geometry.py` | `FloorFrame`, floor fitting (`fit_floor`, `fit_plane_ransac`), wall stripping, gravity checks | no |
| `zed-height/scene.py` | Learned static objects (fallback only) and the head-in-view filter | no |
| `zed-height/overlay.py` | Floor basis, `display_rotation` (which way is up in the image), fallback head-in-view projection | no |
| `zed-height/models/pose_landmarker_heavy.task` | MediaPipe model (dev path; packaged kiosks use userData — see §5) | — |
| `src/main/core/ZedSidecarManager.ts` | Spawns/supervises the Python process | — |
| `src/main/core/ndjson.ts` | Line framing of stdout | — |
| `src/main/services/height/HeightService.ts` | Sends `start`/`stop`, stores results, hands them to the shot upload | — |
| `src/main/services/height/captureWindow.ts` | Which photo phases count as "camera live"; parses `result` | — |
| `src/main/database/repositories/HeightRepository.ts`, migrations `008`–`010` | SQLite table `height_measurements` | — |
| `src/main/services/StatsService.ts` | Uploads sizes with the shot to `/api/stats/shots/v2` | — |
| `scripts/height-run.mjs`, `scripts/provision-zed.ps1` | `npm run height:*` wrappers; per-kiosk provisioning | — |

### 2. Entry point and modes

`main.py:main()` (main.py:931). Argument parsing selects one mode; the camera is opened
first (`ZedCamera().open()`), then:

| Flag | Function | Measurement path used |
|---|---|---|
| *(none)* | `run_service` (main.py:671) | **pose** if MediaPipe + model load, else cloud |
| `--calibrate [--camera-height M]` | `calibrate` (169) → `pin_camera_height` (227) → `save_calibration` (248) → `learn_background` (657) | — |
| `--selftest` | `run_selftest` (764) | **cloud only** (`measure()` → `find_subjects`) |
| `--diagnose` | `run_diagnose` (888) | **cloud only**, and without `forward`/`corridor` |
| `--measure` *(session addition)* | `run_measure` (799) | pose |

**Confirmed discrepancy:** the two hand-run test tools the repository documents
(`npm run height:measure` = `--selftest`, `npm run height:diagnose` = `--diagnose`;
package.json:54–55) exercise the **fallback** estimator, not the pose path that runs
in service. A tester validating accuracy with them is validating a different algorithm.

### 3. Electron ↔ Python communication

- **Spawn:** `ZedSidecarManager.start()` runs `<python> -u main.py` with `cwd = zed-height`
  (ZedSidecarManager.ts:126). Python is chosen from `HEIGHT_PYTHON`, then
  `zed-height/.venv`, then `python` on PATH (lines 100–110).
- **Environment set by the app** (lines 128–145): `HEIGHT_CALIBRATION =
  %APPDATA%/kiosk-app/zed-height/calibration.json`; `HEIGHT_POSE_MODEL` (packaged only)
  `= userData/zed-height/models/pose_landmarker_heavy.task`; `PYTHONIOENCODING=utf-8`;
  `HEIGHT_VERBOSE=1` in development only. No depth-mode, FPS, zone or corridor variable
  is set, so the Python defaults apply on kiosks.
- **Protocol:** newline-delimited JSON. stdin commands `start`, `stop`, `calibrate`,
  `ping` (main.py:9–14, handled at 704–739). stdout events `ready`, `result`,
  `calibrated`, `pong`, `error`. stderr is logged by the app as `[zed] …`
  (ZedSidecarManager.ts:157).
- **Supervision:** restart backoff 3 s doubling to 60 s (lines 36–37); gives up after 5
  consecutive failed starts until the next app launch (line 48).
- **When sampling happens:** `HeightService.onPhotoWorkflowChanged` sends `start` when the
  photo phase becomes `preview` or `countdown` and `stop` when it leaves them
  (HeightService.ts:109–119; `isCameraLive`, captureWindow.ts). Edge-triggered.
- **Calibrate command:** the app never sends `{"cmd":"calibrate"}` (no occurrence in
  `src/`). Calibration is manual: `npm run height:calibrate`, which sets
  `HEIGHT_CALIBRATION` to the same userData path (scripts/height-run.mjs:41–66).
- **Result handling:** `toMeasurement` (captureWindow.ts) keeps `heightCm`, the four
  `*WidthCm`, `confidence`, `samples`, `subjects`, `reason`, `version`. **It drops**
  `chestGirthCm`, `waistGirthCm`, `hipGirthCm`, `armsTouching`, `waistDraped`, `method`
  and `floorAtFeetCm`. These are computed by Python but never stored or uploaded
  (`HeightMeasurement` type, src/shared/types/height.ts; migrations 008–010 have no such
  columns).
- **Storage:** every result, including null-height ones, is inserted into SQLite
  `height_measurements` (HeightService.ts:227) and pruned after 180 days (line 26).
- **Upload:** the result is attached to the shot and sent to `/api/stats/shots/v2`; a
  null size is sent as `0` (StatsService.ts:90–122).
- **Where it is enabled:** `usesHeightMeasurement(layout)` = 제주 layouts **or `LOTTE`**
  (kioskLocations.ts:393–395), unless `HEIGHT_ENABLED=false`. The README says "제주 only";
  the code also enables 롯데.

### 4. Camera initialisation (zed.py)

`ZedCamera.open()` (zed.py:81): `RESOLUTION.HD720`, `depth_mode = _depth_mode(sl)`,
`UNIT.METER`, `COORDINATE_SYSTEM.IMAGE`, `depth_maximum_distance = 5.0`,
`sdk_verbose = 0`. Runtime parameters are a default `sl.RuntimeParameters()` (zed.py:117)
with nothing changed. Full detail in 04.

### 5. MediaPipe initialisation (body.py)

`Measurer._run` (main.py:617) constructs `PoseMeasurer()` **on the worker thread**.
`PoseMeasurer.__init__` (body.py:168) requires the model file to exist and `mediapipe` to
import; otherwise `PoseUnavailable` → fallback. Options: `num_poses = 3`,
`output_segmentation_masks = True`. No `running_mode` is given, so MediaPipe's default
(IMAGE mode) applies: **each frame is detected independently, with no cross-frame
tracking or landmark smoothing**. No delegate is given (MediaPipe default). Detection
confidences are MediaPipe defaults (not set in code).

Runtime facts (dev PC, 2026-12-14, mediapipe as installed in `.venv`): the segmentation
mask is returned at the full input resolution (1280×720 upright), so the resampling branch
at body.py:194–197 does not run; one heavy-model pass took a median of **92 ms**.
Kiosk timing: UNKNOWN — requires runtime verification.

### 6. Per-frame execution (service, pose path)

```mermaid
flowchart TD
  A[Electron HeightService<br/>phase → preview/countdown] -- "{cmd:start}" --> B[run_service loop<br/>main.py:671]
  B -->|every 1/FPS s, FPS=4| C[ZedCamera.grab<br/>XYZ 1280×720 + IMU]
  C --> D{Measurer busy?}
  D -- no --> E[ZedCamera.preview<br/>LEFT RGB, same grab]
  E --> F[Measurer.submit<br/>copy of points]
  F --> G[worker thread Measurer._run<br/>main.py:617]
  G --> H[_learned_floor<br/>calibration offset − median feet bias]
  H --> I[PoseMeasurer.measure<br/>body.py:202]
  I --> J[UprightFrame<br/>rot90 by display_rotation]
  J --> K[MediaPipe detect<br/>≤3 poses, landmarks + mask]
  K --> L[measure_person ×N<br/>body.py:267]
  L --> M[_crown → head height]
  L --> N[_local_floor → floor at feet]
  L --> O[_band ×4 → widths, girths]
  L --> P[Subject or Why]
  P --> Q[heads_in_view<br/>scene.py:84]
  Q --> R[Session.add<br/>in_front, 1 subject only]
  A -- "{cmd:stop}" --> S[Session.result<br/>main.py:324]
  S --> T[summarise plateau → heightCm, confidence<br/>estimator.py:547]
  S --> U[_widths_at → widths/girths<br/>main.py:372]
  T --> V[stdout result → HeightService.record<br/>SQLite + shot upload]
  U --> V
```

Fallback branch (no pose): at step I the worker calls
`without_objects(measure(points, floor), background)` (main.py:643) instead — cluster
detection in `estimator.find_subjects`, crown from slab histograms, widths from
`widths.body_widths`.

### 7. Function index

| Concern | Function (file:line) |
|---|---|
| Camera open / grab / image / intrinsics / IMU | `ZedCamera.open` zed.py:81, `grab` 122, `preview` 137, `intrinsics` 149, `_gravity` 158 |
| Depth mode choice | `_depth_mode` zed.py:195 |
| Calibration | `calibrate` main.py:169, `fit_floor` geometry.py:395, `fit_plane_ransac` 96, `orient_up` 311, `plane_is_plausible_floor` 354, `camera_is_above` 345, `pin_camera_height` main.py:227 |
| Mount check | `calibration_matches_mount` main.py:497 |
| Person detection (pose) | `PoseMeasurer.detect` body.py:187 |
| Person detection (fallback) | `find_subjects` estimator.py:253, `strip_vertical_planes` geometry.py:195, `_cluster_centres` estimator.py:468, `_split_wide` 437, `_has_head` 411 |
| Tracking across frames | **none** — no identity is carried between frames; `in_front` (main.py:274) and the plateau do the selection |
| Height (pose) | `measure_person` body.py:267, `_crown` 434, `_local_floor` 483, `UprightFrame.ray` 261 |
| Height (fallback) | `body_top` estimator.py:154, `estimate_crown` 196 |
| Learned floor at feet | `Measurer._learned_floor` main.py:550, `_learn_feet_floor` 570 |
| Widths/girths (pose) | `_band` body.py:622, `torso_run` 561, `depth_arm_edges` 577, `fit_semi_depth` 610, `_ellipse_perimeter` 696 |
| Widths (fallback) | `body_widths` widths.py:173 |
| Aggregation / confidence | `Session.add` main.py:308, `Session.result` 324, `summarise` estimator.py:547, `summarise_widths` widths.py:223, `summarise_girths` body.py:706 |
| Head-in-view filter | `heads_in_view` scene.py:84, `head_in_view` overlay.py:36 |

### 8. Dependency graph (Python imports)

```mermaid
flowchart LR
  main --> estimator
  main --> widths
  main --> geometry
  main --> zed
  main --> overlay
  main --> scene
  main --> body
  body --> estimator
  body --> geometry
  body --> overlay
  body --> widths
  estimator --> widths
  estimator --> geometry
  scene --> estimator
  scene --> geometry
  scene --> overlay
  overlay --> estimator
  overlay --> geometry
  widths --> geometry
  zed -. lazy import .-> pyzed
  body -. lazy import .-> mediapipe
```

---

## 02 — Height algorithm (pose path)

Production path in service when MediaPipe and the model are available
(`"method": "pose"`). The fallback is covered in 05 §5 and 07 §H8. Line numbers: working
tree, 2026-12-14.

### 0. Documentation vs implementation

| Documentation says | Code does | Status |
|---|---|---|
| "Read the face depth" | Median depth of **all** masked, depth-valid pixels from the crown row down to the shoulder-joint row, across the ear span ±25 % of the shoulder span (body.py:468–472). Hair, forehead, face, chin, neck and trapezius are all included. | **Mismatch** |
| "Add ~6 cm to estimate the centre of the skull" | `HEAD_CENTRE_BEHIND_FACE_M = 0.06` added to that median (body.py:71, 472). Constant, not configurable, no source given for the value. | Confirmed (but the base is not "face") |
| "Find the highest point of the head outline" | First row (top-down) where ≥ 3 mask pixels fall inside a head column, restricted to rows above the shoulder line (body.py:459–464). | Confirmed, with the column restriction undocumented |
| "Collect measurements, report the median" | Densest 4 cm band of per-frame heights, ties broken toward the **taller** band, median inside it (estimator.py:547–578). | **Mismatch** — see 07 §H5 |

### 1. Inputs per frame

- `xyz` — ZED `MEASURE.XYZ` at 1280×720 in `COORDINATE_SYSTEM.IMAGE` (x right, y down,
  z forward), metres, left-camera frame (zed.py:91–101, 134). Invalid pixels are
  non-finite (NaN/±inf).
- `rgb` — ZED `VIEW.LEFT` from the **same grab**, retrieved at the same 1280×720
  (main.py:759, zed.py:137–147). Same resolution, so pixel (r, c) of the image and of
  `xyz` refer to the same ray. The 2D–3D registration depends on this, plus the SDK's
  guarantee that measures are expressed for the left image (SDK documentation).
- `floor` — the calibrated `FloorFrame` (unit normal **n**, offset **d**), after the
  learned feet-floor correction (03 §5).
- `intrinsics` — `(fx, fy, cx, cy, W, H)` of the **rectified** left camera at the point
  cloud resolution (zed.py:149–156). Live unit 35357311: fx = fy = 520.60,
  cx = 655.23, cy = 357.60, distortion all 0 (rectified), observed 2026-12-14.

### 2. Making the image upright

The 제주 ZED is mounted on its side; MediaPipe expects upright people.

1. `display_rotation(floor)` (overlay.py:51): take the image-plane part of the floor
   normal, **u₀ = (n_x, n_y)**. Repeatedly apply R(x, y) = (−y, x) and choose
   k ∈ {0,1,2,3} maximising −(Rᵏu₀)_y. Return 90·k (clockwise degrees).
2. `UprightFrame.__init__` (body.py:236): `rgb_u = rot90(rgb, −k)`,
   `xyz_u = rot90(xyz[..., :3], −k)`. The **xyz values are not changed**; only their
   pixel layout is rotated. Upright size is h × w (1280 × 720 on the side mount).
3. `to_raw(col,row)` (body.py:250) maps an upright pixel back to normalised raw
   coordinates (u, v) ∈ [0,1]²:
   - k=0: (col/w, row/h)
   - k=1: (row/h, 1 − col/w)
   - k=2: (1 − col/w, 1 − row/h)
   - k=3: (1 − row/h, col/w)
4. `ray(col,row)` (body.py:261):
   **r = ((u·W − cx)/fx, (v·H − cy)/fy, 1)**, a camera-frame direction with r_z = 1.

**Consequence:** the rotation is derived from the stored calibration, not from the live
IMU. A calibration taken with the camera the other way up yields k off by 180°, and the
person appears upside down. Observed on 2026-12-14: with the repository's
`zed-height/calibration.json`, every frame was rejected as "torso too small or not
upright". The service guards against this once, at start-up (`calibration_matches_mount`,
main.py:497, called at 673). A remount while the service runs is not re-checked.

### 3. Person detection

`PoseMeasurer.detect` (body.py:187): MediaPipe Pose Landmarker (heavy), IMAGE mode, up to
3 poses. Per pose:
- `lm` — 33 × (x_px, y_px, visibility) in upright pixels (`visibility` defaults to 1.0
  when MediaPipe returns None);
- `mask` — segmentation confidence > `MASK_THRESHOLD = 0.5` (body.py:61, 199).

**Both landmarks and segmentation are used**: landmarks choose the columns and rows, and
the mask supplies the outline.

### 4. Per-person gates before the crown (measure_person, body.py:267–303)

1. visibility(L/R shoulder, L/R hip) ≥ 0.5, else `turned`.
2. Z = {z at mask ∧ finite pixels}; |Z| ≥ 3000, else `far`.
3. `body = mask ∧ finite ∧ |z − median(Z)| < 0.40 m` (`DEPTH_BAND_M`, body.py:66, 278).
   This discards mask pixels whose depth belongs to the background.
4. torso_len = hip_row − shoulder_row ≥ 20 px, else `far`. Rows are the means of the
   L/R landmark y-values.
5. Torso pixels = body rows in [shoulder_row, hip_row); count ≥ 750, else `hidden`.
6. Standing position: **c** = median over torso pixels of `floor_xy(p)` (2-D floor-plane
   coordinates); distance = ‖**c**‖ (the camera's floor projection is the origin).
   0.8 ≤ distance ≤ 3.5 m, else `zone`.
7. Lateral offset from the optical axis projected on the floor: |lateral| ≤ 0.5 m, else
   `side`.

### 5. Crown (top of head) — `_crown`, body.py:434–480

**5.1 Head column.**
E = {x of L_EAR(7), R_EAR(8), NOSE(0) with visibility ≥ 0.3} (0.6 × `MIN_VISIBILITY`).
span = |x_LS − x_RS|.

- If E ≠ ∅: c₀ = min E − 0.25·span, c₁ = max E + 0.25·span.
- Else: m = (x_LS + x_RS)/2, c₀ = m − 0.3·span, c₁ = m + 0.3·span.

Then c₀ = max(0, ⌊c₀⌋), c₁ = min(w, ⌈c₁⌉); require c₁ − c₀ ≥ 3.

**5.2 Top row.**
top = min{ r : Σ_{c₀≤c<c₁} mask[r, c] ≥ 3, r < shoulder_row } (body.py:459–464).
top_col = c₀ + mean{c − c₀ : mask[top, c]} + 0.5 (body.py:465–466).

This uses the **mask**, which is not depth-filtered, so hair counts. Anything else the
mask contains inside the column above the head also counts, for example a hand held over
the head.

**5.3 Head depth.** (body.py:468–472)

F = { (r, c) : top ≤ r < ⌊shoulder_row⌋, c₀ ≤ c < c₁, body[r, c] }, |F| ≥ 30

**z_head = median_{(r,c)∈F} z[r, c] + 0.06**

- A **neighbourhood**, not a single pixel. The region spans from the crown to the
  shoulder joints, so with a typical head-and-neck layout it contains hair, forehead,
  eyes, cheeks, nose, mouth, chin, neck, and the upper trapezius near the shoulder row.
- `z` is the **z coordinate** (optical-axis depth), not Euclidean range.
- `HEAD_CENTRE_BEHIND_FACE_M = 0.06` is a module constant (body.py:71). There is no
  environment variable or argument for it. Its comment says the outline top is "about the
  middle of the head, behind the face". No measurement or reference for 0.06 is given in
  the repository. UNKNOWN whether it was tuned on data.

**5.4 Crown point.** **P = r(top_col, top) · z_head** (body.py:473), so P_z = z_head:
the point on the outline-top ray at the head-centre depth.

**5.5 Height above the plane.** **h_crown = n·P + d** (body.py:474,
`FloorFrame.heights`, geometry.py:59–61).

**5.6 Head in view.** in_view = (top > 3 px) ∧ (visibility(nose) ≥ 0.5) (body.py:475).
Frames with in_view false are dropped later by `heads_in_view` (scene.py:84).

### 6. Floor at the feet and final height — body.py:309–313

g = `_local_floor(...)` (03 §4): the floor's height beside the shoes **relative to the
(learned) plane**, or None if the feet or the floor are not seen.

**h = h_crown − g** if g is not None, else **h = h_crown**.
Accepted if 1.0 ≤ h ≤ 2.3 m (`MIN_HEIGHT_M`, `MAX_HEIGHT_M`, body.py:72), else
`height`.

### 7. Exact error sensitivity (derived from the code's own equations)

From 5.4–5.5, h_crown = z_head·(n·r) + d. Since n·P = h_crown − d:

**∂h/∂z_head = n·r = (h_crown − d) / z_head**

d is the camera's height above the plane: the camera is the origin, so its height is d
(geometry.py:345–351). Therefore:

**Δh = Δz_head · (H_crown − H_camera) / z_head**

This is exact and linear for this implementation. Any error in z_head (wrong anatomical
offset, wrong pixels in F, stereo bias at the head) becomes a height error whose **sign
depends on whether the camera is below (+) or above (−) the crown**:
- camera below the crown + z_head too far → reads **taller**;
- camera above the crown + z_head too far → reads **shorter**.

That matches the field report (high camera reads short, low camera reads tall), but this
relation alone does not show that Δz_head is the actual cause. See 07.

Illustrative arithmetic only, not a measurement: with H_camera = 1.19 m, H_crown =
1.75 m and z_head = 2.5 m, the factor is 0.224, so Δz_head = 0.10 m gives Δh = 2.2 cm.

**Pixel sensitivity of the top row:** for a level camera, one pixel of row error at the
crown is Δh ≈ z_head / f. At 2.7 m with f = 520.6 that is about 0.52 cm per pixel.

The session diagnostic `crownSlope` (body.py:476–479) is (h_crown − d) / ‖floor_xy(P)‖.
It uses horizontal run rather than z_head; the two coincide for a level camera.

### 8. Coordinate transformations — correctness review

| Step | Assessment | Evidence |
|---|---|---|
| Image ↔ point-cloud registration | Correct by construction: same grab, same resolution, left view | main.py:759, zed.py:134–147 |
| Upright rotation of `xyz` layout | Correct: values untouched, only indexing | body.py:240; tests `test_sideways_camera_measures_the_same`, `test_kiosk_mount_on_its_side` (tests/test_body.py:146, 160) |
| Upright pixel → raw ray | Correct for k = 0..3 | body.py:250–264; same tests |
| Pixel-centre convention | Column uses +0.5 (pixel centre), row uses the integer `top` (pixel's upper edge if centres are at +0.5). Half-pixel row offset upward, about 0.26 cm at 2.7 m. The ZED's cx/cy convention is UNKNOWN — requires runtime verification. | body.py:464–466 |
| Camera pitch/roll | Handled: heights are perpendicular distances to the fitted plane, with no level-camera assumption | geometry.py:59–61 |
| Floor normal vs IMU | The normal comes from an SVD of floor points (camera frame). Gravity only selects the layer and checks plausibility (±20°). The live unit's IMU→left-camera rotation is about (0.005°, −1.06°, −0.57°), translation (23, −0.2, −2) mm, read 2026-12-14. Whether `get_linear_acceleration()` is reported in the IMU or the camera frame is UNKNOWN — requires runtime verification. It matters only for the 20° plausibility gates and the layer search, not for heights. | geometry.py:395–448, zed.py:158–175 |
| Remount while running | Not detected until restart | main.py:673 |

### 9. Systematic error sources (code-identified)

Ranked and with verification methods in 07. Summary:

1. **Mixed head-depth region (5.3).** The median over hair, face, neck and trapezius has
   no fixed anatomical meaning, and its share of each changes with hairstyle, collar,
   head tilt and camera elevation. Its error feeds Δh through §7.
2. **Fixed 0.06 m offset.** One constant for all heads, unsourced; also enters through §7.
3. **Hair in the outline.** The mask top includes hair volume. A stadiometer compresses
   hair; this does not. Always positive (taller).
4. **Footwear.** g is the floor beside the shoes, so h is the height with shoes on.
   Always positive versus a barefoot reference.
5. **Mask threshold.** 0.5 on a soft mask at the hair boundary; bias of unknown sign and
   size, about 0.5 cm per pixel at 2.7 m.
6. **Head orientation.** Nodding or tilting moves both the outline top and the contents
   of F. Effect UNKNOWN — requires runtime verification.
7. **Invalid / missing depth.** Non-finite pixels are excluded. Pixels more than 0.40 m
   from the body median are excluded. Smaller stereo smear at hair or face edges stays in
   F, so the median is robust only to < 50 % contamination.
8. **Frames without feet.** h falls back to the learned or calibrated plane, which
   carries the camera-height / tape error (03 §5) and, with a depth-scale error s, gives
   h = s·(H_crown − H_cam) + H_cam, which is camera-height dependent. With feet in view
   the same scale error gives h ≈ s·H_crown, independent of camera height (derivation
   in 07 §H3).

---

## 03 — Floor-plane calibration and coordinate frames

### 1. Representation

`FloorFrame` (geometry.py:52–83): unit normal **n** (pointing up) and offset **d**:

- height of a camera-frame point p: **h(p) = n·p + d** (`heights`, geometry.py:59–61);
- the camera is the origin, so **d is the camera's height above the plane**
  (`camera_is_above`, geometry.py:345–351);
- floor-plane coordinates: a = x̂ (or ŷ when |n·x̂| > 0.9), **u = (n × a)/‖n × a‖**,
  **v = n × u**, floor_xy(p) = (p·u, p·v) (geometry.py:63–75; mirrored in
  `overlay.floor_basis`, overlay.py:21–29). The camera's own floor projection is (0, 0),
  so a person's distance is ‖floor_xy‖.

Stored as JSON `{"normal": [...], "offset": ...}`. Path = `HEIGHT_CALIBRATION`, default
`./calibration.json` (main.py:132). The app and `npm run height:*` both use
`%APPDATA%/kiosk-app/zed-height/calibration.json` (ZedSidecarManager.ts:133,
scripts/height-run.mjs:41–66).

**Observed 2026-12-14 (dev PC):** the repository copy `zed-height/calibration.json` is from
the opposite mount orientation. The live signed check rejects it
(`calibration_matches_mount` → False), while the `%APPDATA%` copy passes (True,
offset 1.19 m). Running `python main.py` directly from `zed-height/` without setting
`HEIGHT_CALIBRATION` therefore uses the wrong file. The app is not affected.

### 2. Initial detection — `calibrate()` (main.py:169–219)

Up to `CALIBRATION_FRAMES × 3 = 36` grabs, stopping at 12 accepted fits. Per grab:

1. `finite_points` (geometry.py:86): drop non-finite XYZ; need ≥ 1000 points.
2. Gravity = the most recent non-None IMU reading (`frame.gravity`).
3. **With gravity:** `fit_floor(points, gravity)` (§3). **Without:**
   `fit_plane_ransac(points, gravity=None)` then `orient_up` (§3.2).
4. Accept only if `plane_is_plausible_floor` (normal within 20° of gravity, signed) and
   `camera_is_above` (d ≥ 0.30 m).

Result: **n = normalise(mean of accepted normals)**, **d = median of accepted offsets**
(main.py:216–219). The median offset is not re-fitted against the averaged normal; with
near-identical normals the inconsistency is negligible, but it is not zero.

Calibration is manual only. The app never sends `{"cmd":"calibrate"}` (01 §3). It runs as
`npm run height:calibrate`, optionally with `--camera-height M`. Immediately afterwards
`feet_floor.json` is deleted and `learn_background` (main.py:657) records static objects;
those are used by the fallback only.

### 3. Fitting algorithms

#### 3.1 `fit_floor` — histogram along gravity, then SVD (geometry.py:395–448) — used whenever an IMU reading exists

Not RANSAC.

1. ĝ = g/‖g‖. The accelerometer at rest reports specific force, which **points up**
   (`orient_up` docstring, geometry.py:314–316). The code uses ĝ as "up" accordingly.
2. a_i = p_i·ĝ (≈ negative height below the camera for floor points).
3. Histogram of a over [−4.0, −0.30 + 0.02) m in 2 cm bins (`FLOOR_BIN_M`).
4. 3-bin box sum s; bar = max(2000, 0.25·max s) (`MIN_FLOOR_POINTS`,
   `FLOOR_PEAK_FRACTION`).
5. k = lowest bin with s ≥ bar, then climb while s[k+1] > s[k]; level = centre of bin k.
6. Seed inliers |a − level| < 0.05 m (`FLOOR_SEED_M`).
7. Twice: centroid, SVD → n = smallest singular vector, d = −n·centroid; inliers =
   |n·p + d| < 0.03 m (`FLOOR_REFINE_M`); need ≥ 2000.
8. `orient_up(n, d, g)`; reject unless plausible (20°) and d ≥ 0.30.

So **the plane's orientation comes from the floor points, not from the IMU**. Gravity
chooses the layer and gates plausibility.

#### 3.2 `fit_plane_ransac` (geometry.py:96–168) — calibration without an IMU only

200 iterations, inlier tolerance 0.02 m, fixed RNG seed 0. When gravity is given (not on
this path), candidates more than 20° from level or above the camera are skipped. Final
plane: SVD over the best consensus set.

#### 3.3 Orientation and sanity checks

- `orient_up` (geometry.py:311–337): flip (n, d) so n·ĝ ≥ 0; without gravity, so d ≥ 0.
- `plane_is_plausible_floor` (354–377): n·ĝ ≥ cos 20°. **Signed** since algorithm v2;
  catches a 180° remount.
- `camera_is_above` (345–351): d ≥ `MIN_CAMERA_HEIGHT_M` = 0.30.
- `calibration_matches_mount` (main.py:497–515): at service start, the first of up to 10
  grabs with an IMU reading must pass `plane_is_plausible_floor`. If none of the 10
  delivers gravity, it returns True ("cannot judge, so do not block").

### 4. Camera height

- Fitted: d from §2.
- Tape override: `pin_camera_height` (main.py:227–245) replaces d with the taped value and
  keeps n. Rejected if |tape − fit| > 0.10 m (`MAX_PIN_CORRECTION_M`). Its docstring
  records a dev-PC case: fit 1.163 m vs tape 1.19 m, "every visitor read 2.7 cm short".
- **Which physical point to tape is not specified in code.** The ZED SDK's reference frame
  is the left camera's optical centre (SDK documentation). On a side mount the two lenses
  are vertically 0.1197 m apart (baseline read from unit 35357311). Taping the wrong lens
  would give a ~12 cm error, which the 0.10 m guard would likely reject. Taping the
  housing centre gives ~6 cm, which **passes the guard silently**. Which lens is "left" on
  the 제주 mount: UNKNOWN — requires runtime verification. (Project notes from the
  2026-11-24 mount test say "tape the LOWER lens"; that is not encoded anywhere in code.)
- The protocol's `calibrate` accepts `cameraHeightM` (main.py:721–723), but no caller sends it.

### 5. Floor correction during measurement

The plane's **normal never changes after calibration**. Its offset is corrected two ways.

#### 5.1 Per frame: floor beside the shoes — `_local_floor` (body.py:483–527)

1. Feet = landmarks {27, 28, 29, 30, 31, 32} (ankles, heels, toe tips) with visibility
   ≥ 0.5 and 0 ≤ y < h − 3. None → return None.
2. pad = 0.30 m · f_lateral / z_body px, with z_body = median depth of the **whole body
   mask** (not of the feet) (body.py:309, 497).
3. Window: rows [max foot y − pad, max foot y + pad], columns [min foot x − pad,
   max foot x + pad].
4. Shoes: z_feet = median z of `body` pixels in the window; need ≥ 30.
5. Exclusion of the person: the mask in the window dilated 3 times with a 4-neighbour
   step, about a 3-pixel diamond (body.py:511–515).
6. Candidate floor: ¬person ∧ finite ∧ |z − z_feet| < 0.50 m (`FLOOR_NEAR_FEET_M`);
   need ≥ 60 (`MIN_LOCAL_FLOOR_POINTS`).
7. Heights via the plane; 2 cm bins; mode m; layer = |h − m| < 0.03 m
   (`FLOOR_LAYER_M`); need ≥ 60; **g = median(layer)**.

Then **h = h_crown − g** (body.py:309–311).

What gets excluded, and what doesn't:
- **Shoes:** excluded by the mask plus the 3-pixel dilation. A shoe edge the mask misses
  by more than 3 px stays in.
- **Shadows:** the 3-pixel dilation is meant to drop "the mask's soft edge and the shoes'
  shadow" (comment at body.py:510). Shadow further out stays in. It lies on the floor, so
  geometrically it is floor; how it affects stereo depth there is UNKNOWN — requires
  runtime verification.
- **Nearby objects:** only via the ±0.5 m depth band and the mode. A flat object at the
  feet (mat, step, bag lying flat) that holds more points than the visible floor becomes
  the mode, and the result is measured from it. UNKNOWN frequency.
- **Wall/floor junction behind the person:** inside ±0.5 m depth, but a vertical surface
  spreads over many height bins, so it rarely wins the mode (code comment,
  body.py:487–488).

#### 5.2 Across frames and visitors: learned feet floor — `Measurer._learned_floor` (main.py:550–568)

- Each frame's g, re-expressed relative to the **saved** calibration (main.py:632–636),
  is appended to a 40-sample deque (`FEET_FLOOR_FRAMES`) and persisted to
  `feet_floor.json` every 10 samples, keyed by the calibration's (n, d) rounded to 6
  decimals.
- With ≥ 5 samples, frames are measured against **d' = d − median(samples)**. This
  applies to every frame, with or without feet. Frames with feet then subtract a g that
  is relative to d'.
- So the effective floor **drifts with recent visitors' data**. It is reset when the
  calibration changes.
- `Session.result` logs a warning when the capture's median g exceeds ±5 cm
  (`FLOOR_DRIFT_WARN_CM`, main.py:356–358).

Observed state on the dev PC, 2026-12-14 (numeric files only): `calibration.json` from
2026-10-08 (n ≈ (−0.9999, 0.0033, 0.0123), d = 1.19); `feet_floor.json` from 2026-10-28,
20 samples, median +0.4 cm (range −0.3 to +0.7). The camera now attached is a different
unit (serial 35357311). In a short uncontrolled session the same day (one person walking,
0.8–1.4 m), per-frame g ranged from −1.5 to −4.1 cm. That suggests the saved offset no
longer matches the current mount; it is not a validated finding.

### 6. Parameters affecting floor estimation

| Name | Value | File:line | Used by |
|---|---|---|---|
| `CALIBRATION_FRAMES` | 12 (×3 attempts) | main.py:142 | calibrate |
| `MAX_PIN_CORRECTION_M` | 0.10 m | main.py:224 | pin |
| `FLOOR_BIN_M` | 0.02 m | geometry.py:381 | fit_floor |
| `FLOOR_PEAK_FRACTION` | 0.25 | geometry.py:386 | fit_floor |
| `MIN_FLOOR_POINTS` | 2000 | geometry.py:387 | fit_floor |
| `FLOOR_SEED_M` | 0.05 m | geometry.py:391 | fit_floor |
| `FLOOR_REFINE_M` | 0.03 m | geometry.py:392 | fit_floor |
| histogram range | [−4.0, −0.28) m | geometry.py:417 | fit_floor |
| RANSAC iterations / tol / seed | 200 / 0.02 m / 0 | geometry.py:96–125 | no-IMU calibration |
| plausibility tilt | 20° | geometry.py:355 | all checks |
| `MIN_CAMERA_HEIGHT_M` | 0.30 m | geometry.py:342 | all checks |
| `FOOT_REGION_M` | 0.30 m | body.py:80 | _local_floor |
| `FLOOR_NEAR_FEET_M` | 0.50 m | body.py:81 | _local_floor |
| `FLOOR_LAYER_M` | 0.03 m | body.py:82 | _local_floor |
| `MIN_LOCAL_FLOOR_POINTS` | 60 | body.py:83 | _local_floor |
| feet visibility | ≥ 0.5 | body.py:62, 492 | _local_floor |
| mask dilation | 3 iterations, 4-neighbour | body.py:511–515 | _local_floor |
| `FEET_FLOOR_FRAMES` / `MIN` / `SAVE_EVERY` | 40 / 5 / 10 | main.py:442–444 | learned floor |
| `FLOOR_DRIFT_WARN_CM` | 5.0 | main.py:440 | warning only |

### 7. Documentation inconsistencies

- geometry.py:14–17 says the IMU gravity vector "is used only to sanity-check the fit".
  `fit_floor` (geometry.py:395) uses it to locate the floor layer.
- zed.py `_gravity` docstring (zed.py:159–164) says gravity is "Used ONLY to sanity-check
  a fitted floor plane". Same inconsistency.

---

## 04 — ZED depth processing

The "Observed" column comes from ZED SDK **5.4.1** (`pyzed` in `zed-height/.venv`) and the
attached unit **ZED 2i serial 35357311, firmware 1523** on the dev PC, read on 2026-12-14
without changing any setting. Kiosk machines: UNKNOWN — requires runtime verification
(SDK version, GPU and camera unit can differ).

### 1. Settings

| Setting | Set in code? | Value | Observed | Source |
|---|---|---|---|---|
| Depth mode | yes | `ULTRA` unless `HEIGHT_DEPTH_MODE` names another enum member | applied: `DEPTH_MODE.ULTRA` | zed.py:96, `_depth_mode` zed.py:195–216 |
| Camera resolution | yes | `HD720` | 1280×720 | zed.py:91 |
| Retrieve resolution (XYZ and image) | yes | 1280×720 (`HEIGHT_MEASURE_WIDTH/HEIGHT`) — equal to native, so no resampling | — | zed.py:40–41, 134, 145 |
| Camera FPS | no | SDK default (`camera_fps = 0`) | 30.0 | — |
| Sampling rate | yes | `HEIGHT_FPS` = 4 frames/s measured; others discarded | ~92 ms per pose pass on the dev PC (01 §5) | main.py:101, 752–761 |
| Coordinate system | yes | `IMAGE` (x right, y down, z forward) | — | zed.py:100 |
| Units | yes | `METER` | — | zed.py:97 |
| Max depth | yes | 5.0 m | — | zed.py:45, 101 |
| Min depth | no | SDK default (−1 = automatic) | applied 0.5 m (`get_init_parameters`) | — |
| Depth stabilization | **no** | SDK default | **30** (enabled) | — |
| Confidence threshold | no | SDK default | **95** | zed.py:117 (bare `RuntimeParameters()`) |
| Texture confidence threshold | no | SDK default | **100** | same |
| Fill mode | no | SDK default | `False` | same |
| Remove saturated areas | no | SDK default | `True` | same |
| Sensing mode | — | not in this SDK (`sl.SENSING_MODE` absent) | — | — |
| Measure reference frame | no | SDK default | `CAMERA` | same |
| Image enhancement | no | SDK default | `True` (affects the RGB given to MediaPipe) | — |
| SDK verbosity | yes | 0 (stdout is the protocol channel) | — | zed.py:107 |

Meaning of the SDK parameters (from SDK documentation, not verified on this data):
- Confidence threshold 0–100: lower values discard more low-confidence depth (edges,
  low texture); 100 keeps all.
- Texture confidence threshold: the same for texture-based rejection.
- Depth stabilization (0–100): temporal smoothing/fusion of depth across frames.

### 2. Camera calibration parameters (unit 35357311, read 2026-12-14)

| Quantity | Value |
|---|---|
| Rectified left fx = fy | 520.60 px |
| cx, cy | 655.23, 357.60 px |
| Distortion (rectified) | 0, 0, 0, 0, 0 |
| Baseline | 0.11972 m |
| FOV (from SDK) | 101.7° × 69.3° (H × V, sensor orientation) |
| IMU → left camera | rotation (0.005°, −1.062°, −0.569°) Euler; translation (23.1, −0.2, −2.0) mm |

The code takes intrinsics from `calibration_parameters.left_cam`, scaled by
retrieve ÷ camera resolution (= 1.0 here) (zed.py:149–156). It never reads factory
calibration files directly.

### 3. Custom depth processing in this repository

None inside the SDK pipeline. All post-processing is downstream, in NumPy:

| Step | Where | Effect |
|---|---|---|
| Drop non-finite XYZ | `finite_points` geometry.py:86; `measure_person` body.py:273–275 | invalid pixels never enter any statistic |
| Body depth band | body.py:278 (`DEPTH_BAND_M = 0.40`) | mask pixels > 0.40 m from the body's median depth are removed |
| Head depth median | body.py:468–472 | robust to < 50 % contamination of the crown-to-shoulder region |
| Floor beside feet | body.py:483–527 | mode + median of a 3 cm layer |
| Arm crease detection | body.py:577–607 | 5-pixel running median along a row |
| Torso depth profile | body.py:622–693 | least-squares semi-ellipse |
| Fallback | estimator.py, widths.py | slab histograms; `MAX_SLAB_DEPTH_M = 0.20` front-depth cut (widths.py:62) |

There is **no temporal filtering in the repository**: each frame is independent until
`summarise`. The only temporal processing is the SDK's own depth stabilization (30, by
default).

### 4. ULTRA vs NEURAL / NEURAL_PLUS — what the repository and SDK actually establish

**Established:**
- The installed SDK exposes `CUSTOM, LAST, NEURAL, NEURAL_LIGHT, NEURAL_PLUS, NONE,
  PERFORMANCE, QUALITY, ULTRA` (observed).
- The SDK's **own default** `InitParameters().depth_mode` in 5.4.1 is **`NEURAL`**
  (observed). The code deliberately overrides it with a classical mode
  (`_depth_mode` prefers `ULTRA`, then `QUALITY`, then `PERFORMANCE`).
- Stated reason (zed.py:196–205): neural modes "are more accurate" but build a TensorRT
  engine for the specific GPU on first run ("takes minutes") and cost "hundreds of MB of
  VRAM". The comment also says the estimator "does not need the extra fidelity". That
  was written for the slab-counting fallback; the pose path's per-frame head depth
  (02 §5.3) is a different, more depth-sensitive use.
- An escape hatch exists: `HEIGHT_DEPTH_MODE=NEURAL_PLUS` (any enum name). No kiosk sets
  it (01 §3). The session addition `--depth-mode` sets the same variable for
  `--measure` runs.

**Not established (UNKNOWN — requires runtime verification):**
- Whether NEURAL / NEURAL_PLUS reduce the **absolute** (bias) error of z at the head,
  face and floor for this unit at 1.5–3 m. Smoother or denser depth is not the same as
  less biased depth. A mode that fills hair and face edges more smoothly can still move
  their median in either direction.
- First-run engine build time and VRAM on the kiosk GPU.
- Frame time of NEURAL_PLUS + heavy pose on the kiosk at the 4 fps target.
- Interaction of depth stabilization (30) with each mode.

How to establish them: 08 §6, which replays the same recorded stereo frames through each
mode so that only the depth mode differs.

### 5. Notes relevant to accuracy

- **Depth stabilization is on.** It is temporal, so frames shortly after the visitor
  moves may carry depth partly fused from earlier frames. Effect on per-frame height
  during the walk-in: UNKNOWN — requires runtime verification. Standing frames should be
  unaffected once the person is still. The plateau summary (estimator.py:547) favours
  stable frames anyway.
- **Confidence threshold 95** removes some edge and low-texture depth before the code
  sees it. Which hair and face pixels survive depends on lighting and hair texture.
  This changes the composition of the head-depth region F (02 §5.3) per visitor.
- Retrieval and registration are pixel-exact (02 §8). Depth processing does not shift
  the 2D–3D correspondence.

---

## 05 — Body widths and circumferences

Two independent implementations: the **pose path** (`body.py`, used in service when
MediaPipe loads) and the **fallback** (`widths.py`, §5). Unless stated, this document
describes the pose path.

**What leaves the kiosk:** `shoulderWidthCm`, `chestWidthCm`, `waistWidthCm`,
`hipWidthCm`. The sidecar also emits `chestGirthCm`, `waistGirthCm`, `hipGirthCm`,
`armsTouching` and `waistDraped`, but the app discards them (`toMeasurement`,
captureWindow.ts; no DB columns, migrations 008–010). **Circumferences are computed and
then never stored or uploaded.**

### 1. Where each level is (body.py:315–322)

All in upright image rows. `shoulder_row` and `hip_row` are the means of the L/R landmark
y values (11/12 and 23/24); `torso_len = hip_row − shoulder_row`.

| Band | Rows | Constant (body.py) | Arm cut |
|---|---|---|---|
| Shoulder | shoulder_row + [−0.02, 0.12]·torso_len | `SHOULDER_ROWS` :87 | no |
| Chest | shoulder_row + [0.22, 0.38]·torso_len | `CHEST_ROWS` :88 | yes |
| Waist | shoulder_row + [0.55, 0.80]·torso_len | `WAIST_ROWS` :89 | yes |
| Hip | hip_row + [−0.05, 0.30]·torso_len | `HIP_ROWS_FROM_HIP` :90 | yes |

Levels follow the visitor's own landmarks, not fixed fractions of height. MediaPipe's hip
landmark is a joint estimate under clothing; its row error moves every band. Magnitude:
UNKNOWN — requires runtime verification.

### 2. Per-row outline (`_band`, body.py:622–693)

For every row in the band:

1. **Body centre line** (`_centre_column`, body.py:530–538): linear interpolation of x
   from the shoulder midpoint to the hip midpoint, t clipped to [−0.5, 1.5].
2. **Scale:** px_per_m = f_lateral / median(z of `body` pixels in the row), where
   f_lateral = fy on a side mount (body.py:244). arm_half = 0.04 m × px_per_m
   (`ARM_HALF_WIDTH_M`).
3. **Runs** of the **segmentation mask** (not depth) in the row, bridging gaps ≤ 1 px
   (`runs`, `BRIDGE_PX`, body.py:552–558). The run containing the centre line is the
   torso (`torso_run`, body.py:561–574). If the centre line lies in no run, the row is
   skipped.
4. **Arm cut from landmarks** (chest/waist/hip only): arm-segment lines between
   shoulder→elbow and elbow→wrist are interpolated at the row. The forearm is extended
   0.9× beyond the wrist for the hand (`HAND_PER_FOREARM`, `_arm_columns`,
   body.py:541–549). An arm column in the outer 70 % of a half-run
   (`ARM_OUTER_SHARE = 0.3`) cuts the run at arm column ∓ arm_half.
5. **Arm edge from depth** (`depth_arm_edges`, body.py:577–607): a 5-px running median of
   z along the row. Walking outward through the outer half of each side, look for a local
   depth maximum (crease) that has depth at least 1.5 cm nearer within 4 cm beyond it
   (`ARM_FORWARD_M`, `ARM_MIN_WIDTH_M`). The torso edge is the pixel just inside. Where
   found, it replaces the landmark cut.
6. A row is **guessed** when a landmark cut was used and depth did not confirm it.

The band needs ≥ 3 rows. `touching = (guessed rows / rows) > 0.5` (`CUT_SHARE_TOUCHING`).

### 3. Width equations

**3.1 Outline depth** (body.py:658–682). The width must be evaluated at the depth where
the outline is, which is the ellipse centre, not the front surface.

- z_front = median over rows of the median z of the row's run.
- Initial **z_c = z_front + 0.08 m** (`SIDE_DEPTH_FALLBACK_M`).
- Two passes of the ellipse fit (§4); after an accepted fit, **z_c = z_c,fit − (d_fit − d)**,
  i.e. fitted front + clamped semi-depth. If a fit is rejected, z_c keeps its previous
  value and `semi_depth = None`.

**3.2 Per-row width** (body.py:684):

**w_row = (right − left + 1) · z_c / f_lateral**

This is a pinhole conversion of the mask run's pixel extent at depth z_c. Lateral position
in the frame is ignored; at most ±0.5 m off-axis, by design.

**3.3 Band value** (body.py:329–343): a **percentile of the row widths**, interpolated by
`np.percentile`, so it need not equal any one row:

| Band | Percentile | Stated reason (code comment) |
|---|---|---|
| Shoulder | 25th | rows below the joints widen into sleeves |
| Chest | 50th | — |
| Waist | 20th | narrowest torso |
| Hip | 50th | widest rows were hands / jacket hem |

**3.4 Plausibility** (body.py:350–360):
- shoulder / height ∉ [0.18, 0.34] → shoulder = None (`SHOULDER_PER_HEIGHT`,
  widths.py:72);
- chest, waist or hip > 1.05 × shoulder → that band = None, girth included;
- torso width / height ∉ [0.12, 0.32] → None (`TORSO_PER_HEIGHT`, body.py:410).

**3.5 Clear vs guessed** (body.py:364–372; main.py:372–396). Bands flagged `touching` are
withheld from the clear result but kept in `drawing.fallback`. At the end of the capture,
`Session._widths_at` keeps only frames whose height is within ±3 cm of the final height
(`STANDING_TOLERANCE_M`). For each band it reports the median of clear values if ≥ 5
frames have one (`MIN_WIDTH_FRAMES`, widths.py:220), else the median of guessed values
(listed in `armsTouching`).

### 4. Circumference equations

**4.1 Semi-depth fit** (`fit_semi_depth`, body.py:610–619). For every band pixel with
metric lateral coordinate ℓ = p·`lateral_axis` taken from the point cloud (body.py:668),
normalise s = (ℓ − mid)/half, where mid and half come from the run's pixel edges
converted at z_c. Least squares over |s| < 0.85 (`ELLIPSE_FIT_SPAN`), ≥ 30 points:

**z = z_c,fit − d·√(1 − s²)**

This is the front half of an ellipse seen head-on: z_c,fit is the centre depth and d the
semi-depth.

**4.2 Acceptance and clamp** (body.py:676–682): half_typical = median run width/2 ×
z_c,fit / f_lateral.
- d ∉ [0.3, 1.3]·half_typical → no girth this frame (`DEPTH_FIT_SANE`).
- Otherwise **d ← clip(d, 0.5·half_typical, 0.75·half_typical)**
  (`DEPTH_PER_HALF_WIDTH`).

**4.3 Girth** (body.py:346, 696–699), Ramanujan II with a = w/2, b = d:

**C = π(a + b)·(1 + 3h / (10 + √(4 − 3h))),  h = ((a − b)/(a + b))²**

Computed for chest, waist and hip only. `summarise_girths` takes the median, ≥ 5 frames
(body.py:706–711).

### 5. Fallback widths (`widths.py`, used only without MediaPipe)

Taken from the clustered point cloud in metric floor coordinates (lateral = sideways along
the floor, depth = away from the camera), at **fixed fractions of measured height**
(widths.py:38–41):

| Band | Fraction of crown height | Statistic |
|---|---|---|
| Shoulder | 0.78–0.83 | max of centre-run widths, holes ≤ 4 cm bridged |
| Chest | 0.70–0.75 | median |
| Waist | 0.58–0.66 | min |
| Hip | 0.47–0.55 | max |

Slabs are 4 cm tall, stepped 2 cm (widths.py:57, 164). Only points within 0.20 m behind
the slab's 2nd-percentile front are kept (`MAX_SLAB_DEPTH_M`). Lateral positions are
binned at 1 cm; a bin counts when it holds ≥ max(2, 0.2 × typical). Torso widths are
accepted only when an arm-sized run (3–16 cm, ≤ 15 cm away) is visible **on each side**
(`_torso_between_arms`, widths.py:134–158) and the width is < 0.95 × shoulder. Shoulder
width is plausibility-checked against height (0.18–0.34). **No circumferences** in the
fallback (`Subject.girths` stays None). Note: the module docstring (widths.py:20–26) still
describes the earlier centre-run rule, not the arms-on-both-sides rule now implemented.

### 6. Assumptions about unseen surfaces

1. The torso cross-section at each band is an **ellipse**, symmetric front-to-back, whose
   width axis equals the frontal outline width. The back is never observed.
2. Its semi-depth is **forced to 0.5–0.75 of the half-width**, citing Size Korea
   proportions (code comment body.py:124–129). When the fit lands outside that range the
   clamp sets the value, so the girth becomes a function of width and a population prior,
   not of this body's depth. How often the clamp is active: UNKNOWN — the clamp state is
   not logged (06).
3. The outline is at the ellipse-centre depth, so width is evaluated at z_c, not at the
   front surface.
4. The segmentation mask outline is the body outline. Clothing is body.
5. Arms are either separable (crease in depth, or landmark lines) or reported as
   guessed.

### 7. Error sources

| Source | Affects | Nature | Evidence available today |
|---|---|---|---|
| Clothing thickness and drape | all widths, girths | systematic (+) | `waistDraped` flag is computed but discarded by the app |
| Mask boundary (threshold 0.5) | widths | about ±1 px per side, ≈ 0.5 cm per px at 2.7 m (z/f) | none |
| z_c error | widths ∝ z_c: Δw/w = Δz_c/z_c | systematic if depth biased | none |
| Semi-depth clamp | girths | systematic (prior-driven) | none |
| Landmark band placement | which body level is measured | random + systematic per body type | none |
| Arm cut ±arm_half when guessed | chest/waist/hip | random, flagged | `armsTouching` (discarded by the app) |
| Percentile choice | band values | systematic by design | — |
| Frame selection ±3 cm of the final height | all | inherits height plateau errors (07 H5) | — |
| No temporal tracking | all | random | — |

---

## 06 — Logging and diagnostics

Privacy constraint, respected throughout: only numbers leave the Python process. The left
image is held in memory for the pose model and never written, sent or logged (Measurer
docstring, main.py:526–527; body.py:221–223). Nothing below proposes storing images.

### 1. What exists today

#### 1.1 stdout protocol events (main.py)

| Event | Fields | Where |
|---|---|---|
| `ready` | `calibrated`, `cameraHeightM` | main.py:680–684 |
| `result` (measured) | `heightCm`, `shoulder/chest/waist/hipWidthCm`, `chest/waist/hipGirthCm`, `armsTouching`, `waistDraped`, `confidence`, `samples`, `subjects`, `reason`, `version`, `method`, `floorAtFeetCm` | main.py:359–370, 372–396 |
| `result` (empty) | `heightCm: null`, width fields null, `confidence 0`, `samples 0`, `subjects`, `reason`, `version` | main.py:450–460 |
| `calibrated` | `cameraHeightM`, `fittedHeightM`, `staticObjects` | main.py:729–734 |
| `error` | `message` | several |

`samples` counts **single-visitor frames**, not all sampled frames. `reason` on an empty
result names the most frequent rejection (`_why_nobody`, main.py:399–409). Rejection
counts are kept (`Session.rejections`) but only that one string is emitted.

#### 1.2 stderr (to the app log as `[zed] …`)

- Start-up: "pose measurement on (MediaPipe)" / "pose measurement off …"; calibration
  mismatch; "floor at visitors' feet: ±x cm off the calibration (n saved frames)".
- Per capture: floor-drift warning when |median g| > 5 cm (main.py:356–358).
- Errors: "measure failed: …", "could not save the feet floor …".
- **Per frame, development only** (`HEIGHT_VERBOSE=1`, set only when the app is not
  packaged, ZedSidecarManager.ts:144): `log_frame` (main.py:419–436) prints the frame
  number, height, distance, lateral offset, running plateau median + confidence, and
  widths. **On a packaged kiosk there is no per-frame record at all.**

#### 1.3 App log and database

- One line per capture: `===== HEIGHT: x cm | shoulder … (confidence c, n frames, vV) =====`
  (HeightService.ts:236–244).
- SQLite `height_measurements` (migrations 008–010): `kiosk_id, measured_at, local_date,
  hour, height_cm, confidence, samples, subjects, reason, created_at, measurement_id,
  version, shoulder/chest/waist/hip_width_cm`. Retention 180 days.
- Upload `/api/stats/shots/v2`: the same sizes (0 when null), `confidence`, `version`,
  `measuredAt`.

#### 1.4 Hand-run tools

| Tool | Path measured | Output |
|---|---|---|
| `npm run height:measure` (`--selftest`) | **cloud fallback** | per-frame height, running plateau, distance, subject count |
| `npm run height:diagnose` (`--diagnose`) | **cloud fallback**, no corridor | every cluster with height, distance, footprint, points, rejection reason |
| `npm run height:calibrate` | — | fitted camera height and a tape-check prompt |
| `--measure` *(uncommitted session addition)* | pose | per-frame height, distance, crownSlope, g, headZ; summary with MAD, feet share, error vs `--true-height`. Does **not** apply the learned feet floor (calls `PoseMeasurer.measure` with the saved calibration directly, main.py:840–843). |

### 2. Checklist: is it recorded?

Legend: **P** = persisted (DB/upload) · **E** = emitted in `result` but dropped by the app ·
**D** = dev-only stderr · **C** = computed in memory, never output · **—** = not computed.

| Item | Status | Detail |
|---|---|---|
| Raw head pixel (crown) | C | `drawing["head"]` (normalised raw coords), body.py:382 |
| Head depth z_head | C (+ session `--measure`) | `drawing["headZ"]` is a session addition |
| Head 3D point P | — | computed inside `_crown`, not kept |
| "Face" depth (median of F) | — | only z_head = median + 0.06 |
| Composition of F (hair/face/neck share, pixel count) | — | — |
| Floor-plane coefficients (n, d) | file only | calibration.json; `cameraHeightM` at `ready`; not per result |
| Learned feet-floor bias | D (start-up line) | value per frame not emitted |
| Gravity vector | — | read each grab, never output |
| Angle between n and gravity | — | — |
| Camera height | E/P-ish | `ready.cameraHeightM` (app runtime state, not in DB) |
| Local floor g | E (capture median `floorAtFeetCm`) | dropped by the app; per frame C |
| Per-frame height | D | `HEIGHT_VERBOSE` only |
| Filtered height | P | `heightCm` |
| Confidence | P | plateau share, not accuracy (07 H5) |
| Rejected frames / reasons | partial | one reason string on empty results only |
| Depth validity ratio | — | — |
| Landmark positions / visibilities | C | `drawing["bones"]` (positions only) |
| Segmentation measurements | C | `drawing["lines"]` (band rows, cm) |
| Ellipse clamp hit / fit rejected | — | — |
| Arm-cut share per band | C (`touching` flag only) | `armsTouching` dropped by the app |
| Depth mode, SDK version, camera serial, firmware | — | not reported anywhere |
| `method` (pose vs cloud) | E | dropped by the app — DB rows cannot tell the paths apart |
| Algorithm version | P | `version` (still 7; the session diagnostics did not bump it) |

### 3. Critical gaps

1. **No per-frame numbers in production**, so a kiosk cannot be audited after the fact.
2. **`method` is not persisted.** Pose and fallback results are indistinguishable in the
   DB, and their accuracy differs (07 H8).
3. **No head-depth decomposition.** The variable most likely to drive the camera-height
   trend (02 §7) is never recorded.
4. **No record of the floor reference actually used** per capture (calibration offset,
   learned bias, share of frames with feet).
5. **No device/config fingerprint** (depth mode, SDK, serial, calibration date), so data
   from a remounted or swapped camera mixes silently with older data. A unit swap went
   unnoticed on the dev PC until 2026-12-14.
6. **Rejection counts** are aggregated but not emitted.

### 4. Proposed numeric diagnostics (not implemented)

A `diagnostics` object in the `result` event, numbers only, persisted alongside the row
(separate table or JSON column), behind a flag if volume matters.

**Per capture:**
- `method`, `depthMode`, `sdkVersion`, `cameraSerial`, `firmware`, `algorithmVersion`
- `calibration`: n, d, file mtime; `learnedFeetBiasCm`; `gravity` mean; angle(n, ĝ)
- `frames`: sampled, single-visitor, plateau size, rejection counts by code
- `height`: min / p10 / p25 / median / p75 / p90 / max of per-frame h; plateau bounds; tie
  count at the plateau maximum
- `feet`: share of frames with g; median and MAD of g
- `crown`: median z_head, median (H_crown − d)/z_head (the §7 factor in 02), median crown
  row margin from the image edge, median top-row mask width (px)
- `headRegion`: median |F|, valid-depth ratio in the head column, median z of the
  face-only rows (eye row → mouth row) vs all of F, as a separate number; no change to the
  algorithm
- `widths`: per band, frames used, guessed share, ellipse accepted / clamped / rejected
  counts

**Per frame** (bounded, e.g. the last N frames of a capture, numbers only): h, h_crown, g,
z_head, factor, distance, lateral, top row, nose/ear/ankle visibilities, |F|.

These answer every hypothesis test in 07 without images and without changing the
algorithm.

---

## 07 — Root-cause analysis of the 2–3 cm height error

### 0. The two field observations

- **O1:** heights are off by about 2–3 cm.
- **O2:** with the camera mounted **high**, visitors read **shorter**; mounted **low**,
  **taller**.

Neither observation has been reproduced under controlled conditions; there is no
stadiometer data yet. Everything below is ranked by how well the code explains O1 and O2,
not by measured evidence.

### 1. Confirmed problems (established from code or runtime; not hypotheses)

| # | Problem | Evidence |
|---|---|---|
| C1 | "Face depth" is the median over the crown-to-shoulder region (hair, face, neck, trapezius), not the face | body.py:468–472 |
| C2 | The summary is a densest-4-cm-band median with an **upward** tie-break, not a median; the assumption behind it ("errors only run short") was written for the fallback | estimator.py:547–578 |
| C3 | The documented test tools (`height:measure`, `height:diagnose`) run the fallback, not the pose path used in service | main.py:764–797, 888–928; package.json:54–55 |
| C4 | `method`, girths and `floorAtFeetCm` are dropped by the app; DB rows cannot show which path measured them or which floor reference was used | captureWindow.ts `toMeasurement`; migrations 008–010 |
| C5 | No per-frame diagnostics on packaged kiosks | ZedSidecarManager.ts:144 |
| C6 | The tape reference point for `--camera-height` is not specified; a ≤ 10 cm misread passes the guard | main.py:224–245 |
| C7 | Dev PC (2026-12-14): the repository `calibration.json` is from the opposite orientation; the `%APPDATA%` calibration (2026-10-08) predates the camera unit now attached (serial 35357311) | runtime check, 03 §1, §5.2 |
| C8 | Gravity's role is misdescribed in two docstrings (geometry.py:14–17, zed.py:159–164); the README says 제주-only while the code also enables `LOTTE` | 03 §7, 01 §3 |

### 2. Hypotheses, ranked

Notation: H_cam = camera height (plane offset d), H_crown = true crown height, z = z_head,
**k = (H_crown − H_cam)/z** (positive when the camera is below the crown). Exact relation
from the code (02 §7): **Δh = k·Δz_head**.

#### H1 — Head-depth bias × camera elevation (explains O1 **and** O2) — rank 1

- **Description.** z_head = median(F) + 0.06 m, with F the crown-to-shoulder region
  (C1). If z_head sits Δz behind (or in front of) the depth at which the outline-top ray
  actually meets the skull, the crown is placed Δz·k too high or too low.
- **Where.** `_crown`, body.py:468–474; `HEAD_CENTRE_BEHIND_FACE_M`, body.py:71.
- **Why it produces error.** Any mismatch between "median of F + 6 cm" and the true
  tangent depth: a different share of hair, neck or collar in F; stereo bias specific to
  hair and skin; or 6 cm being wrong for a given head shape. The sign flips with k, which
  is exactly O2 if Δz > 0 (head placed too far).
- **Type.** Systematic per person and setup; varies between people (hair, collar,
  posture).
- **Magnitude check (arithmetic, not measurement).** H_cam = 1.19, H_crown = 1.75,
  z = 2.5 → k = 0.224. A 2–3 cm error needs Δz ≈ 9–13 cm. With the camera above the head
  (H_cam = 2.2), k = −0.18, so Δz = 10 cm gives −1.8 cm.
- **What is established.** The mechanism: an exact consequence of the equations.
  Unit-tested on an exactly ray-cast head (tests/test_crown.py, a session addition): with
  true depth there is no trend within 0.5 cm for camera heights 0.9–2.2 m; with a 10 cm
  head-depth bias the error equals 0.10·k within 0.4 cm. **Not established:** that real
  ZED data has such a Δz.
- **Verify.** One person (stadiometer height known), one distance (e.g. 2.5 m), camera at
  ≥ 3 heights including ≈ H_crown. Per capture, regress error on k.
- **Expected evidence if true:** error linear in k with slope Δz ≠ 0 (consistent across
  heights), and error ≈ intercept at k ≈ 0. If false: no dependence on k. A second check
  that needs no algorithm change: compare the median z of face-only rows with the median
  of F (06 §4).

#### H2 — Frames without feet use a stale or misreferenced floor (explains O2 partially, and O1) — rank 2

- **Description.** When `_local_floor` returns None, h uses the learned/calibrated plane
  offset. Its error δd (fit bias, tape misread C6, remount since calibration C7) adds
  directly. With a depth-scale error s, such frames give h = s(H_crown − H_cam) + H_cam,
  which depends on camera height.
- **Where.** body.py:309–311; main.py:550–568; calibrate / pin (main.py:169–245).
- **Type.** Systematic per installation.
- **Verify.** Per capture, compare the median h of frames with feet against frames
  without; record the share of each.
- **Expected evidence:** a constant offset between the two groups, equal to the learned
  bias minus the true offset. On the dev PC, uncontrolled per-frame g of −1.5 to −4.1 cm
  (2026-12-14) already suggests the saved offset is off by a few cm for the current mount.

#### H3 — Global stereo depth-scale error (explains O1, **not** O2 when feet are visible) — rank 3

- **Description.** If all depths are scaled by s, then with feet visible
  h_crown = s(H_crown − H_cam) + H_cam and g = H_cam(1 − s), so **h = s·H_crown**. That is
  proportional to stature and independent of camera height. (Derivation: P → sP for every
  point, plane fixed by the tape; it holds whether or not d was pinned.)
- **Where.** Depth from the SDK (04); enters via z_head and the floor points.
- **Type.** Systematic per unit, mode and distance (stereo error grows with distance).
- **Verify.** A rigid vertical reference of known length (e.g. a 2.00 m pole on the floor)
  measured by the same pipeline geometry at 1.5 / 2.0 / 2.5 / 3.0 m; or the camera's
  reported distance vs a tape to a flat target.
- **Expected evidence:** error/height constant across subjects; changes with distance and
  depth mode, not with camera height.

#### H4 — Hair volume and footwear (explains O1 as a positive bias; not O2) — rank 4

- **Description.** The outline top is the mask top, including hair (body.py:459–466);
  the floor is beside the shoes (03 §5.1). A stadiometer compresses hair and is read
  barefoot.
- **Type.** Systematic, always positive, varies per person (sole 1–4 cm and hair
  thickness are ordinary values, not measured here).
- **Verify.** The same person barefoot vs shod, and with hair flattened vs not.
- **Expected evidence:** step changes equal to sole thickness and hair loft, independent
  of camera height and distance.

#### H5 — Summary statistic bias (C2) (explains part of O1) — rank 5

- **Description.** The densest 4 cm band, ties → **taller** band, then the median inside.
  For the continuous pose output a 4 cm window chooses between clusters (walk-in,
  lean-in, posing frames); the upward tie-break was justified for the fallback ("nobody
  reads taller than they stand"). The pose path can read taller: H1 with k > 0, H6.
- **Where.** estimator.py:540–578.
- **Type.** Systematic tendency upward when the distribution is bimodal; otherwise near
  zero.
- **Verify.** Offline, on the same per-frame heights (06 §4): plateau median vs plain
  median vs trimmed mean.
- **Expected evidence:** a systematic difference between estimators larger than about
  0.5 cm on bimodal captures.

#### H6 — Something above the head inside the head column (positive outliers) — rank 6

- **Description.** `top` is the first row with ≥ 3 mask pixels in the head column; the
  mask includes raised hands. 제주's capture requires an open-palm gesture
  (PhotoGestureGate) during the same window. The pose path has no hand-over-head defence
  (the fallback's column-density defence, estimator.py:13–27, is not used). 1.0 ≤ h ≤ 2.3
  is the only gate.
- **Type.** Random positive outliers, systematic if a pose is held.
- **Verify.** Per frame: crown row vs nose row distance in px relative to z; flag frames
  where it exceeds an anatomical maximum; check their share in the plateau.
- **Expected evidence:** outlier frames clustered in the gesture phase.

#### H7 — Mask threshold and pixel convention — rank 7

- **Description.** Mask > 0.5 on soft hair edges; the row uses the integer pixel index
  while the column uses +0.5 (02 §8).
- **Type.** Systematic, small: ≈ 0.5 cm per px at 2.7 m; the half-pixel term ≈ 0.26 cm.
- **Verify.** Not separable from H4 without a reference target (a rigid head-form or box
  of known height).

#### H8 — Fallback path silently active on a kiosk — rank 8 (conditional)

- **Description.** If MediaPipe or the model is missing, `method` = cloud: 2 cm slab
  quantisation, a different crown definition (estimator.py:154–232). `method` is not
  persisted (C4), so DB data may mix both.
- **Verify.** Kiosk log line "pose measurement on/off"; model file at
  `userData/zed-height/models/pose_landmarker_heavy.task`.
- **Expected evidence:** "pose measurement off" in the log.

#### H9 — Floor normal tilt — rank 9

- **Description.** The normal comes from an SVD of grazing-angle floor points (03 §3.1).
  A tilt ε gives an error ≈ (horizontal offset between the crown and the floor reference)
  × ε: small with feet visible (same spot); without feet, the offset is the distance to
  the calibration's floor centroid.
- **Verify.** Log angle(n, ĝ) after correcting for the IMU–camera rotation (04 §2);
  compare calibrations repeated 5×.
- **Expected evidence:** spread of n across repeats; errors correlated with distance only
  in frames without feet.

#### H10 — Depth stabilization / motion; head orientation — rank 10

- **Description.** Temporal depth fusion (stabilization 30, 04) during movement; nodding
  or tilting changes the outline top and F.
- **Type.** Mostly random per frame; the plateau suppresses it.
- **Verify.** Stabilization 0 vs 30 in a replay (08 §6); a protocol with a level gaze vs
  15° chin-down (08 §3).

### 3. Telling them apart

| Signature in the data | Points to |
|---|---|
| Error ∝ k, sign flips around camera ≈ crown height | H1 |
| Offset between with-feet and without-feet frames | H2 |
| Error ∝ stature, independent of k, changes with distance or depth mode | H3 |
| Step change barefoot vs shod, hair flat vs loose | H4 |
| Plateau ≠ plain median on the same frames | H5 |
| High outliers during the gesture phase | H6 |
| `pose measurement off` in the kiosk log | H8 |

### 4. Runtime observations to date (insufficient as evidence)

2026-12-14, dev PC, one uncontrolled session: one person walking, true height not
recorded, camera height not re-taped, stale calibration (C7). 16 measured frames at
0.8–1.4 m, 168–176 cm, `crownSlope` 0.35–0.60 (≈ k; it uses horizontal run instead of
z, 02 §7), g −1.5 to −4.1 cm. This cannot support or rule out
any hypothesis; it only shows that the diagnostic fields can be collected.

---

## 08 — Controlled physical validation plan

Goal: measure accuracy (bias, MAE, RMSE, P95) and repeatability of the **pose path as it
runs in service**, and separate the hypotheses in 07. No code changes are assumed beyond
what already exists. Where a step needs numbers that only the proposed diagnostics
(06 §4) would provide, that is marked.

### 1. Ground rules

- **Pipeline under test:** the pose path, `method = "pose"`. Do **not** use
  `npm run height:measure` / `height:diagnose`; they run the fallback (07 C3). Use either
  the real app capture (result row + app log), or `main.py --measure` (session addition),
  which runs `PoseMeasurer` but without the learned feet floor (06 §1.4). Record which.
- **Consent and privacy:** volunteers only, with written consent. Any `.svo2` recording is
  video of a person: store it on the test machine only, list the files, and delete them
  after analysis. Never record on a kiosk in service.
- **Fixed per session:** camera unit (serial), firmware, SDK version, depth mode, mount
  orientation, calibration file (hash + date), lighting (note lux if a meter is
  available).

### 2. Reference measurements

| Reference | How | Use |
|---|---|---|
| Stature, barefoot | Calibrated stadiometer, Frankfort plane, headboard pressed to compress hair, heels together; 3 readings, mean (re-measure if spread > 0.5 cm) | primary reference |
| Stature, shod | Same stadiometer, same shoes as in the trial | secondary reference (isolates footwear, H4) |
| Hair loft | Shod or barefoot reading with the headboard lightly touching vs pressed | isolates hair (H4) |
| Camera height | Tape from floor to the **left camera's optical centre**. Identify the left lens on the mount first: cover one lens and see which view goes dark in ZED Explorer's LEFT view. Record to ±2 mm. | `--camera-height` pin; H2, C6 |
| Standing distance | Floor marks at 1.5 / 2.0 / 2.5 / 3.0 m, measured horizontally from the floor point below the left lens to the heel line | k and distance factors |

### 3. Factors and levels

| Factor | Levels | Tests |
|---|---|---|
| Camera height | low ≈ 1.2 m · crown-level ≈ 1.65–1.75 m · high ≈ 2.0–2.2 m | H1 (k), H2 |
| Distance | 1.5 · 2.0 · 2.5 · 3.0 m | H1 (k), H3 |
| Participant | ≥ 10 people, stature spanning ~150–195 cm, mixed sexes | H3 (proportional), per-person bias |
| Hairstyle | as worn · flattened (tight cap) · tied up/bun (where applicable) | H4, H1 (hair in F) |
| Head orientation | level gaze · chin down ~15° · head turned ~30° | H10 |
| Footwear | barefoot · own shoes | H4 |
| Gesture | no raised hand · open palm raised as in the 제주 flow | H6 |
| Repeats | 3 per condition, participant steps out and back in between | repeatability |

A full factorial is impractical; run four blocks.

**Block A — core accuracy (all participants).** 3 camera heights × 3 distances (1.5, 2.0,
2.5 m; add 3.0 m for at least 4 people) × 3 repeats; barefoot, level gaze, hair as worn,
no gesture. Recalibrate and re-tape at each camera height (§5).

**Block B — nuisance factors (≥ 4 participants).** Nominal setup (the planned kiosk camera
height, 2.5 m): footwear × hairstyle × orientation × gesture, varying one factor at a
time from the nominal condition, 3 repeats each.

**Block C — depth mode (recordings, ≥ 4 participants, consent).** Record Block A captures
as `.svo2` (`--measure --record`). Replay each recording with `--depth-mode ULTRA`,
`NEURAL`, `NEURAL_PLUS`, and ULTRA with depth stabilization 0 (needs a replay-time setting
that does not exist yet — mark as pending). Identical stereo frames, so only depth
processing differs.

**Block D — calibration repeatability (no people).** At each camera height: 5 independent
calibrations (re-run `height:calibrate` each time, re-tape twice). Record d (fitted and
pinned), n, and angle(n, ĝ). Then a depth-scale check for H3: a flat matte board facing
the camera at 1.5 / 2.0 / 2.5 / 3.0 m, comparing the ZED z at its centre with a tape or
laser distance. A non-person target cannot go through the pose path (no skeleton), so this
needs a one-off script reading the board's median z; not in the repository.

### 4. Per-capture data to record

From the result: `heightCm`, `confidence`, `samples`, widths, `version`, `method` (read
from the sidecar stdout or log; the app does not persist it), `floorAtFeetCm`. From
`--measure`: per-frame h, distance, crownSlope, g, headZ.
**Pending diagnostics (06 §4):** per-frame z of face-only rows vs F, |F|, top-row margin,
feet share, learned bias. Without them, H1 can still be tested from k (computed from
headZ and camera height), but not decomposed.

Also log: participant ID (pseudonymous), stadiometer values, condition levels, time, and
calibration hash.

### 5. Procedure (one capture)

1. Confirm the calibration matches the mount (service start log, or `--measure`, which
   refuses a mismatched calibration).
2. Participant waits outside the view; start sampling.
3. Participant walks to the mark and stands still facing the camera for ≥ 20 s (the
   capture window in production is 15–30 s; 01 §3).
4. Stop; save the result and per-frame numbers.
5. Participant steps out of view before the next repeat.

### 6. Metrics

Per capture i: error **eᵢ = hᵢ − Rᵢ**, with R = barefoot stature (primary); also report
against shod stature.

| Metric | Definition |
|---|---|
| Bias (mean error) | ē = (1/n)Σ eᵢ |
| MAE | (1/n)Σ\|eᵢ\| |
| RMSE | √((1/n)Σ eᵢ²) (note RMSE² = ē² + σ² with population σ) |
| SD of error | sample standard deviation of eᵢ |
| P95 absolute error | 95th percentile of \|eᵢ\| |
| Limits of agreement | ē ± 1.96·SD (Bland–Altman, error vs R) |
| Repeatability (within-subject SD) | s_w = √(mean over conditions of the variance across the 3 repeats) |
| Repeatability coefficient | 2.77·s_w (the difference two repeats stay within 95 % of the time) |
| Per-frame spread | median absolute deviation of per-frame h within a capture |

Report every metric overall and per camera height, distance, depth mode and footwear, with
95 % confidence intervals (bootstrap over participants, not captures, because captures of
one person are correlated).

### 7. Separating systematic from random error

1. **Repeat structure.** Within-condition variance across repeats = random (s_w). The mean
   over repeats minus the reference = systematic for that person and condition.
2. **Mixed model** on all captures:
   eᵢ = β₀ + β₁·kᵢ + β₂·distanceᵢ + β₃·shodᵢ + β₄·Rᵢ + u_person + εᵢ
   - β₁ ≠ 0 → head-depth bias Δz (H1; β₁ estimates Δz in metres);
   - β₄ ≠ 0, i.e. error proportional to stature → depth scale (H3);
   - β₃ → footwear (H4);
   - u_person variance → per-person systematic effects (hair, head shape);
   - ε → random.
3. **Bland–Altman plot** of e vs R: slope indicates proportional bias (H3); offset
   indicates constant bias (H2, H4).
4. **Estimator comparison** on the same per-frame data: plateau (production) vs plain
   median vs trimmed mean (H5).
5. **With-feet vs without-feet frames** within captures (H2).
6. **Block C:** a mode effect on bias, with no change in s_w, means a depth-bias
   difference. A change only in s_w is a noise difference. A smoother mode is not a more
   accurate one unless bias drops.

### 8. Sample size and stopping

At least 10 participants × 9 Block A conditions × 3 repeats = 270 captures. For a 95 % CI
half-width of ±0.5 cm on the bias in one cell, n ≈ (1.96·σ/0.5)² independent captures:
σ = 1.5 cm needs ≈ 35, σ = 2.5 cm needs ≈ 96. σ is not known yet, so estimate it from the
first participants and resize. Captures of one person are not independent; bootstrapping
over participants keeps the CI honest. Acceptance
thresholds (e.g. |bias| ≤ 1 cm, P95 ≤ 3 cm) are a product decision and not set by this
audit.

---

## 10 — Follow-up (2026-12-14): origin of the 6 cm offset, and a real-frame check

### 10.1 Origin of `HEAD_CENTRE_BEHIND_FACE_M = 0.06`

The constant was ported unchanged from `Desktop/demo-outfit/zed-sidecar/body.py:70`. That
folder is **untracked** in the demo-outfit git repository (`git status`: `?? zed-sidecar/`;
the repository has one commit, which does not contain it), so there is no history. Neither
its README nor any code comment gives a measurement or a reference for 0.06. **Conclusion:
an undocumented design assumption, never calibrated as far as the evidence shows.**

### 10.2 Real ZED frames re-measured offline

Data: `demo-outfit/zed-sidecar/dump/*.npz`, 62 frames saved 2026-10-22 in six bursts
(point cloud, upright landmarks and masks, floor). The intrinsics (fx 520.43, cx 655.23,
cy 357.60) match unit 35357311, the camera attached today; level mount (rotate 0); camera
1.12 m above the fitted floor. **The person's true height was not recorded**, so this data
can compare estimators but not measure accuracy. Only numbers were computed; no image was
viewed. Script: `zed-height/audit/dump_head_analysis.py <dump folder>` (run from
`zed-height/` with `PYTHONIOENCODING=utf-8`), which calls today's production
`measure_person`. All 62 frames were measured.

Definitions: F = the production head region (crown → shoulder line, 02 §5.3); face band =
body-mask pixels between the eye row and the mouth row, horizontally spanning the
eye/mouth landmarks; ear patch = 9×9 px around each ear landmark;
k = (H_crown − d)/z_head.

| Burst | Frames | Median height | Distance | k | F − face | Ears − face | Δh if z_head = face + 6 cm | Δh if z_head = ears |
|---|---|---|---|---|---|---|---|---|
| 1444 | 2 | 177.0 | 1.73 | +0.37 | +3.1 cm | +1.2 cm | −1.18 cm | −2.89 cm |
| 1459 | 16 | 179.4 | 1.41 | +0.45 | +3.2 | +2.0 | −1.42 | −3.31 |
| 1500 | 14 | 179.0 | 1.41 | +0.45 | +2.8 | +1.3 | −1.21 | −3.41 |
| 1722 | 3 | 178.5 | 1.16 | +0.53 | +2.2 | +0.2 | −1.15 | −4.28 |
| 1723 | 22 | 179.1 | 1.00 | +0.61 | +2.8 | +1.5 | −1.63 | −4.36 |
| 1724 | 5 | 179.2 | 1.12 | +0.54 | +3.4 | +1.7 | −1.86 | −4.09 |

Per frame: F − face p10/p50/p90 = 1.6 / 3.0 / 4.2 cm (MAD 0.5); height p10/p50/p90 =
176.0 / 179.1 / 180.0 cm. Height vs k over all frames: slope −5.9 cm per unit k, r = −0.24.

### 10.3 What this establishes

1. **The production region adds a stable ≈ 3 cm behind the face band** (hair, neck and
   trapezius pull the median back). The effective rule is therefore ≈ face + 9 cm, not
   face + 6 cm. Confirmed on real data, for this one session.
2. **The region definition alone moves reported height by 1.2–1.9 cm** at these
   elevations (k 0.37–0.61), and the shift scales with k, so it would change with camera
   height. Which definition is closer to the truth is **UNKNOWN**; that needs stadiometer
   ground truth (08).
3. **Ear depth is not a usable anchor.** It reads only 0.2–2.0 cm behind the face, far
   less than the anatomical ear-to-face distance. Stereo depth at the head's lateral
   silhouette appears pulled toward the face. Replacing the head-depth rule with ear
   depth would lower this person's reported height by 3–4 cm, for the wrong reason.
4. **This data does not support H1's "head placed too far" direction**: within it, height
   falls slightly with k (r = −0.24). It cannot refute H1 either. k varied only through
   distance (one camera height), so distance effects are confounded, and the true height
   is unknown. The camera-height experiment (08 Block A) remains the deciding test.

### 10.4 Consequence for the plan

- Do not replace the 6 cm with an ear-based or face-only rule on anatomical grounds; both
  move the result by 1–4 cm with no ground truth to say which is right.
- The head-depth offset should be **fitted from stadiometer data** in Block A: with
  k varied by camera height, the regression slope β₁ (08 §7) is the correction to z_head
  directly.
- Record the face-band depth alongside z_head in the proposed diagnostics (06 §4). This
  run shows it is cheap and stable (MAD 0.5 cm).
