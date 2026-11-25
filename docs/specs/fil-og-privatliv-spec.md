# Fil & Privatliv – første version (6 værktøjer)

Suite nr. 4 på NoCloudKit og næste suite efter lanceringen (kursskifte 2026-11-24). Målgruppe: alle, der arbejder med dokumenter, billeder og persondata – privatpersoner, små kontorer, rådgivere, lejere og jobsøgere. Indtægt: Pro senere (ingen låse før salget er åbent). Baggrund: `docs/reviews/gemini-2026-11-25.md`, `docs/reviews/claude-vurdering-af-gemini-2026-11-25.md` og `docs/SUITER.md`.

**Bygges først, når sitet er live** (kodefrys på nye suiter indtil lanceringen). Samme regler som de andre suiter: én fase ad gangen, rapport i `docs/rapporter/fil-fase-<N>.md`, STATUS og BESLUTNINGER, kun MIT/Apache-2.0/BSD/ISC, CSP gælder (ret koden, ikke politikken), CI med `gh`, forbrugsreglerne i `CLAUDE.md`.

## Konkurrenter og vores vinkel (undersøgt 2026-11-24/25)
- **AI-anonymisering er ikke et tomt marked.** Flere gratis browserudvidelser gør det lokalt og direkte i ChatGPT/Claude/Gemini: Privatiser (pseudonymer, gendanner originaler ved kopiering), promptShield (også filer), Rescriber (lokal PII-model på ca. 30–50 MB), NICH (lokal BERT-model) og flere. De er bygget til amerikanske/engelske mønstre.
  - **Vores vinkel:** (1) **danske mønstre** – CPR, CVR, reg.- og kontonumre, DK-IBAN, danske telefonnumre, nummerplader, postnumre; (2) **ingen installation** – mange arbejdscomputere må ikke installere udvidelser, men alle har en browser; (3) virker også på **PDF'er**; (4) samme motor genbruges i CareerKit og senere i DevKit (log-/.env-renser).
- **Sikker ID-kopi:** Hollands regering har en gratis app (KopieID), der laver en kopi af ID med overstregede felter, og tyske forbrugerråd anbefaler vandmærke på ID-kopier. Vi har ikke fundet et dansk sidestykke – en reel åbning.
- **PDF-værktøjer:** iLovePDF, Smallpdf og Adobe online kræver upload af dokumentet. Vores vinkel: dokumentet forlader aldrig computeren, og overstregning **kontrolleres** bagefter.
- **Ærlige grænser** (siges på siderne): navne i fri tekst findes ikke pålideligt uden en sprogmodel – brugeren skal selv gennemse; ingen OCR af scannede dokumenter i første version; en tegnet underskrift er ikke en kvalificeret elektronisk signatur (MitID); nogle modtagere (fx banker efter hvidvaskloven) kan kræve en ikke-overstreget ID-kopi.

## Navn og URL'er
Visningsnavn **Fil & Privatliv** / **Files & Privacy**. Suite-side `/da/fil-og-privatliv/` og `/en/files-and-privacy/`.

| # | Værktøj | da | en |
| --- | --- | --- | --- |
| 1 | Anonymisér tekst før AI | `anonymiser-tekst` | `anonymize-text-for-ai` |
| 2 | Sikker kopi af ID | `sikker-id-kopi` | `secure-id-copy` |
| 3 | Slør billede | `sloer-billede` | `redact-image` |
| 4 | Saml og opdel PDF | `saml-pdf` | `merge-split-pdf` |
| 5 | Udfyld og underskriv PDF | `underskriv-pdf` | `fill-sign-pdf` |
| 6 | Overstreg PDF | `overstreg-pdf` | `redact-pdf` |

Ingen kollision med eksisterende slugs.

