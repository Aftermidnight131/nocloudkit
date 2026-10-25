// Minimal PDF-skriver: én side med ét RGB-billede (FlateDecode). Ingen afhængigheder.

export type Deflate = (data: Uint8Array) => Promise<Uint8Array>;

/** zlib-komprimering (det format, FlateDecode forventer) via browserens/Nodes CompressionStream. */
export const deflate: Deflate = async (data) => {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
};

export const MM_TO_PT = 72 / 25.4;

export interface ImagePdfOptions {
  /** Pixeldata uden alfa: 3 bytes pr. pixel, række for række. */
  rgb: Uint8Array;
  width: number;
  height: number;
  /** Sidestørrelse i mm. Standard: A4. */
  pageMm?: [number, number];
  /** Billedets bredde på siden i mm. Billedet centreres. */
  imageMm: number;
  title?: string;
  deflate?: Deflate;
}

/** Fjerner alfakanalen ved at lægge billedet oven på en hvid baggrund. */
export function rgbaToRgb(rgba: Uint8ClampedArray | Uint8Array): Uint8Array {
  const out = new Uint8Array((rgba.length / 4) * 3);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
    const a = rgba[i + 3] / 255;
    out[j] = Math.round(rgba[i] * a + 255 * (1 - a));
    out[j + 1] = Math.round(rgba[i + 1] * a + 255 * (1 - a));
    out[j + 2] = Math.round(rgba[i + 2] * a + 255 * (1 - a));
  }
  return out;
}

function pdfString(value: string): string {
  // Kun ASCII i metadata; resten erstattes, så filen forbliver gyldig uden tekstkodning.
  return `(${value.replace(/[^\x20-\x7e]/g, '?').replace(/([\\()])/g, '\\$1')})`;
}

export async function buildImagePdf(opts: ImagePdfOptions): Promise<Uint8Array> {
  const { rgb, width, height, imageMm, title = 'QR', pageMm = [210, 297] } = opts;
  if (rgb.length !== width * height * 3) throw new Error('rgb har forkert længde');
  const compressed = await (opts.deflate ?? deflate)(rgb);

  const pageW = pageMm[0] * MM_TO_PT;
  const pageH = pageMm[1] * MM_TO_PT;
  const drawW = imageMm * MM_TO_PT;
  const drawH = drawW * (height / width);
  const x = (pageW - drawW) / 2;
  const y = (pageH - drawH) / 2;
  const n = (v: number) => v.toFixed(2);
  const content = `q ${n(drawW)} 0 0 ${n(drawH)} ${n(x)} ${n(y)} cm /Im1 Do Q`;

  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (part: string | Uint8Array) => {
    const bytes = typeof part === 'string' ? enc.encode(part) : part;
    chunks.push(bytes);
    length += bytes.length;
  };
  const obj = (body: string | (string | Uint8Array)[]) => {
    offsets.push(length);
    push(`${offsets.length} 0 obj\n`);
    for (const p of Array.isArray(body) ? body : [body]) push(p);
    push('\nendobj\n');
  };

  // Binær kommentar efter headeren fortæller værktøjer, at filen indeholder binære data.
  push(new Uint8Array([...enc.encode('%PDF-1.4\n%'), 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  obj('<< /Type /Catalog /Pages 2 0 R >>');
  obj('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(pageW)} ${n(pageH)}] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>`);
  obj([
    `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${compressed.length} >>\nstream\n`,
    compressed,
    '\nendstream',
  ]);
  obj(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  obj(`<< /Title ${pdfString(title)} /Producer (NoCloudKit) >>`);

  const xrefStart = length;
  const size = offsets.length + 1;
  push(`xref\n0 ${size}\n0000000000 65535 f \n`);
  for (const off of offsets) push(`${String(off).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size ${size} /Root 1 0 R /Info ${offsets.length} 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}
