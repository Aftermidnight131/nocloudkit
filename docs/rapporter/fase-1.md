# Fase 1 – Kerne + Evigheds-QR

**Status:** færdig, alle tests grønne. Venter på Jakobs test og "fortsæt".

## Lavet
- **Opsætning:** Node 24 LTS installeret via winget. Astro 5.18 (statisk), @vite-pwa/astro 1.2. Astro 7 er nyere, men @vite-pwa/astro understøtter kun op til Astro 5 – derfor 5.
- **Kerne:** sider genereres ud fra `src/config/routes.ts` (suiter, værktøjer, fælles sider). En ny suite eller et nyt værktøj = en post dér + tekster i `src/i18n/*.json`. Eksisterende URL'er ændres ikke.
- **Brand:** `src/config/site.ts` (navn, `https://lokalkit.example`, e-mail, farver, tomt token til Cloudflare Analytics = intet script).
- **Sider:** `/` (sender videre efter browsersprog, links uden JS), `/da/` + `/en/`, `/da/web-biz/` + `/en/web-biz/`, privatliv, om (med open source-licenser), 404. Canonical og hreflang (inkl. x-default) på alle sider.
- **Design:** tokens i `src/styles/tokens.css`, lyst/mørkt tema. Kontrast efter AA tjekkes af unit-test.
- **PWA:** manifest, ikoner (`scripts/make-icons.mjs`), service worker der precacher alle sider. Ny version tager over med det samme (skipWaiting) – fanget og rettet under test.
- **Evigheds-QR** (`src/tools/qr/`, logik i `src/lib/`): 6 typer, farver, prik-/hjørneformer, logo (PNG/SVG/JPG) med automatisk fejlkorrektion H og størrelsesskyder. Scan-tjek med jsQR efter hver ændring, advarsel ved lav kontrast og ved lys kode på mørk baggrund. Eksport: PNG 512/1024/2048, SVG og PDF (A4, kode 100 mm, egen PDF-skriver – ingen afhængighed). Æøå/emoji kodes som UTF-8.
- **Sidens tekster:** H1, "Sådan gør du" (4 trin) og 6 FAQ på dansk og engelsk. Mærket "Kører på din enhed" og JSON-LD `WebApplication`.

## Tests
- `npm test` (Vitest): **43/43**. Bl.a. rundtur for alle 6 typer med og uden logo, Wi-Fi-escaping, PDF-struktur og rammer i sprogfilerne.
- `npm run test:e2e` (Playwright: Chromium og WebKit, desktop og mobil): **150 bestået, 10 sprunget over**.
  - Rundtur i rigtig browser: alle 6 typer med og uden logo. Den downloadede PNG afkodes uafhængigt i Node og matcher input præcist.
  - PWA: Chromium melder ingen installérbarheds-fejl. QR-siden (da + en) virker offline efter første besøg.
  - Sprunget over: service worker/offline i WebKit (understøttes ikke af Playwrights WebKit), tastaturtest på mobil og i Safari.
- `npm run build` inkl. `astro check`: 0 fejl. `npm run licenses`: kun de build-licenser, du godkendte (se nedenfor).

## Beslutninger undervejs
- **Licenser:** Jakob godkendte transitive build-pakker med BlueOak, Python-2.0, CC-BY-4.0, CC0 og manglende felt (zod-to-ts). sharp (LGPL) er slået fra via passthrough-billedservice. Til browseren sendes kun MIT/Apache-2.0.
- Slugs til de 5 kommende værktøjer er foreløbige (fx `/da/csv-renser/`). De vises som "Kommer snart" og har endnu ingen side.

## Åbne spørgsmål (besvaret i besked 002)
1. PDF: A4 med koden centreret i 100 mm – eller skal siden have kodens størrelse (bedre til trykkerier)?
2. Engelsk navn til Evigheds-QR: jeg har brugt "Forever QR". OK?
3. Valuta i JSON-LD: DKK på dansk, EUR på engelsk. OK?

## Jakob tester
Kør `npm run build` og `npm run preview`, og åbn http://localhost:4321/da/qr-kode-generator/. Scan en URL-, en Wi-Fi- og en tekstkode med telefonens kamera – gerne også med logo. Telefonen kan ikke nå localhost, så scan fra skærmen eller fra en downloadet PNG/PDF.

## Rettelser efter besked 002
- **Eksport blokeres ved fejl:** Fejler scan-tjekket, er alle eksportknapper slået fra, og der vises "Hent alligevel (ikke anbefalet)". Valget gælder kun den aktuelle kode og nulstilles ved næste ændring.
- **Mens tjekket kører:** Eksport er slået fra. Ved "for langt indhold" ryddes forhåndsvisningen.
- **Tjek af selve filen:** PNG afkodes fra den færdige blob. SVG rasteriseres til 1024 px via `<img>` + canvas. PDF tjekkes på den 2048 px PNG, den bygges af. Kan filen ikke læses, hentes den ikke, og der vises en forklaring (medmindre "Hent alligevel" er valgt).
- **To-trins tjek** (`src/lib/qr/verify.ts`):
  - Trin 1 er fuld størrelse. Trin 2 skalerer ned til ca. 3 px pr. modul og slører med 0,6 px.
  - Afvigelse: Trin 2 er skrevet i ren JS i stedet for `ctx.filter`. Det giver samme resultat i alle browsere (Safari understøtter ikke `ctx.filter` i ældre versioner) og kan unit-testes.
  - Udfald: verificeret / "Kan scannes, men kan være svær at læse …" (eksport tilladt) / kan ikke scannes.
