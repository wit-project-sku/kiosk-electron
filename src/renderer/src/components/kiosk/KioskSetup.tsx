import { useEffect, useState } from 'react';
import {
  cardTerminalChoice,
  setupActions,
  setupSites,
  siteNumberOf,
  type KioskSetupState,
  type SetupSite,
} from '@shared/config/kioskSetup';
import {
  BETA_TERMINAL_IDS,
  betaTerminalIdFor,
  type BetaTerminalId,
} from '@shared/config/betaPaymentTerminals';
import { isOk } from '@shared/types/result';
import { siteVideoCount } from '@renderer/lib/videoMap';
import styles from './KioskSetup.module.css';

interface SetupContext {
  /** How this window was opened — `null` = over a running kiosk (kioskSetup.ts). */
  state: KioskSetupState | null;
  /** This PC's own kiosk code. */
  current: string;
  /** The sites this build may be set to (setupSites — 롯데 only on a stage build). */
  sites: readonly SetupSite[];
  /** DEV_MODE (beta builds) — the 카드 결제 단말기 switch shows only then. */
  devMode: boolean;
  /** This office PC runs the payment agent now (kiosk-config.json testRigPayment). */
  cardTerminal: boolean;
  /** The BETA channel build — the 결제 단말기 ID choice shows only then. */
  betaChannel: boolean;
  /** This PC's office test terminal now (kiosk-config.json betaTerminalId, else the first). */
  betaTerminal: BetaTerminalId;
}

/**
 * 지점 설정 — the ordinary window that says which site this PC is (kioskSetup.ts).
 *
 * Opens by itself on a fresh machine, or from the installer's one desktop shortcut.
 * A site is chosen from the table, by location rather than region because 인사동
 * and 제주 have several kiosks each; its number comes with it. Saving asks once in
 * a system dialog, then the app restarts as that site. Opened with the app off and
 * no new site chosen, the main button is 앱 실행: the kiosk starts as it is.
 * This PC's own site starts checked and can be picked again, so a tester who
 * clicked another site can go back to 앱 실행 without reopening the window.
 *
 * In dev mode an office PC (W006·W007·W010·W201) also gets 카드 결제 단말기: whether
 * the TL-3800 plugged into this PC takes payments (cardTerminalChoice). Changing it
 * alone counts as a change, saved like a new site.
 *
 * On the BETA channel only, 결제 단말기 ID picks which of the office's two TL-3800
 * test terminals is plugged into this PC (BETA_TERMINAL_IDS) — a beta build cannot
 * tell the two office kiosks apart. Also saved like a new site.
 */
