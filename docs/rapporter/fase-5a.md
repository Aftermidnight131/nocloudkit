# Fase 5A – v1 lanceringsklar (besked 014 + 015)

**Status:** v1 er færdigbygget. Mangler kun domænet (5B, `docs/LANCERING.md`). Venter på "fortsæt" eller domænet; v2 startes ikke.
**Lokalt:** typecheck 0 fejl, Vitest 110/110, Playwright 561 ✓ / 55 sprunget over (bevidst). Licenstjek OK.
**Commits:** `af9b719` hosting · `8051e07` domæne · `f33c1e7` SEO · `f22c104` tekster · `0f096b2` Worker (+ besked 015, OVERDRAGELSE) · `f795417` signatur → vCard · `a8509ea` mørk forhåndsvisning · `6890bfd` sidste gennemlæsning · `2ccfeab` Lighthouse-script · "Fase 5A: v1 lanceringsklar".

## Kontrolleret (besked 015, punkt 1)
- `sitemap.xml`/`robots.txt` bygges af `routes.ts` + `SITE.url`; e2e tjekker, at sitemap og hver sides canonical/hreflang stemmer.
- Delingsbilleder 1200×630 pr. værktøj og sprog i `<head>` (`og:image`, alt, `twitter:card`); e2e tjekker størrelsen.
- Tekster for alle 6 værktøjer på da/en. Sidste gennemlæsning: Outlook-svaret lover ikke mere end testet, ét komma.

## Lavet nu
- **Scan-tjek i Web Worker** (`src/lib/qr/scan-worker.ts`, `scan-client.ts`): løbende tjek og afkodning ved eksport. Fallback til hovedtråden uden Worker og ved en worker, der dør (testet begge). Kravene fra 013 holder (QR/vCard-suiterne grønne).
- **Signatur → vCard:** "Lav matchende vCard med QR-kode" via `sessionStorage` (slettes ved læsning), samme fane, intet i URL'en. Blokeret lager → tom vCard-side med besked. Testet da/en, æøå og `"<&`.
- **Mørk forhåndsvisning** (`aria-pressed`), note om invertering, advarsel ved mørk accentfarve. Påvirker ikke kopien.
- **`npm run lighthouse`** (`scripts/lighthouse.mjs`): bygger, starter preview, måler 24 kombinationer, fejler under 90. Ikke i CI.

## Lighthouse (lokalt, astro preview; Accessibility, Best Practices og SEO = 100 på alle 24)
| Side | Mobil perf. | Desktop perf. |
| --- | --- | --- |
| QR da / en | 100 / 99 (før Worker: 79 / 87) | 100 / 100 |
| vCard da / en | 100 / 100 (før: 84 / 82) | 100 / 100 |
| Stregkoder, favicon, signatur (da og en) | 100 | 100 |
| CSV da / en | 100 / 100 | 98 / 98 |

## CSP-forslag (ikke slået til)
Sitet har 4 små inline-scripts (bl.a. menuen, indstillingspanelet og sprogvalget på `/`), 5 inline-`<style>` og `style`-attributter i signaturens forhåndsvisning. Forslag, sat i `public/_headers` for `/*`, først som `Content-Security-Policy-Report-Only` i en uge:
`default-src 'self'; script-src 'self' 'sha256-…' https://static.cloudflareinsights.com; style-src-elem 'self' 'sha256-…'; style-src-attr 'unsafe-inline'; img-src 'self' data: blob: https:; connect-src 'self' https://cloudflareinsights.com; worker-src 'self'; font-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`
- `img-src https:` er nødvendig for signaturens logo fra brugerens egen adresse; `data:`/`blob:` for QR-logo og forhåndsvisninger.
- Hash-værdierne ændrer sig med koden, så de skal beregnes efter `astro build` af et lille script, der skriver `dist/_headers`, og hele e2e-suiten skal køre med CSP slået til, før den aktiveres.
- Desuden: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()` (udklipsholderen begrænses ikke).

## Til Jakob
1. **Licens:** Lighthouse trækker `axe-core@4.14.0` med `"license": "MPL-2.0"`. Den er derfor ikke i `package.json`; scriptet installerer Lighthouse i en temp-mappe uden for repoet. OK at bruge den sådan (kun lokal måling, aldrig i sitet)? Ellers fjerner jeg scriptet.
2. **pages.dev-adressen**, så jeg kan tjekke `X-Robots-Tag: noindex` og 200-svar på den rigtige hosting.
3. **CSP:** godkend forslaget (eller ret), så laver jeg hash-scriptet og Report-Only.
4. **Før v2** ("start v2"): grænsen mellem gratis og Pro i fakturaen, og om OIOUBL må vente. Besked 016 ligger i `docs/beskeder/`, men er ikke læst eller udført.
5. Stadig åbne tests fra tidligere faser: telefontest (QR, vCard, stregkoder), print af stregkode-PDF, Excel-CSV, favicon på en testside og signaturen i Gmail/Outlook.
