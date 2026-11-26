// Besøgsstatistik (besked 031): Cloudflare Web Analytics indlæses af public/analytics.js, kun i produktionsbyggeriet og
// kun når adressen hverken har query eller hash. Sitet må aldrig kontakte andre eksterne værter end de to i ANALYTICS_HOSTS.
// Selve beaconen erstattes af en stub i fixtures.ts, så e2e aldrig sender noget til Cloudflare.
import { readFileSync } from 'node:fs';
import { type BrowserContext } from '@playwright/test';
import { ANALYTICS_HOSTS, TEST_BUILD_URL, expect, test } from './fixtures';
import { SITE } from '../src/config/site';

const pages = [...readFileSync('dist/sitemap.xml', 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
const BEACON = 'https://static.cloudflareinsights.com/beacon.min.js';

/** Alle forespurgte adresser i konteksten fra nu af. */
function record(context: BrowserContext) {
  const urls: string[] = [];
  context.on('request', (r) => urls.push(r.url()));
  return urls;
}

test.describe('besøgsstatistik', () => {
  test('automatiserede browsere (navigator.webdriver) tælles ikke: beaconen indlæses ikke', async ({ page, context }) => {
    const urls = record(context);
    await page.goto('/da/');
    await expect(page.locator('script[src="/analytics.js"]')).toHaveCount(1);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('script[data-cf-beacon]')).toHaveCount(0);
    expect(urls.filter((u) => /cloudflareinsights/.test(u))).toEqual([]);
  });
});

// Resten af testene opfører sig som en almindelig browser. Kun Chromium: i WebKit og Firefox går sidens forespørgsler
// gennem service workeren, og dem kan Playwright ikke erstatte med stubben – så ville den rigtige beacon blive hentet.
test.describe('besøgsstatistik i en almindelig browser', () => {
  test.beforeEach(async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Stubben for beaconen virker kun pålideligt i Chromium (service worker)');
    await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
  });

  test('alle sider kontakter kun sitet selv og Cloudflare Insights – og indlæser beaconen med vores token', async ({ page, context, baseURL }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-desktop', 'Går alle sider igennem; ét projekt er nok');
    test.setTimeout(120_000);
    expect(SITE.analyticsToken).toMatch(/^[0-9a-f]{32}$/);
    const own = new URL(baseURL!).host;
    const urls = record(context);
    for (const path of pages) {
      await page.goto(path);
      await expect(page.locator('h1').first(), path).toBeVisible();
      await expect(page.locator('script[data-cf-beacon]'), path).toHaveAttribute('data-cf-beacon', JSON.stringify({ token: SITE.analyticsToken }));
      await expect(page.locator('script[data-cf-beacon]'), path).toHaveAttribute('src', BEACON);
    }
    await page.waitForLoadState('networkidle');
    const foreign = urls.filter((u) => /^https?:/.test(u)).map((u) => new URL(u).host).filter((h) => h !== own);
    const hosts = [...new Set(foreign)];
    expect(hosts.filter((h) => !ANALYTICS_HOSTS.includes(h))).toEqual([]);
    expect(hosts).toContain('static.cloudflareinsights.com');
    // Ingen forespørgsel til Cloudflare indeholder andet end stien (stubben sender en tom POST).
    for (const u of urls.filter((u) => ANALYTICS_HOSTS.includes(new URL(u).hostname))) expect(new URL(u).search, u).toBe('');
  });

  test('CSP tillader beaconens forespørgsel til cloudflareinsights.com (connect-src)', async ({ page }) => {
    await page.goto('/da/');
    // Besvares af stubben i fixtures.ts; cspGuard fejler testen ved en overtrædelse.
    const status = await page.evaluate(() => fetch('https://cloudflareinsights.com/cdn-cgi/rum', { method: 'POST', body: '{}' }).then((r) => r.status));
    expect(status).toBe(204);
  });

  for (const suffix of ['?utm_source=test', '#noget']) {
    test(`adressen har ${suffix[0]}: beaconen indlæses slet ikke`, async ({ page, context }) => {
      const urls = record(context);
      await page.goto(`/da/qr-kode-generator/${suffix}`);
      await expect(page.locator('h1').first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      await expect(page.locator('script[data-cf-beacon]')).toHaveCount(0);
      expect(urls.filter((u) => /cloudflareinsights/.test(u))).toEqual([]);
    });
  }

  test('testbyggeriet (dist-test) har ingen besøgsstatistik og kontakter ingen andre værter', async ({ page, context }) => {
    const urls = record(context);
    await page.goto(`${TEST_BUILD_URL}/da/qr-kode-generator/`);
    await expect(page.locator('h1').first()).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('script[src="/analytics.js"]')).toHaveCount(0);
    expect(urls.filter((u) => /^https?:/.test(u) && new URL(u).origin !== TEST_BUILD_URL)).toEqual([]);
  });
});
