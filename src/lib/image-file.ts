// Indlæsning af et billede, brugeren vælger (logo, ikonkilde): PNG, JPG eller SVG som data-URL.
// SVG renses (scripts, foreignObject, on*-attributter og eksterne href fjernes) og forbliver vektor.
import { sanitizeSvg } from './svg-sanitize';

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/svg+xml'];

export function isSvgFile(file: File): boolean {
  return file.type === 'image/svg+xml' || /\.svg$/i.test(file.name);
}

/**
 * Læser billedet som data-URL. SVG renses (scripts, foreignObject, on*-attributter og eksterne href fjernes) og forbliver vektor.
 * SVG uden bredde/højde får en størrelse, så alle browsere kan tegne det på canvas.
 */
export async function readImageFile(file: File): Promise<string> {
  const isSvg = isSvgFile(file);
  if (!isSvg && !IMAGE_TYPES.includes(file.type)) throw new Error('Ikke-understøttet filtype');

  let url: string;
  if (isSvg) {
    const clean = sanitizeSvg(await file.text());
    if (!clean) throw new Error('Ugyldig SVG');
    const doc = new DOMParser().parseFromString(clean, 'image/svg+xml');
    const svg = doc.documentElement;
    if (svg.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) throw new Error('Ugyldig SVG');
    const hasSize = (attr: string) => /^\d+(\.\d+)?(px)?$/.test(svg.getAttribute(attr) ?? '');
    if (!hasSize('width') || !hasSize('height')) {
      const vb = (svg.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number);
      const [w, h] = vb.length === 4 && vb[2] > 0 && vb[3] > 0 ? [vb[2], vb[3]] : [1, 1];
      const scale = 512 / Math.max(w, h);
      svg.setAttribute('width', String(Math.round(w * scale)));
      svg.setAttribute('height', String(Math.round(h * scale)));
    }
    const xml = new XMLSerializer().serializeToString(svg);
    const bytes = new TextEncoder().encode(xml);
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    url = `data:image/svg+xml;base64,${btoa(bin)}`;
  } else {
    url = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  // Sikrer at browseren faktisk kan vise billedet, før vi bruger det.
  await new Promise<void>((resolve, reject) => {
    const img = new Image();
    img.onload = () => (img.naturalWidth > 0 ? resolve() : reject(new Error('Tomt billede')));
    img.onerror = () => reject(new Error('Kunne ikke indlæse logo'));
    img.src = url;
  });
  return url;
}
