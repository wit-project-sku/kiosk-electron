import { join } from 'node:path';
import { BrowserWindow, screen } from 'electron';
import { is } from '@electron-toolkit/utils';
import type { BootstrapData } from '@shared/ipc/contracts';
import { applyWebContentsSecurity } from '@main/core/security';
import { markSelfTestSender } from '@main/ipc/selfTestGuard';
import { baseWebPreferences, RENDERER_DIR, rendererUrl } from './windowConfig';
import { bootstrapArguments } from './MainWindow';

/** The renderer reads this to mount SelfTestDriver instead of the cameras (lib/selfTestMode). */
export const SELF_TEST_QUERY = 'selftest';

/**
 * An invisible copy of the kiosk screen for the boot self-test's menu walk.
 *
 * Offscreen rendering paints without ever showing a window, so the visitor's
 * screen is untouched (verified 2026-11-30: a hidden window opened 뭐먹지 and
 * drew the shop list while the real kiosk stayed on home). It is muted, never
 * focused, and every IPC call that would write anything is refused for it
 * (selfTestGuard). Destroy it as soon as the walk ends — it is a second full
 * renderer.
 */
export function createSelfTestWindow(bootstrap: BootstrapData): BrowserWindow {
  const { bounds } = screen.getPrimaryDisplay();
  const window = new BrowserWindow({
    width: bounds.width,
    height: bounds.height,
    show: false,
    frame: false,
    focusable: false,
    skipTaskbar: true,
    backgroundColor: '#0b0d12',
    webPreferences: {
      ...baseWebPreferences(bootstrapArguments(bootstrap)),
      offscreen: true,
      backgroundThrottling: false,
    },
  });
  markSelfTestSender(window.webContents);
  window.webContents.setAudioMuted(true);
  // Nobody looks at it: one frame a second keeps CPU and memory down (layout and
  // text — what the walk reads — do not depend on painting).
  window.webContents.setFrameRate(1);
  // Embedded sites (굿즈몰·기부·결제) share the kiosk's `persist:embeds` session —
  // one loaded here could reset the cart or session a visitor is using. The
  // screens around them still render and are checked.
  window.webContents.on('will-attach-webview', (event) => event.preventDefault());
  applyWebContentsSecurity(window.webContents, rendererUrl());

  const devUrl = rendererUrl();
  if (is.dev && devUrl) {
    void window.loadURL(`${devUrl}?${SELF_TEST_QUERY}=1`);
  } else {
    void window.loadFile(join(RENDERER_DIR, 'index.html'), { query: { [SELF_TEST_QUERY]: '1' } });
  }
  return window;
}
