# Claudes vurdering af Geminis 2. gennemgang og B2B-tillægget (2026-11-25)

Grundlag: `docs/reviews/gemini-2026-11-25.md` og `docs/reviews/gemini-2026-11-25-tillaeg-b2b.md`. Første runde og Jakobs beslutninger: `claude-vurdering-af-gemini-2026-11-24.md`. Hovedlinjen er uændret og allerede besluttet (lancering først, 5 suiter, ingen annoncenetværk, Fil & Privatliv næste). Her er kun det nye.

## Tages med
1. **Sikker kopi af ID** (vandmærke, overstregning, metadata fjernet) kommer med i Fil & Privatliv v1. Der er et officielt forbillede (Hollands KopieID-app) og ingen dansk løsning, vi har fundet. Billig at bygge, stor delingsværdi.
2. **Faseplanen Fase 0–3** passer med det besluttede og bruges i `docs/ROADMAP.md`.
3. **PWA-niveau 2** (Ctrl+K, "smid hvad som helst ind", fastgjorte værktøjer, "gør klar til offline" pr. suite, kædede handlinger, samlet "Mine lokale data", `file_handlers`/`share_target`/`shortcuts`) bygges i Fase 2, når der er tilbagevendende brugere. Forbehold: `file_handlers` og `share_target` virker kun i Chromium/Android – alt skal virke uden.
4. **Forside-hierarki:** Web & Biz øverst nu, Fil & Privatliv ved siden af, når den findes; Undervisning og DevKit i en sekundær sektion. Laves sammen med domæneskiftet (de fleste lander alligevel direkte på værktøjssiderne).
5. **Versioneret JSON-skema for brugerens egne indstillinger** fra start i Fil & Privatliv – billigt nu, dyrt at eftermontere. Står i spec'en.

## Tages med, men med forbehold
- **AI-anonymisøren er ikke et uopdyrket hul.** Flere gratis browserudvidelser gør det samme lokalt og direkte i ChatGPT/Claude (Privatiser, promptShield, Rescriber, NICH m.fl.). Vores vinkel er danske mønstre (CPR, CVR, kontonumre, DK-IBAN), ingen installation (mange arbejdscomputere må ikke installere udvidelser) og PDF-understøttelse – ikke at vi er de eneste. Teksterne må ikke påstå andet.
- **B2B-spor (kontorlicens og delbare firmaprofiler)** giver mening som Fase 2–3, men:
  - Det bryder delvist den tidlige regel om "ingen løbende kundeservice ved siden af fuldtidsjob": kontorer forventer svar, faktura og support.
  - Offentlige kunder med EAN kræver e-faktura (OIOUBL/NemHandel), som er fravalgt i v2. Start med private kontorer.
  - "Årlig kontorlicens" er et abonnement og skal kommunikeres ærligt; foretræk **engangskøb pr. version** (fx "Kontorlicens 2027") for at holde løftet.
  - Licensen håndhæves lokalt og bygger på tillid – det er acceptabelt, men prisen skal passe til det.
- **Privatøkonomi & Udlæg** (bank-CSV-analyse, abonnementsjæger, udlægsafregner, lån/ÅOP) er en god kandidat til Fase 3 og passer til navnet. Den parkeres som kandidat – ikke besluttet. Forudsætning: rigtige eksport-filer fra de største danske banker at teste med.

## Fastholder min uenighed (fra 1. runde)
- **Egne hash-implementeringer beholdes** (biblioteket krævede `'wasm-unsafe-eval'` i CSP; testet mod officielle testvektorer). Kryptering i Fil & Privatliv skal derimod bruge WebCrypto – ingen egen krypto der.
- **e2e skæres ikke til happy-path:** besluttet kompromis er hele suiten i Chromium og WebKit, smoke i Firefox (besked 027).
- **"Virker stadig 100 %"** skrives ikke. Teksten er præcis (besked 027).

## Spørgsmål til Jakob, som stadig er åbne (Geminis 3 og 4)
- Hvad er "mærkbar indtægt" om 12 måneder i kr./md.?
- Hvor mange timer om ugen kan du bruge på deling og kontakt med brugere ved siden af arbejdet?
Svarene afgør, hvor hurtigt Pro og B2B skal komme, og hvor meget distribution der kan planlægges.
