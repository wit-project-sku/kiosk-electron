import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { TabRow, type TabRowProps } from '@layouts/components/TabRow';

/** ♿: the row drops to the foot of the page, within reach. */
const LOW_REACH_TOP = 3600;

/** 롯데's tab row — see TabRow. */
export function LotteTabRow<Id extends string>(props: Omit<TabRowProps<Id>, 'top'>): JSX.Element {
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  return <TabRow {...props} top={lowReach ? LOW_REACH_TOP : undefined} />;
}
