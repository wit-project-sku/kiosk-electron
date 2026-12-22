/**
 * Application-wide Electron security hardening.
 *
 * Implements the recommendations from the Electron security checklist that are
 * not already enforced per-window by `BrowserWindow` options:
 *  - block navigation to untrusted origins
 *  - block creation of arbitrary child windows
 *  - deny all permission requests by default (camera is granted explicitly)
 */

import { app, session, shell, type WebContents } from 'electron';
import { is } from '@electron-toolkit/utils';
import { createLogger } from './logger';
import { witteriaApiOrigin } from './apiBase';
import { isLabBuild } from './appIdentity';
import { TRYON_CSP } from '@shared/config/tryon';

const log = createLogger('security');

/**
 * Strict Content-Security-Policy for production. Applied via response headers
 * (not an HTML meta) so it never interferes with Vite's HMR websocket / React
 * Fast Refresh in development. `media:` covers the custom media:// asset scheme.
 *
 * `https:` is allowed for img-src/media-src because shop cards render remote
 * photos served from the witteria S3/CDN (the URLs come from the shops API and
 * can't be enumerated as a fixed allowlist). Images/media can't execute code, so
 * this stays safe while script/connect stay off the network entirely.
 *
 * `appres:` in img-src is the 도와줘 '하영' facility photos (resources/help),
 * which the detail card renders straight off the install directory.
 *
 * `appres:` in script-src/connect-src is the MediaPipe hand-gesture runtime on
 * 제주's camera screen: `FilesetResolver` injects a <script> for the WASM loader
 * and fetches the `.wasm` next to it, and a packaged renderer runs from `file://`
 * where Chromium allows neither. That scheme serves ONLY the read-only
 * install-directory folders on its own allowlist — see `appResourceProtocol.ts`
 * for why it is a separate scheme from `media:` rather than a reuse of it.
 *
 * `media:` in connect-src is the customer display's clip warmer
 * (`lib/clipWarmer.ts`), which fetch()es local clips to get them into the OS
 * file cache. It reads only what <video> could already load from media://.
 *
 * The two `https://` origins in `connect-src` are 제주's AI 손톱 건강분석
 * (`layouts/fillme`) — the ONE screen whose renderer talks to the network
 * directly instead of going through main over IPC:
 *   · `admin-v2.fillme.co.kr` — FillMe's own analysis API. A third party's
 *     server, not ours, with no stage twin, so it is a constant on both sides
 *     (see that feature's config.ts).
 *   · the witteria API base — admin-be `domain/fillme`, which takes the result
 *     image and hands back the phone link the result QR encodes. Computed from
 *     `WITTERIA_API_BASE` rather than written out, so pointing a kiosk at stage
 *     stays a one-line .env change: the CSP follows the same value the renderer
 *     was handed (KioskConfig.apiBase). Writing the hosts out by hand here was
 *     a trap — the two could drift, and a CSP block surfaces only as the
 *     screen's generic "인터넷 연결이 원활하지 않아요".
 * They are in the renderer rather than main because the flow is a browser one
 * end to end: two `getUserMedia` frames captured in the renderer, drawn to
 * canvas and sent as multipart — relaying those blobs through IPC would buy
 * nothing and copy several MB per shot.
 *
 * `'wasm-unsafe-eval'` is what actually lets that runtime COMPILE. A script-src
 * with neither it nor `'unsafe-eval'` refuses `WebAssembly.instantiate()`
 * outright, and the failure is doubly misleading: MediaPipe feature-detects SIMD
 * by instantiating a tiny probe module, so the block also made that probe throw
 * and the resolver quietly asked for the much slower `nosimd` build before
 * failing on the real module. Despite the name this is the NARROW keyword — it
 * permits WebAssembly only, and does NOT re-enable `eval()` or `new Function()`
 * for JavaScript, which `'unsafe-eval'` would.
 */
/** FillMe's analysis host — a fixed third-party origin, see the note above. */
const FILLME_API_ORIGIN = 'https://admin-v2.fillme.co.kr';

/**
 * `tryOn` adds the hosts of 제주's live try-on (`tryiton-live`), which loads its
 * video engine from them. That is third-party script, so it is allowed only in
 * the customer display of a lab build: that window takes no input, and the
 * touch window and every other build keep the strict policy.
 */
export const productionCsp = (tryOn = false): string =>
  "default-src 'self'; img-src 'self' https: media: appres: data: blob:; " +
  "media-src 'self' https: media: blob:; " +
  "style-src 'self' 'unsafe-inline'; " +
  `script-src 'self' appres: 'wasm-unsafe-eval'${tryOn ? ` ${TRYON_CSP.script}` : ''}; ` +
  `connect-src 'self' appres: media: ${FILLME_API_ORIGIN} ${witteriaApiOrigin()}${tryOn ? ` ${TRYON_CSP.connect}` : ''}`;

/** The customer display's own document (see DisplayWindow). */
export const isDisplayPage = (url: string): boolean => /^file:.*\/display\.html(?:[?#]|$)/.test(url);

let cspApplied = false;
function applyProductionCsp(contents: WebContents): void {
  if (is.dev || cspApplied) return;
  cspApplied = true; // defaultSession is shared across windows — register once.
  // Built once, not per response: the env cannot change while the app runs.
  const csp = productionCsp();
  const displayCsp = productionCsp(isLabBuild());
  log.info('Applying production CSP', { connectSrc: `${FILLME_API_ORIGIN} ${witteriaApiOrigin()}` });
  contents.session.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [isDisplayPage(details.url) ? displayCsp : csp],
      },
    });
  });
}

