import type { KioskController } from '@renderer/hooks/useKioskController';
import { hwaseongIconUrl } from '@renderer/assets/icons/hwaseong';
import { useLang } from '@renderer/lib/i18n';
import { ui } from '@renderer/lib/uiText';
import { useBannerDrop } from '@layouts/components/bannerDrop';
import { HwaseongHeader } from './HwaseongHeader';
import { HwaseongBanner } from './HwaseongBanner';
import { HwaseongLeftNav } from './HwaseongLeftNav';
import { HwaseongPageBg } from './HwaseongPageBg';
import { ZoomableImage } from '@layouts/components/ZoomableImage';
import styles from './HwaseongMap.module.css';

interface Props {
  controller: KioskController;
}

/**
 * 화성휴게소 지도 — floor plan + legend. The full map (floor plan and the
 * 5-category legend) is a single uploaded image (`map-full`); only the subtitle
 * above it is rendered/localized in code.
 */
export function HwaseongMap({ controller }: Props): JSX.Element {
  const lang = useLang();
  const bannerDrop = useBannerDrop();
  const mapSrc = hwaseongIconUrl('map-full');

  return (
    <div className={styles.root}>
      <div style={bannerDrop}>
      <HwaseongPageBg />

      <HwaseongHeader controller={controller} title="화성휴게소 지도" />

      <div className={styles.results}>
        <div className={styles.card}>
          {/* Card subtitle (title above the map) */}
          <p className={styles.cardSubtitle}>{ui('hwaseongMapSubtitle', lang)}</p>

          {/* Full floor-plan + legend map image — pinch/double-tap to zoom,
              drag to pan (same touch-friendly viewer as the transport maps). */}
          {mapSrc ? (
            <ZoomableImage src={mapSrc} alt="화성휴게소 지도" className={styles.mapViewport} />
          ) : (
            <div className={styles.mapPlaceholder}>
              <span className={styles.mapPlaceholderText}>{ui('hwaseongFloorPlan', lang)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Left nav */}
      <HwaseongLeftNav onHome={() => controller.navigate('home', 'Back')} />

      <HwaseongBanner onClick={() => controller.startPhoto()} />
      </div>
    </div>
  );
}
