// Besked 028: forside-hierarki (Web & Biz øverst, resten under "Flere værktøjer"), sæsonboks og kontakt på e-mail.
import { expect, test } from './fixtures';
import da from '../src/i18n/da.json' with { type: 'json' };
import en from '../src/i18n/en.json' with { type: 'json' };
import { SITE } from '../src/config/site';

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
])
  test.describe(`Forsiden ved ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport });
    test('hovedidentitet og Web & Biz står over folden', async ({ page }) => {
      await page.goto('/da/');
      await expect(page.locator('h1')).toHaveText(da.home.h1);
      for (const sel of ['h1', '.lead', '[data-suite="web-biz"] h2', ...(viewport.width >= 900 ? ['[data-suite="web-biz"] li'] : [])]) {
        const box = (await page.locator(sel).first().boundingBox())!;
        expect(box.y + box.height, `${sel} slutter ved ${Math.round(box.y + box.height)} px`).toBeLessThanOrEqual(viewport.height);
      }
    });
  });

test('Web & Biz er primær; Undervisning og DevKit står under "Flere værktøjer"', async ({ page }) => {
  await page.goto('/da/');
  const more = page.locator('section[aria-labelledby="more-tools-heading"]');
  await expect(more.getByRole('heading', { level: 2 })).toHaveText(da.home.moreHeading);
  await expect(page.locator('[data-suite="web-biz"]')).not.toHaveClass(/secondary/);
  await expect(more.locator('[data-suite]')).toHaveCount(2);
  for (const id of ['classkit', 'devkit']) await expect(more.locator(`[data-suite="${id}"] h3`)).toBeVisible();
  // Web & Biz står før "Flere værktøjer".
  const order = await page.evaluate(() => [...document.querySelectorAll('[data-suite]')].map((s) => s.getAttribute('data-suite')));
  expect(order).toEqual(['web-biz', 'classkit', 'devkit']);
  await page.goto('/en/');
  await expect(page.locator('h1')).toHaveText(en.home.h1);
});

test.describe('Sæsonboks for julebanko', () => {
  test('vises 1. nov.–31. dec. på den danske forside og linker til bankoplader og ord-bingo', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-15T12:00:00'));
    await page.goto('/da/');
    const box = page.locator('[data-season]');
    await expect(box).toBeVisible();
    await expect(box).toContainText(da.home.season.julebanko.title);
    await expect(box.getByRole('link', { name: da.tools.bingo.name })).toHaveAttribute('href', '/da/bankoplader/');
    await expect(box.getByRole('link', { name: da.tools['word-bingo'].name })).toHaveAttribute('href', '/da/ordbingo/');
  });

  test('forsvinder af sig selv uden for perioden og findes ikke på den engelske forside', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-02-01T12:00:00'));
    await page.goto('/da/');
    await expect(page.locator('[data-season]')).toBeHidden();
    await page.goto('/en/');
    await expect(page.locator('[data-season]')).toHaveCount(0);
  });
});

test.describe('Kontakt på e-mail', () => {
  for (const [path, dict] of [
    ['/da/om/', da],
    ['/da/privatliv/', da],
    ['/en/about/', en],
  ] as const)
    test(`${path}: "${dict.common.contactHeading}" med mailto til SITE.email`, async ({ page }) => {
      await page.goto(path);
      const section = page.locator('[data-contact]');
      await expect(section).toContainText(dict.common.contactText.replace('{email}', SITE.email));
      await expect(section.getByRole('link', { name: SITE.email })).toHaveAttribute('href', `mailto:${SITE.email}`);
    });

  test('"Fandt du en fejl?" på værktøjssiderne: mailto med værktøjets navn i emnet, intet formular-script', async ({ page }) => {
    for (const [path, name] of [
      ['/da/faktura-generator/', da.tools.invoice.name],
      ['/da/jwt-decoder/', da.tools.jwt.name],
      ['/en/wheel-spinner/', en.tools.wheel.name],
    ] as const) {
      await page.goto(path);
      const line = page.locator('[data-bug-line]');
      const link = line.getByRole('link');
      const href = (await link.getAttribute('href'))!;
      expect(href.startsWith(`mailto:${SITE.email}?subject=`)).toBe(true);
      expect(decodeURIComponent(href.split('subject=')[1]!)).toBe(`${SITE.name} – ${name}`);
      await expect(line.locator('form, input, textarea')).toHaveCount(0);
    }
  });
});
