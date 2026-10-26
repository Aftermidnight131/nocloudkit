// Tester opgradering af service workeren fra én version af sitet til en anden (besked 017): en bruger med den gamle
// service worker og en åben side må ikke ende med en blanding af gammel og ny kode.
//
// Brug: node scripts/test-sw-upgrade.mjs <gammel-dist> [ny-dist]
//   fx byg den forrige commit i en midlertidig git worktree og giv dens dist/ som første argument.
//
// Forløb (Chromium): besøg QR-værktøjet og CSV-renseren med den gamle version → serveren skifter til den nye →
// genindlæs → den nye service worker tager over og siden genindlæses → tjek, at alle filer kommer fra den nye
// version, at ingen forespørgsler fejler, at værktøjet virker online og offline, og at den gamle precache er ryddet.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

const [oldDist, newDist = 'dist'] = process.argv.slice(2).map((p) => resolve(p));
if (!oldDist) {
  console.error('Brug: node scripts/test-sw-upgrade.mjs <gammel-dist> [ny-dist]');
  process.exit(1);
}
const PORT = 4340;
const BASE = `http://localhost:${PORT}`;
let server;

async function serve(dir) {
  server?.kill();
  if (server) await new Promise((r) => server.once('exit', r));
  server = spawn(process.execPath, ['e2e/serve.mjs', String(PORT), dir], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r) => server.stdout.once('data', r));
}

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok });
  console.log(`${ok ? 'OK  ' : 'FEJL'} ${name}${detail ? ` – ${detail}` : ''}`);
}

const scriptsOf = (html) => [...html.matchAll(/(?:src|href)="\/(_astro\/[^"]+)"/g)].map((m) => m[1]);

await serve(oldDist);
const browser = await chromium.launch();
const context = await browser.newContext();
const page = await context.newPage();

// 1. Gammel version: service workeren precacher hele sitet.
await page.goto(`${BASE}/da/qr-kode-generator/`);
await page.evaluate(() => navigator.serviceWorker.ready);
await page.waitForFunction(() => !!navigator.serviceWorker.controller || location.reload());
await page.waitForFunction(() => !!navigator.serviceWorker.controller);
await page.goto(`${BASE}/da/csv-renser/`);
const oldPrecache = await page.evaluate(async () => {
  const names = await caches.keys();
  const urls = [];
  for (const n of names) for (const r of await (await caches.open(n)).keys()) urls.push(new URL(r.url).pathname);
  return urls;
});
check('gammel version: hele sitet ligger i precachen', oldPrecache.includes('/da/csv-renser/'), `${oldPrecache.length} adresser`);
await page.goto(`${BASE}/da/qr-kode-generator/`);
const oldSw = await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL);

// 2. Ny version udrulles. Alt, der sker herefter, logges.
await serve(newDist);
const failed = [];
// /_astro/-filer pr. sideindlæsning: hver indlæsning skal bruge én version – aldrig en blanding.
const loads = [];
context.on('requestfailed', (r) => failed.push(`${r.url()} (${r.failure()?.errorText})`));
context.on('response', (r) => {
  if (r.status() >= 400) failed.push(`${r.url()} (${r.status()})`);
  const url = new URL(r.url());
  if (url.pathname.startsWith('/_astro/') && !r.request().serviceWorker() && r.frame() === page.mainFrame()) loads.at(-1)?.add(url.pathname.slice(1));
});
page.on('framenavigated', (f) => {
  if (f === page.mainFrame()) loads.push(new Set());
});
let reloads = 0;
page.on('load', () => reloads++);
await page.reload();
// Den nye service worker installeres, tager over (skipWaiting + clientsClaim), og registerSW genindlæser siden.
await page.waitForFunction(() => document.documentElement.dataset.offlineReady === 'true', null, { timeout: 30_000 });
check('siden blev genindlæst af den nye service worker', reloads >= 2, `${reloads} indlæsninger`);

// 3. Siden kører nu udelukkende ny kode.
const newHtml = readFileSync(resolve(newDist, 'da/qr-kode-generator/index.html'), 'utf8');
const pageScripts = await page.evaluate(() =>
  [...document.querySelectorAll('script[src], link[rel="stylesheet"]')].map((el) => new URL(el.src || el.href).pathname.slice(1)),
);
check('sidens filer er den nye versions', pageScripts.every((s) => scriptsOf(newHtml).includes(s)), pageScripts.join(', '));
const exists = (dir, a) => {
  try {
    readFileSync(resolve(dir, a));
    return true;
  } catch {
    return false;
  }
};
for (const [i, files] of loads.entries()) {
  const version = [...files].every((a) => exists(newDist, a)) ? 'ny' : [...files].every((a) => exists(oldDist, a)) ? 'gammel' : 'BLANDET';
  check(`indlæsning ${i + 1} bruger én version (${version})`, version !== 'BLANDET', [...files].join(', '));
}
const last = [...(loads.at(-1) ?? [])];
check('sidste indlæsning kører den nye version', last.length > 0 && last.every((a) => exists(newDist, a)));
check('ingen forespørgsler fejlede', failed.length === 0, failed.join(', '));

const caches1 = await page.evaluate(async () => {
  const out = {};
  for (const n of await caches.keys()) out[n] = (await (await caches.open(n)).keys()).map((r) => new URL(r.url).pathname);
  return out;
});
const precacheName = Object.keys(caches1).find((n) => n.includes('precache'));
check('den gamle precache er ryddet (kun skallen er tilbage)', !caches1[precacheName].includes('/da/csv-renser/'), JSON.stringify(Object.fromEntries(Object.entries(caches1).map(([k, v]) => [k, v.length]))));
check('ny service worker styrer siden', (await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)) === oldSw, 'samme adresse /sw.js, nyt indhold');

// 4. Værktøjet virker med den nye kode – også offline.
async function qrWorks() {
  await page.locator('[data-qr-tool][data-ready="true"], [data-qr-tool]').first().waitFor();
  await page.locator('#qr-url').fill('https://eksempel.test/opgradering');
  await page.waitForFunction(() => document.querySelector('[data-status]')?.getAttribute('data-state') === 'verified', null, { timeout: 15_000 });
  return true;
}
check('QR-værktøjet virker online efter opgraderingen', await qrWorks().catch(() => false));
await context.setOffline(true);
await page.reload();
check('QR-værktøjet virker offline efter opgraderingen', await qrWorks().catch(() => false));
await page.goto(`${BASE}/da/csv-renser/`);
const csvTitle = await page.locator('h1').textContent();
check('CSV-renseren (kun åbnet med den gamle version) viser offline-siden', /offline/i.test(csvTitle ?? ''), csvTitle ?? '');

await browser.close();
server.kill();
const failures = results.filter((r) => !r.ok).length;
console.log(failures ? `\n${failures} tjek fejlede` : `\nAlle ${results.length} tjek bestået`);
process.exit(failures ? 1 : 0);
