/**
 * What a 롯데 home button chose, carried across `controller.navigate()` (which only takes a screen
 * id). The home's 건물 단추 pick a building for 건물 안내 (C-04 · A-07); the 화장실 button on a site
 * without floor plans picks the 시설안내 list's 화장실 category.
 */
import { create } from 'zustand';
import type { KioskId } from '@shared/types/kiosk';
import { hasFloorMaps } from './lotteSample';

/** The 시설안내 category the 화장실 button opens — matched by name, without its order prefix ('1-화장실'). */
export const RESTROOM_CATEGORY = '화장실';

/**
 * Where the home's 화장실 button goes: the 층별안내 with 화장실 marked (LotteRestroomGuide), or — on
 * a site with no floor plans (lotteSite().floorMaps false) — the 시설안내 list on its 화장실 category.
 */
export const restroomRoute = (
  kioskId: KioskId,
): { screen: 'restroom'; category: null } | { screen: 'help'; category: string } =>
  hasFloorMaps(kioskId) ? { screen: 'restroom', category: null } : { screen: 'help', category: RESTROOM_CATEGORY };

/** True when a list category key ('1-화장실') is the named one ('화장실'). */
export const isCategory = (key: string, name: string): boolean => key.replace(/^\d+-/, '') === name;

export type BuildingTab = 'events' | 'hotspots';
export type BuildingPage = 'detail' | 'intro' | 'floors';

interface LotteNavState {
  /** Index into lotteSite(kioskId).buildings. */
  building: number;
  buildingTab: BuildingTab;
  /** The new 건물 상세 and the pages it opens: its 소개 (잠실-롯데백화점상세) or 층별안내 (도면). */
  buildingPage: BuildingPage;
  /**
   * The category a 롯데 list (뭐먹지 · 뭐사지 · 시설안내) opens on, by name ('화장실'); null = the
   * first, as the frames draw it. LotteListScreen reads it once when it opens and clears it.
   */
  listCategory: string | null;
  openBuilding: (building: number, tab?: BuildingTab) => void;
  setBuilding: (building: number) => void;
  setBuildingTab: (tab: BuildingTab) => void;
  setBuildingPage: (page: BuildingPage) => void;
  setListCategory: (category: string | null) => void;
}

export const useLotteNav = create<LotteNavState>((set) => ({
  building: 0,
  buildingTab: 'events',
  buildingPage: 'detail',
  listCategory: null,
  openBuilding: (building, tab = 'events') => set({ building, buildingTab: tab, buildingPage: 'detail' }),
  setBuilding: (building) => set({ building }),
  setBuildingTab: (buildingTab) => set({ buildingTab }),
  setBuildingPage: (buildingPage) => set({ buildingPage }),
  setListCategory: (listCategory) => set({ listCategory }),
}));
