import { useEffect } from 'react';

/**
 * Tell the customer display which state a 롯데 page is in — a tab, a stage —
 * so Monitor 2 plays that state's 로시 clip (videoMap LOTTE_SCREEN_TO_VIDEO_KEY).
 * `controller.navigate()` only reports the page itself; the page reports the rest.
 * `null` reports nothing (the page's own entry clip stays).
 */
export function useReportScreen(screen: string | null): void {
  useEffect(() => {
    if (screen) void window.api.kiosk.setScreen(screen);
  }, [screen]);
}
