/**
 * Customer-display camera guide — what the second screen shows while a 제주
 * kiosk's visitor is being photographed (`camera` / `countdown` modes). 제주
 * ONLY since 2026-08-26: it briefly ran fleet-wide (with the 손동작 게이트),
 * but the other venues went back to their own legacy screen and an ungated
 * countdown — see the camera branch in CustomerDisplay.
 *
 * ★ ONE OVERLAY IMAGE: the designer shipped the whole guide as a single
 * transparent PNG (repo root icons/"Frame 2085667212.png", 2155×3739) —
 * the frosted header plate with its title, the no-glasses line, the open-palm
 * chip, the glowing 손 icon and the footprint arc.
 * It is stretched over the full-screen camera feed exactly as delivered,
 * which also means the copy on it is KOREAN ONLY.
 *
 * ── The live countdown ────────────────────────────────────────────────
 * The design bakes "'10'" into the title, but the number must count. The
 * shipped copy of the image (assets/icons/jeju/capture-guide.png) has the two
 * DIGITS patched out — the 459…594×120…215 ink filled with the header plate's
 * own rgba(112,117,129,.7) — leaving the baked quotes standing, and `.count`
 * renders the live number into that slot. Quotes stay baked so a one-digit
 * count simply centres between them, the way a re-typeset title could not.
 * If the designer re-exports the overlay, re-run the patch (the numbers live
 * in the CSS comment above `.count`).
 */
import type { RefObject } from 'react';
import { PHOTO_COUNTDOWN_SECONDS } from '@shared/constants/photoOptions';
import type { PhotoGestureGate } from '@shared/types/photo';
import type { StandCheck } from '@renderer/lib/standPosition';
import { jejuIconUrl } from '@renderer/assets/icons/jeju';
import { pick } from '@renderer/lib/i18n';
import type { Lang } from '@renderer/lib/i18n';
import styles from './JejuCameraGuide.module.css';

interface Props {
  videoRef: RefObject<HTMLVideoElement | null>;
  lang: Lang;
  /** Live seconds remaining, or null before the count starts. */
  countdown: number | null;
  /**
   * The venue's camera mount rotation (kioskLocations.cameraRotation) — 90 on
   * the 제주 kiosks, whose cameras are mounted sideways. Must be the SAME value
   * useKioskCamera captures with, or the preview and the photo disagree.
   */
  rotation: 0 | 90 | 180 | 270;
  /** 손동작 게이트 — armed at every location. See PhotoGestureGate. */
  gestureGate: PhotoGestureGate;
  /**
   * Hand detection could not start (no model, no GPU delegate, a camera the
   * landmarker cannot read). The countdown will start by itself.
   */
  detectionUnavailable: boolean;
  /**
   * Where the visitor stands relative to the footprint arc (useStandPosition).
   * Null = the pose model has not answered (or cannot) — no brackets are drawn.
   */
  standCheck: StandCheck | null;
  /** A click on the 손 icon — start the countdown, as an open palm would. */
  onHandClick: () => void;
}

const PAUSED = {
  ko: '일시정지',
  en: 'Paused',
  ja: '一時停止',
  zh: '已暂停',
  vi: 'Tạm dừng',
  th: 'หยุดชั่วคราว',
  ru: 'Пауза',
  id: 'Dijeda',
};

/** Detection is down — the fallback timer will start the count on its own. */
const AUTO_START = {
  ko: '잠시 후 촬영이 자동으로 시작됩니다.',
  en: 'The photo will start automatically in a moment.',
  ja: 'まもなく自動で撮影が始まります。',
  zh: '稍后将自动开始拍摄。',
  vi: 'Ảnh sẽ được chụp tự động sau giây lát.',
  th: 'ระบบจะเริ่มถ่ายภาพอัตโนมัติในอีกสักครู่',
  ru: 'Съёмка начнётся автоматически через несколько секунд.',
  id: 'Pemotretan akan dimulai otomatis sebentar lagi.',
};

/** One line per problem, naming the single next move. Arrows match the mirror. */
const STAND_HINT: Record<Exclude<StandCheck, 'ok'>, Partial<Record<Lang, string>>> = {
  none: {
    ko: '발자국 위에 서 주세요',
    en: 'Please stand on the footprints',
    ja: '足あとの上に立ってください',
    zh: '请站在脚印上',
    vi: 'Vui lòng đứng lên dấu chân',
    th: 'กรุณายืนบนรอยเท้า',
    ru: 'Встаньте на следы',
    id: 'Silakan berdiri di atas jejak kaki',
  },
  tooClose: {
    ko: '한 걸음 뒤로 물러나 주세요',
    en: 'Please take a step back',
    ja: '一歩下がってください',
    zh: '请向后退一步',
    vi: 'Vui lòng lùi lại một bước',
    th: 'กรุณาถอยหลังหนึ่งก้าว',
    ru: 'Сделайте шаг назад',
    id: 'Silakan mundur satu langkah',
  },
  tooFar: {
    ko: '한 걸음 앞으로 와 주세요',
    en: 'Please step forward',
    ja: '一歩前に出てください',
    zh: '请向前走一步',
    vi: 'Vui lòng tiến lên một bước',
    th: 'กรุณาก้าวมาข้างหน้า',
    ru: 'Сделайте шаг вперёд',
    id: 'Silakan maju satu langkah',
  },
  moveRight: {
    ko: '오른쪽으로 조금 이동해 주세요 →',
    en: 'Move a little to the right →',
    ja: '少し右へ移動してください →',
    zh: '请稍微向右移动 →',
    vi: 'Dịch sang phải một chút →',
    th: 'ขยับไปทางขวาเล็กน้อย →',
    ru: 'Немного вправо →',
    id: 'Geser sedikit ke kanan →',
  },
  moveLeft: {
    ko: '← 왼쪽으로 조금 이동해 주세요',
    en: '← Move a little to the left',
    ja: '← 少し左へ移動してください',
    zh: '← 请稍微向左移动',
    vi: '← Dịch sang trái một chút',
    th: '← ขยับไปทางซ้ายเล็กน้อย',
    ru: '← Немного влево',
    id: '← Geser sedikit ke kiri',
  },
  faceAway: {
    ko: '카메라를 바라봐 주세요',
    en: 'Please look at the camera',
    ja: 'カメラを見てください',
    zh: '请看向摄像头',
    vi: 'Vui lòng nhìn vào camera',
    th: 'กรุณามองกล้อง',
    ru: 'Посмотрите в камеру',
    id: 'Silakan lihat ke kamera',
  },
};

