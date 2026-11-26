import { describe, expect, it } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import { buildZip, crc32 } from '../../src/lib/zip';
import { buildIco, readIcoDirectory } from '../../src/lib/ico';
import { buildHeadSnippet, buildManifest, fitContain, outsideSafeZone } from '../../src/lib/favicon';
import { decodeCsv, detectEncoding } from '../../src/lib/csv/encoding';
import { parseCsv, toCsv } from '../../src/lib/csv/io';
import { checkPostal, cleanTable, detectRoles, normalizeCvr, normalizePhoneDK, type CleanOptions } from '../../src/lib/csv/clean';

/** Windows-1252-bytes for en tekst med ASCII og de danske bogstaver. */
function cp1252(text: string): Uint8Array {
  const map: Record<string, number> = { æ: 0xe6, ø: 0xf8, å: 0xe5, Æ: 0xc6, Ø: 0xd8, Å: 0xc5, é: 0xe9 };
  return Uint8Array.from([...text].map((c) => map[c] ?? c.charCodeAt(0)));
}

describe('ZIP', () => {
  it('kan pakkes ud af et uafhængigt bibliotek med samme indhold', () => {
    const files = [
      { name: 'favicon.ico', data: new Uint8Array([0, 0, 1, 0, 9, 8, 7]) },
      { name: 'site.webmanifest', data: new TextEncoder().encode('{"name":"Blåbær"}') },
      { name: 'mappe/æøå.txt', data: new TextEncoder().encode('hej') },
    ];
    const zip = buildZip(files);
    const out = unzipSync(zip);
    expect(Object.keys(out).sort()).toEqual(files.map((f) => f.name).sort());
    expect(strFromU8(out['site.webmanifest'])).toBe('{"name":"Blåbær"}');
    expect([...out['favicon.ico']]).toEqual([0, 0, 1, 0, 9, 8, 7]);
  });

  it('beregner CRC-32 korrekt', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });
});

describe('ICO', () => {
  it('indeholder 3 billeder i 16, 32 og 48 px med PNG-data', () => {
    const png = (n: number) => Uint8Array.from([0x89, 0x50, 0x4e, 0x47, n]);
    const ico = buildIco([16, 32, 48].map((size) => ({ size, png: png(size) })));
    const dir = readIcoDirectory(ico);
    expect(dir.map((d) => [d.width, d.height])).toEqual([
      [16, 16],
      [32, 32],
      [48, 48],
    ]);
    for (const [i, d] of dir.entries()) {
      expect([...ico.subarray(d.offset, d.offset + d.length)]).toEqual([...png([16, 32, 48][i])]);
    }
  });

  it('skriver 256 som 0 og afviser ugyldige størrelser', () => {
    expect(readIcoDirectory(buildIco([{ size: 256, png: new Uint8Array(1) }]))[0].width).toBe(256);
    expect(() => buildIco([{ size: 300, png: new Uint8Array(1) }])).toThrow();
  });
});

describe('favicon', () => {
  it('manifest er gyldig JSON med de rigtige stier', () => {
    const m = JSON.parse(buildManifest({ name: 'Min side', shortName: 'Side', themeColor: '#0b6b4e', backgroundColor: '#ffffff' }));
    expect(m.icons.map((i: { src: string }) => i.src)).toEqual([
      '/android-chrome-192x192.png',
      '/android-chrome-512x512.png',
      '/maskable-512x512.png',
    ]);
    expect(m.icons[2].purpose).toBe('maskable');
    expect(m).toMatchObject({ name: 'Min side', short_name: 'Side', theme_color: '#0b6b4e', display: 'standalone' });
  });

  it('HTML-kodestykket peger på alle filer', () => {
    const html = buildHeadSnippet('#0b6b4e');
    for (const f of ['/favicon.ico', '/favicon-32x32.png', '/favicon-16x16.png', '/apple-touch-icon.png', '/site.webmanifest']) {
      expect(html).toContain(f);
    }
    expect(html).toContain('content="#0b6b4e"');
  });

  it('finder indhold uden for den sikre zone (cirkel på 80 %)', () => {
    const size = 100;
    const full = new Uint8Array(size * size).fill(255);
    expect(outsideSafeZone(full, size)).toBeGreaterThan(0.4);
    const disc = new Uint8Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if ((x - 49.5) ** 2 + (y - 49.5) ** 2 < 30 ** 2) disc[y * size + x] = 255;
    expect(outsideSafeZone(disc, size)).toBe(0);
  });

  it('placerer kilden centreret med padding', () => {
    expect(fitContain(200, 100, 100, 0.1)).toEqual({ x: 10, y: 30, w: 80, h: 40 });
  });
});

