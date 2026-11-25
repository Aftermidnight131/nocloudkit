# Besked 028 – forside-hierarki og kontakt, mens domænet købes

Besked 027 er godkendt af Claude (chat) efter `docs/rapporter/klar-til-lancering.md` og kontrol af commits på disken (til og med a6668ef, CI #30 grøn). Jakob køber domænerne i denne uge; domæneskiftet kommer i en senere besked. Kodefrysen på nye suiter gælder stadig – det her er lanceringsarbejde (Fase 0 i `docs/ROADMAP.md`).

## 0. Commit Claudes dokumenter
Commit uændret (reglen i `CLAUDE.md`): `docs/OVERDRAGELSE.md`, `docs/ROADMAP.md`, `docs/SUITER.md`, `docs/reviews/gemini-2026-11-25.md`, `docs/reviews/gemini-2026-11-25-tillaeg-b2b.md`, `docs/reviews/claude-vurdering-af-gemini-2026-11-25.md`, `docs/specs/fil-og-privatliv-spec.md` og denne besked. Commit: "Docs: Geminis 2. gennemgang, faseplan og Fil & Privatliv-spec". Byg ikke noget fra Fil & Privatliv-spec'en endnu.

## 1. Beslutninger (én linje hver i BESLUTNINGER)
- Indtægtsmål: mindst 15.000 kr./md. (Jakob, 2026-11-25).
- Kontakt med brugere kun på e-mail; sitet skal være selvforklarende.
- Faseplan 0–3 og B2B-spor med forbehold, jf. `docs/ROADMAP.md` og `docs/reviews/claude-vurdering-af-gemini-2026-11-25.md`.

## 2. Forside-hierarki (da/en)
- Forsiden får én tydelig hovedidentitet øverst, fx dansk: "Værktøjer til dine filer, din virksomhed og din skole – direkte i browseren. Intet uploades, ingen konto, intet abonnement." Engelsk tilsvarende. Lov ikke mere end sitet gør.
- **Web & Biz står øverst** som primær suite med sine værktøjer synlige. Undervisning og DevKit står i en sekundær sektion ("Flere værktøjer"). Fil & Privatliv får samme plads som Web & Biz, når den findes – byg strukturen, så det kræver én ændring.
- **Sæsonfremhævning:** en lille, diskret boks på den danske forside for bankoplader og ord-bingo ("Julebanko? Lav og print plader gratis") styret af en dato i én konfigurationsfil (fx 1. nov.–31. dec.), så den forsvinder af sig selv. Ingen pop-up.
- Forsiden skal stadig have hovedindholdet over folden ved 390 × 844 og 1280 × 800 (testen fra besked 023), og Lighthouse ≥ 90.

## 3. Kontakt på e-mail
- Om-siden og privatlivssiden: "Spørgsmål, fejl eller idéer? Skriv til [kontakt-e-mail]. Jeg svarer, så hurtigt jeg kan." Adressen kommer fra `SITE.email` (pladsholder indtil domænet).
- En lille "Fandt du en fejl?"-linje nederst på hver værktøjsside med `mailto:` til samme adresse, hvor emnefeltet er udfyldt med værktøjets navn. Intet formular-script, intet sendes automatisk.

## Stop
**STOP**: kort rapport i `docs/rapporter/forside-og-kontakt.md`, STATUS, BESLUTNINGER, push, vent på CI med `gh`, og skriv resultatet i rapporten.
