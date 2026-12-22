/**
 * Pure helpers for the "running but broken" signal (ScreenStateMonitor) — what
 * the 5-minute update-command poll tells the server about the kiosk screen.
 * The server (admin-be V233) alerts on: fewer windows than expected, more than
 * one kiosk app, another program in front for 3+ minutes, a frozen screen.
 */
import { asciiHeader } from './healthReport';

/** Executable names of the three installs (electron-builder productName). */
export const PRODUCTION_EXE = 'witworldwide.exe';
export const BETA_EXE = 'witworldwide-beta.exe';
export const LAB_EXE = 'witworldwide-lab.exe';

/**
 * Windows' own touch keyboards come to the front over the kiosk legitimately
 * (and leave by themselves); they are not "another program covering the screen".
 */
const BENIGN_FOREGROUND = new Set(['textinputhost', 'tabtip', 'osk']);

/**
 * TeamViewer runs this process only while someone is connected to the PC. During
 * a remote check the technician's TeamViewer panel and the programs they open are
 * meant to be in front — not "another program covering the screen" (W009 제주항,
 * 2026-12-04: TeamViewer.exe raised the alert during maintenance).
 */
export const REMOTE_SESSION_PROCESS = 'TeamViewer_Desktop';

/** TeamViewer's own windows (panel, toolbar, chat) — remote support, never a cover. */
const isRemoteSupportApp = (name: string): boolean => name.toLowerCase().startsWith('teamviewer');

/** How long a dual-monitor kiosk keeps expecting its second window after last seeing two monitors. */
export const DUAL_MEMORY_MS = 7 * 24 * 60 * 60_000;

export interface ProbeProcess {
  /** Image name, e.g. witworldwide.exe. */
  n: string;
  p: number;
  pp: number;
}

/** One PowerShell probe: the foreground window's process and every kiosk-app process. */
export interface Probe {
  fgPid: number | null;
  fgName: string | null;
  /** A window of another program stacked over a kiosk window (either screen), if any. */
  coverPid: number | null;
  coverName: string | null;
  /** A TeamViewer session is connected to this PC. */
  remote: boolean;
  procs: ProbeProcess[];
}

/** What the poll reports. Null fields are left out of the headers (the server treats them as unknown). */
export interface ScreenSnapshot {
  windowsOpen: number;
  windowsExpected: number;
  displays: number;
  appInstances: number | null;
  /** Another program's executable in front, or null when the kiosk is (or it is unknown). */
  foreground: string | null;
  foregroundSec: number | null;
  rendererStaleSec: number;
}

/**
 * C# for the probe: walk the top-level windows from the top of the z-order and
 * report the first window of ANOTHER process that sits above a big window of
 * this app (a kiosk screen) and covers at least a fifth of it. The foreground
 * window alone misses the customer display: Chrome on monitor 2 covers it
 * while the touch window keeps the focus (W007, 2026-11-30).
 */
const COVER_CS = [
  'using System; using System.Runtime.InteropServices; using System.Collections.Generic;',
  'public static class KioskZ {',
  '[DllImport("user32.dll")] static extern IntPtr GetTopWindow(IntPtr h);',
  '[DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint c);',
  '[DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);',
  '[DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);',
  '[DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r);',
  '[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();',
  '[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);',
  '[DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int s);',
  'public struct R { public int L, T, Rt, B; }',
  'static long Ov(R a, R b) { long w = Math.Min(a.Rt, b.Rt) - Math.Max(a.L, b.L); long h = Math.Min(a.B, b.B) - Math.Max(a.T, b.T); return (w > 0 && h > 0) ? w * h : 0; }',
  'public static uint Cover(uint own) {',
  '  var above = new List<KeyValuePair<uint, R>>();',
  '  for (IntPtr h = GetTopWindow(IntPtr.Zero); h != IntPtr.Zero; h = GetWindow(h, 2)) {',
  '    if (!IsWindowVisible(h) || IsIconic(h)) continue;',
  '    int cl; if (DwmGetWindowAttribute(h, 14, out cl, 4) == 0 && cl != 0) continue;',
  '    R r; if (!GetWindowRect(h, out r)) continue;',
  '    long a = (long)(r.Rt - r.L) * (r.B - r.T); if (a <= 0) continue;',
  '    uint p; GetWindowThreadProcessId(h, out p);',
  '    if (p == own) { if (a < 200L * 200L) continue; foreach (var o in above) if (Ov(o.Value, r) * 5 >= a) return o.Key; continue; }',
  '    above.Add(new KeyValuePair<uint, R>(p, r));',
  '  }',
  '  return 0;',
  '}',
  '}',
].join(' ');

