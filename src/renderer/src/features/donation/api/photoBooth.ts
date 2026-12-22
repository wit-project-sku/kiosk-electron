import type { DonationPhoto } from '@shared/types/donation';
import { donationsApi, unwrap } from './client';

/**
 * 키오스크에서 촬영한 사진을 임시 저장하고 공개 접근 URL 을 받는다(QR 로 휴대폰 수령).
 * 서버가 1시간 후 자동 정리한다.
 *
 * 결제 완료 화면(SchoolCompletePage) QR 전용이다. 기부증서 이미지는 저장 단계에서
 * `submitDonation`(/api/donations/details) 이 따로 올리므로 이 API 를 쓰지 않는다.
 *
 * 파트명(`images`)과 절대 URL 만들기는 main(DonationService.uploadPhoto)이 한다.
 */
export async function uploadPhotoBooth(photo: DonationPhoto): Promise<string> {
  // main uploads it and returns an absolute URL on the API host (the QR is opened on a phone).
  return unwrap(await donationsApi().uploadPhoto(photo));
}
