import { describe, expect, it } from 'vitest';
import {
  MARKET_URL,
  MARKET_URL_BETA,
  WEB_EMBED_URLS,
  marketUrlFor,
} from '@shared/constants/webEmbeds';

describe('위드마켓 URL per channel', () => {
  it('the beta channel opens the store on dev.witmarket.net', () => {
    expect(marketUrlFor(true)).toBe('https://dev.witmarket.net/#/kiosk/store');
    expect(marketUrlFor(true)).toBe(MARKET_URL_BETA);
  });

  it('production opens witmarket.net', () => {
    expect(marketUrlFor(false)).toBe('https://witmarket.net/#/kiosk/store');
    expect(marketUrlFor(false)).toBe(MARKET_URL);
  });

  it('without a bootstrap payload (no __INITIAL_STATE__) it is the production store', () => {
    expect(WEB_EMBED_URLS.market).toBe(MARKET_URL);
  });
});
