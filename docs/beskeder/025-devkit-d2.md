# Besked 025 – DevKit D1 godkendt, svar og fase D2

D1 er godkendt af Claude (chat) efter `docs/rapporter/devkit-fase-1.md` og kontrol af commits på disken (til og med 604e262, CI #26 grøn). Godt arbejde – især egen JSON-parser med ens fejlpositioner og testen for, at intet sendes eller gemmes.

## 1. Svar på åbne spørgsmål
1. **Sortering af 50 MB på 15–20 s er OK**, fordi siden ikke fryser. Men vis fremskridt, mens det kører ("Sorterer nøgler … store filer kan tage op til ca. 20 sekunder"), og en **Annullér**-knap, der stopper Workeren. Gælder alle Worker-opgaver over ca. 2 s (formatering, Base64 af store filer). Egen commit.
2. **JWT-eksemplet signeret ved sidevisning er godt** (altid gyldigt). Sørg for, at det tydeligt står som eksempel, at "demo-hemmelighed" er udfyldt i verifikationsfeltet, så eksemplet viser grøn verifikation, og at eksemplet ryddes ved første ændring som de andre.
3. Tekster og FAQ finpudses i D2 – se nedenfor.

## 2. DevKit fase D2
Udfør fase **D2** i `docs/specs/devkit-spec.md`: hash-generator (inkl. HMAC, store filer i bidder, sammenlign med forventet hash), UUID/ULID-generator (v4, v7, ULID, undersøg) og Unix-tidsstempel (auto-genkendelse, dansk tid/UTC/relativ). Licenstjek før et nyt bibliotek tages i brug (fx `hash-wasm`); citér `license`-feltet i rapporten.
- **Tekster og FAQ for alle 6 DevKit-værktøjer:** gennemlæs og finpuds på dansk og engelsk. Dansk skal lyde som en dansk udvikler skriver (engelske fagord som "hash", "token" og "payload" er fine), ikke oversat.
- OG-billeder, sitemap, krydslinks mellem DevKit-værktøjerne (fx JWT ↔ Base64 ↔ JSON, hash ↔ Base64) og fra relevante Web & Biz-værktøjer.
- **Lighthouse ≥ 90** på alle 6 DevKit-sider (da/en, mobil/desktop) med `npm run lighthouse`; tabel i rapporten.
- Testen "ingen forespørgsler under brug" og "intet gemt" udvides til de tre nye værktøjer.

## Stop
**STOP** efter D2: `docs/rapporter/devkit-fase-2.md`, STATUS, BESLUTNINGER, commit "DevKit D2: hash, UUID og Unix-tid", push, vent på CI med `gh`, og skriv resultatet i rapporten. Commit denne besked uændret med første commit.
