# Besked 027 – kursskifte: klar til lancering (erstatter besked 026)

Jakob har 2026-11-24 besluttet et kursskifte efter Geminis gennemgang (`docs/reviews/gemini-2026-11-24.md`) og Claudes vurdering (`docs/reviews/claude-vurdering-af-gemini-2026-11-24.md`). **Besked 026 (Beregner Norden B1) udføres ikke.** Domænet købes i denne uge; denne besked gør alt klar, så lanceringen derefter kun er domæneskiftet (`docs/LANCERING.md`).

## 0. Commit Claudes dokumenter
Commit uændret (reglen i `CLAUDE.md`): `CLAUDE.md`, `docs/OVERDRAGELSE.md`, `docs/ROADMAP.md`, `docs/SUITER.md`, `docs/specs/beregner-norden-spec.md`, `docs/beskeder/026-…` og denne besked, `docs/gemini/`, `docs/reviews/gemini-2026-11-24.md`, `docs/reviews/claude-vurdering-af-gemini-2026-11-24.md`, `docs/lancering-jakobs-tjekliste.md`. Commit: "Docs: kursskifte og Gemini-gennemgang".

## 1. Beslutninger (én linje hver i BESLUTNINGER)
- Lancering af de 20 færdige værktøjer (Web & Biz, ClassKit, DevKit) går forud for alt nyt. Kodefrys på nye suiter, til sitet er live.
- Fokus på 5 suiter: Web & Biz, Undervisning (ClassKit), DevKit, **Fil & Privatliv** (næste) og CareerKit. Parkeret (ikke slettet): Beregner Norden (moms og avance flyttes senere til Web & Biz), BrainBox, TypeLab, AudioLab, CreatorBox (billedkomprimering → Fil & Privatliv, profilbillede → CareerKit), Text & Study.
- **Ingen annoncenetværk** (AdSense m.fl.): de kræver cookies/samtykke og bryder CSP. Indtægt: Pro som engangskøb, evt. cookiefri sponsorbokse og tydeligt mærkede danske anbefalinger ("Reklamelink").
- Afsender på Om-siden: Jakob Kristensen og Nordic Web Sikring, CVR 46400348.
- e2e i CI: hele suiten i Chromium og WebKit, kun smoke i Firefox (se punkt 2f).

## 2. Klar til lancering (egne commits)
a. **Visningsnavn "ClassKit" fjernes** overalt på sitet: dansk "Undervisning", engelsk "Classroom tools" (suite-side, menu, forside, footer, OG-billeder, JSON-LD, tekster). Kode-id `classkit` og URL'er er uændrede.
b. **Om-siden** (da/en) får en kort afsender: "NoCloudKit er lavet af Jakob Kristensen, Hobro. Drives af Nordic Web Sikring, CVR 46400348." Skriv ikke mere om Jakob end det – ingen opdigtet historie. Kontakt-e-mail forbliver pladsholderen, til domænet er sat.
c. **"Virker uden internet"** forklares præcist og ens på værktøjssiderne, der kan: "Når siden er åbnet, virker værktøjet også uden internet – prøv at slå wi-fi fra." Undtagelser nævnes, hvor de findes (signaturens logo-tjek, første besøg). Aldrig "100 %".
d. **Kildelinje på printbare plader:** bankoplader og ord-bingo-PDF'er får nederst en lille linje "Lavet gratis på NoCloudKit – ingen konto, intet upload" med sitets adresse fra `SITE.url`. Valgfri at slå fra (afkrydsning, til som standard, valget huskes).
e. **Privatlivssiden:** fjern alt, der nævner annoncer som planlagt; skriv, at sitet ikke bruger annoncenetværk eller cookies. Cloudflare Web Analytics står stadig som planlagt (slås til ved lanceringen).
f. **CI hurtigere:** Firefox-projekterne kører kun tests mærket `@smoke` (én eller to centrale tests pr. værktøj + CSP, PWA og menu). Chromium og WebKit kører alt som nu. Notér den nye CI-tid i rapporten.
g. Kontrollér, at intet fra Beregner Norden er bygget eller registreret i `routes.ts`.

## Stop
**STOP**: `docs/rapporter/klar-til-lancering.md` (kort), STATUS ("Venter på Jakob: domænekøb og Cloudflare, se `docs/lancering-jakobs-tjekliste.md`"), BESLUTNINGER, push, vent på CI med `gh`, og skriv resultatet i rapporten. Domæneskiftet kommer i næste besked, når Jakob har købt domænerne.
