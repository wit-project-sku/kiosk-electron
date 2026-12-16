/**
 * This renderer is the boot self-test's invisible copy of the kiosk screen
 * (main/windows/SelfTestWindow loads index.html?selftest=1). It must not run
 * anything that touches the world — cameras, counting — and mounts the menu
 * walker instead. Main also refuses every write IPC from it (selfTestGuard).
 */
export const isSelfTestWindow = (): boolean =>
  new URLSearchParams(window.location.search).get('selftest') === '1';
