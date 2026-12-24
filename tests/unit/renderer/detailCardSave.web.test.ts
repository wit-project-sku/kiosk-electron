// The 상세 save QR (direction-fe ?shopdirection). The 롯데 건물 안 길안내 has its own page and link
// (lotteShopPageUrl, lotteLinks.web.test.ts).
import { describe, expect, it } from 'vitest';
import { buildDetailCardSaveUrlForQr } from '@renderer/lib/detailCardSave';

const ORIGIN = 'https://example.test';

describe('buildDetailCardSaveUrlForQr', () => {
  it('keeps the plain QR as it was', () => {
    expect(buildDetailCardSaveUrlForQr({ lang: 'ko', from: 'eat', shopId: 7 }, ORIGIN)).toBe(
      `${ORIGIN}/?shopdirection&id=7&lang=ko`,
    );
  });
});
