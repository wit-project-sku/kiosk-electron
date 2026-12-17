import { osanIconUrl } from '@renderer/assets/icons/osan';
import { PromoBanner, type PromoBannerProps } from '@layouts/components/PromoBanner';

/** 오색시장's promo — see PromoBanner. */
export function OsanBanner(props: PromoBannerProps): JSX.Element {
  return <PromoBanner {...props} fallback={osanIconUrl('banner')} />;
}
