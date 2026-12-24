import type { HangulComposer } from './hangul';
import type { KeyAction } from './VirtualKeyboard';

/** Apply one typed key to the composer. Enter is not typing: each screen decides what it does. */
export function typeKey(
  composer: HangulComposer,
  action: Exclude<KeyAction, { type: 'enter' }>,
): void {
  switch (action.type) {
    case 'jamo':
      composer.inputJamo(action.value);
      break;
    case 'literal':
      composer.inputLiteral(action.value);
      break;
    case 'space':
      composer.inputLiteral(' ');
      break;
    case 'backspace':
      composer.backspace();
      break;
  }
}
