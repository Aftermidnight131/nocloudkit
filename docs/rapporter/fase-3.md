# Fase 3 – Favicon-generator + CSV-renser

**Status:** bygget og testet i Chromium og WebKit. Firefox er sat op, men kan ikke starte på denne maskine (se blokerende punkt). Venter på "fortsæt".

## Lavet
- **Favicon-generator** (`src/tools/favicon/`, logik i `src/lib/favicon.ts`, `ico.ts`, `zip.ts`):
  - Ét billede (PNG/JPG/SVG, SVG renset med DOMPurify) bliver til en ZIP med 9 filer: `favicon.ico` (16/32/48), PNG 16/32/180/192/512, maskable 512, `site.webmanifest` og `head-snippet.html`.
  - ICO- og ZIP-skriveren er egen kode (ingen afhængigheder).
  - Live forhåndsvisning: faner i lyst og mørkt tema, app-ikon på en telefonskærm og maskable-ikonet med stiplet sikker zone (80 %).
  - Advarer ved kilde under 512 px (ikke for SVG) og ved indhold uden for den sikre zone (målt på pixels).
  - Siden åbner med NoCloudKit-ikonet som eksempel. "Hent ZIP" er primær, "Kopiér HTML-kode" sekundær.
- **CSV-renser** (`src/tools/csv/`, logik i `src/lib/csv/`):
  - Al indlæsning, rensning og eksport sker i en Web Worker.
  - Tegnsæt (UTF-8/Windows-1252) og separator (; , tab) gættes og kan rettes. Separatoren gætter jeg selv, fordi papaparse valgte komma ved små filer.
  - Rensning: trim, tomme rækker, dubletter på valgte kolonner, e-mail til små bogstaver med markering af ugyldige, og telefon til +45 (egen dansk regel, ingen libphonenumber).
  - CVR normaliseres til 8 cifre. Der er kun formatkontrol: jeg har ikke kunnet bekræfte en kontrolciffer-regel fra en officiel kilde.
  - Kolonneroller gættes ud fra overskrift og indhold. Der vises før/efter-tal, de første 20 rækker og op til 200 markerede rækker med forklaring.
  - Primær knap "Hent til dansk Excel (UTF-8 med BOM + semikolon)", sekundær "Hent som standard-CSV (komma)". Valgfri fejlkolonne.
- **Excel-detalje:** I Excel-eksporten skrives værdier som `+4520123456` og `0800` som `="..."`. Ellers fjerner Excel `+` og foranstillede nuller. Standard-CSV'en er uændret.
- **Postnumre:**
  - Tjekket og importscriptet (`scripts/import-postnumre.mjs`) er bygget. Klimadatastyrelsens DAGI-data er CC BY 4.0, som tillader kommerciel brug mod kreditering.
  - Men den åbne kilde (DAWA) er lukket (HTTP 410), og Datafordeleren kræver konto eller nøgle. Listen i `src/data/postnumre.ts` er derfor tom, og postnummertjekket er skjult, til filen er hentet.
- **Stregkoder:** "Husk indstillinger på denne enhed" gemmer format, højde, stregbredde, forstørrelse og tekst (ikke indholdet) under `nocloudkit:barcode-design`.
- **Fælles:** Logo-indlæsningen er delt ud i `src/lib/image-file.ts` og træk-og-slip i `attachDropzone`, og dropzone-stilen ligger nu i `tool.css`. Credits har fået DOMPurify og Papa Parse. Nye afhængigheder: `papaparse` (MIT) samt `fflate` (MIT, kun tests). Licenslisten er ellers uændret.

## Tests
- **Vitest 92/92 (+17).** Dækker bl.a.:
  - ZIP pakket ud med fflate, CRC-32, ICO med 16/32/48 og gyldigt manifest.
  - Windows-1252 med ; og æøå ind og UTF-8 med BOM ud.
  - Specens testsæt med 20 rækker: 4 dubletter, 2 tomme, 11 telefonnumre rettet og forventede rækker og numre.
  - CVR, postnumre og gæt af kolonneroller.
- **Playwright 441 bestået, 31 sprunget over** (Chromium og WebKit, desktop og mobil). Nye `e2e/favicon.spec.ts` og `e2e/csv.spec.ts`:
  - ZIP, ICO, PNG-størrelser og manifest. Advarsler om lille kilde og sikker zone. SVG-rensning.
  - Excel- og standard-eksport. Windows-1252-fil. Manuelt tegnsæt, dubletkolonner og markerede rækker.
  - 60.000 rækker uden at siden fryser (siden tegner videre under behandlingen).
- **"Kopiér billede"** er testet uden tilladelse i WebKit: knappen skjules, eller der vises en besked – aldrig stille. "Husk indstillinger" for stregkoder er også testet.
- **Testopsætning:** Mobil styres nu af en `mobile`-indstilling pr. projekt (`e2e/fixtures.ts`), fordi Playwrights `isMobile` ikke virker i Firefox.

## Blokerende: Firefox
`firefox-desktop` og `firefox-mobile` er tilføjet i `playwright.config.ts`, men Firefox 157 (Playwright-build) starter ikke på denne pc:
- Windows giver fejlen "side om side-konfigurationen er forkert": den afhængige samling `mozglue` blev ikke fundet.
- Filen findes, runtime-DLL'erne findes, og en geninstallation hjalp ikke.
- Firefox er derfor **ikke testet**. Kør `npm run test:e2e` på en anden maskine eller i CI, eller kig efter sikkerhedssoftware, der blokerer DLL'en.

## Åbne spørgsmål
1. **Postnumre:** Vil du hente "Postnumre" fra Datafordeleren/Dataforsyningen med din konto og køre `node scripts/import-postnumre.mjs <fil> "Klimadatastyrelsen, DAGI, <dato>"`? Så slås tjekket til automatisk. Krediteringen tilføjer jeg på om-siden.
2. **Firefox:** Har du en anden maskine eller CI, hvor suiten kan køre?
3. **Excel:** Er `="..."` for numre med + og foranstillet 0 i Excel-filen i orden? Det bør testes i Excel.

**Jakob tester:** åbner den eksporterede Excel-CSV i Excel (æøå, +45 og kolonner) og lægger favicon-pakken på en testside (fane, iPhone-hjemskærm og Android).
