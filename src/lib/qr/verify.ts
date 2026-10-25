// Scan-tjek: afkoder et billede lokalt med jsQR og sammenligner med det forventede indhold.
// Tjekket har to trin: (1) billedet i fuld størrelse og (2) en stresstest, hvor koden skaleres ned
// til ca. 3 px pr. modul og sløres let – nogenlunde som en telefon ser et lille tryk på afstand.
// Stresstesten er skrevet i ren JS (ikke ctx.filter), så den giver samme resultat i alle browsere og i Node.
import jsQR from 'jsqr';

export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export type ScanLevel = 'verified' | 'fragile' | 'fail';

export interface ScanCheck {
  level: ScanLevel;
  decoded: string | null;
}

export const STRESS_PX_PER_MODULE = 3;
export const STRESS_BLUR_PX = 0.6;

export function decodeQr(data: Uint8ClampedArray, width: number, height: number): string | null {
  const result = jsQR(data, width, height, { inversionAttempts: 'attemptBoth' });
  return result ? result.data : null;
}

export function verifyQr(data: Uint8ClampedArray, width: number, height: number, expected: string) {
  const decoded = decodeQr(data, width, height);
  return { ok: decoded === expected, decoded };
}

function toGray({ data, width, height }: Pixels): Float32Array {
  const out = new Float32Array(width * height);
  for (let i = 0; i < out.length; i++) {
    const a = data[i * 4 + 3] / 255;
    const lum = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    out[i] = lum * a + 255 * (1 - a);
  }
  return out;
}

/** Nedskalering med arealmiddel langs én akse. */
function shrinkAxis(src: Float32Array, w: number, h: number, dstLen: number, horizontal: boolean): Float32Array {
  const srcLen = horizontal ? w : h;
  const other = horizontal ? h : w;
  const ratio = srcLen / dstLen;
  const out = new Float32Array(horizontal ? dstLen * h : w * dstLen);
  for (let o = 0; o < other; o++) {
    for (let d = 0; d < dstLen; d++) {
      const start = d * ratio;
      const end = start + ratio;
      let acc = 0;
      for (let s = Math.floor(start); s < Math.ceil(end) && s < srcLen; s++) {
        const cover = Math.min(end, s + 1) - Math.max(start, s);
        acc += (horizontal ? src[o * w + s] : src[s * w + o]) * cover;
      }
      if (horizontal) out[o * dstLen + d] = acc / ratio;
      else out[d * w + o] = acc / ratio;
    }
  }
  return out;
}

function gaussianKernel(sigma: number): number[] {
  const r = Math.max(1, Math.ceil(sigma * 3));
  const k: number[] = [];
  for (let x = -r; x <= r; x++) k.push(Math.exp(-(x * x) / (2 * sigma * sigma)));
  const sum = k.reduce((a, b) => a + b, 0);
  return k.map((v) => v / sum);
}

function blur(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
  const k = gaussianKernel(sigma);
  const r = (k.length - 1) / 2;
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const clamp = (v: number, max: number) => (v < 0 ? 0 : v > max ? max : v);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let i = -r; i <= r; i++) acc += src[y * w + clamp(x + i, w - 1)] * k[i + r];
      tmp[y * w + x] = acc;
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let i = -r; i <= r; i++) acc += tmp[clamp(y + i, h - 1) * w + x] * k[i + r];
      out[y * w + x] = acc;
    }
  return out;
}

/** Skalerer billedet ned til `size` × `size` px og slører det med en gaussisk sløring. */
export function degrade(img: Pixels, size: number, blurPx = STRESS_BLUR_PX): Pixels {
  let gray = toGray(img);
  gray = shrinkAxis(gray, img.width, img.height, size, true);
  gray = shrinkAxis(gray, size, img.height, size, false);
  if (blurPx > 0) gray = blur(gray, size, size, blurPx);
  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < gray.length; i++) {
    data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = gray[i];
    data[i * 4 + 3] = 255;
  }
  return { data, width: size, height: size };
}

/**
 * jsQR læser også inverterede koder (lys kode på mørk baggrund), men det gør mange telefonscannere ikke.
 * Derfor får en inverteret kode højst "fragile", uanset hvad jsQR siger.
 */
export function capForInverted(level: ScanLevel, inverted: boolean): ScanLevel {
  return inverted && level === 'verified' ? 'fragile' : level;
}

/**
 * To-trins scan-tjek. `modulePx` er bredden af ét modul i billedet.
 * verified: begge trin læser præcis `expected`. fragile: kun fuld størrelse. fail: fuld størrelse fejler.
 */
export function scanCheck(img: Pixels, expected: string, modulePx: number): ScanCheck {
  const decoded = decodeQr(img.data, img.width, img.height);
  if (decoded !== expected) return { level: 'fail', decoded };
  const size = Math.round((img.width * STRESS_PX_PER_MODULE) / modulePx);
  if (size >= img.width) return { level: 'verified', decoded };
  const small = degrade(img, size);
  const level = decodeQr(small.data, small.width, small.height) === expected ? 'verified' : 'fragile';
  return { level, decoded };
}
