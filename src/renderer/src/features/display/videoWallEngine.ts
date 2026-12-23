import type { DisplayClip } from '@renderer/lib/videoMap';

export type WallLayer = 'a' | 'b';

/** What the engine needs of a layer's <video>. */
export type WallVideo = Pick<
  HTMLVideoElement,
  'src' | 'loop' | 'paused' | 'error' | 'readyState' | 'currentTime' | 'load' | 'play' | 'pause'
>;

export interface VideoWallHost {
  /** The layer's element, or null while the wall draws nothing. */
  video(layer: WallLayer): WallVideo | null;
  /** Put this layer on top. */
  onFront(layer: WallLayer): void;
  /** The clip whose caption to show. */
  onClip(clip: DisplayClip | null): void;
}

/** Every clip of a screen failed: try again after this long. */
export const WALL_RETRY_MS = 5_000;
const HAVE_CURRENT_DATA = 2;

const otherLayer = (layer: WallLayer): WallLayer => (layer === 'a' ? 'b' : 'a');

/**
 * The two-layer double buffer behind AiModelVideoWall: which layer plays what,
 * and which one is on top. Kept out of the component so it can be tested.
 *
 * The layers are stacked by z-order, and a <video> paints nothing until its
 * first frame is decoded. So a cut puts the new clip's layer on top AT ONCE and
 * the outgoing clip, still playing underneath, covers exactly the decode gap.
 *
 * Which means the front layer is not always the one being SEEN: until the new
 * clip's first frame exists (`loading`), the picture on screen is the OTHER
 * layer's. Every load therefore goes to the layer that is not seen.
 */
export class VideoWallEngine {
  /** Play the list once and call `onDone`, instead of looping it. */
  playOnce = false;
  onDone: (() => void) | undefined;

  // 'b' with nothing in it: the first clip then goes to 'a' like any other cut.
  private front: WallLayer = 'b';
  /** The front layer has no frame yet; the other one is what is on screen. */
  private loading = false;
  private clips: DisplayClip[] = [];
  private index = 0;
  /** Clips that failed in a row, with none played to its end in between. */
  private failures = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly reported = new Set<string>();

  constructor(private readonly host: VideoWallHost) {}

  /** A screen's clips: cut to the first one. */
  show(clips: DisplayClip[]): void {
    if (clips.length === 0) {
      this.reset();
      this.host.onClip(null);
      return;
    }
    this.failures = 0;
    this.cutTo(clips, 0);
  }

  /** Forget everything (unmounted, or nothing to show). */
  reset(): void {
    clearTimeout(this.retryTimer);
    this.front = 'b';
    this.loading = false;
    this.clips = [];
    this.index = 0;
    this.failures = 0;
  }

  /**
   * Load the likeliest next clip into the unseen layer. Only while that layer is
   * truly idle: one looping clip, and no load in flight.
   */
  warm(url: string): void {
    if (this.playOnce || this.clips.length !== 1 || this.loading) return;
    this.preload(url);
  }

  /** `loadeddata` / `canplay` from a layer. */
  handleReady(layer: WallLayer): void {
    if (!this.loading || layer !== this.front) return;
    // An event of the source this layer had before.
    if ((this.host.video(layer)?.readyState ?? 0) < HAVE_CURRENT_DATA) return;
    this.settle();
  }

  /** `ended` from a layer. Only the clip on screen advances the cycle. */
  handleEnded(layer: WallLayer): void {
    if (layer !== this.front || this.loading) return;
    this.failures = 0;
    if (this.playOnce) {
      if (this.index >= this.clips.length - 1) this.onDone?.();
      else this.cutTo(this.clips, this.index + 1);
      return;
    }
    if (this.clips.length <= 1) {
      // Native-loop safety net so a single clip never freezes on its last frame.
      const el = this.host.video(layer);
      if (el) {
        el.currentTime = 0;
        void el.play().catch(() => el.load());
      }
      return;
    }
    this.cutTo(this.clips, this.nextIndex());
  }

