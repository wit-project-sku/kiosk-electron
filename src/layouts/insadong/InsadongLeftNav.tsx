import { iconUrl } from '@renderer/assets/icons/insadong';
import { SideRail, type SideRailProps } from '@layouts/components/SideRail';

/** 인사동's side rail — see SideRail. */
export function InsadongLeftNav(props: Pick<SideRailProps, 'onHome' | 'onBack'>): JSX.Element {
  return <SideRail {...props} icons={{ home: iconUrl('home-btn'), back: iconUrl('back-arrow') }} />;
}
