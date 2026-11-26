// Besked 022: forhåndsvisning af fakturaen og hurtig indtastning af mange linjer.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { readDownload } from './helpers';
import { PATH, completeInvoice, fillCustomer, fillLine, fillSeller, lineAction, lineRow, openSettings, pdfButton, pdfText, ready, ui } from './invoice-helpers';

const total = (page: Page, k: 'net' | 'vat' | 'total') => page.locator(`[data-total="${k}"]`);
const lineCount = (page: Page) => page.locator('[data-line]').count();

async function pasteSheet(page: Page, tsv: string) {
  await page.getByText(ui.sheet.button, { exact: true }).click();
  await page.getByLabel(ui.sheet.label).fill(tsv);
}

/** Al tekst i forhåndsvisningen, ét tekstfelt pr. linje. */
const previewText = (page: Page) =>
  page.locator('[data-doc-frame] .ip-doc').evaluate((root) => {
    const out: string[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) out.push(walker.currentNode.textContent ?? '');
    return out.join('\n');
  });

/** Ordene i en tekst sorteret, så rækkefølge og ombrydning ikke betyder noget; sidetal ("Side 1/1") findes kun i PDF'en. */
const words = (text: string) =>
  text
    .replace(/(Side|Page) \d+\/\d+/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .sort();

test.describe('Faktura: linjer', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(PATH);
    await ready(page);
  });

  test('10 linjer kun med tastaturet: Enter i prisfeltet giver en ny linje, og den tomme sidste linje tæller ikke', { tag: '@smoke' }, async ({ page }) => {
    await page.locator('#inv-line-0-description').focus();
    for (let n = 1; n <= 10; n++) {
      await page.keyboard.type(`Vare ${n}`);
      await page.keyboard.press('Tab');
      await page.keyboard.type(String(n));
      await page.keyboard.press('Tab');
      await page.keyboard.type(n % 2 ? 'stk.' : 'm');
      await page.keyboard.press('Tab');
      await page.keyboard.type('10,50');
      await page.keyboard.press('Enter');
      await expect(page.locator(`#inv-line-${n}-description`)).toBeFocused();
    }
    expect(await lineCount(page)).toBe(11);
    await expect(page.locator('#inv-line-9-description')).toHaveValue('Vare 10');
    await expect(page.locator('#inv-line-9-unit')).toHaveValue('m');
    // Ny linje: antal 1 og standardenheden – enheden arves ikke fra linjen ovenover (besked 032).
    await expect(page.locator('#inv-line-10-quantity')).toHaveValue('1');
    await expect(page.locator('#inv-line-10-unit')).toHaveValue('stk.');
    await expect(total(page, 'net')).toHaveText('577,50 DKK');
    await expect(total(page, 'vat')).toHaveText('144,38 DKK');
    await expect(total(page, 'total')).toHaveText('721,88 DKK');
    await expect(page.locator('[data-missing] li[data-missing^="line"]')).toHaveCount(0);
    // Ctrl+Enter midt i en linje indsætter en ny linje lige under den.
    await page.locator('#inv-line-2-quantity').focus();
    await page.keyboard.press('Control+Enter');
    await expect(page.locator('#inv-line-3-description')).toBeFocused();
    await expect(page.locator('#inv-line-3-description')).toHaveValue('');
    await expect(page.locator('#inv-line-4-description')).toHaveValue('Vare 4');
  });

  test('indsæt 15 linjer fra regneark med danske decimaler og tusindtalspunktum', async ({ page }) => {
    const rows = ['Beskrivelse\tAntal\tEnhed\tPris'];
    for (let n = 1; n <= 15; n++) rows.push(`Spær 45x195 nr. ${n}\t${n},5\tstk.\t1.000,25`);
    rows.push('Fragt\t1\t\t250\t0');
    rows.push('\tx\t\t');
    await pasteSheet(page, rows.join('\r\n'));
    await expect(page.locator('[data-sheet-preview] tbody tr')).toHaveCount(16);
    await expect(page.locator('[data-sheet-errors] li')).toHaveCount(1);
    await page.getByRole('button', { name: ui.sheet.add.replace('{n}', '16') }).click();
    expect(await lineCount(page)).toBe(17); // 16 + den tomme
    await expect(page.locator('#inv-line-0-quantity')).toHaveValue('1,5');
    await expect(page.locator('#inv-line-0-unitPrice')).toHaveValue('1.000,25');
    await expect(page.locator('#inv-line-15-vatRate')).toHaveValue('0');
    // Linjebeløbene afrundes hver for sig til øre: (n + 0,5) × 1.000,25 for n = 1..15, plus fragt 250 uden moms.
    const net = Array.from({ length: 15 }, (_, i) => Math.round((i + 1.5) * 100025)).reduce((a, b) => a + b, 0) + 25000;
    const fmt = (ore: number) => new Intl.NumberFormat('da-DK', { minimumFractionDigits: 2 }).format(ore / 100);
    await expect(total(page, 'net')).toHaveText(`${fmt(net)} DKK`);
    await expect(page.locator('[data-lines-note]')).toHaveText(ui.sheet.added.replace('{n}', '16'));
  });

  test('rækker indsat direkte i en beskrivelse åbner "Indsæt fra regneark"', async ({ page }) => {
    await page.locator('#inv-line-0-description').evaluate((el) => {
      const dt = new DataTransfer();
      dt.setData('text/plain', 'Palle\t1\tpalle\t150\nMuffe\t4\tstk.\t12,95');
      // Firefox ignorerer clipboardData i en syntetisk ClipboardEvent, så dataene sættes direkte på hændelsen.
      const ev = new ClipboardEvent('paste', { bubbles: true, cancelable: true });
      Object.defineProperty(ev, 'clipboardData', { value: dt });
      el.dispatchEvent(ev);
    });
    await expect(page.locator('[data-sheet]')).toHaveAttribute('open', '');
    await expect(page.locator('[data-sheet-preview] tbody tr')).toHaveCount(2);
    await expect(page.locator('#inv-line-0-description')).toHaveValue('');
  });

  test('duplikér, flyt og slet med fortryd', async ({ page }) => {
    await fillLine(page, 0, { description: 'A', unitPrice: '100' });
    await fillLine(page, 1, { description: 'B', unitPrice: '200' });
    await lineAction(page, 0, ui.line.duplicate);
    await expect(page.locator('#inv-line-1-description')).toHaveValue('A');
    await expect(page.locator('#inv-line-2-description')).toHaveValue('B');
    await lineAction(page, 2, ui.line.moveUp);
    await expect(page.locator('#inv-line-1-description')).toHaveValue('B');
    await lineAction(page, 0, ui.line.moveDown);
    await expect(page.locator('#inv-line-0-description')).toHaveValue('B');
    await expect(page.locator('#inv-line-1-description')).toHaveValue('A');
    await expect(total(page, 'net')).toHaveText('400,00 DKK');
    // Den tomme linje nederst kan ikke flyttes, og den sidste udfyldte kan ikke flyttes ned under den.
    await lineRow(page, 2).locator('summary').click();
    await expect(lineRow(page, 2).getByRole('button', { name: ui.line.moveDown, exact: true })).toBeDisabled();
    await lineRow(page, 2).locator('summary').click();
    await lineAction(page, 0, ui.removeLine);
    await expect(page.getByText(ui.undo.removed)).toBeVisible();
    await expect(total(page, 'net')).toHaveText('200,00 DKK');
    await page.getByRole('button', { name: ui.undo.undo }).click();
    await expect(page.locator('#inv-line-0-description')).toHaveValue('B');
    await expect(total(page, 'net')).toHaveText('400,00 DKK');
    await expect(page.getByText(ui.undo.removed)).toBeHidden();
  });

  test('gemt produkt foreslås i Beskrivelse og udfylder enhed, pris og moms', async ({ page }) => {
    await fillLine(page, 0, { description: 'Montering', quantity: '2', unit: 'timer', unitPrice: '650', vat: '0' });
    await lineAction(page, 0, ui.saveProduct);
    await expect(page.locator('[data-product-list] option[value="Montering"]')).toHaveCount(1);
    await expect(page.locator('#inv-line-1-description')).toHaveAttribute('list', 'inv-products');
    await page.locator('#inv-line-1-description').fill('Montering');
    await expect(page.locator('#inv-line-1-unit')).toHaveValue('timer');
    await expect(page.locator('#inv-line-1-unitPrice')).toHaveValue('650,00');
    await expect(page.locator('#inv-line-1-vatRate')).toHaveValue('0');
    await expect(page.locator('#inv-line-1-quantity')).toHaveValue('1');
  });

  test('enhed har forslag på dokumentets sprog', async ({ page }) => {
    await expect(page.locator('#inv-line-0-unit')).toHaveAttribute('list', 'inv-units-da');
    await expect(page.locator('#inv-units-da option[value="palle"]')).toHaveCount(1);
    await page.locator('#inv-doclang').selectOption('en');
    await expect(page.locator('#inv-line-0-unit')).toHaveAttribute('list', 'inv-units-en');
  });

  test('100 linjer: indtastning og totaler uden mærkbar forsinkelse', async ({ page, browserName }) => {
    const rows = Array.from({ length: 100 }, (_, i) => `Vare ${i + 1}\t1\tstk.\t10`);
    await pasteSheet(page, rows.join('\n'));
    await page.getByRole('button', { name: ui.sheet.add.replace('{n}', '100') }).click();
    await expect(total(page, 'net')).toHaveText('1.000,00 DKK');
    // Tid fra tastetryk til opdateret total og forhåndsvisning (næste frame).
    const ms = await page.locator('#inv-line-50-unitPrice').evaluate(async (el: HTMLInputElement) => {
      const t0 = performance.now();
      el.value = '20';
      el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return performance.now() - t0;
    });
    await expect(total(page, 'net')).toHaveText('1.010,00 DKK');
    await expect(page.locator('[data-doc-frame] .ip-lines tbody tr')).toHaveCount(100);
    // WebKit på CI's Linux-maskiner tegner uden grafikkort og er 2–3 gange langsommere (målt 636 ms); lokalt og i de
    // andre browsere på CI gælder 250 ms.
    expect(ms).toBeLessThan(process.env.CI && browserName === 'webkit' ? 1000 : 250);
  });
});

