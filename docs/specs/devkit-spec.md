# DevKit – første version (6 værktøjer)

Suite nr. 3 på NoCloudKit. Målgruppe: udviklere, it-driftsfolk, sikkerhedsfolk og studerende. Indtægt: annoncer senere; ingen Pro. Baggrund: `docs/PWA-portefolje-2027.md`, Suite 11, og `docs/SUITER.md`.

Samme regler som de andre suiter: én fase ad gangen, stop ved hvert STOP, rapport i `docs/rapporter/devkit-fase-<N>.md`, STATUS og BESLUTNINGER, kun MIT/Apache-2.0/BSD/ISC, CSP gælder (ret koden, ikke politikken).

## Konkurrenter og vores vinkel (undersøgt 2026-10-26)
- **jsonformatter.org og codebeautify.org** (store, annoncetunge, server-baserede): i november 2025 viste watchTowr, at deres "Gem"-funktion havde lagt over 80.000 indsatte tekster (over 5 GB, op til fem års data) frit tilgængeligt via en ubeskyttet "Recent Links"-side – med adgangskoder, cloud-nøgler, private nøgler, tokens og persondata fra banker, myndigheder og sikkerhedsfirmaer. Plantede testnøgler blev forsøgt brugt inden for 48 timer. Kilde: BleepingComputer, 25.11.2025.
- **jwt.io m.fl.:** udviklere advares bredt mod at indsætte rigtige tokens i online-dekodere.
- **IT-Tools (corentinth/it-tools, ~30.000 GitHub-stjerner) og CyberChef:** gratis og kører i browseren. De er stærke konkurrenter på funktioner. IT-Tools er GPL-3.0, så **intet af dens kode må kopieres eller bruges som skabelon**.

**Vores vinkel:** intet forlader browseren, og der findes **ingen gem- eller del-funktion** overhovedet – det er en bevidst egenskab, ikke en mangel. Hvert værktøj har sin egen side med forklaring, eksempler og FAQ, virker offline og har ingen annoncestøj i arbejdsfeltet. Vi lover ikke flere funktioner end konkurrenterne; vi lover, at hemmeligheder ikke ender på en server.

