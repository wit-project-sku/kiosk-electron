import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime } from '@layouts/components/kioskDate';
import { langCode } from '@layouts/components/langCode';
import { HangulComposer } from '@layouts/components/keyboard/hangul';
import { typeKey } from '@layouts/components/keyboard/typeKey';

describe('kioskDate', () => {
  const morning = new Date(2026, 0, 5, 6, 7);

  it('writes the sub-page date, zero-padded, with the English weekday', () => {
    expect(formatDate(morning)).toBe('2026-01-05(Mon)');
  });

  it('adds the 24-hour clock for the home header', () => {
    expect(formatDateTime(morning)).toBe('2026-01-05(Mon)  ㅣ  06:07');
    expect(formatDateTime(new Date(2026, 11, 20, 23, 59))).toBe('2026-12-20(Sun)  ㅣ  23:59');
  });
});

describe('langCode', () => {
  it('labels the language button as the picker does (JP, CN, VN — not JA, ZH, VI)', () => {
    const langs = ['ko', 'en', 'ja', 'zh', 'vi', 'th', 'ru', 'id'] as const;
    expect(langs.map(langCode)).toEqual(['KR', 'EN', 'JP', 'CN', 'VN', 'TH', 'RU', 'ID']);
  });

  it('falls back to the upper-cased code for a language the picker does not list', () => {
    expect(langCode('es')).toBe('ES');
  });
});

describe('typeKey', () => {
  it('composes hangul, adds spaces and literals, and deletes', () => {
    const composer = new HangulComposer();
    for (const value of ['ㅎ', 'ㅏ', 'ㄴ']) typeKey(composer, { type: 'jamo', value });
    typeKey(composer, { type: 'space' });
    typeKey(composer, { type: 'literal', value: 'A' });
    expect(composer.value).toBe('한 A');
    typeKey(composer, { type: 'backspace' });
    expect(composer.value).toBe('한 ');
  });
});