/**
 * Block browser/OS shortcuts that would let a user escape the kiosk in
 * production: DevTools, reload, zoom, print, and — critically — the window/app
 * switching and close combos (Alt+Tab, Alt+Esc, Alt+F4, Ctrl+Esc, Ctrl+Shift+Esc,
 * and the ⊞ Win key). In development everything stays available for debugging.
 *
 * NOTE: `before-input-event` only catches keys delivered to the focused window.
 * Some combos (Ctrl+Alt+Del, and on many systems the ⊞ Win key and Alt+Tab) are
 * intercepted by the Windows shell BEFORE the app sees them, so they can't be
 * blocked here — those need Windows settings on the kiosk PC (the kiosk PC
 * setup guide; the PowerShell lockdown script was dropped 2026-12-01).
 */
function blockReservedShortcuts(contents: WebContents): void {
  if (is.dev) return;
  contents.on('before-input-event', (event, input) => {
    const key = input.key.toLowerCase();
    const ctrlOrCmd = input.control || input.meta;

    const isDevtools =
      key === 'f12' || (ctrlOrCmd && input.shift && (key === 'i' || key === 'j' || key === 'c'));
    const isReload = key === 'f5' || (ctrlOrCmd && key === 'r');
    const isPrint = ctrlOrCmd && key === 'p';
    const isZoom = ctrlOrCmd && (key === '+' || key === '-' || key === '=' || key === '0');
    // App/window escape combos.
    const isAltSwitch = input.alt && (key === 'tab' || key === 'escape' || key === 'f4');
    const isCtrlEsc = input.control && key === 'escape'; // opens Start menu
    const isTaskMgr = input.control && input.shift && key === 'escape';
    const isWinKey = key === 'meta' || key === 'super' || key === 'os'; // ⊞ Win
    const isContextMenu = key === 'contextmenu' || key === 'apps';

    if (
      isDevtools ||
      isReload ||
      isPrint ||
      isZoom ||
      isAltSwitch ||
      isCtrlEsc ||
      isTaskMgr ||
      isWinKey ||
      isContextMenu
    ) {
      event.preventDefault();
    }
  });
}

/** Origins the renderer is allowed to navigate to (dev server + file://). */
function isAllowedNavigation(url: string, devServerUrl: string | undefined): boolean {
  if (url.startsWith('file://')) return true;
  if (devServerUrl && url.startsWith(devServerUrl)) return true;
  return false;
}

/**
 * Suppress Electron's native HTTP-auth dialog for the webview embed session.
 * Without this, sites that return a 401 (e.g. witmarket.net) pop up an OS-level
 * login modal. Calling callback() with no args cancels the challenge so the
 * site's own in-page login UI renders inside the webview instead.
 */
export function suppressEmbedAuthDialog(): void {
  // The `login` event lives on `app` (Electron's Session has no such event).
  // Scope it to the embed partition by matching the webContents' session, then
  // cancel the challenge (preventDefault + empty callback) so the site renders
  // its own in-page login UI instead of the OS dialog. Other sessions fall
  // through to Electron's default handling untouched.
  const embedSession = session.fromPartition('persist:embeds');
  app.on('login', (event, webContents, _details, _authInfo, callback) => {
    if (webContents?.session !== embedSession) return;
    event.preventDefault();
    callback(); // cancel — no credentials
  });
}

export function applyWebContentsSecurity(
  contents: WebContents,
  devServerUrl: string | undefined,
): void {
  // Prevent in-app navigation away from the application shell.
  contents.on('will-navigate', (event, url) => {
    if (!isAllowedNavigation(url, devServerUrl)) {
      event.preventDefault();
      log.warn('Blocked navigation to untrusted URL', { url });
    }
  });

  // Never spawn in-app windows. In dev, links open in the OS browser; on a
  // kiosk they must NOT: Chrome would come up over the touch screen and stay
  // there for the next visitor (인사동 쉼터, 2026-11-24/25). Log the URL so a
  // stray link can be traced from the kiosk's log.
  contents.setWindowOpenHandler(({ url }) => {
    if (!is.dev) {
      log.warn('Blocked external window on kiosk', { url });
    } else if (url.startsWith('https://') || url.startsWith('http://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // Deny every permission except media (camera/mic) which the kiosk needs.
  contents.session.setPermissionRequestHandler((_wc, permission, callback) => {
    const granted = permission === 'media';
    if (!granted) log.warn('Denied permission request', { permission });
    callback(granted);
  });

  applyProductionCsp(contents);
  blockReservedShortcuts(contents);
}

/**
 * Enforce a single application instance. A second launch focuses the existing
 * window instead of starting a competing process (kiosks must be singletons).
 * The second launch's arguments are handed over — the desktop 지점 설정
 * shortcut is a second launch with `--setup`.
 */
export function enforceSingleInstance(onSecondInstance: (argv: string[]) => void): boolean {
  const gotLock = app.requestSingleInstanceLock();
  if (!gotLock) {
    app.quit();
    return false;
  }
  app.on('second-instance', (_event, argv) => onSecondInstance(argv));
  return true;
}
