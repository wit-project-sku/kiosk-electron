import { describe, expect, it } from 'vitest';
import {
  BETA_EXE,
  LAB_EXE,
  PROBLEM_CONFIRM_MS,
  allKnown,
  newProblems,
  DUAL_MEMORY_MS,
  PRODUCTION_EXE,
  appRoots,
  countApps,
  expectsDualDisplay,
  foreignForeground,
  parseProbe,
  probeScript,
  problemsIn,
  productionRunning,
  worseSnapshot,
  screenHeaders,
  type Probe,
  type ProbeProcess,
} from '@main/core/screenState';

/** An Electron app = a root process plus same-named helpers parented to it. */
const app = (exe: string, root: number, helpers = 3, parent = 4): ProbeProcess[] => [
  { n: exe, p: root, pp: parent },
  ...Array.from({ length: helpers }, (_, i) => ({ n: exe, p: root + i + 1, pp: root })),
];

describe('parseProbe', () => {
  it('reads the PowerShell JSON, including a one-process list ConvertTo-Json flattens', () => {
    expect(
      parseProbe(
        '{"fgPid":10,"fgName":"chrome","procs":{"n":"witworldwide.exe","p":10,"pp":4}}\r\n',
      ),
    ).toEqual({
      fgPid: 10,
      fgName: 'chrome',
      coverPid: null,
      coverName: null,
      remote: false,
      procs: [{ n: 'witworldwide.exe', p: 10, pp: 4 }],
    });
    expect(
      parseProbe('{"fgPid":0,"fgName":null,"coverPid":0,"coverName":null,"procs":[]}'),
    ).toEqual({
      fgPid: null,
      fgName: null,
      coverPid: null,
      coverName: null,
      remote: false,
      procs: [],
    });
    expect(
      parseProbe(
        '{"fgPid":5,"fgName":"witworldwide","coverPid":9,"coverName":"chrome","procs":[]}',
      ),
    ).toMatchObject({
      coverPid: 9,
      coverName: 'chrome',
    });
  });

  it('reads whether a TeamViewer session is connected (anything but true is no)', () => {
    expect(parseProbe('{"fgPid":5,"remote":true,"procs":[]}')?.remote).toBe(true);
    expect(parseProbe('{"fgPid":5,"remote":false,"procs":[]}')?.remote).toBe(false);
    expect(parseProbe('{"fgPid":5,"remote":"True","procs":[]}')?.remote).toBe(false);
    expect(parseProbe('{"fgPid":5,"procs":[]}')?.remote).toBe(false);
  });

  it('returns null for unusable output and drops malformed processes', () => {
    expect(parseProbe('')).toBeNull();
    expect(parseProbe('Add-Type : error')).toBeNull();
    expect(parseProbe('{"fgPid":5,"procs":[{"n":"x"},{"n":"a.exe","p":1,"pp":0}]}')?.procs).toEqual(
      [{ n: 'a.exe', p: 1, pp: 0 }],
    );
  });
});

describe('counting kiosk apps', () => {
  it('counts each app once however many helper processes it has', () => {
    expect(countApps(app(PRODUCTION_EXE, 100))).toBe(1);
    expect(countApps([...app(PRODUCTION_EXE, 100), ...app(BETA_EXE, 200)])).toBe(2);
    expect(
      appRoots([...app(PRODUCTION_EXE, 100), ...app(PRODUCTION_EXE, 300)]).get(PRODUCTION_EXE),
    ).toBe(2);
    expect(countApps([])).toBe(0);
  });

  it('sees the production app regardless of case, and not a beta alone', () => {
    expect(productionRunning(app('WitWorldWide.exe', 100))).toBe(true);
    expect(productionRunning(app(BETA_EXE, 100))).toBe(false);
    expect(productionRunning(app(LAB_EXE, 100))).toBe(false);
  });
});