test.describe('Faktura: forhåndsvisning', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(PATH);
    await ready(page);
  });

  test('manglende § 58-felter markeres i forhåndsvisningen', async ({ page }) => {
    const frame = page.locator('[data-doc-frame]');
    if (!(await frame.isVisible())) await page.getByRole('tab', { name: ui.tabs.preview }).click();
    await expect(frame.locator('[data-preview-missing="customerAddress"]')).toHaveText(ui.preview.missing.replace('{field}', ui.missing.customerAddress));
    await expect(frame.locator('[data-preview-missing="sellerCvr"]')).toBeVisible();
    if (await page.getByRole('tab', { name: ui.tabs.form }).isVisible()) await page.getByRole('tab', { name: ui.tabs.form }).click();
    await fillCustomer(page);
    await expect(frame.locator('[data-preview-missing="customerAddress"]')).toHaveCount(0);
  });

  const cases: { name: string; setup: (page: Page) => Promise<void> }[] = [
    {
      name: 'dansk, moms, rabat og leveringsdato',
      setup: async (page) => {
        await completeInvoice(page);
        await page.locator('#inv-delivery').fill('2027-01-10');
        await page.locator('#inv-note').fill('Tak for handlen.\nVi ses igen.');
      },
    },
    {
      name: 'engelsk i EUR med 0 % moms på én linje',
      setup: async (page) => {
        await completeInvoice(page);
        await page.locator('#inv-currency').selectOption('EUR');
        await page.locator('#inv-doclang').selectOption('en');
      },
    },
    {
      name: 'ikke momsregistreret, skabelonen Minimal og ekstra linjer',
      setup: async (page) => {
        await completeInvoice(page);
        await fillLine(page, 2, { description: 'Gødning til potteplanter i store sække', quantity: '3,5', unit: 'kg', unitPrice: '1.250,75' });
        await openSettings(page);
        // Firefox på CI (#25): fluebenet blev sat tilbage, mens indstillingerne opdateredes; prøv igen, til det holder.
        await expect(async () => {
          await page.locator('#inv-vat-registered').setChecked(false);
          await expect(page.locator('#inv-vat-registered')).not.toBeChecked({ timeout: 1000 });
          await expect(page.locator('#inv-vat-exempt')).toBeVisible({ timeout: 1000 });
        }).toPass({ timeout: 15_000 });
        await page.locator('#inv-vat-exempt').fill('Virksomheden er ikke momsregistreret.');
        await page.locator('input[name="template"][value="minimal"]').check({ force: true });
      },
    },
  ];
  for (const c of cases)
    test(`forhåndsvisningen har samme tekst som PDF'en: ${c.name}`, async ({ page }) => {
      await c.setup(page);
      await page.locator('#inv-number').fill('2027-042');
      await page.locator('#inv-date').fill('2027-01-15');
      await expect(pdfButton(page)).toBeEnabled();
      const tab = page.getByRole('tab', { name: ui.tabs.preview });
      if (await tab.isVisible()) await tab.click();
      await expect(page.locator('[data-doc-frame] .ip-doc')).toContainText('2027-042');
      const preview = await previewText(page);
      const [download] = await Promise.all([page.waitForEvent('download'), pdfButton(page).click()]);
      const pdf = await pdfText(await readDownload(download));
      expect(words(preview)).toEqual(words(pdf));
    });
});

