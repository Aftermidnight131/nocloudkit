# Suiterne – hvad de kan, og hvorfor de er bedre

**Levende dokument.** Det er her, man ser hele produktet på én side. Vedligeholdes af Claude (chat) og Jakob; Claude Code retter ikke i det, men kan foreslå ændringer i rapporterne. Detaljerede værktøjslister og licensnoter: `docs/PWA-portefolje-2027.md` (historisk udgangspunkt fra 2026-10-24; dette dokument og `docs/BESLUTNINGER.md` går forud). Rækkefølge og status: `docs/ROADMAP.md`. Hver suite får sin egen spec i `docs/specs/` lige før den bygges.

**Opdateret:** 2026-11-25

## Navn 2026-11-25: Offsky
- Produktet hedder **Offsky** (før NoCloudKit, før det LokalKit). "Sky" betyder cloud på dansk, så navnet siger "væk fra skyen" på dansk og er kort og fængende på engelsk. Ét navn til begge sprog. Domæner: `offsky.app` (primært, generisk topdomæne, så de engelske sider ikke bindes til Danmark hos Google) og `offsky.dk` (viderestilles). Forkastet: Skyfri (norsk softwarefirma med navnet og skyfri.com), Hjælperen.dk (forveksles med Hjælperne.dk ApS og hjemmehjælp).

## Kursskifte 2026-11-24 (Jakob, efter Geminis gennemgang)
- **Lancering først:** de 20 færdige værktøjer går live, før der bygges nyt (kodefrys på nye suiter).
- **Fokus på 5 suiter:** Web & Biz, Undervisning (ClassKit), DevKit, **Fil & Privatliv** (næste) og CareerKit. De øvrige er **parkeret** (ikke slettet) og genoptages kun, hvis data viser det.
- **Ingen annoncenetværk.** Indtægt: Pro som engangskøb (evt. én samlet "Offsky Pro – livstid"), cookiefri sponsorbokse og mærkede danske anbefalinger.
- Grundlag: `docs/reviews/` (Gemini 24. og 25. nov. + Claudes vurderinger).
- **Faseplan:** Fase 0 lancering (kodefrys) → Fase 1 distribution + Fil & Privatliv v1 + CareerKit v1 + kreditnota → Fase 2 Pro-salg, vane-motor i Web & Biz (timeseddel/kørsel/bilag → faktura), PWA-niveau 2 → Fase 3 kandidat: Privatøkonomi & Udlæg. Se `docs/ROADMAP.md`.
- **Indtægtsmål (Jakob, 2026-11-25):** mindst 15.000 kr./md. Ved Pro som engangskøb til ca. 150–200 kr. svarer det til ca. 75–100 salg hver måned, så suiterne skal løse reelle, tilbagevendende problemer – og kontorlicensen (B2B) kan blive nødvendig for at nå målet.
- **Kontakt med brugere kun på e-mail (Jakob, 2026-11-25):** ingen møder, opkald eller chat. Sitet skal derfor være selvforklarende (vejledninger, FAQ, tydelige fejlbeskeder), og support sker via kontakt@-adressen, når Jakob har tid.
- **B2B-spor (Fase 2–3, med forbehold):** kontorlicens og delbare lokale firmaprofiler for Fil & Privatliv + Web & Biz. Engangskøb pr. version frem for årsabonnement; private kontorer før offentlige (EAN kræver OIOUBL).

