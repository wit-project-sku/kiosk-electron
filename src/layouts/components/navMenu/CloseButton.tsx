/**
 * 공통/닫기 아이콘 (Figma 10128:21435): a 125 white disc ringed in the accent (6) with an X of
 * two 86-long strokes (8). Only the 네비게이션 메뉴 uses it for now, so it lives here; move it up to
 * components/ when another overlay needs it. The accent
 * defaults to the site's --kiosk-primary; pass `color` for a panel drawn in another red. Size and
 * position come from `className` (the art scales with the box).
 */
import type { CSSProperties } from 'react';
import styles from './CloseButton.module.css';

export interface CloseButtonProps {
  onClick: () => void;
  className?: string;
  color?: string;
  label?: string;
}

export function CloseButton({ onClick, className = '', color, label = '닫기' }: CloseButtonProps): JSX.Element {
  const style = color ? ({ color } as CSSProperties) : undefined;
  return (
    <button type="button" className={`${styles.close} ${className}`} style={style} onClick={onClick} aria-label={label}>
      <svg viewBox="0 0 125 125" aria-hidden="true">
        <circle cx="62.5" cy="62.5" r="59.5" fill="#fff" stroke="currentColor" strokeWidth="6" />
        <path d="M32 32 93 93M93 32 32 93" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
      </svg>
    </button>
  );
}
