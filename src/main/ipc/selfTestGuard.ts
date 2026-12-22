import type { WebContents } from 'electron';

/**
 * The invisible self-test window (SelfTestWindow) runs the real kiosk screen so
 * its menus can be walked — but nothing it does may reach the outside world.
 * Every IPC call from it passes through here (registry.handle): reads are
 * served as for the kiosk, while anything that records, moves the customer
 * display, starts a photo, changes a setting or pays is refused.
 *
 * A denylist rather than an allowlist: the walk must see the same data the
 * visitor would, and a new read channel must not silently break it. A new
 * WRITE channel has to be added here — tests/unit/main/selfTestGuard.test.ts
 * lists every channel and fails on one that is neither read nor blocked.
 */
export const SELF_TEST_BLOCKED_CHANNELS: ReadonlySet<string> = new Set([
  'image:import',
  'image:saveCapture',
  'image:delete',
  'settings:update',
  'display:setState',
  'display:open',
  'display:close',
  'display:toggleFullscreen',
  'analytics:track',
  'analytics:report',
  'session:start',
  'session:end',
  'template:upsert',
  'sync:retry',
  'camera:setPreferred',
  'photo:startWorkflow',
  'photo:selectClothing',
  'photo:selectStyle',
  'photo:beginCountdown',
  'photo:armGestureGate',
  'photo:holdCountdown',
  'photo:resumeCountdown',
  'photo:captureAndGenerate',
  'photo:setHoldResult',
  'photo:revealResult',
  'photo:deferResultDisplay',
  'photo:releaseResultDisplay',
  'photo:reset',
  'motion:start',
  'motion:report',
  'motion:stop',
  'tryon:prepare',
  'tryon:start',
  'tryon:switchOutfit',
  'tryon:takePhoto',
  'tryon:stop',
  'tryon:openLive',
  'tryon:report',
  'tryon:submitPhoto',
  'language:set',
  'kiosk:setScreen',
  'kiosk:playWeatherVideo',
  'kiosk:switchLocation',
  'kiosk:setupApply',
  'kiosk:setupLaunch',
  'stats:menuTouch',
  'update:checkNow',
  'update:installNow',
  'footfall:report',
  'footfall:cameraClaim',
  'autoShot:run',
  'selfTest:cameraResult',
  'donations:submit',
  'donations:uploadPhoto',
  'donations:pay',
  'donations:cancelPending',
]);

const selfTestSenders = new Set<number>();

/** Mark a webContents as the self-test window's. Forgotten when it is destroyed. */
export function markSelfTestSender(contents: WebContents): void {
  const id = contents.id;
  selfTestSenders.add(id);
  contents.once('destroyed', () => selfTestSenders.delete(id));
}

export function isBlockedForSelfTest(channel: string, senderId: number): boolean {
  return selfTestSenders.has(senderId) && SELF_TEST_BLOCKED_CHANNELS.has(channel);
}
