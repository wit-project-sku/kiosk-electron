import type { ReactNode } from 'react';

/** The sheet's own markup. */
export const SHEET_TAG = /<\/?(?:b|color)(?:=[^>]*)?>/gi;

/** Body copy with its `**…**` runs in `boldClass`. */
export function renderRich(text: string, boldClass: string | undefined): ReactNode {
  return text.split('**').map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className={boldClass}>
        {part}
      </strong>
    ) : (
      part
    ),
  );
}

/** A heading in the site's colour with its tail in `tailClass` (black in the frames): what follows a
 *  leading `<color>` span, else a closing 이란?. */
export function renderHeading(text: string, tailClass: string | undefined): ReactNode {
  const m = /^<color=[^>]*>([\s\S]*?)<\/color>([\s\S]*)$/i.exec(text);
  const plain = text.replace(SHEET_TAG, '');
  const [head, tail] = m
    ? [m[1], m[2]]
    : plain.endsWith('이란?')
      ? [plain.slice(0, -'이란?'.length), '이란?']
      : [plain, ''];
  return tail ? (
    <>
      {head}
      <span className={tailClass}>{tail}</span>
    </>
  ) : (
    head
  );
}
