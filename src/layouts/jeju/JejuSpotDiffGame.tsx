/**
 * 제주공항 (W008) 틀린그림찾기 — the waiting game played on the touch screen
 * while the AR 한복 photo generates. Figma 6258:78631.
 *
 * ── Why this screen exists ────────────────────────────────────────────
 * `photo.handlers.ts` holds the AI result for a minimum of 60s
 * (`GENERATING_MIN_MS`) so the customer display's countdown can run out. Until
 * now the touch screen spent that whole minute showing a static camera-direction
 * popup. This fills it with something to do. The frame draws it as step ③ of
 * the AR flow, after ① 의상 선택 and ② 배경 테마 in JejuHanbokSelect.
 *
 * ── The one rule that shapes everything here ──────────────────────────
 * The game OUTLIVES the AI wait when it needs to. The 60s hold is a MINIMUM,
 * not a deadline: if the photo is ready while the visitor is still hunting, the
 * result waits for them, not the other way round. The component never cuts a
 * round short on `aiReady`.
 *
 * The other half of that rule is what happens when the visitor is FASTER than
 * the photo — the common case, since a good player clears a board in ~30s
 * against a 60s floor. Ending there used to drop them straight onto a spinner.
 * Now the round ends into a choice: 한 판 더 (next prefetched board, fresh
 * lives and clock) or 그냥 기다릴게요 (the spinner, deliberately). The choice is
 * only offered while the photo is NOT ready — once it is, the photo is what
 * they came for and another round would just stall it.
 *
 * So `aiReady` decides three things and none of them is "stop playing":
 * which copy the card shows, whether the replay offer appears, and when the
 * screen is finally handed to the result. Handing over is `handOver()`, which
 * is idempotent and deliberately NOT called when a round merely ends.
 *
 * Monitor 2 is held on its waiting screen for the same reason, via
 * `photo.setDeferResultDisplay` — see PhotoWorkflowService. Without it the big
 * screen would show the finished photo while the visitor is still playing for
 * it, which spoils both the game and the reveal.
 *
 * ── Where this departs from the frame, and why ────────────────────────
 * The frame is one static state: it has no lives, clock, hint or exit, because
 * it isn't drawing a game in progress. Those live in the empty band under the
 * pictures and at the two ends of the progress line — see the CSS header.
 *
 * ── ♿ 베리어프리 (Figma 6980:17652) ─────────────────────
 * The ♿ control on the left rail now has a layout to switch to. It was drawn
 * and wired here from the start, but only ever chose its own icon — pressing it
 * toggled the store and left this screen on the standing layout, which is the
 * one thing a low-reach visitor could not use.
 *
 * The frame is the fleet's banner variant: mode bar at y0, the 573 promo moved
 * from the foot to flush under it, the header under the banner, and the body
 * dropped into reach. All of it lives in the CSS's `.rootLowReach` block; what
 * the markup decides is only that the bar exists. The left rail does NOT move —
 * the frame keeps it at y2163, where it already was.
 *
 * ── Nothing here may throw the photo away ─────────────────────────────
 * Two departures from every other 제주 page, both the same rule: while the AI is
 * working, this screen has no destructive exit.
 *
 *  - The banner is drawn as the frame has it but is NOT tappable.
 *  - 홈/뒤로 are dimmed and inert until `aiReady` — see `navLocked`.
 *
 * A tap on either runs the photo reset, and the photo it discards is one the
 * visitor has already posed for and the AI is already generating. Everywhere
 * else backing out costs nothing; here it costs the thing they came for.
 * `NAV_LOCK_MAX_MS` makes sure the lock can never outlive its own reason.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { Lightbulb, Heart, Timer } from 'lucide-react';
import type { SpotDiffRound, SpotDiffSpot } from '@shared/types/spotDiff';
import { pick, useLang, type Lang } from '@renderer/lib/i18n';
import { hasLoc, sheetText, tExact } from '@renderer/lib/loc';
import { trackEvent } from '@renderer/lib/analytics';
import { useKioskStore } from '@renderer/store/kioskStore';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { usePhotoChrome } from '../photo/photoChrome';
import { modeBarVars } from './lowReach';
import { JejuBgMotion } from './JejuBgMotion';
import styles from './JejuSpotDiffGame.module.css';
import { VoiceToggle } from './voice/VoiceToggle';

/**
 * The ♿ bar's copy. Sheet-first (`BarrierFree_Title`) with this as the
 * fallback, exactly as JejuHanbokSelect does it — the same one string on every
 * 제주 low-reach screen, so it must not drift between them.
 */
const BARRIER_FREE: Partial<Record<Lang, string>> = {
  ko: '지금은 배리어프리 모드입니다.',
  en: 'Currently in Barrier-Free Mode.',
  ja: '現在はバリアフリーモードです。',
  zh: '现在是无障碍模式。',
  vi: 'Hiện tại là chế độ không rào cản.',
  th: 'ขณะนี้อยู่ในโหมดไร้อุปสรรค',
  ru: 'В настоящее время используется безбарьерный режим.',
  id: 'Saat ini dalam mode bebas hambatan.',
};

