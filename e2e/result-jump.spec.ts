// Besked 024: "Gå til resultatet ↓" under første felt i QR, vCard og stregkoder, når resultatet står under formularen.
import { expect, test } from './fixtures';
import da from '../src/i18n/da.json' with { type: 'json' };

const TOOLS = [
  { path: '/da/qr-kode-generator/', first: '#qr-url' },
  { path: '/da/vcard-visitkort/', first: '#vc-firstName' },
  { path: '/da/stregkode-generator/', first: '#bc-value' },
];

test.describe('Genvej til resultatet', () => {
  for (const tool of TOOLS) {
    test.describe(tool.path, () => {
      test('på en telefon: står under første felt og ruller til forhåndsvisningen', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto(tool.path);
        const jump = page.getByRole('link', { name: da.common.resultJump });
        await expect(jump).toBeVisible();
        const field = (await page.locator(tool.first).boundingBox())!;
        const link = (await jump.boundingBox())!;
        expect(link.y).toBeGreaterThan(field.y);
        const result = page.locator('#tool-result');
        expect((await result.boundingBox())!.y).toBeGreaterThan(link.y);
        await jump.click();
        // Forhåndsvisningen står øverst i vinduet.
        await expect.poll(async () => Math.round((await result.boundingBox())!.y)).toBeLessThanOrEqual(40);
        expect((await result.boundingBox())!.y).toBeGreaterThanOrEqual(0);
      });

      test('på en bred skærm: skjult, fordi resultatet står ved siden af', async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.goto(tool.path);
        await expect(page.getByRole('link', { name: da.common.resultJump })).toBeHidden();
      });
    });
  }
});
