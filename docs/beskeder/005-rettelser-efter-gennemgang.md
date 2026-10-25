# Besked 005 – rettelser efter ekstern gennemgang

Udføres **efter** fase 2 er færdig og rapporteret, før fase 3. Det er fund fra en ekstern gennemgang, som Claude (chat) har tjekket mod koden. Fund, der skyldtes, at fase 2 var halvfærdig (manglende `i18n/format`, ToolPage/[slug] uden vcard/barcode), er ikke med – tjek blot, at de er løst.

## Rettelser

1. **Inverteret QR må ikke få grønt flueben.** `decodeQr` bruger `inversionAttempts: 'attemptBoth'`, så en lys kode på mørk baggrund kan få "Verificeret scanbar", selvom mange scannere ikke læser den. Når `checkQrContrast(...).inverted` er sand, skal niveauet højst være `fragile` (gul status), uanset jsQR-resultatet. Test: hvid kode på sort baggrund giver gul status, ikke grøn.

2. **Eksport-lås.** I `onExport` i `qr-studio.ts` kan brugeren ændre koden, mens filen laves (100–400 ms), og så hentes den gamle kode. Tilføj en `exporting`-lås, som `refreshExport()` respekterer, og tjek `spec === current` lige før `download()`; ellers afbryd uden at hente. Gælder også vCard og stregkoder, hvis de har egen eksport.

3. **vCard-eksemplet må ikke kunne ende i brugerens kort.** Eksemplet (Mette Sørensen) fylder 12 felter. Glemmer brugeren ét felt, kommer eksemplets data med.
   - Tilføj en tydelig knap "Ryd eksempel" / "Clear example" øverst i formularen.
   - Når brugeren ændrer det første felt, ryddes alle andre eksempelfelter automatisk, og en lille tekst siger "Eksemplet er ryddet".
   - Test: skriv i navnefeltet → ingen af eksemplets øvrige værdier står tilbage.

4. **hreflang x-default.** På værktøjs-, suite- og infosider skal `x-default` pege på den engelske udgave af samme side, ikke på `/`. Kun `/`, `/da/` og `/en/` beholder `/` som x-default.

5. **Credits:** tilføj JsBarcode (MIT) og evt. andre nye pakker fra fase 2 i `src/config/credits.ts`.

6. **Mobilmenu og fokus:** når menupanelet er åbent, må Tab ikke føre fokus ud til siden bag det. Luk panelet, når fokus forlader det (som desktop-dropdownen), og sæt `aria-expanded` på knappen.

7. **SVG-logo:** rasterisér et uploadet SVG-logo til PNG (fx 1024 px) ved upload, så brugerens rå SVG-kode aldrig følger med i eksporten. Det er forsvar i dybden (scripts i et `<image>` kører normalt ikke) og giver ens resultat i alle browsere.

8. **vCard:** lyt også på `change`-events i `vcard-app.ts` (som QR gør), så browserens autofyld altid opdaterer koden.

## Små forbedringer i det fælles værktøjsmønster
9. **Hex-felt ved farvevælgerne:** et tekstfelt på 7 tegn ved siden af hver `<input type="color">`, synkroniseret begge veje, så brugeren kan indtaste en præcis brandfarve (fx `#0b6b4e`). Ugyldig værdi markeres, men ændrer ikke farven.
10. **"Kopiér billede"** ved siden af "Hent PNG" (QR, vCard, stregkoder): kopierer PNG'en til udklipsholderen med `navigator.clipboard.write`. Samme scan-tjek som ved download. Skjul knappen, hvis browseren ikke understøtter det.
11. **Test-hint:** under en verificeret kode på desktop en diskret linje: "Test den: peg telefonens kamera mod skærmen."

## Noteres til senere (byg ikke nu)
- Privatlivsteksten siger "ingen annoncer". Den skal opdateres, før annoncer eller betalings-checkout tilføjes – tilføj en linje om det i `docs/specs/web-biz-v2-spec.md` under Pro-fasen.
- Workbox precacher alle sider og al JS. Før suite nr. 2 skal HTML og værktøjsspecifik JS flyttes til runtime-caching, så første besøg ikke henter hele sitet.

## Ved stop
Kør alle tests, skriv "Rettelser efter besked 005" nederst i `docs/rapporter/fase-2.md`, opdater `docs/STATUS.md` og `docs/BESLUTNINGER.md`, og stop.
