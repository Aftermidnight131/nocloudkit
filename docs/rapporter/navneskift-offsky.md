# Rapport: navneskift til Offsky og grenen `live` (besked 029)

Claude Code, 2026-11-25.

## Commits
- `ab4d7d1` Docs: navneskift til Offsky (Jakobs/Claudes dokumenter, uændret).
- `bfda8fd` Navneskift til Offsky (kode, tekster, tests, OG-billeder, STATUS/BESLUTNINGER/LANCERING, rapport). Med i samme commit, uændret: Claudes nye rettelser i besked 029 og `docs/lancering-jakobs-tjekliste.md`, som kom under arbejdet.

## A. Navneskift
- NoCloudKit/nocloudkit/NOCLOUDKIT → Offsky/offsky/OFFSKY i `src/`, `e2e/`, `tests/`, `scripts/`, `astro.config.ts`, `vitest.config.ts`, `package.json` (+ låsefil med `--package-lock-only`). Manifestet bygges af `SITE.name` og hedder nu Offsky.
- Lagernøgler `offsky:*`, IndexedDB `offsky-faktura`, testkroge `OFFSKY_TEST_HOOKS`, `__OFFSKY_TEST_HOOKS__`, `__offskyPro`. Ingen migrering.
- Backupformater `offsky-faktura` og `offsky-classes`; import tager stadig imod `nocloudkit-faktura`/`nocloudkit-classes` (`LEGACY_BACKUP_FORMAT` i `src/lib/invoice/backup.ts` og `src/lib/classes.ts`; to nye unittests).
- PDF Producer = Offsky; kildelinjen "Lavet gratis på Offsky – ingen konto, intet upload" / "Made for free with Offsky – no account, no upload"; favicon-eksemplet "Offsky-ikonet"; `gemini-pakke.mjs` skriver `offsky-kode.txt`.
- `src/config/site.ts`: `name`, `url` (`https://offsky.example`), `email`, `exampleUrl`-fallback (`https://offsky.dk`).
- Om-siden: navneforklaringen er nyt afsnit 2 under "Hvem står bag?" / "Who is behind it?" (`src/i18n/da.json`, `en.json`).
- OG-billederne (42 stk.) er genereret igen med `node scripts/make-og.mjs`; filnavnene indeholdt ikke navnet.
- Docs: `STATUS.md`, `BESLUTNINGER.md` (3 linjer), `LANCERING.md` (offsky.app/offsky.dk, `live`, trin 4). Beskeden blev rettet undervejs: `offsky.dk` bliver hos Simply med URL-viderestilling; afsnittet om Redirect Rules for .dk er fjernet (kun `www.offsky.app` bruger Redirect Rules).
- `tests/unit/domain.test.ts` leder nu efter `offsky.(dk|app|com)` uden for `site.ts`.

## Test
- Vitest: 261/261 (23 filer), heraf 2 nye for de gamle backupformater.
- e2e (Chromium + WebKit lokalt): fuld kørsel 1.475 ✓, 82 sprunget over, 19 ✗ – alle i WebKit/Chromium-mobil som nedbrud ("Page crashed", "Target page … closed") eller 30 s-timeouts under belastning. `--last-failed`: 17 ✓; de sidste 2 (bankoplade-pladetjek WebKit, CSP-siderne WebKit-mobil) ✓ ved genkørsel med 1 worker. Ingen reelle fejl.
- Ny test i `e2e/dist.spec.ts`: "nocloudkit" (uanset store/små bogstaver) må ikke stå i nogen fil eller filnavn i `dist/`; eneste undtagelse er `nocloudkit-faktura`/`nocloudkit-classes` i JS. Bestået.
- Lighthouse (Om-siden fik et nyt afsnit): /da/om/ og /en/about/: 100/100/100/100 på mobil og desktop. (En første kørsel målte alle sider, fordi Git Bash omskriver `/da/om/` til en Windows-sti; fire sider lå under 90 i performance, men gav 98–100 ved ny måling – støj. Kør med `MSYS_NO_PATHCONV=1` i Git Bash.)

## grep -rIi nocloudkit (uden historiske docs og node_modules)
Tilbage (uden `docs/beskeder|rapporter|reviews|gemini|ci`, `node_modules`, byggemapper):
- `src/lib/invoice/backup.ts`, `src/lib/classes.ts` (1 hver): de gamle backupformatnavne, som import skal tage imod. Tilsvarende i `tests/unit/invoice.test.ts`, `classkit.test.ts` (2 hver) og `e2e/dist.spec.ts` (4: testen for det gamle navn).
- `CLAUDE.md`, `GEMINI.md`, `docs/OVERDRAGELSE.md`, `docs/SUITER.md`, `docs/vejledning-cloudflare-pages.md`: Claudes/Jakobs filer – "før det NoCloudKit" og repo-navnet `nocloudkit` (omdøbes ikke nu).
- `docs/STATUS.md` (4) og `docs/BESLUTNINGER.md` (22): historiske linjer og repo-URL'en `Aftermidnight131/nocloudkit`.
- `gemini-pakke/` (git-ignoreret): gamle genererede pakker; næste kørsel af scriptet skriver `offsky-kode.txt`.

## CI og `live`
- CI #32 (run 45676622037) for `bfda8fd`: **grøn** (startede automatisk ved pushet).
- Grenen `live` er oprettet med `git push origin bfda8fd:refs/heads/live` og peger på **`bfda8fd`** – præcis den commit, CI #32 godkendte. Ingen andre ændringer på GitHub.
- Rapport-commit'en efter dette er kun docs og ligger på `main`, ikke på `live`.

## Åbne spørgsmål / forslag
- Simplys URL-viderestilling sender alle `offsky.dk`-adresser til `https://offsky.app/da/`; stier bevares formentlig ikke. Det er uden betydning nu (ingen gamle links), men værd at vide.
- `gemini-pakke/` (git-ignoreret) har stadig de gamle genererede filer; de laves nye ved næste kørsel af scriptet.
