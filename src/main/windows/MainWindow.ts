import { join } from 'node:path';
import { BrowserWindow, screen } from 'electron';
import { is } from '@electron-toolkit/utils';
import type { BootstrapData } from '@shared/ipc/contracts';
import { createLogger } from '@main/core/logger';
import { applyWebContentsSecurity } from '@main/core/security';
import { baseWebPreferences, RENDERER_DIR, rendererUrl } from './windowConfig';
import { e2eSuppressesDevTools } from '../core/e2e';
import { keepKioskForeground } from './keepForeground';

export function bootstrapArguments(data: BootstrapData): string[] {
  // The bootstrap travels as a command-line argument, which the OS caps (~32k
  // chars on Windows). The translations/content/templates can be far larger
  // than that, so strip them here for instant first paint (theme/layout/language)
  // and let the renderer fetch the full payload over IPC (see useBootstrap).
  const slim: BootstrapData = { ...data, translations: {}, content: [], templates: [] };
  return [`--bootstrap=${encodeURIComponent(JSON.stringify(slim))}`];
}

const log = createLogger('main-window');

/**
 * The operator window (Monitor 1): dashboard, customer management, settings,
 * and display controls. Standard chrome, resizable, shown when ready to avoid
 * a white flash.
 */
export function createMainWindow(bootstrap: BootstrapData): BrowserWindow {
  // The touch kiosk fills the PRIMARY monitor; the customer display goes to the
  // 2nd monitor. Fullscreen + frameless = no taskbar/chrome. Locked in
  // production (kiosk); fullscreen-but-escapable in dev for debugging.
  const { bounds } = screen.getPrimaryDisplay();

  const window = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    show: false,
    fullscreen: true,
    frame: false,
    kiosk: !is.dev,
    // Always foremost, in every build (user decision 2026-12-01) — another
    // program must never cover the kiosk. keepKioskForeground re-asserts it.
    alwaysOnTop: true,
    autoHideMenuBar: true,
    title: 'witworldwide',
    backgroundColor: '#0b0d12',
    webPreferences: baseWebPreferences(bootstrapArguments(bootstrap)),
  });

  applyWebContentsSecurity(window.webContents, rendererUrl());

  window.once('ready-to-show', () => {
    window.show();
    window.focus(); // keep the touch screen foremost
    // `activate: false` so the detached DevTools window does NOT take focus.
    // It used to, on every dev launch, and a detached window holding focus
    // means the kiosk window receives no keys — which makes 제주's keypad (and
    // any keyboard standing in for it) look broken on the dev machine when the
    // handling is fine. See useJejuKeypad.
    if (is.dev && !e2eSuppressesDevTools()) {
      window.webContents.openDevTools({ mode: 'detach', activate: false });
    }
  });

  // Window-open handling lives in applyWebContentsSecurity (above). A second
  // handler here used to replace it and send every link to the OS browser.
  // Topmost in every build; taking focus back only when packaged — in dev it
  // would pull focus from the editor and DevTools every 1.5 s.
  keepKioskForeground(window, { reclaimFocus: !is.dev });

  const devUrl = rendererUrl();
  if (is.dev && devUrl) {
    void window.loadURL(devUrl);
  } else {
    void window.loadFile(join(RENDERER_DIR, 'index.html'));
  }

  log.info('Main window created');
  return window;
}