const STAND_OK = {
  ko: '좋아요! 그 자리 그대로 있어 주세요',
  en: 'Perfect! Stay right there',
  ja: 'いいですね！そのままでいてください',
  zh: '很好！请保持不动',
  vi: 'Tuyệt! Hãy giữ nguyên vị trí',
  th: 'เยี่ยม! อยู่ตรงนั้นเลย',
  ru: 'Отлично! Оставайтесь на месте',
  id: 'Bagus! Tetap di posisi itu',
};

export function JejuCameraGuide({
  videoRef,
  lang,
  countdown,
  rotation,
  gestureGate,
  detectionUnavailable,
  standCheck,
  onHandClick,
}: Props): JSX.Element {
  // Before the count starts the design shows the full duration, not a blank.
  const seconds = countdown ?? PHOTO_COUNTDOWN_SECONDS;
  const held = gestureGate === 'held';
  const overlay = jejuIconUrl('capture-guide');
  /** Sideways-mounted camera → the feed box is sized swapped; see .feedRotated. */
  const sideways = rotation === 90 || rotation === 270;

  return (
    <div className={styles.root}>
      {/* Full-bleed feed. The transform composes screen-space outside-in:
          centre (for the swapped-size rotated box) → mirror (the camera faces
          the visitor, so without the flip "raise your hand" points them the
          wrong way) → the mount rotation that stands the sideways sensor frame
          upright (`rotation` — also applied to the captured JPEG in
          useKioskCamera, so what the AR API gets matches what was on glass). */}
      <video
        ref={videoRef}
        className={`${styles.feed} ${sideways ? styles.feedRotated : ''}`}
        style={{
          transform: `${sideways ? 'translate(-50%, -50%) ' : ''}scaleX(-1) rotate(${rotation}deg)`,
        }}
        muted
        playsInline
      />

      {/* The entire guide, exactly as the designer shipped it. Never mirrored —
          it is guidance, not part of the picture. */}
      {overlay && <img src={overlay} alt="" className={styles.overlay} draggable={false} />}

      {/* Footprint arc, warning state: a red copy of the overlay's own arc,
          cut from the overlay PNG by its alpha (mask) and clipped to the arc
          band, laid over the original. In place → it fades out and the arc is
          back to its designed colour. */}
      {overlay && (
        <div
          className={`${styles.arcWarn} ${standCheck && standCheck !== 'ok' ? styles.arcWarnOn : ''}`}
          style={{ maskImage: `url("${overlay}")`, WebkitMaskImage: `url("${overlay}")` }}
          aria-hidden="true"
        />
      )}

      {/* Placement brackets — the two TOP corners only (the arc carries the
          bottom). Green when the visitor is in place, red when not. */}
      {standCheck && (
        <div
          className={`${styles.standFrame} ${standCheck === 'ok' ? styles.standOk : styles.standBad}`}
          data-stand={standCheck}
          aria-hidden="true"
        >
          <span className={`${styles.corner} ${styles.cornerTL}`} />
          <span className={`${styles.corner} ${styles.cornerTR}`} />
        </div>
      )}

      {/* The hint shares the badges' slot under the header, so it yields to
          them: a pause or the auto-start notice is the more urgent message. */}
      {standCheck && !held && !detectionUnavailable && (
        <p className={`${styles.standHint} ${standCheck === 'ok' ? styles.standHintOk : ''}`}>
          {standCheck === 'ok' ? pick(STAND_OK, lang) : pick(STAND_HINT[standCheck], lang)}
        </p>
      )}

      {/* Invisible hit area over the overlay's baked 손 icon. A click starts the
          10 seconds the way an open palm does — it never skips them. */}
      <button
        type="button"
        className={styles.handHit}
        onClick={onHandClick}
        aria-label="start countdown"
      />

      {/* The live numeral, in the slot patched out of the overlay. Held: it
          dims — a full-brightness number that has stopped moving reads as a
          crashed kiosk; this reads as the deliberate pause it is. */}
      <p className={`${styles.count} ${held ? styles.countHeld : ''}`}>{seconds}</p>

      {detectionUnavailable && <p className={styles.autoStart}>{pick(AUTO_START, lang)}</p>}

      {/* Over the feed, where the visitor is already looking at themselves. */}
      {held && (
        <div className={styles.pausedBadge}>
          <span className={styles.pausedBars} aria-hidden="true" />
          {pick(PAUSED, lang)}
        </div>
      )}
    </div>
  );
}
