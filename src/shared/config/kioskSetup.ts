/**
 * 지점 설정 — choosing which site a PC is, from a screen instead of a terminal.
 *
 * Until 2026-11 a PC learned its site from `provision-kiosk` (a command writing
 * `kioskId` into kiosk-config.json), and a PC nobody provisioned silently booted
 * as W001 북인사마당 — its shots and touches landing in 북인사's numbers. Now:
 *
 *  - a FRESH machine (nothing in kiosk-config.json and no kiosk.db yet — this app
 *    has never run here) opens the setup window and nothing else until a site is
 *    picked (`required`). It stays that way across restarts until one is;
 *  - the installer's ONE desktop shortcut ("WITH 키오스크 앱", 2026-11-12 — it
 *    replaced the separate app and 지점 설정 shortcuts) starts the app with
 *    {@link SETUP_ARG} (`requested`). With the app off that opens this window
 *    alone: 앱 실행 starts the kiosk as it is, closing leaves the app off. Over a
 *    running kiosk it opens on top, and closing it leaves the kiosk running. It
 *    lives on the Windows desktop, behind the fullscreen kiosk window, so only
 *    staff at a keyboard or on TeamViewer reach it — never a visitor's finger.
 *    Booting does not go through it: the login auto-start launches the kiosk
 *    without the switch (PowerManager).
 *
 * A machine that has run before keeps booting exactly as it did, provisioned or
 * not: "never configured" alone is not enough to stop a working kiosk.
 */
import { KIOSK_LOCATIONS, type KioskLocationCode } from './kioskLocations';
import { OFFICE_PCS, kioskNumOf, type OfficePcCode } from './testRig';

/** `required` = fresh machine, nothing else until a site is chosen; `requested` = opened on purpose. */
export type KioskSetupState = 'required' | 'requested';

/** Command-line switch the desktop shortcut passes. */
export const SETUP_ARG = '--setup';

export type SetupSiteCode = KioskLocationCode | OfficePcCode;

export interface SetupSite {
  code: SetupSiteCode;
  name: string;
  /** An office PC (W006·W007·W010·W201): keeps its own number and previews any site (testRig.ts). */
  testRig: boolean;
}

/**
 * Every kiosk number a PC can be set to — the venues and the office PCs
 * (OFFICE_PCS) — in number order, so the window shows each number the server
 * has. One the production server does not have yet (`setupStageOnly` 롯데
 * W012~W014, the HQ PC W010) is offered only when this build talks to a stage
 * server, and one the stage server no longer has (`prodOnly` W201) only on
 * production — saving checks the same list, so a PC cannot be set to either.
 */
export function setupSites(opts: { stageServer: boolean }): readonly SetupSite[] {
  const venues = Object.values(KIOSK_LOCATIONS)
    .filter((loc) => opts.stageServer || !loc.setupStageOnly)
    .map((loc): SetupSite => ({ code: loc.code, name: loc.name, testRig: false }));
  const office = OFFICE_PCS.filter((pc) => (opts.stageServer ? !pc.prodOnly : !pc.stageOnly)).map(
    (pc): SetupSite => ({ code: pc.code, name: pc.name, testRig: true }),
  );
  return [...venues, ...office].sort((a, b) => kioskNumOf(a.code) - kioskNumOf(b.code));
}

/** The kiosk number as staff say it — the code without its letter: W008 → "008". */
export function siteNumberOf(code: SetupSiteCode): string {
  return code.replace(/^\D+/, '');
}

/**
 * The question asked before saving: one click in the list must not move a live kiosk.
 *
 * `cardTerminal` (dev mode, office PCs only — see {@link cardTerminalChoice}) says
 * whether this PC's own card terminal runs the payment agent. `sameSite` = only that
 * switch changed; the PC keeps its number.
 */
