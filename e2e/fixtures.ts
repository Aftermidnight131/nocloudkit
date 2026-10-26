// Fælles test-objekt med en `mobile`-indstilling pr. projekt. Playwrights `isMobile` virker ikke i Firefox,
// så mobil-viewport styres eksplicit i playwright.config.ts.
// Alle tests kører med CSP håndhævet (e2e/serve.mjs), og `cspGuard` får en test til at fejle ved den mindste overtrædelse.
import { test as base, expect } from '@playwright/test';

export type TestOptions = { mobile: boolean };

/** Testbyggeriet (dist-test/, npm run build:test) med testkroge. Produktionsbyggeriet på baseURL har ingen. */
export const TEST_BUILD_URL = 'http://localhost:4325';

/** Browserens egne konsolbeskeder ved blokering (Chromium, WebKit og Firefox formulerer dem forskelligt). */
const CSP_CONSOLE = /Content[ -]Security[ -]Policy|Refused to (load|execute|apply|create|connect|frame|evaluate)/i;

export const test = base.extend<{ cspGuard: void }, TestOptions>({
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
});

export { expect };
