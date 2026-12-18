import type { KioskController } from '@renderer/hooks/useKioskController';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import { StoriesPage, type StoriesSite } from '@layouts/components/stories/StoriesPage';
import { LottePageFrame } from './LottePageFrame';

const SITE: StoriesSite = {
  Frame: LottePageFrame,
  brand: { name: 'LOTTE', pin: lotteIconUrl('ico-location') },
  voice: {
    list: ['lotte.story.list'],
    empty: ['lotte.story.empty'],
    view: ['lotte.story.view'],
  },
};

/** 오늘의 사연 — see StoriesPage. */
export function LotteStories({ controller }: { controller: KioskController }): JSX.Element {
  return <StoriesPage controller={controller} site={SITE} />;
}
