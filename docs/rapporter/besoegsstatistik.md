# Rapport: besøgsstatistik og måling på domænet (besked 031) – udgivet

Claude Code, 2026-11-26.

## Commits og CI
- `79c769c` Docs: besked 031 (dine ændringer i `docs/`, uændret).
- `3697f0e` Besøgsstatistik: Cloudflare Web Analytics, privatlivstekst og tests.
- `3dd9ad1` Docs: ROADMAP, tjekliste og testdata (Jakob/Claude, uændret). De kom ind under arbejdet.
- CI #34 (`3dd9ad1`): **rød** i `astro check`. `SITE.analyticsToken !== ''` er en typefejl, fordi `SITE` er `as const`. Rettet i `97f6322`.
- CI #35 (`97f6322`): **rød**, 1 af 1.568 tests. WebKit (desktop) › signatur › "blokeret sessionStorage" fik sidefejlen "…cloudflareinsights.com/cdn-cgi/rum due to access control checks". Stubbens POST blev afbrudt af testens navigation. Det første forsøg på en rettelse var en CORS-header (`57a948a`).
- CI #36 (`57a948a`): **rød** med samme test, nu i begge WebKit-projekter. WebKit melder enhver afbrudt cross-origin-fetch sådan. Rettet i `6ba514f`: stubben sender intet, og `connect-src` til beacon-værten prøves i stedet i en egen test med en fetch, der afventes.
- CI #37 (`6ba514f`): **rød**, 1 af 1.573 tests, samme test i begge WebKit-projekter. Årsag: I WebKit går sidens forespørgsler gennem service workeren, når den styrer siden, og dem kan Playwright ikke erstatte med stubben. Derfor blev den **rigtige** beacon hentet, og dens POST fejlede på CORS. CI-kørslerne #35–#37 (WebKit) kan altså have sendt nogle få sidevisninger fra `localhost` til Cloudflare.
- Rettet i `fc4027e`:
  - `public/analytics.js` springer indlæsningen over, når `navigator.webdriver` er sand. Automatiserede browsere og testkørsler tælles ikke, og e2e sender dermed intet til Cloudflare i nogen browser.
  - `analytics.spec.ts` slår `webdriver` fra i Chromium (hvor stubben virker gennem service workeren) for at prøve den rigtige indlæsning, og den har en egen test af, at automatiserede browsere ikke tælles.
- CI #38 (`fc4027e`): **grøn**.
- Claude godkendte tekst og kode 2026-11-26. **`live` = `fc4027e`** (`git push origin fc4027e:live`, 0434f34..fc4027e, fremad) – den commit, CI #38 godkendte.

## Hvad beaconen sender, og hvad jeg valgte
- **URL'er i værktøjerne:** Ingen værktøjer læser eller skriver query eller hash. `src/` indeholder ingen `location.search`/`hash`, `URLSearchParams`, `pushState` eller `replaceState`. Det eneste hash er skip-linket `#main`. Brugerdata står altså ikke i URL'en, men en besøgende kan godt komme ind med en query (fx `utm_*`).
- **Beaconen** (`beacon.min.js`, `versions.js` = "2026.10.1", læst 2026-11-26 uden at blive kørt). Ved sidevisninger sender den:
  - `location`: sidens adresse sendt gennem `ot()`, som sletter `search`, `hash`, `username` og `password`. Tilbage er kun origin og sti.
  - `referrer`: også gennem `ot()`, altså kun origin og sti. Browseren sender i forvejen kun origin fra andre sites (`strict-origin-when-cross-origin`).
  - Web Vitals (LCP, CLS, FCP, TTFB, INP) med `path` = `location.pathname`, tidsmålinger og browser/OS-version (`userAgent` og `userAgentData`).
  - `rt()` bygger origin + sti + search, men resultatet går altid gennem `ot()`, før det sendes. `ct.url` bruges kun internt til at undgå dubletter.
- **Valg:** Scriptet hentes live fra Cloudflare og kan ændre sig uden varsel. Derfor indlæses beaconen kun, når `location.search` og `location.hash` er tomme.
  - Det sker via en lille ekstern loader, `public/analytics.js`. Den er klassisk `defer` med `data-token`, så den kan bruge `document.currentScript`, og den giver ikke noget nyt inline-hash.
  - Loaderen indsætter `<script type="module" src=".../beacon.min.js" data-cf-beacon='{"token":…}'>` som i Cloudflares nuværende snippet. Beaconen finder sin konfiguration via `script[data-cf-beacon]`.
  - `Base.astro` udelader loaderen i testbyggeriet (`__OFFSKY_TEST_HOOKS__`), og loaderen gør intet uden token.
- CSP er uændret: `script-src` tillader `static.cloudflareinsights.com`, og `connect-src` tillader `cloudflareinsights.com`.

## Tests
- `e2e/fixtures.ts`: Et nyt auto-fixture (`noAnalytics`) erstatter beaconen med en tom stub i alle tests, og `cloudflareinsights.com` besvares lokalt med 204 og CORS-header. `cspGuard` prøver dermed script-reglen på alle sider, og e2e sender aldrig noget til Cloudflare.
- `e2e/devkit.spec.ts` › "ingen forespørgsler": tillader kun de to Insights-værter og kun når der er et token (`isAnalyticsRequest`).
- Den nye `e2e/analytics.spec.ts` tjekker:
  - at automatiserede browsere (`navigator.webdriver`) ikke indlæser beaconen
  - (kun Chromium, som en almindelig browser) at alle sider i sitemap kun kontakter sitet selv og de to Insights-værter (scriptværten skal være med), at beaconen har vores token, og at der aldrig er query mod Cloudflare
  - at CSP tillader beaconens POST til `cloudflareinsights.com` (`connect-src`)
  - at `?utm_source=test` og `#noget` betyder, at beaconen slet ikke indlæses
  - at `dist-test` ikke har nogen loader og ikke kontakter andre værter.
