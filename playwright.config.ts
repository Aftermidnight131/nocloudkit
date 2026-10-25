import { defineConfig, devices } from '@playwright/test';
import type { TestOptions } from './e2e/fixtures';

// Kør `npm run build` først; testene kører mod det statiske build via `astro preview`.
const PORT = 4322;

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
  webServer: {
    command: `npx astro preview --port ${PORT}`,
    port: PORT,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'chromium-desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'chromium-mobile', use: { ...devices['Pixel 7'], mobile: true } },
    { name: 'webkit-desktop', use: { ...devices['Desktop Safari'] } },
    { name: 'webkit-mobile', use: { ...devices['iPhone 14'], mobile: true } },
    ...(withFirefox
      ? [
          { name: 'firefox-desktop', use: { ...devices['Desktop Firefox'] } },
          // Firefox understøtter ikke mobilemulering i Playwright; mobil testes som smal viewport.
          { name: 'firefox-mobile', use: { ...devices['Desktop Firefox'], viewport: { width: 390, height: 844 }, mobile: true } },
        ]
      : []),
  ],
});
