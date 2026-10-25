# Besked 014 – Cloudflare Pages uden domæne og fase 5a

Fase 4 er godkendt, og CI er grøn ("Fase 4: e-mailsignatur"). Jakob har ikke købt domænet endnu, men vil have sitet op at køre gratis på Cloudflare Pages' testadresse (`<projekt>.pages.dev`). Fase 5 deles derfor i to:
- **5a (nu):** alt, der ikke kræver domænet: hosting, tekster, SEO-opsætning, Lighthouse.
- **5b (senere, når domænet er købt):** koble domænet på, skifte `SITE.url`, analyse, Search Console. Det skal være en kort tjekliste og ikke en ny byggefase.

## 1. Hosting-forberedelse (egen commit, push før alt andet)
Jakob kobler først repoet til Cloudflare, når denne commit ligger på GitHub. Første deploy skal derfor være beskyttet mod indeksering fra starten.
- `public/_headers` med Cloudflares egen opskrift, så testadresserne aldrig indekseres, heller ikke efter lanceringen:
  ```
  https://:project.pages.dev/*
    X-Robots-Tag: noindex

  https://:version.:project.pages.dev/*
    X-Robots-Tag: noindex
  ```
  (Kilde: developers.cloudflare.com/pages/configuration/headers/.) Tilføj ikke andre headere nu. CSP og sikkerhedsheadere vurderes i fase 5a punkt 3 og skal testes, før de slås til.
- `.node-version` med `24`, samme version som CI.
- Tjek, at `npm run build` virker fra en ren `npm ci` uden Playwright-browsere og uden `.env`, og at `dist/_headers` kommer med i byggeriet.
- Unit-test, der sikrer, at `public/_headers` indeholder begge noindex-regler.
- Commit: "Hosting: klar til Cloudflare Pages". Push.

## 2. Domænet skal kunne skiftes med én linje
Når domænet købes, må det kun kræve en ændring af `url` (og `email`) i `src/config/site.ts`. Gennemgå, at canonical, hreflang, sitemap, `robots.txt`, Open Graph-URL'er, JSON-LD og manifest alle bygger på `SITE.url`, og at intet andet sted har domænet skrevet direkte ind. Lav en test, der fejler, hvis `nocloudkit.example` optræder i `dist/` andre steder end dér, hvor `SITE.url` bruges.
Hvilket domæne der bliver det primære (`.dk` eller `.com`), er ikke besluttet. Byg ikke noget, der antager det ene.

## 3. Fase 5a – indhold og SEO (fase 5 i `web-biz-weekend-spec.md` minus domæne og analyse)
- Landingstekster, "Sådan gør du" og FAQ for alle 6 værktøjer, på dansk og engelsk. Dansk skal lyde naturligt og ikke oversat. Lov ikke mere, end værktøjet gør.
- `sitemap.xml`, `robots.txt` (tillad alt; `Sitemap:` bygget af `SITE.url`), hreflang, canonical, Open Graph-billeder og JSON-LD `WebApplication` pr. værktøj.
- **Privatlivssiden** skal være ærlig om alt, der forlader eller bliver på enheden. Punkterne er noteret i STATUS:
  - "Husk mit design" / "Husk indstillinger" gemmer valg i browserens `localStorage` (kun efter aktivt valg; hvad og hvordan det slettes).
  - E-mailsignaturen henter logoet fra den URL, brugeren selv skriver, for at tjekke det. Det er den eneste netværkstrafik i værktøjerne, og intet uploades.
  - Cloudflare Web Analytics (cookiefri) nævnes som planlagt, men scriptet slås ikke til i 5a.
- Kontakt-e-mail: bliver pladsholder indtil domænet. Skriv ikke Jakobs private adresse nogen steder.
- **Sikkerhedsheadere (forslag, ikke slået til):** foreslå en Content-Security-Policy, der passer til sitet (inkl. Web Analytics og signaturens logo-URL'er), i rapporten. Den slås først til efter Jakobs godkendelse.
- **Lighthouse ≥ 90** i alle fire kategorier på alle værktøjssider, desktop og mobil, målt lokalt på `astro preview`. Skriv tallene i rapporten.
- 404-siden: tjek, at Cloudflare Pages bruger den (`dist/404.html`).

## 4. Tjekliste til 5b
Skriv `docs/LANCERING.md` med de trin, der gøres, når domænet er købt: koble domæne(r) på i Pages, omdirigering fra det sekundære domæne, ændring i `site.ts`, Web Analytics, Search Console og sitemap, kontrol af `X-Robots-Tag` på det rigtige domæne (skal være fraværende) og på `pages.dev` (skal være `noindex`). Byg ikke noget til 5b nu.

## Commits og stop
- Punkt 1 som egen commit (se ovenfor). Derefter én commit pr. afsluttet punkt med kort dansk besked; afslut med "Fase 5a: indhold og SEO".
- **STOP** efter fase 5a: `docs/rapporter/fase-5a.md`, STATUS og BESLUTNINGER, commit og push. Bed i rapporten Jakob om `pages.dev`-adressen, så `X-Robots-Tag` og 200-svar kan kontrolleres på den rigtige hosting i næste besked.
