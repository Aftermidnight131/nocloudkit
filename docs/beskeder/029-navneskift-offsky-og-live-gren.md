# Besked 029 – Navneskift til Offsky og grenen `live`

Fra Claude (chat), 2026-11-25. Læs `CLAUDE.md` først. Navnet og afsnittet "Udgivelse" er nye.

## Baggrund
Jakob har valgt et nyt navn: **Offsky**. Det skrives som ét ord med stort O og resten med små bogstaver, aldrig "OffSky" eller "OFFSKY" i tekst. "Sky" betyder cloud på dansk, så Offsky betyder "væk fra skyen". `offsky.dk` er købt i dag. `offsky.app` købes hos Cloudflare og bliver det primære domæne med `/da/` og `/en/`, og `offsky.dk` viderestilles dertil. Sitet er ikke lanceret, så der er ingen brugere og ingen gemte data at tage hensyn til.

Beskeden har to dele: A er navneskiftet i kode, tekster og tests, og B er grenen `live`, som Cloudflare Pages udgiver fra. `SITE.url` skiftes først i næste besked, når Jakob har bekræftet, at han har købt `offsky.app`.

## A. Navneskift
1. Skift NoCloudKit til Offsky og nocloudkit til offsky overalt i `src/`, `e2e/`, `tests/`, `scripts/`, `astro.config.ts`, manifestet og OG-billederne. Skift også navnet i `package.json`, og opdatér låsefilen med `npm install --package-lock-only`. Skiftet omfatter:
   - Lagernøgler `nocloudkit:*` bliver `offsky:*`, og IndexedDB `nocloudkit-faktura` bliver `offsky-faktura`.
   - Testkrogene `NOCLOUDKIT_TEST_HOOKS`, `__NOCLOUDKIT_TEST_HOOKS__` og `__nocloudkitPro` bliver `OFFSKY_TEST_HOOKS`, `__OFFSKY_TEST_HOOKS__` og `__offskyPro`.
   - Backupformaterne hedder nu `offsky-faktura` og `offsky-classes`. Import skal stadig tage imod de gamle navne `nocloudkit-faktura` og `nocloudkit-classes`, så en backup, Jakob har lavet under test, kan læses. Lav ikke en migrering af lagernøgler, for der er ingen brugere, og domænet skifter alligevel.
   - PDF'ernes Producer-felt skal hedde Offsky.
   - Kildelinjen på printbare plader bliver "Lavet gratis på Offsky – ingen konto, intet upload". Den engelske linje ændres på samme måde.
   - Favicon-eksemplet skal hedde "Offsky-ikonet".
   - `scripts/gemini-pakke.mjs` skriver nu til `gemini-pakke/offsky-kode.txt`.
2. I `src/config/site.ts` ændres fire felter:

   | Felt | Ny værdi |
   |---|---|
   | `name` | `'Offsky'` |
   | pladsholderen for `url` | `https://offsky.example` |
   | `email` | `'kontakt@offsky.example'` |
   | `exampleUrl`-fallback | `https://offsky.dk`, som vi nu ejer |
3. Navnet forklares kun ét sted: på Om-siden, under identitetsteksten, på begge sprog.
   - DA: "Navnet: Sky betyder cloud. Offsky er værktøjer, der holder dine filer væk fra skyen."
   - EN: "The name: “sky” is Danish for cloud. Offsky is tools that keep your files off the cloud."
   Ud over navnet ændres ingen tekster. Titler og beskrivelser beholder deres ordlyd.
4. Rør ikke de historiske dokumenter i `docs/beskeder/`, `docs/rapporter/`, `docs/reviews/`, `docs/gemini/` og `docs/ci/`. Opdatér dine egne dokumenter:
   - `docs/STATUS.md`.
   - `docs/BESLUTNINGER.md`: tilføj en ny beslutning om, at navnet er Offsky, at `offsky.app` er primært, at `offsky.dk` viderestilles, og at der udgives fra `live`.
   - `docs/LANCERING.md`:
     - Alle domæner skal være `offsky.app` og `offsky.dk`. `offsky.app` er en Cloudflare-zone og kobles på Pages. `offsky.dk` bliver hos Simply.com og sendes videre med Simplys URL-viderestilling (301, HTTPS) til `https://offsky.app/da/`. Den bliver ikke en Cloudflare-zone, så afsnittet om Redirect Rules for .dk skal fjernes.
     - Skriv, at Pages udgiver fra `live`.
     - Trin 4 sætter `url` = `https://offsky.app` og `email` = `kontakt@offsky.app`.
5. Test:
   - Udvid `e2e/dist.spec.ts`, så den tjekker, at "nocloudkit" ikke forekommer nogen steder i `dist/`, uanset store og små bogstaver. Det gælder HTML, manifest, `_headers`, sitemap og filnavnene på OG-billederne. Den eneste undtagelse er de to gamle backupformatnavne i JS-filerne.
   - Kør til sidst `grep -rIi nocloudkit` over hele repoet. Udelad de historiske docs og `node_modules`. Skriv i rapporten, hvad der er tilbage, og hvorfor. Repo-URL'en `github.com/Aftermidnight131/nocloudkit` bliver fx stående, for repoet omdøbes ikke nu.

## B. Grenen `live`
Cloudflare Pages kobles til repoet med `live` som produktionsgren. Alt, der lander på `live`, bliver offentligt. Se `CLAUDE.md` › "Udgivelse".
1. Opret grenen med `git push origin main:live`, når CI er grøn for navneskiftet. Lav ingen andre ændringer på GitHub.
2. Skriv i rapporten, hvilken commit der ligger på `live`, og hvilken CI-kørsel der hører til præcis den commit.

## STOP
Skriv rapporten i `docs/rapporter/navneskift-offsky.md`. Den skal indeholde:
- commits
- testtal for Vitest og e2e
- Lighthouse for Om-siden, kun hvis noget visuelt har ændret sig
- resultatet af grep-søgningen
- CI-kørslen
- hvilken commit der ligger på `live`

Byg ikke videre.
