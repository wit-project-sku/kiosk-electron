import { describe, expect, it } from 'vitest';
import { LOTTE_KIOSK_NUMS, lotteShopsFor } from '@layouts/lotte/lotteSample';
import { movieShareLink, storySubmitLink } from '@layouts/lotte/lotteLinks';

// The 롯데 kiosks are W012~W015, and the server files them under 12~15 (sights rows, /api/kiosks/{n},
// the WITS pages). Hand-kept 11~13 lists outlived the renumbering and left 건대 · 홍대 out.
describe('롯데 kiosk numbers', () => {
  it('are the location table\'s 롯데 sites', () => {
    expect([...LOTTE_KIOSK_NUMS].sort()).toEqual([12, 13, 14, 15]);
  });

  it('give every 롯데 site its own WITS page', () => {
    expect(movieShareLink('W012')).toBe('https://www.witsapp.net/with/kiosks/12/movie-share');
    expect(movieShareLink('W014')).toBe('https://www.witsapp.net/with/kiosks/14/movie-share');
    expect(storySubmitLink('W015')).toBe('https://www.witsapp.net/with/kiosks/15/today-story');
    expect(movieShareLink('W011')).toBeNull();
  });

  it('never stand one site\'s collected stores in for another', () => {
    expect(lotteShopsFor('W015')).toEqual([]);
    expect(lotteShopsFor('W013').every((s) => s.kioskId === 13)).toBe(true);
    expect(lotteShopsFor('W013').length).toBeGreaterThan(0);
  });
});
