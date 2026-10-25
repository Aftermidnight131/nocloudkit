import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { expectVerified, fillQr } from './helpers';
import en from '../src/i18n/en.json' with { type: 'json' };

// Service worker og installérbarhed testes i Chromium; Playwrights WebKit understøtter ikke service workers.
test.skip(({ browserName }) => browserName !== 'chromium', 'Kun Chromium');

async function waitForServiceWorker(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // Første besøg styres ikke af SW'en, før siden genindlæses (eller clients.claim har kørt).
  if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) {
    await page.reload();
  }
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}

test('manifest og ikoner gør appen installérbar', async ({ page, context, mobile }) => {
  await page.goto('/da/qr-kode-generator/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const manifest = await (await page.request.get(href!)).json();
  expect(manifest).toMatchObject({ name: 'NoCloudKit', display: 'standalone', start_url: '/' });
  const sizes = manifest.icons.map((i: { sizes: string; purpose?: string }) => `${i.sizes}${i.purpose ? `:${i.purpose}` : ''}`);
  expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512', '512x512:maskable']));
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).status()).toBe(200);

  await waitForServiceWorker(page);
  test.skip(mobile, 'CDP-installérbarhed tjekkes på desktop');
  const cdp = await context.newCDPSession(page);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  expect(installabilityErrors).toEqual([]);
});

test('ny service worker tager over uden at vente', async ({ request }) => {
  const sw = await (await request.get('/sw.js')).text();
  expect(sw).toMatch(/self\.skipWaiting\(\)\s*[,;]/);
  expect(sw).toContain('clientsClaim()');
});

test('QR-siden virker offline efter første besøg', async ({ page, context }) => {
  await page.goto('/da/qr-kode-generator/');
  await waitForServiceWorker(page);

  await context.setOffline(true);
  await page.reload();
  await fillQr(page, 'url', { url: 'https://nocloudkit.example/offline' });
  await expectVerified(page);

  // Også den engelske side og forsiden ligger i cachen.
  await page.goto('/en/qr-code-generator/');
  await fillQr(page, 'wifi', { ssid: 'Offline', password: 'hemmelig', encryption: 'WPA', hidden: false });
  await expectVerified(page, en.tools.qr.ui.msg.verified);
  const res = await page.goto('/da/');
  expect(res?.ok()).toBe(true);
});
