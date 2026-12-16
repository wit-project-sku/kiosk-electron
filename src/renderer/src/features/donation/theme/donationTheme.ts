import type { CSSProperties } from 'react';
import { ORGANIZER_COLORS, type OrganizerColors } from './organizerColors';

/**
 * 기부 화면 색 (2026-12-03 사용자 지시로 D6 를 고침).
 *
 * - 진입 화면(`/`)만 키오스크 테마(`--kiosk-*`) — 지점마다 색이 다르다.
 * - 교복 기부(`/school`, `/school-*`)는 학교 초록이 메인 테마 — 조작부·강조 모두.
 * - NGO 기부: 여러 단체가 섞인 화면(캠페인 목록·기부의 벽)은 NGO 하늘색, 캠페인을 고른 뒤
 *   화면은 그 캠페인의 주최 단체 색(세이브더칠드런 빨강·유니세프 하늘·굿네이버스 연녹 —
 *   기부 웹 6282880 과 같은 방식). 단체를 모르면 하늘색. 조작부·강조 모두.
 * - 배경은 모든 화면에서 키오스크 배경(`--kiosk-bg`).
 *
 * 값은 전부 `.donation-root` 에 거는 CSS 변수라 기부 화면 밖으로 새지 않는다.
 */

/** NGO 기부 흐름의 메인 테마 — 하늘색. */
export const NGO_COLORS: OrganizerColors = ORGANIZER_COLORS.unicef;

/** 교복 기부 흐름 — 학교 고르기(`/school`)부터 학교 벽 상세까지. */
export function isSchoolRoute(route: string): boolean {
  return route === '/school' || route.startsWith('/school-');
}

/** 학교 상세 이후(`/school-*`). 학교 고르기(`/school`)는 빠진다. */
export function isSchoolFlowRoute(route: string): boolean {
  return route.startsWith('/school-');
}

/** NGO 단체가 섞여 보여 단체 색 대신 NGO 하늘색을 쓰는 화면. */
const NGO_MIXED_ROUTES = new Set(['/campaigns', '/wall']);

export function donationTheme(organizer: OrganizerColors | null, route: string): CSSProperties {
  const kiosk = route === '/';
  const flow = isSchoolRoute(route)
    ? ORGANIZER_COLORS.school
    : NGO_MIXED_ROUTES.has(route)
      ? NGO_COLORS
      : (organizer ?? NGO_COLORS);
  const primary = kiosk ? 'var(--kiosk-primary)' : flow.primary;
  const soft = kiosk ? 'var(--kiosk-secondary)' : flow.secondary;
  return {
    '--donation-bg': 'var(--kiosk-bg)',
    '--donation-surface': soft,
    '--donation-chrome': primary,
    '--donation-chrome-hover': kiosk ? 'var(--kiosk-primary-hover)' : flow.secondary,
    '--donation-accent': primary,
    '--donation-accent-soft': soft,
  } as CSSProperties;
}
