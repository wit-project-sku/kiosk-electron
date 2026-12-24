/**
 * What a 롯데 home button chose, carried across `controller.navigate()` (which only takes a screen
 * id). The home's 건물 단추 pick a building for 건물 안내 (C-04 · A-07).
 */
import { create } from 'zustand';
import type { KioskScreenId } from '@shared/types/kiosk';
import type { CourseWhen, Interest, Course } from './lotteCoursePlan';

/**
 * A 뭐하지 course result, kept while its row's 상세 is open so 뒤로 lands on the same result (the
 * screen's own state is gone once LotteDetail replaces it). LotteKiosk drops it on any other screen.
 */
export interface CourseKeep {
  /** The film course's session (none on a 추천 코스). screen: set when it came from ③ 영화 상영
   *  시간, which lists every hall. */
  choice?: { title: string; start: string; screen?: string };
  /** 롯데 추천 코스 · 나만의 코스 without a film: the 머무를 시간 (STAY_OPTIONS index) and the
   *  server's course (null: it could not be reached). */
  stay?: number;
  stayCourse?: {
    mode: 'RECOMMENDED' | 'CUSTOM';
    course: Course | null;
    meters: number | null;
    /** The course's shops, sent as excludeShopIds when 다시 짜기 asks again. */
    shopIds?: number[];
  };
  /** The film course as the server planned it, so 뒤로 from a 상세 shows it without asking again. */
  filmCourse?: { course: Course | null; meters: number | null; shopIds?: number[] };
  when: CourseWhen;
  party: number;
  picks: Interest[];
  /** The planning clock, ms — the sessions shown and the course are worked out from it. */
  now: number;
}

export type BuildingTab = 'events' | 'hotspots';
export type BuildingPage = 'detail' | 'intro' | 'floors';

interface LotteNavState {
  /** Index into lotteSite(kioskId).buildings. */
  building: number;
  buildingTab: BuildingTab;
  /** The new 건물 상세 and the pages it opens: its 소개 (잠실-롯데백화점상세) or 층별안내 (도면). */
  buildingPage: BuildingPage;
  /**
   * How 롯데 시설안내 was opened, set by each way in (the 상세's 시설안내 button, the home's 화장실) so
   * it is never stale: where its 뒤로 goes (the 건물 상세 — 'building' — or null for home), and the
   * title it wears (the home's 화장실 opens it as '화장실'; null keeps '롯데 시설안내').
   */
  listBack: KioskScreenId | null;
  listTitle: string | null;
  course: CourseKeep | null;
  keepCourse: (course: CourseKeep | null) => void;
  enterList: (back: KioskScreenId | null, title?: string | null) => void;
  openBuilding: (building: number, tab?: BuildingTab) => void;
  setBuilding: (building: number) => void;
  setBuildingTab: (tab: BuildingTab) => void;
  setBuildingPage: (page: BuildingPage) => void;
}

export const useLotteNav = create<LotteNavState>((set) => ({
  building: 0,
  buildingTab: 'events',
  buildingPage: 'detail',
  listBack: null,
  listTitle: null,
  course: null,
  keepCourse: (course) => set({ course }),
  enterList: (listBack, listTitle = null) => set({ listBack, listTitle }),
  openBuilding: (building, tab = 'events') => set({ building, buildingTab: tab, buildingPage: 'detail' }),
  setBuilding: (building) => set({ building }),
  setBuildingTab: (buildingTab) => set({ buildingTab }),
  setBuildingPage: (buildingPage) => set({ buildingPage }),
}));
