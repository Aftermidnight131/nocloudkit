# Roadmap – NoCloudKit

Én PWA, ét domæne, mange suiter. Målet er indtjening: hver suite lanceres i en lille første version (5–6 værktøjer), måles i Google Search Console og Cloudflare Analytics i 4–8 uger, og de suiter, der får trafik, udbygges først.

Detaljerede værktøjslister, forbedringer og licenser: porteføljedokumentet "PWA-portefølje 2027 – 10 suiter" (Claude-dokument; kopi i `docs/PWA-portefolje-2027.md`).

## Suiter

| Prioritet | Suite | Målgruppe | Indtægt | Status |
| --- | --- | --- | --- | --- |
| 0 | **Lancering** af de 20 færdige værktøjer på nocloudkit.com (+ .dk) | – | – | I gang: besked 027 + `docs/lancering-jakobs-tjekliste.md` |
| 1 | Web & Biz | Små virksomheder | Pro | Første version færdig (7 inkl. faktura). Senere: kreditnota, timeseddel/kørsel → faktura, moms/avance |
| 2 | Undervisning (ClassKit) | Lærere, foreninger, plejehjem | Evt. forenings-/eventpakke | Første version færdig (7) – julebanko er sæson nu |
| 3 | DevKit | Udviklere | Trafik og tillid | Første version færdig (6) |
| 4 | Fil & Privatliv | Alle med dokumenter og persondata | Pro | Næste – spec skrives af Claude (chat) |
| 5 | CareerKit | Jobsøgere | Pro | Efter Fil & Privatliv |
| – | Beregner Norden, BrainBox, TypeLab, AudioLab, CreatorBox, Text & Study | – | – | **Parkeret** 2026-11-24 |

**Rækkefølge (2026-11-24):** lancering først, derefter Fil & Privatliv og CareerKit. Ingen annoncenetværk. Grundlag: `docs/reviews/`.

**Rækkefølge (2026-10-26):** bredde før dybde. Første version (5–6 værktøjer) af suite 2–5 bygges, før Web & Biz udbygges, fordi Google er måneder om at give trafik til nye sider. Betaling (Pro) bygges først, når der er trafik; Stripe Managed Payments er foreløbigt førstevalg, Paddle reserve.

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
