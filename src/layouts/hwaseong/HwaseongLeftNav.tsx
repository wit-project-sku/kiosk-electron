import { hwaseongIconUrl } from '@renderer/assets/icons/hwaseong';
import { SideRail, type SideRailProps } from '@layouts/components/SideRail';

/**
 * 화성휴게소's side rail — see SideRail. The rail undoes
 * --hwaseong-mode-push, the shift HwaseongKiosk gives a page under ♿.
 */
export function HwaseongLeftNav(props: Pick<SideRailProps, 'onHome' | 'onBack'>): JSX.Element {
  return (
    <SideRail
      {...props}
      backIcon={hwaseongIconUrl('home-nav-back')}
      modePush="var(--hwaseong-mode-push, 0px)"
    />
  );
}
