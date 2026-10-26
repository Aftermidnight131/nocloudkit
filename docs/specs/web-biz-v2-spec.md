# Spec: Web & Biz – version 2

Bygger videre på weekend-versionen (`web-biz-weekend-spec.md`) og beskederne i `docs/beskeder/`. Startes først, når weekend-versionen er live, og Jakob skriver "start v2".

Samme regler som før: én fase ad gangen, stop og rapportér til `docs/rapporter/v2-fase-<N>.md`, kun MIT/Apache-2.0/BSD/ISC, alt kører lokalt.

## Den endelige suite (9 værktøjer)

| # | Værktøj | Slug (da / en) | Hvornår |
| --- | --- | --- | --- |
| 1 | Evigheds-QR | qr-kode-generator / qr-code-generator | Weekend |
| 2 | vCard-visitkort | vcard-visitkort / vcard-business-card | Weekend |
| 3 | Stregkode-generator | stregkode-generator / barcode-generator | Weekend |
| 4 | Favicon-generator | favicon-generator / favicon-generator | Weekend |
| 5 | CSV-renser | csv-renser / csv-cleaner | Weekend |
| 6 | E-mailsignatur | e-mailsignatur / email-signature-generator | Weekend |
| 7 | Faktura og tilbud | faktura-generator / invoice-generator | V2 fase 1 |
| 8 | QR-skilte til print | qr-skilte / qr-code-signs | V2 fase 2 |
| 9 | UTM-linkbygger | utm-link-bygger / utm-builder | V2 fase 2 |

**Fravalgt og flyttet** (byg ikke i Web & Biz): fragtseddel-konverter (droppet), dokument-underskriver (hører til Fil & PDF), pris- og avanceberegner (hører til Beregner Norden), QR-menukort (erstattet af QR-skilte), etiketark-printer (bliver en funktion i QR og stregkoder).

---

## V2 fase 1 – Faktura og tilbud

**Fakturaens indhold** følger kravene til en fuld faktura i momsbekendtgørelsens § 58, stk. 1:
- fakturadato
- fortløbende fakturanummer
- sælgers CVR/SE-nummer, navn og adresse
- købers navn og adresse
- mængde og art af varer/ydelser
- leveringsdato, hvis den afviger fra fakturadatoen
- beløb ekskl. moms, enhedspris ekskl. moms og evt. rabat
- momssats og momsbeløb

Valider, at felterne er udfyldt, før PDF kan hentes, og fortæl tydeligt, hvad der mangler.

**Funktioner**
- Faktura og tilbud. Et tilbud kan med ét klik laves om til en faktura.
- Nummerserier: fortløbende, med valgfrit startnummer og præfiks (fx `2027-001`). Advar ved dublet.
- Moms: 25 % som standard, linjer uden moms, og indstillingen "Ikke momsregistreret" med fritekst til begrundelse (så vises ingen moms).
- Valuta: DKK som standard, EUR som valg.
- Betalingsoplysninger: reg.- og kontonummer, IBAN/BIC, betalingsfrist i dage, fritekst.
- Eget logo og accentfarve. 2 skabeloner gratis.
- Gemte kunder og produkter.
- Output: tekstbaseret PDF i A4 (teksten kan markeres og søges i), filnavn `faktura-<nummer>.pdf`.
- Sprog på selve fakturaen: dansk eller engelsk, uafhængigt af sidens sprog.

**Data og backup (obligatorisk)**
- Alt gemmes i IndexedDB i browseren.
- Knapperne "Gem backup" (én JSON-fil med alt) og "Indlæs backup". Vis en påmindelse, hvis der ikke er taget backup i 30 dage, eller der er lavet 5+ nye fakturaer siden sidste backup.
- Forklar på siden: data ligger kun i denne browser på denne enhed.

**Tekst på siden**
- Tydeligt: "Dette er ikke et bogføringssystem. Fakturaer skal stadig bogføres." og at brugeren selv er ansvarlig for indholdet.
- Ingen påstande om, at fakturaen "opfylder alle krav" – kun at den indeholder felterne fra § 58.

**Tests**
- Momsberegning og afrunding på linje- og totalniveau (øre), inkl. rabat og blandede linjer med/uden moms.
- Nummerserie: fortløbende, dubletadvarsel, nyt år med nyt præfiks.
- Backup: eksport → slet data → import giver identisk indhold.
- PDF: tekst kan udtrækkes, og alle § 58-felter står i den.

**Åbne spørgsmål til Jakob (stop før fasen, hvis de ikke er besvaret i en besked)**
1. Hvor går grænsen mellem gratis og Pro? Forslag: gratis = alle funktioner, op til 5 gemte kunder og 10 gemte produkter; Pro = ubegrænset + flere skabeloner.
2. E-faktura (OIOUBL) til det offentlige: ikke med i v2 – OK?

