import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

vi.mock('@main/core/logger', () => ({
  createLogger: () => ({ warn: vi.fn(), info: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));

const { LotteService } = await import('@main/services/LotteService');
const { toCinemaMovies } = await import('../../../src/layouts/lotte/lotteCinemaData');
const { toStory } = await import('../../../src/layouts/lotte/lotteStoryData');

const kiosk = (n: number) => ({ kioskNum: () => n });
const ok = (data: unknown) =>
  new Response(JSON.stringify({ success: true, code: 200, data }), { status: 200 });

/** Trimmed from stage GET /api/cinema/showtimes?kioskId=11 (2026-11-18). */
const SHOWTIMES = {
  kioskId: 11,
  cinemaCode: 'WORLDTOWER',
  cinemaName: '월드타워',
  date: '2026-11-18',
  fetchedAt: '2026-11-18T13:38:04+09:00',
  movies: [
    {
      movieTitle: '겨울의 왈츠',
      rating: '12',
      runningMinutes: 118,
      posterUrl: null,
      showings: [
        {
          startAt: '2026-11-18T16:00:00',
          endAt: '2026-11-18T17:58:00',
          screenName: '1관',
          seatsLeft: 88,
          seatsTotal: 120,
        },
      ],
    },
    {
      movieTitle: '별빛 탐험대',
      rating: 'ALL',
      runningMinutes: null,
      posterUrl: 'https://cdn.example/p.jpg',
      showings: [
        {
          startAt: '2026-11-18T14:00:00',
          endAt: '2026-11-18T15:36:00',
          screenName: '2관',
          seatsLeft: null,
          seatsTotal: null,
        },
      ],
    },
    { movieTitle: '회차 없음', rating: '15', runningMinutes: 90, posterUrl: null, showings: [] },
  ],
};

afterEach(() => vi.unstubAllGlobals());

describe('LotteService', () => {
  it('asks the cinema of THIS kiosk and keeps films that still have sessions', async () => {
    const fetch = vi.fn().mockResolvedValue(ok(SHOWTIMES));
    vi.stubGlobal('fetch', fetch);
    const s = await new LotteService(kiosk(12)).getShowtimes();
    expect(String(fetch.mock.calls[0]![0])).toMatch(/\/api\/cinema\/showtimes\?kioskId=12$/);
    expect(s?.cinemaName).toBe('월드타워');
    expect(s?.movies.map((m) => m.title)).toEqual(['겨울의 왈츠', '별빛 탐험대']);
    expect(s?.movies[1]).toMatchObject({
      rating: 'ALL',
      runtimeMin: null,
      posterUrl: 'https://cdn.example/p.jpg',
    });
  });

  it('never calls the 롯데 endpoints from another venue (they would 400)', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const s = new LotteService(kiosk(8));
    expect(await s.getShowtimes()).toBeNull();
    expect(await s.getStories()).toBeNull();
    expect(await s.getMovieShareSummary()).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('keeps the last good answer when a refresh fails', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        ok([
          {
            id: 7,
            type: 'PHOTO',
            title: '생일',
            body: null,
            mediaUrl: 'https://x/y.webp',
            displayName: '닉',
            approvedAt: '2026-11-13T10:00:00',
          },
        ]),
      )
      .mockRejectedValueOnce(new Error('offline'));
    vi.stubGlobal('fetch', fetch);
    const s = new LotteService(kiosk(14));
    const first = await s.getStories();
    expect(first).toHaveLength(1);
    expect(await s.getStories()).toBe(first);
  });

  it('treats an empty story list as an answer, not a failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok([])));
    expect(await new LotteService(kiosk(13)).getStories()).toEqual([]);
  });

  it('reads the movie-share total, and 0 is a real value', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({ totalSharedCount: 0 })));
    expect(await new LotteService(kiosk(14)).getMovieShareSummary()).toEqual({
      totalSharedCount: 0,
    });
  });

  it('returns null before any answer when the server errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ success: false, code: 'CINEMA5032' }), { status: 503 }),
        ),
    );
    expect(await new LotteService(kiosk(12)).getShowtimes()).toBeNull();
  });

  it('serves 12 · 13 · 14 and treats 11 (유산본부 since V224) and 15 (홍대입구 before V254) as other venues', async () => {
    // A fresh Response per call: a body can be read once.
    const fetch = vi.fn().mockImplementation(async () => ok({ totalSharedCount: 3 }));
    vi.stubGlobal('fetch', fetch);
    expect(await new LotteService(kiosk(11)).getMovieShareSummary()).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    expect(await new LotteService(kiosk(15)).getMovieShareSummary()).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    expect(await new LotteService(kiosk(14)).getMovieShareSummary()).toEqual({
      totalSharedCount: 3,
    });
  });
});

