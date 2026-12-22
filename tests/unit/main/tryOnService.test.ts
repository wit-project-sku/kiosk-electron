import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

vi.mock('@main/core/logger', () => ({
  createLogger: () => ({ warn: vi.fn(), info: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));

const { TryOnService } = await import('@main/services/tryon/TryOnService');
const { readTryOnKey, reasonFor } = await import('@main/services/tryon/tryOnApi');

type Call = { method: string; path: string; body: Record<string, unknown> | null };
type Answer = { status?: number; body: unknown };

const START = {
  session: { id: 'ls_1' },
  clientSecret: 'session-secret',
  connection: { provider: 'primary' },
  secondsLeft: 30,
};
const refuse = (status: number, name: string): Answer => ({
  status,
  body: { ok: false, error: { name, message: name } },
});

/** Answers by `METHOD /path`; a list is used up in order, its last entry repeats. */
let answers: Record<string, Answer | Answer[]>;
let calls: Call[];
const called = (path: string): Call[] => calls.filter((c) => c.path === path);

beforeEach(() => {
  vi.useFakeTimers();
  calls = [];
  answers = {
    'POST /live/garments': { body: { garment: { id: 'gar_1' } } },
    'POST /live/sessions': { body: START },
    'POST /live/sessions/ls_1/stop': { body: { session: { seconds: 4, creditsCharged: 1 } } },
    'POST /tryon/fashion': { body: { jobId: 'job_1' } },
    'GET /status/job_1': [
      { body: { status: 'processing' } },
      { body: { status: 'completed', output: ['https://cdn.example/result.jpg'] } },
    ],
  };
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const path = url.replace('https://tryiton.now/api/v1', '');
    const method = init.method ?? 'GET';
    calls.push({ method, path, body: init.body ? JSON.parse(String(init.body)) : null });
    const entry = answers[`${method} ${path}`];
    const answer = Array.isArray(entry) ? (entry.length > 1 ? entry.shift() : entry[0]) : entry;
    if (!answer) throw new Error(`unexpected call ${method} ${path}`);
    return new Response(JSON.stringify(answer.body), { status: answer.status ?? 200 });
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const service = (over: { key?: string; mock?: boolean } = {}) =>
  new TryOnService({
    key: () => over.key ?? 'test-key',
    mock: () => over.mock ?? false,
    outfitImage: (code) => (code === 'gone' ? null : `https://cdn.example/${code}.png`),
    kioskId: () => 'W008',
  });

const goLive = async (s: InstanceType<typeof TryOnService>, code = '1.5'): Promise<number> => {
  const { runId } = s.start(code);
  await s.openLive(runId);
  s.report({ runId, kind: 'live', secondsLeft: 30 });
  return runId;
};

describe('live stream', () => {
  it('opens one 30 s session per tap and hands TryItOn’s answer over unchanged', async () => {
    const s = service();
    const { runId } = s.start('1.5');
    await expect(s.openLive(runId)).resolves.toEqual({ mock: false, start: START });
    await expect(s.openLive(runId)).rejects.toThrow();
    expect(called('/live/sessions')).toHaveLength(1);
    expect(called('/live/sessions')[0]?.body).toEqual({
      garment_id: 'gar_1',
      max_seconds: 30,
      end_user_id: 'kiosk-W008',
      providers: ['primary', 'backup'],
    });
  });

  it('never puts the session credentials or the key in the broadcast state', async () => {
    const s = service();
    const seen: string[] = [];
    s.subscribe((state) => seen.push(JSON.stringify(state)));
    await goLive(s);
    expect(seen.join()).not.toMatch(/session-secret|test-key/);
  });

  it('stops the session on the server when the visitor leaves', async () => {
    const s = service();
    await goLive(s);
    expect(s.stop().phase).toBe('idle');
    await vi.advanceTimersByTimeAsync(5_000);
    expect(called('/live/sessions/ls_1/stop')).toHaveLength(1);
  });

  it('stops a session that opened after the visitor had already left', async () => {
    const s = service();
    const { runId } = s.start('1.5');
    const opening = s.openLive(runId);
    s.stop();
    await expect(opening).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(called('/live/sessions').length).toBe(called('/live/sessions/ls_1/stop').length);
    expect(s.getState().phase).toBe('idle');
  });

  it('ends when the big screen goes silent', async () => {
    const s = service();
    await goLive(s);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(s.getState()).toMatchObject({ phase: 'ended', endedBy: 'time' });
    expect(called('/live/sessions/ls_1/stop')).toHaveLength(1);
  });

  it('switches the outfit on the running session instead of starting another', async () => {
    const s = service();
    await goLive(s);
    answers['POST /live/garments'] = { body: { garment: { id: 'gar_2' } } };
    await expect(s.switchOutfit('3.7')).resolves.toMatchObject({
      phase: 'live',
      outfitCode: '3.7',
      garmentId: 'gar_2',
    });
    expect(called('/live/sessions')).toHaveLength(1);
  });

  it('ignores reports from an earlier run', async () => {
    const s = service();
    const old = await goLive(s);
    s.report({ runId: old, kind: 'ended', by: 'time' });
    s.start('3.7');
    s.report({ runId: old, kind: 'live', secondsLeft: 9 });
    expect(s.getState().phase).toBe('connecting');
  });

  it('gives up when the big screen never opens its camera', async () => {
    const s = service();
    s.start('1.5');
    await vi.advanceTimersByTimeAsync(16_000);
    expect(s.getState()).toMatchObject({ phase: 'error', error: 'camera' });
    expect(calls).toHaveLength(0);
  });

  it.each([
    [429, 'OutOfCredits', 'no_credits'],
    [429, 'LiveTryonBusy', 'busy'],
    [500, 'InternalServerError', 'failed'],
  ])('shows a refused start: %i %s → %s', async (status, name, error) => {
    answers['POST /live/sessions'] = refuse(status, name);
    const s = service();
    const { runId } = s.start('1.5');
    await expect(s.openLive(runId)).rejects.toThrow();
    expect(s.getState()).toMatchObject({ phase: 'error', error, errorFrom: 'live' });
    expect(called('/live/sessions')).toHaveLength(1);
  });

  it('says so when there is no key, without calling anything', () => {
    const s = service({ key: '' });
    expect(s.start('1.5')).toMatchObject({ phase: 'error', error: 'no_key' });
    expect(s.takePhoto().phase).toBe('error');
    expect(calls).toHaveLength(0);
  });
});

describe('photo', () => {
  it('keeps the stream through the count, ends it, then shows the finished picture', async () => {
    const s = service();
    const runId = await goLive(s);
    expect(s.takePhoto().phase).toBe('countdown');
    expect(called('/live/sessions/ls_1/stop')).toHaveLength(0);
    expect(s.submitPhoto(runId, 'data:image/jpeg;base64,AAAA').phase).toBe('generating');
    await vi.advanceTimersByTimeAsync(5_000);
    expect(s.getState()).toMatchObject({ phase: 'result', resultUrl: 'https://cdn.example/result.jpg' });
    expect(called('/live/sessions/ls_1/stop')).toHaveLength(1);
    expect(called('/tryon/fashion')).toHaveLength(1);
    expect(called('/tryon/fashion')[0]?.body).toMatchObject({
      model_image: 'data:image/jpeg;base64,AAAA',
      garment_image: 'https://cdn.example/1.5.png',
    });
  });

  it('works after the live time is over, and can be retaken', async () => {
    const s = service();
    const runId = await goLive(s);
    s.report({ runId, kind: 'ended', by: 'time' });
    s.takePhoto();
    s.submitPhoto(runId, 'data:,x');
    await vi.advanceTimersByTimeAsync(5_000);
    expect(s.getState().phase).toBe('result');
    expect(s.takePhoto()).toMatchObject({ phase: 'countdown', resultUrl: null });
  });

  it('sends one picture per count', async () => {
    const s = service();
    const runId = await goLive(s);
    s.takePhoto();
    s.submitPhoto(runId, 'data:,x');
    s.submitPhoto(runId, 'data:,x');
    await vi.advanceTimersByTimeAsync(5_000);
    expect(called('/tryon/fashion')).toHaveLength(1);
  });

  it('drops a result that arrives after the visitor left', async () => {
    const s = service();
    const runId = await goLive(s);
    s.takePhoto();
    s.submitPhoto(runId, 'data:,x');
    s.stop();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(s.getState()).toMatchObject({ phase: 'idle', resultUrl: null });
  });

  it('is refused without credits', async () => {
    answers['POST /tryon/fashion'] = refuse(429, 'OutOfCredits');
    const s = service();
    const runId = await goLive(s);
    s.takePhoto();
    s.submitPhoto(runId, 'data:,x');
    await vi.advanceTimersByTimeAsync(5_000);
    expect(s.getState()).toMatchObject({ phase: 'error', error: 'no_credits', errorFrom: 'photo' });
    expect(s.takePhoto().phase).toBe('error');
  });
});

it('drops the camera when nobody touches the kiosk for four minutes', async () => {
  const s = service();
  const runId = await goLive(s);
  s.report({ runId, kind: 'ended', by: 'left' });
  await vi.advanceTimersByTimeAsync(4 * 60_000 + 1);
  expect(s.getState().phase).toBe('idle');
});

it('mock mode runs the whole flow without one network call', async () => {
  const s = service({ mock: true, key: '' });
  await s.prepare();
  const runId = await goLive(s);
  await s.switchOutfit('3.7');
  s.takePhoto();
  s.submitPhoto(runId, 'data:,me');
  await vi.advanceTimersByTimeAsync(3_100);
  expect(s.getState()).toMatchObject({ phase: 'result', resultUrl: 'data:,me', mock: true });
  expect(calls).toHaveLength(0);
});

describe('readTryOnKey', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'tryon-key-'));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));
  const file = (text: string): void => writeFileSync(join(dir, 'tryiton-key.txt'), text);

  it('takes the environment first, then the file, else nothing', () => {
    expect(readTryOnKey(dir, {})).toBe('');
    file('from-file\r\n');
    expect(readTryOnKey(dir, {})).toBe('from-file');
    expect(readTryOnKey(dir, { TRYITON_API_KEY: ' from-env ' })).toBe('from-env');
  });

  it('reads what Notepad and a copied .env line leave behind', () => {
    file('\uFEFFTRYITON_API_KEY="abc"\r\n');
    expect(readTryOnKey(dir, {})).toBe('abc');
  });
});

it('sorts TryItOn errors by name, not by status', () => {
  expect(reasonFor(429, 'OutOfCredits')).toBe('no_credits');
  expect(reasonFor(429, '')).toBe('busy');
  expect(reasonFor(400, 'ImageLoadError')).toBe('bad_image');
});
