/**
 * The touch screen during the On Air test: the notice over the home (Figma 10729:7980), the count
 * (10731:134 → 10734:11986), then ON AIR (10734:15964) with the remote for the content display — a
 * content display without a touch panel can only be driven from here.
 */
import { useEffect, useRef, useState } from 'react';
import { ON_AIR_COUNTDOWN_SECONDS, ON_AIR_SCENES, type OnAirState } from '@shared/types/onAirTest';
import { SCENE_NAMES } from './scenes';
import { onAirAct } from './useOnAirState';
import styles from './OnAirTouch.module.css';

/** Milliseconds left, read ten times a second: the ring shrinks smoothly, the number by seconds. */
function useMsLeft(endsAt: number | null): number {
  const total = ON_AIR_COUNTDOWN_SECONDS * 1000;
  const [left, setLeft] = useState(total);
  useEffect(() => {
    if (endsAt === null) return;
    const tick = (): void => setLeft(Math.min(total, Math.max(0, endsAt - Date.now())));
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [endsAt, total]);
  return left;
}

function Band({ time }: { time: string }): JSX.Element {
  return (
    <div className={styles.band}>
      <p className={styles.bandMain}>{`● ON AIR   곧 사연 방송 · ${time}`}</p>
      <p className={styles.bandSub}>일부 서비스는 방송 종료 후 이용할 수 있어요</p>
    </div>
  );
}

function Notice(): JSX.Element {
  return (
    <button type="button" className={styles.notice} onClick={() => onAirAct({ type: 'start' })}>
      위드 On Air 종료 후
      <br />
      이용 가능해요
    </button>
  );
}

function Countdown({ endsAt }: { endsAt: number | null }): JSX.Element {
  const left = useMsLeft(endsAt);
  const seconds = Math.max(1, Math.ceil(left / 1000));
  const gone = 1 - left / (ON_AIR_COUNTDOWN_SECONDS * 1000);
  return (
    <>
      <Band time={`00:${String(seconds).padStart(2, '0')}`} />
      <div className={styles.veil} />
      <div className={styles.count}>
        <svg width="1328" height="1328" viewBox="0 0 1328 1328" fill="none">
          <circle cx="664" cy="664" r="659" fill="#fff" />
          {/* The outline goes clockwise from 12 o'clock; what is left ends there. */}
          <circle
            cx="664"
            cy="664"
            r="659"
            stroke="#dc3124"
            strokeWidth="10"
            pathLength={1}
            strokeDasharray={`${1 - gone} 1`}
            strokeDashoffset={-gone}
            transform="rotate(-90 664 664)"
          />
        </svg>
        <p className={styles.number} role="timer">
          {seconds}
        </p>
        <p className={styles.countText}>
          위드 <em>On Air</em>
          <br />
          방송이 곧 시작해요
        </p>
      </div>
    </>
  );
}

function Live({ state }: { state: OnAirState }): JSX.Element {
  const line = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    // Written from left to right.
    line.current?.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], {
      duration: 1600,
      delay: 300,
      easing: 'linear',
      fill: 'backwards',
    });
  }, []);
  return (
    <div className={styles.live}>
      <p className={styles.sign}>ON AIR</p>
      <p className={styles.liveText} ref={line}>
        오늘의 사연이 시작됩니다
      </p>
      <div className={styles.remote}>
        <p className={styles.remoteTitle}>콘텐츠 화면 선택</p>
        {ON_AIR_SCENES.map((scene) => (
          <button
            key={scene}
            type="button"
            aria-pressed={state.scene === scene}
            onClick={() => onAirAct({ type: 'scene', scene })}
          >
            {SCENE_NAMES[scene]}
          </button>
        ))}
        <button
          type="button"
          disabled={state.scene !== 'confession'}
          onClick={() => onAirAct({ type: 'heart' })}
        >
          하트 누르기
        </button>
        <button type="button" onClick={() => onAirAct({ type: 'close' })}>
          방송 종료
        </button>
      </div>
    </div>
  );
}

export function OnAirTouch({ state }: { state: OnAirState }): JSX.Element | null {
  if (state.phase === 'notice')
    return (
      <div className={styles.over}>
        <Band time="01:00" />
        <span className={`${styles.dim} ${styles.dimMarket}`} />
        <span className={`${styles.dim} ${styles.dimFillme}`} />
        <span className={`${styles.dim} ${styles.dimCamera}`} />
        <Notice />
      </div>
    );
  if (state.phase === 'countdown')
    return (
      <div className={styles.cover}>
        <Countdown endsAt={state.countdownEndsAt} />
      </div>
    );
  if (state.phase === 'live')
    return (
      <div className={styles.cover}>
        <Live state={state} />
      </div>
    );
  return null;
}
