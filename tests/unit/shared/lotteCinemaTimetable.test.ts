// A-06 상영시간 안내 · 시안 1 (WIT-WITH 10061:12426): chips, halls in order, low seats.
import { describe, expect, it } from 'vitest';
import {
  hallsOf,
  isSpecialHall,
  passesFilter,
  seatsLow,
} from '../../../src/layouts/lotte/lotteCinemaData';

const s = (start: string, screen: string) => ({
  start,
  end: '',
  screen,
  format: '',
  seatsLeft: 10,
  seatsTotal: 100,
});

describe('상영시간 안내 시안 1', () => {
  it('reads 스페셜관 from a named hall, not a numbered one', () => {
    expect(isSpecialHall('샤롯데')).toBe(true);
    expect(isSpecialHall('수퍼플렉스')).toBe(true);
    expect(isSpecialHall('3관')).toBe(false);
    expect(isSpecialHall('')).toBe(false);
  });

  it('keeps 2시간 이내 and 19시 이후 to their sessions', () => {
    expect(passesFilter(s('18:00', '1관'), 'soon', '16:00')).toBe(true);
    expect(passesFilter(s('18:01', '1관'), 'soon', '16:00')).toBe(false);
    expect(passesFilter(s('19:00', '1관'), 'evening', '10:00')).toBe(true);
    expect(passesFilter(s('18:59', '1관'), 'evening', '10:00')).toBe(false);
    expect(passesFilter(s('09:00', '1관'), 'all', '10:00')).toBe(true);
  });

  it('groups by hall: named halls first as they come, then 1관 · 2관 · 10관, times in order', () => {
    const halls = hallsOf([
      s('20:00', '10관'),
      s('19:00', '2관'),
      s('18:00', '수퍼플렉스'),
      s('17:00', '샤롯데'),
      s('16:00', '2관'),
    ]);
    expect(halls.map((h) => h.screen)).toEqual(['수퍼플렉스', '샤롯데', '2관', '10관']);
    expect(halls[2]!.sessions.map((x) => x.start)).toEqual(['16:00', '19:00']);
  });

  it('turns 남은 좌석 red under a fifth of the hall', () => {
    expect(seatsLow(14, 105)).toBe(true);
    expect(seatsLow(24, 105)).toBe(false);
    expect(seatsLow(null, 105)).toBe(false);
    expect(seatsLow(0, 0)).toBe(false);
  });
});

describe('관 종류 (one shared table)', () => {
  it('gives the named halls their line and every other hall 2D', async () => {
    const { hallType } = await import('../../../src/layouts/lotte/lotteCinemaData');
    expect(hallType('샤롯데', 'ko')).toBe('2D · LASER');
    expect(hallType('수퍼플렉스 G', 'en')).toBe('2D · 4K');
    expect(hallType('씨네컴포트 3관', 'en')).toBe('Recliner');
    expect(hallType('3관', 'ko')).toBe('2D');
    expect(hallType('', 'ko')).toBe('');
  });
});

describe('SAMPLE: two more hall rows per movie', () => {
  it('adds 샤롯데 (+40 min) and 수퍼플렉스 (+70 min), none past midnight', async () => {
    const { withSampleHalls, hallsOf } = await import('../../../src/layouts/lotte/lotteCinemaData');
    const [m] = withSampleHalls([
      {
        title: 'A',
        grade: null,
        runtimeMin: 100,
        sessions: [s('17:30', '1관'), s('23:10', '1관')],
      },
    ]);
    expect(
      hallsOf(m!.sessions)
        .filter((h) => h.screen !== '수퍼4D')
        .map((h) => [h.screen, h.sessions.map((x) => x.start)]),
    ).toEqual([
      ['샤롯데', ['18:10', '23:50']],
      ['수퍼플렉스', ['18:40']],
      ['1관', ['17:30', '23:10']],
    ]);
  });
});

describe('SAMPLE: a hall past four sessions', () => {
  it('gives the first movie a 수퍼4D row of six (the rest none)', async () => {
    const { withSampleHalls, hallsOf } = await import('../../../src/layouts/lotte/lotteCinemaData');
    const [a, b] = withSampleHalls([
      { title: 'A', grade: null, runtimeMin: 100, sessions: [s('10:00', '1관')] },
      { title: 'B', grade: null, runtimeMin: 100, sessions: [s('10:00', '2관')] },
    ]);
    const fourD = hallsOf(a!.sessions).find((h) => h.screen === '수퍼4D');
    expect(fourD?.sessions.map((x) => x.start)).toEqual([
      '10:20',
      '10:55',
      '11:30',
      '12:05',
      '12:40',
      '13:15',
    ]);
    expect(hallsOf(b!.sessions).some((h) => h.screen === '수퍼4D')).toBe(false);
  });
});
