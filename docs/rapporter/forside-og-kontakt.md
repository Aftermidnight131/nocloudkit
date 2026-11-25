# Rapport – besked 028: forside-hierarki og kontakt

**Dato:** 2026-11-25 · Kodefrysen gælder stadig; intet fra Fil & Privatliv-spec'en er bygget.

## Commits
- fa5c612 Docs: Geminis 2. gennemgang, faseplan og Fil & Privatliv-spec (uændret).
- c38e204 Forside: hovedidentitet "Værktøjer til dine filer, din virksomhed og din skole – direkte i browseren" (da/en) og "Intet uploades, ingen konto, intet abonnement …". Web & Biz øverst med alle værktøjer; Undervisning og DevKit under "Flere værktøjer". Suiter har `tier` i `routes.ts`, så Fil & Privatliv bliver primær med én linje. Sæsonboks "Julebanko? Lav og print plader gratis: Bankoplader · Ord-bingo" på den danske forside, styret af `src/config/season.ts` (1. nov.–31. dec.); ingen pop-up.
- ae80c09 Kontakt: "Spørgsmål, fejl eller idéer? Skriv til … Jeg svarer, så hurtigt jeg kan." på Om- og privatlivssiden; "Fandt du en fejl, eller har du en idé? Skriv en e-mail" nederst på alle værktøjssider (`mailto:` med "NoCloudKit – <værktøj>" som emne). Adressen er `SITE.email` (pladsholder).
- CI-rettelse af testen "ingen forespørgsler": se nedenfor.

## Tests
- Vitest 259/259 (ny: sæsonperioder inkl. hen over nytår).
- Ny `e2e/home.spec.ts`: hovedindhold over folden ved 390 × 844 og 1280 × 800 (h1, lead, Web & Biz; på desktop også første værktøj), rækkefølge og "Flere værktøjer", sæsonboks med fast dato i og uden for perioden, ingen boks på engelsk, kontaktafsnit og mailto-links.
- Hele suiten: 1.482 ✓, 79 sprunget over, 11 fejl under tung belastning (35 min mod normalt ca. 25):
  - 1 reel testfejl: "ingen forespørgsler" talte en GET af Workerens eget script (`/_astro/devkit-worker-*.js`), der hentes igen, når en ældre beregning stoppes. Testen tillader nu GET af `/_astro/`-filer og fejler stadig på alt andet. Intet indhold blev sendt.
  - 10 WebKit-timeouts og -nedbrud – alle bestod ved genkørsel.
- Undervejs kørte en gammel testserver fra en tidligere kørsel på port 4324/4325 med forældet CSP og gav falske CSP-fejl; den er stoppet.

## Lighthouse
| Side | Mobil | Desktop |
| --- | --- | --- |
| /da/ | 86–98 (tre kørsler: 86, 89, 98) / 100 / 100 / 100 | 100 ×4 |
| /en/ | 100 ×4 | 100 ×4 |
| /da/om/ | 100 ×4 | 100 ×4 |
| /da/faktura-generator/ | 92 / 100 / 100 / 100 | 99 / 100 / 100 / 100 |

Den danske forside på mobil svinger på udviklingsmaskinen (TBT 160–560 ms); den engelske med samme script giver 100. CLS er 0.

## Åbne spørgsmål
1. ~~Sæsonboksen på engelsk?~~ Besvaret: den bliver kun på den danske forside (julebanko er dansk).

## CI-resultat
- **Ingen kørsel startet.** Pushet af edb986a (med 9e2ddae, ae80c09, c38e204 og fa5c612) er modtaget af GitHub (`git ls-remote` viser edb986a), og workflowet "Test" er aktivt, men GitHub har ikke oprettet nogen kørsel eller check suite for commit'erne efter over 25 min. Pushet indeholder kodeændringer, så `paths-ignore` for docs forklarer det ikke.
- Seneste kørsel er stadig #30 (38ae0dd, grøn). Minutkvoten for Actions kan ikke læses med det nuværende `gh`-login (kræver scope `user`).
- Jeg har ikke startet workflowet manuelt, fordi CLAUDE.md kun tillader at læse kørsler med `gh`.
- **#31 (358387d) grøn – startet manuelt** med `gh workflow run test.yml --ref main` efter Jakobs godkendelse (ny regel i CLAUDE.md). 358387d indeholder alle commits fra besked 028. Kørslen tog 33 min.
