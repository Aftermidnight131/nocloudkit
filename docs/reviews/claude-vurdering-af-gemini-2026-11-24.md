# Claudes vurdering af Geminis gennemgang (2026-11-24)

Geminis svar: `docs/reviews/gemini-2026-11-24.md`. Kort: **Gemini har ret i det vigtigste** – at intet er online, er projektets største problem, og annoncemodellen kolliderer med løftet. På enkelte tekniske punkter tager Gemini fejl eller går for langt. Beslutningerne træffes af Jakob; de står nederst.

## Enig – og det bør vi gøre
1. **Gå live nu.** Hver uge uden domæne udskyder Googles ur for 20 færdige værktøjer. Kræver kun domænekøb og Cloudflare-opsætning (tjeklisten `docs/LANCERING.md` er klar).
2. **Julebanko er tidskritisk.** Bankoplader og ord-bingo rammer højsæsonen de næste 4 uger, og dansk konkurrence er svag. Det er den bedste grund til at lancere i denne uge.
3. **Sæt Beregner Norden på pause.** Løn efter skat har reel konkurrence og tungt årligt vedligehold (to kilder var allerede uenige om toptopskattegrænsen). Moms og avance flyttes senere ind i Web & Biz ved fakturaen. Besked 026 sendes ikke.
4. **Drop annoncenetværk (AdSense m.fl.).** De kræver cookies og samtykkebanner og ville bryde CSP og løftet. Indtægt: Pro som engangskøb, evt. cookiefri sponsorbokse og tydeligt mærkede danske anbefalinger.
5. **Smal fokus.** De 6 svageste suiter parkeres (ikke slettes): Beregner Norden (undtagen moms/avance), BrainBox, TypeLab, AudioLab, CreatorBox (de to bedste dele flyttes), Text & Study. De kan genoptages, hvis data viser det.
6. **Fil & Privatliv som næste suite**, med lokal AI-anonymisør, udfyld og underskriv PDF, destruktiv overstregning, saml/opdel PDF og billedsløring. Det passer bedre til navnet end noget andet og har en tydelig nyhedsvinkel (AI og persondata).
7. **ClassKit skal ikke være visningsnavn ved lancering** (Apple bruger navnet). Brug "Undervisning" / "Classroom tools".
8. **Afsender på Om-siden** (navn og CVR) giver tillid – og kræves alligevel, når der sælges Pro.
9. **Kreditnota og senere timeseddel/kørselsregnskab → faktura** er den rigtige måde at gøre Web & Biz til noget, man bruger hver uge.

## Uenig eller nuanceret
- **"Stop med egne krypto-/parser-motorer."** Hash-generatoren bruger egne implementeringer, fordi biblioteket (`hash-wasm`) kræver `'wasm-unsafe-eval'` i CSP. De er testet mod officielle testvektorer og bruges til checksummer, ikke kryptering. Kryptering af filer i Fil & Privatliv skal derimod bruge browserens WebCrypto – ingen egen krypto der. Beholdes.
- **"Skær e2e ned til happy-path under 10 min."** Testene har fanget rigtige fejl (service workeren kunne ikke installeres, låse uden købsknap, fuldskærm der hang i Safari). Men de koster tid og kvote. Kompromis: hele suiten i Chromium og WebKit (iPhone-brugere er mange i Danmark), kun en smoke-pakke i Firefox – og CI køres kun ved kodeændringer som nu.
- **"Scan-garanti".** Ordet står ikke på sitet (der står "Verificeret scanbar"); det står kun i interne dokumenter. Ingen ændring på sitet nødvendig, men interne tekster rettes til "scan-tjekket".
- **"Flytilstands-testen"** er en god idé, men teksten skal være præcis: et værktøj virker uden internet *efter* det er åbnet én gang, og signaturens logo-tjek bruger netværket. Ikke "100 %".
- **Trafik- og indtægtstal** er skøn uden kilde. De kan bruges som pejlemærker, ikke som plan.
- **AI-anonymisøren** kan finde CPR, e-mail, telefon, kontonumre og ord, brugeren selv angiver, sikkert. Navne i fri tekst kan ikke findes pålideligt uden en sprogmodel; værktøjet skal sige det og bede brugeren gennemse resultatet. Aldrig "100 % anonymiseret".
- **Pro tidligt (ved 500–1.000 besøg)** er fornuftigt som test, men kræver revisor-snak, handelsbetingelser, refusionsvilkår og afsenderoplysninger. Planlæg det, når der er trafik – ikke før lancering.

## Det kræver beslutning fra Jakob
1. Accepteres kursskiftet (live nu, Beregner Norden på pause, 5 suiter i fokus, ingen annoncenetværk)?
2. Næste suite efter lanceringen: Fil & Privatliv eller CareerKit?
3. Hvad står på Om-siden: dit navn (og evt. foto) + NWS' CVR, kun NWS, eller vent?
4. Domænekøb og Cloudflare: i denne uge? (.com ca. 10–11 USD/år hos Cloudflare; .dk via dansk forhandler, Punktum dk's gebyr er 72,50 kr./år + forhandlerens tillæg. Cloudflare Pages, Web Analytics og e-mailviderestilling er gratis.)
