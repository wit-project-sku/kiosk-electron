import { describe, expect, it } from 'vitest';
import {
  LOTTE_SUBTITLE_TAB,
  SHEET_FIRST_SUBTITLE_TABS,
  parseJejuSubtitleSheet,
  subtitleParseFor,
} from '../../../src/main/services/JejuSubtitleSheet';

const LANGS = ['KR', 'EN', 'JP', 'CN', 'VN', 'ID', 'TH', 'RU'];
const row = (file: string, main: string, label: string): string[] => [
  '01', file, '1)VIDEO=LOCI=BUILD LIVE(dev.team)',
  main, `${main} (en)`, '', '', '', '', '', '',
  label, 'LOTTE Ambassador "LOCI"', '', '', '', '', '', '',
  '홈 대기', '설명',
];

// VideoSubtitle_LOCI as the Sheets API returns it: a banner, the notes, the block titles, then the
// header (row 4), whose `파일명 (Key)` column is the file and the key at once.
const LOCI_ROWS: string[][] = [
  ['운영팀> 1번 모니터> AI모델 영상 자막 + 우측상단 표기'],
  ['*유의사항\n자막 텍스트는 키오스크 화면에 2줄까지만 표시되어야 함.'],
  ['', '', '', '메인 자막', '', '', '', '', '', '', '', '우측상단 서브타이틀', '', '', '', '', '', '', '', '재생조건', '설명'],
  ['ICON-NO', '파일명 (Key)', '비디오 폴더명', ...LANGS, ...LANGS, 'Condition', 'Description'],
  row('LOCI=Weather_Sunny', '오늘 서울은 맑고 화창해요!', "롯데 앰버서더 '로씨'"),
  row('LOCI=Default-1', '안녕하세요, 롯데 앰버서더 \'로씨\'예요!', "롯데 앰버서더 '로씨'"),
];

describe('롯데 VideoSubtitle_LOCI', () => {
  it('is read first, like 제주\'s tab', () => {
    expect(SHEET_FIRST_SUBTITLE_TABS.LOTTE).toBe(LOTTE_SUBTITLE_TAB);
    expect(SHEET_FIRST_SUBTITLE_TABS.JEJU_AIRPORT).toBe('VideoSubtitle_귤이');
    expect(SHEET_FIRST_SUBTITLE_TABS.INSADONG).toBeUndefined();
  });

  it('takes the key from the file name, as the CMS playKey', () => {
    const { entries } = parseJejuSubtitleSheet(LOCI_ROWS, subtitleParseFor('LOTTE'));
    expect(entries.map((e) => [e.key, e.file])).toEqual([
      ['Weather_Sunny', 'LOCI=Weather_Sunny'],
      ['Default-1', 'LOCI=Default-1'],
    ]);
  });

  it('splits the subtitle and the 우측상단 label', () => {
    const [sunny] = parseJejuSubtitleSheet(LOCI_ROWS, subtitleParseFor('LOTTE')).entries;
    expect(sunny?.subtitle.ko).toBe('오늘 서울은 맑고 화창해요!');
    expect(sunny?.subtitle.en).toBe('오늘 서울은 맑고 화창해요! (en)');
    expect(sunny?.label.ko).toBe("롯데 앰버서더 '로씨'");
    expect(sunny?.label.en).toBe('LOTTE Ambassador "LOCI"');
    // The 비디오 폴더명 cell names a Drive folder, not a video set.
    expect(sunny?.set).toBeUndefined();
  });
});