/**
 * The probe script for this app's main process (it owns the kiosk windows). One
 * PowerShell run: the foreground window's process, a window covering a kiosk
 * screen, and the kiosk-app processes with their parents (an Electron app is a
 * tree of same-named processes; only the root is "an app").
 */
export function probeScript(ownPid: number): string {
  return [
    "$ErrorActionPreference='SilentlyContinue'",
    `Add-Type -TypeDefinition @'\n${COVER_CS}\n'@`,
    '$h=[KioskZ]::GetForegroundWindow(); $fp=[uint32]0; [void][KioskZ]::GetWindowThreadProcessId($h,[ref]$fp)',
    '$fn=$null; if($fp -gt 0){ $fn=(Get-Process -Id $fp).ProcessName }',
    `$cp=[KioskZ]::Cover([uint32]${Math.max(0, Math.floor(ownPid))})`,
    '$cn=$null; if($cp -gt 0){ $cn=(Get-Process -Id $cp).ProcessName }',
    `$rs=[bool](Get-Process -Name '${REMOTE_SESSION_PROCESS}')`,
    `$ps=@(Get-CimInstance Win32_Process -Filter "Name='${PRODUCTION_EXE}' OR Name='${BETA_EXE}' OR Name='${LAB_EXE}'" | ForEach-Object { @{n=$_.Name;p=[int]$_.ProcessId;pp=[int]$_.ParentProcessId} })`,
    '@{fgPid=[int]$fp;fgName=$fn;coverPid=[int]$cp;coverName=$cn;remote=$rs;procs=$ps} | ConvertTo-Json -Compress -Depth 3',
  ].join('\n');
}

