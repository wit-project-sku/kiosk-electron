import { IpcChannels } from '@shared/ipc/channels';
import { MapTilesService } from '@main/services/MapTilesService';
import { handle } from '../registry';

/**
 * Google map tile session for the renderer's slippy maps (see MapTilesService).
 * `null` = no key / Google refused → the maps draw OpenStreetMap instead.
 */
export function registerMapTilesHandlers(): void {
  const service = new MapTilesService();
  handle(IpcChannels.MapTilesSession, ({ lang }) => service.getSession(lang));
  handle(IpcChannels.MapTilesCopyright, ({ lang, view }) => service.getCopyright(lang, view));
}
