# Besked 003 – layout og menu

Udføres efter besked 002 og før fase 2, fordi det ændrer kernen, som de næste 5 værktøjer bygger på. Designet er rent og tilgængeligt; ændringerne handler om, at brugeren ser værdien med det samme, og at menuen kan vokse til flere suiter.

## Menu (kerne)
1. Erstat menupunktet "Web & Biz" med **"Værktøjer ▾" / "Tools ▾"**: en dropdown, der viser værktøjerne grupperet under suitens navn (overskriften linker til suite-siden). Lavet med `<details>`/knap + liste, fungerer uden JS, lukker med Esc og ved klik udenfor, fuld tastaturbetjening.
2. Mobil (under ca. 640 px): samme indhold som fuldskærms-panel bag en "Menu"-knap. Sprogskifter og "Om" ligger i panelet.
3. Byg menuen ud fra `routes.ts`, så nye suiter automatisk kommer med. "Kommer snart"-værktøjer vises nedtonet uden link.
4. Footer: tilføj en kolonne med links til alle færdige værktøjer pr. suite (intern linkning til SEO).

## QR-værktøjet (mønster for alle værktøjer)
5. **Udfyld et eksempel ved første visning**, så der står en færdig, verificeret kode, når siden åbner: Link-typen med `https://lokalkit.dk` (brug `SITE.url`, når domænet er sat). Feltet vises udfyldt, så brugeren bare overskriver. Tomt-tilstanden bruges kun, når brugeren selv rydder feltet.
6. **Design åben som standard på desktop** (min-width 900 px), lukket på mobil. Det fylder det tomme felt under formularen ud og viser logo og farver, som er salgsargumentet.
7. **Eksport:** én primær knap "Hent PNG" med en størrelsesvælger ved siden af (512 / 1024 / 2048, standard 1024). SVG og PDF som sekundære knapper. Tre store grønne knapper er for tungt.
8. **Logo-upload:** erstat browserens native filvælger ("Choose File / No file chosen") med et stylet felt på sidens sprog: "Træk et logo hertil, eller vælg fil" + forhåndsvisning af logoet, når det er valgt. Drag-and-drop skal virke.
9. **Status:** "Verificeret scanbar" får et flueben-ikon og lidt mere vægt – det er værktøjets kendetegn. Skjul linjen "Fejlkorrektion: M" som standard; vis kun forklaringen, når et logo tvinger H.
10. Design-gitteret: placér farvevælgerne på én række og de tre formvalg på én række, så "Prikform" ikke står forskudt.

## Forsiden
11. Hero siger "intet uploades" tre gange (lead, mærke, punkt). Behold lead + mærket, fjern punktlisten eller erstat den med tre korte fordele uden gentagelse.

## Tests
- Menu: tastatur (Tab, Enter, Esc), virker uden JS, mobilpanel åbner og lukker.
- QR: siden viser en verificeret kode uden brugerinput; Design er åben på desktop og lukket på mobil; logo via drag-and-drop.
- Kør hele test-suiten. Tilføj "Ændringer efter besked 003" nederst i `docs/rapporter/fase-1.md`, og stop.
