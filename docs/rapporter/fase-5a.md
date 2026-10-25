# Fase 5a – midlertidig status (ikke færdig)

**Status:** afbrudt, fordi brugsgrænsen er nået. Ikke et STOP-punkt endnu.

## Færdigt og pushet
- `af9b719` Hosting: `public/_headers` (noindex på pages.dev), `.node-version` 24, unit-test. Ren `npm ci` + `npm run build` uden browsere virker; `dist/_headers` og `dist/404.html` kommer med.
- `8051e07` Domæne kun i `site.ts`: test af kilde og af `dist/`.
- `f33c1e7` sitemap.xml (med hreflang), robots.txt og Open Graph-billeder (`scripts/make-og.mjs`, ikke i offline-cachen).
- `f22c104` Tekster (rettede løfter om stregkode-PDF, dubletter, æøå) og privatlivsside (lokalt lager, signaturens logo-URL, Web Analytics som planlagt).
- `docs/LANCERING.md` (tjekliste til 5b).

## Lighthouse (lokalt, astro preview, 12 værktøjssider)
- Accessibility, Best Practices og SEO: 100 overalt. Desktop Performance: 97–100.
- **Mobil Performance under 90:** QR 79/87, vCard 84/82 (Total Blocking Time fra scan-tjekket ved start). Øvrige mobil: 96–100.
- Igangværende rettelse (ikke committet, ikke koblet på): `src/lib/qr/scan-worker.ts` og `scan-client.ts` flytter scan-tjekket til en Web Worker. Mangler: brug i `qr-studio.ts` (linje ~301 og eksport-afkodningen), tests og ny Lighthouse-måling.

## Mangler i 5a
- Worker-rettelsen ovenfor og ny måling.
- CSP-forslag i denne rapport (opgørelse: 4 inline-scripts og 5 inline-styles i HTML'en, `style`-attributter i signaturens forhåndsvisning, logo fra vilkårlige https-adresser).
- STATUS, BESLUTNINGER, endelig rapport og commit "Fase 5a: indhold og SEO".
