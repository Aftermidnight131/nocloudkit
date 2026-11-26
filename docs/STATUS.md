# Status – Offsky

Opdateres af Claude Code ved hvert stop-punkt og af Claude (chat) efter hver gennemgang. Det nyeste står øverst i "Lige nu".

**Sidst opdateret:** 2026-11-26 af Claude Code (STOP efter besked 033, vCard-profil på alle telefoner)

## Lige nu
- **Navn:** Offsky (besluttet 2026-11-25, besked 029; før det NoCloudKit og LokalKit). Koden er omdøbt overalt; tilbage er kun `docs/`-historik, mappenavnet på disken, repoet `nocloudkit` og de to gamle backupformatnavne, som import stadig tager imod (`docs/rapporter/navneskift-offsky.md`).
- **Udgivelse:** Cloudflare Pages udgiver fra grenen `live`; `main` er arbejdsgrenen. Se `CLAUDE.md` › "Udgivelse".
- **Seneste arbejde (besked 033):** vCard-profilen skrives som `URL;TYPE=linkedin:…` i stedet for Apples `item1.URL`, så ZXing-baserede scannere på Android også får den med. CI #40 grøn, udgivet: `live` = `8051434` (`docs/rapporter/vcard-profil.md`).
- **Før det (besked 032):** CSV-injektion neutraliseret i Excel-filen, mulig dublet (samme telefon), +45 20 12 34 56 i Excel, "Windows-1252", vCard-profil (LinkedIn) og advarsel uden logo, nye fakturalinjer starter med "stk.", privatlivstekst præciseret. Godkendt og udgivet: `live` = `87f5612` (`docs/rapporter/rettelser-virkelighedstests.md`).
- **Udgivet (besked 031):** `live` = `fc4027e` (CI #38 grøn) med besøgsstatistik. Cloudflare Web Analytics (`public/analytics.js`, kun uden query/hash, ikke i `dist-test`), ny privatlivstekst, net-tests for kun de to Insights-værter, Lighthouse på offsky.app. Godkendt og udgivet; beaconen indlæses ikke i automatiserede browsere (`docs/rapporter/besoegsstatistik.md`).
- **Det rigtige domæne (tjekket af Claude 2026-11-26):** offsky.app svarer 200 med CSP og uden noindex, 404-siden virker, www → 301 med sti og query, sitemap/robots bruger offsky.app, pages.dev har noindex, http://offsky.dk → 301 til https://offsky.app/da/ (HTTPS på .dk afventer Simplys certifikat).
- **Før det (besked 030):** `SITE.url` = `https://offsky.app` og `SITE.email` = `kontakt@offsky.app` (LANCERING trin 4). dist-testen skulle også tillade QR-feltets eksempel (`SITE.exampleUrl` følger nu `url`), så betingelsen "kun site.ts" holdt ikke, og udgivelsen ventede på godkendelse. Efter godkendelse: `live` = `0434f34` (`docs/rapporter/domaene-offsky-app.md`).
- **Før det (besked 029):** navneskift til Offsky i kode, tekster, tests, manifest og OG-billeder; navnet forklares på Om-siden; grenen `live` oprettet og peger på `bfda8fd` (CI #32 grøn) (`docs/rapporter/navneskift-offsky.md`).
- **Før det (besked 028):** forsiden har én hovedidentitet, Web & Biz øverst og "Flere værktøjer" (Undervisning, DevKit) nedenunder, samt en sæsonboks for julebanko (1. nov.–31. dec.). Kontakt på e-mail på Om, privatliv og nederst på værktøjssiderne (`docs/rapporter/forside-og-kontakt.md`). Før det: kursskifte og klar til lancering (besked 027, `docs/rapporter/klar-til-lancering.md`). Kodefrys på nye suiter, til sitet er live.
- **ClassKit:** første version færdig med 7 værktøjer (`docs/rapporter/classkit-fase-1.md` … `classkit-fase-3.md`). 
- **DevKit:** første version færdig med 6 værktøjer (JSON, Base64, JWT, hash, UUID/ULID, Unix-tid). "Senere"-listen i `docs/specs/devkit-spec.md` venter på en besked.
- **Synligt på sitet:** kun færdige værktøjer og suiter med mindst ét færdigt værktøj (besked 018).
- **Web & Biz:** første version færdig med 7 værktøjer (v1 + faktura og tilbud); venter kun på domænet (5B, `docs/LANCERING.md`). Pro er ikke til salg (`PRO_SALE_ACTIVE = false`): ingen grænser, ingen Pro-funktioner vises. V2 fase 2–4 venter, til der er trafik.
- **Offline:** kun skallen precaches; et værktøj gemmes, første gang det åbnes, og ellers vises offline-siden (besked 017).
- **Git og CI:** Privat repo `Aftermidnight131/nocloudkit` (omdøbes ikke nu), arbejdsgren `main`, udgivelsesgren `live`. CSP og sikkerhedsheadere er slået til (`scripts/csp.mjs`), og hele e2e-suiten kører med CSP via `e2e/serve.mjs`. CI: #16–#20 blev annulleret (nyere push overtog), #21 (4ce761c) var rød men er overhalet, og #22 for 9434de2 (ClassKit K3) er grøn og dækker alle commits til og med K3. #23 (a26e3e3, 022/023) var rød (kun CI-forskelle); #24 (0e0c2f3) med rettelsen er grøn. CI læses nu med `gh` (CLAUDE.md). #25 (5dd7dd8, D1) rød (2 Firefox-kapløb i ældre tests, rettet); #26 (3f679cd) grøn og dækker alt til og med D1. #27 (21e76c1) rød (fremskridtstest for hurtig på CI, JWT-eksempel-kapløb i Firefox) → rettet; #28 (1530d52, D2) grøn og dækker alt til og med D2. #29 (4e2f3dc, besked 027) rød (én ustabil QR-test i WebKit, rettet); #30 (38ae0dd) grøn og dækker alt til og med besked 027. CI for besked 028: GitHub startede ingen kørsel ved pushet; #31 (358387d) blev startet manuelt og er grøn. #32 (bfda8fd, besked 029) grøn; `live` peger på bfda8fd. #33 (0434f34, besked 030) grøn; udgivet efter godkendelse: `live` = 0434f34. Besked 031: #34–#37 røde (typefejl, stub og WebKit/service worker), #38 (fc4027e) grøn og udgivet: `live` = fc4027e. Besked 032: #39 (87f5612) grøn og udgivet. Besked 033: #40 (8051434) grøn og udgivet: `live` = 8051434. CI tager nu ca. 26–30 min (Firefox kun @smoke). Lokalt kører Playwright kun Chromium og WebKit; Firefox kun i CI.
- **Venter på Jakob/Claude:** ny telefontest af vCard-profilen (iPhone og Android); derefter Search Console (LANCERING trin 7). Desuden svar på spørgsmålene i `docs/rapporter/devkit-fase-2.md`.
- **Blokerer delvist:** Firefox kan ikke starte på udviklingsmaskinen (Windows "side om side"-fejl, `mozglue`), så Firefox testes kun i CI. Postnummertjekket i CSV-renseren venter på den officielle fil.
- **Domæne:** `offsky.app` (primært, købes hos Cloudflare) og `offsky.dk` (købt 2026-11-25, bliver hos Simply.com og viderestilles med URL-viderestilling). `offsky.app` er købt hos Cloudflare, og `kontakt@offsky.app` virker (Cloudflare Email Routing). `SITE.url` er `https://offsky.app` (besked 030); `exampleUrl` følger `url`.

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
| 2026-11-23 | Besked 022: faktura-forhåndsvisning (fælles layout med PDF, sticky/faner), linjer som tabelrækker, ⋯-menu, fortryd, tastatur, enheds-/produktforslag og indsætning fra regneark | Vitest 26/26 (faktura), invoice-specs 112 ✓ (Chromium + WebKit); Lighthouse faktura ≥ 92 |
| 2026-11-23 | Besked 023: feltstil, mobil-rækkefølge, navnehjul, hovedhandling-test; signatur som tekst, faktura (dine oplysninger, MobilePay, Del PDF), kompakt vCard-QR, ITF-14 og tekst over stregkoden, træk ét ad gangen, timer-overtid | Vitest 203/203, Playwright 1.187 ✓ i fuld kørsel (79 sprunget over); 6 forbigående (5 WebKit "Target page closed", 1 CSV-tidsmåling under belastning) bestod ved genkørsel |
| 2026-11-23 | Besked 024: "Gå til resultatet ↓" i QR, vCard og stregkoder; ITF-14 i 62,5 %; note om skrifttype ved SVG | Berørte specs grønne |
| 2026-11-23 | DevKit D1: suite, fælles editor og Worker, JSON-formatering/validering, Base64, JWT-dekoder med WebCrypto-verifikation | Vitest 239/239, Playwright 1.354 ✓ (7 fejl bestod ved genkørsel; menu-test rettet) |
| 2026-11-23 | Besked 025: fremskridt og Annullér for Worker-opgaver; JWT-eksempel med udfyldt hemmelighed og grøn verifikation | Berørte specs grønne |
| 2026-11-23 | DevKit D2: hash (egen MD5/SHA/HMAC, filer i bidder, sammenlign), UUID v4/v7/ULID med undersøg, Unix-tid med sommertid og 2038; tekster, OG, krydslinks | Vitest 257/257, Playwright 1.450 ✓ (3 bestod ved genkørsel), Lighthouse ≥ 93 |
| 2026-11-25 | Besked 027: "Undervisning" i stedet for ClassKit, Om-afsender, tekst om brug uden internet, kildelinje på plader, privatliv uden annoncer, Firefox kun @smoke i CI | Berørte specs grønne; fuld suite 1.446 ✓ (reelle fejl rettet, nedbrud bestod ved genkørsel) |
| 2026-11-25 | Besked 028: forside-hierarki (Web & Biz primær, "Flere værktøjer"), sæsonboks for julebanko, kontakt på e-mail og "Fandt du en fejl?" | Vitest 259/259, Playwright 1.482 ✓ (1 testfejl rettet, 10 WebKit-timeouts bestod ved genkørsel) |
| 2026-11-25 | Besked 029: navneskift til Offsky (kode, tekster, lagernøgler, testkroge, PDF, OG-billeder, manifest), navneforklaring på Om-siden, gamle backupformater kan stadig importeres, grenen `live` | Vitest 261/261, Playwright 1.475 ✓ (19 WebKit-nedbrud/timeouts bestod ved genkørsel), Lighthouse Om 100; CI #32 grøn |
| 2026-11-25 | Besked 030: `SITE.url` = `https://offsky.app`, `SITE.email` = `kontakt@offsky.app`; dist-testen tillader eksemplet i QR-feltet; ikke udgivet (testændring uden for site.ts) | Vitest 261/261, Playwright 1.477 ✓ (17 WebKit-nedbrud og -timeouts samt én CSV-tidsmåling bestod ved genkørsel) |
| 2026-11-26 | Besked 031: Web Analytics via `public/analytics.js` (kun uden query/hash, ikke i dist-test), privatlivstekst, stub i e2e, test af eksterne værter, `LIGHTHOUSE_BASE` | Vitest 261/261, Playwright 1.479 ✓ (28 timeouts/nedbrud; 25 bestod ved genkørsel, 3 kendte WebKit-tests fejler lokalt også uden ændringen); CI #38 grøn, udgivet (`live` = fc4027e) |
| 2026-11-26 | Besked 032: CSV-injektion (Excel), mulig dublet, telefonformat i Excel, tegnsætsnavn, vCard-profil og advarsel uden logo, standardenhed på nye fakturalinjer, privatlivstekst | Vitest 272/272, Playwright 1.507 ✓ (20 timeouts/nedbrud; 17 bestod ved genkørsel, 3 kendte WebKit-tests) |
| 2026-11-26 | Besked 033: vCard-profil som `URL;TYPE=<etiket>` (ingen item1/X-ABLabel), ZXing-lignende test; udgivet (`live` = 8051434) | Vitest 275/275, Playwright 1.520 ✓ (7 fejl; 4 bestod ved genkørsel, 3 kendte ustabile uden for vCard) |

## Åbne spørgsmål til Jakob
1. Telefontest af QR, vCard (.vcf + QR) og stregkoder: importér `.vcf`, scan vCard-QR, scan EAN-13 og Code 128. Prøv også "Kopiér billede" i Safari på iPhone/Mac.
2. Print stregkode-PDF'en i 100 %, og mål EAN-13 (skal være ca. 37,3 mm bred inkl. hvide kanter).
3. ~~Køb af `offsky.app`~~ (købt, besked 030). Kobling af `offsky.app` til Pages med `live` som produktionsgren; viderestilling af `offsky.dk` hos Simply (5B, `docs/LANCERING.md`).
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
18. ~~CI-resultat for K2 og K3~~ #22 (9434de2) er grøn og dækker til og med K3.
19. ~~Timerens forvalg~~ Starter nu uret med det samme (besked 020).
20. vCard: test `docs/test-filer/vcard/` (med og uden `CHARSET=UTF-8`) i Outlook, iPhone, Android og Google Kontakter.
21. Print en side bankoplader og en side ord-bingo i 100 % (skærelinjer, læsbarhed, lange ord).
22. ~~CI-resultat for pushet med besked 022/023~~ #23 rød, #24 (0e0c2f3) grøn.
23. ~~Faktura: tabelrækker fra 1024 px~~ OK (besked 024).
24. ~~Hovedhandling på mobil; ITF-14-forstørrelser~~ Besvaret i besked 024 (genvej til resultatet; 62,5 % tilføjet).
25. Print en ITF-14-PDF i 100 %, og mål bredden (ca. 168 mm inkl. bærestænger) og højden (mindst 32 mm streger).
26. ~~DevKit: sortering 15–20 s og JWT-eksempel~~ Besvaret i besked 025 (fremskridt/Annullér og udfyldt eksempel lavet).
27. Hash: alle fem algoritmer som standard (1 GB ≈ 30 s) eller kun SHA-256? Unix-tid: ms-tidsstempler før 1973 skal vælges manuelt – OK? (`docs/rapporter/devkit-fase-2.md`)

## Åbne tekniske punkter (byg ikke nu)
- **Faktura:** opdeling i A4-sider i forhåndsvisningen (i dag én lang side; PDF'en deles korrekt) – besked 024.
- **Privatlivsteksten** skal opdateres, før Pro-checkout tilføjes (annoncenetværk bruges ikke, besked 027) (noteret i `docs/specs/web-biz-v2-spec.md`, V2 fase 4).
- **Ustabile tests:** to forbigående fejl i én fuld kørsel efter besked 006 (PWA-timeout og blur-test i WebKit mobil) , én download-timeout i vCard (WebKit desktop) efter K1 , én QR-timeout med SVG-logo (WebKit mobil) efter K2 og efter K3 én favicon-ZIP-timeout (Chromium mobil), én QR-med-logo-timeout (WebKit mobil) og sjældne timeouts i signatur→vCard (WebKit desktop); efter 023 WebKit-fejlen "Target page, context or browser has been closed" i korte tests og CSV-renserens 60.000-rækkers tidsmåling (Chromium mobil) under fuld belastning; ingen kan genskabes ved gentagelse. Fuld kørsel tager nu ca. 18 min lokalt. Holdes øje med.

## Vigtige filer
- Regler: `CLAUDE.md` · Plan: `docs/ROADMAP.md` · Beslutninger: `docs/BESLUTNINGER.md`
- Specs: `web-biz-weekend-spec.md`, `docs/specs/` · Instruktioner: `docs/beskeder/` · Rapporter: `docs/rapporter/` · Eksterne gennemgange: `docs/reviews/`
