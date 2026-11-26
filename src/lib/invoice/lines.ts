// Hurtig indtastning af linjer: standardværdier for nye linjer, enhedsforslag og indsætning fra regneark. Ren logik.
import { VAT_RATES, emptyLine, parseAmount, parseDecimal, type DocLang, type Line, type VatRate } from './model';

/** Forslag til enheder (fri tekst er stadig tilladt). */
export const UNITS: Record<DocLang, string[]> = {
  da: ['stk.', 'pk.', 'palle', 'm', 'm²', 'm³', 'kg', 'l', 'timer', 'km', 'sæt'],
  en: ['pcs', 'pk', 'pallet', 'm', 'm²', 'm³', 'kg', 'l', 'hours', 'km', 'set'],
};

export const DEFAULT_UNIT: Record<DocLang, string> = { da: 'stk.', en: 'pcs' };

/**
 * Ny linje: antal 1, standardenheden ("stk.") og momsen fra den forrige linje (ellers 25 %). Enheden arves ikke: et
 * årsabonnement under en linje med "timer" skal ikke stå i timer (besked 032).
 */
export function nextLine(prev: Line | undefined, lang: DocLang): Line {
  return { ...emptyLine(), unit: DEFAULT_UNIT[lang], vatRate: prev ? prev.vatRate : 25 };
}

/** En linje er tom, når den hverken har tekst eller pris (den kommer ikke med på dokumentet). */
export const isBlankLine = (l: Line) => !l.description.trim() && l.unitPrice === 0;

export interface SheetRow {
  /** Rækkens nummer i det indsatte (1 = første). */
  row: number;
  line: Line | null;
  error: '' | 'description' | 'quantity' | 'price' | 'vat';
}

/** Deler tabulator-separeret tekst fra Excel/Google Sheets i rækker og celler. Celler i anførselstegn må indeholde linjeskift. */
export function splitSheet(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/\r\n?/g, '\n');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === '\t') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim()));
}

function parseVat(input: string): VatRate | null {
  const v = parseDecimal(input.replace(/%/g, ''));
  return v !== null && (VAT_RATES as readonly number[]).includes(v) ? (v as VatRate) : null;
}

/**
 * Fortolker rækker kopieret fra et regneark: beskrivelse, antal, enhed, pris[, moms]. Danske decimaler (1.234,50) og
 * engelske (1,234.50) forstås. En første række uden tal i antal- og priskolonnen springes over som overskrift.
 */
export function parseSheet(text: string, lang: DocLang, prev?: Line): SheetRow[] {
  const rows = splitSheet(text);
  const out: SheetRow[] = [];
  let last = prev;
  rows.forEach((cells, i) => {
    const [desc = '', qty = '', unit = '', price = '', vat = ''] = cells.map((c) => c.trim());
    if (i === 0 && (qty || price) && parseDecimal(qty) === null && parseAmount(price) === null) return;
    const base = nextLine(last, lang);
    const line: Line = { ...base, description: desc, unit: unit || base.unit };
    let error: SheetRow['error'] = '';
    const q = qty ? parseDecimal(qty) : 1;
    const p = price ? parseAmount(price) : 0;
    const r = vat ? parseVat(vat) : base.vatRate;
    if (!desc) error = 'description';
    else if (q === null || q <= 0) error = 'quantity';
    else if (p === null || p < 0) error = 'price';
    else if (r === null) error = 'vat';
    if (!error) {
      line.quantity = q!;
      line.unitPrice = p!;
      line.vatRate = r!;
      last = line;
    }
    out.push({ row: i + 1, line: error ? null : line, error });
  });
  return out;
}
