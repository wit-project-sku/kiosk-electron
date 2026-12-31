/**
 * 그림 퍼즐 — a full-screen jigsaw. The picture fills the kiosk, some pieces are missing,
 * and the player drags them up from the tray. One finger holds one piece, so two people
 * can play at once.
 *
 * A held piece is moved straight on its element, not through state: a drag must keep up
 * with the finger, and re-rendering the board for every move would not.
 */
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Image as PictureIcon } from 'lucide-react';
import { useLang } from '@renderer/lib/i18n';
import { trackEvent } from '@renderer/lib/analytics';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { sfx } from '../gameSound';
import { GameTools, PhotoStatus, RoundCard, type PhotoWait } from './gameModeParts';
import { gameModeText } from './gameModeText';
import {
  TRAY_SLOTS,
  cutJigsaw,
  pickMissing,
  placePiece,
  type JigsawLevel,
  type JigsawPiece,
  type JigsawProgress,
} from './jigsaw';
import styles from './JejuGameMode.module.css';

const BOARD_WIDTH = 2160;
/** Where the puzzle sits: most of the screen, or lowered into reach under ♿. */
const BOARD = { top: 310, height: 2420 };
const BOARD_LOW = { top: 1200, height: 1530 };
const TRAY = { left: 60, top: 2840, width: 2040, height: 660 };
/** Room around a piece on its canvas for the outline. */
const PAD = 4;
/** A held piece rides above the fingertip, so the finger does not hide it. */
const LIFT = 60;
const HINTS = 3;
const HINT_MS = 3000;
const PEEK_MS = 4000;
/** The picture shows whole for a moment, then the loose pieces drop into the tray. */
const DEAL_MS = 800;
const WIN_PAUSE_MS = 450;

interface PieceCanvasProps {
  piece: JigsawPiece;
  picture: HTMLImageElement;
  boardTop: number;
  transform: string;
  className: string;
  onElement: (index: number, element: HTMLCanvasElement | null) => void;
}

const PieceCanvas = memo(function PieceCanvas({
  piece,
  picture,
  boardTop,
  transform,
  className,
  onElement,
}: PieceCanvasProps): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    onElement(piece.index, canvas);
    return () => onElement(piece.index, null);
  }, [onElement, piece.index]);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    // One canvas px per screen px, however the artboard is scaled.
    const artboard = canvas.offsetParent?.getBoundingClientRect().width ?? BOARD_WIDTH;
    const scale = Math.min(1, Math.max(0.25, (artboard / BOARD_WIDTH) * window.devicePixelRatio));
    canvas.width = Math.ceil((piece.width + PAD * 2) * scale);
    canvas.height = Math.ceil((piece.height + PAD * 2) * scale);
    context.scale(scale, scale);
    context.translate(PAD - piece.x, PAD - piece.y);
    context.lineJoin = 'round';
    const outline = new Path2D(piece.path);
    const ratio = picture.naturalWidth / BOARD_WIDTH;
    context.save();
    context.clip(outline);
    context.drawImage(
      picture,
      piece.x * ratio,
      (piece.y + boardTop) * ratio,
      piece.width * ratio,
      piece.height * ratio,
      piece.x,
      piece.y,
      piece.width,
      piece.height,
    );
    // A light edge and a dark one, so the piece looks cut from board.
    context.lineWidth = 9;
    context.translate(5, 5);
    context.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    context.stroke(outline);
    context.translate(-10, -10);
    context.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    context.stroke(outline);
    context.restore();
    context.lineWidth = 6;
    context.strokeStyle = '#1c1d20';
    context.stroke(outline);
  }, [piece, picture, boardTop]);

  return (
    <canvas
      ref={ref}
      className={className}
      style={{ width: piece.width + PAD * 2, height: piece.height + PAD * 2, transform }}
    />
  );
});

/** Puts a piece's centre at a point on the artboard. */
function placeAt(piece: JigsawPiece, x: number, y: number, scale: number): string {
  const left = x - ((piece.width + PAD * 2) * scale) / 2;
  const top = y - ((piece.height + PAD * 2) * scale) / 2;
  return `translate(${left}px, ${top}px) scale(${scale})`;
}