export function setupConfirmText(
  site: SetupSite,
  opts: { cardTerminal?: boolean; betaTerminalId?: string; sameSite?: boolean } = {},
): { message: string; detail: string } {
  const number = siteNumberOf(site.code);
  const terminal =
    (opts.cardTerminal === undefined
      ? ''
      : opts.cardTerminal
        ? '이 PC에 연결된 카드 결제 단말기로 결제합니다.\n'
        : '카드 결제 단말기를 쓰지 않습니다(결제 불가).\n') +
    (opts.betaTerminalId ? `결제 단말기 ID: ${opts.betaTerminalId} (베타 테스트)\n` : '');
  if (opts.sameSite) {
    return {
      message: `${site.name}(${number}번)의 결제 단말기 설정을 바꿀까요?`,
      detail: `${terminal}앱이 다시 시작됩니다.`,
    };
  }
  return {
    message: `이 PC를 ${site.name}(${number}번)으로 바꿀까요?`,
    detail: site.testRig
      ? `촬영 통계, 사진 보관, 업데이트, 오류 보고가 ${number}번으로 남습니다.\n화면은 왼쪽 위 핀으로 지점별로 바꿉니다.\n${terminal}앱이 다시 시작됩니다.`
      : `촬영·메뉴 통계, 사진 보관, 업데이트, 오류 보고가 ${number}번으로 남습니다.\n${terminal}앱이 다시 시작됩니다.`,
  };
}

/**
 * Whether the 지점 설정 window offers the 카드 결제 단말기 switch for `site`.
 *
 * An office PC (W006·W007·W010·W201) previews other sites, so the app cannot tell
 * from the site whether a TL-3800 is plugged in: the payment agent runs there only
 * with `testRigPayment` in kiosk-config.json (main/index.ts). Before this switch that
 * key could only be typed in by hand, and saving the beta kiosk as W006 on
 * 2026-12-08 silently stopped every payment on it. Dev mode only (DEV_MODE — beta
 * builds): production PCs are venues, whose terminal comes with the site.
 */
export function cardTerminalChoice(site: SetupSite | null | undefined, devMode: boolean): boolean {
  return devMode && site?.testRig === true;
}

/**
 * Decided once per launch, BEFORE the database is opened (opening it creates
 * kiosk.db, which would make every machine look like it had run before) and
 * before the first config read (which stores the 제주 renumber flag).
 */
export function setupStateFor(input: {
  /** Keys already in kiosk-config.json. */
  storedKeys: number;
  /** kiosk.db existed before this launch. */
  databaseExists: boolean;
  /** An earlier launch opened as `required` and no site has been chosen since. */
  pending: boolean;
  argv: readonly string[];
}): KioskSetupState | null {
  if (input.pending || (input.storedKeys === 0 && !input.databaseExists)) return 'required';
  if (input.argv.includes(SETUP_ARG)) return 'requested';
  return null;
}

/** What the window's main button does: start the kiosk as it is, or save a new site and restart. */
export type SetupPrimaryAction = 'launch' | 'save';

export interface SetupActions {
  closeLabel: string;
  primary: SetupPrimaryAction;
  primaryLabel: string;
  primaryEnabled: boolean;
}

/**
 * The two footer buttons for how the window was opened. `null` = over a running
 * kiosk: saving restarts it, and there is nothing to launch. `requested` = the
 * shortcut with the app off: with no new site chosen the button starts the
 * kiosk as it is. `required` = a fresh PC: it cannot start until a site is saved,
 * or it would record as the W001 default.
 */
export function setupActions(state: KioskSetupState | null, hasSelection: boolean): SetupActions {
  if (state === 'required') {
    return {
      closeLabel: '나중에 하기',
      primary: 'save',
      primaryLabel: '저장하고 실행',
      primaryEnabled: hasSelection,
    };
  }
  if (state === 'requested' && !hasSelection) {
    return { closeLabel: '닫기', primary: 'launch', primaryLabel: '앱 실행', primaryEnabled: true };
  }
  return {
    closeLabel: '닫기',
    primary: 'save',
    primaryLabel: state === 'requested' ? '저장하고 실행' : '저장',
    primaryEnabled: hasSelection,
  };
}

/** Relaunch arguments without the setup switch, so the restarted app opens normally. */
export function withoutSetupArg(args: readonly string[]): string[] {
  return args.filter((arg) => arg !== SETUP_ARG);
}
