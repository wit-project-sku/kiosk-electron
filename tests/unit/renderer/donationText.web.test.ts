import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  donationT,
  formatWon,
  oneLine,
  pickText,
  splitAroundLogo,
} from '../../../src/renderer/src/features/donation/i18n/useDonationText';
import {
  DONATION_STRINGS,
  type DonationLang,
} from '../../../src/renderer/src/features/donation/i18n/donationStrings';
import { useKioskStore } from '../../../src/renderer/src/store/kioskStore';

const LANGS: DonationLang[] = ['ko', 'en', 'ja', 'zh', 'vi', 'th', 'ru', 'id'];
const FEATURE_DIR = resolve(__dirname, '../../../src/renderer/src/features/donation');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

afterEach(() => {
  useKioskStore.setState({ translations: {} });
});

describe('donationT', () => {
  it('answers in the visitor language from the built-in table', () => {
    expect(donationT('Donation_Common_Donate', 'en')).toBe('Donate');
    expect(donationT('Donation_Common_Donate', 'ko')).toBe('기부하기');
    expect(donationT('Donation_Common_Donate', 'ja')).toBe('寄付する');
  });

  it('falls back to Korean when the translation is empty', () => {
    useKioskStore.setState({
      translations: { Donation_Test_OnlyKorean: { ko: '한국어만', en: '' } },
    });
    expect(donationT('Donation_Test_OnlyKorean', 'en')).toBe('한국어만');
  });

  it('returns the key itself when nobody knows it', () => {
    expect(donationT('Donation_Test_NoSuchKey', 'en')).toBe('Donation_Test_NoSuchKey');
  });

  it('lets a filled sheet cell override the built-in copy, cell by cell', () => {
    useKioskStore.setState({
      translations: { Donation_Common_Donate: { ko: '기부', en: 'Give now', ja: '' } },
    });
    expect(donationT('Donation_Common_Donate', 'en')).toBe('Give now');
    // ja empty in the sheet → the built-in Japanese, not the sheet's Korean
    expect(donationT('Donation_Common_Donate', 'ja')).toBe('寄付する');
  });

  it('fills {placeholders}', () => {
    expect(donationT('Donation_Overlay_Seconds', 'ko', { n: 30 })).toBe('30초');
    expect(donationT('Donation_SchoolCert_GradYear', 'en', { year: 2020 })).toBe('Class of 2020');
  });

  it('narrows unsupported languages to Korean', () => {
    expect(donationT('Donation_Common_Donate', 'es')).toBe('기부하기');
  });
});

describe('pickText', () => {
  it('uses the server text for the visitor language', () => {
    expect(pickText({ kr: '가', en: 'A', ch: '甲' }, '가', 'en')).toBe('A');
    expect(pickText({ kr: '가', en: 'A', ch: '甲' }, '가', 'zh')).toBe('甲');
  });

  it('falls back when the translation is empty or missing', () => {
    expect(pickText({ kr: '가', en: '' }, '가', 'en')).toBe('가');
    expect(pickText({ kr: '가' }, '가', 'ru')).toBe('가');
    expect(pickText(null, '기본', 'en')).toBe('기본');
    expect(pickText(undefined, '기본', 'ja')).toBe('기본');
  });
});

describe('formatWon', () => {
  it('writes 원 for Korean and ₩ for everyone else', () => {
    expect(formatWon(10000, 'ko')).toBe('10,000원');
    expect(formatWon(10000, 'en')).toBe('₩10,000');
    expect(formatWon(1234567, 'vi')).toBe('₩1,234,567');
  });
});

describe('copy helpers', () => {
  it('splits partner copy around the logo', () => {
    expect(splitAroundLogo('이 캠페인은 {logo}와 함께합니다.')).toEqual([
      '이 캠페인은 ',
      '와 함께합니다.',
    ]);
    expect(splitAroundLogo('no logo')).toEqual(['no logo', '']);
  });

  it('joins sheet line breaks into one line', () => {
    expect(oneLine('a\nb')).toBe('a b');
    expect(oneLine('a\\nb')).toBe('a b');
  });
});

describe('built-in donation table', () => {
  it('fills all eight languages for every key', () => {
    for (const [key, row] of Object.entries(DONATION_STRINGS)) {
      expect(key).toMatch(/^Donation_[A-Za-z0-9]+_[A-Za-z0-9_]+$/);
      for (const lang of LANGS) {
        expect(row[lang]?.trim(), `${key}.${lang}`).toBeTruthy();
      }
    }
  });

  it('keeps the same placeholders in every language', () => {
    for (const [key, row] of Object.entries(DONATION_STRINGS)) {
      const names = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join(',');
      for (const lang of LANGS) {
        expect(names(row[lang]), `${key}.${lang}`).toBe(names(row.ko));
      }
    }
  });

  it('has a row for every Donation_* key the screens use', () => {
    const used = new Set<string>();
    for (const file of sourceFiles(FEATURE_DIR)) {
      if (file.endsWith('donationStrings.ts')) continue;
      for (const m of readFileSync(file, 'utf8').matchAll(/['"](Donation_[A-Za-z0-9_]+)['"]/g)) {
        used.add(m[1]!);
      }
    }
    // keys built at runtime: organizer fallbacks and the privacy policy lines
    for (const id of ['savethechildren', 'unicef', 'goodneighbors', 'school']) {
      used.add(`Donation_Org_${id}`);
    }
    const privacy: Record<number, number> = { 1: 3, 2: 3, 3: 1, 4: 4, 5: 4, 6: 1, 7: 2 };
    for (const [section, count] of Object.entries(privacy)) {
      for (let i = 1; i <= count; i++) used.add(`Donation_Privacy_S${section}_Line${i}`);
    }
    expect(used.size).toBeGreaterThan(100);
    const missing = [...used].filter((key) => !(key in DONATION_STRINGS));
    expect(missing).toEqual([]);
  });
});
