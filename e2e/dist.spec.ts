// Tjek af det byggede site i dist/ (kører efter `astro build`, ligesom resten af e2e). Ingen browser.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { expect, test } from './fixtures';
import { SITE } from '../src/config/site';
import { SHELL_PAGES, pageAssets, shellAssets } from '../scripts/pwa-shell.mjs';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

const statSafe = (p: string) => {
  try {
    return statSync(p).isFile();
  } catch {
    return false;
  }
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const origin = escape(SITE.url.replace(/\/$/, ''));
const email = escape(SITE.email);
const host = new URL(SITE.url).hostname;

/** De steder, hvor SITE.url og SITE.email bruges i HTML; alt andet med domænet er skrevet direkte ind. */
const ALLOWED_IN_HTML = [
  new RegExp(`<link rel="(?:canonical|alternate)"(?: hreflang="[a-z-]+")? href="${origin}/[^"]*">`, 'g'),
  new RegExp(`<meta property="og:(?:url|image)" content="${origin}/[^"]*">`, 'g'),
  new RegExp(`<meta name="twitter:image" content="${origin}/[^"]*">`, 'g'),
  /<script type="application\/ld\+json">[\s\S]*?<\/script>/g,
  // Kildelinjen på bankoplader og ord-bingo (PdfCredit.astro, besked 027).
  new RegExp(`data-site-host="${host}"`, 'g'),
  // SITE.email: i footeren og i privatlivsteksten ("skriv til …").
  new RegExp(email, 'g'),
  // SITE.exampleUrl følger SITE.url, når pladsholderen er væk: forudfyldt eksempel i QR-feltet (besked 030).
  new RegExp(`<input id="qr-url"[^>]*? value="${escape(SITE.exampleUrl)}"`, 'g'),
];

/** Filer, der i sin helhed bygges af SITE.url. */
const BUILT_FROM_SITE_URL = ['sitemap.xml', 'robots.txt'];

test.describe('det byggede site', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-desktop', 'Læser kun filer; ét projekt er nok');
  });

  test(`domænet (${host}) optræder kun dér, hvor SITE.url og SITE.email bruges`, () => {
    const offenders: string[] = [];
    for (const file of files('dist')) {
      const rel = relative('dist', file).replace(/\\/g, '/');
      if (/\.(png|ico|jpg|woff2?)$/.test(rel) || BUILT_FROM_SITE_URL.includes(rel)) continue;
      let text = readFileSync(file, 'utf8');
      if (rel.endsWith('.html')) for (const re of ALLOWED_IN_HTML) text = text.replace(re, '');
      if (text.includes(host)) offenders.push(rel);
    }
    expect(offenders).toEqual([]);
  });

  test('sitemap.xml har alle sider (ikke 404) med samme hreflang som siderne selv', () => {
    const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
    const entries = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => ({
      loc: /<loc>([^<]+)<\/loc>/.exec(m[1])![1],
      alternates: [...m[1].matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map((x) => `${x[1]} ${x[2]}`).sort(),
    }));
    // Sider med noindex (offline-siderne) hører ikke til i sitemap.
    const pages = files('dist')
      .map((f) => relative('dist', f).replace(/\\/g, '/'))
      .filter((f) => f.endsWith('index.html') && !readFileSync(join('dist', f), 'utf8').includes('<meta name="robots" content="noindex">'))
      .map((f) => '/' + f.replace(/index\.html$/, ''));
    expect(entries.map((e) => new URL(e.loc).pathname).sort()).toEqual(pages.sort());
    for (const e of entries) {
      const html = readFileSync(join('dist', new URL(e.loc).pathname, 'index.html'), 'utf8');
      expect(html, e.loc).toContain(`<link rel="canonical" href="${e.loc}">`);
      const inHead = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((x) => `${x[1]} ${x[2]}`).sort();
      expect(inHead, e.loc).toEqual(e.alternates);
    }
  });

  test('hver side har et Open Graph-billede på 1200 × 630, og værktøjerne har hver sit', () => {
    const seen = new Set<string>();
    for (const file of files('dist').filter((f) => f.endsWith('.html'))) {
      const html = readFileSync(file, 'utf8');
      if (!html.includes('property="og:title"')) continue; // Roden (sprogvalg) har ingen delingskort.
      const url = /<meta property="og:image" content="([^"]+)">/.exec(html)?.[1];
      expect(url, file).toBeTruthy();
      const png = readFileSync(join('dist', new URL(url!).pathname));
      expect([png.readUInt32BE(16), png.readUInt32BE(20)], url).toEqual([1200, 630]);
      expect(html, file).toMatch(/<meta property="og:image:alt" content="[^"]+">/);
      seen.add(new URL(url!).pathname);
    }
    for (const id of ['qr', 'vcard', 'barcode', 'favicon', 'csv', 'signature', 'invoice', 'wheel', 'random-number', 'teams', 'timer', 'dice', 'bingo', 'word-bingo', 'json', 'base64', 'jwt', 'hash', 'uuid', 'unix-time']) for (const lang of ['da', 'en']) expect(seen).toContain(`/og/${id}-${lang}.png`);
    // Delingsbillederne skal ikke ligge i offline-cachen.
    expect(readFileSync('dist/sw.js', 'utf8')).not.toContain('og/');
  });

  test('alle adresser i offline-cachen findes som filer (ellers kan service workeren ikke installeres)', () => {
    const sw = readFileSync('dist/sw.js', 'utf8');
    const urls = [...sw.matchAll(/url:"([^"]+)"/g)].map((m) => m[1]);
    expect(urls.length).toBeGreaterThan(5);
    const missing = urls.filter((u) => {
      const p = join('dist', u.replace(/^\//, ''));
      return !(u.endsWith('/') ? statSafe(join(p, 'index.html')) : statSafe(p));
    });
    expect(missing).toEqual([]);
  });

  test('offline-cachen precacher kun skallen: forsider, offline-sider, ikoner, manifest og deres egne filer', () => {
    const sw = readFileSync('dist/sw.js', 'utf8');
    const urls = [...sw.matchAll(/url:"([^"]+)"/g)].map((m) => m[1]);
    expect(urls.filter((u) => u.endsWith('/')).sort()).toEqual(['/', 'da/', 'da/offline/', 'en/', 'en/offline/']);
    const assets = urls.filter((u) => u.startsWith('_astro/'));
    expect(assets.sort()).toEqual([...shellAssets('dist')].sort());
    expect(assets.filter((a) => /Tool\.astro/.test(a))).toEqual([]);
    expect(SHELL_PAGES).toContain('da/offline/index.html');
  });

  test('hver side uden for skallen har sin egen filliste til offline-cachen, og filerne findes', () => {
    const shell = shellAssets('dist');
    for (const file of files('dist').filter((f) => f.endsWith('index.html'))) {
      const rel = relative('dist', file).replace(/\\/g, '/');
      const meta = /<meta name="nck-offline" content="([^"]*)">/.exec(readFileSync(file, 'utf8'));
      if (SHELL_PAGES.includes(rel)) {
        expect(meta, rel).toBeNull();
        continue;
      }
      expect(meta, rel).not.toBeNull();
      const listed = meta![1].split(' ').filter(Boolean);
      const expected = pageAssets('dist', rel)
        .filter((a) => !shell.has(a))
        .map((a) => `/${a}`);
      expect(listed.sort(), rel).toEqual(expected.sort());
      for (const a of listed) expect(statSafe(join('dist', a)), a).toBe(true);
    }
  });

  test('offline-siderne har noindex og står ikke i sitemap', () => {
    const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
    for (const lang of ['da', 'en']) {
      expect(readFileSync(`dist/${lang}/offline/index.html`, 'utf8')).toContain('<meta name="robots" content="noindex">');
      expect(sitemap).not.toContain(`/${lang}/offline/`);
    }
  });

  test('CSP står i dist/_headers under Cloudflares grænse på 2000 tegn pr. linje, efter noindex-reglerne', () => {
    const headers = readFileSync('dist/_headers', 'utf8');
    expect(headers.indexOf('X-Robots-Tag: noindex')).toBeLessThan(headers.indexOf('Content-Security-Policy'));
    for (const line of headers.split(/\r?\n/)) expect(line.length).toBeLessThan(2000);
  });

  test('testkrogen for Pro findes kun i testbyggeriet (dist-test), aldrig i produktion (dist)', () => {
    const text = (dir: string) =>
      files(dir)
        .filter((f) => /\.(js|html)$/.test(f))
        .map((f) => readFileSync(f, 'utf8'))
        .join('\n');
    expect(text('dist')).not.toContain('__offskyPro');
    expect(text('dist-test')).toContain('__offskyPro');
  });

  test('det gamle navn (nocloudkit) findes ingen steder i dist/ – kun de to gamle backupformater i JS', () => {
    // Import tager stadig imod backups med de gamle formatnavne (besked 029); ellers må navnet ikke stå nogen steder.
    const LEGACY = /nocloudkit-(?:faktura|classes)/g;
    const offenders: string[] = [];
    for (const file of files('dist')) {
      const rel = relative('dist', file).replace(/\\/g, '/');
      if (/nocloudkit/i.test(rel)) offenders.push(`filnavn: ${rel}`);
      if (/\.(png|ico|jpg|woff2?)$/.test(rel)) continue;
      let text = readFileSync(file, 'utf8');
      if (rel.endsWith('.js')) text = text.replace(LEGACY, '');
      if (/nocloudkit/i.test(text)) offenders.push(rel);
    }
    expect(offenders).toEqual([]);
  });

  test('robots.txt tillader alt og peger på sitemap.xml', () => {
    expect(readFileSync('dist/robots.txt', 'utf8')).toBe(`User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap.xml', SITE.url).href}\n`);
  });

  test('404-siden findes, så Cloudflare Pages bruger den', () => {
    const page = readFileSync('dist/404.html', 'utf8');
    expect(page).toContain('<meta name="robots" content="noindex">');
  });

  test('_headers kommer med i byggeriet', () => {
    expect(readFileSync('dist/_headers', 'utf8')).toContain('X-Robots-Tag: noindex');
  });
});
