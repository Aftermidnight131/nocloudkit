# V2 fase 1 – Faktura og tilbud (+ besked 016, punkt 0: CSP)

**Status:** bygget og testet i Chromium og WebKit (Firefox kun i CI). Venter på "fortsæt" til V2 fase 2.
**Lokalt:** typecheck 0 fejl, Vitest 132/132, Playwright 652 ✓ + invoice-suiten 180/180 i tre gentagelser efter den sidste rettelse. Licenstjek OK.
**Commits:** `e82ea1c` "Sikkerhed: CSP og sikkerhedsheadere" (inkl. besked 016) · "V2 fase 1: faktura og tilbud".

## 0. CSP (håndhævet, ingen Report-Only)
- `scripts/csp.mjs` kører efter hvert `astro build` og skriver CSP (hash af 4 inline-scripts og 5 inline-styles), `X-Content-Type-Options`, `Referrer-Policy` og `Permissions-Policy` i `dist/_headers` for `/*`. Noindex-reglerne står uændret øverst. Længste linje er 866 tegn (Cloudflares grænse er 2000).
- `e2e/serve.mjs` sender `dist/_headers` som Cloudflare, så **hele e2e-suiten kører med CSP håndhævet**. `cspGuard` (`e2e/fixtures.ts`) får enhver test til at fejle ved en overtrædelse. Det er afprøvet med et inline-script uden hash.
- Fundet og rettet i koden (ikke i politikken):
  - **Service workeren kunne ikke installeres** på en rigtig statisk server, fordi offline-cachen indeholdt adressen `404/`. `astro preview` skjulte det. 404.html er nu ude af cachen, og en dist-test tjekker alle adresserne.
  - qr-code-styling hentede logoets data:-URL igen (`connect-src data:`), så `saveAsBlob` er nu `false`.
  - Chromium logger en CSP-overtrædelse, når et uploadet SVG med `onload` parses (scriptet køres ikke). on*-attributter fjernes nu tekstuelt før DOMPurify.
- `upgrade-insecure-requests` er udeladt (alt er same-origin/https; direktivet kan ramme http://localhost i tests).

## Faktura og tilbud (`/da/faktura-generator/`, `/en/invoice-generator/`)
- Logik i `src/lib/invoice/` (unit-testet): `model.ts` (øre, moms pr. sats, afrunding, talformat), `numbering.ts`, `validate.ts` (§ 58), `backup.ts` (JSON-backup + CSV-oversigt), `pdf.ts`. Tekst-PDF-skriveren ligger i `src/lib/pdf-text.ts`. Lageret er `store.ts` (IndexedDB med fallback til hukommelsen og en advarsel).
- Funktioner: faktura/tilbud, tilbud → faktura med ét klik ("Jf. tilbud" på fakturaen), nummerserie med årstal eller fast præfiks/startnummer og advarsel ved dublet, moms 25 %/0 % pr. linje og "ikke momsregistreret" med tekst, rabat, DKK/EUR, betalingsoplysninger, logo, accentfarve, dokumentsprog da/en, gemte kunder og produkter, og listen "Dine dokumenter".
- PDF'en mangler et § 58-felt, er knappen slået fra, og listen siger hvad. Filnavn `faktura-<nummer>.pdf` (engelsk: `invoice-…`).
- Backup: "Gem backup"/"Indlæs backup" (alt inkl. register) og påmindelse ved ingen backup, over 30 dage eller 5+ nye fakturaer.
- **Pro-grænse** bag `isPro()` (`src/lib/pro.ts`, false): 3 kunder/5 produkter. Ved grænsen vises en rolig besked med Pro-mærke ved feltet, og fakturaen kan stadig laves. Backup over grænsen indlæses fuldt, og gemte kunder kan redigeres. Moderne/Kompakt og CSV-oversigten er bygget, men låst med Pro-mærke.
- Fundet under test og rettet: "Ny faktura" gav samme nummer (udkastet var ikke gemt), og hurtig indtastning lige efter "Ny faktura" kunne blive overskrevet på en langsom enhed (WebKit mobil).
- Privatlivssiden nævner IndexedDB, at data forsvinder ved rydning, og backuppen.

## Tests (spec'en)
Moms og afrunding inkl. rabat og blandede linjer · nummerserie inkl. nyt år og dublet · backup eksport → ny profil → import = identisk (også i browseren) · PDF-tekst udtrækkes med pdf.js (devDependency `pdfjs-dist`, Apache-2.0), og alle § 58-felter står i den · grænse 3/5 med og uden Pro (testkrog) · CSV: kolonner, `909,50`, `15-01-2027`, æøå, `"…; ""Ø"""` og totaler pr. valuta.

## Lighthouse (`npm run lighthouse`, 7 værktøjer × da/en × mobil/desktop, med CSP)
Accessibility, Best Practices og SEO er 100 på alle 28 målinger. Performance: faktura 100/100 (mobil) og 99/100 (desktop). De øvrige ligger på 95–100; laveste er QR da mobil med 95 (TBT 250 ms, svinger mellem kørsler).

## Til Jakob
1. **Test fakturaen:** lav en rigtig faktura med dine egne oplysninger, hent PDF'en, og læg den ind i dit bogføringsprogram eller send den til din revisor. Tjek især, at felterne og momsen ser ud som forventet.
2. **Testkrogen** `window.__nocloudkitPro` kan sættes af enhver i browserkonsollen. Det er i tråd med "grænsen må kunne omgås", men den skal fjernes i V2 fase 4, når licensen kobles på.
3. **Ikke med:** kreditnotaer (registret har feltet "Type" klar), sletning af gamle dokumenter, OIOUBL (besluttet).
4. Suite-siden, menuen og forsidens tekster nævner endnu ikke fakturaen (V2 fase 5). Værktøjet står allerede i værktøjslisterne.
5. `docs/OVERDRAGELSE.md` har ændringer fra dig, som jeg ikke har committet.
