/**
 * 한 손의 '손 기다림 → 카운트다운 → 촬영 순간' 을 진행한다 — 제주·롯데 FillMe 의 runCapture 가
 * 손마다 부른다. 판정은 HandGate(순수 로직), 관측은 NailHandWatcher, 이 파일은 둘을
 * 주기적으로 이어 주고 화면 상태와 로그를 낸다.
 *
 * 로그(main.log, renderer console 이 electron-log 로 간다)는 숫자만 남긴다 — 이미지 없음.
 *  - 상태가 바뀔 때마다 한 줄: `[fillme-hand] <event> hand=left mode=hand reason=… score=… change=…`
 *  - 진단 모드(개발 모드·테스트기)에서는 기다리는 동안 1초마다 표본 한 줄.
 */
/* eslint-disable no-console -- 이 파일의 console.info 가 곧 W007 진단 로그다(electron-log 가 main.log 로 옮긴다). */
import { HandGate, type HandGateConfig, type HandGateTiming, type HandGateView } from './handGate';
import type { NailHandSample, NailHandWatcher } from './NailHandWatcher';

export interface NailShotDiag {
  view: HandGateView;
  sample: NailHandSample | null;
  reason: string;
  cancels: number;
}

interface Options {
  hand: string;
  watcher: NailHandWatcher | null;
  config: HandGateConfig;
  timing: HandGateTiming;
  cancelled: () => boolean;
  /** 화면 상태 — 기다림·카운트다운. fire 는 부르지 않는다(이 함수가 끝나는 것이 촬영 신호). */
  onView: (view: HandGateView) => void;
  /** 진단 표시용(진단 모드일 때만 넘긴다). */
  onDiag?: (diag: NailShotDiag) => void;
  /** 진단 모드면 1초마다 표본을 로그에 남긴다. */
  verboseLog: boolean;
  tickMs?: number;
}

const fmt = (n: number): string => (Math.round(n * 100) / 100).toString();

function line(event: string, hand: string, gate: HandGate, s: NailHandSample | null): string {
  return (
    `[fillme-hand] ${event} hand=${hand} mode=${gate.currentMode} reason=${gate.currentReason}` +
    ` model=${s?.status ?? 'none'} present=${s?.present ?? false} hands=${s?.hands ?? 0}` +
    ` score=${fmt(s?.score ?? 0)} change=${fmt(s?.change ?? 0)} fps=${s?.fps ?? 0} cancels=${gate.cancelCount}`
  );
}

/** 'fire' = 지금 찍는다 · 'cancelled' = 화면을 떠났다(찍지 않는다). */
export async function waitForNailShot(opts: Options): Promise<'fire' | 'cancelled'> {
  const tickMs = opts.tickMs ?? 100;
  const config = opts.watcher ? opts.config : { ...opts.config, enabled: false };
  const started = performance.now();
  const gate = new HandGate(config, opts.timing, started);
  opts.watcher?.resetBaseline();
  console.info(line('wait', opts.hand, gate, opts.watcher?.sample() ?? null));
  let lastSampleLog = started;

  for (;;) {
    if (opts.cancelled()) return 'cancelled';
    const now = performance.now();
    const sample = opts.watcher?.sample() ?? null;
    const { view, events } = gate.update(now, sample);
    for (const event of events) {
      if (event === 'hand-seen' && !opts.verboseLog) continue;
      console.info(line(event, opts.hand, gate, sample) + ` t=${Math.round(now - started)}ms`);
    }
    if (opts.verboseLog && now - lastSampleLog >= 1000 && view.kind !== 'fire') {
      lastSampleLog = now;
      console.info(line('sample', opts.hand, gate, sample));
    }
    opts.onDiag?.({ view, sample, reason: gate.currentReason, cancels: gate.cancelCount });
    if (view.kind === 'fire') return 'fire';
    opts.onView(view);
    await new Promise((resolve) => window.setTimeout(resolve, tickMs));
  }
}
