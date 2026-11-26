import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  EMPTY_PARTY,
  calcTotals,
  dueDate,
  formatAmount,
  lineNet,
  parseAmount,
  parseDecimal,
  registerEntry,
  roundOre,
  type Doc,
  type Line,
  type Settings,
} from '../../src/lib/invoice/model';
import { isDuplicate, nextNumber } from '../../src/lib/invoice/numbering';
import { missingFields } from '../../src/lib/invoice/validate';
import { BackupError, buildBackup, parseBackup, registerCsv, type InvoiceData } from '../../src/lib/invoice/backup';
import { buildInvoicePdf, pdfFileName } from '../../src/lib/invoice/pdf';
import { buildLayout } from '../../src/lib/invoice/layout';
import { nextLine, parseSheet, splitSheet } from '../../src/lib/invoice/lines';
import { textWidth, wrapText } from '../../src/lib/pdf-text';
import { FREE_LIMITS, PRO_SALE_ACTIVE, canSaveMore, isPro, isSaleActive, setProForTests } from '../../src/lib/pro';

const line = (o: Partial<Line>): Line => ({ description: 'Ydelse', quantity: 1, unit: 'stk.', unitPrice: 10000, discount: 0, vatRate: 25, ...o });

const settings: Settings = {
  ...DEFAULT_SETTINGS,
  seller: { name: 'Sørensens Blomster ApS', address: 'Nørregade 12\n8000 Aarhus C', cvr: '12345678', email: 'mette@eksempel.dk', phone: '+45 33 12 34 56' },
  payment: { ...DEFAULT_SETTINGS.payment, regNo: '1234', accountNo: '0001234567', iban: 'DK5000400440116243', bic: 'NDEADKKK', termsDays: 8, note: '' },
};

const doc = (o: Partial<Doc> = {}): Doc => ({
  id: 'd1',
  kind: 'invoice',
  number: '2027-001',
  date: '2027-01-15',
  deliveryDate: '2027-01-10',
  customer: { ...EMPTY_PARTY, name: 'Café Ærø & Co', address: 'Østergade 1\n1100 København K', cvr: '87654321' },
  lines: [line({ description: 'Brudebuket med æøå', quantity: 2, unitPrice: 45000, discount: 10 }), line({ description: 'Levering', unitPrice: 9950, vatRate: 0 })],
  currency: 'DKK',
  lang: 'da',
  note: '',
  fromQuote: '',
  ...o,
});

describe('moms og afrunding', () => {
  it('linjebeløb med rabat afrundes til hele øre (halve væk fra nul)', () => {
    expect(lineNet(line({ quantity: 3, unitPrice: 333, discount: 0 }))).toBe(999);
    expect(lineNet(line({ quantity: 1, unitPrice: 1001, discount: 50 }))).toBe(501); // 500,5 øre → 501
    expect(lineNet(line({ quantity: 0.25, unitPrice: 75000 }))).toBe(18750);
    expect(roundOre(-2.5)).toBe(-3);
  });

  it('moms beregnes pr. sats af summen, blandede linjer med og uden moms', () => {
    const t = calcTotals([
      line({ quantity: 2, unitPrice: 45000, discount: 10 }), // 810,00
      line({ unitPrice: 9950, vatRate: 0 }), // 99,50 momsfrit
      line({ quantity: 3, unitPrice: 333 }), // 9,99
    ]);
    expect(t.net).toBe(81000 + 9950 + 999);
    expect(t.discount).toBe(9000);
    expect(t.vatGroups).toEqual([
      { rate: 25, base: 81999, vat: 20500 }, // 204,9975 → 205,00
      { rate: 0, base: 9950, vat: 0 },
    ]);
    expect(t.vat).toBe(20500);
    expect(t.total).toBe(81000 + 9950 + 999 + 20500);
  });

  it('uden momsregistrering er momsen 0 på alle linjer', () => {
    const t = calcTotals([line({ unitPrice: 10000 })], false);
    expect(t.vat).toBe(0);
    expect(t.total).toBe(10000);
  });

  it('læser beløb skrevet på dansk og engelsk', () => {
    expect(parseAmount('1.234,50')).toBe(123450);
    expect(parseAmount('1234,5')).toBe(123450);
    expect(parseAmount('1,234.50')).toBe(123450);
    expect(parseAmount('1234')).toBe(123400);
    expect(parseAmount('12 500 kr.')).toBe(1250000);
    expect(parseDecimal('0,25')).toBe(0.25);
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('12,')).toBeNull();
    expect(formatAmount(123450, 'da')).toBe('1.234,50');
    expect(formatAmount(123450, 'en')).toBe('1,234.50');
    expect(dueDate('2027-01-28', 8)).toBe('2027-02-05');
  });
});

