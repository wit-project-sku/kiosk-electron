/**
 * Pure pieces of the boot self-test (SelfTestService): turning what was
 * measured into the items the server stores (admin-be KioskSelfTestCheck).
 * Messages are Korean — they go straight into the operators' Telegram room.
 */
import type { SelfTestItem, SelfTestMenuReport } from '@shared/types/selfTest';
import type { ScreenSnapshot } from '@main/core/screenState';

export function windowsItem(s: ScreenSnapshot): SelfTestItem {
  const ok = s.windowsOpen >= s.windowsExpected;
  return {
    name: 'WINDOWS',
    result: ok ? 'PASS' : 'FAIL',
    message: ok ? undefined : `화면 창 ${s.windowsOpen}/${s.windowsExpected}`,
  };
}

export function displaysItem(s: ScreenSnapshot): SelfTestItem {
  const ok = s.displays >= s.windowsExpected;
  return {
    name: 'DISPLAYS',
    result: ok ? 'PASS' : 'FAIL',
    message: ok ? undefined : `모니터 ${s.displays}대 인식(${s.windowsExpected}대 필요)`,
  };
}

/** `buttons` null = this venue has no home-button rows to check (KADA). */
export function contentItem(buttons: number | null, outfits: number): SelfTestItem {
  const missing = [buttons === 0 ? '홈 버튼 0개' : null, outfits === 0 ? '의상 0벌' : null].filter(
    (m): m is string => m !== null,
  );
  return {
    name: 'CONTENT',
    result: missing.length ? 'FAIL' : 'PASS',
    message: missing.length ? missing.join(', ') : undefined,
  };
}

/** Merge the walk's passes (a broken screen reloads the window and the walk resumes). */
export function mergeMenuReports(reports: readonly SelfTestMenuReport[]): SelfTestMenuReport {
  return {
    opened: reports.reduce((n, r) => n + r.opened, 0),
    broken: reports.flatMap((r) => r.broken),
    homeError: reports.find((r) => r.homeError)?.homeError,
  };
}

export function menuItem(
  report: SelfTestMenuReport | null,
  ms: number,
  error?: string,
): SelfTestItem {
  if (!report)
    return { name: 'MENU', result: 'FAIL', ms, message: error ?? '메뉴 점검을 하지 못함' };
  if (report.homeError)
    return { name: 'MENU', result: 'FAIL', ms, message: `홈 화면 — ${report.homeError}` };
  if (report.broken.length) {
    const list = report.broken
      .slice(0, 5)
      .map((b) => `${b.label}(${b.reason})`)
      .join(', ');
    const more = report.broken.length > 5 ? ` 외 ${report.broken.length - 5}개` : '';
    return { name: 'MENU', result: 'FAIL', ms, message: `${list}${more}` };
  }
  if (report.opened === 0)
    return { name: 'MENU', result: 'FAIL', ms, message: '열리는 메뉴가 없음' };
  return { name: 'MENU', result: 'PASS', ms, message: `메뉴 ${report.opened}개 정상` };
}

/** Short reason from an AR failure for the operator (status + Digicon's message). */
export function arFailureMessage(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  const json = /"message"\s*:\s*"([^"]+)"/.exec(text);
  const status = /\((\d{3})\)/.exec(text);
  if (json) return `${status ? status[1] + ' ' : ''}${json[1]}`.slice(0, 180);
  return text.slice(0, 180);
}

/**
 * Which camera this PC normally takes photos with (userData/health/self-test.json).
 * W007 2026-11-30: with the photo camera unplugged the check passed — the
 * photo flow simply opened the next camera on the PC, so visitors would have
 * been shot with the wrong one. A different camera is therefore a failure.
 */
export interface CameraMemory {
  usual: string | null;
  /** A different camera seen on consecutive checks — adopted after CAMERA_ADOPT_AFTER (hardware really changed). */
  candidate: string | null;
  candidateCount: number;
}

export const CAMERA_ADOPT_AFTER = 3;

export const EMPTY_CAMERA_MEMORY: CameraMemory = {
  usual: null,
  candidate: null,
  candidateCount: 0,
};

/**
 * A software camera (Elgato Camera Hub's, OBS's …) — it relays some real camera,
 * so it says nothing about which one is plugged in. W003 2026-12-01: the first
 * check saw "Elgato Virtual Camera", remembered it, and every later check with
 * the real Facecam failed as "a different camera".
 */
export function isVirtualCamera(label: string): boolean {
  return /virtual/i.test(label);
}

/**
 * The CAMERA item for a camera that opened, and what to remember next. The first
 * camera seen becomes the usual one; a different one fails the check each time,
 * until it has been the one in use CAMERA_ADOPT_AFTER checks in a row.
 */
export function cameraItem(
  label: string,
  ms: number,
  memory: CameraMemory,
): { item: SelfTestItem; memory: CameraMemory } {
  const name = label.trim();
  if (!name) return { item: { name: 'CAMERA', result: 'PASS', ms }, memory };
  // Never remembered, never compared.
  if (isVirtualCamera(name)) {
    return {
      item: { name: 'CAMERA', result: 'PASS', ms, message: `${name}(가상 카메라)` },
      memory,
    };
  }
  // A virtual camera remembered by an older version gives way to the real one.
  if (memory.usual === null || memory.usual === name || isVirtualCamera(memory.usual)) {
    return {
      item: { name: 'CAMERA', result: 'PASS', ms, message: name },
      memory: { usual: name, candidate: null, candidateCount: 0 },
    };
  }
  const count = memory.candidate === name ? memory.candidateCount + 1 : 1;
  const item: SelfTestItem = {
    name: 'CAMERA',
    result: 'FAIL',
    ms,
    message: `평소 카메라(${memory.usual}) 대신 ${name} 사용`,
  };
  if (count >= CAMERA_ADOPT_AFTER) {
    return {
      item: {
        ...item,
        message: `${item.message} — ${CAMERA_ADOPT_AFTER}회 연속이라 이 카메라를 새 기본으로 기억`,
      },
      memory: { usual: name, candidate: null, candidateCount: 0 },
    };
  }
  return { item, memory: { usual: memory.usual, candidate: name, candidateCount: count } };
}
