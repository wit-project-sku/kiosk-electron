// The 상세 save QR (direction-fe ?shopdirection): the 롯데 건물 안 길안내 rides in the URL (2026-12-16).
import { describe, expect, it } from 'vitest';
import { buildDetailCardSaveUrlForQr } from '@renderer/lib/detailCardSave';

const ORIGIN = 'https://example.test';
const query = (url: string | null): URLSearchParams =>
  new URLSearchParams((url ?? '').split('?')[1] ?? '');

describe('buildDetailCardSaveUrlForQr', () => {
  it('keeps the plain QR as it was', () => {
    expect(buildDetailCardSaveUrlForQr({ lang: 'ko', from: 'eat', shopId: 7 }, ORIGIN)).toBe(
      `${ORIGIN}/?shopdirection&id=7&lang=ko`,
    );
  });

  it('carries the indoor way: kiosk, building, floors, means, points and cell', () => {
    const url = buildDetailCardSaveUrlForQr(
      {
        lang: 'en',
        from: 'buy',
        shopId: 6199,
        kioskNo: 13,
        indoor: {
          building: 'DEPT_CHEONGNYANGNI',
          fromFloor: '7F',
          toFloor: '3F',
          via: 'ELEVATOR',
          fromVia: { x: 0.21758, y: 0.04144 },
          toVia: { x: 0.935491, y: 0.79696 },
          cellId: '3F-016',
        },
      },
      ORIGIN,
    );
    const q = query(url);
    expect(url).toMatch(/^https:\/\/example\.test\/\?shopdirection&/);
    expect(q.get('k')).toBe('13');
    expect(q.get('ib')).toBe('DEPT_CHEONGNYANGNI');
    expect(q.get('if')).toBe('7F');
    expect(q.get('it')).toBe('3F');
    expect(q.get('iv')).toBe('ELEVATOR');
    expect(q.get('fv')).toBe('0.2176,0.0414');
    expect(q.get('tv')).toBe('0.9355,0.797');
    expect(q.get('ic')).toBe('3F-016');
  });

  it('leaves out the points and cell the server does not have', () => {
    const q = query(
      buildDetailCardSaveUrlForQr(
        {
          lang: 'ko',
          from: 'buy',
          shopId: 1,
          kioskNo: 12,
          indoor: {
            building: 'WORLD_MALL',
            fromFloor: '5F',
            toFloor: '5F',
            via: 'WALK',
            fromVia: null,
            toVia: null,
            cellId: null,
          },
        },
        ORIGIN,
      ),
    );
    expect(q.get('iv')).toBe('WALK');
    expect(q.has('fv')).toBe(false);
    expect(q.has('tv')).toBe(false);
    expect(q.has('ic')).toBe(false);
  });
});
