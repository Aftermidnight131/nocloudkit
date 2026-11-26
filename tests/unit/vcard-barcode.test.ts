import { describe, expect, it } from 'vitest';
// jsbarcodes indkodere er ren JS uden DOM, så de kan testes direkte.
import { CODE128, CODE39, EAN13, EAN8, UPC } from 'jsbarcode/bin/barcodes/index.js';
import { EMPTY_VCARD, buildVCard, escapeVCard, foldLine, profileLabel, vcardFileName, type VCardInput } from '../../src/lib/vcard';
import { GTIN_BAR_HEIGHT_MODULES, QUIET_ZONE_MODULES, barcodeWidthMm, gtinCheckDigit, prepareBarcode } from '../../src/lib/barcode';
import { toUtf8ByteString } from '../../src/lib/qr/payload';
import { makeQr } from '../../src/lib/qr/matrix';
import { decodeQr } from '../../src/lib/qr/verify';

const card = (over: Partial<VCardInput>): VCardInput => ({ ...EMPTY_VCARD, ...over });

describe('vCard', () => {
  it('escaper ; , \\ og linjeskift', () => {
    expect(escapeVCard('a;b,c\\d\ne\r\nf')).toBe('a\\;b\\,c\\\\d\\ne\\nf');
  });

  it('bygger vCard 3.0 med æøå, escaping og CRLF', () => {
    const v = buildVCard(
      card({
        firstName: 'Søren',
        lastName: 'Ærø-Åberg',
        org: 'Blomster; Kranse, m.m.',
        title: 'Indehaver',
        phone: '+45 33 12 34 56',
        mobile: '+45 20 12 34 56',
        email: 'soren@eksempel.dk',
        url: 'eksempel.dk',
        street: 'Nørregade 12',
        postalCode: '8000',
        city: 'Aarhus C',
        country: 'Danmark',
        note: 'Åbent man–fre\nLukket i weekenden',
      }),
    )!;
    expect(v.split('\r\n')).toEqual([
      'BEGIN:VCARD',
      'VERSION:3.0',
      'N:Ærø-Åberg;Søren;;;',
      'FN:Søren Ærø-Åberg',
      'ORG:Blomster\\; Kranse\\, m.m.',
      'TITLE:Indehaver',
      'TEL;TYPE=WORK,VOICE:+45 33 12 34 56',
      'TEL;TYPE=CELL:+45 20 12 34 56',
      'EMAIL;TYPE=INTERNET:soren@eksempel.dk',
      'URL:https://eksempel.dk',
      'ADR;TYPE=WORK:;;Nørregade 12;Aarhus C;;8000;Danmark',
      'NOTE:Åbent man–fre\\nLukket i weekenden',
      'END:VCARD',
      '',
    ]);
    // Ingen rå linjeskift inde i værdierne: alle linjer slutter med CRLF.
    expect(v.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    // UTF-8: æ er to bytes.
    expect([...new TextEncoder().encode('Æ')]).toEqual([0xc3, 0x86]);
    expect(new TextDecoder('utf-8', { fatal: true }).decode(new TextEncoder().encode(v))).toBe(v);
  });

  it('bruger firma som FN, når der ikke er et navn, og kræver navn eller firma', () => {
    expect(buildVCard(card({ org: 'Firma A/S' }))).toContain('FN:Firma A/S\r\n');
    expect(buildVCard(card({ email: 'a@b.dk' }))).toBeNull();
  });

  it('folder lange linjer til højst 75 bytes uden at dele æøå', () => {
    const line = `NOTE:${'æøå '.repeat(40)}`;
    const folded = foldLine(line);
    const parts = folded.split('\r\n');
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(new TextEncoder().encode(p).length).toBeLessThanOrEqual(75);
    for (const p of parts.slice(1)) expect(p.startsWith(' ')).toBe(true);
    // Udfoldning (fjern CRLF + mellemrum) giver den oprindelige linje.
    expect(folded.replace(/\r\n /g, '')).toBe(line);
    expect(foldLine('FN:Kort')).toBe('FN:Kort');
  });

  it('laver et filnavn uden ulovlige tegn', () => {
    expect(vcardFileName(card({ firstName: 'Mette', lastName: 'Sørensen' }), 'x')).toBe('Mette-Sørensen.vcf');
    expect(vcardFileName(card({ org: 'A/S: "Test"' }), 'x')).toBe('AS-Test.vcf');
  });

  it('vCard-QR afkodes til præcis samme tekst', () => {
    const v = buildVCard(card({ firstName: 'Åse', lastName: 'Ødegård', note: 'Linje 1\nLinje 2; med, tegn' }))!;
    const qr = makeQr(toUtf8ByteString(v), 'M');
    const n = qr.getModuleCount();
    const scale = 6;
    const size = (n + 8) * scale;
    const data = new Uint8ClampedArray(size * size * 4).fill(255);
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++)
        if (qr.isDark(r, c))
          for (let y = 0; y < scale; y++)
            for (let x = 0; x < scale; x++) {
              const i = (((r + 4) * scale + y) * size + (c + 4) * scale + x) * 4;
              data[i] = data[i + 1] = data[i + 2] = 0;
            }
    expect(decodeQr(data, size, size)).toBe(v);
  });
});

