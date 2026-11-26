# Rapport: vCard-profilen på alle telefoner (besked 033)

Claude Code, 2026-11-26.

## Commits og CI
- `a618822` Docs: besked 033 (dine ændringer i `docs/`, uændret).
- `8051434` vCard: profilen som almindelig URL-linje.
- CI #40 (`8051434`): **grøn** (startede automatisk ved pushet).
- **`live` = `8051434`**: `git push origin 8051434:live`, 87f5612..8051434, et almindeligt push fremad. Alle tre betingelser holdt: CI var grøn for præcis den commit, ændringerne siden `87f5612` er kun `src/lib/vcard.ts`, `tests/unit/vcard-barcode.test.ts` og `e2e/vcard.spec.ts`, og den fulde vCard-tekst står nedenfor.

## Ændring
- `src/lib/vcard.ts`: Profilen skrives nu som `URL;TYPE=<etiket>:<url>` lige efter hjemmesiden, og hjemmesiden er stadig den første `URL`-linje.
  - Etiketten er `profileLabel()` i små bogstaver og kun med `a–z`, `0–9`, `.` og `-`, fx `linkedin` eller `github.com`.
  - Der er ingen `item1.`, ingen `X-ABLabel` og ingen `X-SOCIALPROFILE`.
  - Kommentaren forklarer hvorfor: ZXing og apps, der bygger på det, læser kun linjer, der begynder med `URL`.
- **iPhone** viser nu formentlig profilen som en ekstra URL uden etiketten "LinkedIn", muligvis med "linkedin" som type. Det er bevidst, for profilen skal virke overalt.
- Kodeændringen er kun `src/lib/vcard.ts` plus tests (`tests/unit/vcard-barcode.test.ts` og `e2e/vcard.spec.ts`). Fixtures og eksempler er uændrede, fordi profilen er tom i eksemplerne.

## Fuld vCard-tekst (eksempel med hjemmeside og LinkedIn)
Linjerne er adskilt af CRLF i filen og QR-koden.
```
BEGIN:VCARD
VERSION:3.0
N:Sørensen;Mette;;;
FN:Mette Sørensen
ORG:Sørensens Blomster ApS
TITLE:Indehaver
TEL;TYPE=WORK,VOICE:+45 33 12 34 56
TEL;TYPE=CELL:+45 20 12 34 56
EMAIL;TYPE=INTERNET:mette@eksempel.dk
URL:https://eksempel.dk
URL;TYPE=linkedin:https://www.linkedin.com/in/mette-soerensen
ADR;TYPE=WORK:;;Nørregade 12;Aarhus C;;8000;
END:VCARD
```

## Tests
- Nye og ændrede unittests:
  - URL-linjerne er præcis `URL:https://firma.dk` og `URL;TYPE=linkedin:…`, i den rækkefølge.
  - Ingen linje begynder med `item` eller indeholder `X-ABLabel`/`X-SOCIALPROFILE`.
  - En ZXing-lignende læser (alle linjer, der begynder med `URL`, uanset parametre, værdien efter `:`) finder begge URL'er.
  - `TYPE=github.com` for en anden profil.
  - Den kompakte QR er stadig uden profil.
- e2e (`vcard.spec.ts`, dansk og engelsk): Den scannede QR og .vcf-filen indeholder `URL;TYPE=linkedin:…`, den ZXing-lignende regel finder profilen, og der er ingen `item`/`X-ABLabel`.
- Vitest: 275/275.
- e2e i fuld kørsel lokalt: 1.520 bestået, 93 sprunget over og 7 fejlet (40 min). `--last-failed` gav 4 bestået. Tilbage er de tre kendte ustabile tests på denne maskine: bankoplade-opråber (WebKit), bankoplade-pladetjek (Chromium-mobil) og "100 linjer"-tidsmålingen (WebKit). Ingen af dem rører vCard. Den berørte `vcard.spec.ts` er grøn i Chromium og WebKit.
