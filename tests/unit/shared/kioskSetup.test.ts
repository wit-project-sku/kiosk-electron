import { describe, expect, it } from 'vitest';
import { OFFICE_PCS } from '@shared/config/testRig';
import { KIOSK_LOCATIONS } from '@shared/config/kioskLocations';
import {
  SETUP_ARG,
  cardTerminalChoice,
  setupSites,
  setupActions,
  setupConfirmText,
  setupStateFor,
  siteNumberOf,
  withoutSetupArg,
} from '@shared/config/kioskSetup';

describe('지점 설정 — when the screen opens', () => {
  it('a fresh machine (no config keys, no kiosk.db) must choose a site', () => {
    expect(setupStateFor({ storedKeys: 0, databaseExists: false, pending: false, argv: [] })).toBe(
      'required',
    );
  });

  it('a machine that has run before boots as it did, even unprovisioned', () => {
    // Empty kiosk-config.json but an existing kiosk.db: a live kiosk that relied on
    // the W001 default must not stop at a setup screen after an update.
    expect(
      setupStateFor({ storedKeys: 0, databaseExists: true, pending: false, argv: [] }),
    ).toBeNull();
    // Only the 제주 renumber flag stored (every run since 2026-10-26 writes it).
    expect(
      setupStateFor({ storedKeys: 1, databaseExists: false, pending: false, argv: [] }),
    ).toBeNull();
  });

  it('the desktop shortcut asks for it on a provisioned machine', () => {
    expect(
      setupStateFor({
        storedKeys: 2,
        databaseExists: true,
        pending: false,
        argv: ['app.exe', SETUP_ARG],
      }),
    ).toBe('requested');
  });

  it('a fresh machine stays `required` even when opened from the shortcut', () => {
    expect(
      setupStateFor({ storedKeys: 0, databaseExists: false, pending: false, argv: [SETUP_ARG] }),
    ).toBe('required');
  });

  it('a fresh machine closed without choosing is still fresh on its next launch', () => {
    expect(setupStateFor({ storedKeys: 2, databaseExists: true, pending: true, argv: [] })).toBe(
      'required',
    );
  });

  it('the restart after saving drops --setup', () => {
    expect(withoutSetupArg(['.', SETUP_ARG, '--foo'])).toEqual(['.', '--foo']);
  });
});

describe('지점 설정 — sites and confirmation', () => {
  const SETUP_SITES = setupSites({ stageServer: false });

  const num = (code: string): number => Number(code.replace(/\D/g, ''));

  it('offers every venue and office PC once each, in kiosk-number order', () => {
    const codes = SETUP_SITES.map((s) => s.code);
    const live = Object.values(KIOSK_LOCATIONS)
      .filter((l) => !l.setupStageOnly)
      .map((l) => l.code);
    const office = OFFICE_PCS.filter((pc) => !pc.stageOnly).map((pc) => pc.code);
    expect([...codes].sort()).toEqual([...live, ...office].sort());
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes.map(num)).toEqual([...codes.map(num)].sort((x, y) => x - y));
    for (const code of office)
      expect(SETUP_SITES.find((s) => s.code === code)?.testRig, code).toBe(true);
    expect(SETUP_SITES.find((s) => s.code === 'W008')?.testRig).toBe(false);
  });

  it('a stage build offers every kiosk number the stage server has (1~15; not 203 — 건대, never installed)', () => {
    expect(setupSites({ stageServer: true }).map((s) => num(s.code))).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
    ]);
  });

  it('a stage build leaves out W201, deleted from the stage server; production keeps it', () => {
    expect(OFFICE_PCS.find((pc) => pc.code === 'W201')?.prodOnly).toBe(true);
    expect(setupSites({ stageServer: true }).map((s) => s.code)).not.toContain('W201');
    expect(SETUP_SITES.map((s) => s.code)).toContain('W201');
  });

  it('a production build leaves out what production does not have yet: 롯데 W012~W014, 혜화 W015 and HQ W010', () => {
    const production = SETUP_SITES.map((s) => s.code);
    const stage = setupSites({ stageServer: true }).map((s) => s.code);
    for (const code of ['W012', 'W013', 'W014', 'W015'] as const) {
      expect(KIOSK_LOCATIONS[code].setupStageOnly).toBe(true);
      expect(production).not.toContain(code);
      expect(stage).toContain(code);
    }
    expect(production).not.toContain('W010');
    expect(stage).toContain('W010');
    expect(production.map(num)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 201]);
  });

  it('numbers 세계자연유산본부 11 and 롯데 12~14, the server kiosk ids since V224 / V254', () => {
    expect(KIOSK_LOCATIONS.W011.name).toBe('세계자연유산본부');
    expect(KIOSK_LOCATIONS.W012.name).toBe('롯데월드몰');
    expect(KIOSK_LOCATIONS.W013.name).toBe('롯데백화점 청량리점');
    expect(KIOSK_LOCATIONS.W014.name).toBe('롯데시네마 홍대입구점');
    for (const gone of ['W010', 'W202'])
      expect(Object.keys(KIOSK_LOCATIONS)).not.toContain(gone);
  });

  it('shows each site by its server kiosk table name', () => {
    const stage = setupSites({ stageServer: true });
    expect(stage.find((s) => s.code === 'W001')!.name).toBe('#W001-인사동=북인사광장');
    expect(stage.find((s) => s.code === 'W007')!.name).toBe('#W007 HQ-2개 모니터');
    expect(stage.find((s) => s.code === 'W014')!.name).toBe('#W014-마포구=롯데시네마 홍대입구');
    expect(stage.find((s) => s.code === 'W015')!.name).toBe('#W015-종로구=혜화역');
    for (const s of stage) expect(s.name).toMatch(new RegExp(`^#${s.code}[ -]`));
  });

  it('names each site by its kiosk number', () => {
    expect(siteNumberOf('W008')).toBe('8');
    expect(siteNumberOf('W007')).toBe('7');
    expect(siteNumberOf('W201')).toBe('201');
  });

  it('asks before saving, naming the site and the number its records go under', () => {
    const airport = SETUP_SITES.find((s) => s.code === 'W008')!;
    expect(setupConfirmText(airport).message).toContain(`${airport.name}(8번)`);
    expect(setupConfirmText(airport).detail).toContain('8번');

    const rig = SETUP_SITES.find((s) => s.code === 'W007')!;
    expect(setupConfirmText(rig).detail).toContain('7번');
    expect(setupConfirmText(rig).detail).toContain('핀');
  });
});

