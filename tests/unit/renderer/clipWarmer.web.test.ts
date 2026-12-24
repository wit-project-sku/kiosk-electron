import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  HEAD_BYTES,
  LEAD_BYTES,
  REWARM_MS,
  resetClipWarmer,
  warmClips,
} from '@renderer/lib/clipWarmer';

const calls: Array<{ url: string; range: string | null }> = [];

beforeEach(() => {
  resetClipWarmer();
  calls.length = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const range = new Headers(init?.headers).get('Range');
      calls.push({ url, range });
      if (url.includes('missing')) return new Response('Not found', { status: 404 });
      return new Response(new Uint8Array(1024));
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('warmClips', () => {
  it('reads the start and tail of every clip, never a whole file', async () => {
    await warmClips(['media://video/a.mp4'], ['media://video/b.mp4'], new AbortController().signal);
    expect(calls).toEqual([
      { url: 'media://video/a.mp4', range: `bytes=0-${LEAD_BYTES - 1}` },
      { url: 'media://video/a.mp4', range: `bytes=-${HEAD_BYTES}` },
      { url: 'media://video/b.mp4', range: `bytes=0-${HEAD_BYTES - 1}` },
      { url: 'media://video/b.mp4', range: `bytes=-${HEAD_BYTES}` },
    ]);
  });

  it('skips a metadata clip that is also in the lead tier', async () => {
    await warmClips(['media://video/a.mp4'], ['media://video/a.mp4'], new AbortController().signal);
    expect(calls).toHaveLength(2); // the lead tier's two reads
  });

  it('does not re-read a clip until REWARM_MS has passed', async () => {
    let t = 1_000;
    const now = (): number => t;
    const signal = new AbortController().signal;
    await warmClips(['media://video/a.mp4'], [], signal, now);
    t += REWARM_MS - 1;
    await warmClips(['media://video/a.mp4'], ['media://video/a.mp4'], signal, now);
    expect(calls).toHaveLength(2);
    t += 2;
    await warmClips(['media://video/a.mp4'], [], signal, now);
    expect(calls).toHaveLength(4);
  });

  it('keeps going past a missing file and leaves it unmarked', async () => {
    const signal = new AbortController().signal;
    await warmClips(['media://video/missing.mp4', 'media://video/a.mp4'], [], signal);
    await warmClips(['media://video/missing.mp4'], [], signal);
    expect(calls.map((c) => c.url)).toEqual([
      'media://video/missing.mp4',
      'media://video/a.mp4',
      'media://video/a.mp4',
      'media://video/missing.mp4',
    ]);
  });

  it('stops when aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    await warmClips(['media://video/a.mp4'], ['media://video/b.mp4'], controller.signal);
    expect(calls).toHaveLength(0);
  });
});
