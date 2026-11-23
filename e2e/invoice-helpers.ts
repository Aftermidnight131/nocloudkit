// Fælles hjælpere til fakturatestene (invoice.spec.ts og invoice-lines.spec.ts).
import { type Page } from '@playwright/test';
import { expect } from './fixtures';
import da from '../src/i18n/da.json' with { type: 'json' };

export const ui = da.tools.invoice.ui;
export const PATH = '/da/faktura-generator/';
export const status = (page: Page) => page.locator('[data-status]');
export const pdfButton = (page: Page) => page.getByRole('button', { name: ui.downloadPdf });

export async function ready(page: Page) {
  await expect(page.locator('[data-invoice-tool]')).toHaveAttribute('data-ready', 'true');
}

export async function openSettings(page: Page) {
  const settings = page.locator('[data-settings]');
  if (!(await settings.evaluate((el: HTMLDetailsElement) => el.open))) await settings.locator('summary').click();
}

/** Dine oplysninger står øverst og er foldet sammen, når de er gemt (besked 023). */
export async function openSeller(page: Page) {
  const box = page.locator('[data-seller-box]');
  if (!(await box.evaluate((el: HTMLDetailsElement) => el.open))) await box.locator('summary').click();
}

export async function fillSeller(page: Page) {
  await openSeller(page);
  await openSettings(page);
  await page.locator('#inv-seller-name').fill('Sørensens Blomster ApS');
  await page.locator('#inv-seller-address').fill('Nørregade 12\n8000 Aarhus C');
  await page.locator('#inv-seller-cvr').fill('12345678');
  await page.locator('#inv-reg').fill('1234');
  await page.locator('#inv-account').fill('0001234567');
}

export async function fillCustomer(page: Page, name = 'Café Ærø & Co') {
  await page.locator('#inv-customer-name').fill(name);
  await page.locator('#inv-customer-address').fill('Østergade 1\n1100 København K');
}

export const lineRow = (page: Page, i: number) => page.locator(`#inv-line-${i}-description`).locator('xpath=ancestor::*[@data-line]');

export async function fillLine(page: Page, i: number, l: { description: string; quantity?: string; unit?: string; unitPrice: string; discount?: string; vat?: '25' | '0' }) {
  await page.locator(`#inv-line-${i}-description`).fill(l.description);
  await page.locator(`#inv-line-${i}-quantity`).fill(l.quantity ?? '1');
  if (l.unit !== undefined) await page.locator(`#inv-line-${i}-unit`).fill(l.unit);
  await page.locator(`#inv-line-${i}-unitPrice`).fill(l.unitPrice);
  // På smalle skærme står rabat og moms under "Mere".
  if ((l.discount || l.vat) && !(await page.locator(`#inv-line-${i}-discount`).isVisible())) await lineRow(page, i).getByRole('button', { name: ui.line.more }).click();
  if (l.discount) await page.locator(`#inv-line-${i}-discount`).fill(l.discount);
  if (l.vat) await page.locator(`#inv-line-${i}-vatRate`).selectOption(l.vat);
}

/** Vælger et punkt i linjens ⋯-menu. */
export async function lineAction(page: Page, i: number, name: string) {
  const row = lineRow(page, i);
  await row.locator('summary').click();
  await row.getByRole('button', { name, exact: true }).click();
}

export async function completeInvoice(page: Page) {
  await fillSeller(page);
  await fillCustomer(page);
  await fillLine(page, 0, { description: 'Brudebuket med æøå', quantity: '2', unitPrice: '450,00', discount: '10' });
  await page.getByRole('button', { name: ui.addLine }).click();
  await fillLine(page, 1, { description: 'Levering', unitPrice: '99,50', vat: '0' });
}

export async function pdfText(bytes: Buffer): Promise<string> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, standardFontDataUrl: 'node_modules/pdfjs-dist/standard_fonts/' }).promise;
  const out: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const content = await (await pdf.getPage(i)).getTextContent();
    out.push(content.items.map((it) => ('str' in it ? it.str : '')).join('\n'));
  }
  return out.join('\n');
}