interface JigsawBoardProps {
  level: JigsawLevel;
  pictureUrl: string;
  pictureName: string;
  photo: PhotoWait;
  /** The picture-ready popup is up: let go of every piece. */
  isPaused: boolean;
  onNext: () => void;
  onMenu: () => void;
  onSeePhoto: () => void;
}

export function JigsawBoard({
  level,
  pictureUrl,
  pictureName,
  photo,
  isPaused,
  onNext,
  onMenu,
  onSeePhoto,
}: JigsawBoardProps): JSX.Element {
  const lang = useLang();
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const board = lowReach ? BOARD_LOW : BOARD;
  const pieces = useMemo(
    () => cutJigsaw(level.cols, level.rows, BOARD_WIDTH, board.height),
    [level, board.height],
  );

  const [picture, setPicture] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    let isStale = false;
    const image = new Image();
    image.onload = () => {
      if (!isStale) setPicture(image);
    };
    image.src = pictureUrl;
    return () => {
      isStale = true;
    };
  }, [pictureUrl]);

  /** Every loose piece, in the order the tray hands them out. Fixed for the round. */
  const [missing] = useState(() => pickMissing(level));
  /** What lies in each tray slot, and how many pieces are home. */
  const [{ tray, placedCount }, setProgress] = useState<JigsawProgress>(() => ({
    tray: missing.slice(0, TRAY_SLOTS),
    placedCount: 0,
  }));
  const [isDealt, setIsDealt] = useState(false);
  const [isWon, setIsWon] = useState(false);
  const [solvedSeconds, setSolvedSeconds] = useState(0);
  const [hintsLeft, setHintsLeft] = useState(HINTS);
  const [hintPiece, setHintPiece] = useState<number | null>(null);
  const [matchPiece, setMatchPiece] = useState<number | null>(null);
  const [isPeeking, setIsPeeking] = useState(false);
  const startedAtRef = useRef(Date.now());

  const rootRef = useRef<HTMLDivElement>(null);
  const elementsRef = useRef(new Map<number, HTMLCanvasElement>());
  const heldRef = useRef(new Map<number, { slot: number; piece: number }>());
  const handleElement = useCallback((index: number, element: HTMLCanvasElement | null) => {
    if (element) elementsRef.current.set(index, element);
    else elementsRef.current.delete(index);
  }, []);

  const loose = useMemo(() => new Set(tray.filter((i): i is number => i !== null)), [tray]);
  const waiting = useMemo(
    () => new Set(missing.slice(placedCount + loose.size)),
    [missing, placedCount, loose],
  );

  // ── Tray layout: every slot stays where it is, so nothing moves under a finger ──
  const slotCount = Math.min(level.missing, TRAY_SLOTS);
  const slotRows = slotCount <= 5 ? 1 : 2;
  const slotCols = Math.ceil(slotCount / slotRows);
  const slotWidth = TRAY.width / slotCols;
  const slotHeight = TRAY.height / slotRows;
  const trayScale = useMemo(
    () =>
      Math.min(
        1,
        ...pieces.map((p) => Math.min((slotWidth * 0.9) / p.width, (slotHeight * 0.94) / p.height)),
      ),
    [pieces, slotWidth, slotHeight],
  );
  const slotCentre = (slot: number): { x: number; y: number } => ({
    x: TRAY.left + ((slot % slotCols) + 0.5) * slotWidth,
    y: TRAY.top + (Math.floor(slot / slotCols) + 0.5) * slotHeight,
  });
  const homeOf = (piece: JigsawPiece): { x: number; y: number } => ({
    x: piece.x + piece.width / 2,
    y: board.top + piece.y + piece.height / 2,
  });
  const transformOf = (piece: JigsawPiece): string => {
    const slot = isDealt ? tray.indexOf(piece.index) : -1;
    if (slot < 0) {
      const home = homeOf(piece);
      return placeAt(piece, home.x, home.y, 1);
    }
    const centre = slotCentre(slot);
    return placeAt(piece, centre.x, centre.y, trayScale);
  };

  // ── Round ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!picture) return;
    const id = setTimeout(() => {
      startedAtRef.current = Date.now();
      setIsDealt(true);
    }, DEAL_MS);
    return () => clearTimeout(id);
  }, [picture]);

  useEffect(() => {
    if (placedCount < level.missing) return;
    const seconds = Math.round((Date.now() - startedAtRef.current) / 1000);
    setSolvedSeconds(seconds);
    void trackEvent({
      name: 'button_clicked',
      payload: { screen: 'photo_jigsaw', outcome: 'won', level: level.id, seconds },
    });
    const id = setTimeout(() => {
      setIsWon(true);
      sfx.win();
    }, WIN_PAUSE_MS);
    return () => clearTimeout(id);
  }, [placedCount, level]);

  useEffect(() => {
    if (hintPiece === null) return;
    const id = setTimeout(() => setHintPiece(null), HINT_MS);
    return () => clearTimeout(id);
  }, [hintPiece]);

  useEffect(() => {
    if (!isPeeking) return;
    const id = setTimeout(() => setIsPeeking(false), PEEK_MS);
    return () => clearTimeout(id);
  }, [isPeeking]);

  // ── Dragging ──────────────────────────────────────────────────────────
  const returnToTray = (piece: JigsawPiece): void => {
    const element = elementsRef.current.get(piece.index);
    if (!element) return;
    delete element.dataset.held;
    element.style.transform = transformOf(piece);
  };

  const releaseAllRef = useRef<() => void>(() => undefined);
  releaseAllRef.current = () => {
    heldRef.current.forEach(({ piece }) => {
      const held = pieces[piece];
      if (held) returnToTray(held);
    });
    heldRef.current.clear();
    setMatchPiece(null);
  };
  // The popup or a resized board takes the pieces out of the player's fingers.
  useEffect(() => {
    releaseAllRef.current();
    setIsPeeking(false);
  }, [isPaused, lowReach]);

  /** Moves a held piece under the pointer. Returns how far it is from its own gap. */
  const follow = (piece: JigsawPiece, event: ReactPointerEvent): number => {
    const element = elementsRef.current.get(piece.index);
    const rect = rootRef.current?.getBoundingClientRect();
    if (!element || !rect || rect.width === 0) return Infinity;
    const scale = rect.width / BOARD_WIDTH;
    const x = (event.clientX - rect.left) / scale;
    const y = (event.clientY - rect.top) / scale - LIFT;
    element.style.transform = placeAt(piece, x, y, 1);
    const home = homeOf(piece);
    return Math.hypot(x - home.x, y - home.y);
  };

  const handleGrab = (slot: number, event: ReactPointerEvent<HTMLDivElement>): void => {
    const index = tray[slot];
    const piece = index == null ? undefined : pieces[index];
    if (!piece || !isDealt || isPaused) return;
    if ([...heldRef.current.values()].some((h) => h.piece === piece.index)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    heldRef.current.set(event.pointerId, { slot, piece: piece.index });
    const element = elementsRef.current.get(piece.index);
    if (element) element.dataset.held = 'true';
    follow(piece, event);
    sfx.tap();
  };

  const handleMove = (event: ReactPointerEvent): void => {
    const held = heldRef.current.get(event.pointerId);
    const piece = held && pieces[held.piece];
    if (!piece) return;
    const isMatch = follow(piece, event) < level.snapPx;
    if (level.showsMatch) {
      setMatchPiece((prev) => (isMatch ? piece.index : prev === piece.index ? null : prev));
    }
  };

  const handleDrop = (event: ReactPointerEvent): void => {
    const held = heldRef.current.get(event.pointerId);
    const piece = held && pieces[held.piece];
    if (!held || !piece) return;
    heldRef.current.delete(event.pointerId);
    setMatchPiece((prev) => (prev === piece.index ? null : prev));
    if (event.type !== 'pointerup' || follow(piece, event) >= level.snapPx) {
      returnToTray(piece);
      return;
    }
    const element = elementsRef.current.get(piece.index);
    if (element) {
      delete element.dataset.held;
      const home = homeOf(piece);
      element.style.transform = placeAt(piece, home.x, home.y, 1);
    }
    setProgress((prev) => placePiece(prev, held.slot, missing));
    setHintPiece((prev) => (prev === piece.index ? null : prev));
    sfx.catch();
  };

  const handleHint = (): void => {
    const held = new Set([...heldRef.current.values()].map((h) => h.piece));
    const target = tray.find((index): index is number => index !== null && !held.has(index));
    if (target === undefined || hintsLeft <= 0 || !isDealt) return;
    setHintsLeft((left) => left - 1);
    setHintPiece(target);
    sfx.tap();
  };

  const isPlaying = isDealt && !isWon;
  return (
    <div ref={rootRef} className={styles.screen}>
      <img className={styles.picture} src={pictureUrl} alt="" draggable={false} />

      {picture && !isWon && (
        <>
          <div className={styles.gaps} style={{ top: board.top, height: board.height }} />
          <svg
            className={styles.outlines}
            style={{ top: board.top }}
            width={BOARD_WIDTH}
            height={board.height}
            aria-hidden="true"
          >
            {pieces
              .filter((p) => loose.has(p.index) || waiting.has(p.index))
              .map((p) => (
                <path
                  key={p.index}
                  d={p.path}
                  className={
                    p.index === hintPiece || p.index === matchPiece ? styles.outlineLit : undefined
                  }
                />
              ))}
          </svg>
        </>
      )}

      {/* The tray stands under the pieces, the tools above them. */}
      {!isWon && <div className={`${styles.dock} ${styles.dockTray}`} />}
      {picture &&
        pieces
          .filter((p) => !(isDealt && waiting.has(p.index)))
          .map((p) => (
            <PieceCanvas
              key={p.index}
              piece={p}
              picture={picture}
              boardTop={board.top}
              transform={transformOf(p)}
              className={[
                styles.piece,
                loose.has(p.index) ? styles.pieceLoose : '',
                p.index === hintPiece ? styles.pieceHint : '',
                isWon ? styles.pieceWon : '',
              ].join(' ')}
              onElement={handleElement}
            />
          ))}
      {isPlaying &&
        tray.map((_index, slot) => (
          <div
            key={slot}
            className={styles.slot}
            style={{
              left: TRAY.left + (slot % slotCols) * slotWidth,
              top: TRAY.top + Math.floor(slot / slotCols) * slotHeight,
              width: slotWidth,
              height: slotHeight,
            }}
            onPointerDown={(event) => handleGrab(slot, event)}
            onPointerMove={handleMove}
            onPointerUp={handleDrop}
            onPointerCancel={handleDrop}
          />
        ))}

      {!isWon && (
        <>
          <div className={`${styles.top} ${lowReach ? styles.topLowJigsaw : ''}`}>
            <div className={`${styles.pill} ${styles.pillCount}`}>
              <b>{`${placedCount} / ${level.missing}`}</b>
              {gameModeText('pieces', lang)}
            </div>
            <div className={styles.pill}>
              <PhotoStatus photo={photo} />
            </div>
          </div>
          <GameTools
            hintsLeft={hintsLeft}
            onHint={handleHint}
            onExit={onMenu}
            onSeePhoto={photo.isReady ? onSeePhoto : undefined}
          >
            <button type="button" className={styles.tool} onClick={() => setIsPeeking(true)}>
              <PictureIcon strokeWidth={2} />
              {gameModeText('peek', lang)}
            </button>
          </GameTools>
        </>
      )}

      {isPeeking && !isWon && (
        <div className={styles.peek} onPointerDown={() => setIsPeeking(false)}>
          <img className={styles.picture} src={pictureUrl} alt="" draggable={false} />
          <p>{gameModeText('peekClose', lang)}</p>
        </div>
      )}

      {isWon && (
        <RoundCard
          title={gameModeText('jigsawWon', lang)}
          note={gameModeText('jigsawWonNote', lang, { name: pictureName, n: solvedSeconds })}
          again={gameModeText('nextPicture', lang)}
          isWin
          photo={photo}
          onAgain={onNext}
          onMenu={onMenu}
          onSeePhoto={onSeePhoto}
        />
      )}
    </div>
  );
}
