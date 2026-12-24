import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DisplayClip } from '@renderer/lib/videoMap';
import {
  VideoWallEngine,
  WALL_RETRY_MS,
  type WallLayer,
  type WallVideo,
} from '@renderer/features/display/videoWallEngine';

/** A <video> reduced to what the engine touches. Loading finishes when the test says so. */
class FakeVideo {
  src = '';
  loop = false;
  paused = true;
  error: MediaError | null = null;
  readyState = 0;
  currentTime = 0;
  loads = 0;
  load(): void {
    this.loads += 1;
    this.readyState = 0;
    this.error = null;
    this.paused = true;
    this.currentTime = 0;
  }
  play(): Promise<void> {
    this.paused = false;
    return Promise.resolve();
  }
  pause(): void {
    this.paused = true;
  }
}

const clip = (name: string): DisplayClip => ({
  url: `media://video/${name}.mp4`,
  subtitle: name,
  label: '',
  hanbok: false,
});

const wall = () => {
  const layers = { a: new FakeVideo(), b: new FakeVideo() };
  let front: WallLayer = 'a';
  let caption: string | null = null;
  const engine = new VideoWallEngine({
    video: (l) => layers[l] as unknown as WallVideo,
    onFront: (l) => (front = l),
    onClip: (c) => (caption = c?.subtitle ?? null),
  });
  const name = (l: WallLayer): string => layers[l].src.replace(/.*\/|\.mp4/g, '');
  const other = (l: WallLayer): WallLayer => (l === 'a' ? 'b' : 'a');
  return {
    engine,
    layers,
    /** What a visitor sees: the top layer that has a frame. */
    onScreen: (): string | null => {
      for (const l of [front, other(front)]) if (layers[l].readyState >= 2) return name(l);
      return null;
    },
    /** Layers really decoding (a failed one plays nothing, whatever `paused` says). */
    playing: () =>
      (['a', 'b'] as const).filter((l) => !layers[l].paused && !layers[l].error).map(name),
    caption: () => caption,
    /** The layer holding `clipName` got its first frame. */
    loaded: (clipName: string): void => {
      const l = (['a', 'b'] as const).find((x) => name(x) === clipName)!;
      layers[l].readyState = 4;
      engine.handleReady(l);
    },
    failed: (clipName: string): void => {
      const l = (['a', 'b'] as const).find((x) => name(x) === clipName)!;
      layers[l].error = { code: 4 } as MediaError;
      layers[l].readyState = 0;
      engine.handleError(l);
    },
    ended: (clipName: string): void => {
      const l = (['a', 'b'] as const).find((x) => name(x) === clipName)!;
      layers[l].paused = true;
      engine.handleEnded(l);
    },
  };
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('VideoWallEngine', () => {
  it('loops one clip, and keeps the old picture until the next screen has a frame', () => {
    const w = wall();
    w.engine.show([clip('home')]);
    w.loaded('home');
    expect(w.onScreen()).toBe('home');
    w.engine.show([clip('food')]);
    expect(w.onScreen()).toBe('home');
    expect(w.caption()).toBe('food');
    w.loaded('food');
    expect(w.onScreen()).toBe('food');
    expect(w.playing()).toEqual(['food']); // the covered layer is paused
  });

  it('cycles a list, with the next clip preloaded', () => {
    const w = wall();
    w.engine.show([clip('1'), clip('2'), clip('3')]);
    w.loaded('1');
    w.loaded('2'); // the preload
    expect(w.onScreen()).toBe('1');
    w.ended('1');
    expect(w.onScreen()).toBe('2');
    w.loaded('3');
    w.ended('2');
    w.loaded('1');
    w.ended('3');
    expect(w.onScreen()).toBe('1');
  });

  describe('two quick taps', () => {
    it('never overwrite the picture on screen', () => {
      const w = wall();
      w.engine.show([clip('home')]);
      w.loaded('home');
      w.engine.show([clip('food')]);
      w.engine.show([clip('shop')]); // before food has a frame
      expect(w.onScreen()).toBe('home');
      w.engine.show([clip('events')]);
      expect(w.onScreen()).toBe('home');
      w.loaded('events');
      expect(w.onScreen()).toBe('events');
      expect(w.playing()).toEqual(['events']);
    });

    it('back to the clip on screen: keeps it, and stops the one that was loading', () => {
      const w = wall();
      w.engine.show([clip('home')]);
      w.loaded('home');
      const loads = w.layers.a.loads + w.layers.b.loads;
      w.engine.show([clip('food')]);
      w.engine.show([clip('home')]);
      expect(w.onScreen()).toBe('home');
      expect(w.caption()).toBe('home');
      expect(w.playing()).toEqual(['home']);
      expect(w.layers.a.loads + w.layers.b.loads).toBe(loads + 1); // food only
      w.loaded('food'); // its late event changes nothing
      expect(w.onScreen()).toBe('home');
      expect(w.playing()).toEqual(['home']);
    });
  });

  describe('a clip that cannot be played', () => {
    it('is skipped when its preload already failed (no second error event would come)', () => {
      const w = wall();
      w.engine.show([clip('1'), clip('broken'), clip('3')]);
      w.loaded('1');
      w.failed('broken'); // as a preload: nothing happens yet
      expect(w.onScreen()).toBe('1');
      w.ended('1');
      expect(w.layers.b.error).toBeNull(); // loaded again, so it can report again
      w.failed('broken');
      expect(w.onScreen()).toBe('1');
      w.loaded('3');
      expect(w.onScreen()).toBe('3');
      w.loaded('1');
      w.ended('3');
      expect(w.onScreen()).toBe('1');
    });

    it('is skipped as the very first clip', () => {
      const w = wall();
      w.engine.show([clip('broken'), clip('2')]);
      w.failed('broken');
      w.loaded('2');
      expect(w.onScreen()).toBe('2');
    });

    it('is skipped when it stops decoding half way', () => {
      const w = wall();
      w.engine.show([clip('1'), clip('2')]);
      w.loaded('1');
      w.loaded('2');
      w.failed('1');
      expect(w.onScreen()).toBe('2');
    });

    it('with one other clip, that one simply plays again', () => {
      const w = wall();
      w.engine.show([clip('1'), clip('broken')]);
      w.loaded('1');
      for (let lap = 0; lap < 5; lap += 1) {
        w.ended('1');
        w.failed('broken');
        expect(w.onScreen()).toBe('1');
        expect(w.playing()).toEqual(['1']);
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
    });

    it('as a screen’s only clip: the previous video plays on, and it is tried again', () => {
      const w = wall();
      w.engine.show([clip('home')]);
      w.loaded('home');
      w.engine.show([clip('broken')]);
      w.failed('broken');
      expect(w.onScreen()).toBe('home');
      expect(w.playing()).toEqual(['home']);
      vi.advanceTimersByTime(WALL_RETRY_MS);
      expect(w.onScreen()).toBe('home');
      w.loaded('broken'); // works this time
      expect(w.onScreen()).toBe('broken');
    });

    it('a whole list of them is not spun through; leaving the screen stops the retries', () => {
      const w = wall();
      w.engine.show([clip('home')]);
      w.loaded('home');
      w.engine.show([clip('x'), clip('y')]);
      w.failed('x');
      w.failed('y');
      const loads = w.layers.a.loads + w.layers.b.loads;
      vi.advanceTimersByTime(WALL_RETRY_MS - 1);
      expect(w.layers.a.loads + w.layers.b.loads).toBe(loads);
      expect(w.playing()).toEqual(['home']);
      w.engine.show([clip('food')]);
      w.loaded('food');
      vi.advanceTimersByTime(WALL_RETRY_MS * 3);
      expect(w.onScreen()).toBe('food');
    });

    it('as the one-shot weather clip: hands the display back', () => {
      const w = wall();
      w.engine.show([clip('home')]);
      w.loaded('home');
      const done = vi.fn(() => {
        w.engine.playOnce = false;
        w.engine.show([clip('home')]);
      });
      w.engine.playOnce = true;
      w.engine.onDone = done;
      w.engine.show([clip('weather')]);
      w.failed('weather');
      expect(done).toHaveBeenCalledTimes(1);
      expect(w.onScreen()).toBe('home');
      expect(w.playing()).toEqual(['home']);
    });
  });

  it('plays a one-shot list once', () => {
    const w = wall();
    w.engine.playOnce = true;
    w.engine.onDone = vi.fn();
    w.engine.show([clip('w1'), clip('w2')]);
    w.loaded('w1');
    w.loaded('w2');
    w.ended('w1');
    expect(w.engine.onDone).not.toHaveBeenCalled();
    w.ended('w2');
    expect(w.engine.onDone).toHaveBeenCalledTimes(1);
  });

  it('warms the likely next clip only while the hidden layer is idle', () => {
    const w = wall();
    w.engine.show([clip('home')]);
    w.engine.warm(clip('food').url); // home still loading
    expect([w.layers.a.src, w.layers.b.src]).not.toContain(clip('food').url);
    w.loaded('home');
    w.engine.warm(clip('food').url);
    w.loaded('food');
    expect(w.onScreen()).toBe('home');
    w.engine.show([clip('food')]);
    expect(w.onScreen()).toBe('food'); // instant
  });

  it('starts over after having nothing to show', () => {
    const w = wall();
    w.engine.show([clip('home')]);
    w.loaded('home');
    w.engine.show([]);
    expect(w.caption()).toBeNull();
    w.engine.show([clip('food')]);
    w.loaded('food');
    expect(w.onScreen()).toBe('food');
  });
});
