# Besked 002 – rettelser til fase 1

Fase 1 er godt lavet: arkitekturen i `routes.ts`, UTF-8-håndteringen, licens-scriptet og testdækningen holder. Ret nedenstående, før fase 2 starter. Det handler om, at "Verificeret scanbar" skal være et løfte, vi kan stå inde for.

## 1. Bloker eksport af koder, der ikke kan scannes
I `update()` i `src/tools/qr/qr-app.ts` kaldes `setExportEnabled(true)` også når `result.ok` er falsk. Brugeren kan altså hente en kode, vi selv har kunnet se ikke virker.
- Når scan-tjekket fejler: deaktiver eksportknapperne.
- Vis en lille sekundær knap/link "Hent alligevel (ikke anbefalet)" / "Download anyway (not recommended)", som åbner eksporten for den aktuelle kode. Brugeren bestemmer, men skal vælge det aktivt.

## 2. Deaktiver eksport, mens tjekket kører
`current` sættes til den nye kode, før scan-tjekket er færdigt, men knapperne står stadig aktive fra forrige resultat. Kald `setExportEnabled(false)` samtidig med status "checking". Ryd også forhåndsvisningen i "for lang"-grenen, så der ikke står en gammel kode ved siden af fejlbeskeden.

## 3. Tjek den fil, der faktisk downloades
I dag tjekkes kun forhåndsvisningen på 640 px. PNG 512 er mindre end den, og SVG/PDF tjekkes slet ikke.
- PNG: afkod den genererede blob før download.
- SVG: rasterisér via `<img>` + canvas i 1024 px og afkod.
- PDF: afkod den 2048 px PNG, PDF'en bygges af (det gør koden allerede indirekte – gør tjekket eksplicit).
- Fejler tjekket: ingen download, vis eksportfejl med forklaring.

## 4. Et strengere scan-tjek
jsQR på et pixel-perfekt billede er optimistisk; en telefon ser et lille, sløret tryk. Gør tjekket to-trins:
1. Det nuværende tjek på fuld størrelse.
2. En stresstest: tegn koden ned til ca. 3 px pr. modul (inkl. stillezone) med `ctx.filter = 'blur(0.6px)'` og afkod igen.

Status:
- Begge består → "Verificeret scanbar".
- Kun 1 består → advarsel: "Kan scannes, men kan være svær at læse i små tryk eller på afstand – gør logoet mindre eller øg kontrasten." Eksport tilladt.
- 1 fejler → som punkt 1.

Tilføj unit-/e2e-tests: en kode med stort logo og lav kontrast skal ramme mellemtrinnet eller fejle; standardkoden skal bestå begge.

## Svar på åbne spørgsmål
1. **PDF:** behold A4 med koden på 100 mm. Trykkerier bruger SVG.
2. **"Forever QR":** OK som navn på værktøjet, men engelsk `title` og `h1` skal starte med søgeordene, fx "Free QR Code Generator with Logo – Never Expires". Tjek `en.json`.
3. **Valuta i JSON-LD:** OK.

## Derefter
Kør alle tests, tilføj et kort afsnit "Rettelser efter besked 002" nederst i `docs/rapporter/fase-1.md`, og stop. Fase 2 starter, når Jakob skriver "fortsæt".
