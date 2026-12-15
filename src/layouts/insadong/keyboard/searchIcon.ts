import type { MouseEvent } from 'react';
import type { KeyAction } from './VirtualKeyboard';

/**
 * Marks an element that a tap on FloatingKeyboard's backdrop is handed to. The backdrop covers the
 * whole artboard while the keyboard is open, so without it a tap on a search field's magnifier
 * would only close the keyboard.
 */
export const KEYBOARD_PASS_ATTR = 'data-keyboard-pass';

/**
 * Props for a search field's magnifier, on every layout (2026-12-15): with something typed, a tap
 * searches exactly as the keyboard's Enter does; with nothing typed it opens the keyboard, as a tap
 * on the field does. The tap stops there, so the field's own handler does not run as well.
 */
export function searchIconProps(
  query: string,
  onKey: (action: KeyAction) => void,
  open: () => void,
): { 'data-keyboard-pass': ''; onClick: (e: MouseEvent) => void } {
  return {
    [KEYBOARD_PASS_ATTR]: '',
    onClick: (e) => {
      e.stopPropagation();
      if (query.trim()) onKey({ type: 'enter' });
      else open();
    },
  };
}
