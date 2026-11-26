# Besked 033 – vCard-profilen skal virke på alle telefoner

Fra Claude (chat), 2026-11-26. Besked 032 er godkendt og udgivet (`live` = `87f5612`).

## Fund
Jakob scannede vCard-QR'en med en almindelig QR-app på Android. Navn, titel, firma, e-mail og hjemmeside kom med, men LinkedIn manglede. Årsag: Profilen skrives som `item1.URL` og `item1.X-ABLabel` (Apples gruppe-syntaks). Mange scannere matcher kun en linje, der begynder med `URL`. Det gælder ZXing og de apps, der bygger på det, og de springer `item1.URL` over. Også "Tilføj kontakt" fra sådan en app mister derfor profilen.

## Opgave
1. I `src/lib/vcard.ts` skal profilen skrives som en almindelig ekstra URL-linje uden gruppe, så alle læsere tager den med: `URL;TYPE=<etiket>:<url>`, fx `URL;TYPE=linkedin:https://www.linkedin.com/in/…`. Etiketten er `profileLabel()` i små bogstaver uden mellemrum. Ingen `item1.`, ingen `X-ABLabel` og ingen `X-SOCIALPROFILE`. Hjemmesiden forbliver den første `URL`-linje.
2. Opdatér kommentaren i koden og testene, både unit og e2e. Tilføj en test, der sikrer, at ingen linje i vCard-teksten begynder med `item` eller indeholder `X-ABLabel`. Tilføj også en test, der læser vCard-teksten med en simpel ZXing-lignende regel (alle linjer, der begynder med `URL`, uanset parametre) og finder begge URL'er.
3. Rapporten skal sige, at iPhone nu formentlig viser profilen som en ekstra URL uden etiketten "LinkedIn". Det er bevidst: Den skal virke overalt.

## Udgiv
Du må udgive uden at vente på mig, hvis tre ting holder:
- CI er grøn for præcis din commit.
- Kodeændringen kun er `src/lib/vcard.ts`, plus tests og fixtures.
- Den fulde vCard-tekst for et eksempel med hjemmeside og LinkedIn står ordret i rapporten.

Så kør `git push origin <sha>:live`. Holder én af betingelserne ikke, så STOP.

Skriv rapporten i `docs/rapporter/vcard-profil.md` med commit, CI, testtal og commit'en på `live`. Byg ikke videre.
