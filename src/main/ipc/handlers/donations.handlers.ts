import { IpcChannels } from '@shared/ipc/channels';
import type { AppContainer } from '@main/container';
import { handle } from '../registry';

/** 기부 screens' calls — DonationService (admin-be) and DonationPaymentClient (local payment agent). */
export function registerDonationHandlers(container: AppContainer): void {
  handle(IpcChannels.DonationsGet, ({ path, params }) => container.donations.get(path, params));
  handle(IpcChannels.DonationsSubmit, (request) => container.donations.submit(request));
  handle(IpcChannels.DonationsUploadPhoto, (photo) => container.donations.uploadPhoto(photo));
  handle(IpcChannels.DonationsPay, (request) => container.donationPayments.pay(request));
  handle(IpcChannels.DonationsCancelPending, (request) =>
    container.donationPayments.cancelPending(request),
  );
}
