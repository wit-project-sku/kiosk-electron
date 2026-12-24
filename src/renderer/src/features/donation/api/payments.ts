import type { DonationPaymentOutcome } from '@shared/types/donation';
import { DONATION_PAYMENT_HOLD, whileHeld } from '@renderer/store/idleHoldStore';
import { ApiError, donationsApi, unwrap } from './client';
import { toPaymentMethodDto } from './submitDonation';
import type { DonationTypeDto, PaymentMethodDto } from './types';
import type { PaymentMethod } from '../types';

/** errorCode of the two failures the screen tells apart without the agent's code. */
export const PAYMENT_TIMEOUT_CODE = 'DONATION_PAYMENT_TIMEOUT';
export const PAYMENT_CONNECTION_CODE = 'DONATION_PAYMENT_CONNECTION';

export interface ProcessPaymentRequest {
  merchantUid: string;
  campaignId: number;
  totalAmount: number;
  paymentMethod: PaymentMethodDto;
  /** 기부 대상 유형 — NGO=캠페인, SCHOOL=학교(같은 campaignId 필드에 학교 id) */
  type: DonationTypeDto;
}

export interface ProcessPaymentResponse {
  message: string;
}

export interface CancelPendingPaymentRequest {
  merchantUid: string;
}

export interface CancelPendingPaymentResponse {
  message: string;
}

/**
 * The payment answer from main (DonationPaymentClient) as the web app's
 * ApiError, so the payment screens keep their error handling: timeout and
 * connection carry their own errorCode; a decline carries the agent's.
 */
export function paymentOutcomeToResult(outcome: DonationPaymentOutcome): ProcessPaymentResponse {
  switch (outcome.kind) {
    case 'ok':
      return { message: outcome.message };
    case 'timeout':
      throw new ApiError(
        '결제 시간이 초과되었습니다. 카드 결제를 다시 시도해 주세요.',
        undefined,
        undefined,
        PAYMENT_TIMEOUT_CODE,
      );
    case 'connection':
      throw new ApiError(
        '결제 단말기에 연결할 수 없습니다. 결제 프로그램이 실행 중인지 확인해 주세요.',
        undefined,
        undefined,
        PAYMENT_CONNECTION_CODE,
      );
    case 'declined':
      throw new ApiError(
        outcome.message || '결제 처리 중 오류가 발생했습니다',
        undefined,
        undefined,
        outcome.errorCode,
      );
  }
}

export function createMerchantUid(): string {
  const now = new Date();
  const date = now.toISOString().slice(0, 10).replace(/-/g, '');
  const suffix = String(now.getTime()).slice(-8);
  return `DONATION_${date}_${suffix}`;
}

/** merchantUid of the payment waiting on the terminal, if any. */
let inFlight: string | null = null;

/**
 * Card payment on the terminal (main → local payment agent; main gives up after
 * 210 s). The kiosk's idle reset is held off while it waits.
 */
export async function processPayment(
  payload: ProcessPaymentRequest,
): Promise<ProcessPaymentResponse> {
  inFlight = payload.merchantUid;
  try {
    return await whileHeld(DONATION_PAYMENT_HOLD, async () =>
      paymentOutcomeToResult(unwrap(await donationsApi().pay(payload))),
    );
  } finally {
    if (inFlight === payload.merchantUid) inFlight = null;
  }
}

/**
 * The donation screen closed while a payment waited on the terminal: tell the
 * agent to stop waiting for a card. Fire-and-forget — nobody is left to answer.
 */
export function cancelInFlightPayment(): void {
  const merchantUid = inFlight;
  if (!merchantUid) return;
  inFlight = null;
  void donationsApi()
    .cancelPending(merchantUid)
    .catch(() => undefined);
}

export async function cancelPendingPayment(
  payload: CancelPendingPaymentRequest,
): Promise<CancelPendingPaymentResponse> {
  return paymentOutcomeToResult(unwrap(await donationsApi().cancelPending(payload.merchantUid)));
}

export function buildPaymentRequest(
  merchantUid: string,
  campaignId: string | number,
  totalAmount: number,
  method: PaymentMethod,
  type: DonationTypeDto,
): ProcessPaymentRequest {
  const normalizedCampaignId = Number(campaignId);
  const normalizedTotalAmount = Math.trunc(totalAmount);

  if (!Number.isInteger(normalizedCampaignId) || normalizedCampaignId < 1) {
    throw new Error('Invalid campaignId for payment request');
  }
  if (!Number.isInteger(normalizedTotalAmount) || normalizedTotalAmount < 1) {
    throw new Error('Invalid totalAmount for payment request');
  }

  return {
    merchantUid,
    campaignId: normalizedCampaignId,
    totalAmount: normalizedTotalAmount,
    paymentMethod: toPaymentMethodDto(method),
    type: type === 'SCHOOL' ? 'SCHOOL' : 'NGO',
  };
}
