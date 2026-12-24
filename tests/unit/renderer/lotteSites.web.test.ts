import { describe, expect, it } from 'vitest';
import { LOTTE_KIOSK_NUMS, lotteShopsFor } from '@layouts/lotte/lotteSample';
import { movieShareLink } from '@layouts/lotte/lotteLinks';
import { storySubmitLink } from '@layouts/components/stories/storyLink';

// The 롯데 kiosks are W012~W014, and the server files them under 12~14 (sights rows, /api/kiosks/{n},
// the WITS pages; 홍대입구 is 14 since V254). Hand-kept lists outlived renumberings before.
describe('롯데 kiosk numbers', () => {
  it("are the location table's 롯데 sites", () => {
    expect([...LOTTE_KIOSK_NUMS].sort()).toEqual([12, 13, 14]);
  });

  it('give every 롯데 site its own WITS page', () => {
    expect(movieShareLink('W012')).toBe('https://www.witsapp.net/with/kiosks/12/movie-share');
    expect(movieShareLink('W014')).toBe('https://www.witsapp.net/with/kiosks/14/movie-share');
    expect(storySubmitLink('W014')).toBe('https://www.witsapp.net/with/kiosks/14/today-story');
    // 혜화 has 오늘의 사연 too, but no 영화 나눔.
    expect(storySubmitLink('W015')).toBe('https://www.witsapp.net/with/kiosks/15/today-story');
    expect(storySubmitLink('W005')).toBeNull();
    expect(movieShareLink('W015')).toBeNull();
    expect(movieShareLink('W011')).toBeNull();
  });

  it("never stand one site's collected stores in for another", () => {
    // 홍대입구 (W014) has no collected list; 건대's old W014 rows must not stand in for it.
    expect(lotteShopsFor('W014')).toEqual([]);
    expect(lotteShopsFor('W013').every((s) => s.kioskId === 13)).toBe(true);
    expect(lotteShopsFor('W013').length).toBeGreaterThan(0);
  });
});
