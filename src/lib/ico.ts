// ICO-skriver i PNG-i-ICO-format (understøttet af alle nuværende browsere og Windows Vista+). Ingen afhængigheder.

export interface IcoImage {
  /** Bredde og højde i px (1–256). */
  size: number;
  png: Uint8Array;
}

export function buildIco(images: IcoImage[]): Uint8Array {
  const headerSize = 6 + 16 * images.length;
  const total = headerSize + images.reduce((n, i) => n + i.png.length, 0);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0, true); // reserveret
  view.setUint16(2, 1, true); // type: ikon
  view.setUint16(4, images.length, true);

  let offset = headerSize;
  images.forEach((img, i) => {
    if (img.size < 1 || img.size > 256) throw new Error(`Ugyldig ikonstørrelse: ${img.size}`);
    const e = 6 + 16 * i;
    // 256 skrives som 0 i ICO-formatet.
    view.setUint8(e, img.size === 256 ? 0 : img.size);
    view.setUint8(e + 1, img.size === 256 ? 0 : img.size);
    view.setUint8(e + 2, 0); // ingen palet
    view.setUint8(e + 3, 0);
    view.setUint16(e + 4, 1, true); // farveplaner
    view.setUint16(e + 6, 32, true); // bit pr. pixel
    view.setUint32(e + 8, img.png.length, true);
    view.setUint32(e + 12, offset, true);
    out.set(img.png, offset);
    offset += img.png.length;
  });
  return out;
}

/** Læser ICO-headeren: størrelse og byte-position for hvert billede. Bruges af tests. */
export function readIcoDirectory(ico: Uint8Array): { width: number; height: number; offset: number; length: number }[] {
  const view = new DataView(ico.buffer, ico.byteOffset, ico.byteLength);
  if (view.getUint16(0, true) !== 0 || view.getUint16(2, true) !== 1) throw new Error('Ikke en ICO-fil');
  const count = view.getUint16(4, true);
  return Array.from({ length: count }, (_, i) => {
    const e = 6 + 16 * i;
    return {
      width: view.getUint8(e) || 256,
      height: view.getUint8(e + 1) || 256,
      length: view.getUint32(e + 8, true),
      offset: view.getUint32(e + 12, true),
    };
  });
}
