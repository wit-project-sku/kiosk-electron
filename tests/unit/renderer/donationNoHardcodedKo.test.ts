import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Donation screens show text only through useDonationText (t / pick / won), so
 * every language is covered. A Korean literal in a .tsx is copy that skipped the
 * key table. Comments may stay Korean.
 *
 * Out of scope on purpose (.ts, not screens): theme/organizers.ts keywords (they
 * match Korean server names), i18n/donationStrings.ts (the table itself),
 * utils/donationErrors.ts (matches Korean server messages).
 */
const FEATURE_DIR = resolve(__dirname, '../../../src/renderer/src/features/donation');

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return tsxFiles(path);
    return name.endsWith('.tsx') ? [path] : [];
  });
}

function stripComments(source: string): string {
  return (
    source
      // block comments, including JSX {/* … */}
      .replace(/\/\*[\s\S]*?\*\//g, '')
      // line comments (not the // inside a URL such as http://)
      .replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1')
  );
}

describe('donation screens have no hard-coded Korean', () => {
  const files = tsxFiles(FEATURE_DIR);

  it('finds the screen files', () => {
    expect(files.length).toBeGreaterThan(20);
  });

  it('keeps Korean out of every .tsx outside comments', () => {
    const offenders: string[] = [];
    for (const file of files) {
      stripComments(readFileSync(file, 'utf8'))
        .split('\n')
        .forEach((line, index) => {
          if (/[가-힣]/.test(line)) {
            offenders.push(`${relative(FEATURE_DIR, file)}:${index + 1}: ${line.trim()}`);
          }
        });
    }
    expect(offenders).toEqual([]);
  });
});
