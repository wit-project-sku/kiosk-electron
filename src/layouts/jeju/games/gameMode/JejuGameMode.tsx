/**
 * 제주 full-screen game mode for the AR photo wait: a menu, 그림 퍼즐 and 틀린그림찾기.
 *
 * Only a view. The photo and its rules (never lost, never cutting a game short, one
 * hand-over) stay with JejuWaitingGames, which mounts this in place of the framed board
 * where the kiosk's `fullScreenGames` is on. So nothing in here can discard the photo:
 * 나가기 goes to the menu, and 다시찍기 / 처음으로 are the host's own.
 */
import { useEffect, useMemo, useState } from 'react';
import type { SpotDiffRound } from '@shared/types/spotDiff';
import { useLang } from '@renderer/lib/i18n';
import haenyeoUrl from '@renderer/assets/photos/jeju/games/haenyeo.jpg';
import seongsanUrl from '@renderer/assets/photos/jeju/games/seongsan.jpg';
import villageUrl from '@renderer/assets/photos/jeju/games/village.jpg';
import type { FullScreenGameId } from '../gameTypes';
import { sfx } from '../gameSound';
import { SPOT_TARGET } from '../spotDiffRules';
import { PhotoReadyModal } from '../components/PhotoReadyModal';
import { PhotoStatus, type PhotoWait } from './gameModeParts';
import { gameModeText } from './gameModeText';
import { JigsawBoard } from './JigsawBoard';
import { SpotDiffBoard } from './SpotDiffBoard';
import { LEVELS, TRAY_SLOTS, cutJigsaw } from './jigsaw';
import styles from './JejuGameMode.module.css';

const PICTURES = [
  { id: 'seongsan', url: seongsanUrl },
  { id: 'haenyeo', url: haenyeoUrl },
  { id: 'village', url: villageUrl },
] as const;

const DEFAULT_LEVEL = 1;
/** Cut lines drawn over the 그림 퍼즐 card, so it reads as a puzzle and not a photo. */
const CARD_CUT = { width: 900, height: 560 };

type View = 'menu' | 'setup' | 'jigsaw' | 'spotdiff' | 'wait';

interface JejuGameModeProps {
  rounds: SpotDiffRound[];
  isPhotoReady: boolean;
  /** The photo landed and the visitor has not answered the popup yet. */
  isPromptOpen: boolean;
  onPromptClose: () => void;
  /** The home lock ran out with no photo: offer the way out (JejuWaitingGames, rule 4). */
  canLeave: boolean;
  onOpenGame: (game: FullScreenGameId) => void;
  onSeePhoto: () => void;
  /** 다시찍기 on the popup: a new photo session. */
  onRetake: () => void;
  onHome: () => void;
}

