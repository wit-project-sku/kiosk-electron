import { useLayoutEffect, type RefObject } from 'react';

/** A 추천코스 card in the frame (7519:75011). */
const THEME_CARD_HEIGHT = 482;
/** Under a card's copy, what still reads as its foot. */
const THEME_FOOT = 70;
/** How far the two rows of cards may each grow before they reach the promo (♿: the page's foot). */
const THEME_GROW_MAX = 220;
const THEME_GROW_MAX_LOW = 165;
/** 즐길 거리: 6 tiles a row, 215 tall, 29 apart. */
const JOY_COLUMNS = 6;
const JOY_HEIGHT = 215;
const JOY_GAP = 29;

/** Runs `apply` now and whenever one of `boxes` changes size. */
function watch(boxes: readonly Element[], apply: () => void): () => void {
  apply();
  const observer = new ResizeObserver(apply);
  for (const box of boxes) observer.observe(box);
  return () => observer.disconnect();
}

/**
 * Other languages: a 추천코스 card whose copy runs past its 482 grows, and all four by the same
 * amount — the tallest decides. Past the room the page has, the titles step down instead (the
 * `--fit` useFitText set on the same root). Sets `--theme-grow`; `key` is what the copy depends on.
 */
export function useThemeGrow(
  landingRef: RefObject<HTMLElement | null>,
  copyClass: string | undefined,
  enabled: boolean,
  low: boolean,
  key: string,
): void {
  useLayoutEffect(() => {
    const landing = landingRef.current;
    if (!landing || !copyClass || !enabled) return undefined;
    const copies = [...landing.getElementsByClassName(copyClass)] as HTMLElement[];
    const max = low ? THEME_GROW_MAX_LOW : THEME_GROW_MAX;
    const growth = (): number =>
      Math.max(
        0,
        ...copies.map((c) => c.offsetTop + c.offsetHeight + THEME_FOOT - THEME_CARD_HEIGHT),
      );
    const stop = watch(copies, () => {
      let fit = parseFloat(landing.style.getPropertyValue('--fit')) || 1;
      while (growth() > max && fit > 0.5) {
        fit = Math.round((fit - 0.02) * 100) / 100;
        landing.style.setProperty('--fit', String(fit));
      }
      landing.style.setProperty('--theme-grow', `${Math.ceil(Math.min(max, growth()))}px`);
    });
    return () => {
      stop();
      landing.style.removeProperty('--theme-grow');
    };
  }, [landingRef, copyClass, enabled, low, key]);
}

/**
 * Other languages: a 즐길 거리 tile whose name needs more lines grows, and its row with it. The
 * button under the grid is placed by hand, so it moves down by what the grid grew (`--joy-grow`).
 */
export function useJoyGrow(
  gridRef: RefObject<HTMLElement | null>,
  builderRef: RefObject<HTMLElement | null>,
  enabled: boolean,
  tiles: number,
  key: string,
): void {
  useLayoutEffect(() => {
    const grid = gridRef.current;
    const builder = builderRef.current;
    if (!grid || !builder || !enabled || tiles === 0) return undefined;
    const rows = Math.ceil(tiles / JOY_COLUMNS);
    const height = rows * JOY_HEIGHT + (rows - 1) * JOY_GAP;
    const stop = watch([grid], () =>
      builder.style.setProperty('--joy-grow', `${Math.max(0, grid.offsetHeight - height)}px`),
    );
    return () => {
      stop();
      builder.style.removeProperty('--joy-grow');
    };
  }, [gridRef, builderRef, enabled, tiles, key]);
}
