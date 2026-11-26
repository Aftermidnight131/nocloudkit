# Rapport: rettelser fra virkelighedstests (besked 032) – udgivet

Claude Code, 2026-11-26.

## Commits og CI
- `81600c8` Docs: besked 032 (dine ændringer i `docs/`, uændret).
- `87f5612` Rettelser fra virkelighedstests: CSV-injektion, mulig dublet, telefonformat, tegnsæt, vCard-profil og -advarsel, faktura-enhed og privatlivstekst.
- CI #39 (`87f5612`): **grøn** (startede automatisk ved pushet).
- Claude godkendte 2026-11-26 efter at have læst `excelCell` og testene. **`live` = `87f5612`** (`git push origin 87f5612:live`, fc4027e..87f5612, fremad) – den commit, CI #39 godkendte.

## 1. CSV-injektion i "Hent til dansk Excel"
`excelCell()` i `src/lib/csv/io.ts` bruges på alle celler **og** overskrifter i Excel-filen:
- En celle, der starter med `=`, `+`, `-`, `@`, tab eller CR, bliver til en formel, der kun returnerer teksten: `="…"` med fordoblede anførselstegn. Excel viser præcis det indtastede og udfører intet.
- Excel tillader højst 255 tegn i en tekst inde i en formel, så længere tekst deles i bidder på 250 tegn: `="…"&"…"`. Over 6.000 tegn bliver formlen for lang til Excel (grænsen er 8.192). Så bruges OWASP's `'`-præfiks i stedet.
- **Undtagelse:** Et helt tal i dansk format (`-1.250,00`, `+12`, `12.500,00`, `0,5`) forbliver et tal.
- Foranstillet 0 (`0800`) og `+`-numre med mindst 8 cifre (`+4520123456`) bevares som tekst, som før. Korte `+12` er nu et tal, som beskeden siger.
- "Hent som standard-CSV" er rå. FAQ'en ("Hvorfor ser æ, ø og å forkerte ud …") har fået én sætning om forskellen.

| Før (celle) | Efter (i Excel-filen) |
|---|---|
| `=1+1` | `="=1+1"` |
| `+45 61 23 45 6` | `="+45 61 23 45 6"` |
| `@SUM(A1)` | `="@SUM(A1)"` |
| `-1.250,00` | `-1.250,00` (tal) |
| `+12` | `+12` (tal) |
| `=HYPERLINK("http://x","klik")` | `="=HYPERLINK(""http://x"",""klik"")"` |
| `-2+3` | `="-2+3"` |
| `0800` | `="0800"` (som før) |
| `Søren` | `Søren` |

I selve CSV-filen bliver en celle med anførselstegn desuden pakket ind og fordoblet efter CSV-reglerne. `="=1+1"` står fx som `"=""=1+1"""`.

## 2. CSV – mindre rettelser
- **Mulig dublet:** Efter dubletfjernelsen markeres rækker med samme gyldige telefonnummer som "Mulig dublet (samme telefon)" (`possibleDuplicate`). Det sker i "markerede rækker", i fejlkolonnen og som en ny linje i statistikken. Rækkerne fjernes aldrig. Ulæselige numre tæller ikke med.
  - I testfilen markeres Annes to rækker.
  - I sitets eget eksempel bliver Jens Ærø og Åse Ødegård nu også markeret, for de har samme nummer (`31 22 33 44`). Det er korrekt efter reglen, men det er værd at vide.
- **Telefonformat:** I Excel-filen står danske numre i telefonkolonnen som `+45 20 12 34 56`. Standard-CSV beholder `+4520123456`, og udenlandske og ulæselige numre er uændrede.
- **Tegnsæt:** Linjen viser nu "Fundet: Windows-1252, …" i stedet for "WINDOWS-1252".

## 3. vCard
- **Advarslen:** Studiet bruger `fragileNoLogo`, `unscannableNoLogo` og `exportUnscannableNoLogo`, når der ikke er noget logo. Med logo bruges de gamle tekster, som nævner logoet.
  - vCard uden logo: "… kortet har mange oplysninger … Vælg "Kompakt QR-kode", eller tryk koden i mindst 30 × 30 mm."
  - QR-værktøjet uden logo: "… tryk koden større eller øg kontrasten." / "… brug mere kontrast".
- **Profilfelt** ("Profil (fx LinkedIn)" / "Profile (e.g. LinkedIn)", `type="url"`). **Valg:** `item1.URL:<url>` + `item1.X-ABLabel:LinkedIn`. Etiketten er værtsnavnet for andre sider, fx `github.com`.
  - iPhone (Kontakter) viser grupperede URL'er med `X-ABLabel` som en URL med egen etiket ("LinkedIn").
  - Google Kontakter kender ikke `X-SOCIALPROFILE`, men importerer `itemN.URL` som et websted.
  - `X-SOCIALPROFILE` sammen med en almindelig `URL` ville give en dublet på iPhone. Derfor er det én post på begge telefoner.
  - **Ikke afprøvet på en telefon:** Det bygger på, hvordan Apple og Google skriver og læser vCards. Det er værd at teste, når Jakob har telefonen fremme igen.
  - Feltet kommer med i .vcf-filen, i den fulde QR-kode og i "Del kortet", som deler .vcf-filen. Det kommer ikke med i den kompakte QR-kode.
  - Eksemplerne har tom profil, så eksempel-QR'en ikke bliver tættere.
  - Signatur → vCard overfører ikke LinkedIn, som hidtil ("sociale links kommer ikke med"). **Forslag:** Signaturens LinkedIn-felt kunne overføres til profilen.

## 4. Faktura – enheden på nye linjer
**Valg:** Alle nye linjer starter med standardenheden (`stk.`/`pcs`), også ved Enter og Ctrl+Enter og ved indsættelse fra regneark uden en enhedskolonne. Det er det samme overalt og let at forstå. Momsen arves stadig fra linjen ovenover, for det blev ikke rettet. Når man ændrer enheden på den sidste udfyldte linje, ændres den tomme linje under den ikke længere.

## 5. Privatlivstekst
"…ingen cookies, og ifølge Cloudflare gemmer den intet, der kan identificere dig; …". EN: "…no cookies, and according to Cloudflare it stores nothing that can identify you; …". Resten er uændret.

## Test
- Vitest: 272/272. Det inkluderer den nye `tests/unit/csv-injection.test.ts` (injektion i navn, firma og telefon, før/efter-eksempler, lange celler, overskrifter, rå standard-CSV, mulig dublet) og nye vCard-profiltests.
- Nye e2e-tests:
  - `csv.spec.ts`: Excel-filen uden formler, og mulig dublet med Anne.
  - `vcard.spec.ts`: profil i .vcf, fuld og kompakt QR på dansk og engelsk, og advarslen med og uden logo.
- Rettede e2e-tests: Excel-telefonformat, "Windows-1252", QR-tekster uden logo, 3 markerede rækker i eksemplet og standardenheden på nye fakturalinjer.
- Fuld e2e lokalt: 1.507 bestået, 93 sprunget over og 20 fejlet (39 min). 18 af de 20 var WebKit-nedbrud og -timeouts, og 2 var Chromium-mobil (pwa offline og den nye vCard-profiltest, timeout).
  - `--last-failed`: 17 bestået.
  - Tilbage er de tre kendte WebKit-tests på Windows (bankoplade-opråber og -pladetjek, CSP-gennemgang af alle sider). De fejlede også lokalt før denne besked.
  - Den nye vCard-profiltest har fået 60 s, fordi den henter to QR-koder og en .vcf.
