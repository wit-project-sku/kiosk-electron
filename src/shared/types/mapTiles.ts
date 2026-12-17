/**
 * A Google Map Tiles API (2D) session, handed to the renderer so its maps can
 * load `https://tile.googleapis.com/v1/2dtiles/{z}/{x}/{y}?session=…&key=…`
 * as plain <img> tiles. `null` from the IPC channel means "no Google": no
 * `GOOGLE_MAPS_API_KEY` in the .env, or Google refused the session — the maps
 * then keep drawing OpenStreetMap tiles.
 */
export interface MapTileSession {
  /** Session token from `createSession`. */
  session: string;
  /** The API key; tile URLs must carry it next to the session. */
  key: string;
  /** When Google stops honouring the session, epoch ms. */
  expiresAt: number;
}

/** The visible area of a map, for Google's viewport-information request. */
export interface MapViewport {
  zoom: number;
  north: number;
  south: number;
  east: number;
  west: number;
}
