# Beregner Norden – første version (7 beregnere, Danmark)

Suite nr. 4 på NoCloudKit. Målgruppe: almindelige danskere, lønmodtagere, små virksomheder og butikker. Indtægt: annoncer senere; ingen Pro i første version. Baggrund: `docs/PWA-portefolje-2027.md`, Suite 9, og `docs/SUITER.md`. Første version er kun dansk (dansk og engelsk side); norske og svenske regler kommer senere som egne faser.

Samme regler som de andre suiter: én fase ad gangen, rapport i `docs/rapporter/beregner-fase-<N>.md`, STATUS og BESLUTNINGER, CSP gælder, ingen nye tredjepartsscripts, CI med `gh` efter push. Forbrug: berørte tests undervejs, hele suiten én gang før STOP.

## Konkurrenter og vores vinkel (undersøgt 2026-11-24)
- **Nettoløn er ikke et tomt marked:** financer.dk og loen.dk har lønberegnere for 2026 med alle 98 kommuner, mellem-, top- og toptopskat, pension og ATP; nettocalc.com og Teamz Lab regner endda lokalt i browseren. Vi vinder ikke på "lokalt" alene her.
- **Moms- og procentberegnere** findes på mange små, annoncetunge sider uden forklaring.
- **Vores vinkel:** (1) **viser regnestykket** trin for trin med formel og kilde for hver sats ("Kilde: Skatteministeriet, gældende pr. 1.1.2026"), (2) **flere år side om side** – 2026 og 2027, så man kan se næste års løn (efterspurgt i december/januar), (3) ingen annoncestøj i selve beregneren, virker offline, (4) beregnerne hænger sammen med resten af NoCloudKit (avance → faktura, procent → CSV osv.), (5) dansk, der lyder dansk.
- **Ærlig grænse:** løn og skat er vejledende. Vi regner ikke forskudsopgørelse, fradrag for befordring/renter/fagforening m.m. i første version og siger det tydeligt.

## Navn og URL'er
Visningsnavn **Beregner Norden** (dansk side) / **Nordic Calculators** (engelsk side). Suite-side `/da/beregnere/` og `/en/calculators/`.

| # | Beregner | da | en |
| --- | --- | --- | --- |
| 1 | Momsberegner | `momsberegner` | `danish-vat-calculator` |
| 2 | Procentberegner | `procentberegner` | `percentage-calculator` |
| 3 | Løn efter skat | `loen-efter-skat` | `danish-salary-after-tax` |
| 4 | Avance og salgspris | `avanceberegner` | `markup-margin-calculator` |
| 5 | Lån og ydelse | `laaneberegner` | `loan-calculator` |
| 6 | Opsparing og renters rente | `renters-rente` | `compound-interest-calculator` |
| 7 | Arbejdsdage og helligdage | `arbejdsdage` | `danish-working-days` |

Ingen kollision med eksisterende slugs.

## Satser og data – vigtigste krav
- **Alle satser ligger i datafiler pr. år**, fx `src/data/dk/skat-2026.ts`, `skat-2027.ts`, `kommuner-2026.ts`, `kommuner-2027.ts`, `helligdage.ts`. Hvert tal har kilde (URL), dato for opslaget og status `endelig` eller `foreløbig`. Ingen satser skrevet direkte i beregnerne.
- **Hent satserne fra officielle kilder** (skm.dk, skat.dk, retsinformation.dk, atp.dk, Nationalbanken/Finanstilsynet) med WebFetch. Brug revisor-oversigter kun som krydstjek. **Stop-betingelse:** kan et tal ikke bekræftes fra en officiel kilde, eller er to kilder uenige, så skriv begge i rapporten og stop, før beregneren bruger tallet.
- **Kendte tal til krydstjek (2026, fundet af Claude, chat – skal stadig bekræftes officielt):** AM-bidrag 8 %; personfradrag 54.100 kr.; bundskat 12,01 %; mellemskat 7,5 % over 641.200 kr.; topskat 7,5 % over 777.900 kr.; toptopskat 5 % over ca. 2.592.500 kr. (skat.dk og Themis er ikke enige om de sidste hundreder – afgør det fra skm.dk); beskæftigelsesfradrag 12,75 %, maks. 63.300 kr.; jobfradrag 4,5 % af indkomst over 235.200 kr., maks. 3.100 kr.; skatteloft 44,57 % (kommuneskat + bundskat + mellemskat, ekskl. kirkeskat); gennemsnitlig kommuneskat ca. 25,05 %.
- **Test-ankre:** mellemskatten starter ved ca. 696.956 kr. før AM-bidrag (641.200 / 0,92) og topskatten ved ca. 845.543 kr. (777.900 / 0,92) uden pension – PwC's 2026-oversigt viser de samme tal.
- **2027:** Skatteministeriet har offentliggjort beløbsgrænserne for 2027 (reguleret 2,9 %; fx personfradrag 55.700, topskattegrænse 800.500, jobfradrag maks. 3.200, beskæftigelsesfradrag maks. 65.200 ifølge BDO), men regeringen har varslet en mulig fastfrysning. Brug 2027 som **foreløbig** med en synlig note ("Foreløbige satser – kan blive ændret ved lov"), indtil de er vedtaget. Kommuneskatter for 2027 bruges, når Skatteministeriets oversigt findes; ellers kun 2026.
- **"Gældende pr."-dato** vises på hver beregner, og en tydelig ansvarsfraskrivelse på løn og skat: "Vejledende beregning – ikke rådgivning. Din forskudsopgørelse hos Skattestyrelsen er det, der gælder."
- **Moms:** 25 % som standard med fri sats. Regeringen har varslet differentieret moms; skriv intet om det, før det er vedtaget.

