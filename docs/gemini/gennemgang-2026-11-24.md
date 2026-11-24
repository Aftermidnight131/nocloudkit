# Til Gemini: komplet gennemgang af NoCloudKit – forretning og plan

Vedhæftet: `nocloudkit-forretning.txt` (alle projektets dokumenter: produktoversigt, roadmap, beslutningslog, status, specs og de seneste rapporter – ikke koden).

Du er second opinion på NoCloudKit. Læs hele filen, og lav en **ærlig, komplet gennemgang af virksomheden og planen** – som en erfaren investor og produktchef, der vil have projektet til at lykkes, men ikke er bange for at sige, at noget er forkert. Svar på dansk.

## Status lige nu (24. november 2026) – ikke alt står i filerne
- Tre suiter har en færdig første version: **Web & Biz** (7 værktøjer inkl. faktura), **ClassKit** (7) og **DevKit** (6) – i alt 20 værktøjer på dansk og engelsk, testet i Chromium, WebKit og Firefox, CI grøn.
- **Intet er online endnu.** Domænet (nocloudkit.com primært, .dk viderestilles) købes snart; Cloudflare Pages er ikke sat op. Der er altså **0 besøgende og 0 kr. i indtægt**, og Googles "ur" for de nye sider er ikke startet.
- Næste suite under bygning: **Beregner Norden** (spec vedlagt). Derefter CareerKit.
- Betaling (Pro som engangskøb) bygges først, når der er trafik; foreløbigt førstevalg er Stripe Managed Payments (sælger over for kunden), salg under ejerens CVR (Nordic Web Sikring).
- **Ejeren er solo-founder med fuldtidsjob** (ca. 32 timer/uge i hjemmeplejen) og bygger med AI: Claude (chat) som arkitekt, Claude Code som udvikler, dig som sparringspartner. Tempoet begrænses mere af ugentlige brugsgrænser i AI-værktøjerne og af ejerens tid end af kodning. Målet er indtjening, ikke antal apps.

## Det vil jeg have svar på
1. **Samlet vurdering:** Er det her en forretning, der realistisk kan give en mærkbar indtægt inden for 6–12 måneder? Hvad er dit bedste bud på trafik og indtjening, og hvad bygger det på? Skeln tydeligt mellem fakta (med kilde) og antagelser.
2. **Strategien "bredde før dybde":** Vi bygger første versioner af mange suiter, før noget er online. Er rækkefølgen rigtig – eller burde vi lancere de 20 færdige værktøjer nu og bygge videre bagefter? Hvad koster det at vente?
3. **Suiterne én for én** (alle 11 i `SUITER.md`): hvilke har reel chance, hvilke bør skrinlægges eller slås sammen, og findes der en bedre suite, vi mangler? Udfordr især de punkter under "Hvor vi er bedre", du ikke tror på.
4. **Indtægtsmodellen:** Annoncer passer dårligt med løftet om "ingen cookies, ingen sporing" (annoncenetværk kræver typisk cookies og samtykkebanner) – hvordan vil du løse det? Er Pro som engangskøb realistisk for de enkelte suiter, og til hvilke priser? Andre modeller (sponsorater, affiliate, B2B/skolelicens, white label)?
5. **Distribution:** Ud over Google – hvordan får vi de første 1.000 og 10.000 besøgende? Konkrete kanaler, communities, lanceringer og backlinks, der passer til en solo-founder med lidt tid.
6. **Brand og positionering:** Holder navnet NoCloudKit og budskabet "intet uploades, ingen abonnementsfælder"? Hvordan gør vi det troværdigt over for brugere, der ikke kender os?
7. **Risici:** juridisk (GDPR, markedsføringsloven og løfter som "intet uploades", faktura efter momsbekendtgørelsen § 58, ansvar for lønberegning), vedligehold (satser hvert år, browseropdateringer), afhængighed af AI-værktøjer, konkurrence fra AI-genererede værktøjsfabrikker.
8. **Hvad skal vi holde op med** – arbejde, der ikke flytter indtægten?
9. **Plan:** de næste 30 og 90 dage med 3–5 målbare mål.

## Form på svaret
- Start med **din konklusion i 5 linjer**.
- Derefter **top 5 risici** og **top 5 muligheder**, hver med en konkret handling.
- Så punkt 1–9 i rækkefølge, korte afsnit, ingen fyld.
- Til sidst **en rangeret liste over anbefalinger** (effekt / indsats: høj/mellem/lav) og **spørgsmål til ejeren**, hvis noget mangler for at give et sikkert svar.
- Tal om markeder, trafik og priser skal have en kilde eller være markeret som skøn. Sig det, når du ikke ved noget.
- Rammer, der er besluttet og ikke skal genforhandles uden en god grund: alt kører lokalt i browseren (ingen backend ud over evt. én lille licensfunktion), kun MIT/Apache-2.0/BSD/ISC-licenser i browseren, CSP er slået til, ingen Pro-låse før salget er åbent. Mener du, at en af dem bremser indtægten, så sig det og begrund det.