## Ambitionen (Jakob, 2026-10-26)
Hver suite skal være **den bedste i sin kategori** – ikke "endnu et godt gratis alternativ" – og have den bedst mulige chance for at give indtægt. Det betyder i praksis:
- **Konkurrence-bar i hver spec:** de 3 stærkeste konkurrenter (trafik, pris, klager), hvad de gør dårligt, de 3–5 punkter vi *skal* vinde på (målbart: hastighed, ingen lofter, dansk kvalitet, garantier), og hvad vi bevidst ikke gør.
- **Indtægtsvej i hver spec:** annoncer, Pro (engangskøb) eller begge, og hvad betalende brugere konkret får – også når salget først åbner senere.
- **Gemini gennemgår hver spec, før den sendes til Claude Code**, og større rapporter undervejs (se `docs/OVERDRAGELSE.md`). Claude (chat) indarbejder forslagene, men siger fra, når et forslag er teknisk umuligt, ikke kan holdes som løfte eller strider mod en beslutning – og skriver hvorfor.
- **Måling efter lancering:** Search Console og Cloudflare-statistik pr. værktøj efter 4–8 uger. "Bedst" bevises af placeringer og brug, ikke af specs; svage værktøjer forbedres eller fjernes.
- **Bredde før dybde gælder stadig:** ambitionen hæver kvaliteten af hver første version, men gør dem ikke dobbelt så store. Ekstra funktioner, der ikke hjælper på placering eller indtægt i første version, skrives under "Senere".

## Det fælles løfte (gælder alle suiter)
Det er Offskys forskel fra de store gratis værktøjssider. Skal holdes i hver suite:
1. **Intet uploades.** Alt kører i brugerens browser; filer, navne og tal forlader ikke enheden. Undtagelser siges åbent (fx signaturens logo-URL).
2. **Ingen abonnementsfælder.** Gratisversionen giver et rigtigt resultat uden vandmærke. Betaling er et engangskøb, og prisen vises, før brugeren går i gang.
3. **Ingen udløb.** Det, man laver, virker for altid (statiske QR-koder, filer man selv ejer).
4. **Ærlighed om grænser.** Siden siger, hvad værktøjet ikke kan, og hvor det er svagere end serverbaserede værktøjer.
5. **Løfter vi kan stå inde for** (fx scan-tjek af QR-koder, tekst-PDF der kan læses af ATS). Vi bruger ikke ordet "garanti".
6. **Virker offline** efter første besøg, installérbar som app. Ingen cookies, ingen sporing ud over cookiefri Cloudflare-statistik.
7. **Dansk og engelsk fra start**, og dansk der lyder dansk. Svag dansk konkurrence er en fordel i flere suiter.

## Oversigt
| # | Suite | Til hvem | Første version (5–6 værktøjer) | Vores forskel i én sætning | Indtægt | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Web & Biz | Små virksomheder | QR, vCard, stregkoder, favicon, CSV-renser, e-mailsignatur (+ faktura) | QR-koder der aldrig deaktiveres, med scan-garanti | Pro + annoncer | v1 + faktura færdig; venter på domæne |
| 2 | Undervisning (ClassKit) | Lærere, trænere, plejehjem | Navnehjul, holdinddeler, timer, terning/mønt, tilfældigt tal, bankoplader, ord-bingo | Elevnavne forlader aldrig lærerens computer; dansk banko | Evt. forenings-/eventpakke (eget logo på plader), skolelicens senere | Første version færdig (7), visningsnavn skiftes |
| 3 | DevKit | Udviklere | JSON, Base64, JWT, hash, UUID/ULID, Unix-tidsstempel | Følsomme data (JWT, nøgler, certifikater) sendes aldrig til en server | Trafik og tillid (evt. EthicalAds ved høj trafik) | Første version færdig (6 værktøjer), CI grøn |
| 4 | Beregner Norden | DK (senere NO/SE) | Moms, procent, løn efter skat (2026 + 2027), avance, lån/ÅOP, renters rente, arbejdsdage | Danske satser med "gældende pr."-dato og regneeksempel; svag dansk konkurrence | Annoncer | **Parkeret** 2026-11-24 (moms og avance → Web & Biz senere) |
| 5 | CareerKit | Jobsøgere | CV-bygger, ansøgning, ATS-match, tracker, interviewforberedelse | Ærlig engangspris i stedet for 1,95 $-prøve, der bliver til 24,95 $/md | Pro ca. 149 kr. | Efter Fil & Privatliv |
| 6 | BrainBox | Puzzle-spillere | Sudoku, nonogram, ordsøgning, daglig udfordring | Opgaver med garanteret én løsning, ingen annoncer under spillet, offline | Annoncer | **Parkeret** 2026-11-24 |
| 7 | TypeLab | Elever, kontorfolk | Hastighedstest, 10-finger-kursus på dansk, æøå-træning | Struktureret dansk kursus (Monkeytype har testen, ikke kurset) | Annoncer + Pro | **Parkeret** 2026-11-24 |
| 8 | Fil & Privatliv (tidl. Fil & PDF) | Alle med dokumenter og persondata | Anonymisér tekst før AI, sikker kopi af ID, slør billede, saml/opdel PDF, udfyld og underskriv PDF, overstreg PDF | Danske mønstre (CPR, CVR, kontonumre), ingen installation, intet upload – og overstregning kontrolleres bagefter | Pro (senere), evt. kontorlicens | **Næste suite efter lancering** – spec klar: `docs/specs/fil-og-privatliv-spec.md` |
| 9 | CreatorBox | Sælgere, SoMe | Baggrundsfjerner, screenshot-beautifier, resizer, komprimering | Baggrundsfjerning uden betaling pr. billede (remove.bg) | Pro | **Parkeret** 2026-11-24 (billedkomprimering → Fil & Privatliv, profilbillede → CareerKit) |
| 10 | AudioLab | Musikere, podcastere | Trimmer, pitch/tempo, BPM/toneart, støjfjerner (stems som Pro) | Lyd uploades ikke; hurtig og privat, ikke "bedst" | Pro | **Parkeret** 2026-11-24 |
| 11 | Text & Study | Studerende | Transskribering, OCR, LIX, flashcards | Tale og tekst behandles lokalt; LIX er sjældent gratis | Pro | **Parkeret** 2026-11-24 |