describe('CSV: tegnsæt og eksport', () => {
  it('Windows-1252 med ; og æøå læses korrekt og eksporteres som UTF-8 med BOM', () => {
    const bytes = cp1252('Navn;By\r\nSøren Ærø;Århus\r\nBlåbær Café;Ølstykke\r\n');
    expect(detectEncoding(bytes)).toBe('windows-1252');
    const parsed = parseCsv(decodeCsv(bytes, 'windows-1252'));
    expect(parsed.delimiter).toBe(';');
    expect(parsed.header).toEqual(['Navn', 'By']);
    expect(parsed.rows).toEqual([
      ['Søren Ærø', 'Århus'],
      ['Blåbær Café', 'Ølstykke'],
    ]);
    const out = toCsv(parsed.header, parsed.rows, { delimiter: ';', bom: true, excelText: true });
    const encoded = new TextEncoder().encode(out);
    expect([...encoded.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(out).toBe('﻿Navn;By\r\nSøren Ærø;Århus\r\nBlåbær Café;Ølstykke\r\n');
  });

  it('UTF-8 med og uden BOM genkendes; separator gættes', () => {
    expect(detectEncoding(new TextEncoder().encode('a;æ'))).toBe('utf-8');
    expect(decodeCsv(new TextEncoder().encode('﻿a,b'), 'utf-8')).toBe('a,b');
    expect(parseCsv('a,b\n1,2\n').delimiter).toBe(',');
    expect(parseCsv('a\tb\n1\t2\n').delimiter).toBe('\t');
  });

  it('Excel-eksport bevarer + og foranstillede nuller som tekst; standard-CSV gør ikke', () => {
    const rows = [['+4512345678', '0800', '8000']];
    expect(toCsv(['Tlf', 'Postnr', 'By'], rows, { delimiter: ';', bom: true, excelText: true })).toBe(
      '﻿Tlf;Postnr;By\r\n"=""+4512345678""";"=""0800""";8000\r\n',
    );
    expect(toCsv(['Tlf', 'Postnr', 'By'], rows, { delimiter: ',', bom: false, excelText: false })).toBe(
      'Tlf,Postnr,By\r\n+4512345678,0800,8000\r\n',
    );
  });
});

describe('CSV: rensning', () => {
  it('telefonnumre til +45-format', () => {
    for (const [inp, out] of [
      ['20 12 34 56', '+4520123456'],
      ['20-12-34-56', '+4520123456'],
      ['+45 20 12 34 56', '+4520123456'],
      ['0045 20123456', '+4520123456'],
      ['4520123456', '+4520123456'],
      ['(+45) 20.12.34.56', '+4520123456'],
      ['+46 8 123 456 78', '+46812345678'],
    ]) {
      expect(normalizePhoneDK(inp), inp).toEqual({ value: out, ok: true });
    }
    expect(normalizePhoneDK('1234')).toEqual({ value: '1234', ok: false });
    expect(normalizePhoneDK('')).toEqual({ value: '', ok: true });
  });

  it('CVR til 8 cifre (kun formatkontrol)', () => {
    expect(normalizeCvr('DK 12 34 56 78')).toEqual({ value: '12345678', ok: true });
    expect(normalizeCvr('dk12.34.56.78')).toEqual({ value: '12345678', ok: true });
    expect(normalizeCvr('1234-5678')).toEqual({ value: '12345678', ok: true });
    expect(normalizeCvr('1234567')).toEqual({ value: '1234567', ok: false });
    expect(normalizeCvr('DK123456789')).toEqual({ value: 'DK123456789', ok: false });
  });

  it('postnumre tjekkes mod listen', () => {
    const codes = new Set(['0800', '1000', '8000']);
    expect(checkPostal('8000', codes)).toEqual({ value: '8000', ok: true });
    expect(checkPostal('DK-8000', codes)).toEqual({ value: '8000', ok: true });
    expect(checkPostal('9999', codes)).toEqual({ value: '9999', ok: false });
    expect(checkPostal('80000', codes).ok).toBe(false);
  });

  // Specens testsæt: 20 rækker med dubletter (forskellig stavemåde af samme e-mail), tomme rækker og blandede telefonformater.
  const header = ['Navn', 'E-mail', 'Telefon', 'CVR', 'Postnr'];
  const rows20: string[][] = [
    ['Mette Sørensen', 'mette@eksempel.dk', '20 12 34 56', 'DK 12345678', '8000'],
    ['Mette S.', ' METTE@eksempel.dk ', '+45 20123456', '12345678', '8000'], // dublet af 1
    ['Jens Ærø', 'jens@eksempel.dk', '0045 31 22 33 44', '23.45.67.89', '1000'],
    ['', '', '', '', ''], // tom
    ['Åse Ødegård', 'aase@eksempel', '31223344', '3456789', '0800'], // ugyldig e-mail og CVR
    ['Jens Ærø', 'Jens@Eksempel.dk', '31 22 33 44', '', '1000'], // dublet af 3
    ['Lars Hansen', 'lars@firma.dk', '4540506070', '', '9999'], // ukendt postnummer
    ['   ', ' ', '', '', ''], // tom efter trim
    ['Karen Holm', 'karen@firma.dk', '+46 8 123 456 78', '', ''],
    ['Peter Bo', 'peter@firma.dk', '123', '', ''], // ulæseligt nummer
    ['Sofie Lund', 'sofie@firma.dk', '22 33 44 55', '', '8000'],
    ['Sofie Lund', 'SOFIE@FIRMA.DK', '22334455', '', '8000'], // dublet af 11
    ['Ole Dam', 'ole@firma.dk', '(+45) 70 80 90 10', '', ''],
    ['Ida Bach', 'ida@firma.dk', '70809011', '', ''],
    ['Bo Kjær', '', '70809012', '', ''], // ingen e-mail: ikke dublet af noget
    ['Bo Kjær', '', '70809012', '', ''], // ingen e-mail: beholdes også
    ['Eva Krog', 'eva@firma.dk', '', '', ''],
    ['Eva Krog 2', 'eva@firma.dk', '', '', ''], // dublet af 17
    ['Tom Vang', 'tom@firma', '', '', ''], // ugyldig e-mail
    ['Nina Berg', 'nina@firma.dk', '0045-40-50-60-71', '', ''],
  ];
  const options: CleanOptions = {
    trim: true,
    removeEmpty: true,
    dedupeColumns: [1],
    roles: { email: 1, phone: 2, cvr: 3, postal: 4 },
    normalizeEmail: true,
    normalizePhone: true,
    checkCvr: true,
    checkPostal: true,
    postalCodes: new Set(['0800', '1000', '8000']),
  };

  it('dubletfjernelse og telefon-normalisering på 20 rækker giver forventet resultat', () => {
    expect(rows20).toHaveLength(20);
    const r = cleanTable(header, rows20, options);
    expect(r.stats).toEqual({
      rowsIn: 20,
      rowsOut: 14,
      emptyRemoved: 2,
      duplicatesRemoved: 4,
      invalidEmails: 2,
      phonesNormalized: 11,
      invalidPhones: 1,
      invalidCvr: 1,
      unknownPostal: 1,
      // Samme nummer i flere rækker markeres, men fjernes ikke (besked 032): Bo Kjær ×2 og Åse/Jens (31223344).
      possibleDuplicates: 4,
    });
    expect(r.rows.map((x) => x[0])).toEqual([
      'Mette Sørensen',
      'Jens Ærø',
      'Åse Ødegård',
      'Lars Hansen',
      'Karen Holm',
      'Peter Bo',
      'Sofie Lund',
      'Ole Dam',
      'Ida Bach',
      'Bo Kjær',
      'Bo Kjær',
      'Eva Krog',
      'Tom Vang',
      'Nina Berg',
    ]);
    expect(r.rows.map((x) => x[2])).toEqual([
      '+4520123456',
      '+4531223344',
      '+4531223344',
      '+4540506070',
      '+46812345678',
      '123',
      '+4522334455',
      '+4570809010',
      '+4570809011',
      '+4570809012',
      '+4570809012',
      '',
      '',
      '+4540506071',
    ]);
    expect(r.rows[0][1]).toBe('mette@eksempel.dk');
    expect(r.rows[0][3]).toBe('12345678');
    expect(r.issues[2].sort()).toEqual(['cvr', 'email', 'possibleDuplicate']);
    expect(r.issues[3]).toEqual(['postal']);
    expect(r.issues[5]).toEqual(['phone']);
  });

  it('uden postnummerliste springes postnummertjekket over', () => {
    const r = cleanTable(header, rows20, { ...options, postalCodes: new Set() });
    expect(r.stats.unknownPostal).toBe(0);
  });

  it('gætter kolonneroller ud fra overskrift og indhold', () => {
    expect(detectRoles(header, rows20)).toEqual({ email: 1, phone: 2, cvr: 3, postal: 4 });
    expect(detectRoles(['Kontakt', 'Navn'], [['a@b.dk', 'x'], ['c@d.dk', 'y']]).email).toBe(0);
  });
});
