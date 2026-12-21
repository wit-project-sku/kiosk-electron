import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { BannerSlot } from './BannerSlot';

export interface PromoBannerProps {
  onClick: () => void;
}

/** The 가상 한복 promo: the server's banners, else the site's own art. */
export function PromoBanner({
  onClick,
  fallback,
}: PromoBannerProps & { fallback: string | undefined }): JSX.Element {
  const src = useRotatingBanner(fallback);
  return <BannerSlot src={src} onClick={onClick} label="가상 한복 체험" layer={1} />;
}
