# Facit for testfilen `kundeliste-excel-*.csv`

To versioner af samme fiktive kundeliste, sådan som dansk Excel gemmer den. Felterne er adskilt med semikolon, og der er Windows-linjeskift.
- `kundeliste-excel-ansi.csv` er gemt som Excel "CSV (semikolonsepareret)", altså Windows-1252 uden BOM. Det er den, de fleste danskere ender med.
- `kundeliste-excel-utf8.csv` er gemt som Excel "CSV UTF-8" med BOM.

Alle personer, firmaer og adresser er opdigtede. E-mails bruger eksempel- og example-domæner.

## Det skal CSV-renseren klare

| # | Fælde | Rækker | Forventet |
|---|---|---|---|
| 1 | Tegnsæt | Hele ANSI-filen | æ, ø og å vises rigtigt: Sørensen, Kjær, Østergaard, Høje-Taastrup |
| 2 | BOM | Første kolonne i UTF-8-filen | Kolonnen hedder "Navn", ikke "﻿Navn" |
| 3 | Semikolon inde i et felt | Jens Hansen: `"Hansen & Co; afd. Nord"` | Feltet forbliver ét felt, og rækken har stadig 9 kolonner |
| 4 | Linjeskift inde i et felt | Pia Mølgaard: adressen "Skovvej 3 / 2. sal th." | Feltet forbliver én række, ikke to |
| 5 | Anførselstegn inde i et felt | Thomas Juul: `"Juul" Consult` | Teksten vises som `"Juul" Consult` |
| 6 | Tom række og en række med kun semikoloner | Efter Camilla Ravn og til sidst i filen | Begge fjernes |
| 7 | Præcis dublet | Mette Sørensen, række 1 og 5 | Fjernes |
| 8 | Skjult dublet | Mette Sørensen, række 6: `Mette@Eksempel.dk ` (store bogstaver og mellemrum) og `20123456` | Genkendes som dublet efter normalisering |
| 9 | Dublet med forskelligt telefonformat | Ole Bach (`26 15 37 48` og `+4526153748`) og Mads Krogh (`+45 30 30 30 30` og `30303030`, med mellemrum efter e-mailen) | Genkendes som dubletter |
| 10 | Mulig dublet med samme telefon, men forskellig e-mail | Anne Kjær, række 3 og 24 | Markeres som mulig dublet, eller beholdes begge. Den må ikke slettes uden at brugeren vælger det |
| 11 | Ugyldige e-mails | `jens.hansen@eksempel`, `anne at eksempel.dk`, `lars@@revision-eksempel.dk`, `karen@due-catering` | 4 markeres som ugyldige |
| 12 | Store bogstaver i e-mail | `SOREN@TOEMRER-EKSEMPEL.DK` | Bliver til små bogstaver (gyldig) |
| 13 | Telefonnumre | `+45 20 12 34 56`, `0045 31234567`, `(+45) 4012-3456`, `20 11 22 33`, `20123456` | Alle ensrettes til samme danske format |
| 14 | Ugyldige telefonnumre | Pia `1234` og Camilla `+45 61 23 45 6` (7 cifre) | Markeres og bliver ikke "rettet" til noget forkert |
| 15 | Udenlandsk nummer | Henrik Bæk `+46 70 123 45 67` (Sverige) | Bevares som svensk nummer. Der må ikke sættes +45 foran |
| 16 | Mellemrum før og efter navn | `  Anne Kjær  ` | Mellemrummene fjernes |
| 17 | Navn med store bogstaver | `SØREN NIELSEN` | Bevares eller tilbydes som "Søren Nielsen". Det må ikke ske af sig selv |
| 18 | Postnummer, der har mistet sit 0 | Ole Bach: `0800` og `800` | `0800` bevares som tekst. Hvis renseren retter `800`, skal det vises |
| 19 | Danske tal og datoer | `12.500,00` og `03-11-2026` | Står uændret, så de ikke bliver omsat til amerikansk format |
| 20 | Tomme felter | Line Dahl (kun navn, e-mail og dato) | Rækken beholdes |

## Tal
- Der er 24 rigtige rækker plus 2 tomme linjer.
- Efter fjernelse af sikre dubletter er der 20 rækker tilbage: 2 af Mettes rækker, 1 af Oles og 1 af Mads' er fjernet. Anne står stadig to gange (fælde 10).
- 4 ugyldige e-mails og 2 ugyldige telefonnumre.

## Når du har renset filen
Gem resultatet som CSV, og åbn det i Excel. Tjek tre ting:
- æ, ø og å er stadig rigtige.
- Postnummeret 0800 har stadig sit 0.
- Beløbene står stadig som danske tal.
