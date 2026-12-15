/**
 * Camera lease: "I am about to open a camera; 유동인구 counting, stand down."
 *
 * People counting runs only OUTSIDE every camera flow. Main already pauses it
 * during the photo workflow (from 의상 선택 through the result screen) and while
 * the customer display or a motion game has the camera. But several flows open a
 * camera that main never hears about: 자동 촬영, the boot self-test camera check
 * and FillMe. Any capture path added later belongs on that list too. Each of those calls
 * {@link claimCamera} before it opens a device, and calls the release when done.
 *
 * ── Why the release has to be synchronous in this window ──────────────
 * Auto-shot and the self-test camera live in the SAME window as the counter,
 * and Chromium hands a device's second opener the format the first negotiated.
 * If the claim went only to main and back, auto-shot's getUserMedia would race
 * the counter's release and could come out at the counter's format. So
 * listeners here run synchronously, and the counter stops its tracks
 * inside the claim call, before it returns. Main is told as well, so other
 * windows' counters (there is only one today) also stop, the pause appears in
 * the runtime/log, and resuming goes through the same cool-down as a photo session.
 */

type Listener = (claimed: boolean) => void;

const claims = new Set<string>();
const listeners = new Set<Listener>();
let nextId = 1;

function notify(): void {
  const claimed = claims.size > 0;
  for (const listener of listeners) {
    try {
      listener(claimed);
    } catch {
      // A broken listener must never stop a camera flow from opening its camera.
    }
  }
}

function tellMain(id: string, claimed: boolean): void {
  // Optional chaining: windows built without the full bridge (tests, a harness)
  // still get the local, synchronous half.
  const api = typeof window === 'undefined' ? undefined : window.api;
  void api?.footfall?.claimCamera?.({ id, claimed })?.catch?.(() => undefined);
}

/**
 * Claim a camera. Returns the release function, which is idempotent, so calling it
 * from both a stop() and an unmount is safe.
 *
 * @param owner A readable name for logs ('auto-shot', 'fillme', …).
 */
export function claimCamera(owner: string): () => void {
  const id = `${owner}#${nextId++}`;
  claims.add(id);
  notify();
  tellMain(id, true);

  let released = false;
  return () => {
    if (released) return;
    released = true;
    claims.delete(id);
    notify();
    tellMain(id, false);
  };
}

export function isCameraClaimed(): boolean {
  return claims.size > 0;
}

/** Subscribe to claim changes. Called synchronously inside claim/release. */
export function onCameraClaimChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
