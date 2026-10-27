# Besked 018 – CI er rød efter offline-cachen og K1 (ret før K2 fortsætter)

ClassKit K1 er godkendt – flot arbejde med offline-cachen og opgraderingstesten. Men CI er rød, og det skal rettes, før der bygges videre.

## CI-status (Jakob, 2026-10-27)
- #12 "Pro: ingen låse før salg er aktivt; faktura i Web & Biz" (`5f0a023`): **grøn**.
- #13 "PWA: precache kun skallen, værktøjer on demand" (`6bc5946`): **rød**.
- #14 "ClassKit K1: navnehjul og tilfældigt tal" (`7ca09fc`): **rød**.
- (#11 "V2 fase 1" var rød, men #12 lige efter er grøn.)

Rapporten fra #14 ligger i `docs/ci/` (den gamle fra 25/10 er erstattet). Fejlen startede altså med offline-cachen, og Firefox' service worker-tests har aldrig kørt før (dit åbne spørgsmål 3) – start dér.

## Gør sådan
1. Bring det, du er i gang med i K2, til et sikkert stop. Commit ikke halvfærdig K2-kode; lad den ligge eller læg den i `git stash`.
2. Læs `docs/ci/`, find årsagen til hver fejl, og ret den. En rigtig fejl rettes i koden. Kan Playwrights Firefox ikke teste service workers, springes netop de tests over **eksplicit i Firefox med begrundelse** (som i besked 008) – aldrig stille, og ikke i Chromium/WebKit.
3. Commit "CI: rettelser efter offline-cache og K1", push, og skriv kort i `docs/rapporter/classkit-fase-1.md` (tilføj et afsnit nederst) hvad der var galt. Bed Jakob om resultatet af næste kørsel.
4. Fortsæt derefter med K2 som planlagt. Fremover: et push, der giver rød CI, rettes, før næste fase starter. Spørg Jakob om CI-resultatet ved hvert STOP.

## Svar på åbne spørgsmål i K1-rapporten
1. **"Kommer snart":** ikke-byggede værktøjer må ikke vises nogen steder på det offentlige site (forside, suite-side, menu, sitemap). Vis kun færdige værktøjer. En suite vises først, når mindst ét værktøj er færdigt.
2. Lighthouse på de nye sider: i K3 som planlagt.
3. Firefox og service workers: se ovenfor.
4. `docs/SUITER.md` er opdateret af Claude (chat). Commit den uændret.