Fravalgt: MakerKit, PrivacyVault som selvstændig suite (bedste værktøjer flyttet til Fil & PDF), pasfoto-PWA.

## Hvor vi er bedre – og hvor vi ikke er
Konkurrenceanalysen nedenfor er et udgangspunkt fra porteføljedokumentet. **Før hver suite bygges, undersøges konkurrenter, priser og klager konkret** (regel fra 2026-10-24) og skrives ind i suitens spec og her.

**Web & Biz.** Bedre: konkurrenternes "gratis" dynamiske QR-koder deaktiveres efter prøveperioden (dokumenteret på Trustpilot); vores er statiske, scan-tjekkede og udløber aldrig. UTM-bygger fjerner argumentet for dynamiske koder (måling). Svagere: ingen scanningsstatistik i selve værktøjet; fakturaen er ikke et bogføringssystem.

**ClassKit** (undersøgt 2026-10-26, se `docs/specs/classkit-spec.md`). Wordwall giver kun 3 egne aktiviteter gratis og ingen udskrift; Classroomscreen koster ca. 30 $ pr. lærer pr. år; dansk søgning på navnehjul domineres af maskinoversatte sider, og der er ingen god dansk bankoplade-generator. Bedre: elevnavne bliver på lærerens enhed (stærkt over for skoler og GDPR-bevidste lærere), tavletilstand i alle værktøjer, dansk bankoplade med opråber og pladetjek. Svagere: Wheel of Names og Wordwall er etablerede og har funktioner med flere enheder (elevernes egne telefoner), som kræver server – dem laver vi ikke.

