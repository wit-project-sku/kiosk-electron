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

/** 기부 대상 — NGO 캠페인 또는 학교(학교는 같은 campaignId 칸에 학교 id). */
export type DonationType = 'NGO' | 'SCHOOL';

/** `POST /api/donations/payments` on the local payment agent (the web app's ProcessPaymentRequest). */
export interface DonationPayRequest {
  merchantUid: string;
  campaignId: number;
  totalAmount: number;
  /** CARD · KAKAO · NAVER */
  paymentMethod: string;
  type: DonationType;
}

/**
 * How a donation payment ended. A failed payment is an answer, not an error:
 * `declined` = the agent or terminal said no (card refused, cancelled on the
 * terminal …), `connection` = the payment program is not answering, `timeout` =
 * nobody finished on the terminal in time.
 */
export type DonationPaymentOutcome =
  | { kind: 'ok'; message: string }
  | { kind: 'declined'; errorCode?: string; message?: string }
  | { kind: 'connection' }
  | { kind: 'timeout' };