---

## V2 fase 2 – QR-skilte, UTM-bygger og etiketark

**QR-skilte til print** (genbruger QR-modulet inkl. scan-tjek)
- Skabeloner: Wi-Fi ("Gratis Wi-Fi – scan for at komme på"), Menukort ("Scan for menu"), Anmeldelse ("Anmeld os"), Kontakt (vCard).
- Brugeren redigerer overskrift, undertekst, farver og logo.
- Formater: A4, A5 og bordkort A6 til foldning (to sider spejlet, så teksten vender rigtigt på begge sider).
- Output: PDF klar til print. Scan-tjekket køres på koden i den størrelse, den trykkes i.
- Ingen andres logoer eller varemærker i skabelonerne (fx Google, Trustpilot, MobilePay).

**UTM-linkbygger**
- Felter: URL, `utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`.
- Forudindstillinger, fx "QR på flyer" (medium `qr`, source `flyer`), "QR på bordkort", "Nyhedsbrev".
- Bevar eksisterende parametre og `#`-anker i URL'en. Anbefal små bogstaver og advar ved mellemrum.
- Knap "Lav QR-kode" åbner QR-værktøjet med linket udfyldt (via URL-parameter, intet gemmes udenfor browseren).
- Forklaring på siden: sådan ser du scanningerne i Google Analytics 4 eller et andet analyseværktøj. Det er svaret på "dynamiske koder kan måle scanninger".
- På QR-siden: et link "Vil du kunne måle scanninger? Byg et sporingslink" til UTM-byggeren.

**Print på etiketark** (funktion i QR og stregkoder, Pro)
- Skabeloner for mindst tre almindelige A4-ark (fx Avery L7160 med 21 etiketter, L7163 med 14, L7651 med 65). Mål og marginer skal tjekkes mod producentens datablad – stop og spørg, hvis de ikke kan bekræftes.
- Vælg startposition på arket (så halvbrugte ark kan genbruges).
- Output: PDF i 100 % skala, med en tydelig note om at printe uden "tilpas til side".

---

## V2 fase 3 – Batch fra CSV (Pro)

- QR: upload CSV med en kolonne til indhold og evt. en til filnavn. Output: ZIP med én fil pr. række (PNG/SVG) eller ét PDF-ark med etiketter.
- Stregkoder: samme, med validering af kontrolciffer pr. række og en rapport over afviste rækker.
- Hver kode i en batch scan-tjekkes. Rækker, der fejler, kommer ikke med i ZIP-filen og står i rapporten.
- Genbrug CSV-læseren fra CSV-renseren (separator og tegnsæt).
- Test: 500 rækker uden at browseren fryser (brug en Web Worker).

---

## V2 fase 4 – Pro-licens

**Forudsætninger (Jakob):** konto hos en Merchant of Record (Lemon Squeezy eller Paddle) godkendt, produkt oprettet, pris besluttet, og afklaret hvilket CVR der sælges under. Stop før fasen, hvis det ikke er på plads.

- Købsknap åbner udbyderens checkout. Licensnøglen aktiveres online én gang via udbyderens licens-API og gemmes lokalt; derefter virker Pro offline.
- Hvis licens-API'et ikke kan kaldes direkte fra browseren (CORS), må der laves én lille Cloudflare Pages Function, der kun videresender aktiveringen. Ingen anden backend.
- Pro låser op for: ubegrænsede kunder/produkter og alle skabeloner i fakturaen, alle QR-skilte-formater, print på etiketark og batch fra CSV.
- Gratis-versionen skal stadig være brugbar for sig selv. Pro-funktioner vises med et diskret "Pro"-mærke, ikke som pop-ups.
- Side `/da/pro/` + `/en/pro/` med pris, hvad der er med, "engangskøb – intet abonnement" og refusionsvilkår.
- **Privatlivsteksten** (`pages.privacy` i `src/i18n/*.json`) siger i dag "ingen annoncer" og "ingen scripts fra tredjeparter". Den skal opdateres, før annoncer eller udbyderens checkout tilføjes (besked 005).

---

## V2 fase 5 – Tekster og SEO

- Landingstekster, "Sådan gør du" og FAQ for værktøj 7–9 på dansk og engelsk (samme mønster som de første 6).
- Opdater suite-siden, menuen, footeren og sitemap.
- Lighthouse ≥ 90 i alle fire kategorier på de nye sider.

## Noteret efter V2 fase 1 (2026-10-26)
- **Kreditnota** mangler og bør komme tidligt, når Web & Biz udbygges: en faktura må ikke rettes eller slettes, efter den er sendt – den krediteres. Registret har allerede feltet "Type".
- Sletning/arkivering af gamle dokumenter.
