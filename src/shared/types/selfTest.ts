/**
 * 자동 점검 (2026-11-30) — once, a few minutes after the app starts, the kiosk
 * checks itself and reports to the server (POST /api/kiosks/{num}/self-tests),
 * which alerts the operators' Telegram room on a failure and sends a morning
 * summary. Main runs the checks; the touch-screen window captures the camera
 * frame for the AR check (it already owns the camera), and an invisible copy of
 * the kiosk screen walks the home menus (SelfTestWindow).
 */

/** One check's outcome. SKIPPED = could not run (nobody-in-frame rule, no device) — not a failure. */
export type SelfTestResult = 'PASS' | 'FAIL' | 'SKIPPED';

/** Item names the server knows (admin-be KioskSelfTestCheck). */
export type SelfTestCheckName =
  | 'WINDOWS'
  | 'DISPLAYS'
  | 'SERVER'
  | 'CONTENT'
  | 'MENU'
  | 'CAMERA'
  | 'AR'
  | 'HEIGHT'
  | 'PAYMENT';

export interface SelfTestItem {
  name: SelfTestCheckName;
  result: SelfTestResult;
  ms?: number;
  /** One line for the operator (Korean); the server clips it at 200 characters. */
  message?: string;
}

/** What the touch-screen window should do for the camera / AR check. */
export interface SelfTestCameraPlan {
  /** A self-test is waiting for a frame. */
  wanted: boolean;
  /** The venue's camera mount rotation — what the visitor flow captures with. */
  rotation: 0 | 90 | 180 | 270;
  /** No touch for this long before the camera may open. */
  idleMs: number;
  /** Between attempts while somebody is in front of the camera or the kiosk is in use. */
  retryEveryMs: number;
  /** Stop trying after this long and report SKIPPED. */
  giveUpAfterMs: number;
}

/** The touch-screen window's answer. */
export type SelfTestCameraOutcome =
  | {
      kind: 'captured';
      /** The camera frame (JPEG data URL), already upright. Never saved or uploaded. */
      dataUrl: string;
      /** "gender|code", as the visitor flow sends it. */
      clothingKey: string;
      backgroundId: number | null;
      /** Camera open → frame, for the CAMERA item. */
      cameraMs: number;
      /** The opened camera's name — checked against the PC's usual camera. */
      cameraLabel: string;
    }
  | { kind: 'skipped'; message: string }
  | { kind: 'failed'; message: string };

/** The invisible menu walk's report (SelfTestDriver → SelfTestService). */
export interface SelfTestMenuReport {
  /** Home tiles that opened a screen. */
  opened: number;
  /** Tiles whose screen broke: label + why. */
  broken: Array<{ label: string; reason: string }>;
  /** The home screen itself failed to render — nothing was walked. */
  homeError?: string;
}