test.describe('Faktura på mobil (390 px)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('ingen vandret rulning, "Mere" pr. linje og fanerne Udfyld/Vis faktura', async ({ page }) => {
    await page.goto(PATH);
    await ready(page);
    await fillSeller(page);
    await fillLine(page, 0, { description: 'Ledning 3×1,5 mm² i lange baner, der ombrydes', quantity: '5', unit: 'm', unitPrice: '12,95' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    // Rabat og moms ligger under "Mere".
    await expect(page.locator('#inv-line-0-discount')).toBeHidden();
    await lineRow(page, 0).getByRole('button', { name: ui.line.more }).click();
    await expect(page.locator('#inv-line-0-discount')).toBeVisible();
    await expect(page.locator('#inv-line-0-vatRate')).toBeVisible();
    // Fanerne: forhåndsvisningen i sin egen fane.
    await expect(page.locator('[data-doc-frame]')).toBeHidden();
    await page.getByRole('tab', { name: ui.tabs.preview }).click();
    await expect(page.locator('[data-doc-frame]')).toBeVisible();
    await expect(page.locator('[data-doc-frame] .ip-doc')).toContainText('Ledning');
    await expect(page.locator('#inv-customer-name')).toBeHidden();
    await expect(pdfButton(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.getByRole('tab', { name: ui.tabs.form }).click();
    await expect(page.locator('#inv-customer-name')).toBeVisible();
    await expect(page.locator('[data-doc-frame]')).toBeHidden();
  });
});

test.describe('Faktura: dine oplysninger, MobilePay og deling (besked 023)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(PATH);
    await ready(page);
  });

  test('dine oplysninger står først, når de er tomme, og er foldet sammen med en opsummering, når de er gemt', async ({ page }) => {
    const box = page.locator('[data-seller-box]');
    await expect(box).toHaveAttribute('open', '');
    const first = await page.locator('#inv-form input:visible, #inv-form textarea:visible').first().getAttribute('id');
    expect(first).toBe('inv-seller-name');
    await fillSeller(page);
    await page.waitForTimeout(400); // gemmes efter en kort pause
    await page.reload();
    await ready(page);
    await expect(box).not.toHaveAttribute('open', '');
    await expect(box.locator('summary')).toHaveText(ui.settings.sellerSummary.replace('{seller}', 'Sørensens Blomster ApS · CVR 12345678'));
    await expect(page.locator('#inv-seller-name')).toBeHidden();
  });

  test('MobilePay-nummer og betalingsteksten står på fakturaen; teksten kan slettes', async ({ page }) => {
    await completeInvoice(page);
    await page.locator('#inv-mobilepay').fill('12345');
    const frame = page.locator('[data-doc-frame]');
    const tab = page.getByRole('tab', { name: ui.tabs.preview });
    if (await tab.isVisible()) await tab.click();
    await expect(frame.locator('.ip-pay')).toContainText('MobilePay: 12345');
    await expect(frame.locator('.ip-pay')).toContainText('Angiv fakturanummeret ved betaling.');
    if (await tab.isVisible()) await page.getByRole('tab', { name: ui.tabs.form }).click();
    await page.locator('#inv-reference').fill('');
    if (await tab.isVisible()) await tab.click();
    await expect(frame.locator('.ip-pay')).not.toContainText('Angiv fakturanummeret');
    const [download] = await Promise.all([page.waitForEvent('download'), pdfButton(page).click()]);
    const text = await pdfText(await readDownload(download));
    expect(text).toContain('MobilePay: 12345');
    expect(text).not.toContain('Angiv fakturanummeret');
  });

  test('"Del PDF" deler filen, hvor browseren kan dele filer, og er ellers skjult', async ({ page }) => {
    const share = page.getByRole('button', { name: ui.sharePdf });
    await expect(share).toBeHidden();
    await page.addInitScript(() => {
      const w = window as unknown as { shared: { name: string; type: string; size: number }[] };
      w.shared = [];
      Object.assign(navigator, {
        canShare: () => true,
        share: async (d: { files: File[] }) => void w.shared.push(...d.files.map((f) => ({ name: f.name, type: f.type, size: f.size }))),
      });
    });
    await page.reload();
    await ready(page);
    await completeInvoice(page);
    await page.locator('#inv-number').fill('2027-007');
    await share.click();
    await expect(page.locator('[data-status]')).toHaveText(ui.msg.shared);
    const shared = await page.evaluate(() => (window as unknown as { shared: { name: string; type: string; size: number }[] }).shared);
    expect(shared).toEqual([{ name: 'faktura-2027-007.pdf', type: 'application/pdf', size: expect.any(Number) }]);
    expect(shared[0].size).toBeGreaterThan(1000);
    await expect(page.locator('[data-register-count]')).toHaveText(ui.registerCount.replace('{n}', '1'));
  });
});
