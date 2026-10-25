# Status – NoCloudKit

Opdateres af Claude Code ved hvert stop-punkt og af Claude (chat) efter hver gennemgang. Det nyeste står øverst i "Lige nu".

**Sidst opdateret:** 2026-10-25 af Claude Code (STOP efter CI-rettelserne i besked 011/012)

## Lige nu
- **Navn:** NoCloudKit (skiftet fra LokalKit 2026-10-25). Koden er omdøbt overalt undtagen i `docs/`-historik og mappenavnet på disken.
- **Suite i arbejde:** Web & Biz, weekend-version. Fase 3 er færdig (5 af 6 værktøjer live: QR, vCard, stregkoder, favicon, CSV-renser). Se `docs/rapporter/fase-3.md`.
- **Git og CI:** Privat repo `Aftermidnight131/nocloudkit`, branch `main`. Første Actions-kørsel var rød (4 fejl, 38 min). Rettelserne og et licenstjek, der kan fejle, er committet og pushet (se `docs/rapporter/012-ci-rettelser.md`). CI kører nu kun ved push til `main` (ikke ved rene docs-commits) og manuelt. Lokalt kører Playwright kun Chromium og WebKit; Firefox kun i CI eller med `FIREFOX=1`.
- **Venter på Jakob (STOP efter besked 012):** resultatet af næste Actions-kørsel og tiderne for de enkelte trin. Fase 4 starter først, når CI er grøn, eller de tilbageværende fejl er forklaret og godkendt. Derefter: punkt 3 i besked 009 (knaptekster i CSV-renseren, tekster i besked 010) og fase 4 (e-mailsignatur).
- **Blokerer delvist:** Firefox kan ikke starte på udviklingsmaskinen (Windows "side om side"-fejl, `mozglue`), så Firefox testes kun i CI. Postnummertjekket i CSV-renseren venter på den officielle fil.
- **Domæne:** `nocloudkit.dk` og `nocloudkit.com`. Pladsholderen `https://nocloudkit.example` bliver i `src/config/site.ts`, til købet er bekræftet i en besked.

## Færdigt
| Dato | Hvad | Tests |
| --- | --- | --- |
| 2026-10-24 | Fase 1: kerne, i18n, PWA, forside, suite-side, privatliv/om, Evigheds-QR | Vitest 43/43, Playwright 150 ✓ |
| 2026-10-24 | Besked 002: eksport blokeres ved fejl, filen tjekkes før download, to-trins scan-tjek | Vitest 52/52, Playwright 166 ✓ |
| 2026-10-24 | Besked 003: Værktøjer-menu, mobilpanel, footer-links, QR med eksempel, ny eksport og logo-felt | Vitest 52/52, Playwright 191 ✓ |
| 2026-10-24 | Fase 2: vCard-visitkort med QR, stregkode-generator, fælles QR-studie | Vitest 71/71, Playwright 287 ✓ |
| 2026-10-25 | Besked 005/006: inverteret QR højst gul, eksport-lås, "Ryd eksempel", x-default, modal mobilmenu, hex-felt, "Kopiér billede", test-hint, "Gyldigt kontrolciffer" | Vitest 73/73, Playwright 325 ✓ |
| 2026-10-25 | Besked 007: navneskift til NoCloudKit, SVG-rensning (DOMPurify), gennemsigtig baggrund, "Husk mit design", trykstørrelse, stregkode-PDF i ægte målestok, offline-badge | Vitest 75/75, Playwright 361 ✓ |
| 2026-10-25 | Fase 3 (besked 008): favicon-generator, CSV-renser (Web Worker, CVR, Excel-eksport), "Husk indstillinger" for stregkoder, Firefox-projekter i Playwright | Vitest 92/92, Playwright 441 ✓ (Chromium + WebKit; Firefox kan ikke starte) |
| 2026-10-25 | Besked 011/012: CI-rettelser (Firefox-genskabte felter, race i gennemsigtig-test, frys-test måler hul), licenstjek der kan fejle, billigere workflow | Vitest 92/92, Playwright 449 ✓ (Chromium + WebKit); CI afventer |

## Åbne spørgsmål til Jakob
1. Telefontest af QR, vCard (.vcf + QR) og stregkoder: importér `.vcf`, scan vCard-QR, scan EAN-13 og Code 128. Prøv også "Kopiér billede" i Safari på iPhone/Mac.
2. Print stregkode-PDF'en i 100 %, og mål EAN-13 (skal være ca. 37,3 mm bred inkl. hvide kanter).
3. Køb af `nocloudkit.dk` og `nocloudkit.com` (skal være på plads før fase 5).
4. Kalibrering af trin 2 i scan-tjekket efter telefontesten (støjende på tætte koder, se `docs/rapporter/fase-2.md`).
5. Test fase 3: åbn den eksporterede Excel-CSV i Excel (æøå, +45 og kolonner), og læg favicon-pakken på en testside (fane, iPhone, Android).
6. Postnumre: ikke en del af lanceringen (besked 009). Tjekket forbliver skjult; importscriptet bevares til senere.
7. ~~Opret privat GitHub-repo og push.~~ Løst (besked 011).
8. Næste Actions-kørsel: grøn eller rød, og tiderne for hvert trin (især "Installér systempakker til browserne"), så minutforbruget kan sammenlignes (`docs/rapporter/012-ci-rettelser.md`).
9. Før v2: grænse mellem gratis og Pro i fakturaen; OK at OIOUBL venter?

## Åbne tekniske punkter (byg ikke nu)
- **Workbox** precacher alle sider og al JS. Før suite nr. 2 skal HTML og værktøjsspecifik JS over på runtime-caching, så første besøg ikke henter hele sitet.
- **Privatlivsteksten** skal opdateres, før annoncer eller Pro-checkout tilføjes (noteret i `docs/specs/web-biz-v2-spec.md`, V2 fase 4).
- **Privatlivsteksten og `localStorage`:** "Husk mit design" gemmer farver og former i browseren (kun efter aktivt valg). Teksten "Brug uden internet" nævner kun værktøjskopien; en sætning om det gemte design bør tilføjes i fase 5's tekstgennemgang.
- **Ustabile tests:** to forbigående fejl i én fuld kørsel efter besked 006 (PWA-timeout og blur-test i WebKit mobil). Ikke set i de to seneste fulde kørsler. Holdes øje med.

## Vigtige filer
- Regler: `CLAUDE.md` · Plan: `docs/ROADMAP.md` · Beslutninger: `docs/BESLUTNINGER.md`
- Specs: `web-biz-weekend-spec.md`, `docs/specs/` · Instruktioner: `docs/beskeder/` · Rapporter: `docs/rapporter/` · Eksterne gennemgange: `docs/reviews/`
