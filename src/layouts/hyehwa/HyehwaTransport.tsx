import type { KioskController } from '@renderer/hooks/useKioskController';
import areaMap from '@renderer/assets/photos/hyehwa/transport/area-map.png';
import { screenTitle, useLang } from '@renderer/lib/i18n';
import { TransportPanel, type TransportSite } from '@layouts/components/transport/TransportPanel';
import { HyehwaPageFrame } from './HyehwaPageFrame';
import { pageSubtitle } from './pageSubtitle';

const TITLE = '교통안내';
const LINE_4 = '#00a5de';
const BUS = '#3d5bab';

/**
 * 혜화역's four exits, and the buses at the stops on either side of 대학로 (checked against
 * m.bus.go.kr, 2026-12-29). No `mapFooter`: the kiosk's place is not decided yet. When it is, give
 * the map its pin too (scripts/make-hyehwa-map.mjs, KIOSK).
 */
const SITE: TransportSite = {
  subway: [1, 2, 3, 4].map((exit) => ({
    glyph: '4',
    color: LINE_4,
    key: `Transport_SubwayContent_${exit}`,
  })),
  buses: [
    [{ glyph: 'B', color: BUS, key: 'Transport_BusContent_1' }],
    [{ glyph: 'B', color: BUS, key: 'Transport_BusContent_2' }],
  ],
  areaMap,
  parkingLots: {
    title: 'Transport_ParkingLot_Title',
    rows: [1, 2, 3, 4, 5].map((lot) => `Transport_ParkingLot_${lot}`),
  },
};

/** 교통안내 (대중교통 / 혜화 지도 / 주차장) — 인사동's page in the 혜화 frame; see TransportPanel. */
export function HyehwaTransport({ controller }: { controller: KioskController }): JSX.Element {
  const lang = useLang();
  return (
    <HyehwaPageFrame
      controller={controller}
      title={screenTitle(TITLE, lang)}
      subtitle={pageSubtitle(TITLE, lang)}
      showBanner={false}
    >
      <TransportPanel site={SITE} />
    </HyehwaPageFrame>
  );
}
