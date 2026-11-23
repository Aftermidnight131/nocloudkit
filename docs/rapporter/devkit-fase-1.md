# Rapport – DevKit fase D1 (besked 024)

**Dato:** 2026-11-23 · Commits: CI-rettelse 0e0c2f3, "Gå til resultatet" (0bae496), ITF-14/SVG-note (72e21fd), "DevKit D1: JSON, Base64 og JWT".

## CI
- #23 (a26e3e3) rød: 9 fejl kun på CI (Linux-skrifter, Firefox-paste, WebKit-tidsmåling) → rettet i 0e0c2f3.
- #24 (0e0c2f3) **grøn**. Docs-commits starter ingen kørsel.
- D1: #25 rød (2 Firefox-kapløb i ældre tests), #26 (3f679cd) grøn – se nederst.

## Svar fra 024
- "Gå til resultatet ↓" under første felt i QR, vCard og stregkoder; vises under 832 px (værktøjernes eget skift til én kolonne – ikke 900 px, se BESLUTNINGER).
- ITF-14: 50 / 62,5 / 75 / 100 %. Note ved SVG-knappen om skrifttypen.
- "Opdeling i A4-sider i forhåndsvisningen" står under åbne tekniske punkter i STATUS.

## DevKit D1
- **Suite:** `/da/udviklervaerktoejer/`, `/en/developer-tools/`; JSON, Base64 og JWT færdige; hash, UUID og Unix-tid registreret som ikke færdige (vises ingen steder). Mærke: "Det, du indsætter, forlader ikke din browser og gemmes ikke"; OG-billeder til de tre.
- **Fælles:** editor med linjenumre (kun synlige tegnes), Indsæt, Vælg fil/træk ind, Kopiér, Hent, Ctrl+Enter, eksempel der ryddes ved første ændring (`src/components/devkit/`, `src/lib/devkit/editor.ts`). Én Web Worker for JSON og Base64; over 2 MB vises indhold som fil-chip/forkortet resultat. "Ryd alt" tømmer felter, resultater og udklipsholderen (hvis der er kopieret herfra); felter tømmes ved `pagehide`/tilbage-cache. Kun indstillinger i localStorage.
- **JSON** (`src/lib/devkit/json.ts`): egen parser uden rekursion → samme linje/kolonne/forklaring i alle browsere; 2/4/tab, minificér, rekursiv sortering, store tal (> 2^53) advares og bevares, "Ret automatisk" for efterstillede kommaer, enkelt-anførselstegn og kommentarer med besked om ændringerne, trævisning op til 5 MB. Gæt: JSON i tekststreng, Base64-JSON, JWT (link til dekoderen) – kan fravælges.
- **Base64** (`base64.ts`): UTF-8, Base64URL, 76-tegns linjer, data-URI, fil ↔ Base64 med gættet filtype og billedforhåndsvisning; retning gættes; fejl med linje/kolonne.
- **JWT** (`jwt.ts`): finder tokenet (rå, Bearer, JSON-svar, tekst), header/payload, exp/iat/nbf i dansk tid (CET/CEST), UTC og relativt; live-status ("Gyldig – udløber om 42 min."). Verifikation med WebCrypto (HS/RS/PS/ES, EdDSA; PEM, RSA PUBLIC KEY, certifikat, JWK, JWKS). `alg: none`/ingen signatur er usikre og verificeres aldrig; advarsel om e-mail, CPR-lignende tal m.m.
- **Tekster:** lækagen (watchTowr, nov. 2025) med links til BleepingComputer og watchTowr; der står, at **indholdet** aldrig sendes.

## Tests
- Vitest 239/239 (nye: devkit-json, -base64, -jwt inkl. WebCrypto-vektorer og certifikat). `astro check` 0 fejl.
- `e2e/devkit.spec.ts` (19 pr. projekt): fejlposition, ret automatisk, sortering, træ, gæt, 50 MB JSON og 50 MB Base64 uden frys, UTF-8, filer, JWT-status live (Playwright-ur), verifikation, **ingen forespørgsler under brug** og intet i localStorage/sessionStorage/cookies/IndexedDB, "Ryd alt" med udklipsholder, tom side efter tilbage.
- Hele suiten: 1.354 ✓, 79 sprunget over; 7 fejl: menu-testen (reel – ikke-byggede værktøjer har ingen tekster; rettet) og 5 forbigående WebKit/belastningsfejl – alle 7 bestod ved genkørsel. Firefox kun i CI.

## Åbne spørgsmål
1. Sortering af nøgler i en 50 MB-fil tager ca. 15–20 s (Worker, siden fryser ikke); formatering uden sortering ca. 3 s. OK?
2. JWT-eksemplet signeres ved sidevisning med "demo-hemmelighed" – OK, eller et fast token?
3. Tekster og FAQ er skrevet nu (da/en); D2 kan finpudse dem.

## CI for D1
- #25 (5dd7dd8, D1) **rød**: 2 fejl kun i Firefox, begge i ældre tests (vCard "Del kortet", faktura uden moms) – kapløb under gentegning; alle DevKit-tests grønne, også i Firefox.
- #26 (3f679cd, "CI: robuste Firefox-tests …") **grøn** og dækker alle commits til og med D1.
