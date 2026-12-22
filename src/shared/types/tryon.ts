/**
 * 제주 실시간 가상 피팅 (screen `tryon`, lab only): the contract between the windows.
 *
 * Split like the motion games (see motionGame.ts), for the same physical reason:
 * the camera faces the customer display, so the visitor watches Monitor 2 and
 * Monitor 1 is the remote. Main owns this state and the TryItOn API key; both
 * windows read the state off one broadcast and neither talks to the other.
 *
 *   idle ─start─▶ connecting ─▶ live ─(30 s / nobody there)─▶ ended
 *                     │           │                             │
 *                     └── error ◀─┴──────── takePhoto ──────────┤
 *                                               ▼               │
 *                      result ◀─ generating ◀─ countdown ◀──────┘
 */

export type TryOnPhase =
  | 'idle'
  | 'connecting'
  | 'live'
  /** The live stream is over; the camera is still on, so a photo can be taken. */
  | 'ended'
  | 'countdown'
  | 'generating'
  | 'result'
  | 'error';

export type TryOnError =
  /** No API key on this machine (see TryOnService). */
  | 'no_key'
  | 'no_credits'
  | 'busy'
  /** The big screen never opened its camera. */
  | 'camera'
  | 'bad_image'
  | 'offline'
  | 'failed';

export interface TryOnState {
  phase: TryOnPhase;
  /** Bumped on every live start, so a second run of the same outfit is a new one. */
  runId: number;
  /** AR outfit code of the outfit being worn. */
  outfitCode: string | null;
  /** TryItOn's id for that outfit. Changes while live = switch on the stream. */
  garmentId: string | null;
  /** Live time left, reported by Monitor 2. */
  secondsLeft: number | null;
  /** Why the live stream is over, in `ended`. */
  endedBy: 'time' | 'left' | null;
  /** The finished photo (https, about 72 h), in `result`. */
  resultUrl: string | null;
  error: TryOnError | null;
  /** Which half failed: a failed live stream still leaves the photo possible. */
  errorFrom: 'live' | 'photo' | null;
  /** TRYITON_MOCK=1: the flow runs with no AI, no network and no credits. */
  mock: boolean;
}

export function initialTryOnState(): TryOnState {
  return {
    phase: 'idle',
    runId: 0,
    outfitCode: null,
    garmentId: null,
    secondsLeft: null,
    endedBy: null,
    resultUrl: null,
    error: null,
    errorFrom: null,
    mock: false,
  };
}

/**
 * Can a picture be taken from here? Not without a working camera, key or credit.
 * A retake costs 1 credit; a new live run costs up to 6.
 */
export function canTakePhoto({ phase, error }: Pick<TryOnState, 'phase' | 'error'>): boolean {
  if (phase === 'error') return error !== 'camera' && error !== 'no_key' && error !== 'no_credits';
  return phase === 'live' || phase === 'ended' || phase === 'result';
}

/**
 * What Monitor 2 gets when it opens the stream. `start` is TryItOn's own response,
 * passed to `tryiton-live` unchanged: it carries credentials for this one session,
 * never the API key, and is never broadcast.
 */
export type TryOnLiveStart = { mock: true } | { mock: false; start: unknown };

/** What Monitor 2 reports about the live stream of run `runId`. */
export type TryOnReport =
  | { runId: number; kind: 'live'; secondsLeft: number }
  | { runId: number; kind: 'ended'; by: 'time' | 'left' }
  | { runId: number; kind: 'error'; error: TryOnError };
