import googleMapsLogo from '@renderer/assets/maps/google-maps-logo.svg';
import type { MapTileSource } from '@renderer/hooks/useMapTileSource';
import styles from './MapAttribution.module.css';

interface Props {
  source: MapTileSource;
  /** Google's data-attribution line (useMapCopyright); ignored for OSM. */
  copyright: string | null;
  /** Positions the credit inside its map (each map owns its own corner). */
  className?: string;
}

/**
 * The credit each tile provider requires on the map.
 *
 * OSM: "© OpenStreetMap". Google (Map Tiles API policies): the official Google
 * Maps logo, unmodified, with the outlined variant on a busy background like a
 * map, labelled "Google Maps" for accessibility, plus the copyright line from
 * the viewport-information response shown in full. The logo file is the
 * WithLightOutline SVG from Google's Google_Maps_Attribution_Assets.zip.
 */
export function MapAttribution({ source, copyright, className }: Props): JSX.Element {
  if (source.provider === 'osm') {
    return <span className={className}>© OpenStreetMap</span>;
  }
  return (
    <span className={`${className ?? ''} ${styles.google}`}>
      <img src={googleMapsLogo} alt="Google Maps" className={styles.logo} draggable={false} />
      {copyright && <span className={styles.copyright}>{copyright}</span>}
    </span>
  );
}
