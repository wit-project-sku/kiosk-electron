import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Donation images are bundled imports. The web app served them from /icons/…,
 * but the kiosk renderer has no public folder: an absolute src is a 404 in dev
 * and file:///icons/… in the installed app, so the picture silently goes missing.
 */
const FEATURE_DIR = resolve(__dirname, '../../../src/renderer/src/features/donation');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(tsx|ts|css)$/.test(name) ? [path] : [];
  });
}

describe('donation screens load images from the bundle', () => {
  it('has no root-absolute image paths', () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(FEATURE_DIR)) {
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, index) => {
          if (/(src=|url\()\s*["'(]?\/(icons|images|assets)\//.test(line)) {
            offenders.push(`${relative(FEATURE_DIR, file)}:${index + 1}: ${line.trim()}`);
          }
        });
    }
    expect(offenders).toEqual([]);
  });
});
