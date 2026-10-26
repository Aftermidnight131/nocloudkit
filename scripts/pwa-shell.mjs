// Offline-cache, der kan bære mange suiter (besked 017): service workeren precacher kun skallen, og hver side
// får en liste over sine egne filer, så den kan gemmes, første gang den åbnes (src/lib/offline-cache.ts).
//
// - pageAssets(): alle /_astro/-filer, en side bruger – også dem, der først hentes ved eksport (dynamiske imports,
//   Web Workers). Findes ved at følge referencerne fra HTML'en gennem de byggede JS-filer.
// - writeOfflineMeta(): skriver listen i <meta name="nck-offline"> på hver side (kører før CSP og service worker).
// - shellManifestTransform(): skærer Workbox' precache-liste ned til skallen.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Sider i skallen: sprogvalget, forsiderne og offline-siderne. Alt andet hentes og gemmes, når det åbnes. */
export const SHELL_PAGES = ['index.html', 'da/index.html', 'en/index.html', 'da/offline/index.html', 'en/offline/index.html'];
/** Øvrige filer i skallen (ud over de /_astro/-filer, skal-siderne bruger). */
const SHELL_FILES = /^(favicon\.ico|manifest\.webmanifest|icons\/.+)$/;

const META_NAME = 'nck-offline';
const ASSET_IN_HTML = /(?:src|href)="\/(_astro\/[^"]+\.(?:js|css))"/g;
// Referencer i byggede JS-filer: import "./x.js", new URL("/_astro/x.js"), Vites preload-lister "_astro/x.css".
const ASSET_IN_JS = /["'`](?:\.\/|\/_astro\/|_astro\/)([\w.~-]+\.(?:js|css))["'`]/g;

function htmlFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? htmlFiles(p) : p.endsWith('.html') ? [p] : [];
  });
}

/** Alle /_astro/-filer (stier som `_astro/x.js`), som HTML-filen `file` (relativ til dist) bruger direkte eller indirekte. */
export function pageAssets(distDir, file) {
  const html = readFileSync(join(distDir, file), 'utf8').replace(new RegExp(`<meta name="${META_NAME}"[^>]*>`), '');
  const found = new Set();
  const queue = [...html.matchAll(ASSET_IN_HTML)].map((m) => m[1]);
  while (queue.length) {
    const asset = queue.pop();
    if (found.has(asset)) continue;
    found.add(asset);
    if (!asset.endsWith('.js')) continue;
    for (const m of readFileSync(join(distDir, asset), 'utf8').matchAll(ASSET_IN_JS)) queue.push(`_astro/${m[1]}`);
  }
  return [...found].sort();
}

/** Skallens /_astro/-filer. */
export function shellAssets(distDir) {
  return new Set(SHELL_PAGES.flatMap((p) => pageAssets(distDir, p)));
}

/** Skriver hver sides egne filer (uden skallens) i <meta name="nck-offline">. Skal køre før CSP-hashing og Workbox. */
export function writeOfflineMeta(distDir) {
  const shell = shellAssets(distDir);
  for (const file of htmlFiles(distDir)) {
    const rel = relative(distDir, file).replace(/\\/g, '/');
    if (SHELL_PAGES.includes(rel) || rel === '404.html') continue;
    const assets = pageAssets(distDir, rel).filter((a) => !shell.has(a));
    const html = readFileSync(file, 'utf8');
    const meta = `<meta name="${META_NAME}" content="${assets.map((a) => `/${a}`).join(' ')}">`;
    writeFileSync(file, html.replace('</head>', `${meta}</head>`));
  }
}

/**
 * Workbox-transform: kun skallen precaches. Erstatter @vite-pwa/astro's egen transform (der kun kører, når ingen
 * er sat), så `x/index.html` omskrives her til `x/` på samme måde.
 */
export function shellManifestTransform(distDir) {
  return async (entries) => {
    const shell = shellAssets(distDir);
    const seen = new Set();
    const manifest = [];
    for (const e of entries) {
      const url = e.url.replace(/^\//, '');
      const keep = SHELL_PAGES.includes(url) || SHELL_FILES.test(url) || shell.has(url);
      if (!keep) continue;
      const out = url.endsWith('index.html') ? { ...e, url: url.replace(/index\.html$/, '') || '/' } : { ...e, url };
      if (seen.has(out.url)) continue;
      seen.add(out.url);
      manifest.push(out);
    }
    return { manifest, warnings: [] };
  };
}
