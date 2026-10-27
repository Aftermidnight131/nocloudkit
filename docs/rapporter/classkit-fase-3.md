# ClassKit K3 – bankoplader og ord-bingo (+ besked 020 og 021)

**Status:** STOP efter K3. ClassKit's første version er færdig (7 værktøjer). Venter på **CI-resultatet** (kørsel #17 og de nye commits) og på næste besked. Besked 022 (faktura) ligger klar og er ikke påbegyndt.
**Lokalt:** typecheck 0 fejl, Vitest 189/189, Playwright 941 ✓ + 2 enkeltstående timeouts i uændrede værktøjer (favicon-ZIP på Chromium mobil, QR med logo på WebKit mobil), begge bestået ved genkørsel (6/6 og 36/36). Chromium + WebKit, desktop og mobil; Firefox kun i CI. Licenstjek OK, ingen nye afhængigheder.
**Commits:** `227c20c` timerens forvalg (inkl. besked 020) · `1f5271e` vCard: vejledning til modtageren · `7fe9593` + `4ce761c` Signatur (besked 021) · "ClassKit K3: bankoplader og ord-bingo".

## Besked 020
- Timerens forvalg starter uret med det samme; "Egen tid" kræver stadig Start.
- **vCard:** foldbar "Sådan åbner modtageren kortet" ved download-knappen (iPhone, Android, Google Kontakter, Outlook, Windows uden Outlook), FAQ "Hvorfor kan jeg ikke åbne .vcf-filen på min pc?" og "Del kortet" (Web Share API med filen), som kun vises, hvor browseren kan dele filer.
- **CHARSET er ikke tilføjet.** Klassisk Outlook læser efter flere rapporter filer uden `CHARSET` i Windows' gamle tegnsæt, og `CHARSET=UTF-8` er den kendte løsning. Men det kunne ikke testes her: Outlook (classic) er installeret, men har ingen profil og lukker uden at vise kortet (at oprette en konto var uden for opgaven), og iPhone, Android og Google Kontakter kræver enheder/konti. **Testfiler med og uden** ligger i `docs/test-filer/vcard/` med en kort vejledning. Siger din test "uden fejler i Outlook, med virker alle fire steder", tilføjer jeg `CHARSET=UTF-8` på felter med æøå.

## Besked 021 (signatur)
Hilsen over navnet (faste eller egen tekst, escapes, egen tekst gemmes aldrig), etiketter foran alle linjer inkl. adresse (fulde/korte/ingen), telefonnumre i par med rent `tel:`-link (dansk regel nu i `src/lib/phone.ts`, delt med CSV-renseren) og Gmail-trin om "--". Gmails danske menutekst kunne ikke bekræftes uden login, så trinnet beskriver indstillingen med ord. **Fejl undervejs:** `7fe9593` blev pushet med 2 typefejl (min kommandokæde stoppede ikke på `astro check`); rettet i `4ce761c` lige efter.

## K3
- **Bankoplader** (`/da/bankoplader/`, `/en/bingo-card-generator/`): dansk banko (90) og bingo (75), 1–500 plader, ingen to ens, id `A-017`, valgfri overskrift, PDF (banko 3 pr. side, bingo 2 eller 4) med stiplede skærelinjer og tekst, der kan udtrækkes. Forhåndsvisning af en plade. Opråber (alle tal uden gentagelser, tavle med trukne tal, bogstav ved bingo 75, tavletilstand, runden huskes ved genindlæsning, "Ny runde" med to klik) og pladetjek (rækker/fuld plade og manglende tal) for de seneste 5 sæt på enheden.
- **Ord-bingo** (`/da/ordbingo/`, `/en/word-bingo-generator/`): 3×3/4×4/5×5 (fri midte), 1–60 plader (standard 30), 9–100 ord à højst 40 tegn, advarsel ved for få ord eller ens ord på alle plader, PDF (2 eller 4 pr. side) med opråberliste, opråber og pladetjek. Ordlisten kan gemmes som "liste" i samme lager og backup som klasserne.
- Tekster/FAQ på dansk og engelsk, forside, suite-side og privatliv (hvad bankopladerne gemmer), delingsbilleder til alle ClassKit-værktøjer, sitemap automatisk. Talfelter (`type="number"`) har nu samme stil som andre felter.
- Tests: pladeregler over 10.000 plader af hver slags, unikhed, opråber, pladetjek, ord-plader, PDF-tekst (pdf.js) i unit- og e2e-tests, mobil uden vandret rulning.

## Lighthouse
Alle 16 ClassKit-sider (suiteside + 7 værktøjer × da/en) giver **100 i alle fire kategorier** på mobil og desktop (32 målinger). I samme kørsel lå to ældre sider under 90 på mobil (QR da 86, stregkode da 70); en genmåling gav 93/100 og 100/100, så det var støj fra de første målinger. `npm run lighthouse` måler nu også ClassKit og kan begrænses til udvalgte sider (`npm run lighthouse -- /da/timer/`; fra Git Bash omskrives stier, så brug PowerShell).

## Åbne spørgsmål
1. CI-resultatet (#17 og de nye commits).
2. vCard-testfilerne i Outlook, iPhone, Android og Google Kontakter – afgør `CHARSET`.
3. Print en side bankoplader og en side ord-bingo i 100 %: skærelinjer, læsbarhed og lange ord.
4. Besked 022 (faktura-forhåndsvisning og hurtige linjer) er næste opgave, når du siger til.
5. Forslag til `docs/SUITER.md`: ClassKit-status "første version færdig (7 værktøjer)".
