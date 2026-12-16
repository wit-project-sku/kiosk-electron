import { describe, expect, it } from 'vitest';
import { parseNotice } from '../../../src/layouts/lotte/lotteNotice';

describe('parseNotice (롯데 홈 공지)', () => {
  it('turns <b>…</b> into bold runs and newlines into spaces', () => {
    expect(parseNotice('<b>롯데백화점 청량리점</b>에\n오신 것을')).toEqual([
      { text: '롯데백화점 청량리점', bold: true },
      { text: '에' },
      { text: ' ' },
      { text: '오신 것을' },
    ]);
  });

  it('reads a mistyped second open tag as a close, and leaves other brackets as text', () => {
    expect(parseNotice('<B>A<b> B <AR 체험>')).toEqual([
      { text: 'A', bold: true },
      { text: ' B <AR 체험>' },
    ]);
  });
});
