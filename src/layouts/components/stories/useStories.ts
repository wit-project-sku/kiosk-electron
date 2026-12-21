import { useEffect } from 'react';
import { create } from 'zustand';
import { isOk } from '@shared/types/result';
import type { LotteStory } from '@shared/types/lotte';

/** New approvals show up within this long while the page is open. */
const POLL_MS = 60 * 1000;

/** Kept outside the page, so that coming back does not blank it while the next answer is on its way. */
const useStoryStore = create<{ stories: LotteStory[] | null }>(() => ({ stories: null }));

/** This kiosk's approved stories (7 days, ordered by the admin, then newest); null until an answer. */
export function useStories(): LotteStory[] | null {
  useEffect(() => {
    let alive = true;
    const load = (): void => {
      void window.api.lotte.getStories().then((answer) => {
        if (alive && isOk(answer) && answer.value) {
          useStoryStore.setState({ stories: answer.value });
        }
      });
    };
    load();
    const timer = setInterval(load, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);
  return useStoryStore((s) => s.stories);
}
