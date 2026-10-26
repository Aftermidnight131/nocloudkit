# Beslutningslog – LokalKit

Én linje pr. beslutning: dato, beslutning, kort begrundelse. Nyeste nederst. Beslutninger ændres ved at tilføje en ny linje, der erstatter den gamle – slet ikke historikken.

| Dato | Beslutning | Begrundelse |
| --- | --- | --- |
| 2026-10-24 | Format: suiter med 9–16 lokale værktøjer, gratis med annoncer + Pro som engangskøb | Klientside giver nul serveromkostninger; engangskøb er en klar kontrast til abonnementsfælder |
| 2026-10-24 | Målet er indtjening, ikke antal apps | Jakob |
| 2026-10-24 | Én stor PWA under ét brand og ét domæne; hver suite er et produkt med egen målgruppe og egen Pro | Google-tillid samles ét sted; kernen genbruges |
| 2026-10-24 | Brand: LokalKit | Virker på dansk og engelsk og siger salgsargumentet |
| 2026-10-24 | URL-struktur: værktøjer direkte under sproget (`/da/qr-kode-generator/`), suite-oversigt på `/da/<suite>/` | Kortest muligt til det, folk søger efter; nye suiter ændrer ikke eksisterende URL'er |
| 2026-10-24 | Hosting: Cloudflare Pages (gratis), analyse: Cloudflare Web Analytics (cookiefri) | Vercel Hobby og GitHub Pages tillader ikke kommerciel brug |
| 2026-10-24 | Sprog: dansk + engelsk fra start | Engelsk = stort marked, dansk = svag konkurrence |
| 2026-10-24 | Licenser: kun MIT, Apache-2.0, BSD, ISC i det, der sendes til browseren | Lukket produkt; AGPL/GPL/ikke-kommercielle modeller kan ikke bruges |
| 2026-10-24 | Første suite: Web & Biz; weekend-version med 6 værktøjer | Hurtigst at lancere, lav risiko, bygger kernen |
| 2026-10-24 | Web & Biz endelig: 9 værktøjer (QR, vCard, stregkoder, favicon, CSV-renser, e-mailsignatur, faktura, QR-skilte, UTM-bygger) | Fragtseddel droppet (testbyrde); underskriver → Fil & PDF; avanceberegner → Beregner Norden; menukort → QR-skilte; etiketark → funktion |
| 2026-10-24 | QR: eksport blokeres ved fejlet scan-tjek ("Hent alligevel" som aktivt valg); to-trins tjek; den downloadede fil tjekkes | "Verificeret scanbar" skal være et løfte, vi kan stå inde for |
| 2026-10-24 | Pasfoto-PWA er fravalgt | Jakob |
| 2026-10-24 | Eksterne gennemgange (Gemini) skriver kun i `docs/reviews/`; rettelser går via `docs/beskeder/` | Én kilde til instruktioner til Claude Code |
| 2026-10-24 | MakerKit er fravalgt; Text & Study bliver på roadmappen | Jakob |
| 2026-10-24 | DevKit tilføjes som ny suite (udviklerværktøjer, annoncefinansieret) | jsonformatter.org ~3,9 mio. besøg/md; ideelt til klientside; passer til NWS-profilen |
| 2026-10-24 | QR-logikken er delt ud i et fælles QR-studie (`src/tools/qr/qr-studio.ts`, `QrPreview.astro`, `QrDesign.astro`), som alle værktøjer med QR-kode bruger | vCard (og senere QR-skilte) får scan-tjek, blokering og "Hent alligevel" uden kopieret kode |
| 2026-10-24 | Indstillinger/Design er åben fra 900 px og lukket på mobil via fælles `ToolSettings.astro` | Mønster fra besked 003 gælder alle værktøjer |
| 2026-10-24 | vCard: separate felter for fornavn/efternavn og adresse (gade, postnr., by, land) i stedet for ét navne- og ét adressefelt | vCard-felterne N og ADR er strukturerede; gæt på opdeling af "Anne Marie Jensen" giver fejl |
| 2026-10-24 | vCard: .vcf foldes ved 75 bytes (RFC 2425); QR-koden bruger ufoldede linjer | Standard i filen, færre bytes i koden |
| 2026-10-24 | vCard-eksempler er kortet til (dansk uden land, engelsk uden adresse), så de er "verificeret" ved første visning | Et fuldt kort lå på grænsen af trin 2 |
| 2026-10-24 | Stregkoder: JsBarcode (MIT) tegner; kontrolciffer og validering er egen kode i `src/lib/barcode.ts`; Code 39 laver små bogstaver om til store; PNG eksporteres i 4× | Testbar logik uden DOM; Code 39 kender kun store bogstaver |
| 2026-10-24 | Dansk h1 på QR-siden: "Gratis QR-kode generator med logo – Evigheds-QR" | Søgeordene først (besked 004) |
| 2026-10-24 | **LokalKit er sat på pause efter fase 2.** Besked 005 sendes ikke, domæne købes ikke | lokalkit.com er taget af et næsten identisk produkt (registreret sep. 2026); markedet for gratis lokale værktøjer er mættet af AI-byggede kopisider og værktøjsfabrikker (fx Teamz Lab med 1.400+ værktøjer); den danske SMV-retning er dækket (Dinero/Billy, Jobindex, QRCode Tiger m.fl.) |
| 2026-10-24 | Nye idéer undersøges for konkurrenter, priser og klager *før* der bygges; krav: skal kunne køre uden løbende kundeservice ved siden af fuldtidsjob | Lære fra LokalKit |
| 2026-10-25 | **Pausen ophæves: LokalKit bygges færdigt** efter `CLAUDE.md`, spec og roadmap. Erstatter pause-linjen fra 2026-10-24 | Jakob: de fleste "gratis" konkurrenter er abonnementsfælder (QR-koder der deaktiveres, låste downloads, popups, upload af filer); LokalKit skal være det ærlige, lokale alternativ med reelle garantier (scan-tjek) og Pro som engangskøb. `lokalkit.dk` er ledigt, dansk konkurrence er lav, hosting koster 0 kr., og kernen er færdig og testet |
| 2026-10-25 | Forventet domæne: `lokalkit.dk` (Jakob køber; pladsholder bruges indtil da) | lokalkit.com er taget |
| 2026-10-25 | Besked 005 erstattes af 006, som også tilføjer fokus-lås (modal) i mobilmenuen i stedet for "luk ved fokus ud" | 005 blev aldrig sendt; en fuldskærmsmenu bør opføre sig som en modal |
| 2026-10-25 | Rettelse til linjen ovenfor: Jakobs besked 006 gælder, og den siger "udfør 005". Claude Codes udkast til en lang 006 er slettet. Mobilmenuen har fået fokus-lås (modal), som Jakob bad om | Én gældende instruktion |
| 2026-10-25 | Stregkoder får ikke scan-tjek nu; i stedet en tydelig "Gyldigt kontrolciffer"-status for EAN/UPC | `@zxing/library` er for stor til gevinsten; kontrolciffer og validering er unit-testet, og JsBarcode tegner deterministisk |
| 2026-10-25 | Trin 2 i scan-tjekket beholdes uændret til efter Jakobs telefontest | "Svær at læse" er kun en advarsel og blokerer ikke eksport |
| 2026-10-25 | Inverteret QR (lys kode på mørk baggrund) får højst "svær at læse", aldrig grønt flueben | jsQR læser den, men mange telefonscannere gør ikke |
| 2026-10-25 | Eksport og kopiering tager altid koden på skærmen: er formularen ændret siden sidste tjek, tjekkes den først; ændres den under eksporten, hentes intet | Brugeren må aldrig få en gammel kode |
| 2026-10-25 | vCard-eksemplet ryddes ved første ændring (og med "Ryd eksempel"); kun værdier, der stadig er eksemplets, ryddes | Eksemplets data må ikke ende i brugerens kort; autofyld bevares |
| 2026-10-25 | hreflang x-default = engelsk udgave af samme side; kun forsiderne peger på `/` | Besked 005 |
| 2026-10-25 | Uploadede SVG-logoer tegnes om til PNG (1024 px) | Brugerens rå SVG følger aldrig med i eksporten |
| 2026-10-25 | Navneskift i koden til NoCloudKit gennemført (site.ts, sprogfiler, manifest, PDF, tests, package.json); `docs/`-historik og mappenavn uændret | Besked 007; undgå forveksling med lokalkit.com |
| 2026-10-25 | SVG-logoer renses med DOMPurify (SVG-profil) + egen gennemgang i `src/lib/svg-sanitize.ts` og forbliver vektor; erstatter rasteriseringen fra 005 | Besked 007. DOMPurify "(MPL-2.0 OR Apache-2.0)" bruges under Apache-2.0 |
| 2026-10-25 | vCard: knappen hedder "Ryd alle felter", er altid synlig og tømmer alt; automatisk rydning af eksemplet bevares | Besked 007 |
| 2026-10-25 | Gennemsigtig baggrund: PNG/SVG gennemsigtige, PDF altid hvid; scan-, kontrast- og filtjek sker på hvidt | En gennemsigtig kode skal stå på lys baggrund for at kunne scannes |
| 2026-10-25 | "Husk mit design" gemmer farver, former og gennemsigtighed (ikke logo) i `localStorage` (`nocloudkit:qr-design`), fælles for QR og vCard; kun efter aktivt valg | Besked 007; logoet er brugerens fil og gemmes ikke |
| 2026-10-25 | Stregkode-PDF i ægte målestok: 0,33 mm modul, GS1-stillezoner, 80–200 %; EAN-13's første ciffer tegnes selv, fordi jsbarcode reserverer 12 i stedet for 11 moduler | Målt bredde skal passe (37,29 mm ved 100 %) |
| 2026-10-25 | Menupanel og dropdown skjules eksplicit, når `<details>` er lukket, og alle sider testes for vandret rulning | Chromium lagde et lukket, fast placeret panel ud, så siden kunne rulles vandret på mobil |
| 2026-10-25 | "Husk indstillinger" for stregkoder med egen nøgle `nocloudkit:barcode-design`: format, højde, stregbredde, forstørrelse og tekst – ikke indholdet | Besked 008 |
| 2026-10-25 | Favicon-pakke: ICO- og ZIP-skriver er egen kode (ZIP "stored" uden komprimering, PNG'er er allerede komprimerede); apple-touch og maskable får altid fuld baggrund | Ingen tung afhængighed; iOS og maskable må ikke være gennemsigtige |
| 2026-10-25 | CSV: telefon-normalisering er egen dansk regel (+45 + 8 cifre; udenlandske med + beholdes) i stedet for libphonenumber-js | Lille, fuldt testbar og dækker behovet; spar ~80 KB |
| 2026-10-25 | CSV: separatoren gættes med egen funktion (konsistent antal pr. linje; ved uafgjort semikolon) | papaparse gættede komma ved små semikolon-filer |
| 2026-10-25 | CSV: CVR kun formatkontrol (8 cifre), ingen kontrolciffer-regel | Kunne ikke bekræftes fra en officiel kilde (besked 008) |
| 2026-10-25 | CSV: Excel-eksporten skriver værdier som `+45…` og `0…` som `="…"`, så Excel ikke fjerner + og foranstillede nuller; standard-CSV er uændret | Telefonnumre og postnumre som 0800 skal overleve åbning i Excel |
| 2026-10-25 | Postnumre: Klimadatastyrelsens DAGI-data (CC BY 4.0, kommerciel brug tilladt mod kreditering) bruges, men listen er tom, til Jakob har hentet den officielle fil; tjekket er skjult imens | DAWA er lukket (HTTP 410); Datafordeleren kræver konto/nøgle |
| 2026-10-25 | Playwright: `mobile`-indstilling pr. projekt (`e2e/fixtures.ts`) i stedet for `isMobile`; Firefox desktop + 390 px viewport tilføjet | `isMobile` virker ikke i Firefox |
| 2026-10-25 | Versionsstyring med git (branch `main`); én commit pr. afsluttet besked/fase med kort dansk besked; ingen hemmeligheder i repoet (`.env*`, nøgler ignoreres) | Besked 009: fortrydelse og backup |
| 2026-10-25 | CI i GitHub Actions på Linux (privat repo) kører typecheck, unit-tests, build og e2e i alle 6 projekter inkl. Firefox; HTML-rapport som artefakt ved fejl | Firefox kan ikke starte på udviklingsmaskinen |
| 2026-10-25 | Postnummertjekket er ikke en del af lanceringen; forbliver skjult, importscriptet bevares | Besked 009 |
| 2026-10-25 | Playwright: Firefox-projekterne kører kun, når `CI` er sat eller `FIREFOX=1`; lokalt kører de 4 Chromium/WebKit-projekter | Besked 010; Firefox kan ikke starte på udviklingsmaskinen |
| 2026-10-25 | Alle værktøjer nulstiller deres felter til HTML-standard ved opstart (`resetFields` i `src/lib/browser.ts`), før gemte indstillinger lægges på; felter uden for `<form autocomplete="off">` har selv `autocomplete="off"` | Besked 012: Firefox genskabte farver ved genindlæsning, så "Husk mit design" så ud til ikke at være slået fra |
| 2026-10-25 | vCard-felterne beholder deres autofyld-tokens (`given-name`, `email` osv.) i stedet for `autocomplete="off"`; genskabte værdier overskrives af nulstillingen ved opstart | Autofyld blev bevaret i besked 005; nulstillingen dækker det, besked 012 vil undgå |
| 2026-10-25 | 60.000-rækkers-testen måler det længste hul mellem billeder fra filens `change` (skal være under halvdelen af behandlingstiden, mindst 250 ms) i stedet for antal billeder | Antallet afhang af runnerens hastighed; Playwrights `setInputFiles` blokerer selv siden op til 0,6 s, før filen når siden. En frossen side fanges stadig (afprøvet med 600 ms blokering) |
| 2026-10-25 | Licenstjekket fejler CI ved licenser uden for MIT/Apache-2.0/BSD/ISC; godkendte byggeværktøjer står med begrundelse i `scripts/check-licenses.mjs`; alt, der kan nås fra browser-afhængighederne, skal altid være tilladt | Besked 011, punkt 2 |
| 2026-10-25 | sharps platformspakker (libvips, LGPL-3.0-or-later) undtages for alle platforme, også Linux i CI; tjekket fejler, hvis `passthroughImageService()` forsvinder fra `astro.config.ts` | Samme godkendelse som `@img/sharp-win32-x64` (2026-10-24); sharp bruges ikke |
| 2026-10-25 | CI kører kun ved push til `main` og manuelt, springer commits over, der kun rører `docs/**`, `*.md` og `gemini-pakke/**`, afbryder ældre kørsler og cacher Playwright-browserne | Besked 012: ca. 38 min pr. kørsel |
| 2026-10-25 | Et klik på en aktiv eksportknap giver altid en download eller en synlig besked. QR-studiets knapper bevarer deres tilstand under et nyt scan-tjek, og et klik venter på tjekket og henter den nye kode; ændres koden under selve eksporten, vises "Koden blev ændret … Klik igen" (ingen automatisk ny eksport) | Besked 013: to gange forsvandt et klik på en knap, der netop blev slået fra. At vente og vise en besked er enklest at gøre korrekt; en automatisk ny eksport kunne løbe i ring, mens brugeren skriver |
| 2026-10-25 | QR-status har `data-settled`, der kun er "true", når status gælder koden på skærmen; alle e2e-læsninger af QR-status går gennem `settled`/`expectState` i `e2e/helpers.ts` | Statusteksten står uændret i pausen efter et tastetryk; tests læste en forældet "verificeret" |
| 2026-10-25 | sharp/libvips-undtagelsen og vCard-autofyld er godkendt af Jakob | Besked 013, svar på rapport 012 |
| 2026-10-25 | CSV-knapperne hedder "Hent til dansk Excel" og "Hent som standard-CSV" (uden parentes) med én forklarende linje under hver | Besked 009/010; linjen erstatter parentesen |
| 2026-10-25 | E-mailsignatur: 3 skabeloner (klassisk, kompakt uden logo, moderne), kun tabeller med `tbody`, inline-styles og a/span/strong/img; skrift Arial; logo kun fra https-URL; sociale links som tekstlinks (ingen ikoner) | Besked 009/010; tekstlinks er det mest pålidelige og kræver ingen billeder fra tredjeparter |
| 2026-10-25 | Signaturen bygges med det samme ved hver ændring (ingen pause), så knapperne altid kopierer det, skærmen viser | Samme krav som besked 013: intet klik må give en gammel signatur |
| 2026-10-25 | "Kopiér signatur" bruger ClipboardItem med text/html og text/plain; uden den markeres forhåndsvisningen og kopieres med execCommand, og fejler det, vises en besked med Ctrl+C-vejledning | Besked 009: aldrig stille fejl |
| 2026-10-25 | Alle signaturfelter har `autocomplete="off"` (ingen autofyld-tokens) og nulstilles ved opstart; "Husk mit design" (`nocloudkit:signature-design`) gemmer kun skabelon, farve og skriftstørrelse | Besked 013 og 010 |
| 2026-10-25 | Logoet tjekkes ved at indlæse det i browseren; fejler det, vises en advarsel. Ingen anden netværkstrafik | Besked 009: advar, hvis billedet ikke kan indlæses |
| 2026-10-26 | Hosting: `public/_headers` sætter `X-Robots-Tag: noindex` på `*.pages.dev` og forhåndsvisninger; ingen andre headere før CSP er testet og godkendt; `.node-version` 24 som CI | Besked 014: testadressen må aldrig indekseres |
| 2026-10-26 | Domænet står kun i `src/config/site.ts` (`url` og `email`); unit-test af kilden og e2e-test af `dist/` håndhæver det. Primært domæne (.dk/.com) er ikke besluttet | Besked 014/015: domæneskift = én ændring |
| 2026-10-26 | `sitemap.xml` (med hreflang) og `robots.txt` (tillad alt) er Astro-endpoints bygget af `routes.ts` og `SITE.url`; ingen sitemap-afhængighed | Besked 014; samme hreflang som i `<head>`, testet mod siderne |
| 2026-10-26 | Delingsbilleder 1200×630 pr. værktøj og sprog laves med Playwright (`scripts/make-og.mjs`) og committes; de ligger ikke i offline-cachen (`globIgnores: og/**`) | Ingen billedbibliotek (sharp er LGPL); sparer ca. 600 KB i offline-cachen |
| 2026-10-26 | QR-scan-tjekket og afkodningen ved eksport kører i en Web Worker (`src/lib/qr/scan-worker.ts`); fallback til hovedtråden, hvis workeren ikke kan startes eller dør | Mobil Lighthouse Performance på QR/vCard steg fra 79–87 til 99–100 (TBT 950 → 70 ms) |
| 2026-10-26 | Signatur → vCard: felterne overføres via `sessionStorage` (`nocloudkit:handoff-vcard`, slettes ved læsning) og navigation i samme fane; en markør uden persondata i `window.name` gør, at vCard viser en besked, hvis lageret er blokeret. Intet i URL'en | Besked 015. Adressen deles kun i gade/postnr./by, når "…, 1234 By" kan genkendes |
| 2026-10-26 | Mørk forhåndsvisning af signaturen (#202124) ændrer kun forhåndsvisningen; advarsel ved accentfarve med kontrast under 3:1 mod den mørke baggrund. Valget gemmes ikke | Besked 015 |
| 2026-10-26 | `npm run lighthouse` måler lokalt med Lighthouse 13.5.0, der installeres i en temp-mappe uden for repoet og ikke står i `package.json`, fordi den trækker axe-core (MPL-2.0) med. Kører ikke i CI | Licensreglen; kræver Jakobs svar (rapport 5A) |
| 2026-10-26 | CI i Playwright-containeren laves ikke | Besked 015: opsætningen tager kun ca. 1 min |
| 2026-10-26 | Lighthouse (med axe-core, MPL-2.0) må bruges som lokalt måleværktøj via `npm run lighthouse`, installeret uden for repoet og ikke i `package.json` | Jakob godkendte; det ender aldrig i sitet |
| 2026-10-26 | CSP og sikkerhedsheadere slås til med det samme (ingen Report-Only): `scripts/csp.mjs` hasher inline-scripts/-styles efter hvert `astro build` og skriver `/*`-reglen i `dist/_headers`; noindex-reglerne står uændret | Besked 016: Report-Only kræver et endpoint (backend) |
| 2026-10-26 | Hele e2e-suiten kører med CSP håndhævet via `e2e/serve.mjs` (sender `dist/_headers` som Cloudflare), og `cspGuard` i `e2e/fixtures.ts` får enhver test til at fejle ved en overtrædelse | Besked 016 |
| 2026-10-26 | `upgrade-insecure-requests` er udeladt af politikken | Alt hentes fra samme oprindelse eller https; direktivet ville kunne opgradere http://localhost i tests |
| 2026-10-26 | 404.html er taget ud af offline-cachen | Blev til adressen "404/", som en statisk server svarer 404 på, så service workeren kunne ikke installeres (fundet med den nye testserver) |
| 2026-10-26 | qr-code-styling får `saveAsBlob: false` | Logoet er allerede en data:-URL; true hentede den igen og krævede `connect-src data:` |
| 2026-10-26 | SVG-uploads får on*-attributter fjernet tekstuelt før DOMPurify | Chromium tjekker et SVG-onload mod CSP under inert parsing (køres ikke, men logges); DOMPurify er stadig den egentlige rensning |
| 2026-10-26 | OIOUBL/e-faktura er ikke med i v2; fakturaen er en PDF med felterne fra momsbekendtgørelsens § 58, stk. 1 | Jakob, besked 016 |
| 2026-10-26 | Faktura gratis: alle felter, logo, accentfarve, 2 skabeloner, tilbud → faktura, JSON-backup, ubegrænset PDF uden vandmærke, op til 3 gemte kunder og 5 gemte produkter. Pro (engangskøb): ubegrænset gemte, ekstra skabeloner, CSV-oversigt over udstedte fakturaer + suitens øvrige Pro | Jakob, besked 016; erstatter forslaget 5/10 i v2-spec'en |
| 2026-10-26 | Pro-grænsen bygges bag ét tjek (`isPro()` i `src/lib/pro.ts`, false indtil V2 fase 4); den håndhæves lokalt og kan omgås – ingen kopibeskyttelse; data slettes aldrig pga. grænsen | Jakob, besked 016 |
| 2026-10-26 | Primært domæne bliver `https://nocloudkit.com` (/da/ og /en/); `nocloudkit.dk` viderestilles permanent med bevaret sti (`/` → `/da/`); `SITE.url` forbliver pladsholderen, til købet er bekræftet | Jakob, besked 016 (til 5B) |
