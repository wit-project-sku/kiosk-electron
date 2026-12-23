import { useEffect } from 'react';
import { warmClips } from '@renderer/lib/clipWarmer';

/**
 * Invisible clip warmer for the customer display.
 *
 * The wall's screen switch is only as fast as the incoming clip's first
 * decoded frame; this makes sure that by the time a clip IS asked for, its
 * bytes are already in the OS file cache, so the wall's own load starts from
 * memory, not cold disk.
 *
 * Two tiers:
 *  - `auto`: the clips one tap away from the current screen (sibling tabs —
 *    see siblingClipUrls). The first 8 MB and the tail, refreshed per screen.
 *  - `metadata`: every screen's entry clip. Header and tail only (where the
 *    moov of a non-faststart mp4 lives), which is cheap.
 *
 * It renders nothing. It used to render hidden <video> elements, which kept up
 * to 36 media pipelines alive in this window; see clipWarmer.ts for why that
 * was dropped after the 2026-12-16 OOM.
 */
interface ClipPrefetchProps {
  /** First 8 MB and tail (few — the current screen's one-tap neighbours). */
  auto: string[];
  /** Header and tail only (broad — every screen's entry clip). */
  metadata: string[];
}

export function ClipPrefetch({ auto, metadata }: ClipPrefetchProps): null {
  // Keyed on the URL lists' contents, not the array identity, so a re-render
  // with the same clips does not restart the run.
  const autoKey = auto.join('\n');
  const metadataKey = metadata.join('\n');
  useEffect(() => {
    const lead = autoKey ? autoKey.split('\n') : [];
    const head = metadataKey ? metadataKey.split('\n') : [];
    if (lead.length === 0 && head.length === 0) return undefined;
    const controller = new AbortController();
    void warmClips(lead, head, controller.signal);
    return () => controller.abort();
  }, [autoKey, metadataKey]);
  return null;
}
