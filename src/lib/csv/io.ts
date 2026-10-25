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
   * Kun til Excel: tal med "+" eller foranstillet 0 skrives som ="..." for at bevare dem som tekst.
   * Ellers laver Excel +4512345678 om til 4512345678 og 0800 til 800.
   */
  excelText: boolean;
}

const EXCEL_NUMBER_LIKE = /^(\+\d+|0\d+)$/;

export function toCsv(header: string[], rows: string[][], o: ExportOptions): string {
  const data = o.excelText
    ? rows.map((r) => r.map((v) => (EXCEL_NUMBER_LIKE.test(v) ? `="${v}"` : v)))
    : rows;
  const text = Papa.unparse({ fields: header, data }, { delimiter: o.delimiter, newline: '\r\n' });
  return `${o.bom ? '﻿' : ''}${text}\r\n`;
}
