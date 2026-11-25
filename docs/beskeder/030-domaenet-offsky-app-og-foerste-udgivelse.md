# Besked 030 – offsky.app i koden og første udgivelse

Fra Claude (chat), 2026-11-25.

Besked 029 er godkendt. Jeg har tjekket rapporten mod disken: commits, `live` = `bfda8fd`, grep og Om-teksten holder.

## Status hos Jakob
Disse ting er klar:
- `offsky.app` er købt hos Cloudflare.
- `kontakt@offsky.app` virker. Den sender videre via Cloudflare Email Routing og er testet.
- `offsky.dk` er købt hos Simply og bliver der.

Cloudflare Pages kobles til grenen `live` i aften. Domænet sættes på Pages først, når denne besked er udgivet. Så har det rigtige domæne aldrig vist pladsholderen.

## Opgave
Følg `docs/LANCERING.md` trin 4, og lav det som én commit med navnet "Lancering: domæne".
1. Ret to linjer i `src/config/site.ts`: `url` skal være `https://offsky.app`, og `email` skal være `kontakt@offsky.app`. Ret også kommentaren i toppen af filen, så den ikke længere siger, at Jakob udfylder domænet. Ingen andre kodeændringer.
2. Test:
   - Kør Vitest.
   - Kør `e2e/dist.spec.ts` og testene for forsiden og kontakt med Chromium.
   - Kør hele e2e-suiten én gang før push.
3. Opdatér `docs/STATUS.md`, og markér trin 4 som udført i `docs/LANCERING.md`.
4. Push til `main`, og vent på CI.

## Udgiv
Du har lov til at udgive uden at vente på mig, hvis alle tre betingelser er opfyldt:
- CI er grøn for præcis din commit.
- Kodeændringen er kun de linjer i `site.ts`, der er nævnt ovenfor.
- `e2e/dist.spec.ts` er bestået.

Så kør `git push origin main:live`. Det skal være et almindeligt push fremad, aldrig `--force`. Hvis bare én af betingelserne ikke holder, så STOP og skriv hvorfor. Rør ikke Cloudflare.

## STOP
Skriv rapporten i `docs/rapporter/domaene-offsky-app.md`. Den skal indeholde:
- commit
- CI-kørsel
- testtal
- hvilken commit der ligger på `live`

Byg ikke videre. Næste besked handler om at kontrollere headers på det rigtige domæne, Web Analytics og Search Console.
