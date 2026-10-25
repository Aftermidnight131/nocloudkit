// Fælles test-objekt med en `mobile`-indstilling pr. projekt. Playwrights `isMobile` virker ikke i Firefox,
// så mobil-viewport styres eksplicit i playwright.config.ts.
import { test as base, expect } from '@playwright/test';

export type TestOptions = { mobile: boolean };

export const test = base.extend<object, TestOptions>({
  mobile: [false, { option: true, scope: 'worker' }],
});

export { expect };
