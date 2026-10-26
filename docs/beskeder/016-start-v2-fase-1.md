# Besked 016 – start v2: svar på de åbne spørgsmål og V2 fase 1 (faktura og tilbud)

Denne besked er Jakobs "start v2" (`CLAUDE.md`). Fase 5A er godkendt. Følg `docs/specs/web-biz-v2-spec.md`, V2 fase 1, med svarene nedenfor. Skriv hver beslutning som én linje i `docs/BESLUTNINGER.md`.

## 0. Først: svar på rapport 5A og CSP (egen commit, før V2 fase 1)
Fase 5A er godkendt. Lighthouse-tallene og Worker-rettelsen er fine.
**CSP-forslaget er godkendt, men slås til uden Report-Only-uge.** Report-Only giver kun noget, når der er et endpoint, der modtager rapporterne, og et endpoint er en backend, vi ikke vil have. Testen sker i stedet i e2e:
- Et script efter `astro build` beregner hash-værdierne og skriver `Content-Security-Policy` (håndhævet, ikke Report-Only) plus `X-Content-Type-Options`, `Referrer-Policy` og `Permissions-Policy` fra rapporten ind i `dist/_headers` for `/*`. Noindex-reglerne for `pages.dev` skal stå uændret.
- `astro preview` sender ikke `_headers`. Lad derfor Playwright-serveren sætte de samme headere ud fra `dist/_headers` (fx en lille statisk server i `e2e/` eller en Vite preview-middleware), så **hele e2e-suiten kører med CSP håndhævet**. En test, der lytter efter CSP-overtrædelser (`securitypolicyviolation` / konsolfejl), skal fejle ved den mindste overtrædelse på alle sider.
- Tjek særligt: Web Worker (`worker-src`), QR-logo og forhåndsvisninger (`data:`/`blob:`), signaturens logo fra en https-adresse, udklipsholder og service worker/PWA.
- Kan en del af sitet ikke køre under politikken, så ret koden i stedet for at løsne politikken. Hvis det ikke kan lade sig gøre, så stop og forklar.
- Commit: "Sikkerhed: CSP og sikkerhedsheadere". Push.

## Svar fra Jakob (2026-10-26)
1. **OIOUBL/e-faktura er ikke med i v2.** Fokus er en præcis PDF-faktura med felterne fra momsbekendtgørelsens § 58, stk. 1 (som i spec'en).
2. **Gratis og Pro i fakturaen** (erstatter forslaget 5/10 i spec'en):
   - **Gratis:** alle felter, eget logo, accentfarve, 2 skabeloner, tilbud → faktura, JSON-backup og ubegrænset PDF-download uden vandmærke. Op til **3 gemte kunder** og **5 gemte produkter/ydelser**.
   - **Pro (engangskøb):** ubegrænset antal gemte kunder og produkter, ekstra skabeloner, CSV-oversigt over udstedte fakturaer (til bogføring/revisor) samt suitens øvrige Pro-funktioner (alle QR-skilte-formater, print på etiketark, batch fra CSV).
3. **Domæne (til fase 5B, ikke nu):** `https://nocloudkit.com` bliver det primære domæne med `/da/` og `/en/`. `nocloudkit.dk` viderestilles permanent til `.com`. `SITE.url` forbliver `https://nocloudkit.example` under v2, indtil købet er bekræftet i en besked. Opdatér `docs/LANCERING.md` med beslutningen. Omdirigeringen skal bevare stien: `nocloudkit.dk/` → `nocloudkit.com/da/`, og `nocloudkit.dk/<sti>` → `nocloudkit.com/<sti>`, uden `/da/da/`. `exampleUrl` skifter samtidig til `.com`.

## Sådan bygges Pro-grænsen i V2 fase 1
Licensen kommer først i V2 fase 4. Byg derfor grænsen nu bag ét fælles tjek (fx `isPro()` i `src/lib/pro.ts`, som returnerer `false`, indtil fase 4 kobler licensen på), så fase 4 kun skal ændre dét ét sted.
- **Ved grænsen** (4. kunde eller 6. produkt): vis en rolig besked ved feltet med "Pro"-mærket og hvad Pro giver. Ingen pop-up og ingen blokering af selve fakturaen. Brugeren kan stadig skrive en kunde eller et produkt direkte på fakturaen. Det er kun gemningen, der er begrænset.
- **Data slettes aldrig på grund af grænsen.** En backup med flere kunder end grænsen (fx fra Pro) indlæses fuldt ud. Alle gemte kunder og produkter kan bruges og redigeres, men der kan ikke gemmes nye ud over grænsen uden Pro.
- **Ekstra skabeloner og CSV-oversigten** bygges i fase 1, så de kan testes, men står låst med "Pro"-mærke. CSV-oversigten bygger på et register over udstedte fakturaer (nummer, dato, kunde, beløb ekskl. moms, moms, i alt, valuta, faktura/kreditnota-status, hvis I har det). Registret skal med i JSON-backuppen.
- Grænsen håndhæves lokalt i browseren og kan omgås af den, der vil. Det er accepteret. Byg ingen kopibeskyttelse.
- **Tests:** grænsen 3/5 med `isPro() = false`, ingen grænse med `isPro() = true` (testkrog, kun i tests), backup over grænsen indlæses, og CSV-oversigten (kolonner, danske decimaler og datoformat, æøå, totaler).

## Privatliv
Privatlivssiden skal nævne, at fakturaer, kunder og produkter gemmes i browserens IndexedDB på enheden, og at de forsvinder, hvis browserdata ryddes. Derfor tilbydes backup.

## Stop
Stop efter V2 fase 1 som beskrevet i spec'en: `docs/rapporter/v2-fase-1.md`, STATUS, BESLUTNINGER, commit "V2 fase 1: faktura og tilbud", push.