describe('nummerserie', () => {
  const n = { prefix: '', yearPrefix: true, start: 1, digits: 3 };
  it('fortløbende med årstal som præfiks; nyt år starter forfra', () => {
    expect(nextNumber(n, [], '2027-01-02')).toBe('2027-001');
    expect(nextNumber(n, ['2027-001', '2027-002', '2026-014'], '2027-03-01')).toBe('2027-003');
    expect(nextNumber(n, ['2027-001', '2027-041'], '2028-01-03')).toBe('2028-001');
  });
  it('fast præfiks og startnummer', () => {
    const m = { prefix: 'F', yearPrefix: false, start: 1000, digits: 1 };
    expect(nextNumber(m, [], '2027-01-01')).toBe('F1000');
    expect(nextNumber(m, ['F1000', 'F1001', 'X5000'], '2027-01-01')).toBe('F1002');
  });
  it('advarer ved dublet', () => {
    expect(isDuplicate(' 2027-001 ', ['2027-001'])).toBe(true);
    expect(isDuplicate('2027-002', ['2027-001'])).toBe(false);
  });
});

describe('§ 58-felter', () => {
  it('en komplet faktura mangler intet', () => {
    expect(missingFields(doc(), settings)).toEqual([]);
  });
  it('fortæller, hvad der mangler', () => {
    const d = doc({ number: '', customer: { ...EMPTY_PARTY, name: 'X' }, lines: [line({ description: '' })] });
    expect(missingFields(d, { ...DEFAULT_SETTINGS, vatRegistered: false })).toEqual([
      'number',
      'sellerName',
      'sellerAddress',
      'sellerCvr',
      'customerAddress',
      'lineDescription',
      'vatExemptText',
    ]);
    expect(missingFields(doc({ lines: [] }), settings)).toEqual(['lines']);
  });
  it('tilbud kræver ikke CVR og adresser', () => {
    const d = doc({ kind: 'quote', customer: { ...EMPTY_PARTY, name: 'X' } });
    expect(missingFields(d, { ...settings, seller: { ...settings.seller, cvr: '', address: '' } })).toEqual([]);
  });
});

describe('backup', () => {
  const data: InvoiceData = {
    settings,
    customers: [1, 2, 3, 4, 5].map((i) => ({ ...EMPTY_PARTY, id: `c${i}`, name: `Kunde ${i} æøå` })),
    products: [{ id: 'p1', description: 'Buket', unit: 'stk.', unitPrice: 45000, vatRate: 25 }],
    docs: [doc()],
    register: [registerEntry(doc(), true)],
  };
  it('eksport → import giver identisk indhold (også over gratis-grænsen)', () => {
    expect(parseBackup(buildBackup(data))).toEqual(data);
    expect(parseBackup(buildBackup(data)).customers).toHaveLength(5);
  });
  it('afviser filer, der ikke er en fakturabackup', () => {
    expect(() => parseBackup('ikke json')).toThrow(BackupError);
    expect(() => parseBackup('{"format":"andet"}')).toThrow(BackupError);
    expect(() => parseBackup(JSON.stringify({ format: 'offsky-faktura', version: 99 }))).toThrow(BackupError);
    expect(() => parseBackup(JSON.stringify({ format: 'offsky-faktura', version: 1, customers: [{ name: 'uden id' }] }))).toThrow(BackupError);
  });
  it('ældre backup uden nye indstillinger får standardværdier', () => {
    const d = parseBackup(JSON.stringify({ format: 'offsky-faktura', version: 1, settings: { seller: { name: 'A' } } }));
    expect(d.settings.seller.name).toBe('A');
    expect(d.settings.numbering).toEqual(DEFAULT_SETTINGS.numbering);
    expect(d.customers).toEqual([]);
  });
  it('tager stadig imod formatnavnet fra før navneskiftet (nocloudkit-faktura)', () => {
    const d = parseBackup(JSON.stringify({ format: 'nocloudkit-faktura', version: 1, settings: { seller: { name: 'A' } } }));
    expect(d.settings.seller.name).toBe('A');
    expect(JSON.parse(buildBackup(d)).format).toBe('offsky-faktura');
  });
});

