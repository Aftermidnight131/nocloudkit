# ClassKit – første version (7 værktøjer)

Suite nr. 2 på NoCloudKit. Målgruppe: lærere, pædagoger, trænere og alle, der står foran en gruppe (også plejehjem og foreninger). Indtægt: annoncer senere; Pro (lærer) og skolelicens senere – se "Pro senere" nederst. Baggrund og den fulde liste på 12 værktøjer: `docs/PWA-portefolje-2027.md`, Suite 6.

Samme regler som Web & Biz: én fase ad gangen, stop ved hvert STOP, rapport i `docs/rapporter/classkit-fase-<N>.md`, opdatér STATUS og BESLUTNINGER, kun MIT/Apache-2.0/BSD/ISC, alt kører lokalt, ingen nye tredjepartsscripts. CSP fra besked 016 gælder; ret koden, ikke politikken.

## Konkurrenter og vores vinkel (undersøgt 2026-10-26)
- **Wheel of Names** (~19 mio. besøg/md) og **Wordwall** (~46 mio.) dominerer. Wordwalls gratis plan giver kun 3 egne aktiviteter og ingen udskrift (TeachersFirst, nov. 2025). **Classroomscreen** koster fra 29,90 $ pr. lærer pr. år, og lærere nævner selv, at de betaler af egen lomme (Capterra).
- **Dansk søgning** på navnehjul/lykkehjul domineres af maskinoversatte sider ("Navnehjulsspinner" fra AhaSlides). Til **bankoplader** fandt søgningen ingen god dansk generator. Det er en reel åbning for naturligt dansk og dansk banko.
- **Vores vinkel:** alt er gratis uden loft på antal klasser eller udskrifter, elevnavne forlader aldrig lærerens computer, tavletilstand overalt, dansk der lyder dansk, og dansk banko med opråber og pladetjek. Vi laver ikke funktioner med elevernes egne enheder (kræver server).

## Navn og URL'er
- Visningsnavn foreløbigt **ClassKit**. Bemærk: Apple har en udviklerramme, der hedder ClassKit. Navnet bruges derfor kun som visningsnavn og ikke i URL'er, så det kan skiftes senere uden omdirigeringer.
- Suite-side: `/da/undervisning/` og `/en/classroom-tools/`.
- Værktøjerne ligger direkte under sproget som altid:

| # | Værktøj | da | en |
| --- | --- | --- | --- |
| 1 | Navnehjul | `navnehjul` | `wheel-spinner` |
| 2 | Holdinddeler | `holdinddeler` | `team-generator` |
| 3 | Timer og stopur | `timer` | `classroom-timer` |
| 4 | Terning og mønt | `kast-terning` | `dice-roller` |
| 5 | Tilfældigt tal | `tilfaeldigt-tal` | `random-number-generator` |
| 6 | Bankoplader | `bankoplader` | `bingo-card-generator` |
| 7 | Ord-bingo (egne ord) | `ordbingo` | `word-bingo-generator` |

Ingen af disse slugs må kollidere med eksisterende. Brug ikke andre sites' varemærker i URL'er eller titler (fx "Wheel of Names"); generiske ord som "wheel spinner" er fine.

