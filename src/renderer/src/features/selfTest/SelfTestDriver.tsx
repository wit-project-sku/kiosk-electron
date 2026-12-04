import { useEffect } from 'react';
import { useKioskStore } from '@renderer/store/kioskStore';
import { usePhotoStore } from '@renderer/store/photoStore';
import { walkMenus, type WalkButton } from './menuWalk';

declare global {
  interface Window {
    __kioskSelfTest?: { runMenu(from: number): Promise<unknown> };
  }
}

/** Data and layout settle after first paint (stores load over IPC). */
const SETTLE_MS = 4_000;

function isVisible(el: HTMLElement): boolean {
  if (el.getClientRects().length === 0) return false;
  const style = window.getComputedStyle(el);
  return style.visibility !== 'hidden' && style.display !== 'none' && style.opacity !== '0';
}

function labelOf(el: HTMLElement): string {
  return (el.getAttribute('aria-label') || el.innerText || el.textContent || '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 40);
}

function visibleButtons(): WalkButton[] {
  return [...document.querySelectorAll<HTMLElement>('button, [role="button"]')]
    .filter(isVisible)
    .map((el) => ({ label: labelOf(el), click: () => el.click() }));
}

/**
 * A webview that takes up room on screen. Insadong/Osan keep 기부 mounted in a
 * 0×0 layer while hidden, so presence in the DOM alone is not enough.
 */
function embedOnScreen(): boolean {
  return [...document.querySelectorAll<HTMLElement>('webview')].some((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && isVisible(el);
  });
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Mounted only in the invisible self-test window. Exposes the menu walk for
 * main (executeJavaScript) and makes sure the walk can never start a photo:
 * the photo flow opens the camera and drives the customer display.
 */
export function SelfTestDriver(): null {
  useEffect(() => {
    usePhotoStore.setState({ start: () => undefined });
    window.__kioskSelfTest = {
      async runMenu(from: number) {
        await sleep(SETTLE_MS);
        return walkMenus(
          {
            screen: () => useKioskStore.getState().screen,
            goHome: () => useKioskStore.getState().setScreen('home'),
            sleep,
            buttons: visibleButtons,
            text: () => document.body.innerText,
            hasEmbed: embedOnScreen,
          },
          from,
        );
      },
    };
    return () => {
      delete window.__kioskSelfTest;
    };
  }, []);
  return null;
}