describe('CSV-oversigt over udstedte fakturaer', () => {
  it('kolonner, danske decimaler og datoer, æøå, sortering og totaler', () => {
    const entries = [
      { docId: 'b', number: '2027-002', date: '2027-02-01', customer: 'Ærø "Café"; Øst', net: 100050, vat: 25013, total: 125063, currency: 'DKK' as const, kind: 'invoice' as const },
      { docId: 'a', number: '2027-001', date: '2027-01-15', customer: 'Åben Butik', net: 90950, vat: 20250, total: 111200, currency: 'DKK' as const, kind: 'invoice' as const },
      { docId: 'c', number: '2027-003', date: '2027-02-02', customer: 'GmbH', net: 10000, vat: 2500, total: 12500, currency: 'EUR' as const, kind: 'invoice' as const },
    ];
    const csv = registerCsv(entries, 'da');
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv.slice(1).split('\r\n')).toEqual([
      'Fakturanr.;Dato;Kunde;Beløb ekskl. moms;Moms;I alt;Valuta;Type',
      '2027-001;15-01-2027;Åben Butik;909,50;202,50;1112,00;DKK;Faktura',
      '2027-002;01-02-2027;"Ærø ""Café""; Øst";1000,50;250,13;1250,63;DKK;Faktura',
      '2027-003;02-02-2027;GmbH;100,00;25,00;125,00;EUR;Faktura',
      'I alt;;;1910,00;452,63;2362,63;DKK;',
      'I alt;;;100,00;25,00;125,00;EUR;',
      '',
    ]);
    expect(registerCsv(entries.slice(0, 1), 'en').split('\r\n')[1]).toBe('2027-002,01-02-2027,"Ærø ""Café""; Øst",1000.50,250.13,1250.63,DKK,Invoice');
  });
});

describe('Pro-grænse', () => {
  afterEach(() => setProForTests(null));
  it('salget er ikke aktivt: ingen grænser og ingen Pro', () => {
    expect(PRO_SALE_ACTIVE).toBe(false);
    expect(isSaleActive()).toBe(false);
    expect(isPro()).toBe(false);
    expect(canSaveMore('customers', 300)).toBe(true);
    expect(canSaveMore('products', 300)).toBe(true);
  });
  it('med aktivt salg: gratis 3 kunder og 5 produkter; Pro: ingen grænse', () => {
    setProForTests({ saleActive: true, pro: false });
    expect(isPro()).toBe(false);
    expect(FREE_LIMITS).toEqual({ customers: 3, products: 5, classes: 3 });
    expect(canSaveMore('customers', 2)).toBe(true);
    expect(canSaveMore('customers', 3)).toBe(false);
    expect(canSaveMore('products', 4)).toBe(true);
    expect(canSaveMore('products', 5)).toBe(false);
    setProForTests({ saleActive: true, pro: true });
    expect(canSaveMore('customers', 300)).toBe(true);
    expect(canSaveMore('products', 300)).toBe(true);
  });
  it('en licens uden aktivt salg giver ikke Pro', () => {
    setProForTests({ saleActive: false, pro: true });
    expect(isPro()).toBe(false);
  });
});

