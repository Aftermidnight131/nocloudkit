// Fælles test-objekt med en `mobile`-indstilling pr. projekt. Playwrights `isMobile` virker ikke i Firefox,
// så mobil-viewport styres eksplicit i playwright.config.ts.
// Alle tests kører med CSP håndhævet (e2e/serve.mjs), og `cspGuard` får en test til at fejle ved den mindste overtrædelse.
import { test as base, expect } from '@playwright/test';
import { SITE } from '../src/config/site';

export type TestOptions = { mobile: boolean };

/** Testbyggeriet (dist-test/, npm run build:test) med testkroge. Produktionsbyggeriet på baseURL har ingen. */
export const TEST_BUILD_URL = 'http://localhost:4325';

/** Browserens egne konsolbeskeder ved blokering (Chromium, WebKit og Firefox formulerer dem forskelligt). */
const CSP_CONSOLE = /Content[ -]Security[ -]Policy|Refused to (load|execute|apply|create|connect|frame|evaluate)/i;

/** De eneste eksterne værter, sitet må kontakte: Cloudflare Web Analytics (script og beacon), og kun når et token er sat. */
export const ANALYTICS_HOSTS = ['static.cloudflareinsights.com', 'cloudflareinsights.com'];
export const isAnalyticsRequest = (url: string) => Boolean(SITE.analyticsToken) && ANALYTICS_HOSTS.includes(new URL(url).hostname);

/**
 * e2e sender aldrig noget til Cloudflare: beaconen erstattes af en stub, der kun prøver at sende til beacon-værten (så
 * CSP's connect-src også prøves af cspGuard), og den forespørgsel besvares her med 204.
 */
const BEACON_STUB = "fetch('https://cloudflareinsights.com/cdn-cgi/rum', { method: 'POST', body: '{}' }).catch(() => {});";

export const test = base.extend<{ cspGuard: void; noAnalytics: void }, TestOptions>({
  mobile: [false, { option: true, scope: 'worker' }],
  cspGuard: [
    async ({ page }, use) => {
      const violations: string[] = [];
      await page.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (e) => {
          console.error(`CSP-overtrædelse: ${e.violatedDirective} ${e.blockedURI}`);
        });
      });
      page.on('console', (m) => {
        if (CSP_CONSOLE.test(m.text()) || m.text().startsWith('CSP-overtrædelse')) violations.push(m.text());
      });
      await use();
      expect(violations, 'CSP-overtrædelser').toEqual([]);
    },
    { auto: true },
  ],
  noAnalytics: [
    async ({ context }, use) => {
      await context.route(/^https:\/\/static\.cloudflareinsights\.com\//, (r) => r.fulfill({ contentType: 'text/javascript', body: BEACON_STUB }));
      await context.route(/^https:\/\/cloudflareinsights\.com\//, (r) => r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } }));
      await use();
    },
    { auto: true },
  ],
});

export { expect };
