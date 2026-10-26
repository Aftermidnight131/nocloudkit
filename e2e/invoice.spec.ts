import { type Page } from '@playwright/test';
import { TEST_BUILD_URL, expect, test } from './fixtures';
import da from '../src/i18n/da.json' with { type: 'json' };
import { downloadVia, readDownload } from './helpers';

const PATH = '/da/faktura-generator/';
const ui = da.tools.invoice.ui;
const status = (page: Page) => page.locator('[data-status]');
const pdfButton = (page: Page) => page.getByRole('button', { name: ui.downloadPdf });

async function ready(page: Page) {
  await expect(page.locator('[data-invoice-tool]')).toHaveAttribute('data-ready', 'true');
}

async function openSettings(page: Page) {
  const settings = page.locator('[data-settings]');
  if (!(await settings.evaluate((el: HTMLDetailsElement) => el.open))) await settings.locator('summary').click();
}

async function fillSeller(page: Page) {
  await openSettings(page);
  await page.locator('#inv-seller-name').fill('Sørensens Blomster ApS');
  await page.locator('#inv-seller-address').fill('Nørregade 12\n8000 Aarhus C');
  await page.locator('#inv-seller-cvr').fill('12345678');
  await page.locator('#inv-reg').fill('1234');
  await page.locator('#inv-account').fill('0001234567');
}

async function fillCustomer(page: Page, name = 'Café Ærø & Co') {
  await page.locator('#inv-customer-name').fill(name);
  await page.locator('#inv-customer-address').fill('Østergade 1\n1100 København K');
}

async function fillLine(page: Page, i: number, l: { description: string; quantity?: string; unitPrice: string; discount?: string; vat?: '25' | '0' }) {
  await page.locator(`#inv-line-${i}-description`).fill(l.description);
  await page.locator(`#inv-line-${i}-quantity`).fill(l.quantity ?? '1');
  await page.locator(`#inv-line-${i}-unitPrice`).fill(l.unitPrice);
  if (l.discount) await page.locator(`#inv-line-${i}-discount`).fill(l.discount);
  if (l.vat) await page.locator(`#inv-line-${i}-vatRate`).selectOption(l.vat);
}

async function completeInvoice(page: Page) {
  await fillSeller(page);
  await fillCustomer(page);
  await fillLine(page, 0, { description: 'Brudebuket med æøå', quantity: '2', unitPrice: '450,00', discount: '10' });
  await page.getByRole('button', { name: ui.addLine }).click();
  await fillLine(page, 1, { description: 'Levering', unitPrice: '99,50', vat: '0' });
}

async function pdfText(bytes: Buffer): Promise<string> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, standardFontDataUrl: 'node_modules/pdfjs-dist/standard_fonts/' }).promise;
  const out: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const content = await (await pdf.getPage(i)).getTextContent();
    out.push(content.items.map((it) => ('str' in it ? it.str : '')).join('\n'));
  }
  return out.join('\n');
}

/** Slår Pro-salget til via testkrogen (kun i testbyggeriet), før siden indlæses; `pro` svarer til en købt licens. */
const withSale = (page: Page, pro: boolean) =>
  page.addInitScript((p) => ((window as unknown as { __nocloudkitPro: object }).__nocloudkitPro = { saleActive: true, pro: p }), pro);

