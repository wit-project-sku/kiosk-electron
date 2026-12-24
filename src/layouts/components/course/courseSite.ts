import type { ComponentType, ReactNode } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import type { Lang } from '@renderer/lib/i18n';
import type { DetailItem } from '@renderer/store/detailStore';
import type { Shop } from '@shared/types/shop';
import type { ThemeKey } from './courseThemes';

/** What the course screens need from a site's page chrome. */
export interface CourseFrameProps {
  controller: KioskController;
  subtitle?: string;
  /** The result's bold description, without the star. */
  strongSubtitle?: boolean;
  onBack: () => void;
  /** The landing and the short builder leave room for the site's banner. */
  showBanner?: boolean;
  children: ReactNode;
}

/** Everything that differs between the sites sharing 뭐하지 (인사동 · 혜화 · 오색시장). */
export interface CourseSite {
  /** Draws the page around a screen, with 뭐하지 as its title. */
  Frame: ComponentType<CourseFrameProps>;
  /** Sheet row of the builder's line under the title. Default: Insa_Todo_Subtitle1. */
  subtitleKey?: string;
  /** Sheet row of the landing's note. Default: the shared line, naming this kiosk. */
  startNoteKey?: string;
  /**
   * The shop bases that are 즐길 거리, in tile order, each with its label colour. Leave out 도와줘
   * and 숙박: they are not places to walk to, and the API answers 404 for them.
   */
  joyBases: readonly { base: string; color: string }[];
  /** 즐길 거리 drawn in the drink colour, by name without the number. */
  drinks: readonly string[];
  /**
   * 즐길 거리 each 추천코스 card presets, by the catalogue's second-category name without its
   * number. A name the catalogue does not carry is skipped rather than sent; one written with its
   * number (`2-역사/유적`) is sent as it is, for a category that is no 즐길 거리 tile.
   */
  themePicks: Readonly<Record<ThemeKey, readonly string[]>>;
  /** Stands in for a missing photo. */
  noImage: string | undefined;
  /** 상세 payload for a stop of the route. */
  stopDetail: (shop: Shop, lang: Lang, category: string) => DetailItem;

  /* What 오색시장's frames add. */

  /** Ask for the 이동수단, and send it. Otherwise the route is on foot. */
  asksTransport?: boolean;
  /** 방문 인원 chips show numbers alone; the unit is in the label. */
  bareParty?: boolean;
  /** ♿: the 커스텀 questions and the 즐길 거리 are two pages, within reach (7878:45935 / 44811). */
  lowTwoPages?: boolean;
  /** A 추천코스's result: no chips of categories the visitor never picked, and a button to ask again. */
  themeRefresh?: boolean;
  /** A stop's 상세 is titled by the course and leads on to the next stop (`courseNext`). */
  chainStops?: boolean;
}
