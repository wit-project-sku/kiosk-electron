import type { KioskController } from '@renderer/hooks/useKioskController';
import { iconUrl } from '@renderer/assets/icons/insadong';
import areaMap from '@renderer/assets/photos/insadong/transport/area-map-overlay.png';
import {
  TransportPanel,
  type TransportSite,
  type TransportTab,
} from '@layouts/components/transport/TransportPanel';
import { InsadongHeader } from './InsadongHeader';
import { InsadongLeftNav } from './InsadongLeftNav';
import styles from './InsadongTransport.module.css';

const SITE: TransportSite = {
  subway: [
    { glyph: '1', color: '#0052a4', key: 'Transport_SubwayContent_1' },
    { glyph: '3', color: '#ef7c1c', key: 'Transport_SubwayContent_2' },
    { glyph: '5', color: '#996cac', key: 'Transport_SubwayContent_3' },
  ],
  buses: [
    [
      { glyph: 'B', color: '#3d5bab', key: 'Transport_BusContent_1' },
      { glyph: '5', color: '#996cac', key: 'Transport_BusContent_3' },
    ],
    [{ glyph: 'B', color: '#3d5bab', key: 'Transport_BusContent_2' }],
  ],
  areaMap,
  mapFooter: { title: 'Transport_MapContent_2', text: 'Transport_MapContent_3' },
};

interface InsadongTransportProps {
  controller: KioskController;
  debug?: boolean;
  initialTab?: TransportTab;
}

/** 교통안내 (대중교통 / 인사동 지도 / 주차장) — see TransportPanel. */
export function InsadongTransport({ controller, initialTab }: InsadongTransportProps): JSX.Element {
  const goHome = (): void => controller.navigate('home', 'Back');
  return (
    <>
      {iconUrl('bg') && <img className={styles.bg} src={iconUrl('bg')} alt="" draggable={false} />}
      <InsadongHeader title="교통 안내" onHome={goHome} />
      <TransportPanel site={SITE} initialTab={initialTab} />
      <InsadongLeftNav onHome={goHome} />
    </>
  );
}
