// Lighthouse på alle værktøjssider (da og en, mobil og desktop) mod `astro preview`. Fejler, hvis en kategori er under 90.
// Kør lokalt: npm run lighthouse (eller LIGHTHOUSE_BASE=https://<domæne> for det udgivne site). Køres ikke i CI (tallene svinger på delte runnere og koster minutter).
//
// Lighthouse er IKKE en afhængighed i package.json: den henter axe-core (MPL-2.0), som ligger uden for de tilladte
// licenser. Den installeres i en mappe uden for repoet (operativsystemets temp-mappe) første gang og ender aldrig i
// repoet eller i det byggede site. Chromium kommer fra Playwright og startes med en debug-port, som Lighthouse kobler sig på.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const LIGHTHOUSE = 'lighthouse@13.5.0';
const PREVIEW_PORT = 4329;
const DEBUG_PORT = 9339;
const MIN = 90;
/** Valgfrit: kun disse sider, fx `npm run lighthouse -- /da/qr-kode-generator/`. */
const ONLY = process.argv.slice(2).filter((a) => a.startsWith('/'));
const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo'];
const PAGES = [
  '/da/qr-kode-generator/', '/en/qr-code-generator/',
  '/da/vcard-visitkort/', '/en/vcard-business-card/',
  '/da/stregkode-generator/', '/en/barcode-generator/',
  '/da/favicon-generator/', '/en/favicon-generator/',
  '/da/csv-renser/', '/en/csv-cleaner/',
  '/da/e-mailsignatur/', '/en/email-signature-generator/',
  '/da/faktura-generator/', '/en/invoice-generator/',
  // ClassKit
  '/da/undervisning/', '/en/classroom-tools/',
  '/da/navnehjul/', '/en/wheel-spinner/',
  '/da/holdinddeler/', '/en/team-generator/',
  '/da/timer/', '/en/classroom-timer/',
  '/da/kast-terning/', '/en/dice-roller/',
  '/da/tilfaeldigt-tal/', '/en/random-number-generator/',
  '/da/bankoplader/', '/en/bingo-card-generator/',
  '/da/ordbingo/', '/en/word-bingo-generator/',
];

/** Kører en fast kommando (ingen brugerinput) gennem skallen, så npx/npm også findes på Windows. */
function run(command) {
  const r = spawnSync(command, { stdio: 'inherit', shell: true });
  if (r.status !== 0) throw new Error(`${command} fejlede`);
}

/** Lighthouse fra en cache-mappe uden for repoet; installeres første gang. */
async function loadLighthouse() {
  const dir = join(tmpdir(), `offsky-${LIGHTHOUSE.replace('@', '-')}`);
  if (!existsSync(join(dir, 'node_modules', 'lighthouse'))) {
    console.log(`Installerer ${LIGHTHOUSE} i ${dir} …`);
    run(`npm install --prefix "${dir}" --no-save --no-audit --no-fund ${LIGHTHOUSE}`);
  }
  const require = createRequire(join(dir, 'package.json'));
  const lighthouse = (await import(pathToFileURL(require.resolve('lighthouse')).href)).default;
  const desktop = (await import(pathToFileURL(require.resolve('lighthouse/core/config/desktop-config.js')).href)).default;
  return { lighthouse, desktop };
}

async function waitFor(url, ms = 30_000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // Serveren er ikke klar endnu.
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`${url} svarer ikke`);
}

function stop(child) {
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  else child.kill();
}

const { lighthouse, desktop } = await loadLighthouse();
/** Valgfrit: mål et udgivet site i stedet for en lokal preview, fx `LIGHTHOUSE_BASE=https://<domæne>` (intet bygges). */
const REMOTE = process.env.LIGHTHOUSE_BASE?.replace(/\/$/, '');
let preview = null;
if (!REMOTE) {
  console.log('Bygger …');
  run('npx astro build');
  preview = spawn(`npx astro preview --port ${PREVIEW_PORT}`, { stdio: 'ignore', shell: true });
}
const base = REMOTE ?? `http://localhost:${PREVIEW_PORT}`;
const browser = await chromium.launch({ args: [`--remote-debugging-port=${DEBUG_PORT}`] });
const rows = [];
try {
  await waitFor(`${base}/da/`);
  for (const formFactor of ['mobile', 'desktop']) {
    for (const path of ONLY.length ? ONLY : PAGES) {
      // Lokalt blokeres Web Analytics, så målinger fra localhost aldrig sendes til Cloudflare.
      const flags = { port: DEBUG_PORT, logLevel: 'error', onlyCategories: CATEGORIES, ...(REMOTE ? {} : { blockedUrlPatterns: ['*cloudflareinsights.com*'] }) };
      const { lhr } = await lighthouse(`${base}${path}`, flags, formFactor === 'desktop' ? desktop : undefined);
      const scores = Object.fromEntries(CATEGORIES.map((c) => [c, Math.round(lhr.categories[c].score * 100)]));
      const tbt = lhr.audits['total-blocking-time']?.displayValue ?? '';
      rows.push({ formFactor, path, ...scores, tbt });
      const lcp = lhr.audits['largest-contentful-paint']?.displayValue ?? '';
      const cls = lhr.audits['cumulative-layout-shift']?.displayValue ?? '';
      console.log(formFactor.padEnd(8), path.padEnd(32), CATEGORIES.map((c) => String(scores[c]).padStart(4)).join(''), ` TBT ${tbt}  LCP ${lcp}  CLS ${cls}`);
    }
  }
} finally {
  await browser.close();
  if (preview) stop(preview);
}

const failing = rows.filter((r) => CATEGORIES.some((c) => r[c] < MIN));
console.log(`\nKategorier: ${CATEGORIES.join(', ')}. Grænse: ${MIN}.`);
if (failing.length) {
  console.error(`Under ${MIN} (${failing.length}):`);
  for (const r of failing) console.error(`  ${r.formFactor} ${r.path}: ${CATEGORIES.filter((c) => r[c] < MIN).map((c) => `${c} ${r[c]}`).join(', ')}`);
  process.exitCode = 1;
} else {
  console.log('Alle sider er på mindst 90 i alle kategorier.');
}