## Fælles for suiten
- **Tavletilstand** i alle værktøjer: én knap ("Fuld skærm", også tasten F) til fuld skærm, hvor menu, tekster, FAQ og footer skjules, så kun hjulet, uret, tallet eller opråberen fylder skærmen, med stor tekst og høj kontrast. `Esc` forlader den. Resultatet er læseligt fra bagerste række på en smartboard.
- **Tilfældighed:** altid `crypto.getRandomValues` med fordeling uden skævhed (rejection sampling, ikke `% n`). Én fælles funktion i `src/lib/random.ts` med unit-tests: fordeling over mange træk inden for statistiske grænser, grænseværdier, ingen gentagelse, når det er valgt.
- **Mine klasser:** navnelister med et navn (fx "7.A") bruges af navnehjul og holdinddeler (og senere siddeplan, tilfældig elev m.fl.). Øverst i hvert værktøj, der bruger navne, er der én fælles vælger "Klasse: 7.A ▾", så læreren aldrig skal indsætte listen igen. Sidst valgte klasse huskes. Gemmes kun efter aktivt valg ("Gem som klasse") i `localStorage` (`nocloudkit:classes`). Backup som JSON-fil (eksport/import) og "Slet alle klasser". Elevnavne forlader aldrig enheden; siden siger det tydeligt. Lov intet om databehandleraftaler eller GDPR-godkendelse.
- **Lyd:** genereres med Web Audio (ingen lydfiler, ingen tredjepart): tik-tik på hjulet, kort signal ved resultat, alarm på timeren. Til som standard i hjul, timer og opråber (lyd starter kun efter lærerens klik), med én tydelig lydknap; valget huskes i `localStorage`.
- **Bevægelse:** respektér `prefers-reduced-motion` (ingen snurre-/rulleanimation, kun resultat).
- **Tilgængelighed:** resultater annonceres i `aria-live`, alt kan betjenes med tastatur (mellemrum/Enter starter), fokus bevares i tavletilstand.
- **Eksempel ved første visning** (som Web & Biz): fx navnehjul med 8 fiktive navne, så siden virker uden input. Ryddes som i vCard.
- Sidestruktur, FAQ, "Sådan gør du", JSON-LD, OG-billeder, sitemap og Lighthouse ≥ 90 som i Web & Biz.

## 1. Navnehjul
- Navne ét pr. linje (eller indsæt fra regneark), op til 500. Dubletter tilladt med advarsel.
- Hjul tegnet på canvas med kontrastfarver; navne forkortes pænt ved mange felter. Snurrer 3–6 s med aftagende fart; vinderen bestemmes **før** animationen af `random.ts`, og animationen lander præcist på den.
- Vinder vises stort. Valg: "Fjern vinderen fra hjulet" (tilfældig elev uden gentagelser) og "Nulstil".
- Historik for denne session (de sidste 20).
- Vælg en gemt klasse eller gem listen som klasse.
- Tests: vinderen er den, animationen lander på; fjern-vinder tømmer hjulet uden gentagelse; 1 og 500 navne; æøå og lange navne; reduced motion.

## 2. Holdinddeler
- Input: navneliste eller gemt klasse. Valg: antal hold **eller** antal personer pr. hold. Ujævne tal fordeles, så holdene højst afviger med én.
- Regler: "må ikke være sammen" og "skal være sammen" (par). Løses med tilfældig fordeling og genforsøg; er reglerne umulige, vises hvilke regler der støder sammen. Aldrig en stille fejl.
- Valgfrit: holdnavne (Hold 1, 2 … eller farver) og "fordel igen".
- Eksport: kopiér som tekst og print (A4, læselig). Tavletilstand viser holdene stort.
- Tests: holdstørrelser, regler overholdes over mange kørsler, umulige regler giver besked, 2–200 personer.

## 3. Timer og stopur
- Nedtælling med forvalg (1, 3, 5, 10, 15 min) og fri indtastning (mm:ss op til 3 timer). Stopur med omgange.
- Stor visning med cirkel, der tømmes. Tid beregnes fra tidsstempler (ikke ved at tælle intervaller), så den er præcis i en baggrundsfane. Fanens titel viser resttiden.
- Ved nul: blinkende visning og lyd, hvis slået til. Skærmen holdes tændt med Wake Lock, hvis browseren understøtter det (ellers intet).
- Tastatur: mellemrum start/pause, R nulstil.
- Tests: præcision med falske timere (Playwright clock), pause/genoptag, baggrundsfane, titel.

## 4. Terning og mønt
- 1–10 terninger, typer d4, d6, d8, d10, d12, d20; sum vises. Mønt (plat/krone, da; heads/tails, en).
- Kort rulleanimation (ikke ved reduced motion). Historik for sessionen.
- Tests: værdier i interval, fordeling, sum.

## 5. Tilfældigt tal
- Fra–til (heltal, også negative, op til ±1.000.000.000), antal (1–1.000), "uden gentagelser" og "sorter". Fejlbesked, hvis der bedes om flere unikke tal end intervallet har.
- Kopiér resultat. Tavletilstand viser ét tal ad gangen stort.
- Tests: grænser, unikke tal, umulige kombinationer, store intervaller uden at fryse.

