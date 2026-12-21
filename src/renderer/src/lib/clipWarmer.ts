/**
 * Reads clip files ahead of time without creating a media player for them.
 *
 * ClipPrefetch used to warm clips with hidden <video> elements: up to 4 fully
 * buffered plus 32 metadata-only, all alive at once on the customer display.
 * Each one is a whole media pipeline (demuxer, buffers, often a decoder), and
 * React unmounting the element does not free it until garbage collection. That
 * window is the renderer that died of OOM on W008 on 2026-12-16.
 *
 * What the warming is for is the disk: media:// reads the file through the
 * main process (mediaProtocol.ts), so a clip the wall asks for is only fast if
 * its bytes are already in the OS file cache. A fetch() that reads the bytes
 * and throws them away gets the file there the same way, with no player and
 * nothing kept in the renderer.
 *
 *  - full: the whole file, streamed and discarded (the one-tap neighbours).
 *  - head: the first and last 512 KB, where an mp4 keeps its header and moov
 *    (the moov is at the tail of a non-faststart file, the read that made the
 *    tap itself slow).
 *
 * One file at a time, so warming never competes with itself, and the caller
 * aborts the run when the screen changes.
 */

export const HEAD_BYTES = 512 * 1024;
/** The OS evicts cold pages eventually; warm a clip again after this long. */
export const REWARM_MS = 10 * 60_000;
/** A short breath between files, so warming stays background work. */
const GAP_MS = 50;

type Tier = 'full' | 'head';

const warmedAt = new Map<string, number>();

async function drain(response: Response): Promise<void> {
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const reader = response.body?.getReader();
  if (!reader) return;
  for (;;) {
    const { done } = await reader.read();
    if (done) return;
  }
}

async function warmOne(url: string, tier: Tier, signal: AbortSignal): Promise<void> {
  if (tier === 'full') {
    await drain(await fetch(url, { signal }));
    return;
  }
  await drain(await fetch(url, { signal, headers: { Range: `bytes=0-${HEAD_BYTES - 1}` } }));
  await drain(await fetch(url, { signal, headers: { Range: `bytes=-${HEAD_BYTES}` } }));
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Warm `full` then `head`, skipping clips warmed recently. Stops on abort. */
export async function warmClips(
  full: readonly string[],
  head: readonly string[],
  signal: AbortSignal,
  now: () => number = Date.now,
): Promise<void> {
  const queue: Array<[string, Tier]> = [
    ...full.map((url): [string, Tier] => [url, 'full']),
    ...head.filter((url) => !full.includes(url)).map((url): [string, Tier] => [url, 'head']),
  ];
  for (const [url, tier] of queue) {
    if (signal.aborted) return;
    const key = `${tier}:${url}`;
    const last = warmedAt.get(key) ?? warmedAt.get(`full:${url}`);
    if (last !== undefined && now() - last < REWARM_MS) continue;
    try {
      await warmOne(url, tier, signal);
      warmedAt.set(key, now());
    } catch {
      // Aborted, or the file is missing: the wall's own load reports real
      // problems. Leave it unmarked so a later run tries again.
      if (signal.aborted) return;
    }
    await sleep(GAP_MS);
  }
}

/** Tests only. */
export function resetClipWarmer(): void {
  warmedAt.clear();
}
