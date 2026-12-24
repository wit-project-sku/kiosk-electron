/**
 * The site's 네비게이션 메뉴 rows, handed to every side rail on its pages.
 *
 * The rail's top button is always "Menu" (공통/좌측네비 10128:21400) and opens NavMenu with these
 * rows; HOME is the site's first row, since the rail has no 홈 button any more. Each site's kiosk
 * root builds its rows (Figma nav 10518:94898 — one list per site) and provides them here, so the
 * shared rail and the pages under it never know which site they are on.
 */
import { createContext, useContext, type ReactNode } from 'react';
import type { NavMenuItem } from './NavMenu';

export interface SiteMenu {
  items: readonly NavMenuItem[];
  /** Panel colour when it is not the site's --kiosk-primary (롯데 draws it a shade darker). */
  panelColor?: string;
}

const SiteMenuContext = createContext<SiteMenu | null>(null);

export function SiteMenuProvider({ menu, children }: { menu: SiteMenu; children: ReactNode }): JSX.Element {
  return <SiteMenuContext.Provider value={menu}>{children}</SiteMenuContext.Provider>;
}

/** The provided menu, or null on a kiosk that has not built one. */
export function useSiteMenu(): SiteMenu | null {
  return useContext(SiteMenuContext);
}
