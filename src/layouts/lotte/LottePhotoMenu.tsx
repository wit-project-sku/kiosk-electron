/**
 * 롯데's "Menu" on the AR착장 (shared photo workflow) rail, as on every other 롯데 page
 * (LotteSideRail, 공통/좌측네비 10128:21400). The photo screens take no controller, so LotteKiosk
 * hands its own down through LotteControllerContext; with no provider (every other kiosk) the
 * panel draws nothing.
 *
 * The photo screens draw the button (NavMenuButton) inside their rail and this panel at their
 * root — NavMenu fills its positioned parent, so it cannot live inside the 85-wide rail.
 */
import { createContext, useContext } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { NavMenu } from '@layouts/components/navMenu/NavMenu';
import { LOTTE_MENU_RED, useLotteMenuItems } from './lotteMenu';

export const LotteControllerContext = createContext<KioskController | null>(null);

interface Props {
  open: boolean;
  onClose: () => void;
}

export function LottePhotoMenu(props: Props): JSX.Element | null {
  const controller = useContext(LotteControllerContext);
  return controller ? <Panel controller={controller} {...props} /> : null;
}

function Panel({ controller, open, onClose }: Props & { controller: KioskController }): JSX.Element {
  const items = useLotteMenuItems(controller);
  return <NavMenu open={open} onClose={onClose} items={items} color={LOTTE_MENU_RED} />;
}
