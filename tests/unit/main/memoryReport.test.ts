import { describe, expect, it } from 'vitest';
import { buildMemoryReport, roleFromUrl, type MemoryInput } from '@main/core/memoryReport';

const MB = 1048576;
const input = (over: Partial<MemoryInput> = {}): MemoryInput => ({
  main: { rss: 250 * MB, heapUsed: 15 * MB, external: 10 * MB, arrayBuffers: 0 },
  processes: [],
  labels: new Map(),
  freeBytes: 4000 * MB,
  totalBytes: 16000 * MB,
  ...over,
});

describe('buildMemoryReport', () => {
  it('keeps the old main-process fields so existing log greps still work', () => {
    const r = buildMemoryReport(input());
    expect(r).toMatchObject({ rssMb: 250, heapMb: 15, externalMb: 10, arrayBuffersMb: 0 });
  });

  it('labels renderers by window and sorts by private bytes, largest first', () => {
    const r = buildMemoryReport(
      input({
        processes: [
          { pid: 1, type: 'Browser', workingSetKb: 80 * 1024, privateKb: 240 * 1024 },
          { pid: 2, type: 'Tab', workingSetKb: 300 * 1024, privateKb: 900 * 1024 },
          { pid: 3, type: 'GPU', workingSetKb: 200 * 1024, privateKb: 500 * 1024 },
          { pid: 4, type: 'Utility', name: 'Video Capture', workingSetKb: 40 * 1024 },
          { pid: 5, type: 'Tab', workingSetKb: 100 * 1024, privateKb: 150 * 1024 },
        ],
        labels: new Map([[2, 'display']]),
      }),
    );
    expect(r.processes).toEqual([
      'renderer:display 900MB (ws 300)',
      'GPU 500MB (ws 200)',
      'main 240MB (ws 80)',
      'renderer:other 150MB (ws 100)',
      'Video Capture 40MB',
    ]);
    expect(r.appTotalMb).toBe(900 + 500 + 240 + 150 + 40);
  });

  it('flags low memory below 10% free or 512 MB free', () => {
    expect(buildMemoryReport(input()).low).toBe(false);
    expect(buildMemoryReport(input({ freeBytes: 1500 * MB })).low).toBe(true);
    expect(buildMemoryReport(input({ freeBytes: 400 * MB, totalBytes: 2000 * MB })).low).toBe(true);
  });
});

describe('roleFromUrl', () => {
  it('maps each window page to its role', () => {
    expect(roleFromUrl('file:///C:/app/out/renderer/display.html')).toBe('display');
    expect(roleFromUrl('http://localhost:5173/display.html')).toBe('display');
    expect(roleFromUrl('file:///C:/app/out/renderer/setup.html')).toBe('setup');
    expect(roleFromUrl('file:///C:/app/out/renderer/index.html?selftest=1')).toBe('selftest');
    expect(roleFromUrl('file:///C:/app/out/renderer/index.html')).toBe('main');
    expect(roleFromUrl('http://localhost:5173/')).toBe('main');
    expect(roleFromUrl('https://wit.linktaxfree.com/')).toBe('other');
  });
});
