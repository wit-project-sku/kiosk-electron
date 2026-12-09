import { beforeAll, describe, expect, it } from 'vitest';
import {
  clipsForPlayKey,
  clipsForScreen,
  idleClips,
  initSubtitles,
  initVideoFiles,
  normalizeClipIndexKeys,
  videoSetFor,
} from '@renderer/lib/videoMap';
import type { VideoEntry, VideoFilesBySet } from '@shared/types/subtitle';

/** VideoSubtitle_LOCI's play keys (admin-be V249), files `LOCI=<Key>.mp4`. */
const KEYS = [
  'Weather_Sunny',
  'Weather_Rain',
  'Weather_Cold',
  'CinemaInfo-1',
  'CinemaInfo-2',
  ...Array.from({ length: 10 }, (_, i) => `Default-${i + 1}`),
  'Search',
  'Search_Enter',
  'Search_Detail',
  ...['KR', 'EN', 'JP', 'CH', 'VN', 'ID', 'TH', 'RU'].map((l) => `ChangeLanguage_${l}`),
  'AISearch-1',
  'AISearch-2',
  'WITHMarket-1',
  'Event-1',
  'Event-2',
  'ToEat',
  'ToEat_Category',
  'ToEat_Detail',
  'ToBuy',
  'ToBuy_Category',
  'ToBuy_Detail',
  'Cinema-1',
  'Cinema-2',
  'FilmShare-1',
  'FilmShare-2',
  'Here-1',
  'Here-2',
  'Here-3',
  'Greeting-1',
  'Greeting-2-1',
  'Greeting-2-2',
  'Greeting-2-3',
  'Greeting-3-1',
  'Greeting-3-2',
  'Greeting-3-3',
  'Story-1',
  'Story-2',
  'Building-1',
  'Building-2',
  'SmartHealth-1',
  'Photo',
  'Photo_SelectHanbok',
  'Photo_Creating-1',
  'Photo_Creating-2',
  'Photo_Creating-3',
  'Photo_Complete',
  'HanbokExplain',
  'Toilet',
];
/** WITHMarket-1 has no footage yet. */
const ON_DISK = KEYS.filter((k) => k !== 'WITHMarket-1');

const text = (s: string): VideoEntry['subtitle'] => ({ ko: s, en: s, ja: s, zh: s });
const entries: VideoEntry[] = KEYS.map((key) => ({
  key,
  file: `LOCI=${key}`,
  subtitle: text(key),
  label: text("롯데 앰버서더 '로씨'"),
  buttonId: null,
  sortOrder: 0,
}));
const fileOf = (url: string): string =>
  decodeURIComponent(url.split('/').pop() ?? '').replace(/\.mp4$/, '');
const filesFor = (screen: string, kiosk: 'W012' | 'W013' | 'W014' | 'W015' = 'W013'): string[] =>
  clipsForScreen(screen, 'ko', kiosk).map((c) => fileOf(c.url));

