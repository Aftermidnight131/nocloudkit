import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { decodePng, downloadVia, expectVerified, fillQr } from './helpers';
import da from '../src/i18n/da.json' with { type: 'json' };
import en from '../src/i18n/en.json' with { type: 'json' };
import { pageAssets, shellAssets } from '../scripts/pwa-shell.mjs';

// Service worker og offline testes i Chromium og WebKit (Firefox i CI).

/**
 * Playwrights setOffline afbryder ikke service workerens netværk i Firefox: siden hentes stadig fra serveren (CI-kørsel
 * #14), så offline kan ikke måles dér. De to offline-tests springes derfor over i Firefox – ikke i Chromium/WebKit.
 */
const skipOfflineInFirefox = (browserName: string) =>
  test.skip(browserName === 'firefox', 'Playwrights setOffline gælder ikke service workerens netværk i Firefox');

const QR = '/da/qr-kode-generator/';

/** Venter, til service workeren styrer siden, og siden og alle dens filer ligger i cachen (src/lib/offline-cache.ts). */
async function waitForOfflineReady(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await expect(page.locator('html')).toHaveAttribute('data-offline-ready', 'true');
}

test('manifest og ikoner gør appen installérbar', { tag: '@smoke' }, async ({ page, context, mobile, browserName }) => {
  await page.goto(QR);
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const manifest = await (await page.request.get(href!)).json();
  expect(manifest).toMatchObject({ name: 'NoCloudKit', display: 'standalone', start_url: '/' });
  const sizes = manifest.icons.map((i: { sizes: string; purpose?: string }) => `${i.sizes}${i.purpose ? `:${i.purpose}` : ''}`);
  expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512', '512x512:maskable']));
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).status()).toBe(200);

  await waitForOfflineReady(page);
  test.skip(mobile || browserName !== 'chromium', 'CDP-installérbarhed tjekkes i Chromium på desktop');
  const cdp = await context.newCDPSession(page);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  expect(installabilityErrors).toEqual([]);
});

test('ny service worker tager over uden at vente', async ({ request }) => {
  const sw = await (await request.get('/sw.js')).text();
  expect(sw).toMatch(/self\.skipWaiting\(\)\s*[,;]/);
  expect(sw).toContain('clientsClaim()');
});

test('et værktøj, der er åbnet én gang, virker offline – også eksport', { tag: '@smoke' }, async ({ page, context, browserName }) => {
  skipOfflineInFirefox(browserName);
  await page.goto(QR);
  await waitForOfflineReady(page);

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('h1')).toHaveText(da.tools.qr.h1);
  await expect(page.locator('[data-local-badge]')).toHaveText(da.common.offlineBadge);
  await fillQr(page, 'url', { url: 'https://nocloudkit.example/offline' });
  await expectVerified(page);
  // Eksport bruger scan-tjekket i en Web Worker; den skal også ligge i cachen.
  const png = await downloadVia(page, page.getByRole('button', { name: da.tools.qr.ui.exportPng }));
  expect(decodePng(png)).toBe('https://nocloudkit.example/offline');

  // Forsiderne er en del af skallen.
  for (const home of ['/da/', '/en/']) expect((await page.goto(home))?.ok()).toBe(true);
  await expect(page.locator('[data-local-badge]')).toHaveText(en.common.offlineBadgeSite);
});

test('et værktøj, der aldrig er åbnet, viser offline-siden med links til de gemte værktøjer', async ({ page, context, browserName }) => {
  skipOfflineInFirefox(browserName);
  await page.goto(QR);
  await waitForOfflineReady(page);
  await context.setOffline(true);

  await page.goto('/da/csv-renser/');
  await expect(page.locator('h1')).toHaveText(da.offline.h1);
  const offline = page.locator('[data-offline-page]');
  await expect(offline).toHaveAttribute('data-ready', 'true');
  const links = offline.locator('[data-cached-tools] a');
  await expect(links).toHaveText([da.tools.qr.name]);
  await expect(page.getByText(da.offline.empty)).toBeHidden();
  await links.first().click();
  await expect(page).toHaveURL(QR);
  await expect(page.locator('h1')).toHaveText(da.tools.qr.h1);

  // Engelsk: ingen engelske værktøjer er åbnet endnu.
  await page.goto('/en/csv-cleaner/');
  await expect(page.locator('h1')).toHaveText(en.offline.h1);
  await expect(page.locator('[data-offline-page]')).toHaveAttribute('data-ready', 'true');
  await expect(page.getByText(en.offline.empty)).toBeVisible();
});

test('første besøg henter kun skallen og det åbnede værktøjs egne filer – ikke andre værktøjers JS', async ({ page, context }) => {
  const requested = new Set<string>();
  context.on('request', (r) => {
    const url = new URL(r.url());
    if (url.pathname.startsWith('/_astro/')) requested.add(url.pathname.slice(1));
  });
  await page.goto(QR);
  await waitForOfflineReady(page);
  // Precachen er færdig, når service workeren er aktiv; vent lidt på eventuelle efternølere.
  await page.waitForTimeout(500);

  const allowed = new Set([...shellAssets('dist'), ...pageAssets('dist', 'da/qr-kode-generator/index.html')]);
  expect([...requested].filter((a) => !allowed.has(a))).toEqual([]);
  expect([...requested].some((a) => /^_astro\/(Csv|Invoice|Barcode|Favicon|Signature)Tool/.test(a))).toBe(false);
  // Selve værktøjets filer er hentet (ellers ville testen bestå på en tom liste).
  expect([...requested].some((a) => a.startsWith('_astro/QrTool'))).toBe(true);
});
