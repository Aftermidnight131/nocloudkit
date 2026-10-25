# Besked 006 – projektet genoptages

Jakob har besluttet at bygge LokalKit færdigt efter planen. Status "i bero" i `docs/STATUS.md` gælder ikke længere.

## Nu: udfør besked 005
Udfør alle punkter i `docs/beskeder/005-rettelser-efter-gennemgang.md` (inverteret QR højst gul, eksport-lås, "Ryd eksempel" på vCard, hreflang x-default, credits, fokus i mobilmenuen, SVG-logo som PNG, `change`-events på vCard, hex-felt ved farvevælgere, "Kopiér billede", test-hint).

## Svar på de åbne spørgsmål fra fase 2
1. **Scan-tjek af stregkoder:** nej, ikke nu. `@zxing/library` er for stor til gevinsten. Kontrolciffer og validering er dækket af unit-tests, og JsBarcode tegner deterministisk. Vis i stedet en tydelig "Gyldigt kontrolciffer ✓"-status.
2. **Trin 2 veksler på tætte koder (fuldt vCard):** behold indstillingen, indtil Jakobs telefontest er lavet. "Svær at læse" er kun en advarsel og blokerer ikke eksport, så det er acceptabelt indtil da.
3. **Domæne:** Jakob køber `lokalkit.dk`. Behold pladsholderen i `src/config/site.ts`, indtil han bekræfter købet i en besked; `SITE.exampleUrl` = `https://lokalkit.dk` er allerede korrekt.

## Ved stop
- Kør alle tests.
- Skriv "Rettelser efter besked 005/006" nederst i `docs/rapporter/fase-2.md`.
- Opdater `docs/STATUS.md` ("Lige nu": klar til fase 3) og `docs/BESLUTNINGER.md` (projektet genoptaget 2026-10-25 + svarene ovenfor).
- Stop. Fase 3 (favicon + CSV-renser) starter, når Jakob skriver "fortsæt".
