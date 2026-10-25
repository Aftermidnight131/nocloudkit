# Spec: Web & Biz – weekend-lancering (v1)

Mål: én fungerende, installerbar PWA med 6 værktøjer, live på eget domæne søndag aften. Alt kører lokalt i browseren. Ingen backend, ingen konto, ingen cookies.

Arbejd én fase ad gangen. Efter hver fase: kør testene, stop og rapportér kort til Jakob (hvad er lavet, testresultat, åbne spørgsmål). Gengiv ikke hele filer i rapporten.

---

## Omfang

**Med i v1 (6 værktøjer)**

1. Evigheds-QR (hovedværktøj)
2. vCard-visitkort med QR
3. Stregkode-generator
4. Favicon- og app-ikon-generator
5. CSV-renser
6. E-mailsignatur-bygger

**Ikke med i v1** (kommer senere, byg ikke nu): faktura- og tilbudsgenerator, fragtseddel-konverter, dokument-underskriver, avanceberegner, etiketark-printer, QR-menukort, Pro/betaling, annoncer.

---

## Fælles kerne

**Stack**
- Astro med TypeScript, statisk output (`output: 'static'`).
- PWA via `@vite-pwa/astro`: manifest, service worker, offline efter første besøg, installerbar.
- Ren CSS med design-tokens på `:root`, lyst og mørkt tema via `prefers-color-scheme`. Ingen CSS-framework.
- Hosting: Cloudflare Pages. Analyse: Cloudflare Web Analytics (cookiefri). Ingen andre tredjepartsscripts.

**Sprog og URL'er**
- Dansk og engelsk fra start. Al tekst i sprogfiler (`src/i18n/da.json`, `src/i18n/en.json`), ingen hårdkodet tekst i komponenter.
- Én URL pr. værktøj pr. sprog, fx `/da/qr-kode-generator/` og `/en/qr-code-generator/`.
- `hreflang` mellem sprogversioner, `canonical` på alle sider, `/` omdirigerer efter browsersprog med link til begge.

**Brand-konfiguration**
- Navn, domæne, kontakt-e-mail og farver ligger ét sted: `src/config/site.ts`. Jakob udfylder navn og domæne før fase 5.

**Hver værktøjsside indeholder**
1. H1 og én sætning om, hvad værktøjet gør.
2. Selve værktøjet øverst (synligt uden at scrolle på mobil).
3. Mærket "Kører på din enhed – intet uploades".
4. "Sådan gør du" i 3–4 trin.
5. 4–6 FAQ-spørgsmål med svar.
6. Links til de øvrige værktøjer i suiten.
7. Struktureret data: `WebApplication` (JSON-LD).

**Fælles sider**: forside med alle værktøjer, privatlivsside (ingen data indsamles, cookiefri analyse), om-side, 404.

**Kvalitetskrav (gælder alle faser)**
- Fungerer i Chrome, Firefox, Safari (desktop og iPhone) og Chrome på Android.
- Tastaturbetjening og labels på alle felter. Kontrast efter WCAG AA.
- Lighthouse: Performance, Accessibility, Best Practices og SEO ≥ 90 på hver værktøjsside.
- Unit-tests med Vitest for al ren logik. Smoke-tests med Playwright på Chromium og WebKit, desktop og mobil-viewport.

**Licenser**
- Kun afhængigheder med MIT, Apache-2.0, BSD eller ISC.
- **Stop-betingelse:** hvis en afhængigheds `license`-felt i `package.json` er noget andet (fx GPL, AGPL, LGPL eller mangler), så stop, citér feltet, og spørg Jakob før den tages i brug.

---

## Værktøjer

### 1. Evigheds-QR
- Typer: URL, tekst, Wi-Fi (SSID, kode, kryptering), e-mail, telefon, SMS.
- Design: forgrunds- og baggrundsfarve, prikform, hjørneform, logo i midten (upload PNG/SVG/JPG).
- Når logo er valgt: fejlkorrektion H automatisk.
- Eksport: PNG i 512, 1024 og 2048 px, SVG og PDF.
- **Scan-tjek:** efter hver generering afkodes billedet lokalt (jsQR). Matcher indholdet ikke input, vises en tydelig advarsel ("Koden kan ikke scannes – mindre logo eller mere kontrast"). Matcher det, vises "Verificeret scanbar".
- Advarsel ved for lav kontrast mellem forgrund og baggrund.
- Tekst på siden: statiske koder udløber aldrig, kræver ingen konto, og indholdet ligger i selve billedet.
- Foreslået bibliotek: `qr-code-styling` + `jsQR` (tjek licens, se ovenfor).

### 2. vCard-visitkort med QR
- Felter: navn, titel, firma, telefon, mobil, e-mail, hjemmeside, adresse, note.
- Eksport: `.vcf` (vCard 3.0, UTF-8) og QR-kode med vCard-indhold (genbrug QR-modulet inkl. scan-tjek).
- Korrekt escaping af `;`, `,` og linjeskift. Æ, ø og å skal virke.

