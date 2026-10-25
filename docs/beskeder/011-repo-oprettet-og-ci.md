# Besked 011 – repoet findes, CI og videre til fase 4

Ny Claude Code-session. Læs `CLAUDE.md`, `docs/STATUS.md`, besked 009 og 010 og rapporten `docs/rapporter/009-git-og-ci.md`. Gengiv ikke filer i svarene – henvis til stier, så konteksten holdes nede.

## Status fra Jakob (2026-10-25 aften)
- Det private repo findes: `https://github.com/Aftermidnight131/nocloudkit`. `origin` er sat, og `main` er pushet. Fremover er `git push` nok.
- STOP i besked 009, punkt 2, er dermed løst. Åbent spørgsmål 7 i `docs/STATUS.md` kan lukkes.
- Resultatet af første Actions-kørsel skriver Jakob i chatten, da du ikke kan se det private repo. Ved rød kørsel lægger han rapport-zip'en fra Actions (Artifacts) i `docs/ci/` eller indsætter de sidste linjer af loggen.

## 1. Hvis CI er rød
- Læs rapporten i `docs/ci/`, ret fejlene, og commit separat: "CI: rettelser til Linux og Firefox". Push, og bed Jakob se næste kørsel.
- Tilføj `docs/ci/` til `.gitignore` – rapporterne skal ikke i repoet.
- En test, der ikke kan køre i en bestemt browser, springes over eksplicit med begrundelse (som i besked 008) – aldrig stille.

## 2. Licenstjekket i CI skal kunne fejle
I dag viser trinnet kun listen. Lav det om, så kørslen fejler, hvis en afhængighed (inkl. indirekte) har en licens uden for MIT, Apache-2.0, BSD eller ISC. Et "OR"-udtryk godkendes, når mindst én af licenserne er tilladt (fx DOMPurify "MPL-2.0 OR Apache-2.0"). Byggeværktøjer, der ikke ender i den færdige side, må listes som undtagelser med begrundelse i scriptet.

## 3. Derefter
Punkt 3 og 4 i besked 009 med præciseringerne i besked 010 (CSV-knaptekster og fase 4: e-mailsignatur). Stop som beskrevet under "Ved stop" i 009, og push efter commit "Fase 4: e-mailsignatur".
