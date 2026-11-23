# Rapport – besked 022: faktura-forhåndsvisning og hurtige linjer

**Dato:** 2026-11-23 · **Commit:** "Faktura: forhåndsvisning og hurtig indtastning af linjer (besked 022)"

## Lavet
**1. Forhåndsvisning**
- Fælles layoutmodel `src/lib/invoice/layout.ts` (formaterede tekster: afsender, kunde, nummer/datoer, linjer, totaler, betaling, note, sidefod). `pdf.ts` tegner nu herfra; `preview.ts` bygger HTML'en fra samme data (kun `textContent`, CSP-sikker).
- Desktop (≥ 900 px): A4-siden står øverst i højre kolonne over totaler og knapper, sticky ved rulning; højden tilpasses skærmen. Klik eller "Forstør forhåndsvisningen" åbner et stort vindue (`<dialog>`, mindst 1:1). Skabelon, accentfarve, logo og dokumentsprog følger med.
- Mobil (< 900 px): fanerne "Udfyld" / "Vis faktura" ("Vis tilbud" ved tilbud).
- Manglende § 58-felter vises i siden som stiplede felter ("Mangler: Kundens adresse") ud over listen.
- "Dine data" og "Dine dokumenter" er flyttet fra højre kolonne til under indstillingerne (ellers ville den sticky boks dække dem).

**2. Linjer**
- Fra 1024 px: én linje = én række med kolonneoverskrifter én gang; labels findes stadig for skærmlæsere. Under 1024 px: kompakte kort med Beskrivelse, Antal, Enhed og Pris; Rabat og Moms under "Mere" (åbnes automatisk, hvis linjen har rabat eller 0 % moms).
- ⋯-menu pr. linje: Gem som produkt, Duplikér, Flyt op/ned, Slet. Slet giver "Linje slettet. Fortryd" i 8 sekunder.
- Der står altid en tom linje nederst (tæller ikke med, giver ingen fejl); "Tilføj linje" hopper til den.
- Tastatur: Enter i pris, rabat eller moms (og Ctrl+Enter hvor som helst i linjen) → ny linje med fokus i Beskrivelse. Nye linjer: antal 1, enhed og moms som forrige (ellers "stk."/"pcs" og 25 %).
- Enhedsforslag (datalist) på dokumentets sprog; gemte produkter foreslås i Beskrivelse og udfylder enhed, pris og moms (den gamle vælger er bevaret).
- "Indsæt fra regneark": tabulator-separerede rækker (beskrivelse, antal, enhed, pris[, moms]) med forhåndsvisning og fejl pr. række; overskriftsrække springes over; danske og engelske decimaler. Indsætter man flere celler direkte i en beskrivelse, åbnes panelet med det indsatte (`src/lib/invoice/lines.ts`).

## Tests
- Vitest `invoice.test.ts` 26/26 (nye: 100 linjer over flere sider med gentagne overskrifter og totaler kun på sidste side, regneark-fortolkning, standardværdier, fælles layout).
- Playwright `invoice-lines.spec.ts` (ny) + `invoice.spec.ts` i Chromium og WebKit, desktop og mobil: 112/112. Bl.a. 10 linjer kun med tastatur, 15 linjer fra regneark, duplikér/flyt/slet + fortryd, produktforslag, forhåndsvisning = PDF-tekst for 3 fakturaer (dansk med rabat og leveringsdato; engelsk i EUR; ikke momsregistreret, Minimal), mobil 390 px, 100 linjer (< 250 ms fra tastetryk til opdateret total og forhåndsvisning).
- CSP-spec 7/7. Lighthouse faktura: mobil 92/100 (da) og 100 (en), desktop 100 i alle kategorier.

## Afvigelser og åbne spørgsmål
1. **Rækkevisning fra 1024 px, ikke 900 px.** Med forhåndsvisningen i højre kolonne er der ved 900–1023 px ikke plads til 8 kolonner; der vises kompakte kort. Vil du hellere have tabellen fra 900 px (forhåndsvisningen må så stå under formularen i det interval)?
2. Container queries blev fravalgt: Chrome regnede højden af linjeområdet som 0, når produkt-datalisten fik indhold (fanget af testene).
3. Forhåndsvisningen er én lang side (ikke opdelt i A4-sider); PDF'en deler stadig korrekt.
4. Én commit for hele 022 i stedet for én pr. punkt: begge punkter ændrer de samme filer (`InvoiceTool.astro`, `invoice-app.ts`).