/** Wrong taps allowed before the round is lost. */
const MAX_LIVES = 5;
/**
 * How many differences the visitor has to find to win — the frame's "1/5".
 *
 * ★ A puzzle normally ships ~10 diffs and EVERY one stays a valid target — the
 * player just needs any five. That is what keeps a repeated puzzle interesting:
 * the five they happen to find differ each time, so the same picture plays like
 * a new board. Do not "select five and ignore the rest" — that throws the
 * variety away and makes a real difference read as a wrong tap.
 */
const SPOT_TARGET = 5;
/**
 * Game clock. Longer than the 60s AI hold on purpose — a game that always ended
 * first would never actually be the thing the visitor is waiting on, and the
 * screen would just go back to staring at a spinner.
 */
const GAME_SECONDS = 90;
/** Free hints per round. */
const MAX_HINTS = 1;
/** How long a hint ring stays up. */
const HINT_MS = 3000;
/** How long the ✕ stays on a wrong tap. */
const MISS_MS = 700;
/** Beat between the win/lose overlay and handing over to the result screen. */
const OUTCOME_HOLD_MS = 3200;
/**
 * Nobody has touched the 다시 하기 / 기다리기 card for this long AND the photo is
 * ready → the visitor has walked off, so let the result through rather than
 * parking the kiosk on the card. Applies ONLY once a round is over — see the
 * effect for why a round in play is deliberately exempt.
 */
const IDLE_RELEASE_MS = 20_000;
/**
 * Hard ceiling on the 홈/뒤로 lock — see `navLocked`.
 *
 * The lock is normally released by `aiReady`, which lands right after the 60s
 * floor in the common case. This bounds the case where it never lands at all: a
 * generation that neither finishes nor errors leaves `aiReady` false forever,
 * and without a ceiling the visitor is sealed on this screen with no way out.
 *
 * The global 3-minute inactivity reset is NOT that way out — it re-arms on every
 * touch, so someone jabbing the dead 홈 button (or still playing) keeps it from
 * ever firing. The escape has to be time-since-arrival, and it has to be here.
 *
 * Comfortably past the 60s `GENERATING_MIN_MS` hold in photo.handlers.ts, so it
 * never cuts the intended lock short — it only ends a lock that has stopped
 * making sense.
 */
const NAV_LOCK_MAX_MS = 90_000;
/** Step number in the AR flow, as the frame draws it. */
const STEP_NUMBER = '3';

/**
 * 'waiting' is a round that ENDED and whose player chose to sit it out rather
 * than replay. It is separate from 'won'/'lost' so the card can drop the choice
 * and show a plain spinner, and separate from 'skipped' because 'skipped' hands
 * the screen over immediately.
 */
type Outcome = 'playing' | 'won' | 'lost' | 'waiting' | 'skipped';

/** ③ heading — the frame's own wording. */
const STEP_TITLE = {
  ko: '잠시만 기다려주세요!',
  en: 'Just a moment, please!',
  ja: '少々お待ちください！',
  zh: '请稍等片刻！',
  vi: 'Vui lòng đợi một chút!',
  th: 'กรุณารอสักครู่!',
  ru: 'Пожалуйста, подождите!',
  id: 'Mohon tunggu sebentar!',
};

const PROMPT = {
  ko: '기다리는 동안 틀린 그림을 찾아보세요!',
  en: 'Spot the differences while you wait!',
  ja: 'お待ちの間に間違い探しをどうぞ！',
  zh: '等待时来找不同吧！',
  vi: 'Hãy tìm điểm khác biệt trong lúc chờ!',
  th: 'มาหาจุดต่างระหว่างรอกันเถอะ!',
  ru: 'Найдите отличия, пока ждёте!',
  id: 'Cari perbedaannya sambil menunggu!',
};

const HINT = {
  ko: '힌트',
  en: 'Hint',
  ja: 'ヒント',
  zh: '提示',
  vi: 'Gợi ý',
  th: 'คำใบ้',
  ru: 'Подсказка',
  id: 'Petunjuk',
};

const SKIP = {
  ko: '결과 보기',
  en: 'See my photo',
  ja: '結果を見る',
  zh: '查看结果',
  vi: 'Xem kết quả',
  th: 'ดูผลลัพธ์',
  ru: 'Посмотреть результат',
  id: 'Lihat hasil',
};

const WON = {
  ko: '다 찾았어요!',
  en: 'You found them all!',
  ja: '全部見つけました！',
  zh: '全部找到了！',
  vi: 'Bạn đã tìm hết!',
  th: 'พบครบทุกจุดแล้ว!',
  ru: 'Вы нашли все!',
  id: 'Semua ketemu!',
};