## Fælles for suiten
- **Filer læses kun i browseren.** Ingen netværkskald under brug (samme test som DevKit: testen fejler ved enhver forespørgsel), intet gemt uden aktivt valg. "Ryd alt" og rydning ved `pagehide` som i DevKit.
- **Versioneret JSON-skema for brugerens egne indstillinger** fra start (B2B-forberedelse, `docs/reviews/gemini-2026-11-25-tillaeg-b2b.md`): egne ordlister til anonymisøren, standard-vandmærketekst, farver. Format `nocloudkit-profil` med `version`, eksport/import som fil, ingen indhold fra dokumenter. Ingen firmaprofil-funktion i første version – kun et skema, der kan bære den senere.
- **Biblioteker:** `pdfjs-dist` (Apache-2.0) til visning og tekstudtræk – med `isEvalSupported: false`, så CSP ikke skal åbnes for eval; Web Worker fra egen oprindelse. `pdf-lib` (MIT) til ændring af PDF'er – men den officielle pakke vedligeholdes ikke længere aktivt; vurdér en vedligeholdt fork (fx `@cantoo/pdf-lib`), citér `license`-feltet i rapporten og vælg. Ingen andre nye afhængigheder uden licenstjek.
- **Store filer:** tunge opgaver i Web Worker med fremskridt og Annullér (mønstret fra DevKit). Grænse og forventet tid skrives på siden.
- **Kædede handlinger forberedes:** resultatet kan sendes videre til et andet værktøj i suiten i samme fane (sessionStorage/IndexedDB som signatur → vCard), fx Slør billede → Saml PDF. Kun hvor det er enkelt i første version.
- Sidestruktur, FAQ, "Sådan gør du", JSON-LD, OG-billeder, sitemap, Lighthouse ≥ 90, mobil-rækkefølge og "hovedhandling over folden" som de andre suiter.

