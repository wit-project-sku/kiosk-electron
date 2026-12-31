/**
 * 틀린그림찾기, full screen — the same rounds and rules as JejuSpotDiffGame
 * (../spotDiffRules), with both pictures as large as the kiosk is wide.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Heart } from 'lucide-react';
import type { SpotDiffRound, SpotDiffSpot } from '@shared/types/spotDiff';
import { useLang } from '@renderer/lib/i18n';
import { trackEvent } from '@renderer/lib/analytics';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { sfx } from '../gameSound';
import {
  GAME_SECONDS,
  HINT_MS,
  MAX_HINTS,
  MAX_LIVES,
  MISS_MS,
  SPOT_TARGET,
  hitSpot,
} from '../spotDiffRules';
import { GameTools, PhotoStatus, RoundCard, type PhotoWait } from './gameModeParts';
import { gameModeText } from './gameModeText';
import styles from './JejuGameMode.module.css';

/** The room for one picture: half the screen wide, and as tall as the band allows. */
const PANEL_MAX = { width: 1064, height: 1700 };
const THUMB_PX = 368;
/** A beat to see the last find or miss before the card comes up. */
const END_PAUSE_MS = 700;

type Outcome = 'playing' | 'won' | 'lost';

interface MissMark {
  x: number;
  y: number;
  panel: number;
  key: number;
}

interface SpotDiffBoardProps {
  round: SpotDiffRound;
  photo: PhotoWait;
  /** The photo-ready popup is up: the clock stands still. */
  isPaused: boolean;
  onNext: () => void;
  onMenu: () => void;
  onSeePhoto: () => void;
}

