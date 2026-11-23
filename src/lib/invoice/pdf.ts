// Faktura/tilbud som tekstbaseret A4-PDF. Indeholder felterne fra momsbekendtgørelsens § 58, stk. 1:
// dato, fortløbende nummer, sælgers CVR/SE, navn og adresse, købers navn og adresse, mængde og art, leveringsdato
// (hvis forskellig), beløb og enhedspris ekskl. moms, rabat, momssats og momsbeløb.
import { A4, PdfPage, buildTextPdf, hexToRgb, wrapText, type PdfImage, type Rgb } from '../pdf-text';
import { deflate as defaultDeflate, type Deflate } from '../pdf';
import type { Doc, Settings } from './model';
import { buildLayout } from './layout';

export interface Logo {
  rgb: Uint8Array;
  width: number;
  height: number;
}

const MARGIN = 50;
const RIGHT = A4.width - MARGIN;
const BOTTOM = A4.height - 60;
const BLACK: Rgb = [0.1, 0.1, 0.1];
const MUTED: Rgb = [0.38, 0.38, 0.38];
const RULE: Rgb = [0.8, 0.8, 0.8];
const WHITE: Rgb = [1, 1, 1];

export function pdfFileName(doc: Doc): string {
  const base = doc.kind === 'invoice' ? (doc.lang === 'da' ? 'faktura' : 'invoice') : doc.lang === 'da' ? 'tilbud' : 'quote';
  return `${base}-${doc.number.trim().replace(/[^\p{L}\p{N}_-]+/gu, '-') || 'udkast'}.pdf`;
}

