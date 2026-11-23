# Produktgennemgang – 2026-10-27 (Claude, chat)

**Hvad:** alle 12 færdige værktøjer (Web & Biz 7, ClassKit 5) + forsiden, bygget fra commit `4ce761c` og gennemgået i Chromium på 1280 × 900 og 390 × 844 med CSP slået til. Ingen konsolfejl på nogen side. Vurderet ud fra de typer mangler, Jakob fandt ved egen brug (signatur, faktura, vCard): **manglende konventionelle valg, tung indtastning, manglende forhåndsvisning, output der ikke passer til den virkelige brug, og ting der ikke virker på brugerens egen enhed.**

Hvad der allerede er godt: ensartet og rolig opbygning, tydelig "kører på din enhed", scan-tjek og trykstørrelse på QR, kontrolciffer og GS1-forklaring på stregkoder, favicon-forhåndsvisning i fane/telefon/maskable, før/efter-tal i CSV-renseren, timer med resttid i fanetitlen. Teksterne er naturligt dansk.

## A. Fejl (rettes først)
1. **Tal- og datofelter er uden styling.** `global.css` styler kun text/url/email/tel/password, så `type="number"` og `type="date"` står som små rå browserfelter: Dato, Leveringsdato, Betalingsfrist, Startnummer og Cifre i fakturaen og Antal hold/Personer pr. hold i holdinddeleren. Labels står også skævt (Dato vs. Leveringsdato).
2. **Mobil: hovedindholdet ligger under folden.** Navnehjulet står under navnelisten (hjulet starter ca. 1.050 px nede på en iPhone). Holdinddelerens "Fordel på hold" ligger under regler og indstillinger og er under folden selv på desktop (900 px). Hovedhandlingen og resultatet skal være synlige uden at rulle.
3. **Navnehjulet:** navnene på venstre halvdel står på hovedet. Vend teksten på den halvdel, så alle navne kan læses fra bagerste række.

## B. Store gevinster pr. værktøj (prioriteret)
**E-mailsignatur**
- **"Kopiér som tekst til telefonen":** Gmail-appen og iPhone Mail kan kun bruge tekstsignaturer (Jakobs egen erfaring). En tydelig knap, der kopierer en pæn tekstversion.
- **Logo uden egen hjemmeside:** de fleste små firmaer har ingen offentlig billed-URL. Forklar alternativet: indsæt signaturen uden logo, og tilføj logoet med mailprogrammets egen billedknap (Gmail: "Indsæt billede" → "Upload"). Vis det, når logo-feltet er tomt.
- Profilfoto (URL), en "call to action"-knap (fx "Book et møde", tabelknap der virker i Outlook) og en valgfri fortroligheds-/ansvarstekst i lille skrift.

**Faktura** (ud over besked 022)
- **"Dine oplysninger" først**, når de er tomme (det er de første fejl i listen), og foldet sammen med en kort opsummering, når de er udfyldt og gemt.
- **MobilePay-nummer** under betaling (meget brugt af danske småvirksomheder) og automatisk tekst "Angiv fakturanummer ved betaling".
- **Del PDF'en** med telefonens delemenu (Web Share med fil), så den kan sendes direkte fra mobilen.
- Senere: rykker (rentelovens regler for gebyrer), kreditnota (noteret i v2-spec).

**CSV-renser**
- **Åbn og gem Excel-filer (.xlsx) direkte** og **indsæt fra udklipsholderen** (kopier celler i Excel/Sheets → indsæt). De fleste brugere har en .xlsx, ikke en CSV. Licenstjek af biblioteket (SheetJS CE er Apache-2.0 fra sheetjs.com, ikke den gamle npm-pakke; alternativet er ExcelJS, MIT).
- Valg af telefonformat (+4520123456 / +45 20 12 34 56 / 20123456), "Stort forbogstav i navne" (JENS HANSEN → Jens Hansen), del fuldt navn i fornavn/efternavn, slet/omdøb/flyt kolonner.

**vCard**
- **Kompakt QR-kode:** QR-koden indeholder i dag hele kortet og kræver 31 mm. Valg "Kun navn, telefon og e-mail i QR-koden" (filen har stadig alt) giver en kode, der kan trykkes på et almindeligt visitkort.
- **Visitkort til print** (85 × 55 mm, A4-ark med skærelinjer, navn, kontakt og QR) – stort søgeord ("visitkort skabelon gratis") og naturlig forlængelse.
- Profilbillede i .vcf-filen (ikke i QR), sociale profiler.

**Evigheds-QR**
- Flere typer: placering (kort), begivenhed (kalender), WhatsApp.
- **Ramme med tekst** ("Scan mig", "Menu", "Wi-Fi") rundt om koden – meget efterspurgt; giver også en bro til QR-skilte i v2.

**Stregkoder**
- **ITF-14** (kartoner, GS1) – JsBarcode kan det allerede.
- **Tekst over stregkoden** (produktnavn/pris) til hyldeetiketter; farve og gennemsigtig baggrund.

**Favicon**
- **Lav fra bogstav/tekst** (ingen billedfil nødvendig – et af de mest brugte favicon-værktøjer), med systemskrifttyper (ingen skrifttyper sendes med) og baggrundsform.
- SVG-favicon, når kilden er SVG.

**Navnehjul**
- Vinder-vindue efter hvert drej med "Fjern fra hjulet" / "Behold" (som de store), i stedet for kun et afkrydsningsfelt.
- Farvetemaer (fx høj kontrast, pastel) og varighed (kort/normal/lang).

**Tilfældigt tal**
- "Træk næste" én ad gangen uden gentagelser på tværs af træk, med liste over trukne tal (lotteri, oplæsning) – deler logik med bankoplådernes opråber.

**Timer**
- Overtid: tæl op i rødt efter nul ("+0:23"), og valg af alarmlyd.

## C. På tværs
- **Én hovedhandling pr. værktøj skal være synlig uden at rulle** på 390 × 844 og 1280 × 800 – lav en e2e-test, der tjekker det for alle værktøjer.
- **Indtastningsfelter:** én fælles stil for alle inputtyper (inkl. number, date, time, search) og en test, der finder ustylede felter.
- **"Virker hos modtageren"-vejledninger** (som vCard og signatur) bør findes overalt, hvor output skal åbnes andre steder: favicon (hvor filerne lægges), CSV (import i regnskab/nyhedsbrev), faktura (send og bogfør).

## D. Bevidst ikke nu
Batch, Pro-funktioner, skabelonbiblioteker med andres logoer, gradient-QR (skader scanbarhed), emoji-favicons (emoji-billeder har ophavsret).