export function KioskSetup(): JSX.Element {
  const [context, setContext] = useState<SetupContext | null>(null);
  const [selected, setSelected] = useState<SetupSite | null>(null);
  const [videoCounts, setVideoCounts] = useState<Record<string, number> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The switch's value; null = untouched, so it shows this PC's current setting.
  const [cardTerminalPick, setCardTerminalPick] = useState<boolean | null>(null);
  // The beta test-terminal pick; null = untouched, so it shows this PC's current one.
  const [betaTerminalPick, setBetaTerminalPick] = useState<BetaTerminalId | null>(null);

  useEffect(() => {
    let alive = true;
    void window.api.app.bootstrap().then((result) => {
      if (!alive || !isOk(result)) return;
      const config = result.value.kioskConfig;
      setContext({
        state: config.setup ?? null,
        current: config.identityKioskId ?? config.kioskId,
        sites: setupSites({ stageServer: config.stageServer === true }),
        devMode: result.value.devMode === true,
        cardTerminal: config.testRigPayment === true,
        betaChannel: result.value.betaChannel === true,
        betaTerminal: betaTerminalIdFor(config.betaTerminalId),
      });
    });
    void window.api.videos.list().then((result) => {
      if (!alive || !isOk(result)) return;
      const counts: Record<string, number> = {};
      for (const site of setupSites({ stageServer: true })) {
        if (!site.testRig) counts[site.code] = siteVideoCount(result.value, site.code);
      }
      setVideoCounts(counts);
    });
    return () => {
      alive = false;
    };
  }, []);

  const required = context?.state === 'required';
  const sites = context?.sites ?? [];
  const currentSite = required ? undefined : sites.find((s) => s.code === context?.current);
  // What the table shows as chosen: the pick, or else this PC's own site.
  const chosen = selected ?? currentSite ?? null;
  // Choosing this PC's own site again is not a change.
  const newSite = chosen !== null && chosen !== currentSite ? chosen : null;
  const showCardTerminal = cardTerminalChoice(chosen, context?.devMode === true);
  const cardTerminal = cardTerminalPick ?? context?.cardTerminal === true;
  const cardTerminalChanged =
    showCardTerminal && chosen === currentSite && cardTerminal !== (context?.cardTerminal === true);
  const showBetaTerminal = context?.betaChannel === true;
  const betaTerminal = betaTerminalPick ?? context?.betaTerminal;
  const betaTerminalChanged =
    showBetaTerminal && chosen === currentSite && betaTerminal !== context?.betaTerminal;
  // What saving would apply: a new site, or this PC's own site with a payment setting changed.
  const toSave = newSite ?? (cardTerminalChanged || betaTerminalChanged ? chosen : null);
  const actions = setupActions(context?.state ?? null, toSave !== null);

  const save = (): void => {
    if (!toSave || saving) return;
    setSaving(true);
    setError(null);
    // Once confirmed a packaged build restarts, so this never settles.
    const options = {
      ...(showCardTerminal ? { cardTerminal } : {}),
      ...(showBetaTerminal && betaTerminal ? { betaTerminalId: betaTerminal } : {}),
    };
    void window.api.kiosk.applySetup(toSave.code, options).then(
      (result) => {
        setSaving(false);
        if (!isOk(result)) setError(result.error.message);
      },
      (e: unknown) => {
        setSaving(false);
        setError(e instanceof Error ? e.message : '저장하지 못했습니다.');
      },
    );
  };

  const launch = (): void => {
    if (saving) return;
    setSaving(true);
    setError(null);
    // A packaged build restarts as the kiosk, so this never settles.
    void window.api.kiosk.launchFromSetup().then(
      (result) => {
        setSaving(false);
        if (!isOk(result)) setError(result.error.message);
      },
      (e: unknown) => {
        setSaving(false);
        setError(e instanceof Error ? e.message : '앱을 실행하지 못했습니다.');
      },
    );
  };
  return (
    <main className={styles.root}>
      <p className={styles.intro}>
        {required
          ? '이 PC가 설치된 지점을 고르세요. 고르기 전에는 키오스크 화면이 열리지 않습니다.'
          : currentSite
            ? `현재 이 PC는 ${currentSite.name}(${siteNumberOf(currentSite.code)}번)입니다.`
            : '이 PC의 지점을 고르세요.'}
      </p>

      <div className={styles.list}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.pick} aria-label="선택" />
              <th className={styles.number}>ID</th>
              <th>키오스크 이름</th>
              <th className={styles.state}>상태</th>
            </tr>
          </thead>
          <tbody>
            {sites.map((site) => {
              const current = site === currentSite;
              return (
                <tr
                  key={site.code}
                  className={site === chosen ? styles.rowSelected : ''}
                  onClick={() => setSelected(site)}
                >
                  <td className={styles.pick}>
                    <input
                      type="radio"
                      name="site"
                      aria-label={site.name}
                      checked={site === chosen}
                      onChange={() => setSelected(site)}
                    />
                  </td>
                  <td className={styles.number}>{siteNumberOf(site.code)}</td>
                  <td>{site.name}</td>
                  <td className={styles.state}>
                    {current ? (
                      '현재'
                    ) : !site.testRig && videoCounts?.[site.code] === 0 ? (
                      <span className={styles.warn}>영상 없음</span>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {showCardTerminal && (
        <label className={styles.option}>
          <input
            type="checkbox"
            checked={cardTerminal}
            onChange={(e) => setCardTerminalPick(e.target.checked)}
            disabled={saving}
          />
          <span>
            카드 결제 단말기 사용
            <small className={styles.hint}>
              이 PC에 연결된 결제 단말기로 위드마켓·기부 결제를 받습니다. 끄면 결제가 되지 않습니다.
              (개발 모드에서만 보입니다)
            </small>
          </span>
        </label>
      )}

      {showBetaTerminal && (
        <fieldset className={styles.terminals} disabled={saving}>
          <legend>
            결제 단말기 ID
            <small className={styles.hint}>
              이 PC에 연결된 사무실 테스트 단말기를 고르세요. (베타 버전에서만 보입니다)
            </small>
          </legend>
          {BETA_TERMINAL_IDS.map((id, i) => (
            <label key={id} className={styles.option}>
              <input
                type="radio"
                name="beta-terminal"
                value={id}
                checked={betaTerminal === id}
                onChange={() => setBetaTerminalPick(id)}
              />
              <span>
                {id} <small className={styles.hint}>테스트 단말기 {i + 1}</small>
              </span>
            </label>
          ))}
        </fieldset>
      )}

      {error && <p className={styles.warn}>{error}</p>}

      <footer className={styles.actions}>
        <button type="button" onClick={() => window.close()} disabled={saving}>
          {actions.closeLabel}
        </button>
        <button
          type="button"
          onClick={actions.primary === 'launch' ? launch : save}
          disabled={!context || !actions.primaryEnabled || saving}
        >
          {actions.primaryLabel}
        </button>
      </footer>
    </main>
  );
}