## 1. Anonymisér tekst før AI
- Indsæt tekst (eller vælg en tekst-PDF – tekstudtræk med pdf.js; scannede PDF'er giver en tydelig besked).
- Finder og erstatter med faste pladsholdere (`[PERSON_1]`, `[CPR_1]`, `[EMAIL_1]`, `[TLF_1]`, `[KONTO_1]` …), så samme værdi altid får samme pladsholder:
  - CPR (DDMMÅÅ-XXXX og uden bindestreg, kun gyldige datoer; brug ikke modulus 11 som krav), CVR (8 cifre med "CVR" i nærheden), danske telefonnumre (+45/0045/8 cifre), e-mail, reg.- og kontonummer, IBAN (DK og andre, med mod-97-tjek), betalingskortnumre (Luhn), danske nummerplader, IP-adresser, postnummer + by, valgfrit URL'er og datoer.
  - **Egne ord:** brugeren indtaster navne, firmaer, sagsnumre (gemmes kun ved aktivt valg, i profil-skemaet).
  - **Navne:** kun simple, forklarede tegn (ord efter "Hej", "Kære", "Med venlig hilsen", titler) som *forslag*, brugeren godkender. En dansk fornavneliste må kun bruges, hvis licensen tillader det (fx Danmarks Statistik) – ellers ikke.
- Visning: teksten med markeringer, hver fund kan slås fra/til, liste over fund pr. type, "Kopiér anonymiseret tekst".
- **Gendan originaler:** indsæt AI'ens svar, og pladsholderne erstattes med de rigtige værdier. Koblingen ligger kun i hukommelsen; valgfri eksport som fil med tydelig advarsel (filen indeholder originalerne).
- Tekst på siden: "Gennemse altid teksten selv – værktøjet finder mønstre, ikke alt." Aldrig "100 %" eller "GDPR-sikker".
- Tests: hvert mønster med positive og negative eksempler (fx datoer, der ligner CPR; tal, der ligner telefonnumre), konsistente pladsholdere, gendannelse inkl. AI-svar, der har ændret rækkefølge eller bøjning ("[PERSON_1]s"), store tekster i Worker, ingen netværkskald.

## 2. Sikker kopi af ID
- Indlæs foto eller PDF af pas, kørekort eller sundhedskort (på mobil også direkte fra kameraet).
- Træk sorte felter (standard) over CPR, dokumentnummer m.m. Ingen automatisk genkendelse i første version.
- **Vandmærke:** diagonal, gentaget tekst over hele billedet – fx "Kun til [modtager] · [formål] · [dato]" – med justerbar størrelse og gennemsigtighed; skal også dække fotoet. Forslag til tekst, aldrig tom som standard.
- Output JPG, PNG eller PDF. Billedet tegnes om på canvas, så EXIF/GPS og andre metadata altid er væk – vis det ("Placering og kamerainfo er fjernet").
- Kort vejledning: send kun ID, når det er nødvendigt; nogle modtagere kan lovligt kræve en ren kopi.
- Tests: metadata væk (læs EXIF fra testbillede før/efter), vandmærke dækker hele fladen, overstregning er uigennemsigtig (pixelværdier), mobil-kamera-input findes, PDF-output.

## 3. Slør billede
- Indsæt (Ctrl+V), træk ind eller vælg et billede/skærmbillede. Træk felter, og vælg **sort felt** (standard), stærk pixelering eller sløring.
- Forklar på siden, at let pixelering og sløring af tekst kan gendannes med kendte metoder – derfor sort felt som standard, og pixelering/sløring tilføjer støj og stor blokstørrelse.
- Kopiér direkte til udklipsholderen eller hent; metadata fjernes som i punkt 2.
- Tests: felter bages ind (originalpixels kan ikke findes i output), kopi til udklipsholder i Chromium, store billeder.

## 4. Saml og opdel PDF
- Træk flere PDF'er ind → sideoversigt med miniaturer (pdf.js) → træk for at sortere, rotér, slet, udtræk udvalgte sider, del ved sidetal eller i enkelte sider (ZIP med fflate).
- Krypterede PDF'er: tydelig besked (åbn med adgangskode, hvis pdf-lib/pdf.js kan; ellers forklar).
- Tests: rækkefølge og rotation bevares, sider med formularer og bogmærker, 200 sider uden at fryse, ZIP-output.

## 5. Udfyld og underskriv PDF
- Vis siderne; placér tekst, dato, kryds og underskrift (tegn med mus/finger, skriv med håndskriftslignende systemskrift, eller indsæt billede). Flyt og skalér.
- Udfyld eksisterende formularfelter (AcroForm), hvis PDF'en har dem.
- "Gør endelig" flader indholdet ind i siden (valgfrit).
- Tekst på siden: en tegnet underskrift er ikke en kvalificeret elektronisk signatur; hvad den bruges til, afgør modtageren.
- "Husk min underskrift" kun ved aktivt valg, lokalt, kan slettes.
- Tests: felter fyldes og bevares, placering på roterede sider, æøå i tekst (indlejret skrift), PDF åbner i pdf.js og indeholder teksten.

## 6. Overstreg PDF
- Markér områder eller søg efter tekst (fx et CPR-nummer, en kundes navn) og overstreg alle forekomster.
- **Destruktivt:** sider med overstregning rasteriseres i valgt opløsning (standard 200 dpi), så teksten under felterne er væk; resten af dokumentet kan bevares som tekst. Metadata (forfatter, titel, XMP) fjernes, og valgfrit alle sider rasteriseres.
- **Kontrol bagefter:** værktøjet udtrækker teksten fra resultatet og søger efter de overstregede ord/tal. Findes noget, vises en tydelig fejl, og filen hentes ikke uden aktivt valg (samme princip som QR'ens scan-tjek).
- Tests: overstreget tekst kan ikke udtrækkes, metadata væk, søg-og-overstreg rammer alle forekomster, kontrollen fanger en bevidst fejl.

## Faser og stop
- **F1:** suite-registrering, fælles Worker/fil-indlæsning, profil-skema, anonymisér tekst, sikker ID-kopi, slør billede. **STOP.**
- **F2:** saml og opdel PDF, udfyld og underskriv PDF, overstreg PDF, tekster/FAQ (da/en), OG-billeder, sitemap, Lighthouse ≥ 90, CI grøn. **STOP.**

## Senere (efter data)
Dokument-sammenligner (PDF/CSV/tekst-diff, fx `diff` BSD-3), billedkomprimering og -konvertering, billeder ↔ PDF, fjern metadata fra PDF/billeder som selvstændigt værktøj, filkryptering med WebCrypto (ingen egen krypto), automatisk genkendelse af felter på ID, lokal navnegenkendelse med en lille model (kun med tilladt licens og acceptabel størrelse), firmaprofiler og kontorlicens (B2B-sporet).