- **Engelsk title og h1:** starter nu med søgeordene: "Free QR Code Generator with Logo – Never Expires | LokalKit" og "Free QR Code Generator with Logo – Forever QR".

**Tests:** Vitest **52/52**. Playwright **166 bestået, 10 sprunget over** (samme som før). Typecheck 0 fejl.
- Nye unit-tests: standardkoden består begge trin for alle 6 typer. Stort logo + lav kontrast består ikke. Et deterministisk mellemtrin: lys grå kode, grå 158.
- Nye e2e-tests: spærret eksport og "Hent alligevel", eksport slået fra under tjek, mellemtrin/fejl ved logo 70 % + grå, og ryddet forhåndsvisning ved for langt indhold.
- Ingen e2e-test dækker blokering ved fejl i selve filen, fordi jeg ikke har fundet en kode, hvor forhåndsvisningen består, men filen fejler.

**Målt i Chromium på rigtige qr-code-styling-billeder:**
- Trin 2 skiller kun i et smalt bånd. Firkanter: verificeret til og med grå `#8c8c8c` (ca. 3,4:1), "svær at læse" ved `#9a9a9a` og kan ikke scannes ved `#a6a6a6`. Prikker og elegante former går direkte fra verificeret til kan ikke scannes.
- Logostørrelsen (40–70 %) ændrede ikke udfaldet med fejlkorrektion H.
- Én kendt grænsesag: Testens Wi-Fi-kode med logo (lang SSID/kode + skjult net = stor kode) får "svær at læse" i Playwright, men "verificeret" i en kortere variant.

**Nye spørgsmål**
1. Trin 2 er mildt: Mellemtrinnet rammes næsten kun ved kontrast under ca. 3:1, hvor kontrastadvarslen (under 4,5:1) allerede vises. Vil du gøre det strengere (fx 2,5 px pr. modul eller 1 px sløring)? Det bør afgøres efter dine telefontests.
2. Dansk title starter allerede med søgeordene, men dansk h1 starter med "Evigheds-QR". Skal den også vendes til "Gratis QR-kode generator med logo – Evigheds-QR"?
3. Scan gerne Wi-Fi-koden med logo og "skjult netværk" slået til med telefonen. Den ligger lige på grænsen og er god til at kalibrere trin 2.

## Ændringer efter besked 003
**Menu (kerne)**
- "Web & Biz" er erstattet af en "Værktøjer"/"Tools"-dropdown (`<details>`). Den viser værktøjerne pr. suite, og suitenavnet linker til suite-siden. Kommende værktøjer står nedtonet med "Kommer snart" og uden link.
- Menuen virker uden JS. Med JS lukker den med Esc (fokus tilbage på knappen), ved klik udenfor og når fokus forlader den.
- Under 640 px ligger det samme indhold i et fuldskærmspanel bag "Menu". Panelet indeholder også Om, Privatliv og sprogskift.
- Menuen bygges ud fra `routes.ts` (`src/components/MenuGroups.astro`), så nye suiter kommer automatisk med.
- Footeren har nu en kolonne pr. suite med links til de færdige værktøjer samt en LokalKit-kolonne (om, privatliv, kontakt).

**QR-værktøjet**
- Ved første visning er Link udfyldt med `SITE.exampleUrl`. Det er `https://lokalkit.dk`, så længe domænet er pladsholderen, og bagefter `SITE.url` automatisk. Siden åbner altså med en verificeret kode. "Tom" vises kun, når brugeren selv rydder feltet.
- Design er åben fra 900 px og lukket på mobil. Det styres af et lille inline-script lige efter elementet, så intet hopper.
- Eksport: én primær "Hent PNG" med størrelsesvælger (512/1024/2048, standard 1024). SVG og PDF er sekundære.
- Logo: stylet felt "Træk et logo hertil, eller vælg fil" med forhåndsvisning. Drag-and-drop virker, og den rigtige filvælger er skjult men stadig tastatur-tilgængelig.
- "Verificeret scanbar" har fået flueben og fed skrift. Fejlkorrektion vises kun, når et logo tvinger H.
- Farvevælgerne står på én række og de tre formvalg på én række (på smal mobil under hinanden).

**Forsiden:** Punktlisten er erstattet af tre fordele uden "upload": virker offline, ingen vandmærker og kan installeres som app.

**Rettet undervejs:** Fluebenet blev ikke vist, fordi statuslinjens CSS-klasse blev overskrevet af scriptet. Linjen styles nu via `[data-status]`.

**Tests:** Vitest **52/52**. Playwright **191 bestået, 21 sprunget over**. De nye overspringninger skyldes, at desktop-menutests ikke køres på mobil og omvendt. Typecheck 0 fejl, ingen nye afhængigheder.
- Ny `e2e/menu.spec.ts`: dropdown og indhold, tastatur (Enter/Tab/Esc), klik udenfor, uden JS (desktop og mobil), mobilpanel med fuld skærm (åbn/luk med knap og Esc) og footer-links.
- QR: verificeret eksempel uden input (den hentede PNG afkodes til `SITE.exampleUrl`), Design åben på desktop og lukket på mobil, og logo via drag-and-drop med forhåndsvisning.
- `fillQr` rydder nu først eksemplet, så testene ikke kan læse en forældet "verificeret".

**Spørgsmål:** Eksemplet peger på `https://lokalkit.dk`. Er det domænet, du regner med? Hvis ikke, skal det rettes i `src/config/site.ts`, før nogen scanner eksempelkoden.