**Ærlig forventning:** kategorien er mættet og gratis. Suiten er billig at bygge og skal give trafik og tillid (og passer til NWS' profil), ikke salg.

## Navn og URL'er
Visningsnavn **DevKit**. Suite-side: `/da/udviklervaerktoejer/` og `/en/developer-tools/`. Udviklere søger på engelsk, også i Danmark, så værktøjernes slugs er de engelske søgeord (siderne er stadig på dansk under `/da/`):

| # | Værktøj | da | en |
| --- | --- | --- | --- |
| 1 | JSON-formatering og validering | `json-formatter` | `json-formatter` |
| 2 | Base64 | `base64` | `base64-encode-decode` |
| 3 | JWT-dekoder | `jwt-decoder` | `jwt-decoder` |
| 4 | Hash-generator | `hash-generator` | `hash-generator` |
| 5 | UUID/ULID-generator | `uuid-generator` | `uuid-generator` |
| 6 | Unix-tidsstempel | `unix-timestamp` | `unix-timestamp-converter` |

Ingen kollision med eksisterende slugs.

## Fælles for suiten
- **Intet gemmes, intet deles:** inddata ligger kun i hukommelsen. Ingen del-links, ingen `localStorage` af inddata (kun indstillinger som indrykning). Mærke på hver side: "Det, du indsætter, forlader ikke din browser og gemmes ikke".
- **Brug lækagen i teksterne, præcist formuleret:** i introen og FAQ på JSON- og JWT-siden, fx: "Online-formattere med gem- og del-knapper har lækket tusindvis af API-nøgler og tokens (watchTowr, nov. 2025 – link til kilden). DevKit har ingen gem-funktion, og det, du indsætter, sendes aldrig nogen steder." Påstanden skal være sand: sitet har stadig cookiefri statistik og service worker-opdateringer, så skriv ikke "intet netværkskald" om hele siden – skriv, at **indholdet** aldrig sendes, og bevis det med en test. Konkurrenter nævnes ikke ved navn i overskrifter.
- **"Ryd alt"-knap** i alle værktøjer: tømmer felter og resultater og, hvis brugeren har kopieret et resultat herfra, også udklipsholderen (kræver et klik – browsere tillader ikke at rydde udklipsholderen automatisk, når fanen lukkes, så det lover vi ikke). Felterne ryddes ved `pagehide`, så en side, der gendannes fra browserens tilbage-cache, er tom. Siden siger, at indholdet forsvinder, når fanen lukkes.
- **Auto-genkendelse:** værktøjerne gætter selv inddata (Base64 eller almindelig tekst, sekunder/millisekunder/mikrosekunder/ISO-dato, JWT i et JSON-felt osv.) og viser, hvad de gættede, med mulighed for at vælge om.
- **Editor:** almindelig `textarea` med linjenumre og monospace i første version (ingen tung editor). Indsæt, upload af fil, kopiér og download. Ctrl+Enter kører.
- **Store inddata:** op til mindst 50 MB i JSON og Base64 uden at siden fryser (Web Worker, som scan-tjekket).
- **Fejl** vises med linje, kolonne og et uddrag, ens i alle browsere.
- Sidestruktur, FAQ, "Sådan gør du", JSON-LD (`DeveloperApplication`), OG-billeder, sitemap og Lighthouse ≥ 90 som de andre suiter. Eksempel ved første visning, som ryddes ved første ændring.

## 1. JSON-formatering og validering
- Formatér (2/4 mellemrum eller tab), minificér, sortér nøgler (valgfrit, rekursivt), validér.
- Fejlbesked med linje, kolonne og forklaring på almindelige fejl (efterstillet komma, enkelt-anførselstegn, kommentarer). Valgfri "ret automatisk" for netop de tre, med tydelig besked om hvad der blev ændret.
- Trævisning (fold ud/ind) for filer op til fx 5 MB; større filer kun som tekst.
- Store tal: advar, når et tal mister præcision i JavaScript (> 2^53), og bevar det oprindelige tal i output.
- Tests: gyldig/ugyldig JSON, fejlposition i alle browsere, 50 MB uden frys, store tal, unicode og escapes, sortering.

## 2. Base64
- Tekst ↔ Base64 med korrekt UTF-8 (æøå, emoji), Base64URL, med/uden linjeskift. Retningen gættes automatisk (ser inddata ud som gyldig Base64, afkodes den), men kan vælges.
- Fil → Base64 og data-URI; Base64 → fil (download, filtype gættes, billedforhåndsvisning).
- Tests: UTF-8 rundtur, Base64URL, ugyldige tegn giver fejl med position, store filer i Worker.

## 3. JWT-dekoder
- Dekod header og payload (formateret JSON), og vis `exp`, `iat`, `nbf` som læsbar dato i dansk tid (CET/CEST), UTC og relativ tid. Et tydeligt mærke, der opdateres live: "Gyldig – udløber om 42 min.", "Udløbet for 3 dage siden" eller "Endnu ikke gyldig".
- Valgfri verifikation lokalt med WebCrypto: HS256/384/512 med hemmelighed, RS256/PS256/ES256 m.fl. med offentlig nøgle (PEM eller JWK). `alg: none` og manglende signatur vises som usikre og verificeres aldrig som gyldige.
- Advarsel ved følsomme felter (fx e-mail, CPR-lignende tal) i payload: "tokens kan læses af alle – de er ikke krypterede".
- Tests: gyldige/ugyldige tokens, alle algoritmer, `none`, udløb, nøgleformater, og ingen netværkskald (testen fejler ved enhver request under brug).

## 4. Hash-generator
- Tekst og filer: SHA-1, SHA-256, SHA-384, SHA-512 (WebCrypto) og MD5 (lille MIT-bibliotek eller egen kode; markeret "ikke sikker – kun til checksummer"). HMAC med nøgle.
- Store filer hashes i bidder uden at hele filen ligger i hukommelsen (fx `hash-wasm`, MIT – licenstjek), med fremskridtsvisning.
- "Sammenlign med forventet hash" (checksum-tjek af downloads) med tydeligt grønt/rødt.
- Output hex (små/store bogstaver) og Base64.
- Tests: kendte testvektorer for alle algoritmer, HMAC-vektorer (RFC 4231), stor fil uden at løbe tør for hukommelse (eller dokumenteret grænse), sammenligning.

## 5. UUID/ULID-generator
- UUID v4 (`crypto.randomUUID`), UUID v7 (tidsordnet) og ULID; 1–10.000 ad gangen; store/små bogstaver, med/uden bindestreger, kopiér og download.
- "Undersøg": indsæt en UUID/ULID og se version, variant og evt. tidspunkt.
- Tests: format og version, v7/ULID stiger monotont, unikhed i store mængder, undersøg-funktionen.

## 6. Unix-tidsstempel
- Nu (opdateres live). Indsæt hvad som helst – sekunder (1730000000), millisekunder, mikrosekunder eller en ISO-dato – og værktøjet genkender det selv og viser dansk tid (CET/CEST), UTC, valgfri tidszone (`Intl`) og relativ tid ("for 2 timer siden").
- Dato → tidsstempel. Dansk og engelsk datoformat.
- Tests: kendte værdier, sommertid (Europe/Copenhagen), negative tidsstempler, år 2038, millisekund-gæt.

## Faser og stop
- **D1:** suite-registrering, fælles editor og Worker, JSON, Base64, JWT. **STOP.**
- **D2:** hash, UUID/ULID, Unix-tidsstempel, tekster/FAQ (da og en), OG-billeder, sitemap, Lighthouse ≥ 90, CI grøn. **STOP.**

## Senere
Regex-tester, URL-kodning og query-parser, tekst-sammenligner, JSON ↔ CSV/YAML (licenstjek js-yaml), cron-forklarer (licenstjek cronstrue), farvekonverter, SQL-formatering (licenstjek sql-formatter), password-generator, certifikat-læser (PEM).