describe('foreignForeground', () => {
  const own = new Set([100, 101]);
  it('is null when this app (any of its pids) is in front or the foreground is unknown', () => {
    expect(
      foreignForeground(
        {
          fgPid: 100,
          fgName: 'witworldwide',
          coverPid: null,
          coverName: null,
          remote: false,
          procs: [],
        },
        own,
      ),
    ).toBeNull();
    expect(
      foreignForeground(
        { fgPid: null, fgName: null, coverPid: null, coverName: null, remote: false, procs: [] },
        own,
      ),
    ).toBeNull();
  });
  it('names a window covering a kiosk screen even while the kiosk keeps the focus (Chrome on monitor 2)', () => {
    expect(
      foreignForeground(
        {
          fgPid: 100,
          fgName: 'witworldwide',
          coverPid: 9,
          coverName: 'chrome',
          remote: false,
          procs: [],
        },
        own,
      ),
    ).toBe('chrome.exe');
    expect(
      foreignForeground(
        {
          fgPid: 100,
          fgName: 'witworldwide',
          coverPid: 9,
          coverName: 'TextInputHost',
          remote: false,
          procs: [],
        },
        own,
      ),
    ).toBeNull();
  });

  it('names another program, but not Windows touch keyboards', () => {
    expect(
      foreignForeground(
        { fgPid: 7, fgName: 'chrome', coverPid: null, coverName: null, remote: false, procs: [] },
        own,
      ),
    ).toBe('chrome.exe');
    expect(
      foreignForeground(
        {
          fgPid: 7,
          fgName: 'TextInputHost',
          coverPid: null,
          coverName: null,
          remote: false,
          procs: [],
        },
        own,
      ),
    ).toBeNull();
  });
});

describe('foreignForeground — TeamViewer remote maintenance (W009, 2026-12-04)', () => {
  const own = new Set([100]);
  const probe = (over: Partial<Probe>): Probe => ({
    fgPid: 100,
    fgName: 'witworldwide',
    coverPid: null,
    coverName: null,
    remote: false,
    procs: [],
    ...over,
  });

  it('reports nothing while a session is connected, whatever is in front or on top', () => {
    expect(foreignForeground(probe({ remote: true, fgPid: 7, fgName: 'chrome' }), own)).toBeNull();
    expect(
      foreignForeground(probe({ remote: true, coverPid: 9, coverName: 'chrome' }), own),
    ).toBeNull();
  });

  it("never names TeamViewer's own windows, even before the session process shows", () => {
    expect(foreignForeground(probe({ fgPid: 7, fgName: 'TeamViewer' }), own)).toBeNull();
    expect(
      foreignForeground(probe({ coverPid: 9, coverName: 'TeamViewer_Desktop' }), own),
    ).toBeNull();
  });

  it('still names Chrome once no session is connected', () => {
    expect(foreignForeground(probe({ fgPid: 7, fgName: 'chrome' }), own)).toBe('chrome.exe');
    expect(foreignForeground(probe({ coverPid: 9, coverName: 'chrome' }), own)).toBe('chrome.exe');
  });
});

describe('expectsDualDisplay', () => {
  const now = 1_000_000_000_000;
  it('expects the customer display while two monitors are seen, and for 7 days after', () => {
    expect(expectsDualDisplay(2, null, now)).toBe(true);
    expect(expectsDualDisplay(1, now - DUAL_MEMORY_MS + 1, now)).toBe(true);
    expect(expectsDualDisplay(1, now - DUAL_MEMORY_MS, now)).toBe(false);
    expect(expectsDualDisplay(1, null, now)).toBe(false);
  });
});