describe('롯데 (W012–W015) — 로씨 clips per screen', () => {
  beforeAll(() => {
    initVideoFiles({ lotte: ON_DISK.map((k) => `LOCI=${k}.mp4`) } as unknown as VideoFilesBySet);
    // As CustomerDisplay does: `-N` suffixes become the clip index first.
    for (const kiosk of ['W012', 'W013', 'W014', 'W015'] as const)
      initSubtitles(normalizeClipIndexKeys(entries, kiosk), kiosk);
  });

  it('every 롯데 branch plays from the one lotte folder', () => {
    for (const kiosk of ['W012', 'W013', 'W014', 'W015'] as const)
      expect(videoSetFor(kiosk)).toBe('lotte');
  });

  it.each([
    ['search', ['LOCI=Search']],
    ['search_enter', ['LOCI=Search_Enter']],
    ['search_detail', ['LOCI=Search_Detail']],
    ['ai_search', ['LOCI=AISearch-1']],
    ['ai_result', ['LOCI=AISearch-2']],
    ['events', ['LOCI=Event-1', 'LOCI=Event-2']],
    ['eat', ['LOCI=ToEat']],
    ['eat_category', ['LOCI=ToEat_Category']],
    ['eat_detail', ['LOCI=ToEat_Detail']],
    ['shop', ['LOCI=ToBuy']],
    ['shop_category', ['LOCI=ToBuy_Category']],
    ['shop_detail', ['LOCI=ToBuy_Detail']],
    ['cinema', ['LOCI=Cinema-1']],
    ['cinema_session', ['LOCI=Cinema-2']],
    ['cinema_info', ['LOCI=CinemaInfo-1', 'LOCI=CinemaInfo-2']],
    ['movie_share', ['LOCI=FilmShare-1', 'LOCI=FilmShare-2']],
    ['stories', ['LOCI=Story-1', 'LOCI=Story-2']],
    ['about_facility', ['LOCI=Here-1']],
    ['about_sights', ['LOCI=Here-2']],
    ['about_nearby', ['LOCI=Here-3']],
    ['building', ['LOCI=Building-2']],
    ['building_intro', ['LOCI=Building-1']],
    ['building_events', ['LOCI=Building-1']],
    ['building_hotspots', ['LOCI=Building-2']],
    ['hello_intro', ['LOCI=Greeting-1']],
    ['hello_hobby', ['LOCI=Greeting-2-1', 'LOCI=Greeting-2-2', 'LOCI=Greeting-2-3']],
    ['hello_health', ['LOCI=Greeting-3-1', 'LOCI=Greeting-3-2', 'LOCI=Greeting-3-3']],
    ['fillme', ['LOCI=SmartHealth-1']],
    ['restroom', ['LOCI=Toilet']],
    ['photo', ['LOCI=Photo']],
    ['photo_guide', ['LOCI=Photo_SelectHanbok']],
    ['photo_creating', ['LOCI=Photo_Creating-1', 'LOCI=Photo_Creating-2', 'LOCI=Photo_Creating-3']],
    ['photo_complete', ['LOCI=Photo_Complete']],
    ['hanbok_explain', ['LOCI=HanbokExplain']],
  ])('%s → %j', (screen, files) => {
    expect(filesFor(screen)).toEqual(files);
  });

  it('home idles through Default-1~10 in number order', () => {
    expect(filesFor('home')).toEqual(Array.from({ length: 10 }, (_, i) => `LOCI=Default-${i + 1}`));
    expect(idleClips('ko', 'W015').map((c) => fileOf(c.url))[0]).toBe('LOCI=Default-1');
  });

  it('the language screen plays the picked language', () => {
    expect(clipsForScreen('language', 'ko', 'W013').map((c) => fileOf(c.url))).toEqual([
      'LOCI=ChangeLanguage_KR',
    ]);
    expect(clipsForScreen('language', 'ru', 'W013').map((c) => fileOf(c.url))).toEqual([
      'LOCI=ChangeLanguage_RU',
    ]);
  });

  it('the weather card plays its condition', () => {
    expect(clipsForPlayKey('Weather_Rain', 'ko', 'W014').map((c) => fileOf(c.url))).toEqual([
      'LOCI=Weather_Rain',
    ]);
  });

  it('위드마켓 has no footage yet, so it falls back to the idle reel', () => {
    expect(filesFor('market')[0]).toBe('LOCI=Default-1');
  });

  it('every clip on disk is reachable from some screen, the weather card or the language screen', () => {
    const screens = [
      'home',
      'search',
      'search_enter',
      'search_detail',
      'ai_search',
      'ai_result',
      'events',
      'eat',
      'eat_category',
      'eat_detail',
      'shop',
      'shop_category',
      'shop_detail',
      'cinema',
      'cinema_session',
      'cinema_info',
      'movie_share',
      'stories',
      'about_facility',
      'about_sights',
      'about_nearby',
      'building_events',
      'building_hotspots',
      'hello_intro',
      'hello_hobby',
      'hello_health',
      'fillme',
      'restroom',
      'photo',
      'photo_guide',
      'photo_creating',
      'photo_complete',
      'hanbok_explain',
    ];
    const reached = new Set(screens.flatMap((s) => filesFor(s)));
    for (const l of ['ko', 'en', 'ja', 'zh', 'vi', 'id', 'th', 'ru'] as const)
      for (const c of clipsForScreen('language', l, 'W013')) reached.add(fileOf(c.url));
    for (const w of ['Weather_Sunny', 'Weather_Rain', 'Weather_Cold'])
      for (const c of clipsForPlayKey(w, 'ko', 'W013')) reached.add(fileOf(c.url));
    expect(ON_DISK.map((k) => `LOCI=${k}`).filter((f) => !reached.has(f))).toEqual([]);
  });
});
