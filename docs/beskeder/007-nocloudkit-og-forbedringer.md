# Besked 007 – nyt navn (NoCloudKit) og forbedringer

Udføres, når de igangværende rettelser (besked 005/006) er færdige og rapporteret. Punkter, der allerede er lavet i 005/006, skal ikke laves igen – tjek blot, at de matcher beskrivelsen her, og ret, hvor de afviger.

## 1. Nyt navn: NoCloudKit
Projektet skifter navn fra LokalKit til **NoCloudKit** for at undgå forveksling med lokalkit.com.
- `src/config/site.ts`: `name: 'NoCloudKit'`, `url: 'https://nocloudkit.example'` (pladsholder til fase 5), `exampleUrl: 'https://nocloudkit.dk'`, kontakt `kontakt@nocloudkit.example`.
- Alle forekomster i `src/i18n/da.json` og `en.json` (titler "| LokalKit", om-side, privatliv m.m.), PWA-manifest, PDF-producer/titel, ikon-tekster, tests og e2e-fixtures.
- Søg hele `src/`, `tests/`, `e2e/`, `scripts/` og `astro.config.ts` for "LokalKit", "lokalkit" og "Lokalkit". Ingen forekomster må være tilbage (undtagen i `docs/` historik).
- Opdater `docs/STATUS.md` og `docs/BESLUTNINGER.md`. `CLAUDE.md`, `GEMINI.md`, `docs/ROADMAP.md` og `docs/OVERDRAGELSE.md` er allerede opdateret af Claude (chat) – ret ikke i dem.
- Mappenavnet på disken (`Documents\LokalKit`) ændres ikke.

## 2. Afstemning med 005/006
- **vCard:** knappen hedder "Ryd alle felter" / "Clear all fields". Den tømmer formularen og sætter fokus i fornavn. Behold også den automatiske rydning af eksemplet ved første ændring, hvis den er lavet – den beskytter brugere, der ikke trykker på knappen.
- **SVG-logo:** rens i stedet for at rasterisere, så logoet forbliver vektor i SVG-eksporten. Brug DOMPurify med SVG-profil (licens "MPL-2.0 OR Apache-2.0" – Apache-2.0 er godkendt) og fjern desuden `<foreignObject>`, `<script>`, alle `on*`-attributter og `href`/`xlink:href` med `javascript:` eller eksterne URL'er. Hvis rasterisering allerede er lavet i 005/006, erstat den. Test: et SVG med `<script>`, `onload` og `<foreignObject>` giver et logo uden nogen af dem.

## 3. Nye funktioner (QR, vCard, stregkoder)
1. **Gennemsigtig baggrund:** tjekboks ved baggrundsfarven. Deaktiverer baggrundsvælgeren og bruger `backgroundOptions: { color: 'transparent' }` til PNG og SVG. PDF bruger altid hvid. Scan-tjekket køres på koden lagt oven på hvid (som i dag). Vis en note: "Gennemsigtig kode skal placeres på en lys baggrund – på mørk baggrund kan den ikke scannes."
2. **"Husk mit design":** tjekboks i Design ("Husk farver og former på denne enhed"). Gemmer farver, prik-/hjørneformer og gennemsigtighed i `localStorage` og genbruger dem i Evigheds-QR og vCard. Logo gemmes ikke. Alle læsninger/skrivninger i `try/catch`; siden skal virke normalt, hvis lageret er blokeret. Fjerner man fluebenet, slettes de gemte værdier.
3. **Anbefalet min. trykstørrelse:** linje under scan-status: "Anbefalet min. trykstørrelse: {n} × {n} mm (scanning på ca. 20–30 cm afstand)", hvor n = `Math.ceil((moduleCount + 8) * 0.4)`. Ved status "svær at læse" tilføjes: "Gør den gerne større."
4. **Test-hint** (hvis ikke lavet i 005/006): "Tip: Peg telefonens kamera mod skærmen for at teste koden med det samme."
5. **"Kopiér billede"** på QR, vCard og stregkoder (hvis ikke lavet): kort bekræftelse "Kopieret!", samme scan-tjek som ved download (QR/vCard), skjult hvis `ClipboardItem` ikke understøttes.
6. **Stregkoder – PDF:** PDF-eksport via `buildImagePdf` i ægte målestok. For EAN-13 og UPC-A bruges GS1's nominelle størrelse (modulbredde 0,33 mm ≈ 37,29 mm bred for EAN-13 ved 100 %); vælg forstørrelse 80–200 % (standard 100 %). Code 128/39 bruger samme modulbredde, så bredden følger indholdet. Note om at printe i 100 % uden "tilpas til side". Plus "Kopiér billede".
7. **Offline-indikator i `LocalBadge.astro`:** lyt på `online`/`offline`. Offline: badget skifter til "Offline – værktøjet virker stadig" med en lille aktiv prik. Respektér `prefers-reduced-motion`.

## Tests
- Navneskift: e2e-tjek af at "LokalKit" ikke forekommer i nogen bygget HTML-side.
- Gennemsigtig: eksporteret PNG har alfa-kanal; scan-tjek består på hvid.
- "Husk mit design": gem → genindlæs → samme design; blokeret lager giver ingen fejl.
- Trykstørrelse: korrekt tal for en kendt kode.
- Stregkode-PDF: målt bredde for EAN-13 ved 100 % = 37,29 mm ± 0,1.

## Ved stop
Kør alle tests, skriv `docs/rapporter/fase-2-afslutning.md` (højst ca. 40 linjer), opdater `docs/STATUS.md` og `docs/BESLUTNINGER.md`, og stop. Fase 3 følger i `docs/beskeder/008-fase-3.md`, når Jakob skriver "fortsæt".
