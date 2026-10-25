# Besked 009 – versionsstyring, CI og fase 4

Fase 3 er godkendt. Udfør punkterne i rækkefølge og stop ved hvert **STOP**.

## 1. Git (gør det først)
Projektet har ingen versionsstyring. Det betyder ingen fortrydelse og ingen backup.
- `git init`, gennemgå `.gitignore` (mindst `node_modules/`, `dist/`, `.astro/`, `test-results/`, `playwright-report/`, `gemini-pakke/`), og lav første commit med hele den nuværende tilstand: "Web & Biz: fase 1–3".
- Fra nu af: én commit pr. afsluttet besked/fase med en kort, dansk besked.
- Ingen hemmeligheder (nøgler, tokens) må nogensinde committes.

## 2. CI med Firefox (forberedelse)
Firefox kan ikke starte på Jakobs pc. Testene skal derfor også køre i GitHub Actions på Linux.
- Lav `.github/workflows/test.yml`, der ved push kører: `npm ci`, `npx playwright install --with-deps`, typecheck, `npm test` og `npm run test:e2e` med **alle** projekter inkl. Firefox. Upload Playwright-rapporten som artefakt ved fejl.
- Skriv i rapporten præcis, hvad Jakob skal gøre: oprette et **privat** repo på GitHub og de kommandoer, der forbinder og pusher. **STOP** her og vent på, at Jakob bekræfter, at repoet findes – push ikke selv til et repo, Jakob ikke har oprettet.

## 3. Svar på åbne spørgsmål fra fase 3
- **Postnumre:** ikke en del af lanceringen. Lad tjekket være skjult, og behold importscriptet til senere.
- **Excel `="..."`:** OK, men gør forskellen tydelig ved knapperne: Excel-filen er *til at åbne i Excel*; standard-CSV'en er *til import i andre systemer* (CRM, nyhedsbrev, regnskab), fordi `="..."` ellers kan ende som tekst i dem. Én kort linje under hver knap.

## 4. Fase 4 – e-mailsignatur
Følg fase 4 i `web-biz-weekend-spec.md` og samme værktøjsmønster som de andre værktøjer (udfyldt eksempel med "Ryd alle felter", indstillinger åbne på desktop, "Husk mit design" for farver og skabelon – ikke personlige oplysninger).
- 3 skabeloner. Kun tabeller og inline-styles; ingen `<style>`, ingen webfonte, ingen SVG (Outlook viser dem ikke).
- Logo og evt. foto som **URL**, ikke upload. Forklar hvorfor på siden. Vis en advarsel, hvis URL'en ikke er `https://`, eller billedet ikke kan indlæses.
- Sociale links som tekstlinks eller små PNG-ikoner fra brugerens egen URL – ingen ikoner hentet fra tredjeparter.
- "Kopiér signatur" (lægger både `text/html` og `text/plain` i udklipsholderen) og "Kopiér HTML-kode". Samme regel som "Kopiér billede": skjul eller vis besked, aldrig stille fejl.
- Vejledning til Gmail, Outlook (web og desktop) og Apple Mail som foldbare afsnit.
- Telefonnumre som `tel:`-links og e-mail som `mailto:`. Escape alt brugerinput i HTML-outputtet (test med `<script>`, `"` og `&` i felterne).
- Tests: kun inline-styles og tabeller i outputtet; escaping; begge MIME-typer på udklipsholderen (Chromium); "Ryd alle felter"; skabelonskift bevarer indtastede data.

## Ved stop (efter fase 4)
`docs/rapporter/fase-4.md`, opdater `docs/STATUS.md` og `docs/BESLUTNINGER.md`, commit, og stop. Fase 5 (tekster, SEO, lancering) kræver, at Jakob har købt domænet.
