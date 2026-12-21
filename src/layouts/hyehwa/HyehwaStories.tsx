import type { ComponentProps, CSSProperties } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { hyehwaIconUrl } from '@renderer/assets/icons/hyehwa';
import { StoriesPage, type StoriesSite } from '@layouts/components/stories/StoriesPage';
import { HyehwaPageFrame } from './HyehwaPageFrame';

/** The list runs to the page's foot: no banner. */
function StoriesFrame(props: ComponentProps<StoriesSite['Frame']>): JSX.Element {
  return <HyehwaPageFrame {...props} showBanner={false} />;
}

const SITE: StoriesSite = {
  Frame: StoriesFrame,
  brand: { name: 'HYEHWA', pin: hyehwaIconUrl('location-pin-light') },
  // 롯데's red on ink becomes 혜화's own: the page in the main colour, its accents in the light one.
  vars: {
    '--story-page': 'var(--kiosk-primary)',
    '--story-accent': 'var(--kiosk-secondary)',
    '--story-on-accent': 'var(--kiosk-primary)',
    '--story-soft': 'var(--kiosk-secondary)',
    '--story-media': 'rgba(0, 0, 0, 0.2)',
  } as CSSProperties,
};

/** 오늘의 사연 — 롯데's page in 혜화's colours; see StoriesPage. */
export function HyehwaStories({ controller }: { controller: KioskController }): JSX.Element {
  return <StoriesPage controller={controller} site={SITE} />;
}