describe('screenHeaders', () => {
  it('formats what admin-be KioskScreenState reads', () => {
    expect(
      screenHeaders({
        windowsOpen: 1,
        windowsExpected: 2,
        displays: 1,
        appInstances: 2,
        foreground: 'chrome.exe',
        foregroundSec: 320.4,
        rendererStaleSec: 0,
      }),
    ).toEqual({
      'x-kiosk-windows': '1/2',
      'x-kiosk-displays': '1',
      'x-kiosk-app-instances': '2',
      'x-kiosk-foreground': 'chrome.exe',
      'x-kiosk-foreground-sec': '320',
      'x-kiosk-renderer-stale-sec': '0',
    });
  });

  it('leaves unknown values out and keeps every value ASCII and in range', () => {
    const h = screenHeaders({
      windowsOpen: 12,
      windowsExpected: 2,
      displays: 150,
      appInstances: null,
      foreground: '크롬 app.exe',
      foregroundSec: null,
      rendererStaleSec: 95.6,
    });
    expect(h['x-kiosk-windows']).toBe('9/2');
    expect(h['x-kiosk-displays']).toBe('99');
    expect(h).not.toHaveProperty('x-kiosk-app-instances');
    expect(h).not.toHaveProperty('x-kiosk-foreground-sec');
    expect(h['x-kiosk-foreground']).toMatch(/^[0-9A-Za-z._ ()-]+$/);
    expect(h['x-kiosk-renderer-stale-sec']).toBe('96');
  });
});

const snap = (over: Partial<Parameters<typeof screenHeaders>[0]> = {}) => ({
  windowsOpen: 2,
  windowsExpected: 2,
  displays: 2,
  appInstances: 1,
  foreground: null,
  foregroundSec: 0,
  rendererStaleSec: 0,
  ...over,
});

describe('worseSnapshot — what happened between two polls is kept', () => {
  it('keeps a missing window, a lost monitor, a second app and the longest cover', () => {
    const worst = [
      snap({ windowsOpen: 1, displays: 1 }),
      snap({ appInstances: 2 }),
      snap({ foreground: 'chrome.exe', foregroundSec: 240 }),
      snap(),
    ].reduce(worseSnapshot);
    expect(worst).toEqual(
      snap({
        windowsOpen: 1,
        displays: 1,
        appInstances: 2,
        foreground: 'chrome.exe',
        foregroundSec: 240,
      }),
    );
  });

  it('a healthy period stays healthy', () => {
    expect(worseSnapshot(snap(), snap())).toEqual(snap());
  });
});

describe('problemsIn — the server rules, for sending the signal early', () => {
  it('flags each problem at the server threshold', () => {
    expect(problemsIn(snap())).toEqual([]);
    expect(problemsIn(snap({ windowsOpen: 1 }))).toEqual(['WINDOW_MISSING']);
    expect(problemsIn(snap({ appInstances: 2 }))).toEqual(['DUPLICATE_APP']);
    expect(problemsIn(snap({ foreground: 'chrome.exe', foregroundSec: 179 }))).toEqual([]);
    expect(problemsIn(snap({ foreground: 'chrome.exe', foregroundSec: 180 }))).toEqual([
      'SCREEN_COVERED',
    ]);
    expect(problemsIn(snap({ rendererStaleSec: 120 }))).toEqual(['SCREEN_FROZEN']);
  });
});

describe('probeScript', () => {
  it('asks about this process and ends with one JSON line', () => {
    const script = probeScript(4321);
    expect(script).toContain('[KioskZ]::Cover([uint32]4321)');
    expect(script).toContain("Get-Process -Name 'TeamViewer_Desktop'");
    expect(script).toContain('remote=$rs');
    expect(script).toContain("@'\n");
    expect(script.trim().endsWith('ConvertTo-Json -Compress -Depth 3')).toBe(true);
  });
});

describe('problem confirmation helpers', () => {
  it('allKnown: nothing new to confirm', () => {
    expect(allKnown([], [])).toBe(true);
    expect(allKnown(['WINDOW_MISSING'], ['WINDOW_MISSING', 'DUPLICATE_APP'])).toBe(true);
    expect(allKnown(['WINDOW_MISSING'], [])).toBe(false);
  });

  it('newProblems: only the ones not seen before', () => {
    expect(newProblems(['WINDOW_MISSING', 'SCREEN_COVERED'], ['WINDOW_MISSING'])).toEqual([
      'SCREEN_COVERED',
    ]);
    expect(newProblems([], ['WINDOW_MISSING'])).toEqual([]);
  });

  it('waits 10 s — longer than the 5 s display reopen', () => {
    expect(PROBLEM_CONFIRM_MS).toBe(10_000);
  });
});
