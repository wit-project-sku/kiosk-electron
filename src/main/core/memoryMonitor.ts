/**
 * Logs whole-app memory every 15 minutes, and again the moment any Chromium
 * process dies, so the next OOM shows which process grew and how much of the
 * machine was left. See memoryReport.ts for the line itself.
 */

import { freemem, totalmem } from 'node:os';
import { app, webContents } from 'electron';
import { createLogger } from './logger';
import { buildMemoryReport, roleFromUrl, type MemoryReport, type ProcessSample } from './memoryReport';

const log = createLogger('main');

const INTERVAL_MS = 15 * 60_000;

/** pid → the window role(s) its renderer draws. */
function rendererLabels(): Map<number, string> {
  const labels = new Map<number, string>();
  for (const wc of webContents.getAllWebContents()) {
    if (wc.isDestroyed()) continue;
    const pid = wc.getOSProcessId();
    if (!pid) continue;
    const role = wc.getType() === 'webview' ? 'webview' : roleFromUrl(wc.getURL());
    const prev = labels.get(pid);
    labels.set(pid, prev && !prev.split('+').includes(role) ? `${prev}+${role}` : (prev ?? role));
  }
  return labels;
}

export function sampleMemory(): MemoryReport {
  const processes: ProcessSample[] = app.isReady()
    ? app.getAppMetrics().map((m) => ({
        pid: m.pid,
        type: m.type,
        name: m.name ?? m.serviceName,
        workingSetKb: m.memory.workingSetSize,
        privateKb: m.memory.privateBytes,
      }))
    : [];
  return buildMemoryReport({
    main: process.memoryUsage(),
    processes,
    labels: app.isReady() ? rendererLabels() : new Map(),
    freeBytes: freemem(),
    totalBytes: totalmem(),
  });
}

function logSample(message: string, extra?: Record<string, unknown>): void {
  let report: MemoryReport;
  try {
    report = sampleMemory();
  } catch (error) {
    // Never let the diagnostics themselves take the app down.
    log.warn('Memory sample failed', error);
    return;
  }
  const line = { ...extra, ...report };
  if (report.low || extra) log.warn(message, line);
  else log.info(message, line);
}

let started = false;

export function startMemoryMonitor(): void {
  if (started) return;
  started = true;

  setInterval(() => logSample('Memory'), INTERVAL_MS).unref();

  // The dead process is already gone from the metrics; what is left, and how
  // much of the machine was free, is the part that explains the crash.
  app.on('render-process-gone', (_e, wc, details) => {
    if (details.reason === 'clean-exit') return;
    let role = 'unknown';
    try {
      role = roleFromUrl(wc.getURL());
    } catch {
      // The webContents may already be torn down.
    }
    logSample('Memory at crash', { gone: `renderer:${role}`, reason: details.reason });
  });
  app.on('child-process-gone', (_e, details) => {
    if (details.reason === 'clean-exit') return;
    logSample('Memory at crash', {
      gone: details.name ?? details.serviceName ?? details.type,
      reason: details.reason,
    });
  });
}
