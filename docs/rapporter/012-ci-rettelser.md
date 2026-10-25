# Rapport 012 – CI-rettelser (besked 011 og 012)

**Commits:** `22cb64e` "CI: rettelser til Linux og Firefox" (inkl. besked 011 og 012), `67d3140` "CI: licenstjekket kan fejle". Pushet til `main`.
**Lokalt:** typecheck 0 fejl, Vitest 92/92, Playwright 449 ✓ / 31 sprunget over (Chromium + WebKit). Firefox kun i CI.

## De 4 fejl – årsager
1. **Firefox (2 fejl) – rigtig fejl, rettet i koden.** Firefox genskabte farvefelterne ved genindlæsning. Nu nulstiller alle 5 værktøjer deres felter til HTML-standarden ved opstart (`resetFields` i `src/lib/browser.ts`), før det gemte lægges på. Felter uden for `<form autocomplete="off">` har selv `autocomplete="off"` (QR/vCard-design, PNG-størrelse, stregkode-indstillinger og PDF-skala, favicon- og CSV-indstillinger). Testen er uændret, men udvidet med `#qr-fg-hex` og `#qr-dots`. Nye tests: stregkoder efter genindlæsning uden gemte indstillinger, og to tests (QR, stregkoder), der efterligner Firefox' genskabelse i alle browsere (`simulateRestoredFields` i `e2e/helpers.ts`).
2. **WebKit mobil, gennemsigtig PNG – en race i testen, ikke mistet alfa.** Den samme test var grøn i WebKit desktop på Linux (alfa = 0 i hjørnet). Sporet viser, at testen læste den gamle status "verificeret", før det nye tjek startede (150 ms forsinkelse). Klikket på "Hent PNG" tog 245 ms, fordi knappen først skulle rulles frem på mobil, og ramte knappen lige da tjekket slog den fra. Snapshottet viser, at status forblev "verificeret", og der kom ingen fejlmeddelelse, så eksporten startede aldrig. Rettelse: testen venter på det nye tjek (`afterRecheck`), som andre tests gør. Grøn 5/5 i WebKit mobil.
3. **WebKit desktop, 60.000 rækker – ikke en frossen side.** Hele behandlingen tog ca. 0,5 s på runneren, og WebKit nåede 10 billeder (grænsen var > 10). Ved en ny måling fandt jeg også, at Playwrights `setInputFiles` selv blokerer siden i op til 0,6 s (Chromium), før filen når siden. Testen måler nu det længste hul mellem billeder fra filens `change`. Hullet skal være under halvdelen af behandlingstiden (mindst 250 ms). Lokalt er hullet højst 85 ms (20 kørsler). En kunstig blokering på 600 ms bliver fanget i alle 4 projekter. Antal billeder og hul skrives som annotation i rapporten.

## Licenstjek (011, punkt 2)
`scripts/check-licenses.mjs` sætter nu exit-kode 1, og CI-trinnet har ikke længere `|| true`. Trinnet kører lige efter `npm ci`. OR-udtryk godkendes, når én licens er tilladt. De godkendte byggeværktøjer (BlueOak, Python-2.0, CC-BY/CC0, zod-to-ts uden felt) står med begrundelse i scriptet. Alt, der kan nås fra browser-afhængighederne (7 pakker), skal altid være tilladt. Afprøvet med en falsk GPL-pakke, der fik tjekket til at fejle.
**Spørgsmål:** På Linux installerer sharp `@img/sharp-libvips-linux-x64` (LGPL-3.0-or-later). Jeg har undtaget alle sharps platformspakker som samme godkendelse som win32-pakken. Tjekket fejler, hvis `passthroughImageService()` forsvinder. OK?

## Minutforbrug (012, punkt 3)
Workflowet kører nu kun ved push til `main` og manuelt. Commits, der kun rører `docs/**`, `*.md` og `gemini-pakke/**`, udløser ingen kørsel, en ny kørsel afbryder en gammel, og Playwright-browserne caches efter version (1.64.1).
**Hvor de ca. 27 min uden for e2e sandsynligvis går:** mest i "playwright install --with-deps". Det henter 3 browsere (ca. 0,5 GB) og installerer systempakker via apt (WebKit og Firefox kræver mange, bl.a. GStreamer). Det tager normalt 3–8 min, men meget mere ved en langsom apt-spejlserver. `astro check` tager 1–2 min. `npm ci`, Vitest og byg tager tilsammen under 3 min. 27 min er mere, end jeg kan forklare uden trin-tiderne.
**Forventet:** cachen sparer browser-hentningen (1–3 min), men apt-trinnet ("Installér systempakker til browserne") er der stadig. Den største besparelse er færre kørsler: de fleste commits i arbejdsgangen er beskeder og rapporter. Er apt-trinnet stadig det store, kan næste skridt være Playwrights officielle container (`mcr.microsoft.com/playwright:v1.64.1-noble`), hvor browsere og systempakker er forudinstalleret. Det er ikke lavet, fordi besked 012 beder om `install-deps`.

## Afvigelse
vCard-felterne beholder deres autofyld-tokens (`given-name`, `email` …) i stedet for `autocomplete="off"`, fordi autofyld blev bevaret i besked 005. Nulstillingen ved opstart sørger for, at genskabte værdier ikke bliver stående.

## Til Jakob
- Send resultatet af næste kørsel (vises ved commit `e1c5268`; pushet 91197db..e1c5268 rører kode, så `paths-ignore` springer den ikke over) og tiden for hvert trin.
- `docs/OVERDRAGELSE.md` har ændringer, som jeg ikke har committet (det er din fil).
- **STOP.** Fase 4 starter, når CI er grøn, eller når tilbageværende fejl er forklaret og godkendt.
