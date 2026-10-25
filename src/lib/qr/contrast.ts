// Kontrast mellem to farver efter WCAG 2-formlen.

export function parseHex(hex: string): [number, number, number] | null {
  const m = /^#?([\da-f]{3}|[\da-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** "#ABC", "abc", "#aabbcc" og "AABBCC" → "#aabbcc". Ugyldig værdi → null. */
export function normalizeHex(value: string): string | null {
  const rgb = parseHex(value);
  return rgb ? `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}` : null;
}

export function luminance(hex: string): number {
  const rgb = parseHex(hex);
  if (!rgb) throw new Error(`Ugyldig farve: ${hex}`);
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Under denne grænse advarer QR-værktøjet om lav kontrast. */
export const MIN_QR_CONTRAST = 4.5;

export interface ContrastCheck {
  ratio: number;
  low: boolean;
  /** Lys kode på mørk baggrund – mange scannere kan ikke læse den. */
  inverted: boolean;
}

export function checkQrContrast(fg: string, bg: string): ContrastCheck {
  const ratio = contrastRatio(fg, bg);
  return { ratio, low: ratio < MIN_QR_CONTRAST, inverted: luminance(fg) > luminance(bg) };
}
