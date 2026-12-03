import { useTheme } from '../../theme/ThemeContext';
import { SideNav } from '../SideNav';
import '../../styles/donation.css';
import './KioskShell.css';

interface KioskShellProps {
  children: React.ReactNode;
}

/**
 * Root of the 기부 screens. Laid out 1:1 on the kiosk's 2160px-wide portrait
 * artboard (the kiosk layout scales the artboard, not this shell). Every donation
 * style is nested under `.donation-root`, and the route's colours (D6) are CSS
 * variables on this element, so nothing leaks into the rest of the kiosk.
 */
export function KioskShell({ children }: KioskShellProps) {
  const { rootStyle } = useTheme();

  return (
    <div className="donation-root" style={rootStyle}>
      <div className="kiosk-content">
        {children}
        <SideNav />
      </div>
    </div>
  );
}
