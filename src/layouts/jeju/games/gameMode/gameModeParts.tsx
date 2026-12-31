/** Pieces both full-screen games share: status pill, bottom tools, round-end card. */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Accessibility, Camera, Lightbulb, Volume2, VolumeX, X } from 'lucide-react';
import { useLang } from '@renderer/lib/i18n';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { VOICE_TOGGLE_EVENT, useVoiceStore } from '@layouts/components/voice/voiceStore';
import { sfx } from '../gameSound';
import { gameModeText } from './gameModeText';
import styles from './JejuGameMode.module.css';

/** `GENERATING_MIN_MS` in photo.handlers: the shortest the photo ever takes. */
const PHOTO_WAIT_SECONDS = 60;
const RING_LENGTH = 2 * Math.PI * 42;

/** What every game and card needs to know about the photo being made. */
export interface PhotoWait {
  isReady: boolean;
  /** When the wait began, epoch ms. */
  startedAtMs: number;
}

/** Ring and line: how long the photo still needs. Ticks by itself, so a game never re-renders for it. */
export function PhotoStatus({ photo }: { photo: PhotoWait }): JSX.Element {
  const lang = useLang();
  const { isReady, startedAtMs } = photo;
  const readSecondsLeft = useCallback(
    () => Math.max(0, PHOTO_WAIT_SECONDS - Math.floor((Date.now() - startedAtMs) / 1000)),
    [startedAtMs],
  );
  const [secondsLeft, setSecondsLeft] = useState(readSecondsLeft);
  useEffect(() => {
    if (isReady) return;
    const id = setInterval(() => setSecondsLeft(readSecondsLeft()), 500);
    return () => clearInterval(id);
  }, [isReady, readSecondsLeft]);

  // 60 s is the shortest wait, not the finish: at zero the photo may still be on its way.
  const label = isReady
    ? gameModeText('ready', lang)
    : secondsLeft > 0
      ? gameModeText('making', lang, { n: secondsLeft })
      : gameModeText('finishing', lang);
  const share = isReady ? 0 : secondsLeft / PHOTO_WAIT_SECONDS;
  return (
    <>
      <svg className={styles.ring} viewBox="0 0 100 100" aria-hidden="true">
        <circle className={styles.ringTrack} cx="50" cy="50" r="42" />
        <circle
          className={styles.ringFill}
          cx="50"
          cy="50"
          r="42"
          strokeDasharray={RING_LENGTH}
          strokeDashoffset={RING_LENGTH * share}
        />
      </svg>
      <span>{label}</span>
    </>
  );
}

/**
 * The 소리 button: game effects and voice guidance together, since this screen has no rail
 * to carry a voice button of its own. Voice only comes back if it was on before.
 */
function SoundButton(): JSX.Element {
  const lang = useLang();
  const [isOn, setIsOn] = useState(() => !sfx.isSilenced());
  const mutedVoiceRef = useRef(false);

  const handleToggle = (): void => {
    if (isOn) {
      sfx.silence();
      mutedVoiceRef.current = useVoiceStore.getState().on;
      if (mutedVoiceRef.current) window.dispatchEvent(new Event(VOICE_TOGGLE_EVENT));
    } else {
      sfx.unsilence();
      sfx.tap();
      if (mutedVoiceRef.current && !useVoiceStore.getState().on) {
        window.dispatchEvent(new Event(VOICE_TOGGLE_EVENT));
      }
      mutedVoiceRef.current = false;
    }
    setIsOn(!isOn);
  };

  const Icon = isOn ? Volume2 : VolumeX;
  return (
    <button type="button" className={styles.tool} onClick={handleToggle}>
      <Icon strokeWidth={2} />
      {gameModeText(isOn ? 'soundOn' : 'soundOff', lang)}
    </button>
  );
}

interface GameToolsProps {
  hintsLeft: number;
  onHint: () => void;
  onExit: () => void;
  /** Set once the photo is ready: adds the orange 사진 보기 button. */
  onSeePhoto?: () => void;
  /** Buttons of one game only, drawn after 나가기. */
  children?: ReactNode;
}

/** The row of buttons along the bottom, where every hand reaches. */
export function GameTools({
  hintsLeft,
  onHint,
  onExit,
  onSeePhoto,
  children,
}: GameToolsProps): JSX.Element {
  const lang = useLang();
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const toggleLowReach = useAccessibilityStore((s) => s.toggleLowReach);
  return (
    <div className={styles.tools}>
      {/* The two aria-labels are what the 제주 keypad and voice guidance look for:
          ✕ presses 뒤로 and 0 presses 베리어프리 모드 (see useJejuKeypad). */}
      <button type="button" className={styles.tool} onClick={onExit} aria-label="뒤로">
        <X strokeWidth={2.2} />
        {gameModeText('exit', lang)}
      </button>
      {children}
      <button type="button" className={styles.tool} onClick={onHint} disabled={hintsLeft <= 0}>
        <Lightbulb strokeWidth={2} />
        {`${gameModeText('hint', lang)} ${hintsLeft}`}
      </button>
      <button
        type="button"
        className={styles.tool}
        onClick={toggleLowReach}
        aria-label="베리어프리 모드"
        aria-pressed={lowReach}
      >
        <Accessibility strokeWidth={2} />
        {gameModeText('lower', lang)}
      </button>
      <SoundButton />
      {onSeePhoto && (
        <button type="button" className={`${styles.tool} ${styles.toolMain}`} onClick={onSeePhoto}>
          <Camera strokeWidth={2} />
          {gameModeText('seePhoto', lang)}
        </button>
      )}
    </div>
  );
}

const PETAL_COLORS = ['#ff8f2b', '#ffd84d', '#f2495c', '#ffffff'] as const;

function Petals(): JSX.Element {
  return (
    <div className={styles.petals} aria-hidden="true">
      {Array.from({ length: 36 }, (_, i) => (
        <i
          key={i}
          style={{
            left: (i * 61) % 2160,
            background: PETAL_COLORS[i % PETAL_COLORS.length],
            animationDelay: `${(i % 12) * 0.13}s`,
          }}
        />
      ))}
    </div>
  );
}

interface RoundCardProps {
  title: string;
  note: string;
  again: string;
  isWin: boolean;
  photo: PhotoWait;
  onAgain: () => void;
  onMenu: () => void;
  onSeePhoto: () => void;
}

/** The end of a round: play on, pick another game, or see the photo once there is one. */
export function RoundCard({
  title,
  note,
  again,
  isWin,
  photo,
  onAgain,
  onMenu,
  onSeePhoto,
}: RoundCardProps): JSX.Element {
  const lang = useLang();
  return (
    <>
      {isWin && <Petals />}
      <section className={styles.card}>
        <h2 className={styles.cardTitle}>{title}</h2>
        <p className={styles.cardNote}>{note}</p>
        {!photo.isReady && (
          <div className={styles.cardStatus}>
            <PhotoStatus photo={photo} />
          </div>
        )}
        <div className={styles.row}>
          {photo.isReady && (
            <button
              type="button"
              className={`${styles.button} ${styles.main}`}
              onClick={onSeePhoto}
            >
              {gameModeText('seePhoto', lang)}
            </button>
          )}
          <button type="button" className={styles.button} onClick={onAgain}>
            {again}
          </button>
          <button type="button" className={styles.button} onClick={onMenu}>
            {gameModeText('otherGames', lang)}
          </button>
        </div>
      </section>
    </>
  );
}