## Fælles for suiten
- **Regnestykket vises altid** under resultatet: hvert trin med tal, formel og kilde. Det er hovedforskellen til konkurrenterne.
- Danske talformater overalt (`1.234,56 kr.`), både ind og ud; engelsk side med engelske formater, men danske kroner.
- Resultatet opdateres, mens man skriver; ingen "Beregn"-knap, medmindre beregningen er tung.
- **Del resultatet** som tekst (kopiér) – ingen links med tal i URL'en (personlige økonomital hører ikke hjemme i historik og logs).
- Intet gemmes, medmindre brugeren selv vælger "Husk mine valg" (fx kommune og kirkeskat i lønberegneren – aldrig lønnen).
- Sidestruktur, FAQ, "Sådan regner vi", JSON-LD (`WebApplication`, kategori `FinanceApplication` – tilføj den i `routes.ts`), OG-billeder, sitemap og Lighthouse ≥ 90 som de andre suiter. Krydslinks: avance ↔ moms ↔ faktura, procent ↔ moms, løn ↔ opsparing.

## 1. Momsberegner
- Tre retninger: læg moms til, træk moms fra, find momsen i et beløb inkl. moms. Sats 25 % eller valgfri.
- Flere linjer (fx en indkøbsliste) med total; kopiér som tekst.
- Forklar forskellen på "25 % af beløbet ekskl. moms" og "20 % af beløbet inkl. moms" – den hyppigste fejl.
- Tests: øre-afrunding, alle tre retninger, fri sats, negative beløb (kreditnota).

## 2. Procentberegner
- Fem regnestykker på én side: x % af y · x er hvor mange % af y · procentvis ændring fra a til b · læg x % til · træk x % fra. Plus procentpoint vs. procent forklaret.
- Hvert regnestykke viser formlen.
- Tests: grænseværdier, nul, negative, store tal, decimaler med komma.

## 3. Løn efter skat
- Input: bruttoløn (måned eller år), skatteår (2026 / 2027 foreløbig), kommune (98, søgbar), medlem af folkekirken (kirkeskat for kommunen), egen pension i % og arbejdsgivers pension i % (arbejdsgiveradministreret), ATP (fuldtid/deltid/ingen), valgfrit ekstra fradrag i kr./år (fx fagforening, befordring – samlet beløb med forklaring om, at det er et ligningsmæssigt fradrag).
- Beregning efter de officielle regler for året: AM-bidrag, personfradrag, beskæftigelses- og jobfradrag, kommune- og kirkeskat, bundskat, mellem-, top- og toptopskat, skatteloft. Følg skat.dk's beskrivelse af, hvilke beløb AM-bidrag og de enkelte skatter beregnes af (fx at arbejdsgiveradministreret pension er AM-bidragspligtig men fradrages i personlig indkomst). Citér reglen i koden.
- Output: nettoløn pr. måned og år, samlet skat i kr. og %, **marginalskat** (hvad du beholder af de næste 1.000 kr.), og en tabel med hvert trin. Sammenlign 2026 og 2027 side om side ("I 2027 får du ca. X kr. mere om måneden").
- Ikke med i første version (siges tydeligt): forskudsopgørelse, rentefradrag, befordringsfradrag beregnet fra km, aktie- og kapitalindkomst, børne- og ungeydelse, seniorfradrag, enlige forsørgere (eller med, hvis det er enkelt og sikkert – din vurdering i rapporten).
- Tests: test-ankrene ovenfor, nul og meget lav løn, løn lige under/over hver grænse, høj kommuneskat hvor skatteloftet rammer, toptopskat, uden kirkeskat, pension 0–20 %, alle 98 kommuner har en sats. Mindst 5 eksempler krydstjekkes mod en anerkendt beregner (fx financer.dk eller loen.dk) og forskelle forklares i rapporten.

