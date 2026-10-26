# Besked 017 – offline-cache til flere suiter og ClassKit fase K1

**Ny Claude Code-session.** V2 fase 1 (faktura) og CSP er godkendt af Claude (chat) efter rapporten `docs/rapporter/v2-fase-1.md` – godt fund med service workeren og `404/`. Læs `CLAUDE.md` (opdateret), `docs/STATUS.md`, `docs/BESLUTNINGER.md` (de nyeste linjer), `docs/SUITER.md` og denne besked. Gengiv ikke filer i svarene – henvis til stier.

## Ny rækkefølge (Jakob, 2026-10-26)
Bredde før dybde: Google er måneder om at give trafik til nye sider, så flere suiter skal online i en første version, før Web & Biz udbygges. Rækkefølge efter fakturaen: **ClassKit → DevKit → Beregner Norden → CareerKit**, derefter BrainBox, TypeLab, Fil & PDF, CreatorBox og de tunge AI-suiter. Web & Biz v2 fase 2–4 (QR-skilte, UTM, etiketark, batch, Pro-licens) venter, til der er trafik. Skriv det i BESLUTNINGER. `docs/ROADMAP.md` er opdateret af Claude (chat).

Skriv også disse beslutninger fra chatten i BESLUTNINGER (én linje hver):
- 2026-10-25: Navnet NoCloudKit beholdes efter en vurdering af alternativer (ZeroCloud var taget; to navne/domæner pr. sprog blev fravalgt som for uoverskueligt). Kan genovervejes, når der er trafikdata.
- 2026-10-26: Betaling bygges først, når der er trafik. Foreløbigt førstevalg Stripe Managed Payments (sælger over for kunden, håndterer moms), Paddle som reserve; Lemon Squeezy fravalgt (ved at blive lagt ind under Stripe). Salg under NWS' CVR; revisor før første salg.
- 2026-10-26: `docs/SUITER.md` er det levende produktdokument (suiter, værktøjer, forskel og svagheder) og vedligeholdes af Claude (chat). Commit den uændret.

## 0. Pro-grænser håndhæves ikke, før Pro kan købes (rettelse til V2 fase 1)
Betaling bygges først, når der er trafik. Indtil da må ingen bruger møde en lås, der ikke kan låses op:
- Indfør ét fælles flag, fx `PRO_SALE_ACTIVE = false` i `src/config/site.ts` (eller `src/lib/pro.ts`).
- Så længe det er `false`: **ingen grænser håndhæves** (gemte kunder/produkter m.m. er ubegrænsede), og Pro-only funktioner (ekstra skabeloner, CSV-oversigt over fakturaer) **vises ikke** – ingen "Pro"-mærker, ingen "kommer snart". Koden og testene for grænser og Pro-funktioner beholdes og køres med flaget slået til i tests.
- Når salget senere slås til, slettes eller låses intet, brugeren allerede har gemt (reglen fra besked 016 gælder).
- Samme mønster bruges i alle kommende suiter (ClassKit m.fl.).
- Testkrogen `window.__nocloudkitPro` må ikke komme med i produktionsbyggeriet; den findes kun i test-/dev-builds (fx bag `import.meta.env`), og en dist-test sikrer det.
- Fakturaen er nu en del af Web & Biz' første version: tilføj den på suite-siden, i menuen og i forsidens tekster (det, der stod under V2 fase 5), og tjek sitemap, OG-billede og krydslinks.
- STATUS: "Næste" er ikke længere V2 fase 2 – opdatér efter den nye rækkefølge.
- Commit: "Pro: ingen låse før salg er aktivt; faktura i Web & Biz". Push.

## 1. Offline-cache, der kan bære mange suiter (før ClassKit)
I dag precacher Workbox alle sider og al JS (`globPatterns` i `astro.config.ts`). Med 11 suiter vil første besøg hente hele sitet. Lav det om:
- **Precache kun skallen:** fælles CSS/JS, ikoner, manifest, forsiderne (`/da/`, `/en/`) og en offline-side (`/da/offline/`, `/en/offline/`, noindex, ikke i sitemap).
- **Runtime-caching:** HTML-sider med NetworkFirst (kort timeout, fald tilbage til cache), hashede assets (`/_astro/*`) med CacheFirst, og et loft på antal poster/størrelse. Delingsbilleder (`/og/`) caches ikke.
- **Løftet til brugeren:** et værktøj, man har åbnet én gang, virker offline bagefter. Et værktøj, man aldrig har åbnet, viser offline-siden med links til de værktøjer, der ligger i cachen. Ret tekster, der lover mere (offline-badge, "Brug uden internet", privatliv/om).
- Opdatering må ikke efterlade gamle brugere med en blanding af gammel og ny kode: test opgradering fra den nuværende service worker til den nye.
- Tests (Chromium, WebKit; Firefox i CI): besøg et værktøj → offline → det virker, også eksport; ikke-besøgt værktøj offline → offline-siden; første besøg henter ikke andre værktøjers JS (tjek netværkslisten); CSP-testen er stadig grøn.
- Commit: "PWA: precache kun skallen, værktøjer on demand". Push.

## 2. ClassKit fase K1
Læs `docs/specs/classkit-spec.md`, og udfør fase **K1** (suite-registrering, `random.ts`, Mine klasser, navnehjul, tilfældigt tal). Baggrund: `docs/PWA-portefolje-2027.md`, Suite 6.

## Næste suite
`docs/specs/devkit-spec.md` ligger klar til efter ClassKit. Start ikke på den, før der kommer en besked.

## Stop
**STOP** efter K1: `docs/rapporter/classkit-fase-1.md`, STATUS, BESLUTNINGER, commit "ClassKit K1: navnehjul og tilfældigt tal", push.