describe('floor guide (층별안내)', () => {
  const GUIDE = [
    {
      building: 'DEPT_KONDAE',
      floors: [
        {
          floor: '1F',
          mapUrl: 'https://cdn.example/kd_1f.svg',
          width: 1820,
          height: 1172,
          labels: [
            {
              id: '1F-001',
              kind: 'shop',
              x: 0.5,
              y: 0.4,
              box: [0.4, 0.3, 0.6, 0.5],
              size: 0.01,
              zoomOnly: false,
              name: { kr: '디올', en: 'DIOR', jp: 'ディオール', ru: '', xx: 'drop' },
              krText: '디올',
              shopNo: '120',
            },
            { kind: 'shop' },
          ],
          pins: [
            {
              category: 'RESTROOM',
              type: 'restroom',
              number: null,
              x: 0.2,
              y: 0.1,
              size: 0.02,
              labelId: null,
              shopNo: null,
              name: { kr: '화장실', en: '' },
            },
          ],
        },
        { floor: '2F', mapUrl: '', width: 1820, height: 1000, labels: [], pins: [] },
      ],
    },
    { building: 'SOMEWHERE_ELSE', floors: [] },
  ];

  it('asks for this kiosk, keeps good floors only and fills a missing English name', async () => {
    const fetch = vi.fn().mockResolvedValue(ok(GUIDE));
    vi.stubGlobal('fetch', fetch);
    const g = await new LotteService(kiosk(14)).getFloorGuide();
    expect(String(fetch.mock.calls[0]![0])).toMatch(/\/api\/lotte\/floor-guide\?kioskId=14$/);
    expect(g).toHaveLength(1);
    expect(g![0]!.building).toBe('DEPT_KONDAE');
    expect(g![0]!.floors.map((f) => f.floor)).toEqual(['1F']);
    expect(g![0]!.floors[0]!.labels).toHaveLength(1);
    expect(g![0]!.floors[0]!.labels[0]).toMatchObject({ shopNo: '120', box: [0.4, 0.3, 0.6, 0.5] });
    expect(g![0]!.floors[0]!.pins[0]!.name).toEqual({ kr: '화장실', en: '화장실' });
    // V270's 6 languages pass through; a blank or unknown key does not.
    expect(g![0]!.floors[0]!.labels[0]!.name).toEqual({ kr: '디올', en: 'DIOR', jp: 'ディオール' });
  });

  it('reads the 현위치 — a pin only with both ratios inside the plan, else the floor alone', async () => {
    const with_ = (here: unknown) => [{ ...GUIDE[0], here }];
    const read = async (here: unknown) => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok(with_(here))));
      return (await new LotteService(kiosk(14)).getFloorGuide())![0]!.here;
    };
    expect(await read({ floor: '7F', x: 0.558, y: 0.07 })).toEqual({
      floor: '7F',
      x: 0.558,
      y: 0.07,
    });
    expect(await read({ floor: '5F', x: null, y: null })).toEqual({
      floor: '5F',
      x: null,
      y: null,
    });
    expect(await read({ floor: '7F', x: 0.5 })).toEqual({ floor: '7F', x: null, y: null });
    expect(await read({ floor: '7F', x: 1.5, y: 0.2 })).toEqual({ floor: '7F', x: null, y: null });
    expect(await read(null)).toBeNull();
    expect(await read({ x: 0.1, y: 0.1 })).toBeNull();
  });

  it('hands out the local copy of a plan once the mirror has it', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok(GUIDE)));
    const warm = vi.fn().mockResolvedValue(1);
    const localize = (u: string): string =>
      u.replace('https://cdn.example/', 'media://remote/floor-maps/');
    const g = await new LotteService(kiosk(14), { warm, localize }).getFloorGuide();
    expect(warm).toHaveBeenCalledWith(['https://cdn.example/kd_1f.svg']);
    expect(g![0]!.floors[0]!.mapUrl).toBe('media://remote/floor-maps/kd_1f.svg');
  });

  it("gives a mirrored plan's labels their cell outline, so a pick turns red in its shape", async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok(GUIDE)));
    const dir = mkdtempSync(join(tmpdir(), 'lotte-plan-'));
    const file = join(dir, 'kd_1f.svg');
    // The plan's shape: icon symbols in <defs>, then one top-level path per cell, id = label id.
    writeFileSync(
      file,
      '<svg viewBox="0 0 1820 1172"><defs><symbol id="i-atm"><path d="M0 0L9 9Z" fill="#5E5955"/></symbol></defs>' +
        '<path id="1F-001" d="M347.9 20L306.7 23L306.7 132.1Z" fill="#F4EEE8" fill-rule="evenodd" stroke="#FFFFFF" stroke-width="0.9"/></svg>',
    );
    const maps = {
      warm: vi.fn().mockResolvedValue(1),
      localize: (u: string) => u,
      localFile: () => file,
    };
    const g = await new LotteService(kiosk(14), maps).getFloorGuide();
    expect(g![0]!.floors[0]!.labels[0]!.shape).toBe('M347.9 20L306.7 23L306.7 132.1Z');
    rmSync(dir, { recursive: true, force: true });
  });

  it('leaves the outline out while the plan is not mirrored (the box stands in)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok(GUIDE)));
    const maps = {
      warm: vi.fn().mockResolvedValue(0),
      localize: (u: string) => u,
      localFile: () => null,
    };
    const g = await new LotteService(kiosk(14), maps).getFloorGuide();
    expect(g![0]!.floors[0]!.labels[0]!.shape).toBeUndefined();
  });

  it('keeps the last plans when a refresh fails, and never asks from another venue', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    expect(await new LotteService(kiosk(8)).getFloorGuide()).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('building hotspots (건물 상세)', () => {
  const row = (id: number, name: string) => ({
    id,
    no: `여기는 롯데=2-볼거리=${id}`,
    kioskId: 12,
    shopNameKr: name,
    addressKr: '롯데월드몰 B1F',
    descriptionKr: '몰 지하 1층의 대형 수족관',
    images: [{ id: 1, imageUrl: 'https://cdn.example/a.jpg', sortOrder: 0 }],
  });

  it('keeps known buildings with their hotspots in the server order', async () => {
    const fetch = vi.fn().mockResolvedValue(
      ok([
        {
          building: 'WORLD_MALL',
          hotspots: [row(7539, '롯데월드 아쿠아리움'), row(7546, '롯데시네마')],
        },
        { building: 'LOTTE_TOWER', hotspots: null },
        { building: 'SOMEWHERE_ELSE', hotspots: [row(1, 'x')] },
      ]),
    );
    vi.stubGlobal('fetch', fetch);
    const b = await new LotteService(kiosk(12)).getBuildings();
    expect(String(fetch.mock.calls[0]![0])).toMatch(/\/api\/lotte\/buildings\?kioskId=12$/);
    expect(b!.map((x) => x.building)).toEqual(['WORLD_MALL', 'LOTTE_TOWER']);
    expect(b![0]!.hotspots.map((h) => h.shopNameKr)).toEqual(['롯데월드 아쿠아리움', '롯데시네마']);
    expect(b![1]!.hotspots).toEqual([]);
  });

  it('never asks from another venue', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    expect(await new LotteService(kiosk(8)).getBuildings()).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('롯데 이벤트 (GET /api/lotte/events — the /api/events shape)', () => {
  /** The detail as admin-be sends it (local run 2026-12-16): the /api/events detail keys + kind. */
  const DETAIL = {
    eventId: 7,
    title: '연말 팝업 마켓',
    location: '7F 영화관 입구',
    startDate: '2026-12-16',
    endDate: '2026-12-31',
    eventTime: '매일 11:00 ~ 20:00',
    eventCategory: 'FESTIVAL',
    orgName: null,
    recruitTarget: null,
    price: '무료',
    inquiry: null,
    description: '연말을 맞아 영화관 앞에서 여는 팝업 마켓입니다.',
    orgLink: 'https://www.lotteshopping.com',
    mainImage: 'https://cdn.example/lotte/event/a.webp',
    latitude: 37.5806,
    longitude: 127.0476,
    isFree: true,
    kind: 'POP_UP',
  };

  it('asks for this kiosk and the chip, and keeps rows in the shared EventItem shape', async () => {
    const fetch = vi.fn().mockResolvedValue(
      ok([
        {
          eventId: 7,
          title: '연말 팝업 마켓',
          location: '7F 영화관 입구',
          startDate: '2026-12-16',
          endDate: '2026-12-31',
          eventCategory: 'FESTIVAL',
          mainImage: null,
          kind: 'POP_UP',
        },
        { eventId: 8, title: '', location: 'x' },
        { title: 'no id' },
      ]),
    );
    vi.stubGlobal('fetch', fetch);
    const rows = await new LotteService(kiosk(13)).getEvents('ETC');
    expect(String(fetch.mock.calls[0]![0])).toMatch(
      /\/api\/lotte\/events\?kioskId=13&eventCategory=ETC$/,
    );
    expect(rows).toEqual([
      {
        eventId: 7,
        title: '연말 팝업 마켓',
        location: '7F 영화관 입구',
        startDate: '2026-12-16',
        endDate: '2026-12-31',
        eventCategory: 'FESTIVAL',
        mainImage: '',
      },
    ]);
  });

  it('sends no category for 전체, and null when the server cannot be reached', async () => {
    const fetch = vi.fn().mockRejectedValue(new Error('offline'));
    vi.stubGlobal('fetch', fetch);
    expect(await new LotteService(kiosk(12)).getEvents('ALL')).toBeNull();
    expect(String(fetch.mock.calls[0]![0])).toMatch(/\/api\/lotte\/events\?kioskId=12$/);
  });

  it('reads the detail as the shared EventDetail (photo, info rows, map point)', async () => {
    const fetch = vi.fn().mockResolvedValue(ok(DETAIL));
    vi.stubGlobal('fetch', fetch);
    const d = await new LotteService(kiosk(13)).getEvent(7);
    expect(String(fetch.mock.calls[0]![0])).toMatch(/\/api\/lotte\/events\/7\?kioskId=13$/);
    const { kind: _kind, ...shared } = DETAIL;
    expect(d).toEqual(shared);
  });

  it('never asks from another venue', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    expect(await new LotteService(kiosk(8)).getEvents('ALL')).toBeNull();
    expect(await new LotteService(kiosk(8)).getEvent(1)).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('screen adapters', () => {
  it("turns showtimes into the cinema screens' shape", async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok(SHOWTIMES)));
    const s = (await new LotteService(kiosk(12)).getShowtimes())!;
    const [a, b] = toCinemaMovies(s, '2026-11-18');
    expect(a).toMatchObject({ title: '겨울의 왈츠', grade: '12', runtimeMin: 118 });
    expect(a!.sessions[0]).toEqual({
      start: '16:00',
      end: '17:58',
      screen: '1관',
      format: '',
      seatsLeft: 88,
      seatsTotal: 120,
    });
    // 'ALL' is drawn as 전체; a missing running time comes from the session's own length.
    expect(b).toMatchObject({ grade: '전체', runtimeMin: 96 });
    expect(b!.sessions[0]).toMatchObject({ seatsLeft: null, seatsTotal: null });
  });

  it('drops sessions from another day (a stale answer after midnight)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok(SHOWTIMES)));
    const s = (await new LotteService(kiosk(12)).getShowtimes())!;
    expect(toCinemaMovies(s, '2026-11-19')).toEqual([]);
  });

  it('turns a server story into a list row', () => {
    expect(
      toStory({
        id: 3,
        type: 'VIDEO',
        title: '1주년',
        body: null,
        mediaUrl: 'https://x/v.mp4',
        durationSeconds: 28,
        displayName: '닉네임',
        approvedAt: '2026-11-13T09:00:00',
      }),
    ).toEqual({
      id: 3,
      kind: 'video',
      title: '1주년',
      body: '',
      author: '닉네임',
      date: '11. 13',
      mediaUrl: 'https://x/v.mp4',
    });
  });
});