/** Udtrækker al tekst fra en PDF med pdf.js (samme motor som Firefox), side for side. */
async function pdfText(bytes: Uint8Array): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdf = await pdfjs.getDocument({ data: bytes, isEvalSupported: false, standardFontDataUrl: 'node_modules/pdfjs-dist/standard_fonts/' }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const content = await (await pdf.getPage(i)).getTextContent();
    pages.push(content.items.map((it) => ('str' in it ? it.str : '')).join('\n'));
  }
  return pages;
}

describe('PDF', { timeout: 30_000 }, () => {
  it('teksten kan udtrækkes, og alle § 58-felter står i den', async () => {
    const d = doc();
    const text = (await pdfText(await buildInvoicePdf(d, settings, null))).join('\n');
    for (const needle of [
      'Faktura',
      '2027-001', // fortløbende nummer
      '15-01-2027', // fakturadato
      'Leveringsdato',
      '10-01-2027', // leveringsdato (afviger)
      'Sørensens Blomster ApS', // sælgers navn
      'Nørregade 12', // sælgers adresse
      'CVR/SE-nr. 12345678', // sælgers CVR
      'Café Ærø & Co', // købers navn
      'Østergade 1', // købers adresse
      'Brudebuket med æøå', // art
      '2', // mængde
      '450,00', // enhedspris ekskl. moms
      '10 %', // rabat
      '810,00', // beløb ekskl. moms
      'Moms 25 % af 810,00', // momssats
      '202,50', // momsbeløb
      'Momsfrit beløb',
      'I alt DKK',
      '1.112,00',
      'DK5000400440116243',
    ])
      expect(text, needle).toContain(needle);
    expect(pdfFileName(d)).toBe('faktura-2027-001.pdf');
  });

  it('engelsk dokument, ikke momsregistreret, tilbud og mange linjer på flere sider', async () => {
    const lines = Array.from({ length: 70 }, (_, i) => line({ description: `Linje ${i + 1} med en ret lang beskrivelse, der skal brydes over flere linjer i tabellen`, unitPrice: 1000 }));
    const d = doc({ lang: 'en', kind: 'quote', lines, currency: 'EUR' });
    const pages = await pdfText(await buildInvoicePdf(d, { ...settings, vatRegistered: false, vatExemptText: 'Not VAT registered' }, null));
    expect(pages.length).toBeGreaterThan(1);
    const all = pages.join('\n');
    expect(all).toContain('Quote');
    expect(all).toContain('Linje 70');
    expect(all).toContain('Not VAT registered');
    expect(all).not.toContain('VAT 25%');
    expect(all).toContain(`Page ${pages.length}/${pages.length}`);
    // Kolonneoverskrifterne gentages på hver side.
    for (const p of pages.slice(0, -1)) expect(p).toContain('Description');
    expect(pdfFileName(d)).toBe('quote-2027-001.pdf');
  });

  it('logo kommer med som billede, og skabelonerne kan alle bygges', async () => {
    const logo = { rgb: new Uint8Array(4 * 2 * 3).fill(200), width: 4, height: 2 };
    for (const template of ['classic', 'minimal', 'modern', 'compact'] as const) {
      const bytes = await buildInvoicePdf(doc(), { ...settings, template }, logo);
      expect(new TextDecoder('latin1').decode(bytes)).toContain('/Subtype /Image /Width 4 /Height 2');
      expect((await pdfText(bytes)).join('\n')).toContain('2027-001');
    }
  });

  it('tekstbredder og ombrydning', () => {
    expect(textWidth('0', 10)).toBeCloseTo(5.56);
    expect(textWidth('æ', 10)).toBeCloseTo(8.89);
    expect(wrapText('en to tre fire', textWidth('en to', 10), 10)).toEqual(['en to', 'tre', 'fire']);
    expect(wrapText('a\nb', 100, 10)).toEqual(['a', 'b']);
  });
});

