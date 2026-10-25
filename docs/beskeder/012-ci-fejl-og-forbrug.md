# Besked 012 – første CI-kørsel: 4 fejl og for højt minutforbrug

Tillæg til besked 011, som stadig gælder. Udfør punkt 1 i 011 med det her som udgangspunkt. Rapport-zip'en fra Actions ligger i `docs/ci/`.

## Resultat af første kørsel (Jakob, 2026-10-25)
656 passed, 48 skipped, **4 failed**. Hele jobbet tog **38 min 34 s**, heraf e2e 11 min 34 s.
1. `[firefox-desktop]` og `[firefox-mobile]` `e2e/qr.spec.ts:334` "Husk mit design … slettes, når fluebenet fjernes": efter `reload()` er `#qr-fg` stadig `#0b6b4e`, ikke `#000000` (linje 356).
2. `[webkit-desktop]` `e2e/csv.spec.ts:96` "stor fil (60.000 rækker) renses uden at siden fryser".
3. `[webkit-mobile]` `e2e/qr.spec.ts:276` "gennemsigtig baggrund: PNG med alfa …".

## 1. Firefox: en rigtig fejl, ikke en testfejl
Firefox genskaber formularværdier ved genindlæsning. `QrDesign` står uden for `<form autocomplete="off">` (i vCard efter `</form>`), så farvefelterne får den gamle værdi tilbage, selvom intet er gemt. Brugeren kan så se et andet design end det, der var valgt, og "Husk mit design" ser ud til ikke at være slået fra.
- Ret det i koden. Testen er korrekt og skal ikke ændres.
- Alle værktøjers felter skal være dækket af `autocomplete="off"`, også felter uden for formularen. Det gælder design- og indstillingspaneler i QR, vCard, stregkoder, favicon, CSV og den kommende e-mailsignatur.
- Ved opstart skal hvert felt sættes eksplicit til enten den gemte værdi eller standardværdien. Det må aldrig afhænge af, hvad browseren har genskabt.
- Udvid testen, så den efter `reload()` også tjekker en select (`#qr-dots`) og hex-feltet, og lav en tilsvarende test for "Husk indstillinger" på stregkoder.

## 2. WebKit på Linux: find årsagen, før noget ændres
Begge tests er grønne i WebKit på Windows. Læs `error-context.md` og sporene i `docs/ci/`, og skriv årsagen i rapporten.
- **Rigtig fejl** (fx mistet alfakanal i PNG'en eller en side, der faktisk fryser): ret koden.
- **Langsommere runner** (fx for få billeder i 60.000-rækkers-testen): justér grænsen med en begrundelse i en kommentar. Testen skal stadig fange en side, der fryser helt. Spring den ikke over.
- Lav ingen generel `retries` for at få CI grøn.

## 3. Skær ned på minutforbruget
Med ca. 38 min pr. kørsel rækker de gratis minutter til omkring 50 kørsler om måneden, og i dag udløser hvert push en kørsel. Ret `.github/workflows/test.yml`:
- Udløs kun ved push til `main` og manuelt (`workflow_dispatch`).
- Brug `paths-ignore` for `docs/**`, `*.md` og `gemini-pakke/**`, så commits med beskeder og rapporter ikke koster minutter.
- Tilføj `concurrency` med `cancel-in-progress: true`.
- Cache Playwright-browserne (`~/.cache/ms-playwright`, nøgle efter Playwright-versionen fra `package-lock.json`). Systempakkerne installeres stadig med `npx playwright install-deps`.
- Skriv i rapporten, hvor de ca. 27 minutter uden for e2e sandsynligvis går, og hvad ændringerne forventes at spare. Jakob indsætter tiderne for de enkelte trin fra næste kørsel, så de kan sammenlignes.

## Commits og stop
- Punkt 1–3 i denne besked og punkt 1 i 011: én commit "CI: rettelser til Linux og Firefox". Push.
- Licenstjekket (punkt 2 i 011): egen commit.
- **STOP** derefter. Skriv en kort rapport i `docs/rapporter/012-ci-rettelser.md`, og bed Jakob om resultatet af næste kørsel. Fase 4 starter først, når CI er grøn, eller når de tilbageværende fejl er forklaret og godkendt.
