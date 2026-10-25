// Rundtur: payload → QR-matrix → pixels → jsQR → samme tekst. Med og uden (simuleret) logo.
import { describe, expect, it } from 'vitest';
import { QR_TYPES, buildPayload, toUtf8ByteString } from '../../src/lib/qr/payload';
import { makeQr, QrTooLongError, type EcLevel } from '../../src/lib/qr/matrix';
import { decodeQr, degrade, scanCheck, verifyQr } from '../../src/lib/qr/verify';
import { QR_CASES } from './fixtures';

/** Samme logoberegning som qr-code-styling: logoet må skjule imageSize × fejlkorrektions-% af modulerne. */
const EC_PERCENT: Record<EcLevel, number> = { L: 0.07, M: 0.15, Q: 0.25, H: 0.3 };

interface RenderOpts {
  ec: EcLevel;
  logoSize?: number;
  scale?: number;
  /** Gråværdi for mørke moduler (0 = sort). */
  fg?: number;
  /** Ekstra hvid kant i px, så modulerne ikke flugter med stresstestens pixelgitter (som i appen). */
  offset?: number;
}

function render(payload: string, opts: RenderOpts) {
  const { ec, logoSize = 0, scale = 8, fg = 0, offset = 0 } = opts;
  const qr = makeQr(toUtf8ByteString(payload), ec);
  const count = qr.getModuleCount();
  const quiet = 4;
  const size = (count + quiet * 2) * scale + 2 * offset;
  const data = new Uint8ClampedArray(size * size * 4).fill(255);

  let hidden = 0;
  if (logoSize) {
    hidden = Math.floor(Math.sqrt(EC_PERCENT[ec] * logoSize * count * count));
    if ((count - hidden) % 2) hidden++;
  }
  const start = (count - hidden) / 2;
  const inLogo = (r: number, c: number) => hidden > 0 && r >= start && r < start + hidden && c >= start && c < start + hidden;

  const paint = (x0: number, y0: number, w: number, h: number, v: number) => {
    for (let y = y0; y < y0 + h; y++)
      for (let x = x0; x < x0 + w; x++) {
        const i = (y * size + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = v;
      }
  };

  for (let r = 0; r < count; r++)
    for (let c = 0; c < count; c++)
      if (qr.isDark(r, c) && !inLogo(r, c)) paint((c + quiet) * scale + offset, (r + quiet) * scale + offset, scale, scale, fg);

  if (hidden > 0) {
    // Et "logo": mørk blok i midten med lys kant – det værste tilfælde for en scanner.
    const off = (start + quiet) * scale + offset;
    const px = hidden * scale;
    const pad = Math.round(px * 0.15);
    paint(off + pad, off + pad, px - 2 * pad, px - 2 * pad, 40);
  }
  return { data, width: size, height: size, modulePx: scale };
}

describe('QR-rundtur', () => {
  for (const type of QR_TYPES) {
    const payload = buildPayload(type, QR_CASES[type].input as never)!;

    it(`${type}: uden logo afkodes til præcis input`, () => {
      const img = render(payload, { ec: 'M' });
      expect(decodeQr(img.data, img.width, img.height)).toBe(payload);
    });

    it(`${type}: med logo (fejlkorrektion H) afkodes til præcis input`, () => {
      const img = render(payload, { ec: 'H', logoSize: 0.4 });
      expect(verifyQr(img.data, img.width, img.height, payload)).toEqual({ ok: true, decoded: payload });
    });

    it(`${type}: standardkoden består begge trin i scan-tjekket`, () => {
      for (const img of [render(payload, { ec: 'M' }), render(payload, { ec: 'H', logoSize: 0.4 })]) {
        expect(scanCheck(img, payload, img.modulePx)).toEqual({ level: 'verified', decoded: payload });
      }
    });
  }

  it('melder fejl, når billedet ikke matcher', () => {
    const img = render('https://a.dk', { ec: 'M' });
    expect(verifyQr(img.data, img.width, img.height, 'https://b.dk').ok).toBe(false);
    expect(scanCheck(img, 'https://b.dk', img.modulePx).level).toBe('fail');
  });

  it('melder for langt indhold', () => {
    expect(() => makeQr('x'.repeat(3000), 'H')).toThrow(QrTooLongError);
  });
});

describe('strengt scan-tjek', () => {
  const payload = buildPayload('url', QR_CASES.url.input)!;

  it('stort logo og lav kontrast består ikke', () => {
    const img = render(payload, { ec: 'H', logoSize: 0.7, fg: 150 });
    expect(scanCheck(img, payload, img.modulePx).level).not.toBe('verified');
  });

  it('lys grå kode kan læses i fuld størrelse, men ikke nedskaleret og sløret: mellemtrinnet', () => {
    // Fundet ved at sondere grænsen: med 3 px forskydning består grå 140–173 trin 1, men ikke trin 2.
    // Tilfældet afhænger af indholdet; ændres eksempel-URL'en i fixtures, skal det sonderes igen.
    const img = render(payload, { ec: 'M', fg: 158, offset: 3 });
    expect(decodeQr(img.data, img.width, img.height)).toBe(payload);
    expect(scanCheck(img, payload, img.modulePx).level).toBe('fragile');
  });

  it('stresstesten skalerer ned til ca. 3 px pr. modul og slører', () => {
    const img = render(payload, { ec: 'M' });
    const size = Math.round((img.width * 3) / img.modulePx);
    const small = degrade(img, size);
    expect(small.width).toBe(size);
    expect(small.data.length).toBe(size * size * 4);
    // Sløringen giver mellemtoner, som et skarpt billede ikke har.
    const grays = new Set<number>();
    for (let i = 0; i < small.data.length; i += 4) grays.add(small.data[i]);
    expect(grays.size).toBeGreaterThan(2);
  });
});