/** Parse the probe's JSON. Null when the output is unusable (the probe then reports nothing). */
export function parseProbe(stdout: string): Probe | null {
  let raw: unknown;
  try {
    raw = JSON.parse(stdout.trim());
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const fgPid = typeof r['fgPid'] === 'number' && r['fgPid'] > 0 ? r['fgPid'] : null;
  const fgName = typeof r['fgName'] === 'string' && r['fgName'] ? r['fgName'] : null;
  const coverPid = typeof r['coverPid'] === 'number' && r['coverPid'] > 0 ? r['coverPid'] : null;
  const coverName = typeof r['coverName'] === 'string' && r['coverName'] ? r['coverName'] : null;
  // ConvertTo-Json turns a one-element array into a bare object.
  const list = Array.isArray(r['procs']) ? r['procs'] : r['procs'] ? [r['procs']] : [];
  const procs = list.filter(
    (x): x is ProbeProcess =>
      !!x &&
      typeof x === 'object' &&
      typeof (x as ProbeProcess).n === 'string' &&
      typeof (x as ProbeProcess).p === 'number' &&
      typeof (x as ProbeProcess).pp === 'number',
  );
  const remote = r['remote'] === true;
  return { fgPid, fgName, coverPid, coverName, remote, procs };
}

/** Root processes per image name — one per running app, however many helpers it has. */
export function appRoots(procs: readonly ProbeProcess[]): Map<string, number> {
  const pidsByName = new Map<string, Set<number>>();
  for (const x of procs) {
    const name = x.n.toLowerCase();
    if (!pidsByName.has(name)) pidsByName.set(name, new Set());
    pidsByName.get(name)!.add(x.p);
  }
  const roots = new Map<string, number>();
  for (const x of procs) {
    const name = x.n.toLowerCase();
    if (pidsByName.get(name)!.has(x.pp)) continue; // a helper of the same app
    roots.set(name, (roots.get(name) ?? 0) + 1);
  }
  return roots;
}

/** Total kiosk apps running (production + beta + lab), this one included. */
export function countApps(procs: readonly ProbeProcess[]): number {
  let total = 0;
  for (const n of appRoots(procs).values()) total += n;
  return total;
}

/** A beta build must step aside when the production app is running on the same PC. */
export function productionRunning(procs: readonly ProbeProcess[]): boolean {
  return (appRoots(procs).get(PRODUCTION_EXE) ?? 0) > 0;
}

/**
 * Another program's executable in the way of the kiosk — the window covering a
 * kiosk screen first (it is what a visitor sees), else the foreground program
 * when it is not this app (by pid). Null when nothing is in the way, it is
 * unknown, it is a Windows touch keyboard, or a TeamViewer session is on
 * (remote maintenance — nothing counts as covering the screen then).
 */
export function foreignForeground(probe: Probe, ownPids: ReadonlySet<number>): string | null {
  if (probe.remote) return null;
  const benign = (name: string): boolean =>
    BENIGN_FOREGROUND.has(name.toLowerCase()) || isRemoteSupportApp(name);
  if (
    probe.coverPid !== null &&
    !ownPids.has(probe.coverPid) &&
    probe.coverName &&
    !benign(probe.coverName)
  )
    return `${probe.coverName}.exe`;
  if (probe.fgPid === null || ownPids.has(probe.fgPid) || !probe.fgName) return null;
  if (benign(probe.fgName)) return null;
  return `${probe.fgName}.exe`;
}

/** Whether this kiosk should have its customer-display window up. */
export function expectsDualDisplay(
  displays: number,
  lastDualAt: number | null,
  now: number,
): boolean {
  return displays >= 2 || (lastDualAt !== null && now - lastDualAt < DUAL_MEMORY_MS);
}

/** Headers for the poll (admin-be KioskScreenState). Unknown values are not sent. */
export function screenHeaders(s: ScreenSnapshot): Record<string, string> {
  const clampDigit = (n: number): number => Math.max(0, Math.min(9, Math.round(n)));
  const small = (n: number): string => String(Math.max(0, Math.min(99, Math.round(n))));
  const seconds = (n: number): string => String(Math.max(0, Math.round(n)));
  const headers: Record<string, string> = {
    'x-kiosk-windows': `${clampDigit(s.windowsOpen)}/${clampDigit(s.windowsExpected)}`,
    'x-kiosk-displays': small(s.displays),
    'x-kiosk-renderer-stale-sec': seconds(s.rendererStaleSec),
  };
  if (s.appInstances !== null) headers['x-kiosk-app-instances'] = small(s.appInstances);
  if (s.foregroundSec !== null) headers['x-kiosk-foreground-sec'] = seconds(s.foregroundSec);
  if (s.foreground) {
    const name = asciiHeader(s.foreground, 64).replace(/[^0-9A-Za-z._ ()-]/g, '_');
    if (name) headers['x-kiosk-foreground'] = name;
  }
  return headers;
}

/**
 * The worse of two snapshots, field by field — what happened since the last poll
 * must not be lost because it was over by the time the poll went out.
 */
export function worseSnapshot(a: ScreenSnapshot, b: ScreenSnapshot): ScreenSnapshot {
  const missingA = a.windowsExpected - a.windowsOpen;
  const missingB = b.windowsExpected - b.windowsOpen;
  const windows = missingB > missingA ? b : a;
  const maxOrNull = (x: number | null, y: number | null): number | null =>
    x === null ? y : y === null ? x : Math.max(x, y);
  const coveredB = (b.foregroundSec ?? 0) > (a.foregroundSec ?? 0);
  return {
    windowsOpen: windows.windowsOpen,
    windowsExpected: windows.windowsExpected,
    displays: Math.min(a.displays, b.displays),
    appInstances: maxOrNull(a.appInstances, b.appInstances),
    foreground: coveredB ? b.foreground : (a.foreground ?? b.foreground),
    foregroundSec: maxOrNull(a.foregroundSec, b.foregroundSec),
    rendererStaleSec: Math.max(a.rendererStaleSec, b.rendererStaleSec),
  };
}

/** Thresholds the server alerts on (admin-be KioskIssueJudge) — a problem worth an early signal. */
export const SERVER_COVERED_SEC = 180;
export const SERVER_FROZEN_SEC = 120;

/** The problems in a snapshot, by the server's rules (for sending the signal early, not for judging). */
/**
 * A problem counts only if it is still there this long after it first showed up.
 * Quitting or relaunching closes the customer display a moment before the app is
 * gone, and WindowManager brings a lost display window back within 5 s — neither
 * is a kiosk out of service (11/30 W007: a normal quit raised '화면 창 부족').
 */
export const PROBLEM_CONFIRM_MS = 10_000;

/** Every problem in `problems` was already seen (`known`) — nothing to confirm. */
export function allKnown(problems: readonly string[], known: readonly string[]): boolean {
  return problems.every((p) => known.includes(p));
}

/** Problems in `problems` that `known` did not have — the ones worth an early signal. */
export function newProblems(problems: readonly string[], known: readonly string[]): string[] {
  return problems.filter((p) => !known.includes(p));
}

export function problemsIn(s: ScreenSnapshot): string[] {
  const out: string[] = [];
  if (s.windowsOpen < s.windowsExpected) out.push('WINDOW_MISSING');
  if ((s.appInstances ?? 0) > 1) out.push('DUPLICATE_APP');
  if (s.foreground && (s.foregroundSec ?? 0) >= SERVER_COVERED_SEC) out.push('SCREEN_COVERED');
  if (s.rendererStaleSec >= SERVER_FROZEN_SEC) out.push('SCREEN_FROZEN');
  return out;
}
