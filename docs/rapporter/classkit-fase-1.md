# ClassKit K1 (+ besked 017, punkt 0 og 1)

**Status:** STOP efter K1. Venter på "fortsæt" til K2 (holdinddeler, timer/stopur, terning/mønt).
**Lokalt:** typecheck 0 fejl, Vitest 161/161, Playwright 766 ✓ + 1 enkeltstående timeout i en uændret vCard-test (WebKit desktop), bestået 5/5 ved genkørsel (Chromium + WebKit, desktop og mobil; Firefox kun i CI). Licenstjek OK, ingen nye afhængigheder.
**Commits:** `5f0a023` Pro: ingen låse før salg er aktivt; faktura i Web & Biz (inkl. besked 017 og Jakob/Claudes dokumenter uændret) · `6bc5946` PWA: precache kun skallen, værktøjer on demand · "ClassKit K1: navnehjul og tilfældigt tal".

## 0. Pro uden låse
- `PRO_SALE_ACTIVE = false` i `src/lib/pro.ts`. Uden salg: `canSaveMore` er altid sand, `isPro()` er falsk, og Pro-elementer bygges med `hidden` + `data-pro-only` og vises kun af `revealProOnly()`, når salget er aktivt. Fakturaen viser kun de 2 gratis skabeloner og intet register/CSV/Pro-mærke; registret føres stadig.
- Testkrogen `window.__nocloudkitPro = { saleActive, pro }` findes kun i dev og i testbyggeriet (`npm run build:test` → `dist-test/`). Playwright kører en ekstra server på port 4325 til tests med aktivt salg; CI bygger begge. En dist-test sikrer, at krogen ikke er i `dist/`.
- Fakturaen nævnes på forsiden og suite-siden; menu, footer, sitemap og krydslinks havde den allerede (bygges af `routes.ts`). Forsidens delingsbillede er lavet igen.

## 1. Offline-cache til mange suiter
- Precache kun skallen: sprogvalg, `/da/`, `/en/`, offline-siderne, ikoner, manifest og deres egne filer. **21 poster / 112 KB** (før 57 / 1,16 MB). Logik: `scripts/pwa-shell.mjs`.
- Sider: NetworkFirst (4 s, 150 pr. sprog). `/_astro/`: CacheFirst (400). Begge `purgeOnQuotaError`. `/og/` caches ikke.
- Hver side får sin filliste (også dynamiske imports og Web Workers) i `<meta name="nck-offline">`; `src/lib/offline-cache.ts` beder service workeren hente det manglende (Workbox `CACHE_URLS`). Uden det ville det første værktøj, man åbner, ikke virke offline, og eksport offline ville mangle filer.
- Uden net og uden gemt side: `/da/offline/` / `/en/offline/` (noindex, ikke i sitemap) med links til de gemte værktøjer. Teksterne er rettet (forside, offline-mærke, privatliv, om).
- **Opgradering** testet med `scripts/test-sw-upgrade.mjs` fra 5f0a023's build: hver indlæsning bruger én version, siden genindlæses af den nye service worker, ingen fejl, gammel precache ryddet, QR virker online og offline (12/12 tjek). Ulempe: værktøjer, der kun er åbnet med den gamle version, skal åbnes én gang igen for at virke offline.
- Tests: besøgt værktøj offline inkl. PNG-eksport (scan-worker), ikke-besøgt → offline-siden med link, første besøg henter ingen andre værktøjers JS. **Kører nu også i WebKit** (Playwright kan registrere service workers dér). CSP-testen er grøn.

## 2. ClassKit K1
- Suite `classkit` (`/da/undervisning/`, `/en/classroom-tools/`) med 7 værktøjer i `routes.ts`; 2 er færdige, 5 står som "Kommer snart" på suite-siden, forsiden og i menuen. Slugs som i spec'en. Tekster på dansk og engelsk, delingsbilleder til de to nye værktøjer.
- `src/lib/random.ts`: `crypto.getRandomValues` + rejection sampling, `randomInt`, `randomIntBetween`, `shuffle`, `pick`, `uniqueInts` (delvis Fisher–Yates op til 100.000 tal, ellers sæt). Unit-tests med χ²-grænser, grænseværdier, rejection-sampling med falsk kilde, unikhed og ±1 mia. på under 1 s.
- **Mine klasser** (`src/lib/classes.ts`, `ClassPicker.astro`, `class-picker.ts`): vælger øverst, "Gem som klasse" (samme navn opdaterer), slet (to klik), backup/indlæs (fletter, intet slettes), "Slet alle klasser" (to klik), sidst valgte huskes. `localStorage` `nocloudkit:classes` kun efter klik; blokeret lager giver en besked. Privatlivssiden nævner det. Grænse 3 bag `canSaveMore('classes')` – håndhæves ikke nu.
- **Navnehjul**: canvas, op til 500 navne (advarsel over 500 og ved dubletter), navne forkortes med "…", vinderen trækkes før animationen (3–6 s, aftagende fart) og lander præcist; "Fjern vinderen", "Nulstil", historik (20), eksempel med 8 navne der ryddes ved første indtastning, Web Audio-tik og -signal (lyd til som standard, valget huskes), reduced motion uden animation.
- **Tilfældigt tal**: fra–til (±1 mia., negative, tusindtalsadskiller), antal 1–1.000, uden gentagelser (standard), sortér, fejlbeskeder pr. felt, kopiér.
- **Tavletilstand** (`src/lib/board-mode.ts`): "Fuld skærm"/F, Esc lukker; resten af siden er skjult og `inert`, fokus på hovedknappen; mellemrum/Enter drejer hjulet eller viser næste tal. Bruger browserens fuld skærm, hvor den findes, ellers dækker tavlen vinduet (iPhone).

## Åbne spørgsmål
1. ClassKit-værktøjer, der ikke er bygget endnu, vises som "Kommer snart". Skal de skjules, hvis Web & Biz går live før K3?
2. Lighthouse er ikke målt på de nye sider (står i K3).
3. Firefox' service worker-tests er ikke kørt lokalt; første CI-kørsel viser dem.
4. Forslag til `docs/SUITER.md`: ClassKit-status "K1 bygget"; Web & Biz-rækken "v1 + faktura færdig".