test.describe('Faktura og tilbud', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(PATH);
    await ready(page);
  });

  test('viser, hvad der mangler, og PDF er slået fra, til § 58-felterne er udfyldt', async ({ page }) => {
    await expect(pdfButton(page)).toBeDisabled();
    for (const key of ['sellerName', 'sellerAddress', 'sellerCvr', 'customerName', 'customerAddress', 'lines'] as const)
      await expect(page.locator(`[data-missing] li[data-missing="${key}"]`)).toHaveText(ui.missing[key]);
    await completeInvoice(page);
    await expect(page.locator('[data-missing]')).toBeHidden();
    await expect(pdfButton(page)).toBeEnabled();
    await expect(status(page)).toHaveText(ui.msg.ready);
  });

  test('moms og totaler: rabat, linjer med og uden moms', async ({ page }) => {
    await completeInvoice(page);
    await expect(page.locator('#inv-line-0-description').locator('xpath=ancestor::*[@data-line]').locator('output')).toHaveText('810,00');
    await expect(page.locator('[data-total="net"]')).toHaveText('909,50 DKK');
    await expect(page.locator('[data-total="vat"]')).toHaveText('202,50 DKK');
    await expect(page.locator('[data-total="total"]')).toHaveText('1.112,00 DKK');
    // Ugyldigt tal markeres og ændrer ikke beløbet.
    await page.locator('#inv-line-1-unitPrice').fill('abc');
    await expect(page.locator('#inv-line-1-unitPrice')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('[data-total="total"]')).toHaveText('1.112,00 DKK');
  });

  test('PDF: tekstbaseret, filnavn faktura-<nummer>.pdf, alle § 58-felter, og fakturaen kommer i registret', async ({ page }) => {
    await completeInvoice(page);
    await page.locator('#inv-number').fill('2027-001');
    await page.locator('#inv-date').fill('2027-01-15');
    await page.locator('#inv-delivery').fill('2027-01-10');
    const [download] = await Promise.all([page.waitForEvent('download'), pdfButton(page).click()]);
    expect(download.suggestedFilename()).toBe('faktura-2027-001.pdf');
    const text = await pdfText(await readDownload(download));
    for (const needle of ['Faktura', '2027-001', '15-01-2027', '10-01-2027', 'Sørensens Blomster ApS', 'Nørregade 12', '12345678', 'Café Ærø & Co', 'Østergade 1', 'Brudebuket med æøå', '450,00', '10 %', '810,00', 'Moms 25 % af 810,00', '202,50', '1.112,00'])
      expect(text, needle).toContain(needle);
    await expect(status(page)).toHaveText(ui.msg.downloaded);
    await expect(page.locator('[data-register-count]')).toHaveText(ui.registerCount.replace('{n}', '1'));
  });

  test('data gemmes i browseren og er der efter genindlæsning', async ({ page }) => {
    await completeInvoice(page);
    await page.waitForTimeout(400); // gemmes efter en kort pause
    await page.reload();
    await ready(page);
    await openSettings(page);
    await expect(page.locator('#inv-seller-name')).toHaveValue('Sørensens Blomster ApS');
    await expect(page.locator('#inv-customer-name')).toHaveValue('Café Ærø & Co');
    await expect(page.locator('#inv-line-1-description')).toHaveValue('Levering');
    await expect(page.locator('[data-total="total"]')).toHaveText('1.112,00 DKK');
  });

  test('nummerserie: fortløbende, ny faktura får næste nummer, og dubletter advares', async ({ page }) => {
    const first = await page.locator('#inv-number').inputValue();
    expect(first).toMatch(/^\d{4}-001$/);
    await page.getByRole('button', { name: ui.newInvoice }).click();
    await expect(page.locator('#inv-number')).toHaveValue(first.replace('001', '002'));
    await page.locator('#inv-number').fill(first);
    await expect(page.locator('[data-duplicate]')).toHaveText(ui.duplicate.replace('{number}', first));
    await page.locator('#inv-number').fill(first.replace('001', '003'));
    await expect(page.locator('[data-duplicate]')).toBeHidden();
    // Begge dokumenter står i listen.
    await expect(page.locator('[data-docs] li')).toHaveCount(2);
  });

  test('tilbud laves om til faktura med ét klik', async ({ page }) => {
    await page.getByRole('radio', { name: ui.kinds.quote }).check({ force: true });
    await fillSeller(page);
    await fillCustomer(page);
    await fillLine(page, 0, { description: 'Blomster til receptionen', unitPrice: '1.000' });
    const quoteNumber = await page.locator('#inv-number').inputValue();
    await page.getByRole('button', { name: ui.toInvoice }).click();
    await expect(status(page)).toHaveText(ui.msg.converted.replace('{number}', quoteNumber));
    await expect(page.getByRole('radio', { name: ui.kinds.invoice })).toBeChecked();
    await expect(page.locator('#inv-customer-name')).toHaveValue('Café Ærø & Co');
    await expect(page.locator('#inv-line-0-description')).toHaveValue('Blomster til receptionen');
    await expect(page.locator('[data-total="total"]')).toHaveText('1.250,00 DKK');
    const [download] = await Promise.all([page.waitForEvent('download'), pdfButton(page).click()]);
    const text = await pdfText(await readDownload(download));
    expect(text).toContain('Jf. tilbud');
    expect(text).toContain(quoteNumber);
  });

  test('ikke momsregistreret: kræver en begrundelse, og der er ingen moms', async ({ page }) => {
    await completeInvoice(page);
    await page.locator('#inv-vat-registered').uncheck();
    await expect(page.locator('[data-missing] li[data-missing="vatExemptText"]')).toBeVisible();
    await page.locator('#inv-vat-exempt').fill('Virksomheden er ikke momsregistreret.');
    await expect(page.locator('[data-total="vat"]')).toHaveText('0,00 DKK');
    const [download] = await Promise.all([page.waitForEvent('download'), pdfButton(page).click()]);
    const text = await pdfText(await readDownload(download));
    expect(text).toContain('Virksomheden er ikke momsregistreret.');
    expect(text).not.toContain('Moms 25 %');
  });

  test('Pro er ikke til salg: ingen grænser, ingen Pro-mærker og ingen Pro-funktioner', async ({ page }) => {
    for (const n of [1, 2, 3, 4, 5]) {
      await page.locator('[data-customer-pick]').selectOption('');
      await fillCustomer(page, `Kunde ${n}`);
      await page.getByRole('button', { name: ui.saveCustomer }).click();
      await expect(page.locator('[data-customer-note]')).toHaveText(ui.customerSaved);
    }
    await expect(page.locator('[data-customer-pick] option')).toHaveCount(6); // "Vælg …" + 5
    for (let i = 0; i < 7; i++) {
      if (i > 0) await page.getByRole('button', { name: ui.addLine }).click();
      await fillLine(page, i, { description: `Produkt ${i + 1}`, unitPrice: '100' });
      await page.locator(`#inv-line-${i}-description`).locator('xpath=ancestor::*[@data-line]').getByRole('button', { name: ui.saveProduct }).click();
    }
    await expect(page.locator('[data-product-pick] option')).toHaveCount(8); // "Indsæt …" + 7
    await expect(page.locator('[data-limit]')).toHaveCount(2);
    for (const box of await page.locator('[data-limit]').all()) await expect(box).toBeHidden();
    await openSettings(page);
    // Kun de to gratis skabeloner, ingen CSV-oversigt og intet synligt Pro-mærke eller "kræver Pro".
    await expect(page.locator('input[name="template"]:visible')).toHaveCount(2);
    await expect(page.locator('input[name="template"][value="modern"]')).toBeHidden();
    await expect(page.locator('[data-register-csv]')).toBeHidden();
    await expect(page.locator('.pro-badge:visible')).toHaveCount(0);
    await expect(page.locator('.pro-text:visible')).toHaveCount(0);
  });

  test('gemt produkt indsættes som linje', async ({ page }) => {
    await fillLine(page, 0, { description: 'Timepris', unitPrice: '650' });
    await page.getByRole('button', { name: ui.saveProduct }).click();
    await page.getByRole('button', { name: ui.addLine }).click();
    await page.locator('[data-product-pick]').selectOption({ label: 'Timepris – 650,00' });
    await expect(page.locator('#inv-line-1-description')).toHaveValue('Timepris');
    await expect(page.locator('#inv-line-1-unitPrice')).toHaveValue('650,00');
  });

  test('backup: gem → slet alt → indlæs giver identisk indhold; påmindelse før første backup', async ({ page, context }) => {
    await completeInvoice(page);
    await fillCustomer(page, 'Ærlige Åse "Ø" <&>');
    await page.getByRole('button', { name: ui.saveCustomer }).click();
    await Promise.all([page.waitForEvent('download'), pdfButton(page).click()]);
    await expect(page.locator('[data-backup-reminder]')).toHaveText(ui.backupReminder.never);
    const first = (await downloadVia(page, page.getByRole('button', { name: ui.backupSave }))).toString('utf8');
    await expect(page.locator('[data-backup-reminder]')).toBeHidden();
    // Ny, tom browserprofil.
    const fresh = await context.browser()!.newPage();
    await fresh.goto(PATH);
    await ready(fresh);
    await expect(fresh.locator('[data-docs] li')).toHaveCount(0);
    await fresh.locator('#inv-backup-file').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(first) });
    await expect(fresh.locator('[data-backup-note]')).toContainText('1 dokumenter, 1 kunder og 0 produkter');
    await expect(fresh.locator('#inv-customer-name')).toHaveValue('Ærlige Åse "Ø" <&>');
    await expect(fresh.locator('[data-register-count]')).toHaveText(ui.registerCount.replace('{n}', '1'));
    const second = (await downloadVia(fresh, fresh.getByRole('button', { name: ui.backupSave }))).toString('utf8');
    const strip = (s: string) => ({ ...JSON.parse(s), createdAt: undefined });
    expect(strip(second)).toEqual(strip(first));
    await fresh.close();
  });

  test('ugyldig backup giver en besked og ændrer intet', async ({ page }) => {
    await page.locator('#inv-backup-file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"andet"}') });
    await expect(page.locator('[data-backup-note]')).toContainText(ui.msg.backupError.replace(': {reason}', ''));
  });
});