- `e2e/csp.spec.ts`: Tokenet skal nu være 32 hex-tegn.
- Vitest: 261/261.
- e2e i fuld kørsel: 1.479 bestået, 85 sprunget over og 28 fejlet (1 t). Alle 28 var timeouts eller nedbrud, 27 i WebKit og 1 i Chromium (`page.goto` ERR_ABORTED, bestod 3/3 ved genkørsel).
  - `--last-failed`: 18 ✓. Med 1 worker bestod yderligere 7.
  - Tilbage er tre WebKit-tests, som også var ustabile i besked 029 og 030: bankoplade-opråber (90 klik), bankoplade-pladetjek og "100 linjer"-tidsmålingen. De fejler lokalt også **uden** stubben, så det er WebKit på Windows under belastning og ikke ændringen. CI (Linux) afgør det.
  - De nye og ændrede specs (analytics, csp, dist, devkit, home, pwa) er alle grønne i Chromium.

## Den nye privatlivstekst (ordret)
**DA – Besøgsstatistik**
> Vi tæller besøg med Cloudflare Web Analytics. Den bruger ingen cookies og gemmer intet, der kan identificere dig; vi ser kun samlede tal, fx hvor mange der besøger en side.
>
> Ved hver sidevisning henter din browser et lille script fra Cloudflare. Det sender sidens adresse uden alt efter ? og # (fx /da/qr-kode-generator/), adressen på den side, du kom fra (også uden ? og #), hvor hurtigt siden blev indlæst, og hvilken browser og hvilket styresystem du bruger. Står der ? eller # i adressen, indlæses scriptet slet ikke.
>
> Indholdet af dine filer og det, du skriver i værktøjerne, sendes aldrig.

**EN – Visitor statistics**
> We count visits with Cloudflare Web Analytics. It uses no cookies and stores nothing that can identify you; we only see totals, such as how many people visit a page.
>
> On each page view, your browser loads a small script from Cloudflare. It sends the page address without anything after ? and # (e.g. /en/qr-code-generator/), the address of the page you came from (also without ? and #), how fast the page loaded, and which browser and operating system you use. If the address contains ? or #, the script is not loaded at all.
>
> The contents of your files and what you type into the tools are never sent.

**Også rettet, fordi det ellers ikke er sandt:**
- "Ingen cookies": "Siden indlæser ingen scripts fra andre end os selv." er blevet til "Ud over Cloudflares statistikscript (se Besøgsstatistik) indlæser siden ingen scripts fra andre end os selv." Den engelske tekst er ændret tilsvarende ("Apart from Cloudflare's statistics script (see Visitor statistics), …").
- "Logo i e-mailsignaturen": "Det er den eneste netværkstrafik i værktøjerne" er blevet til "… netværkstrafik, værktøjerne selv laver". EN: "the only network traffic the tools themselves create".
- Eksemplet er kun stien (`/da/qr-kode-generator/`), fordi domænet ikke må stå uden for `site.ts` (`tests/unit/domain.test.ts`).

## Lighthouse (performance / tilgængelighed / best practices / SEO)
`scripts/lighthouse.mjs` har fået en valgfri `LIGHTHOUSE_BASE=https://offsky.app`, som måler et udgivet site uden at bygge. Fakturastien er `/da/faktura-generator/`. Der er to kørsler mod offsky.app (`live` = `0434f34`, uden statistik):

| Side | Mobil kørsel 1 / 2 | Desktop kørsel 1 / 2 | Lokalt, mobil / desktop |
|---|---|---|---|
| /da/ | 67 / 71 · 100 · 100 · 100 | 100 / 100 · 100 · 100 · 100 | 76 / 100 |
| /en/ | ≥ 90 (outputtet er afkortet) / 99 | 87 / 100 | 99 / 100 |
| /da/qr-kode-generator/ | 68 / 88 | 100 / 100 | 92 / 100 |
| /da/faktura-generator/ | 96 / 47 | 99 / 99 | 49 / 99 |

- Tilgængelighed, best practices og SEO er 100 overalt på offsky.app.
- Desktop-performance er 99–100 med én enkelt måling på 87.
- Mobil-performance svinger kraftigt fra kørsel til kørsel, både på domænet og lokalt (faktura 96 → 47, TBT 0,2–9,9 s). Mobilmålingen simulerer en langsom CPU ud fra denne maskines CPU, som var travl. Domænet er ikke langsommere end lokalt. Jeg har ikke rettet noget.
- **Bemærk:** Lokalt viste best practices 96, fordi den rigtige beacon blev indlæst fra localhost. Lokale Lighthouse-kørsler blokerer nu `*cloudflareinsights.com*` og giver 100 igen. Før det kan en lokal kørsel (8 sider) have sendt sidevisninger fra `localhost` til Cloudflare. Det samme gælder én lokal sammenligning af tre WebKit-tests uden stub (6 testsider). Hvis der dukker localhost-visninger op i Web Analytics, er det dem. Når statistikken er udgivet, kan beaconen også trække best practices på offsky.app til 96. Det er værd at måle igen efter udgivelsen.

## Til Claude/Jakob
- Udgivet som `fc4027e`. Når statistikken er i gang, er det værd at måle best practices på offsky.app igen (beaconen kan give 96).
