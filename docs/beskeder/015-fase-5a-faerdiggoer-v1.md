# Besked 015 – fase 5A: gør v1 lanceringsklar uden domænet

Du blev afbrudt af brugsgrænsen midt i besked 014. Denne besked erstatter det, der mangler af 014; punkt 1 og 2 i 014 er udført. Læs den midlertidige `docs/rapporter/fase-5a.md` først. Gengiv ikke filer i svarene – henvis til stier.

Domænet købes først om ca. en uge. Det skal ikke holde arbejdet tilbage: fase 5 deles i **5A** (alt, der kan laves nu) og **5B** (tilkobling af domænet, jf. `docs/LANCERING.md`). Efter 5A er v1 færdigbygget.

## 0. Domæne under byggeriet
`SITE.url` i `src/config/site.ts` forbliver `https://nocloudkit.example`, indtil Jakob bekræfter købet i en besked. Det er ikke besluttet, om `.dk` eller `.com` bliver det primære domæne, og pladsholderen fanges af testen fra `8051e07`. Testadressen på `pages.dev` er noindex, så pladsholderen i canonical og sitemap skader ikke.

## 1. Allerede lavet – kontrollér, byg ikke om
Følgende er committet og opfylder Jakobs krav. Bekræft det kort i rapporten:
- `sitemap.xml` og `robots.txt` genereres fra `routes.ts` og `SITE.url` (`src/pages/sitemap.xml.ts`, `robots.txt.ts`) og skifter domæne med `SITE.url`.
- Open Graph-billeder 1200×630 pr. værktøj og sprog (`scripts/make-og.mjs`, `public/og/`) er koblet på i `Base.astro`.
- Tekster, "Sådan gør du" og FAQ for alle 6 værktøjer på dansk og engelsk (`f22c104`). Lav én sidste gennemlæsning af den danske tekst for naturligt sprog: korte sætninger, ingen anglicismer, ingen løfter, værktøjet ikke holder. Ret kun, hvor det er nødvendigt.

## 2. Gør det afbrudte færdigt
- **Scan-tjek i Web Worker** (`src/lib/qr/scan-worker.ts`, `scan-client.ts`, ikke committet): kobl det på i `qr-studio.ts` (både det løbende tjek og afkodningen ved eksport). Kravene fra besked 013 (intet klik må forsvinde, eksporten tager koden på skærmen) skal stadig holde. Der skal være en fallback til tjek i hovedtråden, hvis en Worker ikke kan startes, og en test af den.
- **CSP-forslag** i rapporten (ikke slået til), som beskrevet i 014.

## 3. Små kvalitetsløft
### 3a. E-mailsignatur → vCard
En knap på signatursiden: "Lav matchende vCard med QR-kode" / "Make a matching vCard with QR code".
- Overfør kun felter, vCard har: fornavn, efternavn, titel, firma, telefon, mobil, e-mail, hjemmeside, adresse. Ikke logo-URL eller sociale links, medmindre vCard allerede har felter til dem.
- Via `sessionStorage` (én nøgle, fx `nocloudkit:handoff-vcard`) og navigation i **samme fane** til vCard-siden på samme sprog. vCard læser værdierne én gang og sletter nøglen med det samme. Intet skrives i URL'en (persondata hører ikke hjemme i historik eller logs).
- Når vCard får data på denne måde, vises eksemplet ikke. Felterne fyldes med de overførte værdier, og en kort besked fortæller, hvor de kom fra. Tomme felter forbliver tomme.
- Virker `sessionStorage` ikke, åbnes vCard-siden tom med en besked. Ingen stille fejl.
- Privatlivssiden: én sætning om, at overførslen sker i browseren og slettes med det samme.
- Tests: overførsel da og en, sletning efter læsning, æøå og `"<&` i felterne, blokeret lager.

### 3b. Lys/mørk baggrund i signaturens forhåndsvisning
En lille skifteknap over forhåndsvisningen: "Vis på mørk baggrund" / "Preview on dark background" (`aria-pressed`). Den ændrer kun forhåndsvisningens baggrund, aldrig den kopierede signatur. Skriv en kort note ved knappen om, at nogle mailprogrammer også inverterer farverne i mørkt tema, så visningen er omtrentlig. Valget gemmes ikke. Advarslen om lys accentfarve udvides til også at advare om mørk accentfarve, når den mørke visning er slået til og kontrasten er for lav.

### 3c. CI i Playwright-containeren – laves IKKE
Udeladt efter aftale med Claude (chat): kørsel 2 viste, at opsætningen kun tager ca. 1 min (browsere 16 s, systempakker 34 s). Containeren (`mcr.microsoft.com/playwright:v1.64.1-noble`, flere GB) tager typisk lige så lang tid at hente og giver kendte problemer med Firefox som root. Der er ingen gevinst at hente.

## 4. Lighthouse ≥ 90
- Et script `npm run lighthouse`, der bygger, starter `astro preview` og måler alle 6 værktøjssider (da og en, desktop og mobil) og fejler, hvis en kategori er under 90. Brug Playwrights Chromium. Ingen nye afhængigheder uden licenstjek. Scriptet køres lokalt og skal ikke ind i CI (det ville koste minutter for en måling, der svinger på delte runnere).
- Tabel med alle tal i rapporten. Ligger mobil Performance på QR eller vCard stadig under 90 efter Worker-rettelsen, så forklar hvorfor og foreslå næste skridt. Sænk ikke grænsen.

## Commits og stop
- Én commit pr. punkt med kort dansk besked (Worker, signatur → vCard, mørk forhåndsvisning, Lighthouse-script), til sidst "Fase 5A: v1 lanceringsklar". Push.
- **STOP** efter 5A: endelig `docs/rapporter/fase-5a.md` (erstatter den midlertidige), STATUS (den er forældet – opdatér "Lige nu", "Færdigt" og "Åbne spørgsmål"), BESLUTNINGER, commit og push.
- Start **ikke** på v2. Jakob skriver "start v2" (`CLAUDE.md`). Skriv i rapporten, hvilke spørgsmål der skal være afklaret først (åbent spørgsmål om grænsen mellem gratis og Pro i fakturaen og OIOUBL).