describe('PDF med mange linjer', { timeout: 30_000 }, () => {
  it('100 linjer bryder over flere sider med gentagne kolonneoverskrifter; totaler kun på sidste side', async () => {
    const d = doc({ lines: Array.from({ length: 100 }, (_, i) => line({ description: `Vare nummer ${i + 1} med en lidt længere beskrivelse`, unitPrice: 1000 })) });
    const pages = await pdfText(await buildInvoicePdf(d, settings, null));
    expect(pages.length).toBeGreaterThanOrEqual(3);
    for (const [i, p] of pages.entries()) {
      expect(p, `side ${i + 1}`).toContain('Beskrivelse');
      expect(p).toContain(`Side ${i + 1}/${pages.length}`);
    }
    const last = pages.length - 1;
    for (const [i, p] of pages.entries()) expect(p.includes('I alt DKK'), `side ${i + 1}`).toBe(i === last);
    expect(pages[last]).toContain('1.250,00');
    // Alle 100 linjer kommer med, i rækkefølge.
    const all = pages.join('\n');
    expect(all.indexOf('Vare nummer 1 ')).toBeLessThan(all.indexOf('Vare nummer 100 '));
    for (const n of [1, 37, 100]) expect(all).toContain(`Vare nummer ${n} `);
  });
});

describe('linjer: standardværdier og indsætning fra regneark', () => {
  it('ny linje: antal 1, enhed og moms som forrige, ellers stk./pcs og 25 %', () => {
    expect(nextLine(undefined, 'da')).toMatchObject({ quantity: 1, unit: 'stk.', vatRate: 25, description: '', unitPrice: 0 });
    expect(nextLine(undefined, 'en').unit).toBe('pcs');
    // Enheden arves ikke, momsen gør (besked 032).
    expect(nextLine(line({ unit: 'timer', vatRate: 0 }), 'da')).toMatchObject({ unit: 'stk.', vatRate: 0, quantity: 1 });
    expect(nextLine(line({ unit: 'hours' }), 'en').unit).toBe('pcs');
    expect(nextLine(line({ unit: ' ' }), 'da').unit).toBe('stk.');
  });

  it('forstår danske og engelske decimaler, overskrifter, moms og fejl', () => {
    const rows = parseSheet('Beskrivelse\tAntal\tEnhed\tPris\nSpær 45x195\t3\tstk.\t1.234,50\nLim\t2,5\tpk.\t89,95\t0 %\nKabel\t1.5\tm\t1,234.50\n\tx\nPalle\t-1\t\t10\nMuffe\t1\t\tabc\nFragt\t1\t\t50\t12', 'da');
    expect(rows.map((r) => r.error)).toEqual(['', '', '', 'description', 'quantity', 'price', 'vat']);
    expect(rows[0].line).toMatchObject({ description: 'Spær 45x195', quantity: 3, unit: 'stk.', unitPrice: 123450, vatRate: 25 });
    expect(rows[1].line).toMatchObject({ quantity: 2.5, unit: 'pk.', unitPrice: 8995, vatRate: 0 });
    // Tom enhed og moms arves fra forrige gyldige række.
    expect(rows[2].line).toMatchObject({ quantity: 1.5, unit: 'm', unitPrice: 123450, vatRate: 0 });
    expect(rows[0].row).toBe(2);
  });

  it('celler i anførselstegn med linjeskift og tomme rækker (som Excel kopierer dem)', () => {
    expect(splitSheet('"Spær, ""lang""\nmed note"\t2\r\n\r\nLim\t1\r\n')).toEqual([
      ['Spær, "lang"\nmed note', '2'],
      ['Lim', '1'],
    ]);
  });
});

describe('fælles layout for PDF og forhåndsvisning', () => {
  it('springer tomme linjer over og formaterer på dokumentets sprog', () => {
    const lay = buildLayout(doc({ lang: 'en', currency: 'EUR', lines: [...doc().lines, line({ description: '', unitPrice: 0 })] }), settings);
    expect(lay.rows).toHaveLength(2);
    expect(lay.rows[0]).toMatchObject({ quantity: '2', unitPrice: '450.00', discount: '10 %', vat: '25 %', amount: '810.00' });
    expect(lay.totals.at(-1)).toEqual({ label: 'Total EUR', value: '1,112.00', bold: true });
    expect(lay.title).toBe('Invoice');
  });
});