## 6. Bankoplader
- **Dansk banko (90 tal):** plader med 3 rækker × 9 kolonner, 15 tal, 5 pr. række. Kolonne 1: 1–9, kolonne 2–8: 10–19 … 70–79, kolonne 9: 80–90. Mindst ét tal pr. kolonne, stigende nedad i hver kolonne. Det er den gængse danske/britiske plade.
- **Bingo (75 tal, en):** 5 × 5 med B 1–15, I 16–30, N 31–45 (fri midte), G 46–60, O 61–75.
- Antal plader 1–500, ingen to ens. Hver plade får et kort id (fx `A-017`), så en vinderplade kan tjekkes.
- PDF i A4 (genbrug PDF-motoren fra Web & Biz): dansk banko 3 plader pr. side, bingo 2 eller 4 pr. side, tydelige skærelinjer, valgfri overskrift (fx "Julebanko 2026").
- **Opråber:** knap, der trækker næste tal uden gentagelse, viser det stort (tavletilstand) og viser alle trukne tal i en tavle. "Tjek plade": indtast id og se, om den har en række/fuld plade med de trukne tal.
- Tests: pladeregler (række- og kolonneantal, intervaller, sortering, unikhed) over 10.000 genererede plader, PDF-tekst kan udtrækkes, opråber uden gentagelser, pladetjek.

## 7. Ord-bingo (egne ord)
- Læreren skriver egne ord, gloser, begreber eller regnestykker (ét pr. linje, 9–100 stk.). Valg af gitter 3×3, 4×4 eller 5×5 (valgfri fri midte ved 5×5) og antal plader (1–60, standard 30 = en klasse).
- Hver plade får et tilfældigt udvalg og en tilfældig rækkefølge; ingen to plader ens, og der advares, hvis der er for få ord til det ønskede antal unikke plader.
- PDF i A4 (2 eller 4 plader pr. side) med valgfri overskrift og en facit-/opråberliste. Opråber som i bankoplader, men med ordene.
- Gem ordlisten som en "liste" (samme lager og backup som Mine klasser).
- Tests: plader er unikke, alle felter fra ordlisten, for få ord giver besked, lange ord og æøå passer i felterne, PDF-tekst kan udtrækkes.

## Pro senere (bygges ikke nu, men koden skal være klar)
Pro bygges først, når der er trafik og betaling (se `docs/SUITER.md`). Foreløbigt forslag, besluttes af Jakob ved lancering af Pro: **gratis** = alle værktøjer til daglig brug og op til **3** gemte klasser/lister; **Pro (engangskøb, ca. 149 kr. pr. lærer)** = ubegrænsede klasser, bankoplader og ord-bingo med eget logo/overskrift og mange plader på én gang, og senere et samlet "tavle-cockpit" (ur, navnehjul og støjmåler på én skærm). Skolelicens senere.
Byg grænsen bag det fælles `isPro()` fra fakturaen, men **håndhæv ingen grænser og vis ingen Pro-låse, før salget er slået til** (se besked 017, punkt 0).

## Faser og stop
- **K1:** suite-registrering (routes, sprogfiler, suite-side, menu, forside), `random.ts`, Mine klasser, navnehjul og tilfældigt tal. **STOP.**
- **K2:** holdinddeler, timer/stopur, terning/mønt. **STOP.**
- **K3:** bankoplader med opråber og PDF, ord-bingo, tekster/FAQ (dansk skal lyde naturligt og være skrevet til en dansk lærer, ikke oversat), OG-billeder, sitemap, Lighthouse ≥ 90 på alle nye sider, CI grøn. **STOP.**

## Senere (ikke i første version)
Siddeplan, pointtavle, quiz-buzzer, støjmåler (kræver at `Permissions-Policy` åbner for mikrofon på netop den side), arbejdsark-generator, lektionsagenda. Pro/skolelicens og annoncer besluttes, når der er trafik.
