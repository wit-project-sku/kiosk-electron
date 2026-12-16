import type { DonationPhoto } from '@shared/types/donation';
import { donationsApi, unwrap } from './client';
import type {
  DonationDetailsResponse,
  PaymentMethodDto,
  SubmitDonationDetailsPayload,
} from './types';
import type { PaymentMethod } from '../types';

export function toPaymentMethodDto(method: PaymentMethod): PaymentMethodDto {
  switch (method) {
    case 'card':
      return 'CARD';
    case 'kakao':
      return 'KAKAO';
    case 'naver':
      return 'NAVER';
    default:
      return 'CARD';
  }
}

function fallbackRecord(payload: SubmitDonationDetailsPayload): DonationDetailsResponse {
  return {
    campaignName: '',
    imageUrl: null,
    amount: 0,
    donatorName: payload.donatorName,
  };
}

/**
 * Save the donation after payment (main → `POST /api/donations/details`).
 * `queued` = the server could not be reached; main keeps it and re-sends it at
 * night, so the thank-you screen goes on with the local values.
 */
export async function submitDonation(
  payload: SubmitDonationDetailsPayload,
  photo?: DonationPhoto | null,
): Promise<DonationDetailsResponse> {
  const result = unwrap(
    await donationsApi().submit({
      data: payload as unknown as Record<string, unknown>,
      ...(photo ? { photo } : {}),
    }),
  );
  if (result.status === 'saved' && result.record && typeof result.record === 'object') {
    return result.record as DonationDetailsResponse;
  }
  return fallbackRecord(payload);
}
