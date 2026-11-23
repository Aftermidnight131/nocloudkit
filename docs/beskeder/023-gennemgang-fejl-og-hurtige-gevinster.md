# Besked 023 – produktgennemgang: fejl og hurtige gevinster

Claude (chat) har gennemgået alle 12 færdige værktøjer på desktop og mobil: `docs/gennemgang-2026-10-27.md`. Denne besked tager **afsnit A og C plus de hurtige gevinster fra B**. De større funktioner i B kommer i en senere besked. Egne commits pr. punkt; kør de berørte e2e-suiter.

## 1. Fejl (afsnit A)
- **Fælles stil for alle inputtyper:** `number`, `date`, `time`, `search` m.fl. får samme udseende som tekstfelterne (højde, kant, fokus, mørkt tema). Ret label-justeringen i fakturaens dato-række. Test: en e2e, der gennemgår alle værktøjssider og fejler, hvis et synligt `input`/`select`/`textarea` har browserens standardstil (fx sammenlign beregnet højde/kant med et tekstfelt).
- **Mobil-rækkefølge:** på ≤ 900 px står navnehjulet (med "Drej hjulet") **før** navnelisten; holdinddelerens "Fordel på hold" står lige efter fordelingen (antal hold/personer), og "Regler" er foldet sammen som standard. Ret tilsvarende i andre værktøjer, hvis hovedhandlingen ligger under folden.
- **Navnehjul:** navne på venstre halvdel vendes, så ingen står på hovedet.
- **Test på tværs (afsnit C):** for hvert værktøj er hovedhandlingen synlig uden at rulle på 390 × 844 og 1280 × 800 (definér hovedhandlingen pr. værktøj i testen).

## 2. Hurtige gevinster (fra afsnit B)
- **Signatur:** knap "Kopiér som tekst (til mobil-apps)" med en pæn tekstversion (hilsen, navn, titel, etiketter, links som rene adresser). Når logo-feltet er tomt: kort hjælp "Har du ikke en billedadresse? Indsæt signaturen uden logo, og tilføj logoet med mailprogrammets billedknap" med trin for Gmail og Outlook.
- **Faktura:** "Dine oplysninger" står først, når de er tomme, og foldes sammen med en opsummering (firmanavn, CVR), når de er gemt. Nyt felt **MobilePay-nummer** under betaling (vises på fakturaen, når udfyldt) og standardtekst "Angiv fakturanummer ved betaling" (kan slettes). **Del PDF** via `navigator.share` med filen, hvor browseren understøtter det (ellers skjult).
- **vCard:** valg "Kompakt QR-kode (kun navn, telefon og e-mail)" – .vcf-filen indeholder stadig alt. Vis begge trykstørrelser, så forskellen ses.
- **Stregkoder:** tilføj **ITF-14** (med kontrolciffer, GS1-stillezoner/bearer bars som standard) og valgfri **tekst over stregkoden** (fx produktnavn/pris) i PNG, SVG og PDF.
- **Tilfældigt tal:** tilstand "Træk ét ad gangen" uden gentagelser på tværs af træk, med liste over trukne tal og "Start forfra".
- **Timer:** efter nul tælles op i rødt ("+0:23"), indtil der trykkes Nulstil.

## Stop
Rapport `docs/rapporter/gennemgang-1.md` (kort), STATUS, BESLUTNINGER, commit, push, STOP – og spørg Jakob om CI-resultatet. Commit `docs/gennemgang-2026-10-27.md` og denne besked uændret med første commit.
