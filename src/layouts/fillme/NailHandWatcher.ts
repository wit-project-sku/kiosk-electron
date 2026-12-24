/**
 * 손톱 카메라 영상에서 '손이 있나' 를 주기적으로 본다 — 제주·롯데 FillMe 가 같이 쓴다.
 *
 * 모델은 새로 들이지 않는다. 제주 모션 게임이 쓰는 hand_landmarker(HandTracker — 같은
 * appres:// 경로, 한 번 불러 둔 것을 재사용, GPU 가 안 되면 CPU)를 그대로 쓴다.
 *
 * Arducam 은 16MP(4656×3496)로 열린다. 그 큰 프레임을 매번 모델에 넘기지 않고 작은
 * 캔버스(DETECT_W)로 줄여서 넘긴다 — 손이 있는지만 알면 되고, 손바닥 검출 입력이
 * 어차피 192px 대다.
 *
 * 보조 신호 '화면 변화량': 손마다 기다리기 시작한 첫 프레임을 기준(빈 배경이라고 본다)으로
 * 아주 작은 회색 영상(CHANGE_W)의 평균 밝기 차이(0–255)를 잰다. 모델이 근접한 손을
 * 놓칠 때를 대비한 값인데, 처음부터 손이 올라와 있으면 기준에 손이 들어가는 한계가 있어
 * 기본은 꺼 둔다(판정에 쓰지 않고 로그·진단 표시에만 남긴다 — handGateConfig.ts).
 *
 * 이미지는 남기지 않는다: 캔버스는 다음 프레임이 덮어쓰고, 밖으로 나가는 것은 숫자뿐이다.
 */
import { HandTracker } from '@layouts/components/handTracking/HandTracker';
import type { HandObservation } from './handGate';

/** 모델에 넘길 프레임 폭(px). 높이는 영상 비율대로. */
const DETECT_W = 320;
/** 변화량을 잴 작은 회색 영상 폭(px). */
const CHANGE_W = 40;

export interface NailHandSample extends HandObservation {
  /** 이번 프레임에서 가장 높은 손 신뢰도(0–1). 손이 없으면 0. */
  score: number;
  /** 잡힌 손 수. */
  hands: number;
  /** 기준 프레임 대비 평균 밝기 차이(0–255). 기준이 없으면 0. */
  change: number;
  /** 최근 1초의 판정 횟수. */
  fps: number;
}

export interface NailHandWatcherOptions {
  detectIntervalMs: number;
  /** 이 신뢰도 이상인 손만 '있다' 로 본다. */
  minScore: number;
  /** 변화량을 판정에 보탤지와 그 기준. enabled=false 면 재기만 한다. */
  changeAssist: { enabled: boolean; threshold: number };
}

export class NailHandWatcher {
  private readonly tracker = new HandTracker();
  private modelStatus: HandObservation['status'] = 'loading';
  private loadStarted = false;
  private timer: number | undefined;
  private video: HTMLVideoElement | null = null;
  private readonly frame = document.createElement('canvas');
  private readonly tiny = document.createElement('canvas');
  private baseline: Float32Array | null = null;
  private stamps: number[] = [];
  private last: NailHandSample = {
    status: 'loading',
    present: false,
    score: 0,
    hands: 0,
    change: 0,
    fps: 0,
  };

  constructor(private readonly opts: NailHandWatcherOptions) {}

  /** 영상을 보기 시작한다. 모델은 처음 한 번만 불러온다(실패하면 다음 start 에서 다시). */
  start(video: HTMLVideoElement): void {
    this.video = video;
    if (!this.loadStarted || this.modelStatus === 'failed') {
      this.loadStarted = true;
      this.modelStatus = 'loading';
      this.tracker.load().then(
        () => {
          this.modelStatus = 'ready';
        },
        (error: unknown) => {
          console.warn('[fillme-hand] hand model unavailable — timed capture', error);
          this.modelStatus = 'failed';
        },
      );
    }
    if (this.timer === undefined) {
      this.timer = window.setInterval(() => this.tick(), this.opts.detectIntervalMs);
    }
  }

  stop(): void {
    window.clearInterval(this.timer);
    this.timer = undefined;
    this.video = null;
    this.baseline = null;
    this.stamps = [];
  }

  /** 다음 프레임을 변화량의 기준(빈 배경)으로 삼는다 — 손마다 기다리기 시작할 때. */
  resetBaseline(): void {
    this.baseline = null;
  }

  /** 가장 최근 판정. 모델 상태는 언제나 지금 값이다. */
  sample(): NailHandSample {
    const s = { ...this.last, status: this.modelStatus };
    if (this.modelStatus !== 'ready') s.present = false;
    if (this.opts.changeAssist.enabled && s.change >= this.opts.changeAssist.threshold)
      s.present = true;
    return s;
  }

  private tick(): void {
    const video = this.video;
    if (!video || video.readyState < 2 || !video.videoWidth) return;
    try {
      const change = this.measureChange(video);
      let score = 0;
      let hands = 0;
      if (this.modelStatus === 'ready' && this.tracker.ready) {
        const w = DETECT_W;
        const h = Math.round((DETECT_W * video.videoHeight) / video.videoWidth);
        if (this.frame.width !== w || this.frame.height !== h) {
          this.frame.width = w;
          this.frame.height = h;
        }
        this.frame.getContext('2d')?.drawImage(video, 0, 0, w, h);
        const found = this.tracker.detect(this.frame);
        hands = found.length;
        // 모델이 신뢰도를 주지 않으면 손이 잡힌 것 자체를 1 로 본다.
        for (const hand of found) score = Math.max(score, hand.score ?? 1);
      }
      const now = performance.now();
      this.stamps = this.stamps.filter((t) => now - t < 1000);
      this.stamps.push(now);
      this.last = {
        status: this.modelStatus,
        present: hands > 0 && score >= this.opts.minScore,
        score,
        hands,
        change,
        fps: this.stamps.length,
      };
    } catch (error) {
      // 한 프레임 실패(스트림 재시작 등)로 판정을 멈추지 않는다 — 다음 프레임이 대개 된다.
      console.warn('[fillme-hand] frame failed', error);
    }
  }

  private measureChange(video: HTMLVideoElement): number {
    const w = CHANGE_W;
    const h = Math.max(1, Math.round((CHANGE_W * video.videoHeight) / video.videoWidth));
    if (this.tiny.width !== w || this.tiny.height !== h) {
      this.tiny.width = w;
      this.tiny.height = h;
      this.baseline = null;
    }
    const ctx = this.tiny.getContext('2d', { willReadFrequently: true });
    if (!ctx) return 0;
    ctx.drawImage(video, 0, 0, w, h);
    const px = ctx.getImageData(0, 0, w, h).data;
    const luma = new Float32Array(w * h);
    for (let i = 0; i < luma.length; i++) {
      luma[i] = 0.299 * px[i * 4]! + 0.587 * px[i * 4 + 1]! + 0.114 * px[i * 4 + 2]!;
    }
    if (!this.baseline) {
      this.baseline = luma;
      return 0;
    }
    let sum = 0;
    for (let i = 0; i < luma.length; i++) sum += Math.abs(luma[i]! - this.baseline[i]!);
    return sum / luma.length;
  }
}
