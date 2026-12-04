import { describe, expect, it } from 'vitest';
import { facilityBuilding, isAvenuel } from '@layouts/lotte/lotteSample';

describe('롯데 시설 안내 건물 탭', () => {
  it('splits 월드몰 into the mall and the tower', () => {
    expect(facilityBuilding('롯데월드몰 B1F', '월드몰')).toBe('월드몰');
    expect(facilityBuilding('롯데월드타워 1F', '월드몰')).toBe('타워');
  });

  it('puts 에비뉴엘 in the mall tab instead of a tab of its own', () => {
    expect(facilityBuilding('에비뉴엘 5F', '월드몰')).toBe('월드몰');
    expect(facilityBuilding('롯데월드타워 에비뉴엘 8F', '월드몰')).toBe('월드몰');
    expect(isAvenuel('에비뉴엘 5F')).toBe(true);
    expect(isAvenuel('롯데월드몰 5F')).toBe(false);
  });

  it('keeps a department store in one tab', () => {
    expect(facilityBuilding('롯데백화점 청량리점 3F', '청량리점')).toBe('청량리점');
  });
});
