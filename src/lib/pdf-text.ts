// Tekstbaseret PDF i A4 med de indbyggede skrifter Helvetica og Helvetica-Bold (WinAnsiEncoding: æøå, é, €, –).
// Teksten kan markeres og søges i. Ingen skriftfiler og ingen afhængigheder. Bredder fra Adobes Helvetica-metrik.
import type { Deflate } from './pdf';

export const A4 = { width: 595.28, height: 841.89 };
export type Rgb = [number, number, number];

/** Helvetica-bredder (1/1000 em) for tegn 32–126. */
const REGULAR = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584,
  584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278,
  278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500,
  500, 334, 260, 334, 584,
];
const BOLD = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584,
  584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333,
  278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556,
  500, 389, 280, 389, 584,
];
/** Udvalgte tegn uden for ASCII: [regulær, fed]. */
const EXTRA: Record<string, [number, number]> = {
  æ: [889, 889], ø: [611, 611], å: [556, 556], Æ: [1000, 1000], Ø: [778, 778], Å: [667, 722], é: [556, 556], è: [556, 556], ü: [556, 611],
  ö: [556, 611], ä: [556, 556], Ü: [722, 722], Ö: [778, 778], Ä: [667, 722], '€': [556, 556], '–': [556, 556], '—': [1000, 1000], '§': [556, 556],
  '°': [400, 400], '·': [278, 278], '×': [584, 584], '’': [222, 278], '‘': [222, 278], '“': [333, 500], '”': [333, 500], '•': [350, 350], '…': [1000, 1000],
  ' ': [278, 278],
};

/** WinAnsi-koder for tegn, hvor de afviger fra Latin-1. */
const WIN_ANSI: Record<string, number> = { '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97 };

function winAnsiByte(ch: string): number {
  if (ch in WIN_ANSI) return WIN_ANSI[ch];
  const code = ch.codePointAt(0)!;
  if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff)) return code;
  return 0x3f; // "?" for tegn, skriften ikke har.
}

export function textWidth(text: string, size: number, bold = false): number {
  let w = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    if (code >= 32 && code <= 126) w += (bold ? BOLD : REGULAR)[code - 32];
    else w += EXTRA[ch]?.[bold ? 1 : 0] ?? 556;
  }
  return (w * size) / 1000;
}

/** Bryder tekst i linjer, der højst er `max` pt brede (ved mellemrum; meget lange ord brydes hårdt). Respekterer \n. */
export function wrapText(text: string, max: number, size: number, bold = false): string[] {
  const out: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (textWidth(candidate, size, bold) <= max) {
        line = candidate;
        continue;
      }
      if (line) out.push(line);
      line = '';
      let rest = word;
      while (textWidth(rest, size, bold) > max) {
        let i = rest.length;
        while (i > 1 && textWidth(rest.slice(0, i), size, bold) > max) i--;
        out.push(rest.slice(0, i));
        rest = rest.slice(i);
      }
      line = rest;
    }
    out.push(line);
  }
  return out;
}

function pdfString(text: string): string {
  let s = '(';
  for (const ch of text) {
    const b = winAnsiByte(ch);
    if (b === 0x28 || b === 0x29 || b === 0x5c) s += `\\${String.fromCharCode(b)}`;
    else if (b < 0x20 || b > 0x7e) s += `\\${b.toString(8).padStart(3, '0')}`;
    else s += String.fromCharCode(b);
  }
  return `${s})`;
}

const n = (v: number) => (Math.round(v * 100) / 100).toString();
const color = (c: Rgb) => c.map((v) => n(v)).join(' ');

export interface TextOptions {
  size: number;
  bold?: boolean;
  color?: Rgb;
}

/** Én side. Koordinater i pt fra øverste venstre hjørne (y nedad), som en tekstbehandler. */
export class PdfPage {
  readonly ops: string[] = [];

  text(x: number, top: number, text: string, o: TextOptions) {
    if (!text) return;
    const y = A4.height - top - o.size * 0.8;
    this.ops.push(`BT /${o.bold ? 'F2' : 'F1'} ${n(o.size)} Tf ${color(o.color ?? [0, 0, 0])} rg ${n(x)} ${n(y)} Td ${pdfString(text)} Tj ET`);
  }

