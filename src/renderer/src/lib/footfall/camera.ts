import {
  PREFERRED_CAMERA_PATTERN,
  isReservedCamera,
  looksLikeStereoPair,
} from '@shared/config/cameras';

/**
 * Which camera 유동인구 counts on: the Elgato photo camera only.
 *
 * A 제주 kiosk has three cameras, and counting must never open the other two:
 *  · the ZED 2i belongs to the height sidecar. Chromium holding it makes the
 *    sidecar fail with CAMERA STREAM FAILED TO START, and the sizes stop.
 *  · the Arducam belongs to FillMe. Windows gives a UVC camera to one opener
 *    at a time, so FillMe would show "카메라를 사용할 수 없어요".
 * The camera used to be "main's stored preference, else the Windows default".
 * At boot main has enumerated nothing, so that meant the Windows default, which
 * on a 제주 machine can be either of them.
 *
 * Labels are empty until camera permission is granted. So the choice is
 * re-checked against the OPENED track (label and frame shape): see
 * {@link judgeOpenedCamera}.
 */

export interface VideoInput {
  deviceId: string;
  label: string;
}

export const isElgato = (label: string): boolean =>
  PREFERRED_CAMERA_PATTERN.test(label) && !isReservedCamera(label);

/**
 * Devices to try, in order.
 *
 *  · Any labelled Elgato present → only Elgatos (the hint first if it is one).
 *  · Labels not readable yet → every device, hint first; each is judged once
 *    opened, and the first open grants the labels for the next pass.
 *  · Labels readable and no Elgato at all → other non-reserved cameras. This is
 *    the fallback for a venue without an Elgato. The hook reports it with
 *    `elgato: false`, and the kiosk log shows the label.
 */
export function cameraCandidates(
  devices: VideoInput[],
  hint: string | null,
  rejected: ReadonlySet<string>,
): string[] {
  const open = devices.filter((d) => !rejected.has(d.deviceId));
  const hintFirst = (ids: string[]): string[] =>
    hint && ids.includes(hint) ? [hint, ...ids.filter((id) => id !== hint)] : ids;

  const elgatos = open.filter((d) => isElgato(d.label)).map((d) => d.deviceId);
  if (elgatos.length > 0) return hintFirst(elgatos);

  const labelled = open.some((d) => d.label.trim().length > 0);
  if (!labelled) return hintFirst(open.map((d) => d.deviceId));

  return hintFirst(open.filter((d) => !isReservedCamera(d.label)).map((d) => d.deviceId));
}

/**
 * What the opened track turned out to be.
 *  · 'reject': ZED or Arducam (by track label, or by stereo frame shape when
 *    the label is empty). Close it and never try that device again.
 *  · 'elgato': keep it.
 *  · 'other': a usable webcam that is not the Elgato. Keep it only if no
 *    Elgato is present.
 */
export function judgeOpenedCamera(
  label: string,
  width: number,
  height: number,
): 'elgato' | 'other' | 'reject' {
  if (isReservedCamera(label) || looksLikeStereoPair(width, height)) return 'reject';
  return isElgato(label) ? 'elgato' : 'other';
}
