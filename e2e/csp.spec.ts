// CSP og sikkerhedsheadere: hver side sendes med dem, og de dele af sitet, der er mest udsatte for politikken,
// virker under den. Selve overtrædelses-tjekket sidder i fixtures.ts (`cspGuard`) og gælder alle tests.
import { readFileSync } from 'node:fs';
import { expect, test } from './fixtures';
import { makeLogoPng, openDesign } from './helpers';
import { SITE } from '../src/config/site';

const pages = [...readFileSync('dist/sitemap.xml', 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);

test.describe('CSP og sikkerhedsheadere', () => {
  // Headerne er en egenskab ved serverens svar og hentes derfor uden browser og service worker (besked 019).
  // page.goto('/') giver null i Firefox, fordi roden straks sender videre til /da/ eller /en/ (location.replace).
  test('alle sider sendes med CSP og sikkerhedsheadere', { tag: '@smoke' }, async ({ request }) => {
    expect(pages.length).toBeGreaterThan(20);
    for (const path of [...pages, '/findes-ikke/']) {
      const res = await request.get(path, { maxRedirects: 0 });
      expect(res.status(), path).toBe(path === '/findes-ikke/' ? 404 : 200);
      const h = res.headers();
      expect(h['content-security-policy'], path).toContain("default-src 'self'");
      expect(h['content-security-policy'], path).toContain("frame-ancestors 'none'");
      expect(h['x-content-type-options'], path).toBe('nosniff');
      expect(h['referrer-policy'], path).toBe('strict-origin-when-cross-origin');
      expect(h['permissions-policy'], path).toContain('camera=()');
      // Noindex gælder kun pages.dev, ikke det rigtige domæne.
      expect(h['x-robots-tag'], path).toBeUndefined();
    }
  });

  // Overtrædelser fanges af cspGuard (fixtures.ts), mens hver side vises i browseren; headerne læses ikke herfra.
  test('alle sider vises uden CSP-overtrædelser', { tag: '@smoke' }, async ({ page }) => {
    for (const path of [...pages, '/findes-ikke/']) {
      await page.goto(path);
      await expect(page.locator('h1').first(), path).toBeVisible();
    }
  });

  test('scan-workeren og service workeren kører under politikken', async ({ page }) => {
    const worker = page.waitForEvent('worker', { predicate: (w) => w.url().includes('scan-worker'), timeout: 15_000 });
    await page.goto('/da/qr-kode-generator/');
    await worker;
    await expect(page.locator('[data-status]')).toHaveAttribute('data-state', 'verified', { timeout: 15_000 });
    expect(await page.evaluate(async () => !!(await navigator.serviceWorker.ready).active)).toBe(true);
  });

  test('QR-logo (data:) og CSV-workeren virker under politikken', async ({ page }) => {
    await page.goto('/da/qr-kode-generator/');
    await openDesign(page);
    await page.locator('#qr-logo').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: makeLogoPng() });
    await expect(page.locator('[data-logo-preview]')).toHaveAttribute('src', /^data:image\/png/);
    await expect(page.locator('[data-status]')).toHaveAttribute('data-state', /^(verified|fragile)$/, { timeout: 15_000 });
    await page.goto('/da/csv-renser/');
    await expect(page.locator('[data-status]')).toHaveAttribute('data-state', 'ready', { timeout: 30_000 });
  });

  test("signaturens logo fra en https-adresse vises under politikken", async ({ page }) => {
    await page.route('https://logo.eksempel.dk/ok.png', (route) => route.fulfill({ contentType: 'image/png', body: makeLogoPng(80) }));
    await page.goto('/da/e-mailsignatur/');
    await page.locator('#sig-firstName').fill('Anna');
    await page.locator('#sig-logoUrl').fill('https://logo.eksempel.dk/ok.png');
    const img = page.locator('[data-preview] img');
    await expect(img).toHaveAttribute('src', 'https://logo.eksempel.dk/ok.png');
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBe(80);
  });

  test('udklipsholderen virker under politikken', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'Udklipsholder-tilladelser kan kun gives i Chromium under test');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/da/e-mailsignatur/');
    await page.getByRole('button', { name: 'Kopiér signatur' }).click();
    await expect(page.locator('[data-copied]')).toHaveAttribute('data-state', 'ok');
  });

  test('politikken tillader Web Analytics (script og beacon), som er slået til', async ({ page }) => {
    const csp = (await page.goto('/da/'))!.headers()['content-security-policy'];
    expect(csp).toContain('https://static.cloudflareinsights.com');
    expect(csp).toContain('https://cloudflareinsights.com');
    expect(SITE.analyticsToken).toMatch(/^[0-9a-f]{32}$/);
  });
});
