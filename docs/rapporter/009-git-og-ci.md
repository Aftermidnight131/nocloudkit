# Besked 009 – del 1 og 2: git og CI (STOP)

**Status:** Git og CI-workflow er klar. **Stoppet ved STOP i punkt 2** – venter på, at Jakob opretter et privat repo og bekræfter det. Punkt 3 (svar på spørgsmål) og 4 (fase 4) er ikke startet.

## Lavet
- **Git:**
  - `git init -b main` og `.gitignore` gennemgået. Følgende er udeladt: `node_modules/`, `dist/`, `.astro/`, `test-results/`, `playwright-report/`, `blob-report/`, `gemini-pakke/`, `.claude/` (maskinspecifik), `.env*`, `*.pem`, `*.key` og logfiler.
  - `.gitattributes` med `* text=auto`, så repoet gemmer LF, og PNG/ICO er binære.
  - Søgt efter hemmeligheder (nøgler, tokens, adgangskoder) inden første commit: ingen fundet. `analyticsToken` er tom.
  - Commits: `efeb70a` "Web & Biz: fase 1–3" (112 filer) og en commit for CI og denne rapport.
- **CI** (`.github/workflows/test.yml`), kører ved hvert push og manuelt:
  - Trin: `npm ci`, `npx playwright install --with-deps`, typecheck (`astro check`), `npm test`, licensliste (fejler ikke), `astro build` og `npm run test:e2e` med **alle 6 projekter inkl. Firefox**.
  - Ved fejl uploades `playwright-report/` og `test-results/` som artefakt (14 dage). `playwright.config.ts` laver en HTML-rapport, når `CI` er sat.
  - Lokalt kontrolleret: YAML-filen kan læses, typecheck giver 0 fejl, og `CI=1` giver en HTML-rapport. Selve workflowet er **ikke kørt endnu** – det sker ved første push.

## Det skal Jakob gøre
1. Gå til github.com → **New repository**:
   - Navn: fx `nocloudkit`. Vælg **Private**.
   - Tilføj **ikke** README, .gitignore eller licens, da repoet skal være tomt.
2. Kør i projektmappen (`C:\Users\Bruger\Documents\LokalKit`), og indsæt dit GitHub-brugernavn:
   ```
   git remote add origin https://github.com/<brugernavn>/nocloudkit.git
   git push -u origin main
   ```
   Git for Windows åbner et login-vindue til GitHub første gang.
3. Åbn fanen **Actions** i repoet, og se første kørsel. Skriv til mig, når repoet findes, og hvad kørslen viste.

## Bemærkninger
- **Git-e-mail:** Commits er lavet med din globale git-opsætning: navn "Jakob", e-mail `din@mail.dk`, som ligner en pladsholder. Vil du bruge en rigtig e-mail eller GitHubs noreply-adresse, så sig til før første push. Så retter jeg forfatteren på de to commits, mens de kun findes lokalt.
- **Første CI-kørsel kan fejle i Firefox eller i WebKit på Linux.** Testene har aldrig kørt der. Det er netop formålet, og fejl rettes i næste omgang ud fra rapporten.
- **Forbrug:** Private repos har et månedligt antal gratis Actions-minutter (Free-planen: 2.000). En kørsel med 6 browserprojekter tager skønsmæssigt 15–25 minutter.
