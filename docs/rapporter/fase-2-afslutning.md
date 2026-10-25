# Fase 2 – afslutning (besked 007: NoCloudKit og forbedringer)

**Status:** færdig, alle tests grønne. Venter på "fortsæt" til fase 3 (besked 008).

## Lavet
- **Navneskift til NoCloudKit:**
  - `src/config/site.ts`: navn, `https://nocloudkit.example`, `exampleUrl` `https://nocloudkit.dk` og `kontakt@nocloudkit.example`.
  - Ændret i sprogfiler, PDF-producer, manifest, tests, `package.json`/`package-lock.json` og `scripts/gemini-pakke.mjs` (kommentaren siger nu "projektmappen").
  - Søgning i `src/ tests/ e2e/ scripts/ public/` og konfigurationsfiler giver 0 forekomster af det gamle navn. `docs/` og mappenavnet er uændrede.
- **Afstemning med 005/006:**
  - vCard-knappen hedder "Ryd alle felter". Den er altid synlig, tømmer alt og sætter fokus i fornavn. Den automatiske rydning af eksemplet ved første ændring er bevaret.
  - SVG-logoer renses nu med DOMPurify (SVG-profil) plus egen gennemgang i `src/lib/svg-sanitize.ts`, som fjerner `script`, `foreignObject`, `on*` og `href` med `javascript:` eller eksterne adresser. Logoet forbliver vektor i SVG-eksporten. Rasteriseringen fra 005 er fjernet.
- **Gennemsigtig baggrund:**
  - Tjekboks ved baggrunden. Baggrundsvælger og hex-felt slås fra, og noten om lys baggrund vises.
  - PNG og SVG bliver gennemsigtige, mens PDF altid er hvid. Scan-, kontrast- og filtjek lægger koden på hvidt, og forhåndsvisningen viser et ternet mønster.
- **"Husk mit design":** gemmer farver, former og gennemsigtighed (ikke logo) i `localStorage` under `nocloudkit:qr-design`. Det gælder både QR og vCard. Alle kald ligger i try/catch, og fjernes fluebenet, slettes det gemte.
- **Anbefalet min. trykstørrelse** under status: `Math.ceil((moduler + 8) × 0,4)` mm, plus "Gør den gerne større" ved "svær at læse". Funktionen er `minPrintSizeMm` i `src/lib/qr/matrix.ts`.
- **Test-hint og "Kopieret!":** teksterne er opdateret til ordlyden i besked 007.
- **Stregkode-PDF i ægte målestok:**
  - Modulbredde 0,33 mm, GS1-stillezoner og nominel højde for EAN/UPC. Forstørrelse kan vælges fra 80 til 200 %, og der er en note om 100 % print.
  - jsbarcode reserverer 12 moduler til EAN-13's første ciffer, mens GS1 kræver 11. Det ekstra modul skæres væk, og cifret tegnes igen. Kontrolleret visuelt: 113 moduler, cifret står helt.
- **Offline-indikator** i badget: "Offline – værktøjet virker stadig" med en pulserende prik, der står stille ved `prefers-reduced-motion`.
- **Ny afhængighed:** DOMPurify 3.4.17, `"(MPL-2.0 OR Apache-2.0)"`, bruges under Apache-2.0, som besked 007 godkender. Licenslisten er ellers uændret.

## Fundet og rettet undervejs
- **Vandret rulning på mobil:** Chromium lagde menupanelet ud, selv når `<details>` var lukket, så siden kunne rulles vandret. Panelet skjules nu eksplicit, og en ny test kræver nul vandret rulning på alle sider.
- **Layoutspring på mobil:** statuslinjen skiftede højde, og trykstørrelsen blinkede ved hvert tjek. Begge står nu fast.
- **Mellemtrin-test:** unit-testen for trin 2 byggede på eksempel-URL'en og brød ved navneskiftet. Den er sonderet igen, og det nye tilfælde er stabilt over grå 140–173.

## Tests
- Vitest **75/75** (+2: trykstørrelse og GS1-mål).
- Playwright **361 bestået, 27 sprunget over**:
  - intet gammelt navn i nogen bygget side, i `/`, i 404 eller i manifestet.
  - ondsindet SVG bliver renset, men forbliver vektor.
  - gennemsigtig PNG har alfa og afkodes på hvidt.
  - "Husk mit design": gem, genindlæs, vCard, slet og blokeret lager uden fejl.
  - trykstørrelsen har det rigtige tal.
  - PDF-bredder: EAN-13 37,29 mm (100 %) og 74,58 mm (200 %), UPC-A 37,29 mm, EAN-8 26,73 mm og Code 128 efter indhold – alle ± 0,1 mm.
  - offline-badget skifter.
- Typecheck 0 fejl.

## Åbne spørgsmål
1. Skal "Husk mit design" også omfatte stregkodernes indstillinger (højde, stregbredde, tekst)? Lige nu gælder det kun QR og vCard, som besked 007 beskriver.
2. Print gerne stregkode-PDF'en i 100 %, og mål med lineal: EAN-13 skal være ca. 37,3 mm inkl. hvide kanter.