const LOST = {
  ko: '아쉬워요!',
  en: 'So close!',
  ja: '惜しかったです！',
  zh: '差一点！',
  vi: 'Tiếc quá!',
  th: 'เกือบแล้ว!',
  ru: 'Почти получилось!',
  id: 'Sayang sekali!',
};

const SCORE = {
  ko: '개를 찾았어요',
  en: 'found',
  ja: '個見つけました',
  zh: '处不同',
  vi: 'điểm khác biệt',
  th: 'จุด',
  ru: 'отличий',
  id: 'perbedaan',
};

const WRAPPING_UP = {
  ko: 'AI 사진을 마무리하고 있어요',
  en: 'Finishing your AI photo…',
  ja: 'AI写真を仕上げています',
  zh: '正在完成您的AI照片',
  vi: 'Đang hoàn thiện ảnh AI của bạn',
  th: 'กำลังสร้างภาพ AI ของคุณ',
  ru: 'Завершаем ваше ИИ-фото',
  id: 'Menyelesaikan foto AI Anda',
};

/** Hub only — the round-end card's way to the photo, now that nothing hands over by itself. */
const SEE_PHOTO = {
  ko: '사진 보기',
  en: 'See my photo',
  ja: '写真を見る',
  zh: '查看照片',
  vi: 'Xem ảnh',
  th: 'ดูภาพ',
  ru: 'Смотреть фото',
  id: 'Lihat foto',
};

const READY = {
  ko: '사진이 완성됐어요!',
  en: 'Your photo is ready!',
  ja: '写真が完成しました！',
  zh: '照片已完成！',
  vi: 'Ảnh của bạn đã xong!',
  th: 'ภาพของคุณพร้อมแล้ว!',
  ru: 'Ваше фото готово!',
  id: 'Foto Anda siap!',
};

const PLAY_AGAIN = {
  ko: '한 판 더!',
  en: 'Play again',
  ja: 'もう一回！',
  zh: '再玩一次！',
  vi: 'Chơi lại!',
  th: 'เล่นอีกครั้ง!',
  ru: 'Ещё раз!',
  id: 'Main lagi!',
};

const JUST_WAIT = {
  ko: '그냥 기다릴게요',
  en: "I'll just wait",
  ja: '待ちます',
  zh: '我等一下',
  vi: 'Tôi sẽ đợi',
  th: 'ขอรอก่อน',
  ru: 'Просто подожду',
  id: 'Saya tunggu saja',
};

/** Hub only — replaces 그냥 기다릴게요 when there are other games to go back to. */
const OTHER_GAMES = {
  ko: '다른 게임',
  en: 'Back to Games',
  ja: '他のゲーム',
  zh: '其他游戏',
  vi: 'Trò chơi khác',
  th: 'เกมอื่น',
  ru: 'Другие игры',
  id: 'Gim lain',
};

/** Shown with the choice, so the offer doesn't read as "your photo failed". */
const STILL_MAKING = {
  ko: 'AI가 아직 사진을 만들고 있어요',
  en: 'The AI is still making your photo',
  ja: 'AIはまだ写真を作っています',
  zh: 'AI还在生成您的照片',
  vi: 'AI vẫn đang tạo ảnh của bạn',
  th: 'AI ยังสร้างภาพของคุณอยู่',
  ru: 'ИИ ещё создаёт ваше фото',
  id: 'AI masih membuat foto Anda',
};

const LOADING = {
  ko: '게임을 불러오는 중…',
  en: 'Loading the game…',
  ja: 'ゲームを読み込み中…',
  zh: '正在加载游戏…',
  vi: 'Đang tải trò chơi…',
  th: 'กำลังโหลดเกม…',
  ru: 'Загрузка игры…',
  id: 'Memuat permainan…',
};

/**
 * Sheet rows for the copy above, first match wins. The 인사동 / 오산 / 화성
 * Localization tabs carry the Photo_Game_* / Photo_popup_* family (화성's since
 * the 2026-10-19 rebuild); 제주's has none of these keys, so it keeps the
 * authored copy. Photo_WaitTitle / Photo_WaitPrompt stay first for any sheet
 * that adds them.
 */
const SHEET_KEYS = {
  stepTitle: ['Photo_WaitTitle', 'Photo_Wait'],
  prompt: ['Photo_WaitPrompt', 'Photo_Game_1_Play_desc1'],
  hint: ['Photo_Game_1_show_hint'],
  skip: ['Photo_Game_show_result'],
  won: ['Photo_Game_popup_title_success'],
  lost: ['Photo_Game_popup_title_failed'],
  score: ['Photo_Game_popup_desc_result'],
  ready: ['Photo_popup_title_Complete'],
  seePhoto: ['Photo_Game_popup_button2'],
  playAgain: ['Photo_Game_popup_button3'],
  otherGames: ['Photo_Game_popup_button4'],
} as const;

