# Status – NoCloudKit

Opdateres af Claude Code ved hvert stop-punkt og af Claude (chat) efter hver gennemgang. Det nyeste står øverst i "Lige nu".

**Sidst opdateret:** 2026-10-27 af Claude Code (STOP efter ClassKit K3, besked 020/021)

## Lige nu
- **Navn:** NoCloudKit (skiftet fra LokalKit 2026-10-25). Koden er omdøbt overalt undtagen i `docs/`-historik og mappenavnet på disken.
- **ClassKit:** første version færdig med 7 værktøjer: navnehjul, tilfældigt tal, holdinddeler, timer/stopur, terning/mønt, bankoplader og ord-bingo, plus Mine klasser/lister og tavletilstand (`docs/rapporter/classkit-fase-1.md` … `classkit-fase-3.md`). Næste suite efter planen: DevKit (`docs/specs/devkit-spec.md`), men besked 022 (faktura-forhåndsvisning og hurtige linjer) ligger klar og venter på "fortsæt".
- **Synligt på sitet:** kun færdige værktøjer og suiter med mindst ét færdigt værktøj (besked 018).
- **Web & Biz:** første version færdig med 7 værktøjer (v1 + faktura og tilbud); venter kun på domænet (5B, `docs/LANCERING.md`). Pro er ikke til salg (`PRO_SALE_ACTIVE = false`): ingen grænser, ingen Pro-funktioner vises. V2 fase 2–4 venter, til der er trafik.
- **Offline:** kun skallen precaches; et værktøj gemmes, første gang det åbnes, og ellers vises offline-siden (besked 017).
- **Git og CI:** Privat repo `Aftermidnight131/nocloudkit`, branch `main`. CSP og sikkerhedsheadere er slået til (`scripts/csp.mjs`), og hele e2e-suiten kører med CSP via `e2e/serve.mjs`. CI-kørslerne efter 5A kendes ikke endnu. Lokalt kører Playwright kun Chromium og WebKit; Firefox kun i CI.
- **Venter på Jakob (STOP efter ClassKit K3):** CI-resultatet (kørsel #17 og de nye commits), test af vCard-testfilerne (`docs/test-filer/vcard/`, afgør `CHARSET`), print af bankoplader og ord-bingo i 100 %, test af ClassKit på smartboard/projektor, test af fakturaen med rigtige data, pages.dev-adressen og domænekøbet. Besked 022 er ikke påbegyndt.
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
| 2026-10-25 | Besked 013: intet eksport-klik forsvinder (venter på tjekket eller viser besked), `data-settled` + fælles test-hjælpere | Vitest 92/92, Playwright 460 ✓ (1 enkeltstående WebKit-fejl, ikke genskabt i 48 gentagelser) |
| 2026-10-25 | Fase 4: e-mailsignatur (3 skabeloner, kun tabeller/inline-styles, kopiér HTML+tekst, .html-fil, vejledninger) og CSV-knaptekster | Vitest 103/103, Playwright 527 ✓ (Chromium + WebKit); CI afventer |
| 2026-10-26 | Fase 5A (besked 014/015): hosting til Cloudflare Pages, domæne kun i site.ts, sitemap/robots, delingsbilleder, tekster og privatliv, scan-tjek i Web Worker, signatur → vCard, mørk forhåndsvisning, `npm run lighthouse` | Vitest 110/110, Playwright 561 ✓; Lighthouse ≥ 98 på alle 24 målinger |
| 2026-10-26 | Besked 016: CSP og sikkerhedsheadere håndhævet, hele e2e-suiten under CSP (fandt service worker-fejl og to CSP-fejl, rettet i koden) | Vitest 113/113, Playwright 581 ✓ |
| 2026-10-26 | V2 fase 1: faktura og tilbud (§ 58, moms, nummerserie, tekst-PDF, IndexedDB, backup, gemte kunder/produkter med Pro-grænse 3/5, låste Pro-skabeloner og CSV-oversigt) | Vitest 132/132, Playwright 652 ✓; Lighthouse ≥ 95 på alle 28 |
| 2026-10-26 | Besked 017, punkt 0: `PRO_SALE_ACTIVE = false` (ingen grænser, ingen Pro-funktioner), testkrog kun i testbyggeriet, faktura i Web & Biz' tekster | Vitest 134/134, Playwright 654 ✓ |
| 2026-10-26 | Besked 017, punkt 1: precache kun skallen (21 poster/112 KB), værktøjer gemmes ved første besøg, offline-side, opgraderingstest | Vitest 158/158, Playwright 673 ✓; opgradering 12/12 |
| 2026-10-26 | ClassKit K1: suite, `random.ts`, Mine klasser, navnehjul, tilfældigt tal, tavletilstand, lyd | Vitest 161/161, Playwright 766 ✓ (1 enkeltstående vCard-timeout i WebKit, 5/5 ved genkørsel) |
| 2026-10-27 | Besked 018: CI-rettelser (Firefox offline-tests sprunget over med begrundelse, CSP-header-test uden service worker, tavletilstand/fuld skærm i takt) | Berørte tests 109 ✓, tavle-tests 40/40 i WebKit |
| 2026-10-27 | Besked 019: CSP-headertest via `request.get` (Firefox mobil gav `null` fra `page.goto('/')` pga. rodens sprog-omdirigering) | CSP-spec 26 ✓ |
| 2026-10-27 | ClassKit K2: holdinddeler, timer/stopur, terning/mønt; kun færdige værktøjer vises | Vitest 173/173, Playwright 852 ✓ (1 enkeltstående QR-timeout i WebKit mobil, 8/8 ved genkørsel) |
| 2026-10-27 | Besked 020/021: timerens forvalg starter uret, vCard-vejledning og "Del kortet", signatur med hilsen, etiketter og telefonformat | Berørte specs grønne; Vitest 177 ✓ |
| 2026-10-27 | ClassKit K3: bankoplader (90/75) med PDF, opråber og pladetjek; ord-bingo med PDF, opråberliste og gemte ordlister | Vitest 189/189, Playwright 941 ✓ (2 enkeltstående timeouts i favicon og QR, bestået ved genkørsel); Lighthouse 100 på alle 32 ClassKit-målinger |

## Åbne spørgsmål til Jakob
1. Telefontest af QR, vCard (.vcf + QR) og stregkoder: importér `.vcf`, scan vCard-QR, scan EAN-13 og Code 128. Prøv også "Kopiér billede" i Safari på iPhone/Mac.
2. Print stregkode-PDF'en i 100 %, og mål EAN-13 (skal være ca. 37,3 mm bred inkl. hvide kanter).
3. Køb af `nocloudkit.dk` og `nocloudkit.com`, og valg af primært domæne (5B, `docs/LANCERING.md`).
4. Kalibrering af trin 2 i scan-tjekket efter telefontesten (støjende på tætte koder, se `docs/rapporter/fase-2.md`).
5. Test fase 3: åbn den eksporterede Excel-CSV i Excel (æøå, +45 og kolonner), og læg favicon-pakken på en testside (fane, iPhone, Android).
6. Postnumre: ikke en del af lanceringen (besked 009). Tjekket forbliver skjult; importscriptet bevares til senere.
7. ~~Opret privat GitHub-repo og push.~~ Løst (besked 011).
8. CI-resultat af pushet for fase 5A.
9. Test af e-mailsignaturen: indsæt i Gmail (web) og Outlook (web), send en testmail, og tjek vejledningernes menunavne.
10. ~~Før v2: gratis/Pro i fakturaen og OIOUBL~~ Besvaret i besked 016.
11. ~~Licens for Lighthouse (axe-core, MPL-2.0)~~ Godkendt 2026-10-26 som lokalt måleværktøj uden for package.json.
12. pages.dev-adressen, så noindex, CSP og 200-svar kan kontrolleres på rigtig hosting.
13. ~~CSP-forslaget~~ Godkendt og slået til (besked 016).
14. Test af fakturaen med rigtige data (PDF i bogføringsprogrammet eller hos revisor).
15. ~~Testkrogen `window.__nocloudkitPro` skal fjernes~~ Findes nu kun i testbyggeriet (besked 017).
16. ~~"Kommer snart"~~ Besvaret i besked 018: ikke-byggede værktøjer vises ingen steder. Lavet i K2.
17. Test navnehjul, tilfældigt tal, holdinddeler, timer og terning i fuld skærm på en smartboard eller projektor (læselighed fra bagerste række, lyd).
18. CI-resultat for K2 og K3 (kørsel #17 og senere; besked 018: rød CI rettes før næste fase).
19. ~~Timerens forvalg~~ Starter nu uret med det samme (besked 020).
20. vCard: test `docs/test-filer/vcard/` (med og uden `CHARSET=UTF-8`) i Outlook, iPhone, Android og Google Kontakter.
21. Print en side bankoplader og en side ord-bingo i 100 % (skærelinjer, læsbarhed, lange ord).

## Åbne tekniske punkter (byg ikke nu)
- **Privatlivsteksten** skal opdateres, før annoncer eller Pro-checkout tilføjes (noteret i `docs/specs/web-biz-v2-spec.md`, V2 fase 4).
- **Ustabile tests:** to forbigående fejl i én fuld kørsel efter besked 006 (PWA-timeout og blur-test i WebKit mobil) , én download-timeout i vCard (WebKit desktop) efter K1 , én QR-timeout med SVG-logo (WebKit mobil) efter K2 og efter K3 én favicon-ZIP-timeout (Chromium mobil), én QR-med-logo-timeout (WebKit mobil) og sjældne timeouts i signatur→vCard (WebKit desktop); ingen kan genskabes ved gentagelse. Fuld kørsel tager nu ca. 18 min lokalt. Holdes øje med.

## Vigtige filer
- Regler: `CLAUDE.md` · Plan: `docs/ROADMAP.md` · Beslutninger: `docs/BESLUTNINGER.md`
- Specs: `web-biz-weekend-spec.md`, `docs/specs/` · Instruktioner: `docs/beskeder/` · Rapporter: `docs/rapporter/` · Eksterne gennemgange: `docs/reviews/`