  textRight(right: number, top: number, text: string, o: TextOptions) {
    this.text(right - textWidth(text, o.size, o.bold), top, text, o);
  }

  line(x1: number, top1: number, x2: number, top2: number, width = 0.5, c: Rgb = [0, 0, 0]) {
    this.ops.push(`${n(width)} w ${color(c)} RG ${n(x1)} ${n(A4.height - top1)} m ${n(x2)} ${n(A4.height - top2)} l S`);
  }

  /** Stiplet linje (fx skærelinje mellem plader). */
  dashedLine(x1: number, top1: number, x2: number, top2: number, width = 0.5, c: Rgb = [0.5, 0.5, 0.5], dash: [number, number] = [4, 3]) {
    this.ops.push(`[${n(dash[0])} ${n(dash[1])}] 0 d`);
    this.line(x1, top1, x2, top2, width, c);
    this.ops.push('[] 0 d');
  }

  /** Ramme uden fyld. */
  strokeRect(x: number, top: number, w: number, h: number, width = 0.75, c: Rgb = [0, 0, 0]) {
    this.ops.push(`${n(width)} w ${color(c)} RG ${n(x)} ${n(A4.height - top - h)} ${n(w)} ${n(h)} re S`);
  }

  rect(x: number, top: number, w: number, h: number, c: Rgb) {
    this.ops.push(`${color(c)} rg ${n(x)} ${n(A4.height - top - h)} ${n(w)} ${n(h)} re f`);
  }

  image(name: string, x: number, top: number, w: number, h: number) {
    this.ops.push(`q ${n(w)} 0 0 ${n(h)} ${n(x)} ${n(A4.height - top - h)} cm /${name} Do Q`);
  }
}

export interface PdfImage {
  name: string;
  /** RGB uden alfa, række for række. */
  rgb: Uint8Array;
  width: number;
  height: number;
}

/** Samler siderne til en PDF 1.4. Billeder komprimeres med FlateDecode; tekst står ukomprimeret (let at tjekke). */
export async function buildTextPdf(pages: PdfPage[], images: PdfImage[], meta: { title: string; deflate: Deflate }): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (data: Uint8Array | string) => {
    const bytes = typeof data === 'string' ? latin1(data) : data;
    chunks.push(bytes);
    length += bytes.length;
  };
  const obj = (id: number, body: string | Uint8Array[], dict?: string) => {
    offsets[id] = length;
    if (typeof body === 'string') push(`${id} 0 obj\n${body}\nendobj\n`);
    else {
      push(`${id} 0 obj\n${dict}\nstream\n`);
      for (const b of body) push(b);
      push('\nendstream\nendobj\n');
    }
  };

  // 1 katalog, 2 sidetræ, 3–4 skrifter, 5 info, derefter billeder og sider.
  const imageIds = images.map((_, i) => 6 + i);
  const pageIds = pages.map((_, i) => 6 + images.length + i * 2);
  const xobjects = images.map((img, i) => `/${img.name} ${imageIds[i]} 0 R`).join(' ');
  const resources = `<< /Font << /F1 3 0 R /F2 4 0 R >>${images.length ? ` /XObject << ${xobjects} >>` : ''} >>`;

  push('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`);
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  obj(5, `<< /Title ${pdfString(meta.title)} /Producer (NoCloudKit) >>`);
  for (const [i, img] of images.entries()) {
    const data = await meta.deflate(img.rgb);
    obj(imageIds[i], [data], `<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${data.length} >>`);
  }
  for (const [i, page] of pages.entries()) {
    const content = enc.encode(page.ops.join('\n'));
    obj(pageIds[i], `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.width} ${A4.height}] /Resources ${resources} /Contents ${pageIds[i] + 1} 0 R >>`);
    obj(pageIds[i] + 1, [content], `<< /Length ${content.length} >>`);
  }
  const count = 6 + images.length + pages.length * 2;
  const xref = length;
  let table = `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let id = 1; id < count; id++) table += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  push(`${table}trailer\n<< /Size ${count} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

/** Skriver strengen byte for byte (PDF-syntaks og allerede escapede WinAnsi-strenge er ren ASCII). */
function latin1(s: string): Uint8Array {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
  return out;
}

export function hexToRgb(hex: string): Rgb {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const v = m ? parseInt(m[1], 16) : 0x0b6b4e;
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}
