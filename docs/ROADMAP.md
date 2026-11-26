# Roadmap – Offsky

Én PWA, ét domæne, mange suiter. Målet er indtjening: hver suite lanceres i en lille første version (5–6 værktøjer), måles i Google Search Console og Cloudflare Analytics i 4–8 uger, og de suiter, der får trafik, udbygges først.

Detaljerede værktøjslister, forbedringer og licenser: porteføljedokumentet "PWA-portefølje 2027 – 10 suiter" (Claude-dokument; kopi i `docs/PWA-portefolje-2027.md`).

## Suiter

| Prioritet | Suite | Målgruppe | Indtægt | Status |
| --- | --- | --- | --- | --- |
| 0 | **Lancering** af de 20 færdige værktøjer på offsky.app (+ offsky.dk) | – | – | **Live på offsky.app 2026-11-26.** offsky.dk viderestilles, Search Console er klar, Web Analytics er live (031), og rettelserne er live (032, `live` = `87f5612`). Mangler: print af bankoplade og vCard-profil på telefon |
| 1 | Web & Biz | Små virksomheder | Pro | Første version færdig (7 inkl. faktura). Senere: kreditnota, timeseddel/kørsel → faktura, moms/avance |
| 2 | Undervisning (ClassKit) | Lærere, foreninger, plejehjem | Evt. forenings-/eventpakke | Første version færdig (7) – julebanko er sæson nu |
| 3 | DevKit | Udviklere | Trafik og tillid | Første version færdig (6) |
| 4 | Fil & Privatliv | Alle med dokumenter og persondata | Pro, evt. kontorlicens | Næste efter lancering – spec klar: `docs/specs/fil-og-privatliv-spec.md` |
| 5 | CareerKit | Jobsøgere | Pro | Efter Fil & Privatliv |
| 6 | Privatøkonomi & Udlæg (kandidat) | Privatpersoner, par, foreninger | Pro | Fase 3-kandidat – kun ved bevist trafik og omsætning |
| – | Beregner Norden, BrainBox, TypeLab, AudioLab, CreatorBox, Text & Study | – | – | **Parkeret** 2026-11-24 |

## Faser (2026-11-25)
- **Fase 0 – lancering (kodefrys på nye suiter):** domæner, Cloudflare Pages, omdirigering, Web Analytics, Search Console; forside-hierarki (Web & Biz øverst); 4 virkelighedstests (QR/vCard på mobil, Excel-CSV, print af bankoplade, faktura-PDF).
- **Fase 1 – distribution og indtjeningssuiter:** julebanko-deling (lærere, foreninger, plejehjem), iværksætter- og sikkerhedsdeling, kataloger (AlternativeTo m.fl.); Fil & Privatliv v1; CareerKit v1; kreditnota i fakturaen.
- **Fase 2 – første indtægt og vane-motor:** Pro-salg (revisor først); timeseddel, kørselsregnskab og bilagssamler → faktura; .xlsx i CSV-renseren; dokument-sammenligner; PWA-niveau 2 (Ctrl+K, "smid hvad som helst ind", fastgjorte værktøjer, offline pr. suite, kædede handlinger, "Mine lokale data", file_handlers/share_target/shortcuts). B2B-spor med forbehold.
- **Fase 3 – kun efter bevist trafik og omsætning:** Privatøkonomi & Udlæg; udvalgte tilføjelser (DevKit: .env-/log-renser, certifikatlæser; Undervisning: siddeplan, LIX; Web & Biz: QR-skilte, UTM, moms/avance).

**Rækkefølge (2026-11-24):** lancering først, derefter Fil & Privatliv og CareerKit. Ingen annoncenetværk. Grundlag: `docs/reviews/`.

**Rækkefølge (2026-10-26):** bredde før dybde. Første version (5–6 værktøjer) af suite 2–5 bygges, før Web & Biz udbygges, fordi Google er måneder om at give trafik til nye sider. Betaling (Pro) bygges først, når der er trafik; Stripe Managed Payments er foreløbigt førstevalg, Paddle reserve.

Fravalgt: MakerKit (2026-10-24), pasfoto-PWA (2026-10-24).

