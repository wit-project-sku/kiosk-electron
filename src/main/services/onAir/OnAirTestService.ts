/** 롯데 On Air 시험 모드: the one state both windows draw. See shared/types/onAirTest.ts. */
import log from 'electron-log';
import {
  initialOnAirState,
  ON_AIR_COUNTDOWN_SECONDS,
  type OnAirAction,
  type OnAirState,
} from '@shared/types/onAirTest';

type Listener = (state: OnAirState) => void;

/** Nobody has touched either screen for this long: a test left open must not hold the kiosk. */
export const ON_AIR_IDLE_MS = 10 * 60_000;

export class OnAirTestService {
  private state: OnAirState = initialOnAirState();
  private readonly listeners = new Set<Listener>();
  private countdownTimer: ReturnType<typeof setTimeout> | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;

  /** `allowed`: a stage build on a 롯데 kiosk. Asked at every open, as the site can be switched. */
  constructor(private readonly allowed: () => boolean) {}

  getState(): OnAirState {
    return { ...this.state };
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  act(action: OnAirAction): OnAirState {
    const next = this.next(action);
    if (next) this.set(next);
    return this.getState();
  }

  /** The state an action leads to, or null when it does not apply now (a late or repeated tap). */
  private next(action: OnAirAction): OnAirState | null {
    const { phase, scene, hearts } = this.state;
    switch (action.type) {
      case 'open':
        return phase === 'off' && this.allowed()
          ? { ...initialOnAirState(), phase: 'notice' }
          : null;
      case 'start':
        return phase === 'notice'
          ? {
              ...this.state,
              phase: 'countdown',
              countdownEndsAt: Date.now() + ON_AIR_COUNTDOWN_SECONDS * 1000,
            }
          : null;
      case 'scene':
        return (phase === 'countdown' || phase === 'live') && action.scene !== scene
          ? { ...this.state, scene: action.scene, hearts: 0 }
          : null;
      case 'heart':
        return scene === 'confession' ? { ...this.state, hearts: hearts + 1 } : null;
      case 'close':
        return phase === 'off' ? null : initialOnAirState();
    }
  }

  private set(next: OnAirState): void {
    if (next.phase !== this.state.phase) log.info('On Air test', { phase: next.phase });
    this.state = next;
    this.schedule();
    const snapshot = this.getState();
    for (const listener of this.listeners) listener(snapshot);
  }

  private schedule(): void {
    if (this.countdownTimer) clearTimeout(this.countdownTimer);
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.countdownTimer = null;
    this.idleTimer = null;
    const { phase, countdownEndsAt } = this.state;
    if (phase === 'off') return;
    this.idleTimer = setTimeout(() => this.act({ type: 'close' }), ON_AIR_IDLE_MS);
    if (phase === 'countdown' && countdownEndsAt !== null) {
      this.countdownTimer = setTimeout(
        () => this.set({ ...this.state, phase: 'live', countdownEndsAt: null }),
        Math.max(0, countdownEndsAt - Date.now()),
      );
    }
  }
}
