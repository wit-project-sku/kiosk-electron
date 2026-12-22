import { IpcChannels } from '@shared/ipc/channels';
import type { AppContainer } from '@main/container';
import { handle } from '../registry';

/**
 * 제주 실시간 가상 피팅 IPC (lab only). Monitor 1 starts, switches, takes the photo
 * and stops; Monitor 2 opens the stream, reports and sends the picture. Both read
 * the outcome off the `TryOnChanged` broadcast. See shared/types/tryon.ts.
 */
export function registerTryOnHandlers(container: AppContainer): void {
  const { tryOn } = container;
  handle(IpcChannels.TryOnGet, () => tryOn.getState());
  handle(IpcChannels.TryOnPrepare, () => {
    // Not awaited: the notice must not wait for the network.
    void tryOn.prepare();
    return null;
  });
  handle(IpcChannels.TryOnStart, (req) => tryOn.start(req.outfitCode));
  handle(IpcChannels.TryOnSwitchOutfit, (req) => tryOn.switchOutfit(req.outfitCode));
  handle(IpcChannels.TryOnTakePhoto, () => tryOn.takePhoto());
  handle(IpcChannels.TryOnStop, () => tryOn.stop());
  handle(IpcChannels.TryOnOpenLive, (req) => tryOn.openLive(req.runId));
  handle(IpcChannels.TryOnReport, (req) => tryOn.report(req));
  handle(IpcChannels.TryOnSubmitPhoto, (req) => tryOn.submitPhoto(req.runId, req.personImage));
}
