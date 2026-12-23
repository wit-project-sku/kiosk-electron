import type { Lang } from '@renderer/lib/i18n';
import { sheetText } from '@renderer/lib/loc';

type Copy = Readonly<Partial<Record<Lang, string>>>;

/** A site's 공지 of the "여기는 …" kind: a title, and lines that roll with a picture each. */
export interface MascotNotice {
  title: Copy;
  /** In order. The first is the mascot's. */
  lines: readonly { art: string | undefined; text: Copy }[];
}

/**
 * NoticePanel's `text` and `feature` of a site's notice. The sheet's rows come first —
 * `Notice_Mascot_Title`, `Notice_Mascot_Content`, then `_2`, `_3` … — and the site's copy until
 * they exist.
 */
export function mascotNotice(
  { title, lines }: MascotNotice,
  lang: Lang,
): { text: string[]; feature: { arts: string[]; title: string } } {
  return {
    text: lines.map((line, i) =>
      sheetText(`Notice_Mascot_Content${i ? `_${i + 1}` : ''}`, lang, line.text),
    ),
    feature: {
      arts: lines.flatMap((line) => line.art ?? []),
      title: sheetText('Notice_Mascot_Title', lang, title),
    },
  };
}
