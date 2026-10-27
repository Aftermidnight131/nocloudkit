# ClassKit K2 – holdinddeler, timer/stopur, terning/mønt (+ besked 018)

**Status:** STOP efter K2. Venter på "fortsæt" til K3 (bankoplader, ord-bingo, tekster, OG, Lighthouse) og på **CI-resultatet for `b274a93` og K2-committen** (besked 018/019).
**Lokalt:** typecheck 0 fejl, Vitest 173/173, Playwright 852 ✓ + 1 enkeltstående timeout i en uændret QR-test (SVG-logo, WebKit mobil), bestået 8/8 ved genkørsel. Chromium + WebKit, desktop og mobil; Firefox kun i CI. Licenstjek OK, ingen nye afhængigheder.
**Commits:** `c308414` CI: rettelser efter offline-cache og K1 (inkl. besked 018, SUITER, OVERDRAGELSE uændret) · `b274a93` CI: CSP-headertest via request (besked 019) · "ClassKit K2: holdinddeler, timer og terning".

## Besked 018 og 019
- Besked 019: CSP-header-testen tjekker nu headerne med `request.get` (uden browser), fordi `page.goto('/')` giver `null` i Firefox, når roden sender videre til `/da/` eller `/en/`. Det er tilsigtet. Overtrædelser tjekkes i en separat test; detaljer i `classkit-fase-1.md`.
- CI-fejlene og rettelserne står nederst i `docs/rapporter/classkit-fase-1.md`. K2-koden lå i `git stash`, mens CI blev rettet.
- **Ikke-byggede værktøjer vises ingen steder** (forside, suite-side, menu, footer, sitemap, offline-side), og en suite vises først, når den har et færdigt værktøj: `toolsInSuite()` giver kun færdige værktøjer, og `visibleSuites()` styrer suite-sider, menu, forside og footer. "Kommer snart" og teksten er fjernet. Unit- og e2e-tests sikrer det.

## Holdinddeler (`/da/holdinddeler/`, `/en/team-generator/`)
- `src/lib/teams.ts`: antal hold eller personer pr. hold (runder ned: 10 à 3 → 3, 3, 4), højst én i forskel. Regler "skal være sammen" (samles i grupper) og "må ikke være sammen"; tilfældig fordeling med 400 genforsøg, hvor hvert andet fylder de mindste hold først og resten vælger frit (en unit-test fandt en gyldig fordeling, som den første strategi aldrig fandt). Kan reglerne ikke opfyldes, findes en mindste mængde regler, der støder sammen, og de nævnes i beskeden. Dubletter i regelnavne, ukendte navne, for få personer og for mange hold giver hver sin besked.
- Klassevælger (samme lager som navnehjulet), eksempel med 12 navne, holdnavne som numre eller farver, "Fordel igen", kopiér som tekst, print (kun holdene, A4, to kolonner) og tavletilstand. Regler med navne, der fjernes fra listen, fjernes med en besked.

## Timer og stopur (`/da/timer/`, `/en/classroom-timer/`)
- `src/lib/timer.ts`: tid fra tidsstempler (start/pause/genoptag), varighed som `5`, `4:30`, `1:15:00` (højst 3 timer).
- Forvalg 1/3/5/10/15 min og egen tid, cirkel der tømmes, fanens titel viser resttiden, blink og alarm (Web Audio) ved nul, Wake Lock mens uret kører (hvor browseren kan). Stopur med omgange. Mellemrum start/pause, R nulstil, F fuld skærm.
- Tests med Playwrights ur: pause/fortsæt, nul og titel, et spring på 4 minutter (som en baggrundsfane), omgange.

## Terning og mønt (`/da/kast-terning/`, `/en/dice-roller/`)
- `src/lib/dice.ts`: 1–10 terninger d4–d20 og mønt via `random.ts`. Resultatet trækkes før en kort rulleanimation (600 ms, ikke ved reduced motion); sum, historik (20), skærmlæser får hver terning og summen, tavletilstand.

## Andet
- Navnefeltet er fælles for navnehjul og holdinddeler (`src/lib/names-field.ts`).
- Rettet: elementer, som JavaScript laver (terninger, holdkort, regler og talboksene i "Tilfældigt tal" fra K1), fik ikke Astros scoped CSS; de bruger nu `:global()`.
- `tsconfig.json` udelukker `dist-test/` og `docs/` (typecheck læste CI-rapporten og testbyggeriet).
- `docs/beskeder/019-efter-k2.md` (vCard) ligger som kladde og er ikke behandlet eller committet; den er markeret "efter K2".

## Åbne spørgsmål
1. CI-resultatet for `b274a93` og K2.
2. Test timer og navnehjul på smartboard/projektor (læselighed, alarmens lydstyrke).
3. Skal timerens forvalg starte uret med det samme? Nu sætter de kun tiden, og læreren trykker Start.
