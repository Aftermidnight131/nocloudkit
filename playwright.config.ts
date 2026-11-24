import { defineConfig, devices } from '@playwright/test';
import type { TestOptions } from './e2e/fixtures';

// Kør `npm run build` og `npm run build:test` først. Testene kører mod det statiske build via e2e/serve.mjs, der sender
// de samme headere som Cloudflare Pages (dist/_headers), så hele suiten kører med CSP håndhævet. Egen port, så en kørende
// `astro preview` (uden CSP) aldrig genbruges ved en fejl.
const PORT = 4324;
/** Testbyggeriet (dist-test/) med testkroge, fx til at slå Pro-salget til. Brug `TEST_BUILD_URL` fra e2e/fixtures.ts. */
const TEST_BUILD_PORT = 4325;

// Firefox kan ikke starte på udviklingsmaskinen (Windows-DLL), så Firefox-projekterne kører kun i CI
// eller ved manuel kørsel med FIREFOX=1.
const withFirefox = !!process.env.CI || process.env.FIREFOX === '1';

export default defineConfig<TestOptions>({
  testDir: 'e2e',
  fullyParallel: true,
  retries: 0,
  // I CI gemmes også en HTML-rapport, som workflowet uploader ved fejl.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    acceptDownloads: true,
  },
  webServer: [
    { command: `node e2e/serve.mjs ${PORT}`, port: PORT, reuseExistingServer: !process.env.CI },
    { command: `node e2e/serve.mjs ${TEST_BUILD_PORT} dist-test`, port: TEST_BUILD_PORT, reuseExistingServer: !process.env.CI },
  ],
  projects: [
    { name: 'chromium-desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'chromium-mobile', use: { ...devices['Pixel 7'], mobile: true } },
    { name: 'webkit-desktop', use: { ...devices['Desktop Safari'] } },
    { name: 'webkit-mobile', use: { ...devices['iPhone 14'], mobile: true } },
    ...(withFirefox
      ? [
          // Firefox kører kun de centrale tests mærket @smoke (besked 027): Chromium og WebKit kører alt.
          { name: 'firefox-desktop', grep: /@smoke/, use: { ...devices['Desktop Firefox'] } },
          // Firefox understøtter ikke mobilemulering i Playwright; mobil testes som smal viewport.
          { name: 'firefox-mobile', grep: /@smoke/, use: { ...devices['Desktop Firefox'], viewport: { width: 390, height: 844 }, mobile: true } },
        ]
      : []),
  ],
});
