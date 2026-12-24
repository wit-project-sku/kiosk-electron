import { useRef, useState } from 'react';
import { HangulComposer } from '../keyboard/hangul';
import { typeKey } from '../keyboard/typeKey';
import type { KeyAction } from '../keyboard/VirtualKeyboard';

export interface SearchTyping {
  /** What the field shows, as it is being typed. */
  query: string;
  /** The on-screen keyboard is up. */
  typing: boolean;
  openKeyboard: () => void;
  closeKeyboard: () => void;
  applyKey: (action: KeyAction) => void;
  /** Empty the field and close the keyboard. */
  clear: () => void;
}

/** A search field's text and keyboard. Enter closes the keyboard and hands over the trimmed text. */
export function useSearchTyping(initial: string, onEnter: (text: string) => void): SearchTyping {
  const composer = useRef<HangulComposer | null>(null);
  if (!composer.current) {
    composer.current = new HangulComposer();
    composer.current.reset(initial);
  }
  const [query, setQuery] = useState(initial);
  const [typing, setTyping] = useState(false);

  const applyKey = (action: KeyAction): void => {
    const c = composer.current!;
    if (action.type !== 'enter') {
      typeKey(c, action);
      setQuery(c.value);
      return;
    }
    setTyping(false);
    setQuery(c.value);
    onEnter(c.value.trim());
  };

  const clear = (): void => {
    composer.current?.reset('');
    setQuery('');
    setTyping(false);
  };

  return {
    query,
    typing,
    openKeyboard: () => setTyping(true),
    closeKeyboard: () => setTyping(false),
    applyKey,
    clear,
  };
}
