// Fælles layoutdata for fakturaen/tilbuddet: hvad der står hvor, som færdigformaterede tekster. Både PDF'en (pdf.ts) og
// forhåndsvisningen i browseren (preview.ts) bygges herfra, så de ikke kan glide fra hinanden. Ren logik uden DOM.
import { calcTotals, dueDate, formatAmount, formatDate, formatQuantity, lineNet, type Doc, type DocLang, type Settings, type Template } from './model';
import { DOC_LABELS, type DocLabels } from './labels';
import { usedLines } from './validate';

export interface LayoutRow {
  description: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  discount: string;
  vat: string;
  amount: string;
}

export interface LayoutTotal {
  label: string;
  value: string;
  bold: boolean;
}

export interface InvoiceLayout {
  lang: DocLang;
  template: Template;
  accent: string;
  invoice: boolean;
  labels: DocLabels;
  title: string;
  /** Afsenderens navn (står i hovedet, når der ikke er et logo). */
  sellerName: string;
  sellerLines: string[];
  customerLines: string[];
  /** Nummer, datoer m.m. til højre; den første er fremhævet. */
  meta: [string, string][];
  rows: LayoutRow[];
  totals: LayoutTotal[];
  /** Tekst, når sælger ikke er momsregistreret; ellers tom. */
  exemptText: string;
  /** Betalingslinjer (kun på fakturaer). */
  payLines: string[];
  /** Bemærkning (ubrudt; PDF'en ombryder selv). */
  note: string;
  footer: string;
}

/** Enheden afkortes til 14 tegn i begge visninger, så den passer i kolonnen. */
export const UNIT_MAX = 14;

/** Standardteksten om fakturanummeret står på dokumentets sprog; en egen tekst står, som den er skrevet. */
export function paymentReference(text: string | undefined, lang: DocLang): string {
  const t = (text ?? DOC_LABELS.da.paymentRef).trim();
  return Object.values(DOC_LABELS).some((l) => l.paymentRef === t) ? DOC_LABELS[lang].paymentRef : t;
}

export function buildLayout(doc: Doc, settings: Settings): InvoiceLayout {
  const L = DOC_LABELS[doc.lang];
  const lang = doc.lang;
  const invoice = doc.kind === 'invoice';
  const lines = usedLines(doc);
  const totals = calcTotals(lines, settings.vatRegistered);
  const s = settings.seller;
  const c = doc.customer;
  const nonEmpty = (xs: (string | false | undefined)[]) => xs.filter((x): x is string => !!x && !!x.trim());

  const meta: [string, string][] = [
    [invoice ? L.number.invoice : L.number.quote, doc.number],
    [L.date, /^\d{4}-\d{2}-\d{2}$/.test(doc.date) ? formatDate(doc.date, lang) : ''],
  ];
  if (doc.deliveryDate && doc.deliveryDate !== doc.date) meta.push([L.deliveryDate, formatDate(doc.deliveryDate, lang)]);
  if (/^\d{4}-\d{2}-\d{2}$/.test(doc.date)) meta.push([invoice ? L.dueDate : L.validUntil, formatDate(dueDate(doc.date, settings.payment.termsDays), lang)]);
  if (invoice && doc.fromQuote) meta.push([L.fromQuote, doc.fromQuote]);

  const rows: LayoutRow[] = lines.map((line) => ({
    description: line.description,
    quantity: formatQuantity(line.quantity, lang),
    unit: line.unit.slice(0, UNIT_MAX),
    unitPrice: formatAmount(line.unitPrice, lang),
    discount: line.discount ? `${formatQuantity(line.discount, lang)} %` : '',
    vat: settings.vatRegistered ? `${line.vatRate} %` : '',
    amount: formatAmount(lineNet(line), lang),
  }));

  const totalRows: LayoutTotal[] = [{ label: L.subtotal, value: formatAmount(totals.net, lang), bold: false }];
  if (totals.discount) totalRows.push({ label: L.totalDiscount, value: formatAmount(totals.discount, lang), bold: false });
  if (settings.vatRegistered) {
    for (const g of totals.vatGroups) {
      if (g.rate === 0) totalRows.push({ label: L.vatBase, value: formatAmount(g.base, lang), bold: false });
      else
        totalRows.push({
          label: L.vatLine.replace('{rate}', String(g.rate)).replace('{base}', formatAmount(g.base, lang)),
          value: formatAmount(g.vat, lang),
          bold: false,
        });
    }
  }
  totalRows.push({ label: `${L.total} ${doc.currency}`, value: formatAmount(totals.total, lang), bold: true });

  const p = settings.payment;
  const payLines: string[] = [];
  if (invoice) {
    if (p.regNo || p.accountNo) payLines.push(`${L.regAccount}: ${[p.regNo, p.accountNo].filter(Boolean).join(' ')}`);
    if (p.iban) payLines.push(`${L.iban}: ${p.iban}`);
    if (p.bic) payLines.push(`${L.bic}: ${p.bic}`);
    if (p.mobilePay?.trim()) payLines.push(`${L.mobilePay}: ${p.mobilePay.trim()}`);
    const ref = paymentReference(p.reference, lang);
    if (payLines.length && ref) payLines.push(ref);
    if (p.note) payLines.push(...p.note.split(/\r?\n/));
  }

  return {
    lang,
    template: settings.template,
    accent: settings.accent,
    invoice,
    labels: L,
    title: invoice ? L.invoice : L.quote,
    sellerName: s.name,
    sellerLines: nonEmpty([s.name, ...s.address.split(/\r?\n/), s.cvr && `${L.cvr} ${s.cvr}`, s.email && `${L.email}: ${s.email}`, s.phone && `${L.phone}: ${s.phone}`]),
    customerLines: nonEmpty([c.name, ...c.address.split(/\r?\n/), c.cvr && `${L.customerCvr} ${c.cvr}`, c.email && `${L.email}: ${c.email}`]),
    meta,
    rows,
    totals: totalRows,
    exemptText: settings.vatRegistered ? '' : settings.vatExemptText || L.noVat,
    payLines,
    note: doc.note,
    footer: nonEmpty([s.name, s.cvr && `${L.cvr} ${s.cvr}`]).join(' · '),
  };
}
