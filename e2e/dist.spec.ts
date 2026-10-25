// Tjek af det byggede site i dist/ (kører efter `astro build`, ligesom resten af e2e). Ingen browser.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { expect, test } from './fixtures';
import { SITE } from '../src/config/site';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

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
  // SITE.email: i footeren og i privatlivsteksten ("skriv til …").
  new RegExp(email, 'g'),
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

  test('404-siden findes, så Cloudflare Pages bruger den', () => {
    const page = readFileSync('dist/404.html', 'utf8');
    expect(page).toContain('<meta name="robots" content="noindex">');
  });

  test('_headers kommer med i byggeriet', () => {
    expect(readFileSync('dist/_headers', 'utf8')).toContain('X-Robots-Tag: noindex');
  });
});
