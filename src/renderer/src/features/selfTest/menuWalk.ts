/**
 * The boot self-test's menu walk, run inside the invisible self-test window
 * (SelfTestDriver). It presses every visible home button in turn and keeps the
 * ones that leave home: each opened screen must render (no error screen, not
 * blank). Pure DOM + a few store hooks so it works for every layout without a
 * list of tiles per venue. The DOM side lives in SelfTestDriver; this part is pure.
 */
import type { SelfTestMenuReport } from '@shared/types/selfTest';

export const ERROR_SCREEN_TEXT = 'Something went wrong';
/** A screen with less text than this is taken as blank (every real screen has a title at least). */
const MIN_TEXT = 8;

/** A pressable thing on the home screen. */
export interface WalkButton {
  label: string;
  click(): void;
}

export interface MenuWalkHooks {
  screen(): string;
  goHome(): void;
  sleep(ms: number): Promise<void>;
  /** The visible buttons right now, labelled (DOM in SelfTestDriver). */
  buttons(): WalkButton[];
  /** Visible text of the whole window. */
  text(): string;
  /**
   * Whether an embedded website (webview — 기부·굿즈몰·TAX-FREE) is on screen.
   * The self-test window refuses to load those (they share the visitor's
   * session), so a screen that is only a webview reads as blank there.
   */
  hasEmbed?(): boolean;
}

/** Why the current screen is broken, or null when it rendered. */
export function brokenReason(text: string): string | null {
  if (text.includes(ERROR_SCREEN_TEXT)) return '오류 화면';
  if (text.trim().length < MIN_TEXT) return '빈 화면';
  return null;
}

/**
 * Buttons that change how the whole kiosk looks instead of opening a menu — the
 * language picker (KR/EN…) and the 저상 화면 toggle would leave every later label
 * in another language or layout. Navigation buttons go nowhere new.
 */
const LANGUAGE_CODES = new Set([
  'KR',
  'KO',
  'EN',
  'JP',
  'JA',
  'CN',
  'ZH',
  'VN',
  'VI',
  'ID',
  'TH',
  'RU',
]);

export function skipLabel(label: string): boolean {
  /* The side rail's own buttons: Menu opens a panel, ♿ and 음성 toggle a mode — none is a screen.
     '저상 화면' / '낮은 화면' / '홈으로' are the labels older rails used. */
  return (
    LANGUAGE_CODES.has(label) ||
    [
      '메뉴',
      '베리어프리 모드',
      '음성 안내',
      '저상 화면',
      '낮은 화면',
      '홈',
      '홈으로',
      '뒤로',
    ].includes(label)
  );
}

const OPEN_WAIT_MS = 700;
const RENDER_WAIT_MS = 1_500;
const HOME_WAIT_MS = 400;

/**
 * Walk from the `from`-th distinct home label. Stops early after a broken screen
 * (the error screen takes the whole app down) and says where to resume after the
 * window reloads (`next`); `next: null` = done.
 */
export async function walkMenus(
  hooks: MenuWalkHooks,
  from: number,
): Promise<SelfTestMenuReport & { next: number | null }> {
  const homeBroken = brokenReason(hooks.text());
  if (homeBroken) return { opened: 0, broken: [], homeError: homeBroken, next: null };
  const labels = [...new Set(hooks.buttons().map((b) => b.label))].filter(
    (l) => l && !skipLabel(l),
  );
  if (labels.length === 0) return { opened: 0, broken: [], homeError: '버튼이 없음', next: null };

  let opened = 0;
  const broken: SelfTestMenuReport['broken'] = [];
  for (let i = from; i < labels.length; i += 1) {
    const label = labels[i]!;
    hooks.goHome();
    await hooks.sleep(HOME_WAIT_MS);
    const button = hooks.buttons().find((b) => b.label === label);
    if (!button) continue;
    const homeText = hooks.text();
    button.click();
    await hooks.sleep(OPEN_WAIT_MS);
    const screen = hooks.screen();
    // Not a menu tile (language toggle, weather popup, the photo button — disabled here).
    if (screen === 'home') continue;
    await hooks.sleep(RENDER_WAIT_MS);
    const shown = hooks.text();
    // The header (clock, weather, home button) alone passes a length check, so a
    // screen that drew nothing new is caught by comparing with home.
    const reason = brokenReason(shown) ?? (shown === homeText ? '빈 화면' : null);
    // 화성 기부 (W005, 2026-12-01·02): a fullscreen webview with no app text
    // around it — blank only because this window does not load the site.
    if (reason === '빈 화면' && hooks.hasEmbed?.()) {
      opened += 1;
      continue;
    }
    if (reason) {
      broken.push({ label, reason });
      if (reason === '오류 화면') return { opened, broken, next: i + 1 };
      continue;
    }
    opened += 1;
  }
  hooks.goHome();
  return { opened, broken, next: null };
}