/** The first of `keys` this kiosk's sheet carries, else the authored copy. */
function sheetFirst(keys: readonly string[], lang: Lang, authored: Partial<Record<Lang, string>>): string {
  const key = keys.find(hasLoc);
  return key ? sheetText(key, lang, authored) : pick(authored, lang);
}

interface Props {
  /**
   * The boards for this session, already picked and their images decoded, from
   * `useSpotDiffRounds`. Passed in rather than fetched here so the network work
   * happens at session start instead of during the AI wait — including the
   * replay boards, which is why this is a list. Empty only while the prefetch is
   * in flight (or after it failed): the board shows its loading line and, on
   * failure, the workflow moves on without a game.
   */
  rounds: SpotDiffRound[];
  /** True once the AI result has landed (workflow phase === 'result'). */
  aiReady: boolean;
  /** The game is over — the workflow may show the result as soon as it has one. */
  onFinish: () => void;
  /** Home button in the header (abandons the photo session, as elsewhere). */
  onHome: () => void;
  /**
   * Present when this board is hosted inside the 제주 게임 hub (see
   * games/JejuWaitingGames) — "leave this game for the card menu".
   *
   * Its presence changes exactly one rule: the 홈/뒤로 lock below is dropped.
   * The lock exists because leaving THIS screen ran the photo reset; when the
   * header instead goes back to a menu, leaving costs nothing and locking the
   * visitor in would only trap them in a game they did not want.
   *
   * Absent (the original direct-render path), everything behaves exactly as it
   * always did.
   */
  onExit?: () => void;
  /**
   * Bank this round's score into the session's JEJU POINTS. Hub-only; the
   * standalone path scores nothing because there is nowhere to show it.
   */
  onAward?: (points: number) => void;
}

/** JEJU POINTS per difference found — same scale as the hub's other games. */
const POINTS_PER_SPOT = 100;

/** Distance test in NORMALIZED image space — see the note in shared/types/spotDiff. */
function hitSpot(spots: SpotDiffSpot[], found: Set<string>, x: number, y: number, aspect: number):
  | { spot: SpotDiffSpot; alreadyFound: boolean }
  | null {
  let best: { spot: SpotDiffSpot; d: number; already: boolean } | null = null;
  for (const spot of spots) {
    // y is a fraction of HEIGHT while r is a fraction of WIDTH, so the vertical
    // delta has to be converted into width-units before the two are compared —
    // otherwise the hit area is an ellipse and tall images play unfairly.
    const dx = x - spot.x;
    const dy = (y - spot.y) / aspect;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > spot.r) continue;
    const already = found.has(spot.id);
    // An UNFOUND difference beats an already-found one no matter which centre is
    // nearer. Two hit circles can overlap — nothing stops the CMS from placing
    // them that way — and picking purely by distance would let a found spot
    // shadow its neighbour, leaving a difference that can never be claimed.
    const better =
      best === null || (best.already && !already) || (best.already === already && d < best.d);
    if (better) best = { spot, d, already };
  }
  if (!best) return null;
  return { spot: best.spot, alreadyFound: best.already };
}

