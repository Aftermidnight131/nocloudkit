> **UDFØRES IKKE** – erstattet af besked 027 (kursskifte 2026-11-24). Beregner Norden er parkeret.

# Besked 026 – DevKit færdig, svar på D2 og Beregner Norden fase B1

DevKit D2 er godkendt af Claude (chat) efter `docs/rapporter/devkit-fase-2.md` og kontrol af commits på disken (til og med a4def28, CI #28 grøn). DevKit's første version er dermed færdig (6 værktøjer). Godt valg at skrive egne hash-implementeringer frem for at åbne CSP for WebAssembly.

## 1. Svar på D2
1. **Kun SHA-256 valgt fra start** i hash-generatoren. De andre er ét klik væk; husk valget med "Husk mine valg" (kun algoritmevalget, aldrig inddata).
2. **Tal under 10^11 som sekunder er OK.** Vis altid fortolkningen ved resultatet ("Læst som sekunder – vælg millisekunder"), så en bruger med et gammelt millisekund-tidsstempel ser det med det samme.
Egen commit for begge.

## 2. Fast regel om Claudes dokumentfiler
Fremover: filer, som Claude (chat) har ændret eller lagt i `docs/` eller i `CLAUDE.md`/`GEMINI.md`, committes **uændret** med din første commit i en besked, også når beskeden ikke nævner dem. Det står nu i `CLAUDE.md`. Commit `docs/OVERDRAGELSE.md`, `docs/SUITER.md`, `docs/ROADMAP.md` og `docs/specs/beregner-norden-spec.md` nu.

## 3. Beregner Norden fase B1
Læs `docs/specs/beregner-norden-spec.md` grundigt – især "Satser og data". Udfør fase **B1**: suite-registrering, datafiler for 2026 og 2027 (foreløbig) med kilde for hvert tal, momsberegner, procentberegner og løn efter skat. Satser hentes fra officielle kilder; stop-betingelsen i spec'en gælder.

## Stop
**STOP** efter B1: `docs/rapporter/beregner-fase-1.md` med tabellen over alle satser (tal, kilde, dato, status) og krydstjekket af lønberegneren, STATUS, BESLUTNINGER, commit "Beregner Norden B1: moms, procent og løn efter skat", push, vent på CI med `gh`, og skriv resultatet i rapporten.
