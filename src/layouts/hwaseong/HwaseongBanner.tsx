import { hwaseongIconUrl } from '@renderer/assets/icons/hwaseong';
import { PromoBanner, type PromoBannerProps } from '@layouts/components/PromoBanner';

/** 화성휴게소's promo — see PromoBanner. */
export function HwaseongBanner(props: PromoBannerProps): JSX.Element {
  return <PromoBanner {...props} fallback={hwaseongIconUrl('fg-banner')} />;
}
