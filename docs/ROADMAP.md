# Roadmap – NoCloudKit

Én PWA, ét domæne, mange suiter. Målet er indtjening: hver suite lanceres i en lille første version (5–6 værktøjer), måles i Google Search Console og Cloudflare Analytics i 4–8 uger, og de suiter, der får trafik, udbygges først.

Detaljerede værktøjslister, forbedringer og licenser: porteføljedokumentet "PWA-portefølje 2027 – 10 suiter" (Claude-dokument + `PWA-portefolje-2027.md`).

## Suiter

| Prioritet | Suite | Målgruppe | Indtægt | Markedsbevis | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | Web & Biz | Små virksomheder, webfolk | Pro + annoncer | QR-koder deaktiveret efter 7 dage (Trustpilot-klager) | I gang |
| 2 | CareerKit | Jobsøgere | Pro (engangskøb) | CV-prøve 1,95 $ → 24,95 $/md er hyppigste klage | Planlagt |
| 3 | ClassKit | Lærere, trænere | Annoncer + skolelicens | Wheel of Names ~19 mio. besøg/md | Planlagt |
| 4 | Fil & PDF | Alle | Annoncer + Pro | iLovePDF ~217 mio. besøg/md | Planlagt |
| 5 | DevKit *(ny)* | Udviklere | Annoncer | jsonformatter.org ~3,9 mio. besøg/md | Planlagt |
| 6 | CreatorBox | Sælgere, SoMe | Pro | remove.bg tager betaling pr. billede | Planlagt |
| 7 | BrainBox | Puzzle-spillere | Annoncer | sudoku.com ~43 mio. besøg/md | Planlagt |
| 8 | Beregner Norden | DK/NO/SE | Annoncer | Omni Calculator ~18 mio. besøg/md | Planlagt |
| 9 | TypeLab | Elever, kontorfolk | Annoncer + Pro | Monkeytype ~15 mio. besøg/md | Planlagt |
| 10 | AudioLab | Musikere, podcastere | Pro | vocalremover.org ~12,7 mio./md | Planlagt (tung, AI) |
| 11 | Text & Study | Studerende | Pro | Ikke målt – valider søgeord før bygning | Planlagt (tung, AI) |

Fravalgt: MakerKit (2026-10-24), pasfoto-PWA (2026-10-24).

## DevKit – foreløbig værktøjsliste
JSON-formatering og validering · JSON ↔ CSV/YAML · Base64 (tekst og fil) · JWT-dekoder (kun dekodning, intet sendes) · regex-tester · tekst-sammenligner · hash (SHA-256 m.fl. via WebCrypto) · UUID/ULID · URL-kodning og query-parser · Unix-tidsstempel · cron-forklarer · farvekonverter (HEX/RGB/HSL) · SQL-formatering · password- og passphrase-generator · certifikat-læser (PEM).
Biblioteker, der skal licens-tjekkes: js-yaml, sql-formatter, cronstrue. Indtægt: annoncer; ingen Pro i første version.

## Tempo
- Lette suiter (Web & Biz, ClassKit, CareerKit, Beregner Norden, BrainBox, TypeLab, DevKit): første version på ca. en weekend hver, når kernen findes.
- Fil & PDF, CreatorBox: længere – mange rigtige testfiler.
- AudioLab, Text & Study: længst – AI-modeller i browseren.

## Når en ny suite tilføjes
1. Post i `src/config/routes.ts` + tekster i `src/i18n/*.json`.
2. Egen spec i `docs/specs/<suite>-spec.md`.
3. Linje i `docs/BESLUTNINGER.md` og opdateret tabel her.
