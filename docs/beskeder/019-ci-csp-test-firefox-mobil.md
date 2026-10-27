# Besked 019 – CI stadig rød: CSP-headertesten i Firefox mobil

Kørslen for `c308414` "CI: rettelser efter offline-cache og K1" har **1 fejl** (rapport i `docs/ci/`, erstatter den forrige):
`[firefox-mobile] e2e/csp.spec.ts:15` "alle sider sendes med CSP og sikkerhedsheadere og vises uden overtrædelser" – `TypeError: Cannot read properties of null (reading 'headers')` på linje 19. `serviceWorkers: 'block'` løste det altså ikke; `page.goto` giver stadig `null` for mindst én side i Firefox mobil, og testen siger ikke hvilken.

## Ret testen, så den måler det rigtige
- **Headerne** er en egenskab ved serverens svar. Tjek dem med `request.get(path)` (Playwrights API-request, ingen browser, ingen service worker) for alle sider i sitemap + 404 – det er hurtigere og deterministisk i alle projekter.
- **Overtrædelser** tjekkes fortsat ved at åbne hver side i browseren (`cspGuard`), men uden at læse headers fra `page.goto`.
- Hvis en side i Firefox mobil giver `null` fra `page.goto`, så find ud af hvorfor (fx en genindlæsning eller omdirigering midt i navigationen) – det kan være en rigtig fejl i sitet. Skriv årsagen i rapporten. Lad aldrig en `!`-antagelse skjule hvilken side, der fejlede: fejlbeskeden skal nævne stien.

## Hvornår
Gør det nu ved næste sikre punkt i K2, som egen commit: "CI: CSP-headertest via request". Push. K2-arbejdet committes separat, når K2 er færdig. Bed Jakob om CI-resultatet ved K2-STOP.
