# Rapport – DevKit fase D2 (besked 025)

**Dato:** 2026-11-23 · Commits: 21e76c1 (fremskridt/Annullér, JWT-eksempel), acef569 (CI-rettelse), "DevKit D2: hash, UUID og Unix-tid".

## Svar fra 025
- **Fremskridt og Annullér:** Worker-opgaver over ca. 1 s viser fase, procent og tid; sortering skriver "Store filer kan tage op til ca. 20 sekunder". Annullér stopper Workeren og fjerner det halve resultat (`src/lib/devkit/progress.ts`). Gælder JSON, Base64 og hash.
- **JWT-eksempel:** står som eksempel, "demo-hemmelighed" er udfyldt og verifikationen grøn fra start; første ændring rydder token, hemmelighed og resultat. Signeres nu synkront med vores egen HMAC (ingen ventetid, mindre layoutskift).

## D2
- **Hash** (`/da/hash-generator/`): MD5, SHA-1, SHA-256/384/512 og HMAC af tekst og filer; hex/HEX/Base64; "Sammenlign med forventet hash" (hex, Base64, `sha256:`-præfiks, `sha256sum`-linje) med grøn/rød og hint, hvis længden passer til en fravalgt algoritme. Filer læses i bidder på 4 MB i Workeren.
- **Licenstjek:** `hash-wasm` har `license = 'MIT'`, men bruges **ikke**: den kompilerer WebAssembly, og det kræver `'wasm-unsafe-eval'` i CSP. I stedet egne trinvise implementeringer (`src/lib/devkit/hash.ts`, konstanter beregnet med BigInt i `sha-constants.ts`); 88–165 MB/s for SHA-256/MD5, 46 MB/s for SHA-512. Ingen nye afhængigheder.
- **UUID/ULID** (`/da/uuid-generator/`): v4, v7 (12-bit tæller, RFC 9562) og ULID, 1–10.000, store/små bogstaver, med/uden bindestreger; "Undersøg" viser version, variant og tidspunkt (v1, v6, v7, ULID), nil og max.
- **Unix-tid** (`/da/unix-timestamp/`): "Lige nu" live; gæt af s/ms/µs/ns eller dato (ISO 8601, dansk dag-først, HTTP-dato) med valgfri enhed; dansk tid, UTC, valgfri tidszone, relativ, ISO og Unix; sommertidsspring = fejl, dobbelt time = note; 2038-advarsel; dato → tidsstempel.
- **Tekster:** alle 6 DevKit-værktøjer gennemskrevet på dansk og engelsk (lead, noter, trin, 4 FAQ hver); suite-teksten nævner alle 6.
- **OG-billeder** for de 3 nye, **sitemap** (automatisk), **"Se også"** (`src/config/related.ts`): JWT ↔ Base64 ↔ JSON, hash ↔ Base64/UUID, UUID ↔ Unix-tid, favicon → Base64, CSV-renser → JSON.

## Lighthouse (`npm run lighthouse`, performance / a11y / best practices / SEO)
| Side | Mobil da | Mobil en | Desktop da | Desktop en |
| --- | --- | --- | --- | --- |
| JSON | 96/100/100/100 | 100/100/100/100 | 100 ×4 | 100 ×4 |
| Base64 | 100 ×4 | 100 ×4 | 100 ×4 | 100 ×4 |
| JWT | 93/100/100/100 | 97/100/100/100 | 100 ×4 | 100 ×4 |
| Hash | 100 ×4 | 100 ×4 | 100 ×4 | 100 ×4 |
| UUID | 100 ×4 | 100 ×4 | 100 ×4 | 100 ×4 |
| Unix-tid | 98/100/100/100 | 100 ×4 | 100 ×4 | 100 ×4 |
| Suite-side | 100 ×4 | 100 ×4 | 100 ×4 | 100 ×4 |

Mobil-performance svinger på udviklingsmaskinen (en tidligere kørsel gav JWT 79–87 og Base64 desktop/en 63 – kørt igen: over 90). Scriptet viser nu også LCP og CLS.

## Tests
- Vitest 257/257 (nye: devkit-hash inkl. RFC 4231 og Node-sammenligning, devkit-uuid med RFC 9562-vektorer, devkit-time med sommertid/2038).
- Nye e2e: hash (alle algoritmer, formater, HMAC, sammenligning, 80 MB fil uden frys), UUID (10.000 unikke, v7/ULID stigende, undersøg), Unix-tid (gæt, enhed, sommertid, 2038, tidszone, dato → tidsstempel), krydslinks. "Ingen forespørgsler" og "intet gemt" gælder nu alle 6 værktøjer.
- Hele suiten: 1.450 ✓, 79 sprunget over, 3 fejl (vCard-status, WebKit "browser closed", WebKit 100-linjers tidsmåling) – alle bestod ved genkørsel.

## CI
- #27 (21e76c1) **rød**: fremskridtstesten (sorteringen blev færdig før 1 s på CI) og et kapløb med det asynkrone JWT-eksempel i Firefox → acef569 (testen viser fremskridt med det samme) og synkront eksempel i D2-commit'en.
- D2: #28 (1530d52) grøn – se nederst.

## Åbne spørgsmål
1. Alle fem hash-algoritmer er valgt som standard; en fil på 1 GB tager så ca. 30 s. Skal kun SHA-256 være valgt som standard?
2. Unix-tid: tal under 10^11 læses som sekunder – millisekund-tidsstempler fra før marts 1973 skal vælges manuelt. OK?

## CI for D2
- #28 (1530d52, D2 – dækker også 21e76c1 og acef569) **grøn**.
