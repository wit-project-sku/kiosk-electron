/**
 * Hearts rising around the middle image, one burst per tap: the hearts of the design's two layers
 * (heartSprites.ts), each on its own path. A heart comes up from the middle image, passes the place
 * the design gives it, and fades out above.
 *
 * Web Animations, not CSS keyframes: global.css cuts every CSS animation to nothing when Windows has
 * its animation effects off, and this animation is what the screen is for.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { onAirUrl } from './onAirAssets';
import { HEART_ATLAS, HEART_LAYERS, type HeartSprite } from './heartSprites';

export type HeartKind = keyof typeof HEART_LAYERS;

/** Odd taps play animation 1, even taps animation 2. */
export const heartKindOf = (tap: number): HeartKind => (tap % 2 === 1 ? 1 : 2);

const RISE_MS = 4400;
const SPREAD_MS = 1300;
/** The middle image's centre, where every heart starts from. */
const ORIGIN = { x: 1068, y: 2480 };
/** More than this many bursts at once is only load; the oldest goes. */
const MAX_BURSTS = 4;

/** 0…1, the same for the same heart every time. */
const scatter = (i: number, salt: number): number => {
  const v = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

function rise(el: HTMLElement, s: HeartSprite, i: number): Animation {
  const dx = ORIGIN.x - (s.x + s.w / 2);
  const dy = ORIGIN.y - (s.y + s.h / 2);
  // Low hearts already sit beside the middle image: they still need a way up to come from.
  const from = Math.max(dy * 0.55, 420);
  const drift = (scatter(i, 1) - 0.5) * 160;
  const up = 520 + scatter(i, 2) * 520;
  const turn = (scatter(i, 3) - 0.5) * 36;
  return el.animate(
    [
      {
        opacity: 0,
        transform: `translate(${dx * 0.7}px, ${from}px) scale(0.3) rotate(${-turn}deg)`,
        easing: 'cubic-bezier(0.25, 0.5, 0.6, 0.85)',
      },
      { opacity: 1, offset: 0.22 },
      { opacity: 1, transform: 'none', offset: 0.55, easing: 'cubic-bezier(0.4, 0.15, 0.7, 0.6)' },
      { opacity: 0, transform: `translate(${drift}px, ${-up}px) scale(0.92) rotate(${turn}deg)` },
    ],
    {
      duration: RISE_MS * (0.85 + scatter(i, 4) * 0.3),
      delay: scatter(i, 5) * SPREAD_MS,
      fill: 'both',
    },
  );
}

function Burst({ kind, onDone }: { kind: HeartKind; onDone: () => void }): JSX.Element {
  const root = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  const atlas = onAirUrl('hearts');

  useEffect(() => {
    const els = Array.from(root.current?.children ?? []) as HTMLElement[];
    const animations = els.map((el, i) => rise(el, HEART_LAYERS[kind][i]!, i));
    // A timer, not Animation.finished: once that promise has been read, Chromium keeps the
    // animation and its heart in memory even after both are gone from the page.
    const longest = Math.max(
      ...animations.map((a) => Number(a.effect?.getComputedTiming().endTime ?? 0)),
    );
    const timer = setTimeout(() => done.current(), longest + 50);
    return () => {
      clearTimeout(timer);
      animations.forEach((a) => a.cancel());
    };
  }, [kind]);

  return (
    <div ref={root} data-heart-burst={kind}>
      {HEART_LAYERS[kind].map((s, i) => {
        const kx = s.w / s.aw;
        const ky = s.h / s.ah;
        return (
          <span
            key={i}
            style={{
              position: 'absolute',
              left: s.x,
              top: s.y,
              width: s.w,
              height: s.h,
              opacity: 0,
              backgroundImage: `url("${atlas}")`,
              backgroundPosition: `${-s.ax * kx}px ${-s.ay * ky}px`,
              backgroundSize: `${HEART_ATLAS.w * kx}px ${HEART_ATLAS.h * ky}px`,
            }}
          />
        );
      })}
    </div>
  );
}

export interface HeartBurst {
  id: number;
  kind: HeartKind;
}

/** The bursts still in the air. Taps made before mount are not replayed. */
export function useHeartBursts(taps: number): {
  bursts: readonly HeartBurst[];
  finish: (id: number) => void;
} {
  const seen = useRef(taps);
  const [bursts, setBursts] = useState<readonly HeartBurst[]>([]);
  useEffect(() => {
    const added: HeartBurst[] = [];
    for (let id = seen.current + 1; id <= taps; id++) added.push({ id, kind: heartKindOf(id) });
    seen.current = taps;
    if (added.length > 0) setBursts((b) => [...b, ...added].slice(-MAX_BURSTS));
  }, [taps]);
  const finish = useCallback((id: number) => setBursts((b) => b.filter((x) => x.id !== id)), []);
  return { bursts, finish };
}

export function HeartRise({
  bursts,
  finish,
}: {
  bursts: readonly HeartBurst[];
  finish: (id: number) => void;
}): JSX.Element {
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} aria-hidden="true">
      {bursts.map((b) => (
        <Burst key={b.id} kind={b.kind} onDone={() => finish(b.id)} />
      ))}
    </div>
  );
}