export function JejuGameMode({
  rounds,
  isPhotoReady,
  isPromptOpen,
  onPromptClose,
  canLeave,
  onOpenGame,
  onSeePhoto,
  onRetake,
  onHome,
}: JejuGameModeProps): JSX.Element {
  const lang = useLang();
  const [view, setView] = useState<View>('menu');
  const [pictureIndex, setPictureIndex] = useState(0);
  const [levelIndex, setLevelIndex] = useState(DEFAULT_LEVEL);
  const [roundIndex, setRoundIndex] = useState(0);
  /** Keys the boards: a new number is a fresh round. */
  const [attempt, setAttempt] = useState(0);
  const [startedAtMs] = useState(() => Date.now());
  const photo = useMemo<PhotoWait>(
    () => ({ isReady: isPhotoReady, startedAtMs }),
    [isPhotoReady, startedAtMs],
  );

  // Ready before anyone picks them, so a puzzle opens at once.
  useEffect(() => {
    for (const { url } of PICTURES) new Image().src = url;
  }, []);

  const picture = PICTURES[pictureIndex % PICTURES.length] ?? PICTURES[0];
  const level = LEVELS[levelIndex] ?? LEVELS[0];
  const round = rounds.length > 0 ? rounds[roundIndex % rounds.length] : undefined;
  const cardCut = useMemo(() => cutJigsaw(4, 3, CARD_CUT.width, CARD_CUT.height), []);

  const showMenu = (): void => setView('menu');
  const openView = (next: View): void => {
    sfx.tap();
    setView(next);
  };
  const startJigsaw = (): void => {
    onOpenGame('jigsaw');
    setAttempt((n) => n + 1);
    openView('jigsaw');
  };
  const startSpotDiff = (): void => {
    onOpenGame('spotdiff');
    setAttempt((n) => n + 1);
    openView('spotdiff');
  };

  const isBoard = view === 'jigsaw' || (view === 'spotdiff' && round !== undefined);
  /** 사진 보기 once there is a photo; until then `waitAction`, plus the way out if it is stuck. */
  const renderPhotoRow = (waitLabel: string, onWaitAction: () => void): JSX.Element => (
    <div className={styles.row}>
      {isPhotoReady && (
        <button type="button" className={`${styles.button} ${styles.main}`} onClick={onSeePhoto}>
          {gameModeText('seePhoto', lang)}
        </button>
      )}
      {(!isPhotoReady || view === 'wait') && (
        <button type="button" className={styles.button} onClick={onWaitAction}>
          {waitLabel}
        </button>
      )}
      {!isPhotoReady && canLeave && (
        <button type="button" className={styles.button} onClick={onHome} aria-label="홈">
          {gameModeText('startOver', lang)}
        </button>
      )}
    </div>
  );

  return (
    <div className={styles.root}>
      {!isBoard && <img className={styles.picture} src={picture.url} alt="" draggable={false} />}

      {/* `spotdiff` without a round cannot be opened; if the list empties, the menu is back. */}
      {(view === 'menu' || (view === 'spotdiff' && !round)) && (
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>{gameModeText('menuTitle', lang)}</h2>
          <p className={styles.cardNote}>{gameModeText('menuNote', lang)}</p>
          <div className={styles.row}>
            <button type="button" className={styles.gameCard} onClick={() => openView('setup')}>
              <span className={styles.gameArt}>
                <img src={PICTURES[0].url} alt="" draggable={false} />
                <svg
                  viewBox={`0 0 ${CARD_CUT.width} ${CARD_CUT.height}`}
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  {cardCut.map((p) => (
                    <path
                      key={p.index}
                      d={p.path}
                      className={p.index === 5 || p.index === 8 ? styles.gameArtGap : undefined}
                    />
                  ))}
                </svg>
              </span>
              <b>{gameModeText('jigsaw', lang)}</b>
              <small>{gameModeText('jigsawNote', lang)}</small>
            </button>
            <button
              type="button"
              className={styles.gameCard}
              onClick={startSpotDiff}
              disabled={!round}
            >
              <span className={`${styles.gameArt} ${styles.gameArtPair}`}>
                {round && (
                  <>
                    <img src={round.originalUrl} alt="" draggable={false} />
                    <img src={round.modifiedUrl} alt="" draggable={false} />
                  </>
                )}
              </span>
              <b>{gameModeText('spotDiff', lang)}</b>
              <small>
                {gameModeText('spotDiffNote', lang, {
                  n: Math.min(SPOT_TARGET, round?.spots.length ?? SPOT_TARGET),
                })}
              </small>
            </button>
          </div>
          <div className={styles.cardStatus}>
            <PhotoStatus photo={photo} />
          </div>
          {renderPhotoRow(gameModeText('justWait', lang), () => openView('wait'))}
        </section>
      )}

      {view === 'setup' && (
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>{gameModeText('jigsaw', lang)}</h2>
          <p className={styles.cardNote}>
            {gameModeText('setupNote', lang)}
            {level.missing > TRAY_SLOTS && ` ${gameModeText('setupMore', lang)}`}
          </p>
          <div className={styles.row}>
            {PICTURES.map((p, i) => (
              <button
                key={p.id}
                type="button"
                className={styles.pictureChoice}
                onClick={() => {
                  sfx.tap();
                  setPictureIndex(i);
                }}
                aria-label={gameModeText(p.id, lang)}
                aria-pressed={p === picture}
              >
                <img src={p.url} alt="" draggable={false} />
              </button>
            ))}
          </div>
          <div className={styles.row}>
            {LEVELS.map((l, i) => (
              <button
                key={l.id}
                type="button"
                className={`${styles.button} ${styles.levelChoice}`}
                onClick={() => {
                  sfx.tap();
                  setLevelIndex(i);
                }}
                aria-pressed={l === level}
              >
                {gameModeText(l.id, lang)}
                <small>{gameModeText('gaps', lang, { n: l.missing })}</small>
              </button>
            ))}
          </div>
          <div className={styles.row}>
            <button type="button" className={styles.button} onClick={showMenu} aria-label="뒤로">
              {gameModeText('back', lang)}
            </button>
            <button
              type="button"
              className={`${styles.button} ${styles.main}`}
              onClick={startJigsaw}
            >
              {gameModeText('start', lang)}
            </button>
          </div>
        </section>
      )}

      {view === 'wait' && (
        <>
          <div className={styles.shade} />
          <section className={styles.card}>
            <h2 className={styles.cardTitle}>
              {gameModeText(isPhotoReady ? 'ready' : 'waitTitle', lang)}
            </h2>
            {!isPhotoReady && (
              <div className={styles.cardStatus}>
                <PhotoStatus photo={photo} />
              </div>
            )}
            {renderPhotoRow(gameModeText('playGame', lang), showMenu)}
          </section>
        </>
      )}

      {view === 'jigsaw' && (
        <JigsawBoard
          key={attempt}
          level={level}
          pictureUrl={picture.url}
          pictureName={gameModeText(picture.id, lang)}
          photo={photo}
          isPaused={isPromptOpen}
          onNext={() => {
            setPictureIndex((i) => (i + 1) % PICTURES.length);
            startJigsaw();
          }}
          onMenu={showMenu}
          onSeePhoto={onSeePhoto}
        />
      )}

      {view === 'spotdiff' && round && (
        <SpotDiffBoard
          key={attempt}
          round={round}
          photo={photo}
          isPaused={isPromptOpen}
          onNext={() => {
            setRoundIndex((i) => i + 1);
            startSpotDiff();
          }}
          onMenu={showMenu}
          onSeePhoto={onSeePhoto}
        />
      )}

      {isPromptOpen && (
        <PhotoReadyModal
          onSave={onSeePhoto}
          onRetake={onRetake}
          // Somebody who chose to wait has no game to go on with.
          onKeepPlaying={view === 'wait' ? undefined : onPromptClose}
        />
      )}
    </div>
  );
}
