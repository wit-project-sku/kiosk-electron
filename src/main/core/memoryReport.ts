/**
 * Whole-app memory, as one log line.
 *
 * The old `Memory` line was `process.memoryUsage()`: the main process only.
 * The 2026-12-16 OOM on W008 was the customer display's renderer, after the GPU
 * process had crashed three times, and none of the processes involved were in
 * the log. This adds every Chromium process (renderers by window, GPU, camera
 * capture, utilities) and the machine's free memory.
 *
 * Per process, private bytes come first, not the working set. Under memory
 * pressure Windows trims working sets: on 12-16 the main RSS fell from ~250 MB
 * to ~60 MB with an unchanged heap. Private bytes are what the process has
 * actually committed, and the trim does not move them.
 *
 * Pure: the Electron calls live in memoryMonitor.ts, so this is unit-tested.
 */

export interface ProcessSample {
  pid: number;
  /** Electron's ProcessMetric.type: 'Browser' | 'Tab' | 'GPU' | 'Utility' | … */
  type: string;
  /** Utility processes carry a service name, e.g. 'Video Capture'. */
  name?: string;
  workingSetKb: number;
  /** Windows only. */
  privateKb?: number;
}

export interface MemoryInput {
  main: { rss: number; heapUsed: number; external: number; arrayBuffers: number };
  processes: ProcessSample[];
  /** pid → window role ('display', 'main', …) for renderers. */
  labels: ReadonlyMap<number, string>;
  freeBytes: number;
  totalBytes: number;
}

export interface MemoryReport {
  rssMb: number;
  heapMb: number;
  externalMb: number;
  arrayBuffersMb: number;
  /** Sum over every app process (private bytes where known, else working set). */
  appTotalMb: number;
  freeMb: number;
  totalMb: number;
  /** Largest first, e.g. 'renderer:display 812MB (ws 640)'. */
  processes: string[];
  /** The machine is close to the point where Windows starts killing processes. */
  low: boolean;
}

/** Below either of these, the machine counts as low on memory. */
export const LOW_FREE_FRACTION = 0.1;
export const LOW_FREE_MB = 512;

const mb = (bytes: number): number => Math.round(bytes / 1048576);
const kbToMb = (kb: number): number => Math.round(kb / 1024);

function processLabel(p: ProcessSample, labels: ReadonlyMap<number, string>): string {
  if (p.type === 'Browser') return 'main';
  if (p.type === 'Tab') return `renderer:${labels.get(p.pid) ?? 'other'}`;
  if (p.type === 'Utility' && p.name) return p.name;
  return p.type;
}

export function buildMemoryReport(input: MemoryInput): MemoryReport {
  const rows = input.processes.map((p) => {
    const committedMb = kbToMb(p.privateKb ?? p.workingSetKb);
    return {
      committedMb,
      text:
        p.privateKb === undefined
          ? `${processLabel(p, input.labels)} ${committedMb}MB`
          : `${processLabel(p, input.labels)} ${committedMb}MB (ws ${kbToMb(p.workingSetKb)})`,
    };
  });
  rows.sort((a, b) => b.committedMb - a.committedMb);

  const freeMb = mb(input.freeBytes);
  const totalMb = mb(input.totalBytes);
  return {
    rssMb: mb(input.main.rss),
    heapMb: mb(input.main.heapUsed),
    externalMb: mb(input.main.external),
    arrayBuffersMb: mb(input.main.arrayBuffers),
    appTotalMb: rows.reduce((sum, r) => sum + r.committedMb, 0),
    freeMb,
    totalMb,
    processes: rows.map((r) => r.text),
    low: totalMb > 0 && (freeMb < totalMb * LOW_FREE_FRACTION || freeMb < LOW_FREE_MB),
  };
}

/** Window role from the page a renderer has loaded (see windows/*Window.ts). */
export function roleFromUrl(url: string): string {
  if (/[/\\]display\.html/.test(url)) return 'display';
  if (/[/\\]setup\.html/.test(url)) return 'setup';
  if (/[?&]selftest=1/i.test(url)) return 'selftest';
  // The operator window: index.html in production, the bare Vite URL in dev.
  if (/^file:|^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(url)) return 'main';
  return 'other';
}