// Grænser og Pro-funktioner, som de bliver, når salget åbner. Kører mod testbyggeriet (dist-test), hvor testkrogen findes.
test.describe('Faktura og tilbud med aktivt Pro-salg (testbyggeri)', () => {
  test.use({ baseURL: TEST_BUILD_URL });

  test.describe('uden Pro', () => {
    test.beforeEach(async ({ page }) => {
      await withSale(page, false);
      await page.goto(PATH);
      await ready(page);
    });

    test('gratis: 3 gemte kunder og 5 gemte produkter; ved grænsen en rolig Pro-besked, og fakturaen kan stadig laves', async ({ page }) => {
      for (const n of [1, 2, 3, 4]) {
        await page.locator('[data-customer-pick]').selectOption('');
        await fillCustomer(page, `Kunde ${n}`);
        await page.getByRole('button', { name: ui.saveCustomer }).click();
        if (n < 4) await expect(page.locator('[data-customer-note]')).toHaveText(ui.customerSaved);
      }
      await expect(page.locator('[data-limit="customers"]')).toBeVisible();
      await expect(page.locator('[data-limit="customers"]')).toContainText(ui.pro.customersLimit.replace('{n}', '3'));
      await expect(page.locator('[data-customer-pick] option')).toHaveCount(4); // "Vælg …" + 3
      for (let i = 0; i < 6; i++) {
        if (i > 0) await page.getByRole('button', { name: ui.addLine }).click();
        await fillLine(page, i, { description: `Produkt ${i + 1}`, unitPrice: '100' });
        await page.locator(`#inv-line-${i}-description`).locator('xpath=ancestor::*[@data-line]').getByRole('button', { name: ui.saveProduct }).click();
      }
      await expect(page.locator('[data-limit="products"]')).toBeVisible();
      await expect(page.locator('[data-product-pick] option')).toHaveCount(6); // "Indsæt …" + 5
      // Kunden og linjerne står stadig på fakturaen; kun gemningen er begrænset.
      await expect(page.locator('#inv-customer-name')).toHaveValue('Kunde 4');
      await expect(page.locator('#inv-line-5-description')).toHaveValue('Produkt 6');
      // En gemt kunde kan stadig redigeres.
      await page.locator('[data-customer-pick]').selectOption({ label: 'Kunde 1' });
      await page.locator('#inv-customer-address').fill('Ny adresse 2');
      await page.getByRole('button', { name: ui.saveCustomer }).click();
      await expect(page.locator('[data-customer-note]')).toHaveText(ui.customerSaved);
    });

    test('Pro-skabeloner og CSV-oversigten er låst med Pro-mærke uden Pro', async ({ page }) => {
      await openSettings(page);
      await expect(page.locator('input[name="template"][value="modern"]')).toBeDisabled();
      await expect(page.locator('input[name="template"][value="compact"]')).toBeDisabled();
      await expect(page.locator('input[name="template"][value="minimal"]')).toBeEnabled();
      await expect(page.locator('[data-template-locked]')).toBeVisible();
      await expect(page.locator('[data-register-csv]')).toBeDisabled();
      await expect(page.locator('[data-register-locked]')).toBeVisible();
    });

    test('backup med flere kunder end grænsen indlæses fuldt ud', async ({ page }) => {
      const customers = Array.from({ length: 7 }, (_, i) => ({ id: `c${i}`, name: `Pro-kunde ${i}`, address: 'Vej 1', cvr: '', email: '', phone: '' }));
      const backup = { format: 'nocloudkit-faktura', version: 1, createdAt: new Date().toISOString(), customers, products: [], docs: [], register: [] };
      await page.locator('#inv-backup-file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
      await expect(page.locator('[data-customer-pick] option')).toHaveCount(8);
      // Ingen nye ud over grænsen, men intet slettes.
      await page.locator('[data-customer-pick]').selectOption('');
      await fillCustomer(page, 'Ny kunde');
      await page.getByRole('button', { name: ui.saveCustomer }).click();
      await expect(page.locator('[data-limit="customers"]')).toBeVisible();
      await expect(page.locator('[data-customer-pick] option')).toHaveCount(8);
    });
  });

  test.describe('med Pro', () => {
    test('ingen grænse for kunder, Pro-skabeloner og CSV-oversigt med danske decimaler, datoer, æøå og totaler', async ({ page }) => {
      await withSale(page, true);
      await page.goto(PATH);
      await ready(page);
      for (const n of [1, 2, 3, 4, 5]) {
        await page.locator('[data-customer-pick]').selectOption('');
        await fillCustomer(page, `Kunde ${n}`);
        await page.getByRole('button', { name: ui.saveCustomer }).click();
      }
      await expect(page.locator('[data-customer-pick] option')).toHaveCount(6);
      await expect(page.locator('[data-limit="customers"]')).toBeHidden();
      await openSettings(page);
      await expect(page.locator('input[name="template"][value="modern"]')).toBeEnabled();
      await page.locator('input[name="template"][value="modern"]').check({ force: true });

      await completeInvoice(page);
      await fillCustomer(page, 'Åben Butik; "Ø"');
      await page.locator('#inv-number').fill('2027-001');
      await page.locator('#inv-date').fill('2027-01-15');
      await Promise.all([page.waitForEvent('download'), pdfButton(page).click()]);
      await page.getByRole('button', { name: ui.newInvoice }).click();
      await fillCustomer(page, 'Ærø Café');
      await fillLine(page, 0, { description: 'Kaffe', unitPrice: '1.000,50' });
      await page.locator('#inv-number').fill('2027-002');
      await page.locator('#inv-date').fill('2027-02-01');
      await Promise.all([page.waitForEvent('download'), pdfButton(page).click()]);

      await expect(page.locator('[data-register-csv]')).toBeEnabled();
      const csv = (await downloadVia(page, page.locator('[data-register-csv]'))).toString('utf8');
      const rows = csv.replace(/^﻿/, '').trim().split('\r\n');
      expect(rows[0]).toBe('Fakturanr.;Dato;Kunde;Beløb ekskl. moms;Moms;I alt;Valuta;Type');
      expect(rows[1]).toBe('2027-001;15-01-2027;"Åben Butik; ""Ø""";909,50;202,50;1112,00;DKK;Faktura');
      expect(rows[2]).toMatch(/^2027-002;01-02-2027;Ærø Café;1000,50;250,13;1250,63;DKK;Faktura$/);
      expect(rows[3]).toBe('I alt;;;1910,00;452,63;2362,63;DKK;');
    });
  });
});

test('blokeret IndexedDB: værktøjet virker og siger, at intet gemmes', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', { get: () => undefined }));
  await page.goto(PATH);
  await ready(page);
  await expect(page.getByText(ui.msg.memoryOnly)).toBeVisible();
  await completeInvoice(page);
  await expect(pdfButton(page)).toBeEnabled();
});
