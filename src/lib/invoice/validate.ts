// Tjek af de felter, en fuld faktura skal indeholde efter momsbekendtgørelsens § 58, stk. 1, før PDF'en kan hentes.
// Tilbud har ingen lovkrav, men skal have afsender, modtager og mindst én linje for at give mening.
import type { Doc, Settings } from './model';

export type MissingField =
  | 'number'
  | 'date'
  | 'sellerName'
  | 'sellerAddress'
  | 'sellerCvr'
  | 'customerName'
  | 'customerAddress'
  | 'lines'
  | 'lineDescription'
  | 'lineQuantity'
  | 'vatExemptText';

const blank = (s: string) => !s.trim();

export function missingFields(doc: Doc, settings: Settings): MissingField[] {
  const out: MissingField[] = [];
  const invoice = doc.kind === 'invoice';
  if (blank(doc.number)) out.push('number');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(doc.date)) out.push('date');
  if (blank(settings.seller.name)) out.push('sellerName');
  if (invoice && blank(settings.seller.address)) out.push('sellerAddress');
  if (invoice && blank(settings.seller.cvr)) out.push('sellerCvr');
  if (blank(doc.customer.name)) out.push('customerName');
  if (invoice && blank(doc.customer.address)) out.push('customerAddress');
  const lines = doc.lines.filter((l) => !blank(l.description) || l.unitPrice !== 0);
  if (!lines.length) out.push('lines');
  if (lines.some((l) => blank(l.description))) out.push('lineDescription');
  if (lines.some((l) => !(l.quantity > 0))) out.push('lineQuantity');
  if (invoice && !settings.vatRegistered && blank(settings.vatExemptText)) out.push('vatExemptText');
  return out;
}

/** Linjer, der kommer med på dokumentet: tomme rækker (uden tekst og pris) springes over. */
export function usedLines(doc: Doc) {
  return doc.lines.filter((l) => !blank(l.description) || l.unitPrice !== 0);
}