### 3. Stregkode-generator
- Formater: EAN-13, EAN-8, UPC-A, Code 128, Code 39.
- EAN/UPC: beregn kontrolciffer automatisk, eller valider et indtastet.
- Eksport: SVG og PNG, valgfri tekst under stregkoden.
- Note på siden: EAN-numre til detailhandel kræver medlemskab af GS1.
- Foreslået bibliotek: `jsbarcode`.

### 4. Favicon- og app-ikon-generator
- Input: PNG, JPG eller SVG. Valgfri baggrundsfarve og afstand (padding) til maskable-ikon.
- Output: `favicon.ico` (16, 32, 48 i én fil), PNG 16/32/180/192/512, maskable 512, `site.webmanifest` og HTML-kodestykke til `<head>`.
- Alt samlet i én ZIP-download.
- ICO-filen skrives selv (PNG-i-ICO-format), ingen tung afhængighed.

### 5. CSV-renser
- Upload CSV. Gæt selv separator (`,` `;` tab) og tegnsæt (UTF-8 eller Windows-1252, som dansk Excel ofte bruger). Brugeren kan rette begge.
- Funktioner: trim mellemrum, fjern tomme rækker, find dubletter på valgte kolonner, normalisér telefonnumre til +45-format, gør e-mails små bogstaver og markér ugyldige.
- Vis før/efter-optælling (rækker, dubletter fjernet, ugyldige e-mails).
- Eksport: CSV med UTF-8-BOM og valgfri `;`-separator, så den åbner korrekt i dansk Excel.
- Foreslåede biblioteker: `papaparse`, `libphonenumber-js`.

### 6. E-mailsignatur-bygger
- Felter: navn, titel, firma, telefon, e-mail, hjemmeside, logo-URL, sociale links.
- 3 skabeloner. Output som tabelbaseret HTML med inline-styles.
- Knap: "Kopiér signatur" (kopierer formateret HTML til udklipsholderen) og "Kopiér HTML-kode".
- Billeder angives som URL, ikke upload. Forklar på siden hvorfor: Gmail og Outlook blokerer indlejrede billeder.
- Vejledning til indsættelse i Gmail, Outlook og Apple Mail.

---

## Faser

### Fase 1 – Kerne + Evigheds-QR (lørdag aften)
Byg kernen (Astro, i18n, layout, tokens, PWA, forside, fælles sider) og QR-værktøjet komplet.

**Tests der skal bestå**
- Rundtur for alle 6 QR-typer: genereret billede afkodes til præcis input, både med og uden logo.
- PWA installerbar, og QR-siden virker offline efter første besøg.

**Stop og rapportér.** Jakob tester: scanner URL-, Wi-Fi- og tekstkode med telefonens kamera.

### Fase 2 – vCard + stregkoder (søndag formiddag)
**Tests der skal bestå**
- vCard: escaping af specialtegn og æøå.
- EAN-13: kontrolciffer for `400638133393` er `1`, og `4006381333932` afvises som ugyldig.
- Code 128 og Code 39 genererer uden fejl for tal og bogstaver.

**Stop og rapportér.** Jakob tester: importerer `.vcf` i telefonens kontakter og scanner vCard-QR'en.

### Fase 3 – Favicon + CSV-renser (søndag middag)
**Tests der skal bestå**
- ICO-filen indeholder 3 billeder i 16, 32 og 48 px.
- CSV: en fil med `;`-separator i Windows-1252 med æøå læses korrekt og eksporteres korrekt.
- Dubletfjernelse og telefon-normalisering giver forventet resultat på et testsæt med 20 rækker.

**Stop og rapportér.** Jakob tester: åbner en eksporteret CSV i Excel, og bruger favicon-pakken på en testside.

### Fase 4 – E-mailsignatur (søndag eftermiddag)
**Tests der skal bestå**
- Genereret HTML indeholder kun inline-styles og tabeller, ingen `<style>`-blokke.
- Kopiér-knappen lægger både `text/html` og `text/plain` i udklipsholderen.

**Stop og rapportér.** Jakob tester: indsætter signaturen i Gmail (web) og Outlook (web) og sender en testmail til sig selv.

### Fase 5 – SEO, indhold og lancering (søndag aften)
- Skriv landingstekster, "Sådan gør du" og FAQ for alle 6 værktøjer på dansk og engelsk. Dansk skal lyde naturligt, ikke oversat.
- `sitemap.xml`, `robots.txt`, `hreflang`, `canonical`, Open Graph-billeder.
- Deploy til Cloudflare Pages, kobl domænet på, slå Cloudflare Web Analytics til.

**Tests der skal bestå**
- Lighthouse ≥ 90 i alle fire kategorier på alle værktøjssider.
- Alle sider svarer 200 på det rigtige domæne, og `sitemap.xml` er gyldig.

**Stop og rapportér.** Jakob: læser de danske tekster igennem, indsender sitemap i Google Search Console og deler linket.

---

## Efter weekenden (ikke en del af denne spec)
1. Fragtseddel-konverter (kræver rigtige label-PDF'er fra PostNord, GLS, DAO og Bring).
2. Faktura- og tilbudsgenerator med backup-fil.
3. Pro-licens via Lemon Squeezy eller Paddle.
4. Resten af suiten.
