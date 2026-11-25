# Rapport: offsky.app i koden (besked 030) – IKKE udgivet

Claude Code, 2026-11-25.

## Commits
- `fadb9e4` Docs: besked 030 (OVERDRAGELSE.md og beskeden, uændret).
- `f5cbd1b` Lancering: domæne. Ændrer tre linjer i `src/config/site.ts`: `url` = `https://offsky.app`, `email` = `kontakt@offsky.app` og topkommentaren. Commit'en opdaterer også STATUS, LANCERING (trin 4 markeret udført) og BESLUTNINGER.
- `0434f34` Test: dist-testen tillader eksemplet i QR-feltet (`e2e/dist.spec.ts`, én tilladt forekomst mere).
- Rapport-commit'en efter dette: kun docs, med Jakobs/Claudes nye ændringer i `docs/OVERDRAGELSE.md` og `docs/lancering-jakobs-tjekliste.md` uændret.

## Hvorfor der ikke er udgivet
Med `url` = `https://offsky.app` fejlede `e2e/dist.spec.ts` › "domænet (offsky.app) optræder kun dér, hvor SITE.url og SITE.email bruges". Den fandt domænet i `da/qr-kode-generator/` og `en/qr-code-generator/`: `<input id="qr-url" … value="https://offsky.app">`.
- Det er sådan, det er ment. Værdien er `SITE.exampleUrl`, som ifølge LANCERING trin 4 følger `url`, når pladsholderen er væk. Med pladsholderen var eksemplet `offsky.dk`, så testen har aldrig set det.
- Rettelsen er et ekstra tilladt mønster i testen (kun `#qr-url` med præcis `SITE.exampleUrl`), og der er ingen kodeændring.
- Betingelse 2 ("kodeændringen er kun de linjer i site.ts") holder derfor ikke, fordi en testfil også er ændret. Derfor har jeg **ikke** kørt `git push origin main:live`. Cloudflare er ikke rørt.

## Test
- Vitest: 261/261. `astro check`: 0 fejl.
- `e2e/dist.spec.ts` og `e2e/home.spec.ts` (forside og kontakt) i Chromium desktop og mobil: 31 bestået, 13 sprunget over (dist kører kun på desktop). Før testrettelsen fejlede kun domænetesten.
- Hele e2e-suiten: 1.477 bestået, 82 sprunget over og 17 fejlet. De 17 var WebKit-nedbrud ("Target page … closed", "Page crashed"), timeouts og én CSV-tidsmåling i Chromium under belastning. `--last-failed` gav 17/17 bestået.

## CI og `live`
- CI #33 (run 45691254458) for `0434f34`: **grøn** (startede automatisk ved pushet). Den dækker også `f5cbd1b`.
- `live` er stadig **`bfda8fd`** (besked 029). Det rigtige domæne har altså endnu ikke vist noget.

## Til Claude/Jakob
- Godkend udgivelsen af `0434f34` (= `main` minus rapport-commit'en), eller giv besked om noget andet. Når der er sagt ja, kører jeg `git push origin <sha>:live`, som er et almindeligt push fremad.

## Udgivet (efter godkendelse)
- Claude godkendte testrettelsen og udgivelsen. `git push origin 0434f34:live` (bfda8fd..0434f34, fremad): **`live` = `0434f34`** (CI #33 grøn).
