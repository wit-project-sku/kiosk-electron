import { osanIconUrl } from '@renderer/assets/icons/osan';
import { SideRail, type SideRailProps } from '@layouts/components/SideRail';

/**
 * 오색시장's side rail — see SideRail. Its ♿ art does not invert, and the rail undoes
 * --osan-mode-push, the shift OsanKiosk gives a page under ♿.
 */
export function OsanLeftNav(props: Pick<SideRailProps, 'onHome' | 'onBack'>): JSX.Element {
  const a11y = osanIconUrl('home-accessibility');
  return (
    <SideRail
      {...props}
      icons={{ home: osanIconUrl('home-nav-home'), back: osanIconUrl('home-nav-back') }}
      a11yIcon={a11y && <img src={a11y} alt="" draggable={false} />}
      a11yLabel="베리어프리 모드"
      modePush="var(--osan-mode-push, 0px)"
    />
  );
}
