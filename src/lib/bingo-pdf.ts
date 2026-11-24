// PDF med bankoplader og ord-bingo i A4, bygget med den fælles tekst-PDF-skriver (src/lib/pdf-text.ts): teksten kan
// markeres og søges i. Skærelinjer stiplet mellem pladerne; valgfri overskrift på hver plade.
import { A4, PdfPage, buildTextPdf, textWidth, wrapText, type Rgb } from './pdf-text';
import { deflate as defaultDeflate, type Deflate } from './pdf';
import { BINGO_LETTERS, type Card } from './bingo';
import { FREE, type WordCard } from './word-bingo';

const MARGIN = 28;
const GRAY: Rgb = [0.45, 0.45, 0.45];
const LIGHT: Rgb = [0.93, 0.93, 0.93];

export interface BingoPdfLabels {
  /** Tekst før id'et, fx "Plade". */
  card: string;
  /** Den fri midte, fx "FRI". */
  free: string;
  /** Overskrift på opråberlisten (ord-bingo). */
  callerList: string;
}

export interface BingoPdfOptions {
  heading: string;
  /** Plader pr. side (banko altid 3). */
  perPage: 2 | 3 | 4;
  title: string;
  labels: BingoPdfLabels;
  /** Lille kildelinje nederst på pladesiderne (besked 027); udelades, når den er slået fra. */
  footer?: string;
  deflate?: Deflate;
}

/** Pladernes pladser på en side: [x, top, bredde, højde]. */
function slots(perPage: 2 | 3 | 4): [number, number, number, number][] {
  const w = A4.width - 2 * MARGIN;
  const h = A4.height - 2 * MARGIN;
  if (perPage === 4) {
    const cw = w / 2;
    const ch = h / 2;
    return [0, 1, 2, 3].map((i) => [MARGIN + (i % 2) * cw, MARGIN + Math.floor(i / 2) * ch, cw, ch]);
  }
  const ch = h / perPage;
  return Array.from({ length: perPage }, (_, i) => [MARGIN, MARGIN + i * ch, w, ch]);
}

/** Stiplede skærelinjer mellem pladserne. */
function cutLines(page: PdfPage, perPage: 2 | 3 | 4) {
  const w = A4.width - 2 * MARGIN;
  const h = A4.height - 2 * MARGIN;
  if (perPage === 4) {
    page.dashedLine(MARGIN, MARGIN + h / 2, MARGIN + w, MARGIN + h / 2);
    page.dashedLine(MARGIN + w / 2, MARGIN, MARGIN + w / 2, MARGIN + h);
    return;
  }
  for (let i = 1; i < perPage; i++) page.dashedLine(MARGIN, MARGIN + (i * h) / perPage, MARGIN + w, MARGIN + (i * h) / perPage);
}

/** Overskrift og id øverst i en plads. Returnerer, hvor gitteret kan begynde. */
function cardHeader(page: PdfPage, x: number, top: number, w: number, heading: string, id: string, labels: BingoPdfLabels, size: number): number {
  const pad = 10;
  const idText = `${labels.card} ${id}`;
  page.textRight(x + w - pad, top + pad, idText, { size: size * 0.8, color: GRAY });
  if (heading) {
    const max = w - 2 * pad - textWidth(idText, size * 0.8) - 12;
    page.text(x + pad, top + pad, wrapText(heading, max, size, true)[0] ?? '', { size, bold: true });
  }
  return top + pad + size * 1.6;
}

/** Tekst centreret i en celle; skrifttypen gøres mindre, til alle linjer passer. */
function cellText(page: PdfPage, x: number, top: number, w: number, h: number, text: string, maxSize: number, bold = false) {
  let size = maxSize;
  let lines = wrapText(text, w - 6, size, bold);
  while (size > 6 && (lines.length * size * 1.15 > h - 4 || lines.some((l) => textWidth(l, size, bold) > w - 6))) {
    size -= 0.5;
    lines = wrapText(text, w - 6, size, bold);
  }
  const blockTop = top + (h - lines.length * size * 1.15) / 2;
  lines.forEach((line, i) => {
    page.text(x + (w - textWidth(line, size, bold)) / 2, blockTop + i * size * 1.15, line, { size, bold });
  });
}

function bankoCard(page: PdfPage, card: Card, slot: [number, number, number, number], o: BingoPdfOptions) {
  const [x, top, w, h] = slot;
  const gridTop = cardHeader(page, x, top, w, o.heading, card.id, o.labels, 14);
  const pad = 10;
  const cell = Math.min((w - 2 * pad) / 9, (top + h - pad - gridTop) / 3);
  const gx = x + (w - 9 * cell) / 2;
  card.rows.forEach((row, r) =>
    row.forEach((n, c) => {
      const cx = gx + c * cell;
      const cy = gridTop + r * cell;
      if (n === null) page.rect(cx, cy, cell, cell, LIGHT);
      else cellText(page, cx, cy, cell, cell, String(n), cell * 0.45, true);
      page.strokeRect(cx, cy, cell, cell, 0.75);
    }),
  );
}