**DevKit** (undersøgt 2026-10-26, se `docs/specs/devkit-spec.md`). I nov. 2025 viste watchTowr, at jsonformatter.org og codebeautify.org havde lagt over 80.000 indsatte tekster med adgangskoder og nøgler frit tilgængeligt via deres gem-funktion. IT-Tools og CyberChef kører også i browseren og er stærke på funktioner (IT-Tools er GPL – ingen kode må kopieres). Bedre: JWT, certifikater og hemmeligheder indsættes ofte i online-værktøjer, der kan logge dem – hos os forlader de aldrig browseren (passer til NWS' sikkerhedsprofil). Vi har bevidst ingen gem- eller del-funktion. Svagere: kategorien er mættet og gratis, og lokale alternativer findes; vi konkurrerer på tillid, forklarende sider pr. værktøj og ingen reklamestøj, ikke på funktioner. Forventning: trafik og tillid, ikke salg.

**Beregner Norden** (undersøgt 2026-11-24, se `docs/specs/beregner-norden-spec.md`). Nettoløn er ikke et tomt marked: financer.dk og loen.dk har fulde 2026-beregnere, og nettocalc.com og Teamz Lab regner også lokalt. Bedre: danske regler og satser med dato for, hvornår de gælder, formel og regneeksempel; reklamefrit layout. Vores forskel er regnestykket med kilde for hver sats og 2026/2027 side om side. Svagere: løn og skat er vejledende; satser skal vedligeholdes hver januar.

**CareerKit.** Bedre: pris vist før start, rigtig PDF gratis, kun tekstbaserede PDF'er (ATS kan læse dem), CV'et ligger hos brugeren. Svagere: ingen AI-skrivehjælp fra server; færre skabeloner end de store.

**BrainBox.** Bedre: entydige løsninger, daglig udfordring uden konto, offline, annoncer kun mellem opgaver. Svagere: sudoku.com m.fl. har enorm vanetrafik; vi skal vinde på dansk og på specifikke puzzletyper.

**TypeLab.** Bedre: dansk 10-finger-kursus med æøå og nordisk layout; lærertilstand uden elevkonti. Svagere: Monkeytype ejer hastighedstesten; diplomet kan ikke verificeres og må ikke kaldes certifikat.

**Fil & Privatliv** (undersøgt 2026-11-25, se `docs/specs/fil-og-privatliv-spec.md`). AI-anonymisering findes allerede som gratis lokale browserudvidelser (Privatiser, promptShield, Rescriber, NICH m.fl.); vi vinder på danske mønstre, ingen installation og PDF. Sikker ID-kopi har et officielt hollandsk forbillede (KopieID) og intet dansk sidestykke, vi har fundet. iLovePDF/Smallpdf/Adobe online kræver upload. Bedre: intet upload, overstregning kontrolleres med tekstudtræk bagefter, metadata fjernes altid. Svagere: ingen OCR af scannede dokumenter i første version; navne i fri tekst findes ikke pålideligt uden sprogmodel; en tegnet underskrift er ikke en kvalificeret e-signatur.

**CreatorBox.** Bedre: ingen betaling pr. billede, batch, intet upload. Svagere: modelkvalitet afhænger af licensfrie modeller (BiRefNet/U²-Net), og tunge modeller kræver en god computer.

**AudioLab.** Bedre: intet upload, ingen ventekø. Svagere: vokal-opdeling i browseren skal kvalitetstestes mod vocalremover.org; er den dårligere, sælges den som "hurtig og privat".

**Text & Study.** Bedre: tale behandles lokalt (ikke Web Speech, der sender lyd til Google). Svagere: små Whisper-modeller er svage på dansk; markedet er ikke målt.

## Tværgående regler, der gælder ved hver ny suite
- Kun MIT, Apache-2.0, BSD, ISC i det, der sendes til browseren. Licenstjek i CI.
- Ét værktøj = én URL med egen tekst, "Sådan gør du", FAQ og JSON-LD. Krydslinks til beslægtede værktøjer i andre suiter.
- Backup-fil (eksport/import) i alle værktøjer, der gemmer data.
- Ingen andre sites' varemærker i navne eller URL'er (fx Camelot, Bionic Reading, Wheel of Names). Suitenavne tjekkes før lancering; ClassKit, AudioLab, CreatorBox og TypeLab er sandsynligvis i brug andre steder og bruges derfor kun som visningsnavne.
- CSP og sikkerhedsheadere gælder; koden rettes, ikke politikken.
- Ingen låse før Pro kan købes: grænser håndhæves ikke, og Pro-funktioner vises ikke, så længe salget ikke er aktivt (ét fælles flag).
- Betaling bygges først, når der er trafik. Foreløbigt førstevalg: Stripe Managed Payments (sælger over for kunden og håndterer moms), Paddle som reserve, salg under NWS' CVR. Revisor konsulteres før første salg.
