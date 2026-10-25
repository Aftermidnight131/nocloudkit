// sitemap.xml og robots.txt. Alle adresser bygges af SITE.url, så et domæneskift kun kræver én linje i site.ts.
import { LANGS, alternatesFor, pathFor, slugRoutes, type Lang, type PageRef } from '../config/routes';

export interface SitemapEntry {
  /** Sti, fx `/da/qr-kode-generator/`. */
  path: string;
  /** Samme side på hvert sprog plus x-default (som i <head>). */
  alternates: { hreflang: Lang | 'x-default'; path: string }[];
}

/** Alle sider, der må indekseres: roden, forsiderne og alt under /[lang]/[slug]/. 404 er ikke med. */
export function sitemapEntries(): SitemapEntry[] {
  const withAlternates = (ref: PageRef, xDefault: string) => {
    const alt = alternatesFor(ref);
    return [...LANGS.map((l) => ({ hreflang: l, path: alt[l] })), { hreflang: 'x-default' as const, path: xDefault }];
  };
  const home: PageRef = { kind: 'home' };
  return [
    { path: '/', alternates: withAlternates(home, '/') },
    ...LANGS.map((lang) => ({ path: pathFor(home, lang), alternates: withAlternates(home, '/') })),
    ...slugRoutes().map(({ lang, ref }) => ({ path: pathFor(ref, lang), alternates: withAlternates(ref, alternatesFor(ref).en) })),
  ];
}

const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function buildSitemap(siteUrl: string): string {
  const abs = (path: string) => xml(new URL(path, siteUrl).href);
  const urls = sitemapEntries().map(
    (e) =>
      `  <url>\n    <loc>${abs(e.path)}</loc>\n` +
      e.alternates.map((a) => `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${abs(a.path)}"/>\n`).join('') +
      '  </url>\n',
  );
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    urls.join('') +
    '</urlset>\n'
  );
}

/** Tillad alt. Testadresserne på pages.dev holdes ude af søgemaskiner med X-Robots-Tag (public/_headers), ikke her. */
export function buildRobots(siteUrl: string): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap.xml', siteUrl).href}\n`;
}
