// Forhåndsvisning af fakturaen/tilbuddet som HTML. Bygges af de samme layoutdata som PDF'en (layout.ts), så teksten
// er den samme. Alt laves med textContent (ingen innerHTML), og stilen ligger i InvoiceTool.astro (klasser `ip-…`).
import type { InvoiceLayout } from './layout';
import type { MissingField } from './validate';

export interface PreviewOptions {
  /** Logo som data-URL, eller tomt. */
  logo: string;
  missing: MissingField[];
  /** "Mangler: {field}" og feltnavnene på sidens sprog. */
  missingText: string;
  missingNames: Record<MissingField, string>;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** Bygger dokumentet. Returnerer roden (`.ip-doc`), der har A4's bredde i punkter (595) og skaleres af kalderen. */
export function renderPreview(lay: InvoiceLayout, o: PreviewOptions): HTMLElement {
  const missing = new Set(o.missing);
  const gap = (field: MissingField) => {
    const g = el('span', 'ip-missing', o.missingText.replace('{field}', o.missingNames[field]));
    g.dataset.previewMissing = field;
    return g;
  };

  const doc = el('div', `ip-doc ip-${lay.template}`);
  doc.lang = lay.lang;
  doc.style.setProperty('--ip-accent', lay.accent);

  // Hoved
  const head = el('div', 'ip-head');
  const brand = el('div', 'ip-brand');
  if (o.logo) {
    const img = el('img', 'ip-logo');
    img.src = o.logo;
    img.alt = '';
    brand.append(img);
  } else if (lay.sellerName.trim()) brand.append(el('span', 'ip-seller-name', lay.sellerName));
  head.append(brand, el('div', 'ip-title', lay.title));
  doc.append(head);

  // Fra / Til / oplysninger
  const parties = el('div', 'ip-parties');
  const block = (heading: string, lines: string[], gaps: MissingField[]) => {
    const b = el('div', 'ip-party');
    b.append(el('div', 'ip-label', heading));
    lines.forEach((l, i) => b.append(el('div', i === 0 ? 'ip-strong' : '', l)));
    for (const g of gaps) if (missing.has(g)) b.append(gap(g));
    return b;
  };
  parties.append(block(lay.labels.seller, lay.sellerLines, ['sellerName', 'sellerAddress', 'sellerCvr']));
  parties.append(block(lay.labels.customer, lay.customerLines, ['customerName', 'customerAddress']));
  const meta = el('dl', 'ip-meta');
  lay.meta.forEach(([k, v], i) => {
    const row = el('div');
    const dd = el('dd', i === 0 ? 'ip-strong' : '', v);
    if (!v && i === 0 && missing.has('number')) dd.replaceChildren(gap('number'));
    if (!v && i === 1 && missing.has('date')) dd.replaceChildren(gap('date'));
    row.append(el('dt', '', k), dd);
    meta.append(row);
  });
  parties.append(meta);
  doc.append(parties);

  // Linjer
  const L = lay.labels;
  const table = el('table', 'ip-lines');
  const thead = el('thead');
  const hr = el('tr');
  const cols: [string, string][] = [
    [L.description, 'ip-desc'],
    [L.quantity, 'ip-num'],
    [L.unit, 'ip-unit'],
    [L.unitPrice, 'ip-num'],
    [L.discount, 'ip-num'],
    [L.vat, 'ip-num'],
    [L.amount, 'ip-num'],
  ];
  for (const [label, cls] of cols) hr.append(el('th', cls, label));
  thead.append(hr);
  const tbody = el('tbody');
  for (const r of lay.rows) {
    const tr = el('tr');
    tr.append(
      el('td', 'ip-desc', r.description),
      el('td', 'ip-num', r.quantity),
      el('td', 'ip-unit', r.unit),
      el('td', 'ip-num', r.unitPrice),
      el('td', 'ip-num', r.discount),
      el('td', 'ip-num', r.vat),
      el('td', 'ip-num', r.amount),
    );
    tbody.append(tr);
  }
  if (!lay.rows.length && missing.has('lines')) {
    const tr = el('tr');
    const td = el('td');
    td.colSpan = cols.length;
    td.append(gap('lines'));
    tr.append(td);
    tbody.append(tr);
  }
  table.append(thead, tbody);
  doc.append(table);

  // Totaler
  const totals = el('dl', 'ip-totals');
  for (const t of lay.totals) {
    const row = el('div', t.bold ? 'ip-grand' : '');
    row.append(el('dt', '', t.label), el('dd', '', t.value));
    totals.append(row);
  }
  doc.append(totals);
  if (lay.exemptText) doc.append(el('p', 'ip-exempt', lay.exemptText));
  else if (missing.has('vatExemptText')) doc.append(gap('vatExemptText'));

  // Betaling og note
  if (lay.payLines.length) {
    const pay = el('div', 'ip-pay');
    pay.append(el('div', 'ip-label', L.payment));
    for (const l of lay.payLines) pay.append(el('div', '', l));
    doc.append(pay);
  }
  if (lay.note) doc.append(el('p', 'ip-note', lay.note));

  doc.append(el('div', 'ip-footer', lay.footer));
  return doc;
}