## Produktvisning – næste besked efter 031 (Jakob 2026-11-26)
Mål: Brugeren skal kunne se, hvad hvert værktøj laver, og hvad det kan bruges til, før de selv udfylder noget.
- **Rigtige eksempler i stedet for ikoner:** Kortene på forsiden og suitesiderne får en lille forhåndsvisning, der bygges med værktøjets egen kode, fx en rigtig QR-kode, et vCard vist som kontaktkort på en telefon, første side af en faktura-PDF, en bankoplade og en CSV før og efter. Det skal være let (Lighthouse), CSP-sikkert og på begge sprog.
- **"Brug det til" på hver værktøjsside:** 4–6 konkrete formål. For vCard fx "Gem min kontakt" på hjemmesiden, vedhæft i første mail, QR sidst i en PDF-rapport, bagsiden af et visitkort og en skærm til messe eller event. Det hjælper både brugerne og SEO.
- Overvej en visuel mockup (Design) til Jakob, før besked skrives.

## Fund fra virkelighedstests (2026-11-26)
- **vCard:** Advarslen under QR-koden siger "gør logoet mindre", selv når der ikke er noget logo. Teksten skal passe til situationen (tæthed eller kontrast).
- **vCard:** Der mangler et felt til LinkedIn eller en anden profil-URL (vCard `URL`/`X-SOCIALPROFILE`).
- **CSV-renser (testfiler i `docs/testdata/`, facit i `kundeliste-facit.md`):** Både UTF-8- og ANSI-filen (Windows-1252) giver det samme resultat, og det passer med facit:
  - 26 rækker ind og 20 ud. 2 tomme og 4 dubletter er fjernet. 4 ugyldige e-mails og 2 ulæselige numre er markeret.
  - Det svenske nummer er bevaret, og fejlkolonnen er med.
  - Tegnsættet findes automatisk, og æøå er rigtige.
  - "Hent til dansk Excel" giver UTF-8 med BOM, semikolon og CRLF.
  - Felter med semikolon, linjeskift og anførselstegn er korrekt citeret.
  - Telefonnumre og postnummeret 0800 er beskyttet som `="…"`.
  - **Fejl (vigtig):** Et ulæseligt telefonnummer bliver skrevet råt i Excel-filen (`+45 61 23 45 6`). Excel læser en værdi, der starter med `+`, som en formel og viser en fejl. Det åbner også for formel-injektion (CSV injection): En celle, der starter med `=`, `+`, `-` eller `@` i fx navn eller firma, går lige igennem til Excel. Alle sådanne værdier skal neutraliseres i Excel-eksporten.
  - **Forbedring:** Samme telefonnummer med forskellig e-mail (Anne Kjær) markeres ikke som "mulig dublet". Dansk Excel-eksport kunne vise numre som `+45 20 12 34 56`, mens standard-CSV beholder `+4520123456`. Teksten "Fundet: WINDOWS-1252" bør skrives "Windows-1252" som i listen.
- **Faktura-PDF (testet i Claude-appens browser, så Jakobs nummerserie i Chrome er urørt):** Testen dækkede 3 linjer med 10 % rabat og en momsfri linje. Resultatet er rigtigt:
  - Beløb: 5.224,96 + moms 1.274,99 (25 % af 5.099,96) = 6.499,95, og "Heraf rabat 399,99" står der.
  - PDF'en er gyldig (qpdf), A4 og 1 side, og teksten kan kopieres.
  - æøå, "–" og kontonummeret `0001234567` er bevaret.
  - Felterne fra § 58 er med.
  - Lille fund: En ny linje arvede enheden fra linjen ovenover.
- **QR og vCard på telefon:** Jakob har scannet QR-koden, og den virker (2026-11-26).
- **Alt ovenfor er rettet i besked 032, udgivet 2026-11-26 (`live` = `87f5612`):** CSV-injektion, mulig dublet, telefonformat, "Windows-1252", vCard-advarsel og profilfelt, standardenhed på nye fakturalinjer og "ifølge Cloudflare" i privatlivsteksten. Advarslen uden logo er set live hos Jakob.
- **Mangler at blive testet på telefon:** vCard-profilfeltet (`item1.URL` + `X-ABLabel:LinkedIn`). Tjek, at LinkedIn vises med egen etiket på iPhone og som websted i Google Kontakter.
- **Mangler:** Print af bankoplade (Jakob).
- **Idé (Claude Code):** E-mailsignaturens LinkedIn-felt kan overføres til vCard-profilen, når man går fra signatur til vCard.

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
