/**
 * 손톱 촬영 '손이 들어오면 찍기' 설정값 — 제주·롯데 FillMe 의 config.ts 가 이 값을
 * FILLME_CONFIG.handGate 로 싣는다. 바꿀 곳은 여기 한 곳이다.
 */
export const FILLME_HAND_GATE = {
  /** false = 예전처럼 준비 3초 → 카운트다운 → 촬영(손을 보지 않음). */
  enabled: true,
  /** 손이 이만큼(ms) 계속 보이면 카운트다운 시작 — 약 0.5초. */
  stableMs: 500,
  /** 카운트다운 중 손이 이만큼(ms) 안 보이면 멈추고 다시 기다린다. */
  lostGraceMs: 400,
  /** 손 인식 모델이 이 시간(ms) 안에 준비되지 않으면 시간 촬영으로. */
  modelWaitMs: 8000,
  /**
   * 손을 이 시간(ms) 동안 못 잡으면 안내를 띄운 채 시간 카운트다운을 시작한다.
   * null = 시간 촬영으로 돌아가지 않고 계속 기다린다(무입력 90초가 처음 화면으로 돌린다).
   */
  noHandFallbackMs: 20000 as number | null,
  /** 손을 기다린 지 이만큼(ms) 지나면 '손이 보이면 촬영이 시작돼요' 안내. */
  hintAfterMs: 6000,
  /** 판정 주기(ms) — 초당 약 10번. */
  detectIntervalMs: 100,
  /** 이 신뢰도(0–1) 이상인 손만 '있다' 로 본다. 모델 자체 검출 기준은 0.35. */
  minScore: 0.4,
  /**
   * 보조 신호: 기다리기 시작한 첫 프레임 대비 화면 변화량(평균 밝기 차 0–255).
   * 기본은 꺼 둔다 — 재기만 하고(진단·로그) 판정에는 쓰지 않는다. W007 실기에서
   * 손이 근접해 모델이 놓친다는 것이 로그로 확인되면 enabled 를 켠다.
   */
  changeAssist: { enabled: false, threshold: 25 },
} as const;
