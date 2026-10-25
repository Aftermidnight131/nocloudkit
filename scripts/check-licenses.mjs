// Licenstjek: fejler (exit 1), hvis en installeret pakke – også indirekte – har en licens uden for MIT, Apache-2.0,
// BSD eller ISC. Et "OR"-udtryk godkendes, når mindst én af licenserne er tilladt (fx DOMPurify "MPL-2.0 OR Apache-2.0").
// Byggeværktøjer, der ikke ender i den færdige side, kan undtages nedenfor med en begrundelse. Alt, der kan nås fra
// de pakker, der sendes til browseren, skal altid have en tilladt licens – også hvis det står på undtagelseslisten.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

const ALLOWED = /^(MIT|Apache-2\.0|ISC|BSD-[23]-Clause|0BSD|BSD)$/;

/** Godkendt af Jakob 2026-10-24 (se docs/BESLUTNINGER.md): kun byggeværktøjer, intet sendes til browseren. */
const BUILD_ONLY = {
  '@isaacs/cliui': 'BlueOak-1.0.0 (tilladende); terminal-output i glob, bruges kun under byg/test',
  argparse: 'Python-2.0 (tilladende); YAML-læser i Astros byggekæde',
  'caniuse-lite': 'CC-BY-4.0; browserdata til Browserslist under byg',
  glob: 'BlueOak-1.0.0 (tilladende); filsøgning i byggeværktøjer',
  jackspeak: 'BlueOak-1.0.0 (tilladende); kommandolinje-parser i glob',
  'lru-cache': 'BlueOak-1.0.0 (tilladende); cache i byggeværktøjer',
  'mdn-data': 'CC0-1.0 (public domain); CSS-data til csso/svgo under byg',
  minimatch: 'BlueOak-1.0.0 (tilladende); mønstre i byggeværktøjer',
  minipass: 'BlueOak-1.0.0 (tilladende); streams i byggeværktøjer',
  'package-json-from-dist': 'BlueOak-1.0.0 (tilladende); hjælper i glob',
  'path-scurry': 'BlueOak-1.0.0 (tilladende); stier i glob',
  sax: 'BlueOak-1.0.0 (tilladende); XML-læser i svgo under byg',
  'zod-to-ts': 'intet license-felt (MIT i repoet); typer i @astrojs/check',
};

/**
 * sharp (Astros valgfrie billedbibliotek) installerer en platformspakke med libvips (LGPL-3.0-or-later).
 * Den bruges aldrig: Astro er sat op med passthroughImageService, hvilket tjekkes herunder.
 */
const SHARP_PLATFORM = /^@img\/sharp-(libvips-)?(darwin|linux|linuxmusl|win32|wasm32)/;

const cwd = process.cwd();
const root = join(cwd, 'node_modules');
/** Pakkemappe → { id, license } for alle installerede pakker. */
const installed = new Map();

function licenseOf(pkg) {
  const l = pkg.license ?? pkg.licenses;
  if (!l) return null;
  if (typeof l === 'string') return l;
  if (Array.isArray(l)) return l.map((x) => x.type ?? x).join(' OR ');
  return l.type ?? JSON.stringify(l);
}

function isAllowed(expr) {
  if (!expr) return false;
  const clean = expr.replace(/[()]/g, '').trim();
  if (clean.includes(' OR ')) return clean.split(' OR ').some((p) => isAllowed(p));
  if (clean.includes(' AND ')) return clean.split(' AND ').every((p) => ALLOWED.test(p.trim()));
  return ALLOWED.test(clean);
}

function walk(dir) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.')) continue;
    const p = join(dir, name);
    if (name.startsWith('@')) {
      walk(p);
      continue;
    }
    const pj = join(p, 'package.json');
    if (existsSync(pj)) {
      try {
        const pkg = JSON.parse(readFileSync(pj, 'utf8'));
        if (pkg.name) installed.set(p, { name: pkg.name, id: `${pkg.name}@${pkg.version}`, license: licenseOf(pkg), pkg });
      } catch {}
    }
    walk(join(p, 'node_modules'));
  }
}

/** Finder den installerede pakke `name` set fra mappen `from` (Nodes opslag: nærmeste node_modules opad). */
function resolve(from, name) {
  for (let dir = from; dir.startsWith(cwd); dir = dirname(dir)) {
    const p = join(dir, 'node_modules', name);
    if (installed.has(p)) return p;
    if (dir === cwd) break;
  }
  return null;
}

walk(root);

// Pakker, der sendes til browseren: alle runtime-afhængigheder undtagen Astro selv (byggeværktøjet), og alt, de trækker med.
const own = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'));
const browser = new Set();
const queue = Object.keys(own.dependencies ?? {})
  .filter((n) => n !== 'astro')
  .map((n) => resolve(cwd, n));
while (queue.length) {
  const p = queue.pop();
  if (!p || browser.has(p)) continue;
  browser.add(p);
  const { pkg } = installed.get(p);
  for (const dep of Object.keys({ ...pkg.dependencies, ...pkg.optionalDependencies })) queue.push(resolve(p, dep));
}

const problems = [];
const excepted = [];
for (const [p, { name, id, license }] of installed) {
  if (isAllowed(license)) continue;
  const reason = BUILD_ONLY[name] ?? (SHARP_PLATFORM.test(name) ? 'libvips til sharp; sharp bruges ikke (passthroughImageService)' : null);
  if (browser.has(p)) problems.push(`${id}: license = ${JSON.stringify(license)} – sendes til browseren`);
  else if (!reason) problems.push(`${id}: license = ${JSON.stringify(license)} – ikke på undtagelseslisten`);
  else excepted.push(`${id}: ${reason}`);
}

const usesSharp = [...installed.values()].some((x) => SHARP_PLATFORM.test(x.name));
if (usesSharp && !/passthroughImageService\(\)/.test(readFileSync(join(cwd, 'astro.config.ts'), 'utf8'))) {
  problems.push('astro.config.ts bruger ikke passthroughImageService(), så sharp (LGPL-3.0-or-later via libvips) kan komme i brug');
}

console.log(`${installed.size} pakker gennemgået, ${browser.size} sendes til browseren.`);
if (excepted.length) {
  console.log(`Undtaget som byggeværktøjer (${excepted.length}):`);
  for (const line of excepted.sort()) console.log(`  ${line}`);
}
if (problems.length) {
  console.error(`\nLicenstjekket fejlede (${problems.length}):`);
  for (const line of problems.sort()) console.error(`  ${line}`);
  console.error('Kun MIT, Apache-2.0, BSD og ISC er tilladt. Stop og spørg Jakob (CLAUDE.md, "Licenser").');
  process.exitCode = 1;
} else {
  console.log('Licenstjek OK.');
}
