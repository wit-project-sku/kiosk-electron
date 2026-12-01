import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const script = join(__dirname, '../../../scripts/lockdown-kiosk.ps1');

describe('scripts/lockdown-kiosk.ps1', () => {
  it('is plain ASCII (Windows PowerShell 5.1 reads a BOM-less script as the ANSI code page)', () => {
    const text = readFileSync(script, 'utf8');
    expect([...text].filter((c) => c.charCodeAt(0) > 127)).toEqual([]);
  });

  it('keeps -Check, -Revert and the opt-in Task Manager block', () => {
    const text = readFileSync(script, 'utf8');
    expect(text).toMatch(/\[switch\]\$Check/);
    expect(text).toMatch(/\[switch\]\$Revert/);
    expect(text).toMatch(/if \(\$BlockTaskManager\)/);
  });

  // The CI runner is Windows: parse the script and run the read-only report.
  it.runIf(process.platform === 'win32')(
    'parses, and -Check runs without changing anything',
    () => {
      const parse = execFileSync(
        'powershell',
        [
          '-NoProfile',
          '-Command',
          `$e=$null; [void][System.Management.Automation.Language.Parser]::ParseFile('${script}',[ref]$null,[ref]$e); if ($e) { $e | % { $_.ToString() }; exit 1 }`,
        ],
        { encoding: 'utf8' },
      );
      expect(parse.trim()).toBe('');
      const report = execFileSync(
        'powershell',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, '-Check'],
        { encoding: 'utf8', timeout: 60_000 },
      );
      expect(report).toContain('Kiosk lockdown report');
      expect(report).toContain('Registry settings');
    },
    90_000,
  );
});