describe('stregkoder', () => {
  it('GS1-mål: EAN-13 og UPC-A er 113 moduler = 37,29 mm ved 100 %', () => {
    for (const f of ['EAN13', 'UPC'] as const) {
      const [l, r] = QUIET_ZONE_MODULES[f];
      expect(95 + l + r).toBe(113);
    }
    expect(barcodeWidthMm(113)).toBeCloseTo(37.29, 2);
    expect(barcodeWidthMm(113, 80)).toBeCloseTo(29.832, 2);
    expect(barcodeWidthMm(113, 200)).toBeCloseTo(74.58, 2);
    // Nominel højde 22,85 mm.
    expect(GTIN_BAR_HEIGHT_MODULES * 0.33).toBeCloseTo(22.77, 1);
  });

  it('EAN-13: kontrolciffer for 400638133393 er 1', () => {
    expect(gtinCheckDigit('400638133393')).toBe(1);
    expect(prepareBarcode('EAN13', '400638133393')).toEqual({ ok: true, value: '4006381333931', check: 'computed', digit: 1 });
    expect(prepareBarcode('EAN13', '4006381333931')).toMatchObject({ ok: true, check: 'valid' });
  });

  it('EAN-13: 4006381333932 afvises som ugyldig med forslag', () => {
    expect(prepareBarcode('EAN13', '4006381333932')).toEqual({
      ok: false,
      reason: 'checksum',
      given: 2,
      correct: 1,
      corrected: '4006381333931',
    });
    expect(new EAN13('4006381333932', {}).valid()).toBe(false);
    expect(new EAN13('4006381333931', {}).valid()).toBe(true);
  });

  it('EAN-8 og UPC-A beregner og tjekker kontrolciffer', () => {
    expect(prepareBarcode('EAN8', '9638507')).toMatchObject({ ok: true, value: '96385074' });
    expect(prepareBarcode('UPC', '03600029145')).toMatchObject({ ok: true, value: '036000291452' });
    expect(prepareBarcode('UPC', '036000291453')).toMatchObject({ ok: false, reason: 'checksum', correct: 2 });
    expect(new EAN8('96385074', {}).valid()).toBe(true);
    expect(new UPC('036000291452', {}).valid()).toBe(true);
  });

  it('afviser forkert længde og bogstaver i EAN', () => {
    expect(prepareBarcode('EAN13', '12345')).toEqual({ ok: false, reason: 'length', lengths: [12, 13] });
    expect(prepareBarcode('EAN13', '12345678901a')).toEqual({ ok: false, reason: 'chars', chars: ['a'] });
    expect(prepareBarcode('EAN13', '5701 2345 6789')).toMatchObject({ ok: true });
    expect(prepareBarcode('EAN13', '')).toEqual({ ok: false, reason: 'empty' });
  });

  it.each(['12345', 'ABCxyz', 'Lager-17/B', 'abc 123 DEF'])('Code 128 genererer uden fejl: %s', (text) => {
    const p = prepareBarcode('CODE128', text);
    expect(p.ok).toBe(true);
    const enc = new CODE128(text, {});
    expect(enc.valid()).toBe(true);
    expect(enc.encode().data).toMatch(/^[01]+$/);
  });

  it.each(['12345', 'ABC123', 'abc123', 'LAGER-17/B'])('Code 39 genererer uden fejl: %s', (text) => {
    const p = prepareBarcode('CODE39', text);
    expect(p.ok).toBe(true);
    const value = p.ok ? p.value : '';
    const enc = new CODE39(value, {});
    expect(enc.valid()).toBe(true);
    expect(enc.encode().data).toMatch(/^[01]+$/);
  });

  it('Code 39 laver små bogstaver om til store; æøå afvises i begge', () => {
    expect(prepareBarcode('CODE39', 'abc')).toEqual({ ok: true, value: 'ABC', uppercased: true });
    expect(prepareBarcode('CODE39', 'Ærø')).toEqual({ ok: false, reason: 'chars', chars: ['Æ', 'Ø'] });
    expect(prepareBarcode('CODE128', 'Blåbær')).toEqual({ ok: false, reason: 'chars', chars: ['å', 'æ'] });
  });
});

