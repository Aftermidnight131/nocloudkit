// Besked 032: CSV-injektion i "Hent til dansk Excel" og mulige dubletter med samme telefon.
import { describe, expect, it } from 'vitest';
import { excelCell, parseCsv, toCsv } from '../../src/lib/csv/io';
import { cleanTable, type CleanOptions } from '../../src/lib/csv/clean';

const DANGEROUS = ['=1+1', '+45 61 23 45 6', '@SUM(A1)', '=HYPERLINK("http://x","klik")', '-2+3', '\tx', '\rx'];
/** En formel, der kun består af tekst-literaler sat sammen med &: ="…" eller ="…"&"…". */
const PURE_TEXT_FORMULA = /^="(?:[^"]|"")*"(?:&"(?:[^"]|"")*")*$/;
/** Værdien, en ren tekstformel giver i Excel. */
const textOf = (formula: string) =>
  [...formula.slice(1).matchAll(/"((?:[^"]|"")*)"/g)].map((m) => m[1].replace(/""/g, '"')).join('');

describe('CSV til dansk Excel: ingen formler (OWASP CSV Injection)', () => {
  it('farlige celler i navn, firma og telefon bliver ren tekst, der viser præcis det indtastede', () => {
    const rows = DANGEROUS.map((v) => [v, v, v]);
    const out = toCsv(['Navn', 'Firma', 'Telefon'], rows, { delimiter: ';', bom: true, excelText: true });
    const parsed = parseCsv(out.replace(/^﻿/, ''), ';');
    expect(parsed.rows).toHaveLength(DANGEROUS.length);
    parsed.rows.forEach((row, i) => {
      for (const cell of row) {
        expect(cell, DANGEROUS[i]).toMatch(PURE_TEXT_FORMULA);
        expect(textOf(cell)).toBe(DANGEROUS[i]);
      }
    });
  });

  it('eksempler før og efter', () => {
    expect(excelCell('=1+1')).toBe('="=1+1"');
    expect(excelCell('+45 61 23 45 6')).toBe('="+45 61 23 45 6"');
    expect(excelCell('@SUM(A1)')).toBe('="@SUM(A1)"');
    expect(excelCell('=HYPERLINK("http://x","klik")')).toBe('="=HYPERLINK(""http://x"",""klik"")"');
    // Hele tal i dansk format forbliver tal.
    for (const n of ['-1.250,00', '+12', '12.500,00', '-3', '0,5', '1250']) expect(excelCell(n)).toBe(n);
    // Almindelig tekst og datoer røres ikke.
    for (const v of ['Søren', '03-11-2026', 'a=b', 'Hansen & Co; afd. Nord']) expect(excelCell(v)).toBe(v);
    // Foranstillet 0 og telefonnumre med + bevares som tekst (som før).
    expect(excelCell('0800')).toBe('="0800"');
    expect(excelCell('+4520123456')).toBe('="+4520123456"');
  });

  it('lange celler deles i bidder under Excels grænse på 255 tegn pr. tekst', () => {
    const long = `=${'x'.repeat(600)}`;
    const cell = excelCell(long);
    expect(cell).toMatch(PURE_TEXT_FORMULA);
    expect(textOf(cell)).toBe(long);
    for (const m of cell.matchAll(/"((?:[^"]|"")*)"/g)) expect(m[1].length).toBeLessThanOrEqual(255);
  });

  it('overskrifter neutraliseres også', () => {
    const out = toCsv(['=cmd'], [['a']], { delimiter: ';', bom: false, excelText: true });
    expect(out.split('\r\n')[0]).toBe('"=""=cmd"""');
  });

  it('standard-CSV forbliver rå', () => {
    const out = toCsv(['Navn'], [['=1+1'], ['@SUM(A1)']], { delimiter: ',', bom: false, excelText: false });
    expect(out).toBe('Navn\r\n=1+1\r\n@SUM(A1)\r\n');
  });
});

describe('CSV-rensning: mulig dublet med samme telefon', () => {
  const opts: CleanOptions = {
    trim: true,
    removeEmpty: true,
    dedupeColumns: [1],
    roles: { email: 1, phone: 2, cvr: null, postal: null },
    normalizeEmail: true,
    normalizePhone: true,
    checkCvr: false,
    checkPostal: false,
  };

  it('samme telefon, forskellig e-mail: begge rækker markeres og beholdes', () => {
    const r = cleanTable(['Navn', 'E-mail', 'Telefon'], [
      ['Anne Kjær', 'anne@eksempel.dk', '22 33 44 55'],
      ['Bo', 'bo@eksempel.dk', '11223344'],
      ['  Anne Kjær  ', 'anne.kjaer@eksempel.dk', '+4522334455'],
    ], opts);
    expect(r.rows).toHaveLength(3);
    expect(r.issues.map((i) => i.includes('possibleDuplicate'))).toEqual([true, false, true]);
    expect(r.stats.possibleDuplicates).toBe(2);
  });

  it('en sikker dublet fjernes og markerer ikke den tilbageværende række', () => {
    const r = cleanTable(['Navn', 'E-mail', 'Telefon'], [
      ['Mette', 'mette@eksempel.dk', '20123456'],
      ['Mette', 'Mette@Eksempel.dk ', '+45 20 12 34 56'],
    ], opts);
    expect(r.rows).toHaveLength(1);
    expect(r.issues[0]).toEqual([]);
    expect(r.stats.possibleDuplicates).toBe(0);
  });

  it('ulæselige numre giver ingen mulig dublet', () => {
    const r = cleanTable(['Navn', 'E-mail', 'Telefon'], [
      ['A', 'a@eksempel.dk', '1234'],
      ['B', 'b@eksempel.dk', '1234'],
    ], opts);
    expect(r.issues.every((i) => !i.includes('possibleDuplicate'))).toBe(true);
  });
});