export async function buildInvoicePdf(doc: Doc, settings: Settings, logo: Logo | null, deflate: Deflate = defaultDeflate): Promise<Uint8Array> {
  const lay = buildLayout(doc, settings);
  const L = lay.labels;
  const template = lay.template;
  const accent = hexToRgb(lay.accent);
  const compact = template === 'compact';
  const size = compact ? 8.5 : 9.5;
  const small = size - 1.5;
  const lh = size * 1.45;
  const pages: PdfPage[] = [];
  let page = new PdfPage();
  pages.push(page);
  let y = MARGIN;

  // --- Hoved: logo eller firmanavn til venstre, titel til højre.
  const title = lay.title;
  if (template === 'modern') {
    page.rect(0, 0, A4.width, 92, accent);
    page.textRight(RIGHT, 34, title, { size: 24, bold: true, color: WHITE });
  } else {
    page.textRight(RIGHT, y, title, { size: compact ? 18 : 24, bold: true, color: template === 'minimal' ? BLACK : accent });
  }
  const images: PdfImage[] = [];
  if (logo) {
    const maxW = 150;
    const maxH = 55;
    const scale = Math.min(maxW / logo.width, maxH / logo.height);
    const w = logo.width * scale;
    const h = logo.height * scale;
    images.push({ name: 'Logo', ...logo });
    page.image('Logo', MARGIN, template === 'modern' ? 18 : y, w, h);
  } else {
    page.text(MARGIN, template === 'modern' ? 34 : y, lay.sellerName, { size: 16, bold: true, color: template === 'modern' ? WHITE : BLACK });
  }
  y = template === 'modern' ? 112 : y + 72;
  if (template === 'classic') page.line(MARGIN, y - 12, RIGHT, y - 12, 1.5, accent);

  // --- Fra / Til og dokumentoplysninger.
  const block = (x: number, top: number, heading: string, lines: string[]) => {
    page.text(x, top, heading, { size: small, bold: true, color: MUTED });
    let t = top + lh;
    for (const [i, l] of lines.entries()) {
      for (const part of wrapText(l, 190, size, i === 0)) {
        page.text(x, t, part, { size, bold: i === 0, color: BLACK });
        t += lh;
      }
    }
    return t;
  };
  const fromBottom = block(MARGIN, y, L.seller, lay.sellerLines);
  const toBottom = block(MARGIN + 210, y, L.customer, lay.customerLines);

  let my = y;
  for (const [i, [k, v]] of lay.meta.entries()) {
    page.text(RIGHT - 120, my, k, { size: small, color: MUTED });
    page.textRight(RIGHT, my, v, { size, bold: i === 0, color: BLACK });
    my += lh;
  }
  y = Math.max(fromBottom, toBottom, my) + 22;

  // --- Linjer. Kolonneoverskrifterne gentages øverst på hver ny side.
  const cols = {
    desc: MARGIN,
    qty: MARGIN + 250,
    unit: MARGIN + 258,
    price: MARGIN + 365,
    disc: MARGIN + 405,
    vat: MARGIN + 440,
    amount: RIGHT,
  };
  const descWidth = 240;
  const header = () => {
    const filled = template === 'classic' || template === 'modern';
    if (filled) page.rect(MARGIN - 4, y - 4, RIGHT - MARGIN + 8, lh + 6, accent);
    const o = { size: small, bold: true, color: filled ? WHITE : MUTED };
    page.text(cols.desc, y, L.description, o);
    page.textRight(cols.qty, y, L.quantity, o);
    page.text(cols.unit, y, L.unit, o);
    page.textRight(cols.price, y, L.unitPrice, o);
    page.textRight(cols.disc, y, L.discount, o);
    page.textRight(cols.vat, y, L.vat, o);
    page.textRight(cols.amount, y, L.amount, o);
    y += lh + 8;
    if (!filled) page.line(MARGIN, y - 5, RIGHT, y - 5, 0.5, RULE);
  };
  const newPage = () => {
    page = new PdfPage();
    pages.push(page);
    y = MARGIN;
    header();
  };
  header();
  for (const row of lay.rows) {
    const desc = wrapText(row.description, descWidth, size);
    if (y + desc.length * lh > BOTTOM) newPage();
    const o = { size, color: BLACK };
    page.textRight(cols.qty, y, row.quantity, o);
    page.text(cols.unit, y, row.unit, o);
    page.textRight(cols.price, y, row.unitPrice, o);
    page.textRight(cols.disc, y, row.discount, o);
    page.textRight(cols.vat, y, row.vat, o);
    page.textRight(cols.amount, y, row.amount, o);
    for (const part of desc) {
      page.text(cols.desc, y, part, o);
      y += lh;
    }
    y += 3;
    page.line(MARGIN, y - 2, RIGHT, y - 2, 0.3, RULE);
  }

  // --- Totaler (højrestillet), altid samlet på den sidste side.
  const exempt = lay.exemptText ? wrapText(lay.exemptText, 300, small) : [];
  if (y + (lay.totals.length + exempt.length + 1) * lh + 10 > BOTTOM) newPage();
  y += 8;
  for (const { label, value, bold } of lay.totals) {
    if (bold) {
      page.line(RIGHT - 230, y - 3, RIGHT, y - 3, 1, template === 'minimal' ? BLACK : accent);
      y += 2;
    }
    page.textRight(RIGHT - 110, y, label, { size, bold, color: BLACK });
    page.textRight(RIGHT, y, value, { size, bold, color: BLACK });
    y += lh;
  }
  for (const part of exempt) {
    page.textRight(RIGHT, y, part, { size: small, color: MUTED });
    y += small * 1.4;
  }

  // --- Betaling og note.
  const payLines = lay.payLines;
  const noteLines = lay.note ? wrapText(lay.note, RIGHT - MARGIN, size) : [];
  const needed = (payLines.length ? payLines.length + 1 : 0) * lh + noteLines.length * lh + 30;
  y += 18;
  if (y + needed > BOTTOM) {
    page = new PdfPage();
    pages.push(page);
    y = MARGIN;
  }
  if (payLines.length) {
    page.text(MARGIN, y, L.payment, { size: small, bold: true, color: MUTED });
    y += lh;
    for (const l of payLines) {
      for (const part of wrapText(l, RIGHT - MARGIN, size)) {
        page.text(MARGIN, y, part, { size, color: BLACK });
        y += lh;
      }
    }
    y += 8;
  }
  for (const part of noteLines) {
    page.text(MARGIN, y, part, { size, color: BLACK });
    y += lh;
  }

  // --- Sidefod: afsender og sidetal.
  for (const [i, pg] of pages.entries()) {
    pg.line(MARGIN, A4.height - 42, RIGHT, A4.height - 42, 0.3, RULE);
    pg.text(MARGIN, A4.height - 36, lay.footer, { size: 7.5, color: MUTED });
    pg.textRight(RIGHT, A4.height - 36, `${L.page} ${i + 1}/${pages.length}`, { size: 7.5, color: MUTED });
  }

  return buildTextPdf(pages, images, { title: `${title} ${doc.number}`, deflate });
}
