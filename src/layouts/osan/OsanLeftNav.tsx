import { osanIconUrl } from '@renderer/assets/icons/osan';
import { SideRail, type SideRailProps } from '@layouts/components/SideRail';

/**
 * 오색시장's side rail — see SideRail. The rail undoes
 * --osan-mode-push, the shift OsanKiosk gives a page under ♿.
 */
export function OsanLeftNav(props: Pick<SideRailProps, 'onHome' | 'onBack'>): JSX.Element {
  return (
    <SideRail
      {...props}
      backIcon={osanIconUrl('home-nav-back')}
      modePush="var(--osan-mode-push, 0px)"
    />
  );
}