function squareCard(page: PdfPage, id: string, cells: string[][], header: readonly string[] | null, slot: [number, number, number, number], o: BingoPdfOptions, bold: boolean) {
  const [x, top, w, h] = slot;
  const small = o.perPage === 4;
  let gridTop = cardHeader(page, x, top, w, o.heading, id, o.labels, small ? 11 : 14);
  const size = cells.length;
  const pad = 10;
  const headerH = header ? (small ? 22 : 30) : 0;
  const cell = Math.min((w - 2 * pad) / size, (top + h - pad - gridTop - headerH) / size);
  const gx = x + (w - size * cell) / 2;
  if (header) {
    header.forEach((letter, c) => cellText(page, gx + c * cell, gridTop, cell, headerH, letter, headerH * 0.75, true));
    gridTop += headerH;
  }
  cells.forEach((row, r) =>
    row.forEach((text, c) => {
      const cx = gx + c * cell;
      const cy = gridTop + r * cell;
      if (text === FREE) {
        page.rect(cx, cy, cell, cell, LIGHT);
        cellText(page, cx, cy, cell, cell, o.labels.free, cell * 0.22, true);
      } else cellText(page, cx, cy, cell, cell, text, Math.min(cell * (bold ? 0.4 : 0.22), small ? 12 : 16), bold);
      page.strokeRect(cx, cy, cell, cell, 0.75);
    }),
  );
}

async function build(pages: PdfPage[], o: BingoPdfOptions) {
  return buildTextPdf(pages, [], { title: o.title, deflate: o.deflate ?? defaultDeflate });
}

/** Kildelinjen centreret i den nederste margen (under skærelinjerne). */
function footerLine(page: PdfPage, text: string) {
  const size = 7;
  page.text((A4.width - textWidth(text, size)) / 2, A4.height - MARGIN + 9, text, { size, color: GRAY });
}

function paginate<T>(
  items: readonly T[],
  perPage: 2 | 3 | 4,
  draw: (page: PdfPage, item: T, slot: [number, number, number, number]) => void,
  footer?: string,
): PdfPage[] {
  const pages: PdfPage[] = [];
  const places = slots(perPage);
  for (let i = 0; i < items.length; i += perPage) {
    const page = new PdfPage();
    items.slice(i, i + perPage).forEach((item, j) => draw(page, item, places[j]));
    cutLines(page, perPage);
    if (footer) footerLine(page, footer);
    pages.push(page);
  }
  return pages;
}

/** Bankoplader (3 pr. side) eller bingo 75 (2 eller 4 pr. side). */
export function buildBingoPdf(cards: readonly Card[], o: BingoPdfOptions): Promise<Uint8Array> {
  const perPage = cards[0]?.kind === 'banko' ? 3 : o.perPage === 4 ? 4 : 2;
  const pages = paginate(cards, perPage, (page, card, slot) => {
    if (card.kind === 'banko') bankoCard(page, card, slot, o);
    else {
      const cells = card.rows.map((row) => row.map((n) => (n === null ? FREE : String(n))));
      squareCard(page, card.id, cells, BINGO_LETTERS, slot, { ...o, perPage }, true);
    }
  }, o.footer);
  return build(pages, o);
}

/** Ord-bingo (2 eller 4 pr. side) og til sidst en opråberliste med alle ord. */
export function buildWordBingoPdf(cards: readonly WordCard[], words: readonly string[], o: BingoPdfOptions): Promise<Uint8Array> {
  const perPage = o.perPage === 4 ? 4 : 2;
  const pages = paginate(cards, perPage, (page, card, slot) => squareCard(page, card.id, card.cells, null, slot, { ...o, perPage }, false), o.footer);
  // Opråberliste: ordene i alfabetisk rækkefølge i to kolonner, så læreren kan sætte kryds.
  const list = [...new Set(words)].sort((a, b) => a.localeCompare(b, 'da'));
  const perColumn = 45;
  for (let i = 0; i < list.length; i += perColumn * 2) {
    const page = new PdfPage();
    page.text(MARGIN, MARGIN, o.heading ? `${o.labels.callerList} – ${o.heading}` : o.labels.callerList, { size: 16, bold: true });
    list.slice(i, i + perColumn * 2).forEach((word, j) => {
      const col = Math.floor(j / perColumn);
      const x = MARGIN + col * ((A4.width - 2 * MARGIN) / 2);
      const top = MARGIN + 34 + (j % perColumn) * 16;
      page.strokeRect(x, top + 1, 9, 9, 0.5);
      page.text(x + 16, top, wrapText(word, (A4.width - 2 * MARGIN) / 2 - 24, 11)[0] ?? '', { size: 11 });
    });
    pages.push(page);
  }
  return build(pages, o);
}
