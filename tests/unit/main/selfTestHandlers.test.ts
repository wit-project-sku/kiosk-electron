import { describe, expect, it, vi } from 'vitest';

vi.mock('@main/core/logger', () => ({
  createLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));
vi.mock('electron', () => ({ ipcMain: { handle: vi.fn() } }));

const { cleanCameraOutcome } = await import('@main/ipc/handlers/selfTest.handlers');
const { serverChannel } = await import('@main/core/healthReport');

describe('self-test camera outcome at the IPC door', () => {
  const frame = 'data:image/jpeg;base64,' + 'A'.repeat(100);

  it('keeps a well-formed capture and tidies its fields', () => {
    expect(
      cleanCameraOutcome({
        kind: 'captured',
        dataUrl: frame,
        clothingKey: 'female|1.1',
        backgroundId: 3,
        cameraMs: 3059.6,
        cameraLabel: 'Elgato Facecam',
      }),
    ).toEqual({
      kind: 'captured',
      dataUrl: frame,
      clothingKey: 'female|1.1',
      backgroundId: 3,
      cameraMs: 3060,
      cameraLabel: 'Elgato Facecam',
    });
    expect(
      cleanCameraOutcome({
        kind: 'captured',
        dataUrl: frame,
        backgroundId: -1,
        cameraMs: Number.NaN,
      }),
    ).toMatchObject({ clothingKey: '', backgroundId: null, cameraMs: 0, cameraLabel: '' });
  });

  it('clips messages and rejects anything that is not an image frame', () => {
    expect(cleanCameraOutcome({ kind: 'skipped', message: 'x'.repeat(500) })).toEqual({
      kind: 'skipped',
      message: 'x'.repeat(200),
    });
    expect(() => cleanCameraOutcome({ kind: 'captured', dataUrl: 'file:///etc/passwd' })).toThrow();
    expect(() => cleanCameraOutcome({ kind: 'nope' })).toThrow();
    expect(() => cleanCameraOutcome(null)).toThrow();
  });
});

describe('serverChannel', () => {
  it('reports the kdh practice build as beta — the server stores only latest/beta', () => {
    expect(serverChannel('latest')).toBe('latest');
    expect(serverChannel('beta')).toBe('beta');
    expect(serverChannel('kdh')).toBe('beta');
  });
});