export function SpotDiffBoard({
  round,
  photo,
  isPaused,
  onNext,
  onMenu,
  onSeePhoto,
}: SpotDiffBoardProps): JSX.Element {
  const lang = useLang();
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const [found, setFound] = useState<readonly SpotDiffSpot[]>([]);
  const [misses, setMisses] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(GAME_SECONDS);
  const [hintsLeft, setHintsLeft] = useState(MAX_HINTS);
  const [hintSpot, setHintSpot] = useState<SpotDiffSpot | null>(null);
  const [missMark, setMissMark] = useState<MissMark | null>(null);
  const [showsCard, setShowsCard] = useState(false);
  const reportedRef = useRef(false);

  const target = Math.min(SPOT_TARGET, round.spots.length);
  const outcome: Outcome =
    found.length >= target ? 'won' : misses >= MAX_LIVES || secondsLeft <= 0 ? 'lost' : 'playing';
  const isPlaying = outcome === 'playing';

  useEffect(() => {
    if (!isPlaying || isPaused) return;
    const id = setInterval(() => setSecondsLeft((left) => Math.max(0, left - 1)), 1000);
    return () => clearInterval(id);
  }, [isPlaying, isPaused]);

  useEffect(() => {
    if (outcome === 'playing') return;
    if (!reportedRef.current) {
      reportedRef.current = true;
      void trackEvent({
        name: 'button_clicked',
        payload: {
          screen: 'photo_spot_diff',
          outcome,
          found: found.length,
          target,
          available: round.spots.length,
          misses,
          secondsLeft,
          roundId: round.id,
          placeholder: Boolean(round.placeholder),
        },
      });
    }
    const id = setTimeout(() => {
      setShowsCard(true);
      if (outcome === 'won') sfx.win();
      else sfx.lose();
    }, END_PAUSE_MS);
    return () => clearTimeout(id);
    // Once per round: nothing it reports can change after the outcome is set.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outcome]);

  useEffect(() => {
    if (!hintSpot) return;
    const id = setTimeout(() => setHintSpot(null), HINT_MS);
    return () => clearTimeout(id);
  }, [hintSpot]);

  useEffect(() => {
    if (!missMark) return;
    const id = setTimeout(() => setMissMark(null), MISS_MS);
    return () => clearTimeout(id);
  }, [missMark]);

  const handleTap = (panel: number, event: ReactPointerEvent<HTMLDivElement>): void => {
    if (!isPlaying || isPaused) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    const hit = hitSpot(round.spots, new Set(found.map((s) => s.id)), x, y, round.aspect);
    if (hit?.alreadyFound) return;
    if (hit) {
      setFound((prev) => [...prev, hit.spot]);
      setHintSpot((prev) => (prev?.id === hit.spot.id ? null : prev));
      sfx.catch();
      return;
    }
    setMissMark({ x, y, panel, key: Date.now() });
    setMisses((count) => count + 1);
    sfx.miss();
  };

  const handleHint = (): void => {
    const left = round.spots.filter((s) => !found.some((f) => f.id === s.id));
    const spot = left[Math.floor(Math.random() * left.length)];
    if (!spot || !isPlaying || hintsLeft <= 0) return;
    setHintsLeft((count) => count - 1);
    setHintSpot(spot);
    sfx.tap();
  };

  const width = Math.min(PANEL_MAX.width, PANEL_MAX.height * round.aspect);
  const height = width / round.aspect;

  const renderPanel = (panel: number, url: string): JSX.Element => (
    <div
      className={styles.panel}
      style={{ width, height }}
      onPointerDown={(event) => handleTap(panel, event)}
    >
      <img src={url} alt="" draggable={false} />
      {found.map((spot) => (
        <i key={spot.id} className={styles.mark} style={markStyle(spot, 2)} />
      ))}
      {hintSpot && (
        <i className={`${styles.mark} ${styles.markHint}`} style={markStyle(hintSpot, 2.4)} />
      )}
      {missMark?.panel === panel && (
        <i
          key={missMark.key}
          className={styles.miss}
          style={{ left: `${missMark.x * 100}%`, top: `${missMark.y * 100}%` }}
        />
      )}
      {round.placeholder && <span className={styles.sampleTag}>샘플 이미지</span>}
    </div>
  );

  return (
    <div className={`${styles.screen} ${styles.spotDiff}`}>
      <div className={`${styles.top} ${lowReach ? styles.topLowSpotDiff : ''}`}>
        <div className={`${styles.pill} ${styles.pillHearts}`}>
          {Array.from({ length: MAX_LIVES }, (_, i) => (
            <Heart
              key={i}
              className={i < MAX_LIVES - misses ? styles.heart : styles.heartSpent}
              strokeWidth={0}
            />
          ))}
          <b>{`${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`}</b>
        </div>
        <div className={styles.pill}>
          <PhotoStatus photo={photo} />
        </div>
      </div>

      <div className={`${styles.spotDiffBody} ${lowReach ? styles.spotDiffBodyLow : ''}`}>
        <h2 className={styles.spotDiffTitle}>
          {gameModeText('spotDiffPrompt', lang, { n: target })}
        </h2>
        <div className={styles.panels}>
          {renderPanel(0, round.originalUrl)}
          {renderPanel(1, round.modifiedUrl)}
        </div>
        <div className={styles.thumbs}>
          {Array.from({ length: target }, (_, i) => {
            const spot = found[i];
            return (
              <div
                key={i}
                className={`${styles.thumb} ${spot ? styles.thumbFound : ''}`}
                style={spot ? thumbStyle(round, spot) : undefined}
              />
            );
          })}
        </div>
      </div>

      <div className={`${styles.dock} ${styles.dockTools}`} />
      {!showsCard && (
        <GameTools
          hintsLeft={hintsLeft}
          onHint={handleHint}
          onExit={onMenu}
          onSeePhoto={photo.isReady ? onSeePhoto : undefined}
        />
      )}

      {showsCard && (
        <>
          <div className={styles.shade} />
          <RoundCard
            title={gameModeText(outcome === 'won' ? 'spotDiffWon' : 'spotDiffLost', lang)}
            note={gameModeText('spotDiffScore', lang, { n: found.length })}
            again={gameModeText('playAgain', lang)}
            isWin={outcome === 'won'}
            photo={photo}
            onAgain={onNext}
            onMenu={onMenu}
            onSeePhoto={onSeePhoto}
          />
        </>
      )}
    </div>
  );
}

function markStyle(spot: SpotDiffSpot, size: number): { left: string; top: string; width: string } {
  return {
    left: `${spot.x * 100}%`,
    top: `${spot.y * 100}%`,
    width: `${spot.r * size * 100}%`,
  };
}

/** A close-up of a found difference, cut from the changed picture. */
function thumbStyle(
  round: SpotDiffRound,
  spot: SpotDiffSpot,
): { backgroundImage: string; backgroundSize: string; backgroundPosition: string } {
  const width = (THUMB_PX * 0.85) / (2 * spot.r);
  const height = width / round.aspect;
  return {
    backgroundImage: `url(${JSON.stringify(round.modifiedUrl)})`,
    backgroundSize: `${width}px ${height}px`,
    backgroundPosition: `${THUMB_PX / 2 - spot.x * width}px ${THUMB_PX / 2 - spot.y * height}px`,
  };
}
