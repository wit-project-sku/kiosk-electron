import { IpcChannels } from '@shared/ipc/channels';
import type { AppContainer } from '@main/container';
import { handle } from '../registry';

/** 자동 점검. The touch-screen window asks whether a frame is wanted and hands it over. */
export function registerSelfTestHandlers(container: AppContainer): void {
  handle(IpcChannels.SelfTestCameraPlan, () => container.selfTest.cameraPlan());
  handle(IpcChannels.SelfTestCameraResult, (outcome) => container.selfTest.acceptCamera(outcome));
}
