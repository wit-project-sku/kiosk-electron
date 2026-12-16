import { hwaseongIconUrl } from '@renderer/assets/icons/hwaseong';
import { SideRail, type SideRailProps } from '@layouts/components/SideRail';

/**
 * 화성휴게소's side rail — see SideRail. Its ♿ art does not invert, and the rail undoes
 * --hwaseong-mode-push, the shift HwaseongKiosk gives a page under ♿.
 */
export function HwaseongLeftNav(props: Pick<SideRailProps, 'onHome' | 'onBack'>): JSX.Element {
  const a11y = hwaseongIconUrl('home-accessibility');
  return (
    <SideRail
      {...props}
      icons={{ home: hwaseongIconUrl('home-nav-home'), back: hwaseongIconUrl('home-nav-back') }}
      a11yIcon={a11y && <img src={a11y} alt="" draggable={false} />}
      a11yLabel="베리어프리 모드"
      modePush="var(--hwaseong-mode-push, 0px)"
    />
  );
}
