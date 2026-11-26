// Indlæsning og eksport af CSV med papaparse.
import Papa from 'papaparse';

export type Delimiter = ',' | ';' | '\t';
export const DELIMITERS: Delimiter[] = [';', ',', '\t'];

export interface ParsedCsv {
  header: string[];
  rows: string[][];
  delimiter: Delimiter;
}

/** Antal forekomster af hvert tegn i en linje uden for anførselstegn. */
function countOutsideQuotes(line: string, ch: string): number {
  let n = 0;
  let quoted = false;
  for (const c of line) {
    if (c === '"') quoted = !quoted;
    else if (c === ch && !quoted) n++;
  }
  return n;
}

/**
 * Gætter separatoren ud fra de første 20 ikke-tomme linjer: den, der forekommer i flest linjer med samme antal
 * som i første linje. Ved uafgjort vinder semikolon (dansk Excel), så komma, så tab.
 */
export function guessDelimiter(text: string): Delimiter {
  const lines = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 20);
  let best: Delimiter = ';';
  let bestScore = 0;
  for (const d of DELIMITERS) {
    const counts = lines.map((l) => countOutsideQuotes(l, d));
    if (!counts.length || counts[0] === 0) continue;
    const score = counts.filter((c) => c === counts[0]).length;
    if (score > bestScore) {
      best = d;
      bestScore = score;
    }
  }
  return best;
}

/** Læser CSV-tekst. Separatoren gættes blandt ; , og tab, hvis den ikke er givet. */
export function parseCsv(text: string, delimiter: Delimiter | 'auto' = 'auto', hasHeader = true): ParsedCsv {
  const used = delimiter === 'auto' ? guessDelimiter(text) : delimiter;
  const result = Papa.parse<string[]>(text, { delimiter: used, skipEmptyLines: false });
  const data = result.data;
  // papaparse giver en tom sidste række, når filen slutter med linjeskift.
  if (data.length && data[data.length - 1].length === 1 && data[data.length - 1][0] === '') data.pop();
  if (!hasHeader) {
    const width = Math.max(0, ...data.map((r) => r.length));
    return { header: Array.from({ length: width }, (_, i) => `${i + 1}`), rows: data, delimiter: used };
  }
  const [header = [], ...rows] = data;
  return { header, rows, delimiter: used };
}

export interface ExportOptions {
  delimiter: Delimiter;
  /** UTF-8-BOM, så dansk Excel genkender tegnsættet. */
  bom: boolean;
  /**
   * Kun til Excel: celler, som Excel ellers ville fortolke, skrives som tekst med ="…" (se `excelCell`).
   * Gælder også overskrifterne.
   */
  excelText: boolean;
}

/** Excel læser en celle, der starter med et af disse tegn, som en formel (OWASP: CSV Injection). */
const FORMULA_START = /^[=+\-@\t\r]/;
/** Et helt tal i dansk format, fx `12`, `-1.250,00`, `+12` eller `0,5`. Det må gerne forblive et tal. */
const DANISH_NUMBER = /^[+-]?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?$/;
/** Cifre, Excel ellers ville ændre: foranstillet 0 (`0800`) og telefonnumre med + (`+4512345678`). */
const KEEP_AS_TEXT = /^(?:0\d+|\+\d{8,})$/;
/** Excel tillader højst 255 tegn i en tekst inde i en formel; længere tekst deles op og sættes sammen med &. */
const FORMULA_TEXT_MAX = 250;
/** Over denne længde bliver formlen for lang til Excel (grænse 8.192 tegn); så bruges OWASP's '-præfiks i stedet. */
const FORMULA_TOTAL_MAX = 6000;

/** Tekst som en Excel-formel, der kun giver teksten tilbage: ="…" med fordoblede anførselstegn. */
function excelTextFormula(v: string): string {
  if (v.length > FORMULA_TOTAL_MAX) return `'${v}`;
  const parts: string[] = [];
  for (let i = 0; i < v.length; i += FORMULA_TEXT_MAX) parts.push(`"${v.slice(i, i + FORMULA_TEXT_MAX).replace(/"/g, '""')}"`);
  return `=${parts.join('&') || '""'}`;
}

/**
 * Én celle til dansk Excel. Celler, der starter med =, +, -, @, tab eller CR, neutraliseres, så Excel aldrig udfører
 * dem som formler (CSV-injektion) – undtagen hele tal i dansk format, som forbliver tal. Foranstillet 0 og +-numre
 * bevares som tekst.
 */
export function excelCell(v: string): string {
  if (KEEP_AS_TEXT.test(v)) return excelTextFormula(v);
  if (DANISH_NUMBER.test(v)) return v;
  if (FORMULA_START.test(v)) return excelTextFormula(v);
  return v;
}

export function toCsv(header: string[], rows: string[][], o: ExportOptions): string {
  const fields = o.excelText ? header.map(excelCell) : header;
  const data = o.excelText ? rows.map((r) => r.map(excelCell)) : rows;
  const text = Papa.unparse({ fields, data }, { delimiter: o.delimiter, newline: '\r\n' });
  return `${o.bom ? '﻿' : ''}${text}\r\n`;
}
