import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { PNG } from 'pngjs';
import da from '../src/i18n/da.json' with { type: 'json' };
import { downloadVia, simulateRestoredFields } from './helpers';

const PATH = '/da/stregkode-generator/';
const ui = da.tools.barcode.ui;
const fill = (t: string, vars: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

async function choose(page: Page, format: keyof typeof ui.formats, value: string) {
  await page.getByRole('radio', { name: ui.formats[format], exact: true }).check();
  await page.locator('#bc-value').fill(value);
}

const status = (page: Page) => page.locator('[data-status]');
const check = (page: Page) => page.locator('[data-check]');
const bars = (page: Page) => page.locator('[data-barcode] rect');

/** Standardværdierne fra HTML'en; indstillingspanelet skal være åbent. */
async function expectDefaults(page: Page) {
  await expect(page.getByRole('radio', { name: ui.formats[da.tools.barcode.example.format as keyof typeof ui.formats], exact: true })).toBeChecked();
  await expect(page.locator('#bc-value')).toHaveValue(da.tools.barcode.example.value);
  await expect(page.locator('#bc-height')).toHaveValue('80');
  await expect(page.locator('#bc-width')).toHaveValue('2');
  await expect(page.locator('#bc-pdf-scale')).toHaveValue('100');
  await expect(page.getByLabel(ui.settings.showText)).toBeChecked();
  await expect(page.getByLabel(ui.settings.remember)).not.toBeChecked();
}

test.describe('stregkode-generator', () => {
  test('eksemplet viser en færdig EAN-13 med beregnet kontrolciffer', { tag: '@smoke' }, async ({ page }) => {
    await page.goto(PATH);
    await expect(page.locator('#bc-value')).toHaveValue(da.tools.barcode.example.value);
    await expect(status(page)).toHaveAttribute('data-state', 'ready');
    // EAN/UPC: status siger tydeligt, at kontrolcifferet er gyldigt.
    await expect(status(page)).toHaveText(ui.msg.validCheck);
    await expect(check(page)).toHaveText(fill(ui.msg.computed, { digit: 9 }));
    expect(await bars(page).count()).toBeGreaterThan(10);
    await expect(page.locator('[data-barcode] text').first()).toBeVisible();
  });

  test('forkert kontrolciffer vises tydeligt med det rigtige som forslag', async ({ page }) => {
    await page.goto(PATH);
    await choose(page, 'EAN13', '4006381333932');
    await expect(check(page)).toHaveAttribute('data-state', 'checksum');
    await expect(check(page)).toHaveText(fill(ui.msg.checksum, { given: 2, correct: 1 }));
    await expect(page.getByRole('button', { name: ui.exportPng })).toBeDisabled();
    await expect(bars(page)).toHaveCount(0);
    await page.getByRole('button', { name: fill(ui.msg.useCorrect, { correct: 1 }) }).click();
    await expect(page.locator('#bc-value')).toHaveValue('4006381333931');
    await expect(check(page)).toHaveText(fill(ui.msg.valid, { digit: 1 }));
    await expect(status(page)).toHaveAttribute('data-state', 'ready');
  });

  test('EAN-13: 400638133393 får kontrolciffer 1', async ({ page }) => {
    await page.goto(PATH);
    await choose(page, 'EAN13', '400638133393');
    await expect(check(page)).toHaveText(fill(ui.msg.computed, { digit: 1 }));
    // jsbarcode deler EAN-13-teksten i grupper; den sidste gruppe slutter med kontrolcifferet.
    await expect.poll(async () => (await page.locator('[data-barcode] text').allTextContents()).join('')).toBe('4006381333931');
  });

  test('forkert længde i EAN-8 og UPC-A forklares', async ({ page }) => {
    await page.goto(PATH);
    await choose(page, 'EAN8', '12345');
    await expect(check(page)).toHaveText(fill(ui.msg.length, { format: 'EAN-8', short: 7, full: 8 }));
    await choose(page, 'UPC', '03600029145');
    await expect(status(page)).toHaveAttribute('data-state', 'ready');
  });

  for (const [format, value] of [
    ['CODE128', '12345'],
    ['CODE128', 'Lager-17/B abc'],
    ['CODE39', 'ABC123'],
  ] as const) {
    test(`${format} genererer for "${value}"`, async ({ page }) => {
      await page.goto(PATH);
      await choose(page, format, value);
      await expect(status(page)).toHaveAttribute('data-state', 'ready');
      await expect(status(page)).toHaveText(ui.msg.ready);
      expect(await bars(page).count()).toBeGreaterThan(10);
    });
  }

  test('"Kopiér billede" lægger stregkoden i udklipsholderen', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'Udklipsholder-tilladelser kan kun gives i Chromium under test');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(PATH);
    await expect(status(page)).toHaveAttribute('data-state', 'ready');
    await page.getByRole('button', { name: ui.copyImage }).click();
    await expect(page.locator('[data-copied]')).toHaveText(ui.msg.copied);
    const size = await page.evaluate(async () => {
      const [item] = await navigator.clipboard.read();
      const bitmap = await createImageBitmap(await item.getType('image/png'));
      return [bitmap.width, bitmap.height];
    });
    expect(size[0]).toBeGreaterThan(400);
  });

  test('PNG navngives efter nummeret, og knappen er aktiv igen bagefter', async ({ page }) => {
    await page.goto(PATH);
    await expect(status(page)).toHaveAttribute('data-state', 'ready');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: ui.exportPng }).click()]);
    expect(download.suggestedFilename()).toBe('stregkode-5701234567899.png');
    await expect(page.getByRole('button', { name: ui.exportPng })).toBeEnabled();
  });

  test('Code 39 laver små bogstaver om; æøå afvises i Code 128', async ({ page }) => {
    await page.goto(PATH);
    await choose(page, 'CODE39', 'abc123');
    await expect(check(page)).toHaveText(ui.msg.uppercased);
    await expect(status(page)).toHaveAttribute('data-state', 'ready');
    await choose(page, 'CODE128', 'Blåbær');
    await expect(check(page)).toHaveText(fill(ui.msg.chars, { format: 'Code 128', chars: 'å æ' }));
    await expect(page.getByRole('button', { name: ui.exportPng })).toBeDisabled();
  });

  test('eksport som PNG og SVG', async ({ page }) => {
    await page.goto(PATH);
    await expect(status(page)).toHaveAttribute('data-state', 'ready');
    const png = PNG.sync.read(await downloadVia(page, page.getByRole('button', { name: ui.exportPng })));
    expect(png.width).toBeGreaterThan(400);
    const svg = (await downloadVia(page, page.getByRole('button', { name: ui.exportSvg, exact: true }))).toString('utf8');
    expect(svg).toMatch(/^<\?xml[\s\S]*<svg[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    expect(svg).toContain('<rect');
    expect(svg).toContain('701234');
    expect(svg).not.toContain('data-astro');
  });

  test('PDF i ægte målestok: EAN-13 er 37,29 mm bred ved 100 % og 74,58 mm ved 200 %', async ({ page }) => {
    await page.goto(PATH);
    await expect(status(page)).toHaveAttribute('data-state', 'ready');
    await expect(page.getByText(ui.pdfNote)).toBeVisible();
    for (const [pct, expected] of [
      [100, 37.29],
      [200, 74.58],
    ] as const) {
      await page.locator('#bc-pdf-scale').selectOption(String(pct));
      const pdf = (await downloadVia(page, page.getByRole('button', { name: ui.exportPdf, exact: true }))).toString('latin1');
      expect(pdf.startsWith('%PDF-1.4')).toBe(true);
      // Billedets bredde i punkter står i content-strømmen: "q <bredde> 0 0 <højde> x y cm".
      const widthPt = Number(/q ([\d.]+) 0 0 [\d.]+ [\d.]+ [\d.]+ cm/.exec(pdf)![1]);
      expect(Math.abs((widthPt * 25.4) / 72 - expected)).toBeLessThanOrEqual(0.1);
    }
  });

  test('PDF: UPC-A er 37,29 mm og EAN-8 26,73 mm bred ved 100 %', async ({ page }) => {
    await page.goto(PATH);
    for (const [format, value, expected] of [
      ['UPC', '03600029145', 113 * 0.33],
      ['EAN8', '9638507', 81 * 0.33],
    ] as const) {
      await choose(page, format, value);
      await expect(status(page)).toHaveAttribute('data-state', 'ready');
      const pdf = (await downloadVia(page, page.getByRole('button', { name: ui.exportPdf, exact: true }))).toString('latin1');
      const widthPt = Number(/q ([\d.]+) 0 0/.exec(pdf)![1]);
      expect(Math.abs((widthPt * 25.4) / 72 - expected), format).toBeLessThanOrEqual(0.1);
    }
  });

  test('PDF for Code 128 følger indholdet med samme modulbredde', async ({ page }) => {
    await page.goto(PATH);
    await choose(page, 'CODE128', 'AB');
    await expect(status(page)).toHaveAttribute('data-state', 'ready');
    const pdf = (await downloadVia(page, page.getByRole('button', { name: ui.exportPdf, exact: true }))).toString('latin1');
    const widthPt = Number(/q ([\d.]+) 0 0/.exec(pdf)![1]);
    const mm = (widthPt * 25.4) / 72;
    // Code 128 "AB": start + 2 tegn + kontrol (11 moduler hver) + stop (13) = 57 moduler + 2 × 10 stillezone = 77 moduler.
    expect(Math.abs(mm - 77 * 0.33)).toBeLessThanOrEqual(0.1);
  });

  test('ITF-14: kontrolciffer, bærestænger som standard og PDF med GS1-modulbredde 1,016 mm (besked 023)', async ({ page }) => {
    await page.goto(PATH);
    await choose(page, 'ITF14', '1540014128876');
    await expect(check(page)).toHaveText(fill(ui.msg.computed, { digit: 3 }));
    await expect(status(page)).toHaveAttribute('data-state', 'ready');
    await expect(page.locator('[data-barcode] rect[data-bearer]')).toHaveCount(4);
    // Note ved SVG-knappen om skrifttypen (besked 024).
    await expect(page.getByRole('button', { name: ui.exportSvg })).toHaveAccessibleDescription(ui.svgNote);
    // Forstørrelser for ITF-14: 50–100 %, inkl. 62,5 % (X = 0,635 mm, almindeligt på bølgepap; besked 024).
    await expect(page.locator('#bc-pdf-scale option')).toHaveText(['50', '62,5', '75', '100'].map((pct) => fill(ui.pdfScaleOption, { pct })));
    for (const [pct, modules] of [
      [100, 135 + 2 * 10 + 2 * 5],
      [62.5, 135 + 2 * 10 + 2 * 5],
      [50, 135 + 2 * 10 + 2 * 5],
    ] as const) {
      await page.locator('#bc-pdf-scale').selectOption(String(pct));
      const pdf = (await downloadVia(page, page.getByRole('button', { name: ui.exportPdf, exact: true }))).toString('latin1');
      const [, w, h] = /q ([\d.]+) 0 0 ([\d.]+) [\d.]+ [\d.]+ cm/.exec(pdf)!.map(Number);
      const widthMm = (w * 25.4) / 72;
      expect(Math.abs(widthMm - modules * 1.016 * (pct / 100))).toBeLessThanOrEqual(0.2);
      // Mindst 32 mm høj (stregerne) uanset forstørrelse.
      expect((h * 25.4) / 72).toBeGreaterThan(32);
    }
    // Bærestængerne kan slås fra.
    await page.getByLabel(ui.bearer).uncheck();
    await expect(page.locator('[data-barcode] rect[data-bearer]')).toHaveCount(0);
    // Andre formater har ingen bærestænger og de almindelige forstørrelser.
    await choose(page, 'EAN13', '400638133393');
    await expect(page.getByLabel(ui.bearer)).toBeHidden();
    await expect(page.locator('#bc-pdf-scale option')).toHaveCount(6);
  });

  test('tekst over stregkoden kommer med i forhåndsvisning, SVG, PNG og PDF (besked 023)', async ({ page }) => {
    await page.goto(PATH);
    await expect(status(page)).toHaveAttribute('data-state', 'ready');
    const pngHeight = async () => PNG.sync.read(await downloadVia(page, page.getByRole('button', { name: ui.exportPng }))).height;
    const pdfHeight = async () => {
      const pdf = (await downloadVia(page, page.getByRole('button', { name: ui.exportPdf, exact: true }))).toString('latin1');
      return Number(/q [\d.]+ 0 0 ([\d.]+) [\d.]+ [\d.]+ cm/.exec(pdf)![1]);
    };
    const before = { png: await pngHeight(), pdf: await pdfHeight() };
    await page.getByLabel(ui.captionLabel).fill('Æbler – 12,95 kr.');
    await expect(page.locator('[data-barcode] text[data-caption]')).toHaveText('Æbler – 12,95 kr.');
    const svg = (await downloadVia(page, page.getByRole('button', { name: ui.exportSvg }))).toString('utf8');
    expect(svg).toContain('Æbler – 12,95 kr.');
    expect(await pngHeight()).toBeGreaterThan(before.png);
    expect(await pdfHeight()).toBeGreaterThan(before.pdf);
  });

  test('tekst under stregkoden kan slås fra', async ({ page }) => {
    await page.goto(PATH);
    const settings = page.locator('[data-settings]');
    if (!(await settings.evaluate((el: HTMLDetailsElement) => el.open))) await settings.locator('summary').click();
    await page.getByLabel(ui.settings.showText).uncheck();
    await expect(page.locator('[data-barcode] text')).toHaveCount(0);
    await page.getByLabel(ui.settings.showText).check();
    await expect(page.locator('[data-barcode] text').first()).toBeVisible();
  });

  test('"Husk indstillinger" gemmer format, højde, stregbredde, forstørrelse og tekst – ikke indholdet', async ({ page }) => {
    await page.goto(PATH);
    const settings = page.locator('[data-settings]');
    if (!(await settings.evaluate((el: HTMLDetailsElement) => el.open))) await settings.locator('summary').click();
    await choose(page, 'CODE128', 'MIT-EGET-INDHOLD');
    await page.locator('#bc-height').evaluate((el: HTMLInputElement) => {
      el.value = '120';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.locator('#bc-pdf-scale').selectOption('150');
    await page.getByLabel(ui.settings.showText).uncheck();
    await page.getByLabel(ui.settings.remember).check();
    await page.reload();
    await expect(page.getByRole('radio', { name: ui.formats.CODE128, exact: true })).toBeChecked();
    await expect(page.locator('#bc-height')).toHaveValue('120');
    await expect(page.locator('#bc-pdf-scale')).toHaveValue('150');
    await expect(page.getByLabel(ui.settings.showText)).not.toBeChecked();
    await expect(page.getByLabel(ui.settings.remember)).toBeChecked();
    // Indholdet gemmes ikke: eksemplet står i feltet igen.
    await expect(page.locator('#bc-value')).toHaveValue(da.tools.barcode.example.value);
    const saved = await page.evaluate(() => localStorage.getItem('nocloudkit:barcode-design'));
    expect(saved).not.toContain('MIT-EGET-INDHOLD');
    if (!(await settings.evaluate((el: HTMLDetailsElement) => el.open))) await settings.locator('summary').click();
    await page.getByLabel(ui.settings.remember).uncheck();
    expect(await page.evaluate(() => localStorage.getItem('nocloudkit:barcode-design'))).toBeNull();
    // Intet er gemt: alt står på standard efter genindlæsning, også i Firefox, der ellers genskaber formularværdier.
    await page.reload();
    if (!(await settings.evaluate((el: HTMLDetailsElement) => el.open))) await settings.locator('summary').click();
    await expectDefaults(page);
  });

  test('felter, browseren genskaber, overskrives af standard eller de gemte indstillinger', async ({ page }) => {
    await simulateRestoredFields(page, {
      'input[name="format"][value="CODE128"]': true,
      '#bc-value': 'GENSKABT',
      '#bc-height': '120',
      '#bc-width': '4',
      '#bc-pdf-scale': '150',
      'input[name="showText"]': false,
      '#bc-remember': true,
    });
    await page.goto(PATH);
    const settings = page.locator('[data-settings]');
    if (!(await settings.evaluate((el: HTMLDetailsElement) => el.open))) await settings.locator('summary').click();
    await expectDefaults(page);
    // Med gemte indstillinger vinder de gemte over de genskabte.
    await page.evaluate(() =>
      localStorage.setItem('nocloudkit:barcode-design', JSON.stringify({ format: 'CODE39', height: '60', barWidth: '3', scale: '80', showText: true })),
    );
    await page.reload();
    if (!(await settings.evaluate((el: HTMLDetailsElement) => el.open))) await settings.locator('summary').click();
    await expect(page.getByRole('radio', { name: ui.formats.CODE39, exact: true })).toBeChecked();
    await expect(page.locator('#bc-height')).toHaveValue('60');
    await expect(page.locator('#bc-width')).toHaveValue('3');
    await expect(page.locator('#bc-pdf-scale')).toHaveValue('80');
    await expect(page.getByLabel(ui.settings.showText)).toBeChecked();
    await expect(page.getByLabel(ui.settings.remember)).toBeChecked();
    await expect(page.locator('#bc-value')).toHaveValue(da.tools.barcode.example.value);
  });

  test('"Kopiér billede" uden udklipsholder-tilladelse: skjult eller med en synlig besked', async ({ page, browserName }) => {
    test.skip(browserName === 'chromium', 'Chromium testes med tilladelse ovenfor');
    await page.goto(PATH);
    await expect(status(page)).toHaveAttribute('data-state', 'ready');
    const copy = page.getByRole('button', { name: ui.copyImage });
    if (!(await copy.isVisible())) return; // ClipboardItem mangler: knappen er skjult, som den skal.
    await copy.click();
    // Aldrig stille: enten "Kopieret!" eller en fejlbesked i status.
    await expect(page.locator('[data-copied]:not([hidden]), [data-status][data-state="copy-error"]')).toHaveCount(1, { timeout: 10_000 });
  });

  test('Indstillinger er åben på desktop og lukket på mobil', async ({ page, mobile }) => {
    await page.goto(PATH);
    expect(await page.locator('[data-settings]').evaluate((el: HTMLDetailsElement) => el.open)).toBe(!mobile);
  });
});
