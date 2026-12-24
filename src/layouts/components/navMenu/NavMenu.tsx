/**
 * 네비게이션 메뉴 — the kiosk-wide menu the side rail's "Menu" disc opens (Figma
 * 공통/네비게이션 메뉴 10128:21420 · 공통_네비게이션 메뉴_open 10128:25480, 2026-12-16).
 *
 * A red panel against the artboard's right edge (1240 wide, top 572, left corners 80) over a 65%
 * dim. Its title ("Menu") sits over a white rule, a close disc at its top right, and one row per
 * destination: the name, then a bar and a short description.
 *
 *   · Opening slides the panel in from the right edge with ease-in while the dim fades in.
 *   · Closing (X or a tap on the dim) reverses it with ease-out.
 *   · Picking a row closes the menu and goes straight there. The site decides what "there" is,
 *     and the screen's own 뒤로 then behaves as it always does; the menu does not come back.
 *
 * Drawn first for 롯데 but site-neutral: the rows, the title and the colour are props, so another
 * site only builds its own list (see lotteMenu.ts). Its parts are components of their own, as in
 * Figma: the row is NavMenuRow (공통/네비게이션 메뉴/항목), the X is CloseButton (공통/닫기 아이콘). The parent must be the page's 2160 × 3840
 * artboard root, as for the side rail.
 */
import type { CSSProperties } from 'react';
import { CloseButton } from './CloseButton';
import { NavMenuRow } from './NavMenuRow';
import styles from './NavMenu.module.css';

export interface NavMenuItem {
  /** Stable key, also the analytics label's fallback. */
  id: string;
  title: string;
  /** The short line after the bar; omitted rows draw the name alone. */
  subtitle?: string;
  onSelect: () => void;
  /** Drawn but inert, as the site's home draws the same button (준비중). */
  disabled?: boolean;
}

export interface NavMenuProps {
  open: boolean;
  onClose: () => void;
  items: readonly NavMenuItem[];
  /** Heading over the rule. Default "Menu", as drawn for every language. */
  title?: string;
  /** Panel colour. Default the site's --kiosk-primary. */
  color?: string;
  closeLabel?: string;
}

export function NavMenu({
  open,
  onClose,
  items,
  title = 'Menu',
  color,
  closeLabel = '닫기',
}: NavMenuProps): JSX.Element {
  /* Always in the DOM, parked off-screen and hidden while closed: a menu mounted at the moment it
     opens has no painted start position, so the first open after a reload jumped straight in.
     Opening only flips `.in`; the CSS slides and fades both ways (visibility waits for the slide
     out). */
  const style = color ? ({ '--nav-menu-bg': color } as CSSProperties) : undefined;
  return (
    <div className={`${styles.root} ${open ? styles.in : ''}`} style={style} aria-hidden={!open} inert={!open}>
      <button type="button" className={styles.dim} onClick={onClose} aria-label={closeLabel} tabIndex={-1} />
      <nav className={styles.panel} aria-label={title}>
        <div className={styles.head}>
          <span className={styles.title}>{title}</span>
          <span className={styles.rule} />
        </div>
        <CloseButton className={styles.close} color="var(--nav-menu-bg)" onClick={onClose} label={closeLabel} />
        <ul className={styles.list}>
          {items.map((item) => (
            <li key={item.id}>
              <NavMenuRow
                title={item.title}
                subtitle={item.subtitle}
                disabled={item.disabled}
                onClick={() => {
                  onClose();
                  item.onSelect();
                }}
              />
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

/**
 * The rail's "Menu" disc (공통/좌측네비 10128:21400, top button): 85 across, the site's primary,
 * "Menu" in white Bold 27.84. Where it goes is the rail's business — pass a positioning class.
 */
export function NavMenuButton({
  onClick,
  className = '',
  disabled = false,
  label = '메뉴',
}: {
  onClick: () => void;
  className?: string;
  disabled?: boolean;
  label?: string;
}): JSX.Element {
  return (
    <button
      type="button"
      className={`${styles.menuBtn} ${className}`}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
    >
      Menu
    </button>
  );
}
