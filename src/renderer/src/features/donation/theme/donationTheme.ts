import type { CSSProperties } from 'react';
import { ORGANIZER_COLORS, type OrganizerColors } from './organizerColors';

/**
 * 기부 화면 색 (계획서 §색 정책, D6).
 *
 * - 배경은 모든 화면에서 키오스크 배경(`--kiosk-bg`).
 * - 머리·바닥·홈/뒤로·키패드·자판·결제 안내·확인 창은 키오스크 테마(`--donation-chrome`).
 * - 강조색(`--donation-accent`)은 여러 단체가 섞여 보이는 화면(진입·캠페인 목록·학교 고르기·
 *   기부의 벽)에선 키오스크 테마, NGO 흐름에선 주최 단체 색, 학교 흐름에선 학교 초록.
 *
 * 값은 전부 `.donation-root` 에 거는 CSS 변수라 기부 화면 밖으로 새지 않는다.
 */

/** 키오스크 테마 색을 강조색으로 쓰는 화면. */
const KIOSK_ACCENT_ROUTES = new Set(['/', '/campaigns', '/school', '/wall']);

/** 학교 기부 흐름(학교 상세 → … → 학교 벽 상세). `/school`(학교 고르기)은 빠진다. */
export function isSchoolFlowRoute(route: string): boolean {
  return route.startsWith('/school-');
}

export function isKioskAccentRoute(route: string): boolean {
  return KIOSK_ACCENT_ROUTES.has(route);
}

export function donationTheme(organizer: OrganizerColors | null, route: string): CSSProperties {
  let accent = 'var(--kiosk-primary)';
  let accentSoft = 'var(--kiosk-secondary)';
  if (!isKioskAccentRoute(route)) {
    const owner = isSchoolFlowRoute(route) ? ORGANIZER_COLORS.school : organizer;
    if (owner) {
      accent = owner.primary;
      accentSoft = owner.secondary;
    }
  }
  return {
    '--donation-bg': 'var(--kiosk-bg)',
    '--donation-surface': 'var(--kiosk-secondary)',
    '--donation-chrome': 'var(--kiosk-primary)',
    '--donation-chrome-hover': 'var(--kiosk-primary-hover)',
    '--donation-accent': accent,
    '--donation-accent-soft': accentSoft,
  } as CSSProperties;
}
