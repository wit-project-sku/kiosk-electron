import { IpcChannels } from '@shared/ipc/channels';
import type { OnAirAction } from '@shared/types/onAirTest';
import type { AppContainer } from '@main/container';
import { handle } from '../registry';

/** 롯데 On Air 시험 모드. Both windows act; both read the result off `OnAirChanged`. */
export function registerOnAirHandlers(container: AppContainer): void {
  handle(IpcChannels.OnAirGet, () => container.onAirTest.getState());
  handle(IpcChannels.OnAirAct, (action: OnAirAction) => container.onAirTest.act(action));
}
