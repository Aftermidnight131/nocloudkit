// Validering og kontrolciffer for stregkoder. Ren logik uden DOM; selve tegningen klarer jsbarcode.

export const BARCODE_FORMATS = ['EAN13', 'EAN8', 'UPC', 'CODE128', 'CODE39'] as const;
export type BarcodeFormat = (typeof BARCODE_FORMATS)[number];

/** Antal cifre uden og med kontrolciffer. */
export const GTIN_LENGTHS: Partial<Record<BarcodeFormat, [number, number]>> = {
  EAN13: [12, 13],
  EAN8: [7, 8],
  UPC: [11, 12],
};

/** Kontrolciffer for GTIN (EAN-13, EAN-8, UPC-A): vægt 3 og 1 skiftevis fra højre. */
export function gtinCheckDigit(body: string): number {
  if (!/^\d+$/.test(body)) throw new Error('Kun cifre');
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    const digit = Number(body[body.length - 1 - i]);
    sum += digit * (i % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10;
}

const CODE39_CHARS = /^[0-9A-Z\-. $/+%]+$/;

export type Prepared =
  | { ok: true; value: string; check?: 'computed' | 'valid'; digit?: number; uppercased?: boolean }
  | { ok: false; reason: 'empty' }
  | { ok: false; reason: 'length'; lengths: [number, number] }
  | { ok: false; reason: 'chars'; chars: string[] }
  | { ok: false; reason: 'checksum'; given: number; correct: number; corrected: string };

function badChars(value: string, allowed: (ch: string) => boolean): string[] {
  return [...new Set([...value].filter((ch) => !allowed(ch)))];
}

/** Gør input klar til jsbarcode: beregner eller tjekker kontrolciffer og finder ugyldige tegn. */
export function prepareBarcode(format: BarcodeFormat, raw: string): Prepared {
  const lengths = GTIN_LENGTHS[format];
  if (lengths) {
    // Mellemrum og bindestreger i varenumre ignoreres.
    const value = raw.replace(/[\s-]/g, '');
    if (!value) return { ok: false, reason: 'empty' };
    const bad = badChars(value, (ch) => ch >= '0' && ch <= '9');
    if (bad.length) return { ok: false, reason: 'chars', chars: bad };
    const [short, full] = lengths;
    if (value.length === short) {
      const digit = gtinCheckDigit(value);
      return { ok: true, value: value + digit, check: 'computed', digit };
    }
    if (value.length === full) {
      const body = value.slice(0, -1);
      const given = Number(value.at(-1));
      const correct = gtinCheckDigit(body);
      if (given !== correct) return { ok: false, reason: 'checksum', given, correct, corrected: body + correct };
      return { ok: true, value, check: 'valid', digit: given };
    }
    return { ok: false, reason: 'length', lengths };
  }

  if (!raw) return { ok: false, reason: 'empty' };
  if (format === 'CODE128') {
    // Code 128 dækker ASCII; æ, ø, å og andre tegn uden for ASCII kan ikke kodes.
    const bad = badChars(raw, (ch) => ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) <= 126);
    return bad.length ? { ok: false, reason: 'chars', chars: bad } : { ok: true, value: raw };
  }
  // Code 39 kender kun store bogstaver, tal og - . $ / + % og mellemrum.
  const upper = raw.toUpperCase();
  const bad = badChars(upper, (ch) => CODE39_CHARS.test(ch));
  if (bad.length) return { ok: false, reason: 'chars', chars: bad };
  return { ok: true, value: upper, uppercased: upper !== raw };
}

/** GS1's nominelle modulbredde (X-dimension) ved 100 %: 0,33 mm. */
export const GS1_MODULE_MM = 0.33;

/** Stillezone i moduler [venstre, højre]. EAN-13 og UPC-A bliver 113 moduler i alt = 37,29 mm ved 100 %. */
export const QUIET_ZONE_MODULES: Record<BarcodeFormat, [number, number]> = {
  EAN13: [11, 7],
  EAN8: [7, 7],
  UPC: [9, 9],
  CODE128: [10, 10],
  CODE39: [10, 10],
};

/** Nominel stregkodehøjde for EAN/UPC (22,85 mm ved 100 %) i moduler. */
export const GTIN_BAR_HEIGHT_MODULES = Math.round(22.85 / GS1_MODULE_MM);

/** Forstørrelser, man kan vælge til PDF'en (GS1 tillader 80–200 %). */
export const PDF_SCALES = [80, 90, 100, 120, 150, 200] as const;

/** Bredde i mm for en stregkode på `modules` moduler (inkl. stillezoner) ved `scalePct` procent. */
export function barcodeWidthMm(modules: number, scalePct = 100): number {
  return modules * GS1_MODULE_MM * (scalePct / 100);
}
