# Fase 2 – vCard + stregkoder

**Status:** færdig, alle tests grønne. Venter på Jakobs test og "fortsæt".

## Lavet
- **Besked 004, små ting:** Dansk h1 er rettet til "Gratis QR-kode generator med logo – Evigheds-QR". `SITE.exampleUrl` er fortsat `https://lokalkit.dk` og står som åbent spørgsmål i `docs/STATUS.md`.
- **Fælles QR-studie:** QR-logikken er flyttet til `src/tools/qr/qr-studio.ts`, `QrPreview.astro` og `QrDesign.astro`. Det dækker forhåndsvisning, to-trins scan-tjek, blokering og "Hent alligevel", design, logo og eksport med tjek af filen. QR-siden og vCard-siden bruger begge studiet. Fælles layout ligger i `src/styles/tool.css`, og Indstillinger/Design åbner på desktop via `ToolSettings.astro`.
- **vCard** (`src/tools/vcard/`, logik i `src/lib/vcard.ts`):
  - Felterne er navn (fornavn og efternavn hver for sig), titel, firma, telefon, mobil, e-mail, hjemmeside, adresse og note.
  - `.vcf` er vCard 3.0 i UTF-8 med CRLF, escaping af `\ ; ,` og linjeskift, og foldning ved 75 bytes uden at dele æøå. QR-koden indeholder det samme kort uden foldning.
  - Siden åbner med et udfyldt, verificeret eksempel. Primær knap: "Hent kontaktkort (.vcf)". QR-koden kan hentes som PNG, SVG eller PDF som sekundære knapper.
- **Stregkoder** (`src/tools/barcode/`, logik i `src/lib/barcode.ts`):
  - Formater: EAN-13, EAN-8, UPC-A, Code 128 og Code 39.
  - Kontrolcifferet beregnes, eller det indtastede tjekkes. Er det forkert, vises "Kontrolcifferet er forkert: 2. Det rigtige er 1." med knappen "Brug 1".
  - Ugyldige tegn (fx æøå) og forkert længde forklares. Code 39 laver små bogstaver om til store.
  - Eksport: PNG i 4× som primær, SVG som sekundær. Tekst, højde og stregbredde kan vælges, og GS1-noten står på siden.
- **Menu, footer og forside:** Begge værktøjer har `ready: true` i `routes.ts` og kom automatisk med.
- **Ny afhængighed:** `jsbarcode` 3.12.3 (MIT, ingen afhængigheder). Licenslisten er uændret.

## Tests
- Vitest **71/71** (+19). Nye tests dækker:
  - escaping og æøå i vCard, foldning, filnavn og at vCard-QR afkodes til præcis samme tekst.
  - EAN-13: `400638133393` giver 1, og `4006381333932` afvises med forslaget 1.
  - EAN-8/UPC-A, og at Code 128 og Code 39 koder tal og bogstaver uden fejl.
- Playwright **287 bestået, 21 sprunget over**. Nye `e2e/vcard.spec.ts` og `e2e/barcode.spec.ts`:
  - **vCard:** verificeret eksempel på dansk og engelsk, hvor den hentede PNG afkodes til kortet; `.vcf`-indhold og escaping; tom formular; for lang note; blokering og "Hent alligevel".
  - **Stregkoder:** eksempel, forkert kontrolciffer og rettelse, længde- og tegnfejl, alle formater, PNG/SVG, tekst til og fra, og Indstillinger åben eller lukket.
  - Feltnavne-testen dækker nu alle tre værktøjer.
- **Fejl fundet og rettet:**
  - I WebKit virkede "Brug 1" ikke: blur udløste `change`, siden blev tegnet om, og WebKit droppede klikket. Nu tegnes der kun om ved reelle ændringer.
  - To kapløb i testene er lukket med `afterRecheck()` i `e2e/helpers.ts`.

## Fund: trin 2 i scan-tjekket på tætte koder
Et fuldt vCard giver en QR-kode på ca. 65–75 moduler. Her er trin 2 støjende: "uden land" gav "verificeret", mens "uden titel og land" gav "svær at læse". Det fulde danske eksempel var "svær at læse", og det engelske var det selv uden land og mobil. Derfor er eksemplerne kortet til: dansk uden land, engelsk uden adresse. Med de tal er trin 2 for mildt på små koder (besked 002) og for strengt eller tilfældigt på tætte koder. Det bør kalibreres efter telefontesten. Et forslag er at koble trin 2 til modulantal eller til fysisk størrelse frem for faste 3 px pr. modul.

