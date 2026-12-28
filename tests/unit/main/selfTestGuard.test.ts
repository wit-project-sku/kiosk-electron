import { describe, expect, it } from 'vitest';
import { IpcChannels } from '@shared/ipc/channels';
import { SELF_TEST_BLOCKED_CHANNELS } from '@main/ipc/selfTestGuard';

/**
 * Every invoke channel the invisible self-test window may call: pure reads.
 * A new channel must land in exactly one of the two lists — a write left off the
 * blocked list would let the menu walk record stats or move the customer display.
 */
const READS = new Set([
  'image:list',
  'settings:get',
  'display:getState',
  'system:getMonitors',
  'system:getVersion',
  'app:bootstrap',
  'session:listRecent',
  'template:list',
  'sync:stats',
  'sync:listByStatus',
  'camera:listDevices',
  'camera:getSelected',
  'photo:getOptions',
  'photo:getWorkflow',
  'photo:getResultDataUrl',
  'motion:get',
  'onAir:get',
  'spotDiff:getRound',
  'language:get',
  'weather:get',
  'weather:getForecast',
  'mapTiles:session',
  'mapTiles:copyright',
  'flights:get',
  'sailings:get',
  'exchange:get',
  'subtitles:get',
  'videos:list',
  'shops:list',
  'attractions:list',
  'attractions:listByInitial',
  'buttons:list',
  'banners:list',
  'backgrounds:list',
  'outfits:get',
  'events:get',
  'events:recommend',
  'events:detail',
  'traffic:expressway',
  'lotte:showtimes',
  'lotte:stories',
  'lotte:movie-share-summary',
  'lotte:floor-guide',
  'lotte:buildings',
  'lotte:events',
  'lotte:event-detail',
  'lotte:course-recommend',
  'lotte:course-interests',
  'donations:get',
  'jejuCourse:recommend',
  'jejuCourse:picker',
  'insaCourse:recommend',
  'update:getStatus',
  'footfall:getRuntime',
  'footfall:status',
  'footfall:getStats',
  'autoShot:plan',
  'selfTest:cameraPlan',
]);

describe('self-test window IPC guard', () => {
  it('classifies every invoke channel as a read or a blocked write', () => {
    const unclassified = Object.values(IpcChannels).filter(
      (c) => !READS.has(c) && !SELF_TEST_BLOCKED_CHANNELS.has(c),
    );
    expect(unclassified).toEqual([]);
  });

  it('never lists a channel as both', () => {
    expect([...READS].filter((c) => SELF_TEST_BLOCKED_CHANNELS.has(c))).toEqual([]);
  });

  it('blocks everything that records, moves the display or starts a photo', () => {
    for (const c of [
      'stats:menuTouch',
      'analytics:track',
      'kiosk:setScreen',
      'photo:startWorkflow',
      'autoShot:run',
      'donations:submit',
      'donations:uploadPhoto',
      'donations:pay',
      'donations:cancelPending',
    ])
      expect(SELF_TEST_BLOCKED_CHANNELS.has(c)).toBe(true);
  });
});
