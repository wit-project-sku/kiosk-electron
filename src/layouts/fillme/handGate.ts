/**
 * 손톱 촬영의 '손이 들어오면 찍는다' 판정 — 제주·롯데 FillMe 가 같이 쓴다.
 *
 * 예전에는 준비 3초 → 카운트다운 3초 → 무조건 촬영이었다. 이제는 손톱 카메라(Arducam)
 * 화면에서 손이 잠깐(stableMs) 계속 보여야 카운트다운을 시작하고, 카운트다운 중에 손이
 * 빠지면(lostGraceMs 넘게) 멈추고 다시 손을 기다린다.
 *
 * 손을 못 알아보는 경우가 있다(카메라가 손을 아주 가까이서 일부만 찍는다). 그래서 사진을
 * 못 찍는 키오스크가 되지 않게 시간 촬영으로 돌아가는 길을 둔다:
 *  - 손 인식 모델을 못 불러오면(실패) 바로, 정해진 시간(modelWaitMs) 안에 준비가 안 되면
 *    그때 — 예전처럼 준비 → 카운트다운 → 촬영(손이 빠져도 멈추지 않는다).
 *  - 손을 noHandFallbackMs 동안 못 잡으면 그 자리에서 시간 카운트다운을 시작한다.
 *    null 이면 돌아가지 않고 계속 기다린다(무입력 타이머가 결국 처음 화면으로 돌린다).
 *
 * 이 파일은 시간과 관측값만 받아 상태를 돌려주는 순수 로직이다 — 카메라·DOM·타이머를
 * 모른다. 단위 테스트: tests/unit/renderer/fillmeHandGate.web.test.ts.
 */

export interface HandGateConfig {
  /** false 면 손 인식을 쓰지 않고 예전처럼 시간으로만 찍는다. */
  enabled: boolean;
  /** 손이 이만큼 계속 보이면 카운트다운 시작(ms). */
  stableMs: number;
  /** 카운트다운 중 손이 이만큼 안 보이면 멈추고 다시 기다린다(ms). 한두 프레임 놓침은 봐준다. */
  lostGraceMs: number;
  /** 모델이 이 시간 안에 첫 판정을 못 내면 시간 촬영으로(ms). */
  modelWaitMs: number;
  /** 손을 이 시간 동안 못 잡으면 시간 카운트다운 시작(ms). null = 돌아가지 않고 계속 기다림. */
  noHandFallbackMs: number | null;
  /** 손을 기다린 지 이만큼 지나면 보조 안내를 띄운다(ms). */
  hintAfterMs: number;
}

export interface HandGateTiming {
  /** 시간 촬영일 때 준비 시간(ms) — FILLME_CONFIG.prepareSeconds. */
  prepareMs: number;
  /** 카운트다운 길이(ms) — FILLME_CONFIG.countdownSeconds. */
  countdownMs: number;
}

/** 'hand' = 손을 보고 찍는다 · 'timer' = 시간으로 찍는다(폴백). */
export type HandGateMode = 'hand' | 'timer';

/** 이번 촬영이 어떤 길로 찍혔나 — 로그·진단 표시용. */
export type HandGateReason =
  | 'hand'
  | 'disabled'
  | 'model-unavailable'
  | 'model-timeout'
  | 'no-hand-timeout';

/** 모델이 한 번 본 결과. status 가 ready 가 아니면 present 는 의미가 없다. */
export interface HandObservation {
  status: 'loading' | 'ready' | 'failed';
  present: boolean;
}

/** 화면에 띄울 보조 안내 — none · slow(오래 못 잡음) · lost(카운트다운 중 손이 빠졌음). */
export type HandGateHint = 'none' | 'slow' | 'lost';

export type HandGateView =
  | { kind: 'waiting'; mode: HandGateMode; hint: HandGateHint }
  | { kind: 'countdown'; mode: HandGateMode; count: number }
  | { kind: 'fire'; mode: HandGateMode; reason: HandGateReason };

export type HandGateEvent = 'hand-seen' | 'countdown' | 'cancel' | 'fallback' | 'fire';

export interface HandGateStep {
  view: HandGateView;
  /** 이번 update 에서 일어난 일(로그용). */
  events: HandGateEvent[];
}

