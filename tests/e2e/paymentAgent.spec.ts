// Embedded card-payment agent (core/paymentAgentPlan · PaymentAgentManager): the
// real app starts the vendored agent only on a PC switched to it, the agent
// answers /health on its port, and it is gone when the app quits. A free test port
// stands in for 8080 so a payment program on the dev machine is never touched.
import { expect, test } from '@playwright/test';
import { probePaymentAgent } from '../../src/main/core/paymentAgentProbe';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi();
});
test.afterAll(async () => api.close());

const env = (port: number): Record<string, string> => ({
  PAYMENT_HTTP_PORT: String(port),
  PAYMENT_CENTRAL_BASE_URL: api.url,
  PAYMENT_TL3800_TERMINAL_ID: '',
});

test('a card-terminal venue switched to "embedded" runs the agent, and stops it on quit', async () => {
  const port = 18_090;
  expect(await probePaymentAgent({ port })).toEqual({ state: 'down' });
  const kiosk = await launchKiosk({
    site: 'W003',
    kioskConfig: { paymentAgent: 'embedded', paymentTerminalId: '0000000000' },
    apiBase: api.url,
    env: env(port),
  });
  try {
    await expect
      .poll(async () => (await probePaymentAgent({ port })).state, { timeout: 45_000 })
      .toBe('ok');
  } finally {
    await kiosk.close();
  }
  await expect
    .poll(async () => (await probePaymentAgent({ port })).state, { timeout: 15_000 })
    .toBe('down');
});

test('a venue not switched (default) leaves payment to the separate program', async () => {
  const port = 18_091;
  const kiosk = await launchKiosk({
    site: 'W003',
    kioskConfig: { paymentTerminalId: '0000000000' },
    apiBase: api.url,
    env: env(port),
  });
  try {
    await expect(kiosk.main.locator('body')).toBeVisible();
    await kiosk.main.waitForTimeout(8_000);
    expect(await probePaymentAgent({ port })).toEqual({ state: 'down' });
  } finally {
    await kiosk.close();
  }
});

test('switched but without a terminal id: not started', async () => {
  const port = 18_092;
  const kiosk = await launchKiosk({
    site: 'W003',
    kioskConfig: { paymentAgent: 'embedded' },
    apiBase: api.url,
    env: env(port),
  });
  try {
    await kiosk.main.waitForTimeout(8_000);
    expect(await probePaymentAgent({ port })).toEqual({ state: 'down' });
  } finally {
    await kiosk.close();
  }
});
