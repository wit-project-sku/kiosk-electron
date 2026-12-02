/**
 * 기부 (donation) IPC shapes. The screens own the server DTOs; main only passes
 * them through (DonationService), so `data` stays `unknown` at this boundary.
 */

/** A read from the donation API — the path must be on DonationService's allow list. */
export interface DonationGetRequest {
  path: string;
  params?: Record<string, string | number>;
}

/** Image bytes handed to main for an upload (the renderer never calls the API itself). */
export interface DonationPhoto {
  bytes: Uint8Array;
  mime: string;
}

/** `POST /api/donations/details` — `data` is the JSON part (merchantUid · donatorName · graduationYear). */
export interface DonationSubmitRequest {
  data: Record<string, unknown>;
  photo?: DonationPhoto;
}

/**
 * What happened to a save after payment. `queued`: the server could not be
 * reached (network · timeout · 5xx), so main kept it and night sync re-sends it —
 * the payment is done, the screen goes on to the thank-you page.
 */
export type DonationSubmitResult =
  | { status: 'saved'; record: unknown }
  | { status: 'already' }
  | { status: 'queued' };
