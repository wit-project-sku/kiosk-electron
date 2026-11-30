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
