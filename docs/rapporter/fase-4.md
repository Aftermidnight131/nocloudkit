# Fase 4 – e-mailsignatur (+ besked 013: intet klik må forsvinde)

**Status:** bygget og testet i Chromium og WebKit (Firefox kun i CI). Venter på "fortsæt". Fase 5 kræver domænet.
**Lokalt:** typecheck 0 fejl, Vitest 103/103, Playwright 527 ✓ / 37 sprunget over (bevidst, fx udklipsholder kun i Chromium).
**Commits:** `c35c4ac` "Eksport: intet klik må forsvinde" (inkl. besked 013 og `docs/OVERDRAGELSE.md`), derefter `793660a` "Fase 4: e-mailsignatur".

## 1. Racen fra kørsel 2 (vCard, WebKit mobil)
- **Hvor klikket forsvandt:** i pausen på 150 ms efter en ændring stod knappen aktiv med den gamle status. Når tjekket startede, blev knappen slået fra, og et klik i det øjeblik ramte en slået-fra knap: ingen download, ingen besked. Desuden returnerede `onExport` stille, når koden blev ændret under eksporten, og `specOnScreen` kunne give null, hvis et nyere tjek overhalede det første.
- **Rettelse** (`src/tools/qr/qr-studio.ts`): knapperne bevarer deres tilstand under et tjek. Et klik venter på tjekket og henter den nye kode. Kan koden ikke hentes, står årsagen i status. Ændres koden under selve eksporten, vises "Koden blev ændret … Klik igen" under knapperne. vCard: .vcf-knappen opdateres med det samme.
- **Tests samlet:** status har nu `data-settled`. Alle læsninger af QR-status går gennem `settled`/`expectState` (`e2e/helpers.ts`), og vCards `settle` er fjernet. Nye tests: klik straks efter en ændring (QR 4 varianter, vCard efter første ændring), klik under tjekket (ny kode / kode, der ikke kan scannes) og eksport-lås med besked.
- Andre værktøjer: CSV, favicon og stregkoder slår knapper fra eller tegner i samme hændelse, så de har ikke racen.
- **Set én gang lokalt, ikke genskabt:** "url med logo" i WebKit desktop ventede 30 s på, at "Hent PNG" blev "stabil". 48 gentagelser var grønne. Hold øje med den i CI.

## 2. CSV-knapperne
"Hent til dansk Excel" og "Hent som standard-CSV" har hver en linje under sig (teksterne fra besked 010), koblet med `aria-describedby`. Parenteserne i knapteksterne er fjernet.

## 3. E-mailsignatur (`src/tools/signature/`, logik i `src/lib/signature.ts`)
- Felter som i besked 010. Udfyldt eksempel, der ryddes ved første ændring, plus "Ryd alle felter". Alle felter har `autocomplete="off"` og nulstilles ved opstart.
- 3 skabeloner (klassisk med logo til venstre, kompakt uden logo, moderne med logo øverst). Accentfarve med hex-felt og skriftstørrelse 12/14/16 px. "Husk mit design" gemmer kun skabelon, farve og størrelse.
- Output: kun `table/tbody/tr/td`, `a`, `span`, `strong` og `img` med inline-styles og Arial. Ingen `<style>`, klasser, SVG eller data:. Telefon som `tel:`, e-mail som `mailto:`. Alt input escapes; links kun http(s).
- Logo kun som https-URL med forklaring på siden. Der advares straks ved ugyldig adresse, http, data: og SVG, og når billedet ikke kan hentes. Advarsel ved lys accentfarve.
- Sociale links som tekstlinks (ingen ikoner). Sådan bliver der ingen billeder fra tredjeparter.
- "Kopiér signatur" (text/html + text/plain). Uden ClipboardItem markeres forhåndsvisningen, og der kopieres; ellers vises en besked. "Kopiér HTML-kode" og "Hent som .html-fil" er sekundære.
- Vejledning til Gmail, Outlook på nettet, Outlook til Windows/Mac og Apple Mail som foldbare afsnit.
- Tests: 11 unit og 15 e2e pr. projekt (escaping, kun tabeller/inline, begge MIME-typer i Chromium, Ryd alle felter, skabelonskift, logo-advarsler, Husk mit design, genskabte felter, engelsk side).

## Til Jakob
1. **CI:** Send resultatet af kørslen for `793660a` ("Fase 4"). Den indeholder også `c35c4ac`, hvis kørsel sandsynligvis blev afbrudt af det nye push (`concurrency`). Er den rød, retter jeg det først.
2. **Test (spec):** indsæt signaturen i Gmail (web) og Outlook (web), og send en testmail til dig selv. Prøv gerne et logo fra en rigtig https-adresse.
3. Vejledningernes menunavne er skrevet efter, hvad jeg ved om de aktuelle versioner. Ret dem, hvis din Gmail/Outlook viser noget andet.
4. **STOP.** Fase 5 (tekster, SEO, lancering) kræver, at domænet er købt.
