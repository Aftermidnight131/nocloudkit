> Kopi af Claude-dokumentet "PWA-portefølje 2027 – 10 suiter" (https://claude.ai/artifact/NucSVe8fEUX2AxBaHC9CJD), hentet 2026-10-26. Tabellerne er forenklet. Beslutninger efter 2026-10-24 står i `docs/BESLUTNINGER.md` og `docs/ROADMAP.md` og går forud for dette dokument.

# PWA-portefølje 2027 – 10 suiter
 · 
## Overblik
11 suiter med samme format: 9–16 lokale værktøjer, gratis med annoncer og en Pro-version som engangskøb på 129–199 kr. De tre vigtigste forbedringer er licenser (flere populære biblioteker er AGPL eller ikke-kommercielle), browserens egen WebCodecs i stedet for ffmpeg.wasm hvor det kan lade sig gøre, og at PrivacyVault foldes ind i Fil & PDF. | 
# | 
Suite | 
Målgruppe | 
Værktøjer | 
Indtægt | 
Dokumenteret marked
 | 
1 | 
Fil & PDF | 
Alle med dokumenter | 
16 | 
Annoncer + Pro | 
iLovePDF ca. 217 mio. besøg/md ([Semrush](https://www.semrush.com/website/ilovepdf.com/overview/))
 | 
2 | 
AudioLab | 
Musikere, DJ's, podcastere | 
12 | 
Pro 179 kr. | 
vocalremover.org 12,7 mio./md ([Semrush](https://www.semrush.com/website/vocalremover.org/overview/))
 | 
3 | 
CreatorBox | 
Sælgere, SoMe, freelancere | 
12 | 
Pro 179 kr. | 
remove.bg tager 1,99 $ pr. billede ([Tekpon](https://tekpon.com/software/removebg/pricing/))
 | 
4 | 
Text & Study | 
Studerende, vidensarbejdere | 
10 | 
Pro 149 kr. | 
Ikke målt endnu – valider søgeord før bygning
 | 
5 | 
Web & Biz | 
Små virksomheder, webshops | 
9 | 
Pro 199 kr. | 
QR-koder deaktiveret efter 7 dage ([Trustpilot](https://au.trustpilot.com/review/qr.io?page=9))
 | 
6 | 
ClassKit | 
Lærere, trænere | 
12 | 
Annoncer + skolelicens | 
Wheel of Names 19 mio./md ([Semrush](https://tr.semrush.com/website/wheelofnames.com/overview))
 | 
7 | 
CareerKit | 
Jobsøgere | 
10 | 
Pro 149 kr. | 
1,95 $-prøve bliver til 24,95 $/md ([Unstar](https://unstar.app/blog/resume-io-zety-canva-indeed-novoresume-resume-builder-apps-ranked-2026))
 | 
8 | 
BrainBox | 
Puzzle-spillere | 
12 | 
Annoncer | 
sudoku.com 43 mio./md ([Semrush](https://www.semrush.com/website/sudoku.com/overview/))
 | 
9 | 
Beregner Norden | 
Danske, norske, svenske brugere | 
15 | 
Annoncer | 
Omni Calculator 18 mio./md ([Google](https://www.google.co.in/ads/publisher/stories/omni_calculator/))
 | 
10 | 
TypeLab | 
Elever, kontorfolk | 
10 | 
Annoncer + Pro | 
Monkeytype 15 mio./md ([Semrush](https://www.semrush.com/website/monkeytype.com/overview/))

## Fælles kerne og tværgående forbedringer
Alle 10 suiter bygges på én kodebase, så suite nr. 4–10 primært er nye værktøjer og ikke ny infrastruktur.
**Én kerne:** samme PWA-skal, designsystem, sprogunderstøttelse (dansk og engelsk først), licensmodul, annonceplads og SEO-generator.
**Ét værktøj = én URL:** hvert værktøj får sin egen landingsside med forklaring, eksempel og FAQ. Det er her trafikken kommer fra.
**Krydslinkning:** hvert værktøj linker til beslægtede værktøjer i de andre suiter. Det styrker SEO på tværs af porteføljen.
**Delte motorer:** baggrundsmodellen bruges i CreatorBox og CareerKit, Whisper i Text & Study og AudioLab, og WebCodecs i Fil & PDF, AudioLab og CreatorBox.
**Betaling via en Merchant of Record** (fx Lemon Squeezy eller Paddle), så EU-moms håndteres for dig. Licensnøglen aktiveres én gang og virker derefter offline.
**Tre prisniveauer:** gratis med annoncer og grænser på batch og filstørrelse, Pro pr. suite som engangskøb, og en "Alle suiter"-pakke (fx 499 kr.).
**Backup af lokale data:** browserlager kan blive slettet. Alle suiter, der gemmer noget (fakturaer, CV'er, klasser, statistik), skal have eksport og import af en backup-fil.
**Ærlighed om lokal behandling:** et tydeligt mærke med "kører på din enhed", og en klar besked om, hvad værktøjet ikke kan.
**AI-suiter er desktop-først:** tjek enheden for WebGPU, før modeller hentes, vis modellens størrelse og gem den i browserens cache.
**Navnetjek før lancering:** AudioLab, CreatorBox, ClassKit og TypeLab er sandsynligvis allerede i brug. Tjek varemærker hos EUIPO og DKPTO samt ledige domæner.
## Suite 1: Fil & PDF
Porteføljens største trafikkilde. PrivacyVaults bedste værktøjer er flyttet herind, så suiten nu sælger både bekvemmelighed og privatliv.
**Værktøjer (16)**
Saml PDF'er (pdf-lib)
Opdel PDF og udtræk sider (pdf-lib)
Komprimér PDF ved at genkomprimere indlejrede billeder (pdf-lib + canvas)
Rotér, sortér og slet sider visuelt (pdf.js-miniaturer + pdf-lib)
PDF til billeder, JPG og PNG (pdf.js)
Billeder til PDF (pdf-lib)
HEIC til JPG (libheif)
OCR og søgbar PDF med dansk sprogpakke (Tesseract.js)
Underskriv PDF med tegnet eller skrevet signatur
Vandmærke og sidetal
Udfyld PDF-formularer
Lås eller fjern kodeord på egne PDF'er (qpdf som WASM)
Destruktiv overstregning: siden rasteriseres efter sløring, så teksten ikke kan genskabes *(fra PrivacyVault)*
Fjern metadata og GPS-data fra billeder og PDF'er *(fra PrivacyVault)*
Kryptér enhver fil med kodeord, AES-256 via WebCrypto *(fra PrivacyVault)*
Udtræk tekst fra PDF (pdf.js)
**Forbedringer**
**Droppet fra PrivacyVault:** 2FA-viseren (hemmeligheder i browseren er en sikkerhedsrisiko), beskeder i URL'er (ender i historik og forhåndsvisninger) og steganografi (gimmick).
**Overstregning skal testes:** efter hver overstregning skal værktøjet selv forsøge at udtrække teksten. Kan den findes, er det en sikkerhedsfejl.
**Komprimering bliver svagere end hos serverbaserede konkurrenter,** fordi Ghostscript er AGPL og ikke kan bruges i et lukket produkt. Skriv det ærligt.
**PDF til Word** er det mest søgte PDF-værktøj, men svært at lave lokalt i god kvalitet. *Åbent spørgsmål:* udelad det, eller tilbyd en simpel version, der kun udtrækker tekst.
**Pro:** batch, ingen filstørrelsesgrænse og ingen annoncer.
## Suite 2: AudioLab
Markedet er stort: vocalremover.org har 12,7 mio. besøg om måneden, og mp3cut.net 6,4 mio. ([Semrush](https://www.semrush.com/website/vocalremover.org/competitors/)). Den tunge vokal-opdeling bliver en Pro-funktion til desktop, så resten af suiten kører let på alle enheder.
**Værktøjer (12)**
Vokal- og instrument-opdeling *(Pro, desktop med WebGPU)* (Demucs som ONNX)
Pitch og tempo uafhængigt af hinanden
BPM- og toneartsdetektor med Open Key-notation
Støjfjerner til tale (RNNoise som WASM)
Trimmer og samler med visuel bølgeform
Ringetone-maker med eksport til iPhone (M4R) og Android (MP3) *(ny)*
Lyd til video med animeret bølgeform til SoMe (canvas + WebCodecs)
Formatkonverter i batch: WAV, FLAC, MP3, M4A, OGG
Loudness-normalisering til LUFS (ITU-R BS.1770)
Stemmeoptager der klipper stille pauser væk automatisk
Kromatisk tuner
Metronom med gradvis tempostigning til øvning
**Forbedringer**
**"Camelot" er erstattet af Open Key.** Camelot-hjulet er et varemærke tilhørende Mixed In Key.
**Undgå Essentia.js** (AGPL). Skriv egen BPM-detektion (autokorrelation) og toneartsdetektion (Krumhansl-profiler).
**Vokal-opdelingen skal kvalitetstestes** mod vocalremover.org, før den markedsføres. Er resultatet tydeligt dårligere, skal den sælges som "hurtig og privat", ikke som "bedst".
**Ringetone-maker er ny.** Det er et klassisk søgeord i mp3cut-kategorien, men volumen er ikke målt.
**Tuner og metronom** giver næppe salg, men får brugerne til at komme igen. De er billige at bygge, så de bliver.
**Pro:** stems, batch-eksport, lange filer og ingen annoncer.
## Suite 3: CreatorBox
Baggrundsfjerning er suitens trækplaster, fordi remove.bg tager betaling pr. billede ([Tekpon](https://tekpon.com/software/removebg/pricing/)). Den største risiko er licensen på modellen, ikke markedet.
**Værktøjer (12)**
Screenshot Beautifier med browser- og vinduesrammer, hældning og baggrunde
Device-mockups med egne, generiske enhedsrammer
Baggrundsfjerner med bundskygge i batch (BiRefNet eller U²-Net)
Karrusel-splitter: ét panoramabillede til flere swipe-billeder
Multi-resizer til de gældende SoMe-formater
Profilbillede-studie med beskæring, ring og sløret baggrund *(deles med CareerKit)*
Batch-vandmærke med eget logo
Farvepalette fra billede plus palettegenerator med eksport til CSS og Tailwind *(udvidet)*
Før/efter-slider som GIF eller MP4
Thumbnail safe-zone-tester til YouTube, Reels og TikTok
Billedkomprimering og konvertering til WebP og AVIF i batch *(ny)*
Kontrast-tjek efter WCAG *(ny)*
**Forbedringer**
**Vælg baggrundsmodel efter licens:** BiRefNet (MIT) eller U²-Net (Apache-2.0). Undgå BRIA RMBG (ikke-kommerciel licens) og @imgly/background-removal (AGPL) uden en købt licens.
**Ingen officielle produktbilleder** fra Apple, Samsung og lignende i mockups. Tegn egne generiske rammer.
**Font-udtrækkeren er fjernet.** Den kræver en stor fontdatabase og virker ikke pålideligt lokalt.
**Palettegeneratoren er udvidet,** fordi Coolors ligger nr. 1 på "color palette generator" i USA ([Ahrefs](https://ahrefs.com/websites/coolors.co)).
**Billedkomprimering er tilføjet.** Det er et af de mest søgte billedværktøjer og genbruger kode fra Fil & PDF.
**SoMe-formaterne skal opdateres hver****t**** år,** så de ligger i én datafil med en "gældende pr."-dato.
**Pro:** batch, eksport i fuld opløsning, gemte brandfarver og ingen annoncer.
## Suite 4: Text & Study
Teknisk stærk, men den eneste suite uden dokumenteret marked endnu, så søgevolumen skal valideres før den bygges. Det vigtigste fix er, at alt tale-relateret nu kører lokalt.
**Værktøjer (10)**
Diktafon og transskribering (Whisper via transformers.js med WebGPU)
Hurtiglæser med RSVP og fremhævede ordstarter
Teleprompter med stemmestyret rulning (Moonshine, lokalt)
Tekst fra billede (OCR med Tesseract.js); tabeludtræk som beta
Tekst-sammenligner (jsdiff)
Formateringsvasker til skjult formatering og mærkelige linjeskift
Fokuslyde (brown noise, regn, binaurale beats) med Pomodoro-timer
Oplæser: Kokoro til engelsk, Piper til dansk
Ordtæller med læsetid og LIX-tal *(ny)*
Flashcards fra egne noter med spaced repetition *(ny)*
**Forbedringer**
**Teleprompteren bruger Moonshine,** som kører talegenkendelse lokalt i browseren ([Hugging Face](https://huggingface.co/organizations/rmbg/activity/all)). Web Speech API sender lyd til Google i Chrome og strider mod suitens løfte. Moonshine er primært engelsk, så dansk falder tilbage til fast rullehastighed.
**Dansk transskribering skal testes.** De små Whisper-modeller, der kan køre i en browser, er markant svagere på dansk end på engelsk.
**Kokoro har ingen dansk stemme.** Piper har danske stemmer, men hver stemme har sin egen licens, der skal tjekkes.
**Ingen "Bionic Reading":** navnet er et varemærke. Lov heller ikke "2–3 gange hurtigere", fordi evidensen er svag.
**Tabeludtræk fra billeder er nedgraderet til beta.** Tesseract finder teksten, men tabelstrukturen er upålidelig.
**LIX er tilføjet,** fordi det er det danske standardmål for læsbarhed og næsten ingen gratis værktøjer tilbyder det.
**Pro:** lange optagelser, batch-transskribering, alle stemmer og ingen annoncer.
## Suite 5: Web & Biz
Den stærkeste betalingssuite og LokalKits første lancering. "Evigheds-QR" rammer en dokumenteret smerte: brugere har fået deaktiveret koder efter 7 dage og er blevet bedt om 35 $ om måneden, efter at materialet var trykt ([Trustpilot](https://au.trustpilot.com/review/qr.io?page=9)). Suiten er skåret ned fra 12 til 9 værktøjer, så de svageste ikke trækker ned. Weekend-versionen har værktøj 1–6; version 2 tilføjer 7–9 og Pro.
**Værktøjer (****9****)**
Evigheds-QR: statiske koder med logo, scan-tjek og eksport til PNG, SVG og PDF *(weekend)*
Digitalt visitkort som vCard-fil og QR-kode *(weekend)*
Stregkode-generator til EAN-13, EAN-8, UPC-A, Code 128 og Code 39 *(weekend)*
Favicon- og app-ikon-generator inklusive manifest *(weekend)*
CSV-renser: dubletter, telefonnumre (+45) og e-mails *(weekend)*
E-mailsignatur-bygger til Outlook, Gmail og Apple Mail *(weekend)*
Faktura og tilbud med felterne fra momsbekendtgørelsens § 58 og backup-fil *(version 2)*
QR-skilte til print: Wi-Fi, menu, anmeldelse og kontakt i A4, A5 og bordkort *(version 2, ny)*
UTM-linkbygger koblet til QR, så scanninger kan måles i eget analyseværktøj *(version 2, ny)*
**Forbedringer**
**Fravalgt:** fragtseddel-konverteren (kræver mange testfiler, passer bedre til sælgere end til suitens målgruppe, og der findes en gratis browser-version).
**Flyttet:** dokument-underskriveren til Fil & PDF, pris- og avanceberegneren til Beregner Norden, og etiketark-printeren bliver en funktion i QR og stregkoder. QR-menukortet er erstattet af QR-skilte.
**UTM-byggeren fjerner konkurrenternes bedste argument:** dynamiske koder sælges på måling af scanninger, men med et UTM-link kan brugeren måle i sit eget analyseværktøj og stadig have en kode, der aldrig udløber.
**Privatlivspolitik-generatoren er fjernet.** En forkert juridisk tekst er dit ansvar.
**Fakturageneratoren er ikke et bogføringssystem,** og data ligger kun i browseren. Backup-fil er obligatorisk.
**Søgevolumen for QR-skilte og UTM-bygger er ikke målt** – de er valgt ud fra, hvordan QR-koder typisk bruges.
**Pro:** ubegrænsede kunder og produkter i fakturaen, alle skabeloner, print på etiketark og batch-QR og stregkoder fra CSV.
## Suite 6: ClassKit
En trafiksuite med dokumenteret volumen: Wheel of Names har 19 mio. besøg om måneden, og Wordwall over 46 mio. ([Semrush](https://nl.semrush.com/website/spinthewheel.app/competitors)). Alt kører på én skærm, så der er ingen server og ingen elevdata, der forlader lærerens computer.
**Værktøjer (12)**
Navnehjul med gemte klasser
Tilfældig elev uden gentagelser
Holdinddeler med regler ("ikke sammen" og "skal sammen")
Klassetimer med visuelt nedtællingsur
Støjmåler via mikrofonen, uden optagelse
Siddeplan med træk-og-slip og print
Terning, mønt og kortspil
Pointtavle til hold
Quiz-buzzer på én skærm med tastaturtaster pr. hold
Arbejdsark-generator til gangetabel, plus og minus med facitliste
Lektionsagenda: timens faser vist på tavlen med timer *(ny)*
Bankospil-plader til print *(ny)*
**Forbedringer**
**Funktioner, der kræver flere enheder, er droppet** (elevernes egen buzzer og afstemning fra telefoner), fordi de kræver en server. Exit-billetter er erstattet af lektionsagendaen.
**Tavletilstand:** fuld skærm, stor tekst og høj kontrast som standard i alle værktøjer.
**Persondata:** elevnavne bliver på lærerens enhed. Det er et stærkt salgsargument over for skoler, men få det vurderet, før du lover noget om databehandleraftaler.
**Bankoplader er tilføjet,** fordi de bruges både i skoler og på plejehjem og skaber en ekstra målgruppe.
**Pro:** personlig Pro uden annoncer plus en skolelicens som engangskøb pr. skole.
## Suite 7: CareerKit
Den tydeligste mulighed for betaling. Konkurrenterne sælger en prøve til 1,95 $, der automatisk bliver til 24,95 $ om måneden ([Unstar](https://unstar.app/blog/resume-io-zety-canva-indeed-novoresume-resume-builder-apps-ranked-2026)), og fornyelsen er den hyppigste klage ([ResuFit](https://www.resufit.com/blog/myperfectresume-review-is-it-worth-the-cost-a-pricing-value-analysis/)). Din vinkel er en ærlig engangspris, vist før brugeren går i gang.
**Værktøjer (10)**
CV-bygger med ATS-venlig tekst-PDF på dansk og engelsk
Ansøgningsskabeloner med strukturguide
ATS-match: CV'et sammenlignes lokalt med jobopslaget på nøgleord
Profilbillede-studie *(delt med CreatorBox)*
Jobsøgnings-tracker som kanban-tavle med eksport
Interviewforberedelse med spørgsmål, STAR-skabelon og flashcards
Lønberegner fra brutto til netto *(delt med Beregner Norden)*
Referenceliste og kontaktark
Skabeloner til opfølgningsmails
Tjekliste til LinkedIn-profilen
**Forbedringer**
**Prisen vises på forsiden,** før brugeren skriver noget. Det er hele kontrasten til abonnementsfælderne.
**Gratisversionen giver en rigtig PDF** med én skabelon. Generøsitet giver anbefalinger og gode anmeldelser, som er det, konkurrenterne mangler.
**Kun tekstbaserede PDF'er.** Billedbaserede skabeloner bliver afvist af ATS-systemer, hvilket er en kendt klage over konkurrenterne.
**Autogem og backup-fil** er obligatorisk her. At miste et CV fordi browserlageret blev ryddet, er det værste, der kan ske.
**Pro (ca. 149 kr. én gang):** alle skabeloner, DOCX-eksport og ubegrænsede versioner.
## Suite 8: BrainBox
Primært en annonce-suite bygget på vanetrafik. Sudoku.com har 43 mio. besøg om måneden, mest direkte trafik og sessioner på 18 minutter ([Semrush](https://www.semrush.com/website/sudoku.com/overview/)). Offline-PWA passer perfekt til spil.
**Værktøjer (12)**
Sudoku i fire sværhedsgrader
Killer-sudoku
Nonogram (billedlogik)
Kakuro
Ordsøgning på dansk og engelsk
Kodeknækker (farver og positioner)
Logikgitter ("hvem bor hvor")
Broer (forbind øer med broer)
Lys ud (sluk alle felter)
Talpyramide
Daglig udfordring: samme opgave for alle, med et resultat der kan deles som tekst
Statistik, streaks og personlige rekorder
**Forbedringer**
**Generatorerne skal garantere én entydig løsning.** Det er det, der skiller gode puzzle-sider fra dårlige.
**Den daglige udfordring bygges på et fælles seed.** Alle får samme opgave uden en server, og det delbare resultat giver gratis spredning.
**Brug generiske navne,** fx "Broer" og "Logikgitter". Nogle japanske puzzle-navne er varemærker. Kopiér heller ikke designet fra Wordle eller 2048.
**Ordlister skal have en licens,** der tillader kommerciel brug. Tjek licensen på den danske ordliste, før den bruges.
**Annoncer kun mellem opgaverne,** aldrig under spillet.
**Pro:** ingen annoncer, print-PDF af opgaver og ubegrænset arkiv.
## Suite 9: Beregner Norden
Omni Calculator voksede fra 20.000 til over 18 mio. besøg om måneden alene på annoncer ([Google](https://www.google.co.in/ads/publisher/stories/omni_calculator/)). På dansk, norsk og svensk er konkurrencen langt svagere. Den største risiko er vedligehold, fordi satser ændres hvert år.
**Værktøjer (15)**
Moms-, pris- og avanceberegner
Nettoløn fra bruttoløn
Lån og ydelse (annuitet)
Renters rente og opsparing
Procentberegner
Enhedsomregner
Kørselsgodtgørelse
Timeløn til månedsløn og omvendt
Inflation og købekraft
Opsparingsmål: hvor meget pr. måned
BMI og dagligt kaloriebehov
Dato- og arbejdsdagsberegner med danske helligdage
Elforbrug og strømpris pr. apparat
Brændstof og turpris
Karaktergennemsnit med vægtning
**Forbedringer**
**Alle satser ligger i én datafil** med en "gældende pr."-dato, som vises på hver beregner. Opdateres hver januar.
**Start med dansk og de generelle beregnere på alle sprog.** Norske og svenske løn- og skatteregler er hver deres projekt og kommer bagefter.
**Hver beregner får sin egen side** med forklaring, formel og et regneeksempel, som hos Omni. Det er det, Google belønner.
**Tydelig ansvarsfraskrivelse** på løn og skat: vejledende beregning, ikke rådgivning.
**Indtægt:** annoncer. Pro (ingen annoncer og gemte beregninger) er valgfri og ventes at give lidt.
## Suite 10: TypeLab
Monkeytype har 15 mio. besøg om måneden, og over 70 % kommer direkte ([Semrush](https://www.semrush.com/website/monkeytype.com/overview/)). Testen er gratis trafik; kurset er det, der kan sælges.
**Værktøjer (10)**
Hastighedstest på 15, 30 og 60 sekunder
10-finger-kursus i lektioner, række for række
Skrivespil (ord, der falder ned)
Taltastatur-træning
Kode-skrivning (symboler og parenteser)
Træning af æ, ø og å på nordiske tastaturlayouts
Diplom som PDF til print
Statistik med varmekort over svage taster
Lærertilstand: klassens resultater gemt lokalt med CSV-eksport
Fuld offline-tilstand
**Forbedringer**
**Kurset er produktet,** ikke testen. Monkeytype dominerer testen; et struktureret kursus på dansk har langt mindre konkurrence.
**Registrér tastaturlayoutet automatisk** og vis det korrekte layout på skærmen.
**Diplomet er kun til print.** Uden server kan det ikke verificeres, så det må ikke kaldes et certifikat.
**Ordlister skal have en kommerciel licens,** ligesom i BrainBox. Den samme ordliste bruges i begge suiter.
**Pro:** hele kurset, alle sprog, lærertilstand og ingen annoncer. Skolelicens som i ClassKit.
## Suite 11: DevKit (tilføjet 24. oktober)
En ren annonce-suite til udviklere. jsonformatter.org alene har ca. 3,9 mio. besøg om måneden ([Semrush](https://zh.semrush.com/website/jsonformatter.org/overview)). Værktøjerne er ideelle til klientside, hurtige at bygge og passer til NWS-profilen. MakerKit blev overvejet samme dag og fravalgt.
**Værktøjer (15, foreløbige)**
JSON-formatering og validering
JSON til og fra CSV og YAML
Base64 for tekst og filer
JWT-dekoder (kun dekodning, intet sendes)
Regex-tester
Tekst-sammenligner *(deles med Text & Study)*
Hash (SHA-256 m.fl. via WebCrypto)
UUID og ULID
URL-kodning og query-parser
Unix-tidsstempel
Cron-forklarer
Farvekonverter (HEX, RGB, HSL)
SQL-formatering
Password- og passphrase-generator
Certifikat-læser (PEM)
**Forbedringer**
**Licens-tjek** af js-yaml, sql-formatter og cronstrue, før de bruges.
**JWT og certifikater** er følsomme data: siden skal tydeligt sige, at intet forlader browseren, og værktøjet må aldrig sende noget videre.
**Indtægt:** annoncer. Ingen Pro i første version.
## Licens-tjekliste
Fire populære byggeklodser er AGPL eller ikke-kommercielle og kan ikke bruges i et lukket produkt uden købt licens. Licenserne nedenfor er angivet efter bedste viden og ikke slået op enkeltvis, så bekræft hver på projektets egen side, før den tages i brug. | 
Bibliotek eller model | 
Licens | 
Suite | 
Vurdering
 | 
Ghostscript | 
AGPL-3.0 | 
Ikke brugt | 

 | 
Essentia.js | 
AGPL-3.0 | 
Ikke brugt | 

 | 
@imgly/background-removal | 
AGPL-3.0 | 
Ikke brugt | 

 | 
BRIA RMBG 1.4 og 2.0 | 
Ikke-kommerciel | 
Ikke brugt | 

 | 
ffmpeg.wasm | 
Afhænger af build (LGPL eller GPL) | 
2, 3 | 

 | 
libheif | 
LGPL-3.0 | 
1 | 

 | 
SoundTouchJS | 
LGPL-2.1 | 
2 | 

 | 
Piper | 
Ældre versioner MIT, piper1-gpl er GPL-3.0; stemmer varierer | 
4 | 

 | 
Moonshine | 
Formentlig MIT | 
4 | 

 | 
Dansk ordliste (fx hunspell da_DK) | 
Varierer | 
8, 10 | 

 | 
pdf.js | 
Apache-2.0 | 
1 | 

 | 
pdf-lib | 
MIT | 
1 | 

 | 
qpdf | 
Apache-2.0 | 
1 | 

 | 
Tesseract.js | 
Apache-2.0 | 
1, 4 | 

 | 
WebCodecs | 
Browser-API | 
1, 2, 3 | 

 | 
Demucs | 
MIT | 
2 | 

 | 
RNNoise | 
BSD-3-Clause | 
2 | 

 | 
BiRefNet | 
MIT | 
3, 7 | 

 | 
U²-Net | 
Apache-2.0 | 
3, 7 | 

 | 
Whisper | 
MIT | 
4 | 

 | 
Kokoro-82M | 
Apache-2.0 | 
4 | 

 | 
jsdiff | 
BSD-3-Clause | 
4 | 

 | 
JsBarcode | 
MIT | 
5 | 

WebCodecs er browserens indbyggede video- og lydkoder. Den er hurtigere end ffmpeg.wasm og har ingen licensbyrde, så den bør være førstevalget til komprimering og konvertering.
## Plan for 2027
De to betalingssuiter lanceres først, så der kommer indtægt, mens trafik-suiterne vokser via SEO.
Hver suite måles 8 uger efter lancering på trafik og konvertering, før næste kvartals rækkefølge låses.
## Kilder
[Semrush: ilovepdf.com](https://www.semrush.com/website/ilovepdf.com/overview/)
[Semrush: vocalremover.org](https://www.semrush.com/website/vocalremover.org/overview/)
[Semrush: vocalremover.org, konkurrenter](https://www.semrush.com/website/vocalremover.org/competitors/)
[Tekpon: remove.bg-priser](https://tekpon.com/software/removebg/pricing/)
[Ahrefs: coolors.co](https://ahrefs.com/websites/coolors.co)
[Hugging Face: lokale talemodeller i browseren](https://huggingface.co/organizations/rmbg/activity/all)
[Trustpilot: QR.io](https://au.trustpilot.com/review/qr.io?page=9)
[Hunted: Relabely](https://hunted.space/product/relabely)
[Semrush: wheelofnames.com](https://tr.semrush.com/website/wheelofnames.com/overview)
[Semrush: spinthewheel.app, konkurrenter](https://nl.semrush.com/website/spinthewheel.app/competitors)
[Unstar: CV-byggere 2026](https://unstar.app/blog/resume-io-zety-canva-indeed-novoresume-resume-builder-apps-ranked-2026)
[ResuFit: MyPerfectResume](https://www.resufit.com/blog/myperfectresume-review-is-it-worth-the-cost-a-pricing-value-analysis/)
[Semrush: sudoku.com](https://www.semrush.com/website/sudoku.com/overview/)
[Google: Omni Calculator](https://www.google.co.in/ads/publisher/stories/omni_calculator/)
[Semrush: monkeytype.com](https://www.semrush.com/website/monkeytype.com/overview/)
