import type { CSSProperties, ReactNode } from 'react';

const WAITING: CSSProperties = {
  position: 'absolute',
  top: 0,
  left: 0,
  width: 0,
  height: 0,
  overflow: 'hidden',
  pointerEvents: 'none',
  zIndex: 0,
};

interface WarmLayerProps {
  /** On show, over the whole artboard. */
  active: boolean;
  /** Its z-index on show. 기부 takes 2, over the kiosk's own chrome. */
  layer?: number;
  children: ReactNode;
}

/**
 * A web page kept mounted from boot, so it has loaded by the first visit and opens at once.
 *
 * It waits at zero size and not at `visibility: hidden`: an Electron <webview> paints through its
 * parent's CSS visibility and would sit on top of the home. What is in it still has a layout there, so
 * the keypad is told to pass it over (`data-keypad-inert`, see keypad/spatialNav).
 */
export function WarmLayer({ active, layer = 1, children }: WarmLayerProps): JSX.Element {
  return (
    <div
      style={active ? { position: 'absolute', inset: 0, zIndex: layer } : WAITING}
      aria-hidden={!active}
      data-keypad-inert={active ? undefined : ''}
    >
      {children}
    </div>
  );
}