  /**
   * `error` from a layer: the file is missing, broken, or stopped decoding.
   * Move on to the next clip. A failed PRELOAD is left alone: its turn may
   * never come, and cutTo loads it again when it does.
   */
  handleError(layer: WallLayer): void {
    const clip = this.clips[this.index];
    if (layer !== this.front || !clip || !this.host.video(layer)?.error) return;
    if (!this.reported.has(clip.url)) {
      this.reported.add(clip.url);
      console.warn('[wall] clip failed to play — skipping it', clip.url);
    }
    this.failures += 1;

    if (this.playOnce) {
      if (this.index < this.clips.length - 1) {
        this.cutTo(this.clips, this.index + 1);
      } else {
        this.keepPrevious();
        this.onDone?.();
      }
      return;
    }
    if (this.failures < this.clips.length) {
      this.cutTo(this.clips, this.nextIndex());
      return;
    }
    // Nothing on this screen plays. Stay on the previous video and look again later.
    this.keepPrevious();
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => {
      this.failures = 0;
      this.cutTo(this.clips, this.nextIndex());
    }, WALL_RETRY_MS);
  }

  /** Cut to clips[index] immediately — no waiting for it to load. */
  private cutTo(clips: DisplayClip[], index: number): void {
    const clip = clips[index];
    const seen = this.seenLayer();
    const target = otherLayer(seen);
    const seenEl = this.host.video(seen);
    const el = this.host.video(target);
    if (!clip || !seenEl || !el) return;

    clearTimeout(this.retryTimer);
    this.clips = clips;
    this.index = index;
    this.host.onClip(clip);
    const loop = !this.playOnce && clips.length <= 1;

    // Already on screen (screens often share a clip — e.g. two pages that both
    // resolve Default): keep it playing, only the caption changes.
    if (seenEl.src === clip.url && !seenEl.error) {
      seenEl.loop = loop;
      if (seenEl.paused) void seenEl.play().catch(() => {});
      if (this.loading) el.pause(); // the cut this one replaces must not play on underneath
      this.setFront(seen, false);
      this.preloadNext();
      return;
    }

    el.loop = loop;
    // `error`: this file already failed here as a preload. Load it again, or
    // nothing would ever report that it is broken.
    if (el.src !== clip.url || el.error) {
      el.src = clip.url;
      el.load();
    } else {
      // Reusing the layer's preloaded file — rewind in case it played before.
      el.currentTime = 0;
    }
    void el.play().catch(() => {});
    this.setFront(target, true);
    if (el.readyState >= HAVE_CURRENT_DATA) this.settle();
  }

  /**
   * The front clip has its first frame, so the covered layer's job is done:
   * PAUSE it (it would keep decoding a second stream for nothing), then use it
   * to preload the following clip. Neither may happen earlier — until now it
   * was the picture on screen.
   */
  private settle(): void {
    this.loading = false;
    this.host.video(otherLayer(this.front))?.pause();
    this.preloadNext();
  }

  /** The front clip never got a frame: go back to the video still on screen. */
  private keepPrevious(): void {
    const seen = this.seenLayer();
    const el = this.host.video(seen);
    if (!this.loading || !el || !el.src || el.error) return;
    el.loop = true;
    if (el.paused) void el.play().catch(() => {});
    this.setFront(seen, false);
  }

  private preloadNext(): void {
    if (this.clips.length <= 1) return;
    // A playOnce list never wraps, so there is nothing to preload past the end.
    if (this.playOnce && this.index >= this.clips.length - 1) return;
    const next = this.clips[this.nextIndex()];
    if (next) this.preload(next.url);
  }

  private preload(url: string): void {
    const el = this.host.video(otherLayer(this.front));
    if (!el || el.src === url) return;
    el.loop = false;
    el.src = url;
    el.load();
  }

  private seenLayer(): WallLayer {
    return this.loading ? otherLayer(this.front) : this.front;
  }

  private setFront(layer: WallLayer, loading: boolean): void {
    this.front = layer;
    this.loading = loading;
    this.host.onFront(layer);
  }

  private nextIndex(): number {
    return (this.index + 1) % this.clips.length;
  }
}
