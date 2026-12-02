/**
 * What a 롯데 home button chose, carried across `controller.navigate()` (which only takes a screen
 * id). The home's 건물 단추 pick a building for 건물 안내 (C-04 · A-07).
 */
import { create } from 'zustand';

export type BuildingTab = 'events' | 'hotspots';
export type BuildingPage = 'detail' | 'intro' | 'floors';

interface LotteNavState {
  /** Index into lotteSite(kioskId).buildings. */
  building: number;
  buildingTab: BuildingTab;
  /** The new 건물 상세 and the pages it opens: its 소개 (잠실-롯데백화점상세) or 층별안내 (도면). */
  buildingPage: BuildingPage;
  openBuilding: (building: number, tab?: BuildingTab) => void;
  setBuilding: (building: number) => void;
  setBuildingTab: (tab: BuildingTab) => void;
  setBuildingPage: (page: BuildingPage) => void;
}

export const useLotteNav = create<LotteNavState>((set) => ({
  building: 0,
  buildingTab: 'events',
  buildingPage: 'detail',
  openBuilding: (building, tab = 'events') => set({ building, buildingTab: tab, buildingPage: 'detail' }),
  setBuilding: (building) => set({ building }),
  setBuildingTab: (buildingTab) => set({ buildingTab }),
  setBuildingPage: (buildingPage) => set({ buildingPage }),
}));