describe('지점 설정 — 카드 결제 단말기 switch (office PCs, dev mode)', () => {
  const SITES = setupSites({ stageServer: true });
  const office = SITES.find((s) => s.code === 'W006')!;
  const venue = SITES.find((s) => s.code === 'W008')!;

  it('is offered only for an office PC, and only in dev mode', () => {
    expect(cardTerminalChoice(office, true)).toBe(true);
    expect(cardTerminalChoice(office, false)).toBe(false);
    // A venue's terminal comes with its site.
    expect(cardTerminalChoice(venue, true)).toBe(false);
    expect(cardTerminalChoice(null, true)).toBe(false);
  });

  it('the confirm box says what the switch does', () => {
    expect(setupConfirmText(office, { cardTerminal: true }).detail).toContain(
      '카드 결제 단말기로 결제',
    );
    expect(setupConfirmText(office, { cardTerminal: false }).detail).toContain('결제 불가');
    // No switch: no terminal line.
    expect(setupConfirmText(office).detail).not.toContain('단말기');
  });

  it('flipping only the switch keeps the number and asks about the terminal', () => {
    const text = setupConfirmText(office, { cardTerminal: true, sameSite: true });
    expect(text.message).toContain('결제 단말기 설정');
    expect(text.message).not.toContain('으로 바꿀까요');
  });

  it('the confirm box names the beta test terminal', () => {
    const venue = setupConfirmText(SITES.find((s) => s.code === 'W008')!, {
      betaTerminalId: '7804097004',
    });
    expect(venue.detail).toContain('7804097004');
    const same = setupConfirmText(office, { betaTerminalId: '7804097003', sameSite: true });
    expect(same.message).toContain('결제 단말기 설정');
    expect(same.detail).toContain('7804097003');
  });
});

describe('지점 설정 — footer buttons', () => {
  it('the shortcut with the app off starts the kiosk as it is', () => {
    expect(setupActions('requested', false)).toEqual({
      closeLabel: '닫기',
      primary: 'launch',
      primaryLabel: '앱 실행',
      primaryEnabled: true,
    });
  });

  it('choosing another site there saves it and starts as that site', () => {
    expect(setupActions('requested', true)).toMatchObject({
      primary: 'save',
      primaryLabel: '저장하고 실행',
      primaryEnabled: true,
    });
  });

  it('a fresh PC cannot start before a site is saved', () => {
    expect(setupActions('required', false)).toMatchObject({
      closeLabel: '나중에 하기',
      primary: 'save',
      primaryEnabled: false,
    });
    expect(setupActions('required', true)).toMatchObject({
      primary: 'save',
      primaryLabel: '저장하고 실행',
      primaryEnabled: true,
    });
  });

  it('over a running kiosk there is nothing to launch — only save', () => {
    expect(setupActions(null, false)).toMatchObject({
      primary: 'save',
      primaryLabel: '저장',
      primaryEnabled: false,
    });
    expect(setupActions(null, true)).toMatchObject({ primary: 'save', primaryEnabled: true });
  });
});