describe('vCard: profil (fx LinkedIn), besked 032 og 033', () => {
  const withProfile = () => buildVCard(card({ firstName: 'Anna', url: 'firma.dk', profile: 'linkedin.com/in/anna-oersted' }))!;

  it('profilen bliver en almindelig ekstra URL-linje med TYPE lige efter hjemmesiden, som forbliver den første', () => {
    const v = withProfile().split('\r\n');
    const urls = v.filter((l) => l.startsWith('URL'));
    expect(urls).toEqual(['URL:https://firma.dk', 'URL;TYPE=linkedin:https://linkedin.com/in/anna-oersted']);
    expect(v.indexOf(urls[1])).toBe(v.indexOf(urls[0]) + 1);
  });

  it('ingen linje begynder med item eller indeholder X-ABLabel eller X-SOCIALPROFILE', () => {
    for (const line of withProfile().split('\r\n')) {
      expect(line).not.toMatch(/^item/i);
      expect(line).not.toContain('X-ABLabel');
      expect(line).not.toContain('X-SOCIALPROFILE');
    }
  });

  it('en ZXing-lignende læser (alle linjer, der begynder med URL, uanset parametre) finder begge URL\'er', () => {
    // ZXings VCardResultParser matcher linjer, der begynder med "URL" (med eller uden ;parametre), og tager værdien efter ":".
    const zxingUrls = (text: string) =>
      text
        .split(/\r?\n/)
        .filter((l) => /^URL(;[^:]*)?:/i.test(l))
        .map((l) => l.slice(l.indexOf(':') + 1));
    expect(zxingUrls(withProfile())).toEqual(['https://firma.dk', 'https://linkedin.com/in/anna-oersted']);
  });

  it('TYPE er etiketten i små bogstaver uden mellemrum', () => {
    const v = buildVCard(card({ firstName: 'Anna', profile: 'https://www.github.com/anna' }))!;
    expect(v).toContain('URL;TYPE=github.com:https://www.github.com/anna\r\n');
  });

  it('etiketten er LinkedIn eller værtsnavnet', () => {
    expect(profileLabel('https://www.linkedin.com/in/x')).toBe('LinkedIn');
    expect(profileLabel('https://dk.linkedin.com/in/x')).toBe('LinkedIn');
    expect(profileLabel('https://www.github.com/x')).toBe('github.com');
    expect(profileLabel('https://notlinkedin.com/x')).toBe('notlinkedin.com');
  });

  it('profilen kommer ikke med i den kompakte QR-kode', () => {
    const full = card({ firstName: 'Anna', email: 'anna@firma.dk', profile: 'https://www.linkedin.com/in/anna' });
    expect(buildVCard(full, { compact: true })).not.toContain('linkedin');
    expect(buildVCard(full)).toContain('URL;TYPE=linkedin:https://www.linkedin.com/in/anna');
  });
});

describe('vCard: kompakt QR-kode', () => {
  it('kun navn, telefon og e-mail; resten bliver i .vcf-filen', () => {
    const full = card({ firstName: 'Anna', lastName: 'Ørsted', org: 'Firma A/S', title: 'Chef', phone: '+45 11 22 33 44', mobile: '+45 55 66 77 88', email: 'anna@firma.dk', url: 'firma.dk', street: 'Vej 1', city: 'Aarhus', note: 'Hej' });
    const compact = buildVCard(full, { compact: true })!;
    expect(compact).toBe(
      ['BEGIN:VCARD', 'VERSION:3.0', 'N:Ørsted;Anna;;;', 'FN:Anna Ørsted', 'TEL;TYPE=WORK,VOICE:+45 11 22 33 44', 'TEL;TYPE=CELL:+45 55 66 77 88', 'EMAIL;TYPE=INTERNET:anna@firma.dk', 'END:VCARD', ''].join('\r\n'),
    );
    expect(buildVCard(full)!.length).toBeGreaterThan(compact.length * 1.5);
  });
});

describe('ITF-14', () => {
  it('kontrolciffer som GTIN-14 (GS1-eksemplet 1540014128876 → 3), forkert ciffer fanges', () => {
    expect(prepareBarcode('ITF14', '1540014128876')).toEqual({ ok: true, value: '15400141288763', check: 'computed', digit: 3 });
    expect(prepareBarcode('ITF14', '1540 0141 2887 63')).toMatchObject({ ok: true, check: 'valid' });
    expect(prepareBarcode('ITF14', '15400141288764')).toMatchObject({ ok: false, reason: 'checksum', correct: 3 });
    expect(prepareBarcode('ITF14', '12345')).toMatchObject({ ok: false, reason: 'length', lengths: [13, 14] });
  });
  it('PDF-bredde med modulbredde 1,016 mm', () => {
    expect(barcodeWidthMm(165, 100, 1.016)).toBeCloseTo(167.64, 2);
  });
});
