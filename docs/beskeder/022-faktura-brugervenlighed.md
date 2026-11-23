# Besked 022 – faktura: forhåndsvisning og hurtig indtastning af mange linjer (fra Jakobs test 2026-10-27)

Jakob har testet fakturaen som en håndværker ville: 3 spær i en bestemt størrelse, 2 pakker lim, 1 palle, 5 ledninger, muffer osv. To ting er for dårlige i dag:
1. **Ingen forhåndsvisning** – man ser kun totaler og skal hente PDF'en for at se fakturaen.
2. **Linjerne er tunge at taste:** hver linje er et kort med 7 felter under hinanden, og "Tilføj linje" står nederst. Ti linjer bliver en lang, uoverskuelig formular.

Fakturaen skal kunne konkurrere med Billy/Dinero på oplevelsen ved selve udfyldningen. Egne commits pr. punkt.

## 1. Forhåndsvisning af fakturaen
- En live forhåndsvisning af selve dokumentet (A4-forhold, skaleret til kolonnen), der opdateres, mens man skriver: logo, afsender, kunde, nummer/datoer, linjetabel, totaler, betalingsoplysninger og note – i den valgte skabelon, accentfarve og fakturasprog.
- Den bygges i HTML ud fra **samme layoutdata** som PDF'en (fælles model i `src/lib/invoice/`), så de ikke kan glide fra hinanden. En test sammenligner teksten i forhåndsvisningen med teksten udtrukket af PDF'en (pdf.js i testene) for flere fakturaer.
- Ikke en indlejret PDF (iframe/blob er blokeret af CSP og virker dårligt på iPhone).
- Desktop: forhåndsvisningen står i højre kolonne over totaler og knapper (sticky ved rulning). Mobil: fanerne "Udfyld" / "Vis faktura".
- Manglende § 58-felter markeres i forhåndsvisningen (fx stiplet felt "Mangler: købers adresse"), ud over den nuværende liste.

## 2. Linjer, der er hurtige at taste
- **Desktop (≥ 900 px): én linje = én række** i en tabel: Beskrivelse (bred) | Antal | Enhed | Enhedspris | Rabat | Moms | Beløb | ⋯-menu (Gem som produkt, Duplikér, Flyt op/ned, Slet). Kolonneoverskrifter én gang øverst, ikke label pr. felt (labels findes stadig for skærmlæsere).
- **Mobil:** kompakte kort med Beskrivelse, Antal, Enhed og Pris synlige; Rabat og Moms under "Mere" pr. linje.
- **Tastatur:** Enter i sidste felt (eller Ctrl+Enter hvor som helst i en linje) opretter en ny linje og sætter fokus i Beskrivelse. Tab går naturligt gennem rækken. En tom sidste linje tæller ikke med og giver ingen fejl.
- **Standardværdier på nye linjer:** antal 1, enhed som forrige linje (ellers "stk."), moms som forrige linje (ellers 25 %).
- **Enhed** med forslag (datalist): stk., pk., palle, m, m², m³, kg, l, timer, km, sæt – fri tekst tilladt. Engelske forslag på engelsk faktura.
- **Gemte produkter** foreslås direkte i Beskrivelse-feltet, mens man skriver (datalist/combobox), og udfylder enhed, pris og moms. Den separate vælger kan blive som alternativ.
- **Indsæt mange linjer på én gang:** "Indsæt fra regneark" – kopier rækker fra Excel/Google Sheets (tabulator-separeret: beskrivelse, antal, enhed, pris[, moms]) og indsæt; vis en forhåndsvisning af de fortolkede linjer før de tilføjes. Danske decimaler (komma) og tusindtalspunktum forstås.
- **Slet med fortryd:** "Linje slettet – Fortryd" i nogle sekunder i stedet for at spørge.
- "Tilføj linje" står både under tabellen og som tom sidste række, så man aldrig skal lede efter den.
- Beløb pr. linje og totaler opdateres med det samme.

## Tests
- Brugertest som e2e: indtast 10 linjer kun med tastaturet (inkl. Enter for ny linje) og tjek totalen; indsæt 15 linjer fra regneark med komma-decimaler; duplikér, flyt, slet + fortryd; gemt produkt via forslag i Beskrivelse.
- Forhåndsvisning = PDF-tekst for 3 forskellige fakturaer (moms/uden moms, rabat, EUR, engelsk).
- Mobil (390 px): ingen vandret rulning, "Mere" pr. linje, fanerne Udfyld/Vis faktura.
- 100 linjer uden mærkbar forsinkelse; PDF med mange linjer bryder korrekt over flere sider med gentagne kolonneoverskrifter og totaler på sidste side.
- Lighthouse ≥ 90 og CSP-test grøn som før.

## Stop
Rapport `docs/rapporter/faktura-ux.md`, STATUS, BESLUTNINGER, commit, push, STOP – og spørg Jakob om CI-resultatet.
