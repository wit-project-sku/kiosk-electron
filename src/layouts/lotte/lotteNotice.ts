/**
 * The home notice (시트 `Home_Notice@<site>`) as bold/plain runs — the 제주 home's
 * parseNotice (JejuHome.tsx), which the 인사동 home reads the same way.
 *
 * The sheet authors the notice with literal `<b>…</b>` markers and hard newlines,
 * e.g. `<b>롯데백화점 청량리점</b>에 오신 것을…`. Without this they render as
 * visible tag text. `.noticeText b` in LotteHome.module.css carries the 700.
 *
 * - Tags are matched forgivingly (case, inner spaces, `<strong>`), since they are
 *   typed into a cell by hand.
 * - An opening tag TOGGLES: `<b>A<b> B` — an open typed where a close was meant —
 *   would otherwise run the weight to the end of the notice.
 * - Anything else in angle brackets stays text.
 * - `\n` / `<br>` become spaces: the notice re-flows to the 977px box and the
 *   three rows the red rule is drawn for, not to the sheet's hand breaks.
 */
export interface NoticeRun {
  text: string;
  bold?: boolean;
}

const BOLD_TAG = /<\s*\/?\s*(?:b|strong)\s*>/i;
const CLOSING_TAG = /<\s*\//;
const BREAK_TAG = /^<\s*br\s*\/?\s*>$/i;
const NOTICE_TOKENS = /(<\s*\/?\s*(?:b|strong)\s*>|<\s*br\s*\/?\s*>|\r?\n)/gi;

export function parseNotice(text: string): NoticeRun[] {
  const runs: NoticeRun[] = [];
  let bold = false;
  for (const tok of text.split(NOTICE_TOKENS)) {
    if (!tok) continue;
    if (BOLD_TAG.test(tok)) {
      // A close always clears; an open flips.
      bold = CLOSING_TAG.test(tok) ? false : !bold;
      continue;
    }
    if (tok === '\n' || tok === '\r\n' || BREAK_TAG.test(tok)) {
      runs.push({ text: ' ' });
      continue;
    }
    runs.push(bold ? { text: tok, bold: true } : { text: tok });
  }
  return runs;
}