export function JejuSpotDiffGame({
  rounds,
  aiReady,
  onFinish,
  onHome,
  onExit,
  onAward,
}: Props): JSX.Element {
  const lang = useLang();
  const kioskId = useKioskStore((s) => s.config.kioskId);
  const { icon, Header, photoTitle, banner, isOsan, isLotte, railOnStyle } = usePhotoChrome();
  /* The rail's ♿ control — see the rail markup for what it does and does not
     affect on this screen. */
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const toggleLowReach = useAccessibilityStore((s) => s.toggleLowReach);
  const accessibilityIcon =
    (lowReach ? icon('ico-accessibility-on') : undefined) ?? icon('ico-accessibility');
  const pageBg = icon('bg-page') || icon('bg');

  /** Which board of `rounds` is in play; a replay advances it. */
  const [roundIdx, setRoundIdx] = useState(0);
  const [found, setFound] = useState<Set<string>>(() => new Set());
  const [misses, setMisses] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(GAME_SECONDS);
  const [outcome, setOutcome] = useState<Outcome>('playing');
  const [hintsUsed, setHintsUsed] = useState(0);
  const [hintSpotId, setHintSpotId] = useState<string | null>(null);
  /** Transient ✕ for a wrong tap: normalized position + which panel was hit. */
  const [missMark, setMissMark] = useState<{ x: number; y: number; panel: number; key: number } | null>(null);

  /**
   * The 홈/뒤로 lock's escape hatch — flips true NAV_LOCK_MAX_MS after arrival
   * and never back. See the constant for why a ceiling is not optional.
   */
  const [navLockExpired, setNavLockExpired] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setNavLockExpired(true), NAV_LOCK_MAX_MS);
    return () => clearTimeout(id);
  }, []);

  /**
   * 홈/뒤로 are dead until the photo is ready.
   *
   * Leaving THIS screen is not like leaving any other: `onHome` runs the photo
   * reset, and the photo it throws away is one the AI is already being paid to
   * generate and the visitor has already posed for. Every other 제주 page can be
   * backed out of at no cost; this one cannot, so for the ~60s it takes, it
   * isn't offered.
   *
   * Released by `aiReady` rather than by a 60s timer, because the 60s
   * (GENERATING_MIN_MS) is a FLOOR, not the finish: unlocking on the clock while
   * the photo is still 10 seconds out would hand back an exit precisely when
   * leaving is still destructive. `navLockExpired` bounds the wait either way.
   */
  // Hosted in the game hub, 홈/뒤로 lead to the card menu, not out of the photo
  // session — nothing destructive to guard, so no lock. See the `onExit` prop.
  const navLocked = onExit ? false : !aiReady && !navLockExpired;

  /**
   * onFinish must fire exactly once. Note this guards the HAND-OVER, not the end
   * of a round — a round can end and be replayed any number of times before the
   * workflow is finally handed the screen.
   */
  const handedOverRef = useRef(false);
  const lastTouchRef = useRef(Date.now());

  // Wraps: a one-puzzle CMS replays the same board, which still plays
  // differently because winning takes any five of its ~10 differences.
  const round = rounds.length > 0 ? (rounds[roundIdx % rounds.length] as SpotDiffRound) : null;
  // A short puzzle can't demand five. Any diff counts, so the target is simply
  // capped by how many the round actually carries.
  const target = Math.min(SPOT_TARGET, round?.spots.length ?? SPOT_TARGET);
  const livesLeft = Math.max(0, MAX_LIVES - misses);
  const playing = outcome === 'playing' && round !== null;

  /**
   * End the current round. The functional update is the guard: timer, taps, skip
   * and the idle sweep all race for this, and only a round still in play can be
   * ended — otherwise a timer tick could overwrite a win with a loss.
   */
  const finish = useCallback((result: Outcome) => {
    setOutcome((prev) => (prev === 'playing' ? result : prev));
  }, []);

  /** Give the screen to the workflow. Idempotent across replays. */
  const handOver = useCallback(() => {
    if (handedOverRef.current) return;
    handedOverRef.current = true;
    onFinish();
  }, [onFinish]);

  /** 다시 하기 — next board, everything else back to a fresh round. */
  const playAgain = useCallback(() => {
    lastTouchRef.current = Date.now();
    setRoundIdx((i) => i + 1);
    setFound(new Set());
    setMisses(0);
    setSecondsLeft(GAME_SECONDS);
    setHintsUsed(0);
    setHintSpotId(null);
    setMissMark(null);
    setOutcome('playing');
  }, []);

  // The prefetch never produced a round (endpoint down AND no cache, or it
  // failed outright). That costs the GAME, not the photo — let the workflow
  // carry on rather than trapping the visitor on a dead board. Held off a few
  // seconds so a merely-slow prefetch still gets to show a game.
  useEffect(() => {
    if (round) return;
    const id = setTimeout(() => finish('skipped'), 4000);
    return () => clearTimeout(id);
  }, [round, finish]);

  // Nothing was ever prefetched — hand over rather than sit on a dead board.
  useEffect(() => {
    if (outcome === 'skipped' && rounds.length === 0) handOver();
  }, [outcome, rounds.length, handOver]);

  // ── Game clock ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          finish('lost');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [playing, finish]);

  // ── Abandoned kiosk rescue ────────────────────────────────────────────
  // Only armed once the photo is ready: before that there is nothing to release,
  // and cutting a quiet-but-present player short would be worse than waiting.
  // ★ Only while a round is OVER — never during play.
  //
  // Staring at two pictures without touching anything for 20s is not a visitor
  // who left, it is a visitor playing the game; ending their round there would
  // be the exact opposite of the point. A round in play needs no rescue anyway,
  // because the game clock already bounds it — it always reaches won/lost, and
  // this sweep then covers the card that follows.
  //
  // Hosted in the game hub, the host runs its own (longer) sweep and asks the
  // visitor before anything hands over — see JejuWaitingGames — so this one
  // stands down rather than ending a card the visitor is still reading.
  useEffect(() => {
    if (onExit) return;
    if (outcome === 'playing' || outcome === 'skipped' || !aiReady) return;
    const id = setInterval(() => {
      if (Date.now() - lastTouchRef.current >= IDLE_RELEASE_MS) handOver();
    }, 1000);
    return () => clearInterval(id);
  }, [outcome, aiReady, handOver, onExit]);

  // ── Hand over to the result screen ────────────────────────────────────
  // 결과 보기 / idle goes straight through. A finished round does NOT: while the
  // photo is still generating the visitor is offered 다시 하기, so handing over
  // then would yank the choice away and drop them on a spinner — the exact thing
  // this screen exists to avoid. Once the photo IS ready the outcome gets a beat
  // on screen and then the result takes over.
  useEffect(() => {
    if (outcome === 'playing') return;
    if (outcome === 'skipped') {
      handOver();
      return;
    }
    // Hosted: never. The round-end card offers 사진 보기 next to 한 판 더, and
    // the visitor decides — the photo taking the screen three seconds after a
    // round was the "it quits my game" complaint.
    if (!aiReady || onExit) return;
    const id = setTimeout(handOver, outcome === 'waiting' ? 0 : OUTCOME_HOLD_MS);
    return () => clearTimeout(id);
  }, [outcome, aiReady, handOver, onExit]);

  useEffect(() => {
    if (outcome === 'playing' || !round) return;
    // Hub only. Fired here rather than on the win so a round that ran out of
    // time still banks what the visitor actually found — `onAward` keeps the
    // best run, so a replay can improve it but never inflate it.
    onAward?.(found.size * POINTS_PER_SPOT);
    void trackEvent({
      name: 'button_clicked',
      payload: {
        screen: 'photo_spot_diff',
        outcome,
        found: found.size,
        target,
        // How many the puzzle offered, vs how many were needed — tells us
        // whether a puzzle is too hard long before anyone complains.
        available: round.spots.length,
        misses,
        secondsLeft,
        // Which attempt this was — 0 is the first board of the session.
        attempt: roundIdx,
        aiReady,
        roundId: round.id,
        placeholder: Boolean(round.placeholder),
        kioskId,
      },
    });
    // Once per round END. `roundIdx` is a dep so a replay's outcome is reported
    // too — without it the second board would be invisible in analytics.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outcome, roundIdx]);

  // ── Hint ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!hintSpotId) return;
    const id = setTimeout(() => setHintSpotId(null), HINT_MS);
    return () => clearTimeout(id);
  }, [hintSpotId]);

  useEffect(() => {
    if (!missMark) return;
    const id = setTimeout(() => setMissMark(null), MISS_MS);
    return () => clearTimeout(id);
  }, [missMark]);

  const takeHint = (): void => {
    lastTouchRef.current = Date.now();
    if (!playing || !round || hintsUsed >= MAX_HINTS) return;
    const remaining = round.spots.filter((s) => !found.has(s.id));
    if (remaining.length === 0) return;
    const pickSpot = remaining[Math.floor(Math.random() * remaining.length)];
    if (!pickSpot) return;
    setHintsUsed((n) => n + 1);
    setHintSpotId(pickSpot.id);
  };

  const handlePanelTap = (panel: number) => (event: ReactPointerEvent<HTMLDivElement>): void => {
    lastTouchRef.current = Date.now();
    if (!playing || !round) return;

    // Normalize against the RENDERED rect, so the artboard's CSS scale, the
    // plate size and the image's natural resolution all cancel out.
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;

    const hit = hitSpot(round.spots, found, x, y, round.aspect);

    // Re-tapping a difference already found is neither a hit nor a miss —
    // penalising it would punish the visitor for double-tapping their own win.
    if (hit?.alreadyFound) return;

    if (hit) {
      const next = new Set(found);
      next.add(hit.spot.id);
      setFound(next);
      if (hintSpotId === hit.spot.id) setHintSpotId(null);
      // Five of however many the puzzle carries — not all of them. See SPOT_TARGET.
      if (next.size >= target) finish('won');
      return;
    }

    setMissMark({ x, y, panel, key: Date.now() });
    setMisses((prev) => {
      const next = prev + 1;
      if (next >= MAX_LIVES) finish('lost');
      return next;
    });
  };

  /** One of the two grey plates, with the picture fitted inside it. Position is
   *  the row's business (see `.board`) — this only draws the plate. */
  const renderSlot = (panel: number, src: string | undefined): JSX.Element => (
    <div className={styles.slot}>
      {round && src ? (
        <div className={styles.panel} onPointerDown={handlePanelTap(panel)}>
          <img className={styles.panelImg} src={src} alt="" draggable={false} />

          {round.spots
            .filter((s) => found.has(s.id))
            .map((s) => (
              <span
                key={s.id}
                className={styles.foundRing}
                style={{
                  left: `${s.x * 100}%`,
                  top: `${s.y * 100}%`,
                  width: `${s.r * 2 * 100}%`,
                }}
              />
            ))}

          {hintSpotId &&
            round.spots
              .filter((s) => s.id === hintSpotId)
              .map((s) => (
                <span
                  key={`hint-${s.id}`}
                  className={styles.hintRing}
                  style={{
                    left: `${s.x * 100}%`,
                    top: `${s.y * 100}%`,
                    width: `${s.r * 2.4 * 100}%`,
                  }}
                />
              ))}

          {missMark?.panel === panel && (
            <span
              key={missMark.key}
              className={styles.missMark}
              style={{ left: `${missMark.x * 100}%`, top: `${missMark.y * 100}%` }}
            >
              ✕
            </span>
          )}

          {round.placeholder && <span className={styles.sampleTag}>샘플 이미지</span>}
        </div>
      ) : (
        <p className={styles.loading}>{pick(LOADING, lang)}</p>
      )}
    </div>
  );

  return (
    <div
      className={`${styles.root} ${lowReach ? styles.rootLowReach : ''}`}
      style={modeBarVars}
    >
      {/* `bg-page` is the illustrated 제주 plate 6258:78631 draws; `bg` is the
          BLANK #faf7f2 one the home screen uses. Both resolve and both are
          2160×3840, so asking for the wrong one loses the artwork silently —
          same slip as JejuHanbokSelect had. `bg` stays as the fallback. */}
      {pageBg && <img className={styles.bg} src={pageBg} alt="" draggable={false} />}
      {/* 제주's moving pieces are cut from 제주's bg-page; 롯데 has its own (still) bg-page. */}
      {icon('bg-page') && !isLotte && <JejuBgMotion />}

      {/* ♿ 6980:17652 — the bar the whole low-reach stack hangs off. The header
          follows it down through `--jeju-shift` (see .rootLowReach in the CSS);
          everything else is re-placed there against the frame's own y map. */}
      {lowReach && (
        <div className={styles.modeBar}>{sheetText('BarrierFree_Title', lang, BARRIER_FREE)}</div>
      )}

      {/* Same title as the AR 한복 steps before it: Localization_Jeju's
          Photo_HanbokTry, with the shared photo chrome's literal as fallback. */}
      <Header
        // OSAEK's game screens are titled AR 의상착장 (Figma 7878:43167 / 43190);
        // the sheet row wins when the operators have one, the Figma text otherwise.
        title={isOsan ? tExact('Photo_ArOutfitTitle', lang) || 'AR 의상착장' : tExact('Photo_HanbokTry', lang) || photoTitle}
        onHome={onExit ?? onHome}
        onBack={onExit ?? onHome}
        navDisabled={navLocked}
      />

      {/* ── Left rail: 홈 · 뒤로 · ♿ (6258:78631, x50/y2163) ──
          홈 and 뒤로 carry `navLocked` exactly as the header's pair does — while
          the photo is generating a tap there would discard it. Both the
          `disabled` attribute AND a nulled `onClick`: a disabled button
          dispatches no click at all, so the lock does not depend on anything
          sitting over the rail. (It briefly LOOKED like it did — `.board` was
          covering all three buttons until `.leftNav` got its z-index; see the
          CSS. That covered the ♿ toggle too, which is the one control here
          that is never locked, because it throws nothing away.)

          The toggle now reflows this screen — 6980:17652, see `.rootLowReach`.
          It used to only swap its own icon, which is what the 위드마켓 result
          still does. */}
      <div className={styles.leftNav}>
        <button
          type="button"
          className={`${styles.leftNavBtn} ${navLocked ? styles.leftNavBtnLocked : ''}`}
          onClick={navLocked ? undefined : (onExit ?? onHome)}
          disabled={navLocked}
          aria-label="홈으로"
        >
          {icon('home-btn') && <img src={icon('home-btn')} alt="" draggable={false} />}
        </button>
        <button
          type="button"
          className={`${styles.leftNavBtn} ${navLocked ? styles.leftNavBtnLocked : ''}`}
          onClick={navLocked ? undefined : (onExit ?? onHome)}
          disabled={navLocked}
          aria-label="뒤로"
        >
          {icon('back-arrow') && <img src={icon('back-arrow')} alt="" draggable={false} />}
        </button>
        {accessibilityIcon && (
          <button
            type="button"
            className={styles.leftNavBtn}
            style={lowReach ? railOnStyle : undefined}
            onClick={toggleLowReach}
            aria-label="저상 화면"
            aria-pressed={lowReach}
          >
            <img src={accessibilityIcon} alt="" draggable={false} />
          </button>
        )}
        <VoiceToggle className={styles.leftNavBtn} />
      </div>

      {/* ── ③ 잠시만 기다려주세요! ── */}
      <div className={styles.step}>
        <span className={styles.stepBadge}>{STEP_NUMBER}</span>
        <p className={styles.stepTitle}>{sheetFirst(SHEET_KEYS.stepTitle, lang, STEP_TITLE)}</p>
      </div>

      <p className={styles.prompt}>{sheetFirst(SHEET_KEYS.prompt, lang, PROMPT)}</p>

      {/* ── Progress: lives · n/5 · clock ── */}
      <div className={styles.status}>
        <div className={styles.statusSide} aria-label={`lives ${livesLeft}`}>
          {Array.from({ length: MAX_LIVES }, (_, i) => (
            <Heart
              key={i}
              className={i < livesLeft ? styles.heart : styles.heartSpent}
              strokeWidth={2.2}
            />
          ))}
        </div>

        <p className={styles.counter}>
          {found.size}/{target}
        </p>

        <div className={`${styles.statusSide} ${styles.statusRight}`}>
          <Timer className={styles.clockIcon} strokeWidth={2.2} />
          <span className={`${styles.clock} ${secondsLeft <= 10 ? styles.clockUrgent : ''}`}>
            {secondsLeft}
          </span>
        </div>
      </div>

      {/* Side by side since 6980:17652 — they were stacked before. `--sd-aspect`
          rides the ROW rather than each panel: the plate's height is derived
          from it too, so the plate and the picture inside it resolve from one
          value. The 4/3 fallback matches SpotDiffService's own default and only
          shows for the frame before a round arrives. */}
      <div
        className={styles.board}
        style={{ '--sd-aspect': String(round?.aspect ?? 4 / 3) } as CSSProperties}
      >
        {renderSlot(0, round?.originalUrl)}
        {renderSlot(1, round?.modifiedUrl)}
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          className={`${styles.actionBtn} ${styles.hintBtn}`}
          onClick={takeHint}
          disabled={!playing || hintsUsed >= MAX_HINTS}
        >
          <Lightbulb className={styles.hintIcon} strokeWidth={2.2} />
          {sheetFirst(SHEET_KEYS.hint, lang, HINT)}
          <span className={styles.hintCount}>{MAX_HINTS - hintsUsed}</span>
        </button>

        {/* Standalone (인사동 / 오산 / 화성 — no game menu behind it), 결과 보기 waits
            for the photo: pressed earlier it ended the round as 'skipped' and
            asked for a hand-over that cannot happen while the photo is still
            generating, so the board simply froze with nothing on screen. It
            goes live the moment the photo lands. In the hub it stays live —
            there it returns to the menu (finishFromSpotDiff). */}
        <button
          type="button"
          className={`${styles.actionBtn} ${styles.skipBtn}`}
          onClick={() => finish('skipped')}
          disabled={!onExit && !aiReady}
        >
          {sheetFirst(SHEET_KEYS.skip, lang, SKIP)}
        </button>
      </div>

      {banner && (
        <div className={styles.banner}>
          <img src={banner} alt="" draggable={false} />
        </div>
      )}

      {/* ── Round over ──
          Three shapes, decided by whether the photo has landed:
            round just ended, photo NOT ready → offer 한 판 더 / 그냥 기다릴게요
            player chose to wait             → spinner, no choice
            photo ready, standalone          → the score, then the result takes over
            photo ready, in the game hub     → 사진 보기 / 한 판 더 / 다른 게임
          In the hub nothing hands over on its own: the visitor was already
          asked when the photo landed (PhotoReadyPrompt) and chooses here too. */}
      {outcome !== 'playing' && outcome !== 'skipped' && (
        <div className={styles.overlay}>
          <div className={styles.overlayCard}>
            {outcome !== 'waiting' && (
              <>
                <p className={styles.overlayTitle}>
                  {outcome === 'won' ? sheetFirst(SHEET_KEYS.won, lang, WON) : sheetFirst(SHEET_KEYS.lost, lang, LOST)}
                </p>
                <p className={styles.overlayScore}>
                  <span className={styles.overlayScoreNum}>{found.size}</span>
                  {sheetFirst(SHEET_KEYS.score, lang, SCORE)}
                </p>
              </>
            )}

            <p className={styles.overlayNote}>
              {aiReady
                ? sheetFirst(SHEET_KEYS.ready, lang, READY)
                : outcome === 'waiting'
                  ? pick(WRAPPING_UP, lang)
                  : pick(STILL_MAKING, lang)}
            </p>

            {!aiReady && <span className={styles.overlaySpinner} aria-hidden />}

            {(!aiReady || onExit) && outcome !== 'waiting' && (
              <div className={styles.overlayActions}>
                {aiReady && (
                  <button
                    type="button"
                    className={`${styles.actionBtn} ${styles.hintBtn}`}
                    onClick={handOver}
                  >
                    {sheetFirst(SHEET_KEYS.seePhoto, lang, SEE_PHOTO)}
                  </button>
                )}
                <button
                  type="button"
                  className={`${styles.actionBtn} ${aiReady ? styles.skipBtn : styles.hintBtn}`}
                  onClick={playAgain}
                >
                  {sheetFirst(SHEET_KEYS.playAgain, lang, PLAY_AGAIN)}
                </button>
                <button
                  type="button"
                  className={`${styles.actionBtn} ${styles.skipBtn}`}
                  onClick={() => {
                    lastTouchRef.current = Date.now();
                    // Hosted, there are three other games to go back to, which
                    // is a better offer than watching a spinner. Standalone,
                    // waiting IS the only other option.
                    if (onExit) onExit();
                    else setOutcome('waiting');
                  }}
                >
                  {onExit ? sheetFirst(SHEET_KEYS.otherGames, lang, OTHER_GAMES) : pick(JUST_WAIT, lang)}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
