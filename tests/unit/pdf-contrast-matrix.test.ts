import { describe, expect, it } from 'vitest';
import { inflateSync } from 'node:zlib';
import { buildImagePdf, rgbaToRgb } from '../../src/lib/pdf';
import { checkQrContrast, contrastRatio, normalizeHex, parseHex } from '../../src/lib/qr/contrast';
import { capForInverted } from '../../src/lib/qr/verify';
import { detectMode, minPrintSizeMm, quietZonePx } from '../../src/lib/qr/matrix';

describe('PDF', () => {
  it('skriver en gyldig PDF med billedet uændret', async () => {
    const w = 3;
    const h = 2;
    const rgb = new Uint8Array(w * h * 3).map((_, i) => (i * 37) % 256);
    const pdf = await buildImagePdf({ rgb, width: w, height: h, imageMm: 100, title: 'qr-kode' });
    const text = Buffer.from(pdf).toString('latin1');

    expect(text.startsWith('%PDF-1.4\n')).toBe(true);
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(text).toContain('/Width 3 /Height 2');

    // xref-tabellen skal pege præcis på hvert objekt.
    const startxref = Number(/startxref\n(\d+)/.exec(text)![1]);
    expect(text.slice(startxref, startxref + 4)).toBe('xref');
    const offsets = [...text.slice(startxref).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    expect(offsets).toHaveLength(6);
    offsets.forEach((off, i) => expect(text.slice(off, off + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`));

    // Billedstrømmen kan pakkes ud til de oprindelige pixels.
    const len = Number(/\/FlateDecode \/Length (\d+)/.exec(text)![1]);
    const start = text.indexOf('stream\n', text.indexOf('/FlateDecode')) + 'stream\n'.length;
    const inflated = inflateSync(Buffer.from(pdf.slice(start, start + len)));
    expect([...inflated]).toEqual([...rgb]);
  });

  it('lægger gennemsigtige pixels på hvidt', () => {
    expect([...rgbaToRgb(new Uint8Array([0, 0, 0, 0, 10, 20, 30, 255]))]).toEqual([255, 255, 255, 10, 20, 30]);
  });

  it('afviser forkert længde', async () => {
    await expect(buildImagePdf({ rgb: new Uint8Array(5), width: 2, height: 2, imageMm: 10 })).rejects.toThrow();
  });
});

describe('kontrast', () => {
  it('beregner WCAG-kontrast', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(contrastRatio('#fff', '#fff')).toBeCloseTo(1, 5);
    expect(parseHex('#abc')).toEqual([0xaa, 0xbb, 0xcc]);
    expect(parseHex('nope')).toBeNull();
  });

  it('advarer ved lav kontrast og lys kode på mørk baggrund', () => {
    expect(checkQrContrast('#000000', '#ffffff')).toMatchObject({ low: false, inverted: false });
    expect(checkQrContrast('#999999', '#ffffff').low).toBe(true);
    expect(checkQrContrast('#ffffff', '#000000')).toMatchObject({ low: false, inverted: true });
  });
});

describe('hex og inverterede koder', () => {
  it('normaliserer hex-koder fra hex-feltet', () => {
    expect(normalizeHex('#0B6B4E')).toBe('#0b6b4e');
    expect(normalizeHex('0b6b4e')).toBe('#0b6b4e');
    expect(normalizeHex('#abc')).toBe('#aabbcc');
    expect(normalizeHex(' fff ')).toBe('#ffffff');
    for (const bad of ['', '#12', '#12345', '#gggggg', 'rød', '#1234567']) expect(normalizeHex(bad)).toBeNull();
  });

  it('en inverteret kode får højst "fragile"', () => {
    expect(capForInverted('verified', true)).toBe('fragile');
    expect(capForInverted('verified', false)).toBe('verified');
    expect(capForInverted('fragile', true)).toBe('fragile');
    expect(capForInverted('fail', true)).toBe('fail');
  });
});

describe('QR-matrix', () => {
  it('vælger samme tilstand som qr-code-styling', () => {
    expect(detectMode('12345')).toBe('Numeric');
    expect(detectMode('HELLO WORLD')).toBe('Alphanumeric');
    expect(detectMode('tel:+45')).toBe('Byte');
  });

  it('anbefalet trykstørrelse: 0,4 mm pr. modul inkl. stillezone, rundet op', () => {
    expect(minPrintSizeMm(21)).toBe(12); // version 1: (21 + 8) × 0,4 = 11,6
    expect(minPrintSizeMm(25)).toBe(14); // 13,2
    expect(minPrintSizeMm(57)).toBe(26); // 26,0
  });

  it('giver mindst 4 modulers stillezone', () => {
    for (const count of [21, 25, 57, 177]) {
      const size = 512;
      const m = quietZonePx(size, count);
      const module = (size - 2 * m) / count;
      expect(m / module).toBeGreaterThanOrEqual(4);
    }
  });
});
