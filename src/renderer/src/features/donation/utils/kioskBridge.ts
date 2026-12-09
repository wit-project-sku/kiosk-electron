/**
 * The kiosk side of the donation screens (Monitor-2 photo, 홈 복귀, 영상).
 *
 * The web app reached the kiosk through console.log / executeJavaScript because
 * it ran in a <webview>. Inside the kiosk app the bridge is a plain object handed
 * to DonationApp (built by the kiosk layer, B6) and set here for the pages that
 * call getKioskBridge(). Without one (unit tests) every caller falls back to
 * in-app navigation, as the web app did in a normal browser.
 */
export interface KioskBridge {
  isKiosk: boolean;
  /** Close the donation webview and return the kiosk to its home screen. */
  goKioskHome(): void;
  /**
   * Run the AI hanbok capture on the kiosk's Monitor 2.
   *
   * holdResult: 학교 흐름은 결제 전에 촬영하므로, 결제 완료(revealPhoto) 전까지
   * Monitor 2 에 AI 결과가 뜨면 안 된다. NGO 흐름은 결제 후 촬영이라 false.
   */
  takePhoto(params: { mode: 'solo' | 'together'; clothingKey: string; holdResult?: boolean }): void;
  /** 보류해 둔 AI 결과를 Monitor 2 에 노출한다 (결제 완료 시점). */
  revealPhoto(): void;
  /** Abort an in-progress capture and reset Monitor 2. */
  cancelPhoto(): void;
  /** Play the celebration/attract video on Monitor 2 (wall page). */
  showVideo(): void;
  /**
   * Subscribe to a host → guest message type. Returns an unsubscribe function.
   * Types: 'photoProgress' { phase, countdown }, 'photoResult' { url }, 'photoError' { message }.
   */
  on(type: string, listener: (payload: unknown) => void): () => void;
}

let current: KioskBridge | null = null;

/** Set by DonationApp while it is mounted; null clears it. */
export function setKioskBridge(bridge: KioskBridge | null): void {
  current = bridge;
}

/** The kiosk bridge while the donation screens are open, otherwise null. */
export function getKioskBridge(): KioskBridge | null {
  return current;
}

/** Clear the bridge only if it is still `bridge` (an unmount must not clear a newer one). */
export function clearKioskBridge(bridge: KioskBridge): void {
  if (current === bridge) current = null;
}

/**
 * Hold `bridge` for as long as the donation screen is mounted: set it now, clear
 * it (if still ours) on release. Meant as a useEffect body, so React's dev-mode
 * double run (set → release → set) still ends with the bridge set — clearing in
 * the cleanup without setting again in the effect left it null, and the home and
 * back buttons did nothing.
 */
export function holdKioskBridge(bridge: KioskBridge): () => void {
  current = bridge;
  return () => clearKioskBridge(bridge);
}