## Åbne spørgsmål
1. Kalibrering af trin 2 (se ovenfor). Venter på telefontest.
2. Stregkoder har intet scan-tjek, fordi det kræver en afkoder (fx `@zxing/library`, Apache-2.0, ca. 400 KB). Ønskes det?
3. `.vcf` gemmes som UTF-8 uden BOM. Det følger standarden og virker på telefoner, men ældre Outlook til Windows kan vise æøå forkert. Test gerne import i Outlook.

## Jakob tester
Kør `npm run build` og `npm run preview`.
- Åbn `/da/vcard-visitkort/`, hent `.vcf`, send den til telefonen og importér den i kontakterne. Scan derefter QR-koden med kameraet.
- Åbn `/da/stregkode-generator/` og scan EAN-13-eksemplet og en Code 128 med en stregkode-app.

## Rettelser efter besked 005/006
Besked 006 (projektet genoptaget) sagde: udfør 005. Min egen udkast-fil `006-genoptagelse-og-rettelser.md` er slettet igen, og noten "udfør ikke" i 005 er fjernet, så kun Jakobs 006 gælder.

1. **Inverteret QR** får højst gul status (`capForInverted` i `src/lib/qr/verify.ts`). Eksport er stadig tilladt.
2. **Eksport-lås** i QR-studiet og stregkoderne: én fil ad gangen, knapperne er låst imens, og ændres koden undervejs, hentes intet.
   - Fundet under test: klikkede man "Hent PNG" under 150 ms efter et tastetryk, fik man den gamle kode. Nu tjekkes koden på skærmen altid først (`specOnScreen`).
   - Og blur (`change`) uden reel ændring afbryder ikke eksporten.
3. **vCard:** "Ryd eksempel" øverst. Første ændring rydder de øvrige eksempelværdier og viser "Eksemplet er ryddet". Felter, som autofyld allerede har udfyldt, bevares.
4. **hreflang x-default** peger på den engelske udgave af samme side. Kun `/`, `/da/` og `/en/` peger på `/`.
5. **Credits:** JsBarcode var med fra fase 2, og der er ingen nye pakker.
6. **Mobilmenu er en modal:**
   - Tab og Shift+Tab bliver i panelet, og fokus starter på første link.
   - Esc giver fokus tilbage til knappen.
   - `main` og `footer` er `inert`, mens panelet er åbent, og `aria-expanded` synkroniseres.
   - Jeg valgte en egentlig fokus-lås frem for "luk når fokus forlader", fordi Jakob bad om fokus-lås.
7. **SVG-logo** tegnes om til PNG (1024 px), så rå SVG aldrig følger med i eksporten.
8. **vCard** lytter også på `change`, så autofyld opdaterer koden.
9. **Hex-felt** ved begge farvevælgere, synkroniseret begge veje. 3-cifret hex og manglende `#` accepteres. En ugyldig værdi markeres, men ændrer ikke farven.
10. **"Kopiér billede"** i QR, vCard og stregkoder. Den laver samme tjek som download og bruger et `ClipboardItem` med et Promise, så det også virker i Safari. Knappen skjules, hvis browseren ikke kan kopiere billeder.
11. **Test-hint** under en verificeret kode, kun fra 900 px.

**Svar fra 006, som er gennemført:** Stregkoder viser "Gyldigt kontrolciffer" (med flueben) for EAN og UPC. Trin 2 og domæne-pladsholderen er uændrede.

**Tests:** Vitest **73/73** (+2: hex, inverteret). Playwright **325 bestået, 27 sprunget over**. Typecheck 0 fejl, licenslisten uændret.
- **Nye e2e-tests:** inverteret = gul, eksport-lås (med kunstigt langsom billedbehandling), blur under eksport, hex-felt, SVG-logo som PNG, test-hint, kopiér billede (QR og stregkode, kun Chromium), "Ryd eksempel" og automatisk rydning, autofyld via `change`, og fokus-lås og inert i mobilmenuen.
- **To forbigående fejl** i én fuld kørsel: PWA-installerbarhed (timeout på service worker) og blur-testen i WebKit mobil. De kunne ikke genskabes: begge bestod alene, og 152/152 bestod ved gentagelser i WebKit. Holdes øje med.
- **Ikke testet automatisk:** "Kopiér billede" i Safari og Firefox. Playwright kan kun give udklipsholder-tilladelse i Chromium.
