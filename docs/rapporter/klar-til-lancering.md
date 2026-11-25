# Rapport – besked 027: kursskifte, klar til lancering

**Dato:** 2026-11-25 · Besked 026 (Beregner Norden B1) er ikke udført.

## Commits
- bc2b7c9 Docs: kursskifte og Gemini-gennemgang (Claudes dokumenter uændret).
- 4249d39 a) "ClassKit" fjernet fra sitet: "Undervisning" / "Classroom tools" (suite-side, menu, forside, Om, privatliv). Kode-id og URL'er uændrede; det byggede site har ingen "ClassKit".
- e857baa b) Om-siden: "NoCloudKit er lavet af Jakob Kristensen, Hobro. Drives af Nordic Web Sikring, CVR 46400348." Kontakt-e-mail er stadig pladsholderen.
- 25fb118 c) Værktøjssiderne: "Når siden er åbnet, virker værktøjet også uden internet – prøv at slå wi-fi fra. Første gang skal siden dog hentes med internet." Signaturen nævner logoet som undtagelse. Aldrig "100 %".
- 5f06b53 d) Kildelinje nederst på bankoplade- og ord-bingo-siderne (ikke opråberlisten): "Lavet gratis på NoCloudKit – ingen konto, intet upload · <adresse fra SITE.url>". Afkrydsning, til som standard, delt og husket.
- 7665d76 e) Privatliv: "ingen annoncenetværk (som fx Google AdSense)"; intet om planlagte annoncer. Web Analytics står stadig som planlagt.
- b73fe90 f) Firefox kører kun 34 tests mærket `@smoke` (én–to pr. værktøj + CSP, PWA, menu); Chromium og WebKit kører alt.
- 1fcf535 Rettelser efter fuld kørsel: offline-linjen flyttet fra introen til noterne (den skubbede "Drej hjulet" og QR's "Hent PNG" under 800 px), og adressen til kildelinjen skrives ind i HTML ved byggeriet i stedet for i JS (domænetesten).
- g) Kontrolleret: intet fra Beregner Norden er bygget eller registreret (`routes.ts`, `src/tools/`).

## Tests
- `astro check` 0 fejl; berørte specs grønne (bankoplader/ord-bingo inkl. kildelinje til/fra og husket, menu, core, dist, UI).
- Hele suiten (før rettelsen 1fcf535): 1.446 ✓, 79 sprunget over, 11 fejl – 5 reelle (offline-linjen og domænet i JS, rettet) og 6 WebKit-nedbrud/timing, der bestod ved genkørsel. Efter rettelsen: berørte specs 560 ✓ (3 WebKit-nedbrud bestod ved genkørsel).

## CI
- Forrige kørsel med hele Firefox: #28 tog 48 min fra start til slut (#24–#27: 36–40 min).
- Med kun @smoke i Firefox: se nederst.

## Forslag
- `docs/SUITER.md`/`ROADMAP.md`: ingen ændringer foreslået.

## CI-resultat
- #29 (4e2f3dc) **rød**: 1 fejl – QR "Hent PNG lige efter en ændring" i WebKit desktop: hverken download eller besked inden for 15 s (består 5/5 lokalt). Rettet i 38ae0dd: 30 s i testhjælperen.
- #30 (38ae0dd) **grøn** og dækker alt i besked 027.
- **Ny CI-tid:** 24,5 min for selve testkørslen (#29) og 26–30 min fra start til slut, mod 36–48 min med hele suiten i Firefox. 2 × 34 Firefox-tests i stedet for 2 × 384.
