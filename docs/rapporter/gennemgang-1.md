# Rapport – besked 023: fejl og hurtige gevinster fra gennemgangen

**Dato:** 2026-11-23 · Commits: fakturadelen, afsnit A/C, timer, tilfældigt tal, signatur, vCard, stregkoder (én pr. punkt).

## A. Fejl
- **Fælles feltstil:** `date`, `time`, `search`, `datetime-local`, `month` og `week` har nu samme stil som tekstfelterne (`global.css`; iOS: ingen indbygget stil på dato/tid). Fakturaens datorække flugter (`align-items: start`). Kun de to datofelter i fakturaen var reelt ustylede; tal-felterne var allerede stylet.
- **Mobil-rækkefølge:** navnehjul og timer står før formularen under 832 px (`.stage-first` i `tool.css`). Holdinddeler: antal hold/personer (side om side) → "Fordel på hold" → navneliste → holdnavne → "Regler" foldet sammen (antal i opsummeringen; åbner selv, hvis regler fjernes). Navnehjulet er højst `100vh − 24rem`, så "Drej hjulet" ses ved 1280 × 800.
- **Navnehjul:** navne på venstre halvdel vendes (`labelFlipped` i `src/lib/wheel.ts`, unit-testet).
- **Afsnit C – test på tværs:** `e2e/ui-consistency.spec.ts` tjekker (1) at ingen synlige felter har browserens standardstil, og (2) at hovedhandlingen ses uden at rulle ved 390 × 844 og 1280 × 800. Hovedhandling: ClassKit = knappen (Drej, Fordel, Start, Slå, Træk, Hent plader); ordbingo = ordlisten; Web & Biz = første felt (på desktop også eksportknappen). Fakturaens "Hent PDF" ses nu ved 1280 × 800 (mindre forhåndsvisning, "Forstør" som ikon, mangellisten under knappen).

## B. Hurtige gevinster
- **Signatur:** "Kopiér som tekst (til mobil-apps)" og vejledning til Gmail/Outlook, når logo-feltet er tomt.
- **Faktura:** "Dine oplysninger" står åbne øverst, til navn, adresse og CVR er gemt; derefter én linje "Dine oplysninger: Firma · CVR …". MobilePay-nummer og redigerbar tekst "Angiv fakturanummeret ved betaling." (oversættes på engelske fakturaer; tom = ingen). "Del PDF" via Web Share (skjult uden filde­ling; mislykkes delingen, hentes filen). Fakturaen kommer i registret som ved download.
- **vCard:** "Kompakt QR-kode (kun navn, telefon og e-mail)"; begge mindste trykstørrelser vises (eksemplet: hele kortet vs. kompakt). .vcf-filen har stadig alt.
- **Stregkoder:** ITF-14 (GTIN-14-kontrolciffer, stillezoner inden for bærestænger som standard, PDF med X = 1,016 mm ved 50/75/100 % og mindst 32 mm høj). Tekst over stregkoden i PNG, SVG og PDF.
- **Tilfældigt tal:** "Træk ét ad gangen" uden gentagelser, liste, tæller og "Start forfra"; serien gemmes i `localStorage` (`nocloudkit:random-number-draws`).
- **Timer:** efter nul tælles op i rødt ("+0:23"), blinker de første 5 s, indtil Nulstil.

## Tests
- Vitest 203/203. `astro check` 0 fejl.
- Hele e2e-suiten: 1.187 ✓, 79 sprunget over (Firefox-specifikke og lignende); 6 forbigående fejl (5 × WebKit "Target page, context or browser has been closed", 1 × CSV-tidsmåling under belastning) bestod ved genkørsel.
- Feltstil-testen fandt, at Safari på iPhone tegner rullelister med sin egen stil. Alle `select` har nu `appearance: none` og egen pil (data-SVG, tilladt af CSP); kontrolleret på skærmbillede. WebKits iPhone-emulering melder forkerte kantværdier for en `select` med valgt `option`, så testen tjekker rullelister på `appearance` og pilen.

## Åbne spørgsmål
1. Hovedhandlingen for Web & Biz på mobil er defineret som første felt (resultatet står under felterne). Skal fx QR-koden stå over felterne på mobil i stedet?
2. ITF-14 PDF-forstørrelser 50/75/100 %: passer det til jeres brug (kartonetiketter), eller ønskes 62,5 %?
3. Teksten over stregkoden bruger Arial/Helvetica; i SVG afhænger den af skrifttyperne hos den, der åbner filen.
4. Gmail/Outlook-trinene for logo er beskrevet med ord (ikke ordrette menunavne), som i besked 021.
