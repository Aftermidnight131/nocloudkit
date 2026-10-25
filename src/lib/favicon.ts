// Favicon-pakken: filnavne, manifest, HTML-kodestykke og tjek af den sikre zone i maskable-ikonet. Ren logik uden DOM.

export interface FaviconFile {
  name: string;
  size: number;
  /** Hvad billedet bruges til; styrer baggrund og placering. */
  kind: 'favicon' | 'apple' | 'android' | 'maskable';
}

/** PNG-filerne i pakken. favicon.ico (16/32/48) og manifest/HTML kommer oveni. */
export const PNG_FILES: FaviconFile[] = [
  { name: 'favicon-16x16.png', size: 16, kind: 'favicon' },
  { name: 'favicon-32x32.png', size: 32, kind: 'favicon' },
  { name: 'apple-touch-icon.png', size: 180, kind: 'apple' },
  { name: 'android-chrome-192x192.png', size: 192, kind: 'android' },
  { name: 'android-chrome-512x512.png', size: 512, kind: 'android' },
  { name: 'maskable-512x512.png', size: 512, kind: 'maskable' },
];

export const ICO_SIZES = [16, 32, 48] as const;

/** Anbefalet mindste kildestørrelse; mindre billeder bliver uskarpe i 512-ikonerne. */
export const MIN_SOURCE_PX = 512;

/** Maskable-ikoner: kun en cirkel med 80 % diameter er garanteret synlig (W3C). */
export const SAFE_ZONE_DIAMETER = 0.8;

export interface ManifestInput {
  name: string;
  shortName: string;
  themeColor: string;
  backgroundColor: string;
}

export function buildManifest(m: ManifestInput): string {
  const manifest = {
    name: m.name,
    short_name: m.shortName || m.name,
    icons: [
      { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
      { src: '/maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    theme_color: m.themeColor,
    background_color: m.backgroundColor,
    display: 'standalone',
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

export function buildHeadSnippet(themeColor: string): string {
  return [
    '<link rel="icon" href="/favicon.ico" sizes="48x48">',
    '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
    '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
    '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">',
    '<link rel="manifest" href="/site.webmanifest">',
    `<meta name="theme-color" content="${themeColor}">`,
    '',
  ].join('\n');
}

/**
 * Andel af det synlige indhold (alfa over tærsklen), der ligger uden for den sikre zone i et kvadratisk billede.
 * `alpha` er én værdi pr. pixel (0–255), række for række.
 */
export function outsideSafeZone(alpha: ArrayLike<number>, size: number, threshold = 16): number {
  const center = size / 2;
  const radius = (size * SAFE_ZONE_DIAMETER) / 2;
  let visible = 0;
  let outside = 0;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      if (alpha[y * size + x] <= threshold) continue;
      visible++;
      const dx = x + 0.5 - center;
      const dy = y + 0.5 - center;
      if (dx * dx + dy * dy > radius * radius) outside++;
    }
  return visible ? outside / visible : 0;
}

/** Placering af kilden i et kvadrat: bevar forholdet, centrér, og hold `padding` (andel pr. side) fri. */
export function fitContain(srcW: number, srcH: number, box: number, padding = 0): { x: number; y: number; w: number; h: number } {
  const inner = box * (1 - 2 * padding);
  const scale = Math.min(inner / srcW, inner / srcH);
  const w = srcW * scale;
  const h = srcH * scale;
  return { x: (box - w) / 2, y: (box - h) / 2, w, h };
}
