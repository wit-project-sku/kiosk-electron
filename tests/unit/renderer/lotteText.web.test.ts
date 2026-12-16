import { describe, expect, it } from 'vitest';
import { ltLines } from '../../../src/layouts/lotte/lotteText';

describe('ltLines', () => {
  it('breaks a cell at the sheet marker \\n and at real line breaks', () => {
    expect(ltLines('NoSuchKey_ForTest', 'ko', '당신의 모든 순간\\n롯데 잠실점')).toEqual(['당신의 모든 순간', '롯데 잠실점']);
    expect(ltLines('NoSuchKey_ForTest', 'ko', '한 줄\n두 줄')).toEqual(['한 줄', '두 줄']);
    expect(ltLines('NoSuchKey_ForTest', 'ko', '한 줄')).toEqual(['한 줄']);
  });
});