export class HandGate {
  private mode: HandGateMode;
  private reason: HandGateReason;
  private readonly startedAt: number;
  private sawModel = false;
  /** 손이 처음 보인 때(연속으로) — 안 보이면 null. */
  private handSince: number | null = null;
  /** 카운트다운이 시작되는(된) 때 — 손 모드에서 기다리는 중이면 null. */
  private countdownAt: number | null = null;
  /** 카운트다운 중 손이 처음 사라진 때. */
  private lostSince: number | null = null;
  private cancels = 0;
  private fired = false;

  constructor(
    private readonly cfg: HandGateConfig,
    private readonly timing: HandGateTiming,
    now: number,
  ) {
    this.startedAt = now;
    if (cfg.enabled) {
      this.mode = 'hand';
      this.reason = 'hand';
    } else {
      this.mode = 'timer';
      this.reason = 'disabled';
      this.countdownAt = now + timing.prepareMs;
    }
  }

  get currentMode(): HandGateMode {
    return this.mode;
  }

  get currentReason(): HandGateReason {
    return this.reason;
  }

  get cancelCount(): number {
    return this.cancels;
  }

  update(now: number, obs: HandObservation | null): HandGateStep {
    const events: HandGateEvent[] = [];
    if (this.fired) return { view: this.fireView(), events };

    if (this.mode === 'hand') this.stepHand(now, obs, events);

    // 시간 모드(처음부터든 폴백이든) — 손과 상관없이 시간이 되면 찍는다.
    if (this.countdownAt != null && now >= this.countdownAt + this.timing.countdownMs) {
      this.fired = true;
      events.push('fire');
      return { view: this.fireView(), events };
    }
    return { view: this.view(now), events };
  }

  private stepHand(now: number, obs: HandObservation | null, events: HandGateEvent[]): void {
    const status = obs?.status ?? 'loading';
    if (status === 'failed') {
      this.toTimer(
        'model-unavailable',
        Math.max(now, this.startedAt + this.timing.prepareMs),
        events,
      );
      return;
    }
    if (status === 'loading') {
      if (!this.sawModel && now - this.startedAt >= this.cfg.modelWaitMs) {
        this.toTimer(
          'model-timeout',
          Math.max(now, this.startedAt + this.timing.prepareMs),
          events,
        );
      }
      // 모델이 잠깐 끊긴 경우(이미 한 번 판정했으면)는 손이 안 보인 것으로 본다.
      if (!this.sawModel) return;
    } else {
      this.sawModel = true;
    }
    const present = status === 'ready' && obs?.present === true;

    if (this.countdownAt == null) {
      if (present) {
        if (this.handSince == null) {
          this.handSince = now;
          events.push('hand-seen');
        }
        if (now - this.handSince >= this.cfg.stableMs) {
          this.countdownAt = now;
          this.lostSince = null;
          events.push('countdown');
          return;
        }
      } else {
        this.handSince = null;
      }
      const limit = this.cfg.noHandFallbackMs;
      if (limit != null && now - this.startedAt >= limit)
        this.toTimer('no-hand-timeout', now, events);
      return;
    }

    // 카운트다운 중
    if (present) {
      this.lostSince = null;
      return;
    }
    this.lostSince ??= now;
    if (now - this.lostSince >= this.cfg.lostGraceMs) {
      this.countdownAt = null;
      this.handSince = null;
      this.lostSince = null;
      this.cancels += 1;
      events.push('cancel');
    }
  }

  private toTimer(reason: HandGateReason, countdownAt: number, events: HandGateEvent[]): void {
    this.mode = 'timer';
    this.reason = reason;
    this.countdownAt = countdownAt;
    this.handSince = null;
    this.lostSince = null;
    events.push('fallback');
  }

  private view(now: number): HandGateView {
    if (this.countdownAt == null || now < this.countdownAt) {
      return { kind: 'waiting', mode: this.mode, hint: this.hint(now) };
    }
    const left = this.countdownAt + this.timing.countdownMs - now;
    return { kind: 'countdown', mode: this.mode, count: Math.max(1, Math.ceil(left / 1000)) };
  }

  private hint(now: number): HandGateHint {
    if (this.mode !== 'hand') return 'none';
    if (this.cancels > 0) return 'lost';
    return now - this.startedAt >= this.cfg.hintAfterMs ? 'slow' : 'none';
  }

  private fireView(): HandGateView {
    return { kind: 'fire', mode: this.mode, reason: this.reason };
  }
}