## 4. Avance og salgspris
- Fra kostpris: salgspris ud fra **avance %** eller **dækningsgrad %**, med og uden moms. Fra kostpris og salgspris: avance, dækningsbidrag og dækningsgrad. Forklar forskellen på avance og dækningsgrad tydeligt (den klassiske fejl: 50 % avance er 33 % dækningsgrad).
- "Rund op til ,95 / ,00" valgfrit. Flere varer i en liste.
- Link: "Lav en faktura med disse priser" til fakturaen (ingen data i URL – brug samme sessionStorage-mønster som signatur → vCard).
- Tests: konvertering avance ↔ dækningsgrad, moms ind/ud, afrunding.

## 5. Lån og ydelse
- Annuitetslån: lånebeløb, rente (p.a.), løbetid, ydelser pr. år (12/4/1), etableringsomkostninger og gebyr pr. ydelse. Output: ydelse, samlede renter og omkostninger, **ÅOP** (beregnet efter EU-formlen i forbrugerkreditdirektivet, med kilde), afdragsplan (fold ud, download som CSV).
- Valgfrit: serielån og afdragsfrihed i de første år.
- Tests: kendte annuitetseksempler, ÅOP mod et officielt regneeksempel (fx Finanstilsynet/EU), rente 0 %, korte og lange løbetider.

## 6. Opsparing og renters rente
- Startbeløb, månedlig indbetaling, forventet afkast p.a., år, valgfri inflation (vis købekraft) og valgfri årlig stigning i indbetalingen. Graf (egen SVG, ingen chart-bibliotek nødvendigt) og tabel pr. år.
- "Hvor meget skal jeg spare op om måneden for at nå X kr.?" (omvendt beregning).
- Skat af afkast er ikke med i første version (siges tydeligt; aktiesparekonto m.m. kommer evt. senere).
- Tests: kendte værdier, 0 % afkast, omvendt beregning, inflation.

## 7. Arbejdsdage og helligdage
- Danske helligdage for et valgt år (beregnet ud fra påsken; store bededag er afskaffet fra 2024 – kontrollér og citér loven), plus 1. maj, grundlovsdag, juleaftensdag og nytårsaftensdag som valgfri fridage (de er ikke helligdage – forklar det).
- Antal arbejdsdage og arbejdstimer mellem to datoer (37 timer/uge som standard), dage mellem datoer, læg arbejdsdage til en dato.
- Download helligdage som kalenderfil (.ics).
- Tests: påskeberegning for mange år, kendte antal arbejdsdage, skudår, .ics-gyldighed.

## Faser og stop
- **B1:** suite-registrering, datafiler for 2026 (+ 2027 foreløbig) med kilder, momsberegner, procentberegner, løn efter skat. **STOP** (rapporten skal indeholde en tabel over alle satser med kilde og status).
- **B2:** avance og salgspris, lån og ydelse, opsparing, arbejdsdage, tekster/FAQ (da/en), OG-billeder, sitemap, Lighthouse ≥ 90, CI grøn. **STOP.**

## Vedligehold (skriv det i STATUS som fast punkt)
- **Hver december/januar:** nye satser, kommuneskatter og kirkeskatter i datafilerne, 2027 fra "foreløbig" til "endelig", nyt år tilføjet. Lav et lille script, der fejler i CI, hvis det aktuelle år mangler en datafil efter 15. januar.

## Senere
Kørselsgodtgørelse (statens takster), timeløn ↔ månedsløn, inflation og købekraft, elforbrug pr. apparat, brændstof og turpris, karaktergennemsnit med vægtning, enhedsomregner, BMI. Norge og Sverige (løn og moms) som egne faser.
