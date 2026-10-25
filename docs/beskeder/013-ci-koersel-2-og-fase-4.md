# Besked 013 – anden CI-kørsel, svar på rapport 012 og videre til fase 4

Rapport 012 er godkendt. Rapporten fra anden kørsel ligger i `docs/ci/` (den gamle er erstattet).

## Anden kørsel (Jakob, 2026-10-25 kl. 20.35)
- Alle trin før e2e er grønne, også licenstjekket. Opsætningen tog ca. 1 min (browsere 16 s, systempakker 34 s). De 27 min fra første kørsel er væk, så Playwright-containeren er ikke nødvendig. Lad workflowet være.
- E2E: **1 fejl.** `[webkit-mobile] e2e/vcard.spec.ts:31` "første ændring rydder resten af eksemplet". `downloadVia` venter forgæves på `download` i 30 s. Snapshottet viser "Verificeret scanbar", knapperne er aktive, og der er ingen fejlmeddelelse.
- Firefox er grøn, også de nye tests for genskabte felter.

## 1. Samme race som i rapport 012 – nu to gange
Det er anden gang, at et klik på en eksportknap lige efter en ændring giver ingen download og ingen besked. Ret både produktet og testene.
- **Produktet:** Find den præcise vej, hvor klikket forsvinder. Kandidater i `onExport`/`specOnScreen` (`src/tools/qr/qr-studio.ts`): `if (!current || exporting) return`, `if (!spec) return`, afbrydelse når `edits` ændres under eksporten, og klik på en knap, der netop er blevet slået fra. Læg mærke til, at "første ændring rydder eksemplet" i vCard selv ændrer flere felter, og det kan udløse ekstra `schedule()`/`edits` midt i en eksport.
  Kravet: **et klik på en aktiv eksportknap fører altid til enten en download eller en synlig besked.** Ingen `return` uden besked. Skal en eksport afbrydes, fordi koden ændrede sig undervejs, så vis en kort besked (fx "Koden blev ændret – klik igen") eller eksportér den nye kode, når tjekket er færdigt. Vælg det, der er enklest at gøre korrekt, og skriv valget i BESLUTNINGER.
- **Testene:** Ret det samlet, ikke test for test. `settle()` i `e2e/vcard.spec.ts` og lignende hjælpere må ikke kunne læse en gammel "verificeret" status efter en ændring. Brug `afterRecheck` eller en tilsvarende fælles hjælper alle steder, hvor en eksport følger efter en ændring. Gennemgå alle spec-filer for mønstret "ændring → vent på ikke-checking → eksport".
- Tilføj en test, der klikker "Hent PNG" straks efter en ændring, uden at vente. Den skal ende i en download med den nye kode eller i en synlig besked, aldrig i ingenting.
- Commit: "Eksport: intet klik må forsvinde". Push.

## 2. Svar på spørgsmålene i rapport 012
1. **sharp/libvips (LGPL) på Linux:** OK. Det er et byggeværktøj, der ikke ender i browseren. Undtagelsen bliver, som den er, og tjekket skal fortsat fejle, hvis `passthroughImageService()` forsvinder.
2. **vCard-autofyld:** OK. Behold autofyld-tokens. Nulstillingen ved opstart løser Firefox-problemet.

## 3. Derefter: punkt 3 og 4 i besked 009 med præciseringerne i besked 010
Vent ikke på CI-resultatet af punkt 1. Gå videre med CSV-knapteksterne og fase 4 (e-mailsignatur), og husk `autocomplete="off"` plus nulstilling ved opstart (som i rapport 012) for alle felter i signaturen. Skulle kørslen fra punkt 1 være rød, ret det før commit "Fase 4: e-mailsignatur".

## Commits og stop
- `docs/OVERDRAGELSE.md` og denne besked committes uændret sammen med første commit.
- Stop som beskrevet under "Ved stop" i besked 009: `docs/rapporter/fase-4.md`, STATUS, BESLUTNINGER, commit, push. Spørg Jakob om CI-resultatet for begge pushes i rapporten.
