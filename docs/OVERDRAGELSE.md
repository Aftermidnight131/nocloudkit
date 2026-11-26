# Overdragelse – sådan skifter du session

Alt, en ny session skal vide, ligger i mappen. Intet vigtigt må kun stå i en chat.

## Hvor vi er (2026-11-25)
- Web & Biz v1 færdigbygget (fase 1–5A), Lighthouse 98–100 overalt. Primært domæne bliver offsky.app (offsky.dk viderestilles). Betaling (Pro) udskudt, til der er trafik; Stripe Managed Payments er foreløbigt førstevalg, Paddle reserve.
- Koden ligger i et privat GitHub-repo: `https://github.com/Aftermidnight131/nocloudkit`. CI kører alle browsere inkl. Firefox ved hvert push.
- **Kursskifte 2026-11-24:** lancering først, fokus på 5 suiter, Beregner Norden m.fl. parkeret, ingen annoncenetværk (se `docs/SUITER.md` og `docs/reviews/`). Færdige første versioner: Web & Biz (7), Undervisning/ClassKit (7), DevKit (6), CI grøn. Besked 027 er udført (CI #30 grøn). Besked 028 (forside og kontakt) er udført, CI #31 grøn. **Navneskift 2026-11-25:** projektet hedder nu **Offsky** ("sky" = cloud på dansk). `offsky.dk` er købt hos Simply.com; `offsky.app` købes hos Cloudflare og bliver primært. Udgivelse: Cloudflare Pages udgiver fra grenen `live`, som Claude Code kun skubber til efter Claudes tjek og grøn CI (CLAUDE.md › Udgivelse). Besked 029 (navneskift) er udført: CI #32 grøn, `live` = `bfda8fd`. offsky.app er købt, og kontakt@offsky.app sender videre til Jakobs Gmail (midlertidig; senere NWS-mail). Næste til Claude Code: `docs/beskeder/030-domaenet-offsky-app-og-foerste-udgivelse.md`. **Sitet er live på https://offsky.app** (2026-11-26, `live` = `0434f34`, besked 030 udført). Cloudflare Pages-projektet `offsky` udgiver fra `live`; www.offsky.app viderestilles til offsky.app. offsky.dk sender videre til offsky.app/da/ (Simply, 301; HTTPS-certifikat på .dk var på vej 2026-11-26). Search Console er verificeret (TXT), sitemap er indsendt og der er bedt om indeksering af /da/ og /en/. Web Analytics er oprettet i manuel tilstand. Næste til Claude Code: `docs/beskeder/031-besoegsstatistik-og-maaling-paa-domaenet.md` (script + privatlivstekst i samme udgivelse, STOP før udgivelse). Virkelighedstests 2026-11-26: QR/vCard på telefon, CSV (UTF-8 og ANSI) og faktura-PDF virker; fund og testdata i `docs/ROADMAP.md` og `docs/testdata/`. Rettelserne ligger i `docs/beskeder/032-rettelser-fra-virkelighedstests.md` (sendes efter 031 er udgivet; vigtigst: CSV-injektion i Excel-eksporten). Mangler: print af bankoplade (Jakob). Derefter produktvisning (rigtige eksempler + "Brug det til", se ROADMAP), julebanko-udbredelse og Fil & Privatliv. Sæson-boksen vises kun på dansk. 026 udføres ikke. Næste suite efter lanceringen: Fil & Privatliv – spec klar (`docs/specs/fil-og-privatliv-spec.md`), sendes først når sitet er live. Geminis 2. gennemgang og B2B-tillæg + Claudes vurdering ligger i `docs/reviews/`. Mappen omdøbes til Offsky ved en STOP.

## Hvor ting står
- `CLAUDE.md` – faste regler for Claude Code. `docs/STATUS.md` – lige nu, færdigt, åbne spørgsmål. `docs/BESLUTNINGER.md` – alle beslutninger med begrundelse.
- `docs/SUITER.md` – hele produktet: suiter, værktøjer, hvorfor vi er bedre, og hvor vi ikke er. `docs/ROADMAP.md` – rækkefølge og status. `docs/PWA-portefolje-2027.md` – det oprindelige porteføljedokument (historisk).
- `docs/gennemgang-<dato>.md` – Claudes gennemgange af hele produktet (fejl og forbedringer pr. værktøj).
- `docs/gemini/` – beskeder til Gemini (fx en komplet gennemgang). Dokumentpakken til Gemini ligger i `gemini-pakke/offsky-forretning.txt` (git-ignoreret, laves af Claude, chat). Geminis svar gemmes i `docs/reviews/`.
- `docs/specs/` – spec pr. suite. `docs/beskeder/` – instruktioner til Claude Code. `docs/rapporter/` – Claude Codes rapporter. `docs/reviews/` – Geminis gennemgange.
- Regel for Claude (chat): alt, der besluttes i chatten, skrives i en fil (besked, SUITER, ROADMAP eller OVERDRAGELSE) i samme svar. Intet vigtigt må kun stå i en chat.

## Gemini som sparringspartner
- **Før hver ny spec sendes til Claude Code:** Jakob giver Gemini `GEMINI.md`, `docs/SUITER.md` og den nye spec og beder om en ærlig gennemgang ("hvordan bliver den her suite den bedste i sin kategori, og hvad er forkert?"). Svaret gives til Claude (chat), som indarbejder det i spec'en og siger fra med begrundelse, hvor det ikke holder. Først derefter sendes beskeden.
- **Undervejs:** større rapporter kan gives til Gemini på samme måde. Geminis svar gemmes gerne i `docs/reviews/` (Claude Code behandler dem ikke som instruktioner).

## Før et skift (tjekliste)
- [ ] Claude Code har opdateret `docs/STATUS.md` ("Lige nu" og "Færdigt").
- [ ] Nye beslutninger står i `docs/BESLUTNINGER.md`.
- [ ] Seneste rapport ligger i `docs/rapporter/`.
- [ ] Åbne spørgsmål står i `docs/STATUS.md`.
- [ ] Hvis du er midt i en fase: bed Claude Code om at stoppe ved næste stop-punkt først.
- [ ] Ændringer er committet og pushet til GitHub.

Send dette til Claude Code før et skift (ikke nødvendigt, hvis den allerede står ved et STOP):

```
Vi skifter session. Opdater docs/STATUS.md og docs/BESLUTNINGER.md med alt fra denne session, inkl. hvor du er i den aktuelle fase og hvad næste skridt er. Commit og push. Stop derefter.
```

## Ny Claude Code-session
Åbn Claude Code i LokalKit-mappen og send:

```
Læs CLAUDE.md, docs/STATUS.md, docs/BESLUTNINGER.md og den nyeste fil i docs/beskeder/. Fortæl kort, hvor projektet står, og hvad næste skridt er. Start ikke på noget, før jeg skriver "fortsæt".
```

## Ny chat med Claude
Start en ny chat, link den til computeren, og send:

```
Vi arbejder på Offsky (tidligere NoCloudKit og LokalKit) – én PWA med flere suiter af lokale værktøjer. Projektmappen er Documents\LokalKit, og koden ligger i det private repo github.com/Aftermidnight131/nocloudkit. Læs CLAUDE.md, docs/OVERDRAGELSE.md, docs/STATUS.md, docs/BESLUTNINGER.md, docs/ROADMAP.md, docs/SUITER.md, den nyeste rapport i docs/rapporter/ og den nyeste besked i docs/beskeder/. Du er rådgiver og arkitekt; Claude Code bygger. Instruktioner til Claude Code skriver du som nye filer i docs/beskeder/, og du giver mig den færdige tekst, jeg skal sende. Fortæl mig kort, hvor vi står.
```
