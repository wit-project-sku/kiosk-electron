import { hwaseongIconUrl } from '@renderer/assets/icons/hwaseong';
import { PageBg } from '@layouts/components/PageBg';

/**
 * The one 화성휴게소 page background: the watercolour `page-bg` art at 60% over
 * white, covering the full 2160×3840 artboard. Every Hwaseong page draws this
 * same component — no page brings its own background image.
 */
export function HwaseongPageBg(): JSX.Element {
  return <PageBg src={hwaseongIconUrl('page-bg')} opacity={0.6} />;
}
