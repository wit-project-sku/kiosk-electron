import type { WebContents } from 'electron';
import { IpcChannels } from '@shared/ipc/channels';
import type { AppContainer } from '@main/container';
import { handle } from '../registry';

/**
 * 유동인구 counting. All calls carry integers, configuration or camera claims.
 * Camera frames never leave the renderer, so no image channel exists here.
 */
export function registerFootfallHandlers(container: AppContainer): void {
  handle(IpcChannels.FootfallGetRuntime, () => container.footfall.getRuntime());

  handle(IpcChannels.FootfallReport, (report) => container.footfall.report(report));

  handle(IpcChannels.FootfallStatus, (status) => {
    container.footfall.setCameraAvailable(status.available);
    container.footfall.setActiveDevice(status);
    return null;
  });

  handle(IpcChannels.FootfallGetStats, () => container.footfall.getStats());

  // Claims are keyed by the window that made them. A window that reloads or
  // crashes while it holds a camera would otherwise never send its release,
  // and counting would stay off until the next restart.
  const watched = new Set<number>();
  const watch = (sender: WebContents): void => {
    if (watched.has(sender.id)) return;
    watched.add(sender.id);
    const id = sender.id;
    const drop = (): void => container.footfall.releaseCameraClaims(`${id}:`);
    sender.on('did-navigate', drop);
    sender.on('render-process-gone', drop);
    sender.once('destroyed', () => {
      drop();
      watched.delete(id);
    });
  };

  handle(IpcChannels.FootfallCameraClaim, ({ id, claimed }, event) => {
    if (claimed) watch(event.sender);
    container.footfall.setCameraClaim(`${event.sender.id}:${id}`, claimed);
    return null;
  });
}
