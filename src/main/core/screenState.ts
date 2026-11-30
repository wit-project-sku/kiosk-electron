/**
 * Pure helpers for the "running but broken" signal (ScreenStateMonitor) — what
 * the 5-minute update-command poll tells the server about the kiosk screen.
 * The server (admin-be V233) alerts on: fewer windows than expected, more than
 * one kiosk app, another program in front for 3+ minutes, a frozen screen.
 */
import { asciiHeader } from './healthReport';

/** Executable names of the two installs (electron-builder productName). */
export const PRODUCTION_EXE = 'witworldwide.exe';
export const BETA_EXE = 'witworldwide-beta.exe';

/**
 * Windows' own touch keyboards come to the front over the kiosk legitimately
 * (and leave by themselves); they are not "another program covering the screen".
 */
const BENIGN_FOREGROUND = new Set(['textinputhost', 'tabtip', 'osk']);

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
 * The probe script. One process per minute: GetForegroundWindow → its process,
 * plus the kiosk-app processes with their parents (an Electron app is a tree of
 * same-named processes; only the root is "an app").
 */
export const PROBE_SCRIPT = [
  "$ErrorActionPreference='SilentlyContinue'",
  'Add-Type -Namespace KioskProbe -Name W -MemberDefinition \'[DllImport("user32.dll")] public static extern System.IntPtr GetForegroundWindow(); [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(System.IntPtr h, out uint p);\'',
  '$h=[KioskProbe.W]::GetForegroundWindow(); $fp=[uint32]0; [void][KioskProbe.W]::GetWindowThreadProcessId($h,[ref]$fp)',
  '$fn=$null; if($fp -gt 0){ $fn=(Get-Process -Id $fp).ProcessName }',
  `$ps=@(Get-CimInstance Win32_Process -Filter "Name='${PRODUCTION_EXE}' OR Name='${BETA_EXE}'" | ForEach-Object { @{n=$_.Name;p=[int]$_.ProcessId;pp=[int]$_.ParentProcessId} })`,
  '@{fgPid=[int]$fp;fgName=$fn;procs=$ps} | ConvertTo-Json -Compress -Depth 3',
].join('; ');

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
  return { fgPid, fgName, procs };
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

/** Total kiosk apps running (production + beta), this one included. */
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
 * The foreground program when it is NOT this app (by pid), as an executable
 * name — or null when this app is in front, the foreground is unknown, or it is
 * a touch keyboard.
 */
export function foreignForeground(probe: Probe, ownPids: ReadonlySet<number>): string | null {
  if (probe.fgPid === null || ownPids.has(probe.fgPid) || !probe.fgName) return null;
  if (BENIGN_FOREGROUND.has(probe.fgName.toLowerCase())) return null;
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
