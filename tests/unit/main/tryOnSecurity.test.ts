// The try-on's outside hosts, and its paid key, must not leak past the lab display.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({ app: { isPackaged: true, getPath: () => '' }, session: {}, shell: {} }));
vi.mock('@electron-toolkit/utils', () => ({ is: { dev: false } }));
vi.mock('@main/core/logger', () => ({
  createLogger: () => ({ warn: vi.fn(), info: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));

const { isDisplayPage, productionCsp } = await import('@main/core/security');

describe('content security policy', () => {
  it('allows TryItOn only when asked to', () => {
    expect(productionCsp()).not.toMatch(/tryiton|aliyuncs|livekit|ikawn/);
    const lab = productionCsp(true);
    expect(lab).toMatch(/script-src [^;]*https:\/\/tryiton\.now https:\/\/api\.ikawn\.com;/);
    expect(lab).toMatch(/connect-src [^;]*wss:\/\/\*\.aliyuncs\.com/);
    expect(lab).not.toContain("'unsafe-eval'");
  });

  it('gives it to the customer display page alone', () => {
    const base = 'file:///C:/Program%20Files/Kiosk/resources/app.asar/out/renderer';
    expect(isDisplayPage(`${base}/display.html`)).toBe(true);
    expect(isDisplayPage(`${base}/index.html`)).toBe(false);
    expect(isDisplayPage('https://example.com/display.html')).toBe(false);
  });
});

it('the release build strips the TryItOn key from the bundled .env', () => {
  expect(readFileSync('.github/workflows/release.yml', 'utf8')).toContain("grep -v '^TRYITON_' .env");
});
