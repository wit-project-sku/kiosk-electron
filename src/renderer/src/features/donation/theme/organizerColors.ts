/**
 * 주최 단체 색 (Figma 지정 hex). 로고 이미지가 없는 파일로 따로 두어
 * donationTheme 과 그 단위 테스트가 이미지 import 없이 쓸 수 있게 한다.
 */
export interface OrganizerColors {
  /** 강조색(진행바·버튼·포커스링 등). */
  primary: string;
  /** 강조색의 밝은 변형(그라데이션·보조 요소). */
  secondary: string;
}

export const ORGANIZER_COLORS = {
  savethechildren: { primary: '#DA291C', secondary: '#E8584E' },
  unicef: { primary: '#009FE3', secondary: '#33B4EC' },
  goodneighbors: { primary: '#89A330', secondary: '#A6BD55' },
  school: { primary: '#30B95C', secondary: '#5ECA80' },
} as const satisfies Record<string, OrganizerColors>;
