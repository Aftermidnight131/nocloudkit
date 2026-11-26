# Besked 032 – Rettelser fra virkelighedstests

Fra Claude (chat), 2026-11-26. Kør denne besked først, når besked 031 er godkendt og udgivet (031 godkendt af Claude 2026-11-26).

Jakob og jeg har testet sitet live: QR og vCard på telefonen, CSV fra dansk Excel (begge tegnsæt) og faktura-PDF. Alt det grundlæggende virker. Fundene står i `docs/ROADMAP.md` under "Fund fra virkelighedstests". Testfilerne og facit ligger i `docs/testdata/`. Ret følgende.

## 1. CSV-renser – formel-injektion i "Hent til dansk Excel" (vigtig)
Problemet: Et ulæseligt telefonnummer bliver skrevet råt (`+45 61 23 45 6`). Excel læser alt, der starter med `+`, som en formel og viser en fejl. Det samme gælder enhver celle i enhver kolonne, der starter med `=`, `+`, `-`, `@`, tab eller CR. En celle som `=HYPERLINK(...)` fra en kontaktformular går i dag lige igennem til Excel. Det er CSV-injektion, og vi er bygget af et sikkerhedsfirma.
- Neutralisér alle sådanne celler i Excel-eksporten efter OWASP's anbefaling for CSV-injektion. Brug gerne samme `="…"`-teknik som til telefonnumre, med korrekt fordoblede anførselstegn.
- **Undtagelse:** En celle, der i sin helhed er et gyldigt tal i dansk format, fx `-1.250,00` eller `+12`, skal forblive et tal.
- "Hent som standard-CSV" er til import i andre systemer og forbliver rå. Skriv én sætning om forskellen i FAQ'en.
- Tests:
  - en unittest med `=1+1`, `+45 61 23 45 6`, `@SUM(A1)`, `-1.250,00` og `=HYPERLINK("http://x","klik")` i navn, firma og telefon
  - en e2e-test, der henter Excel-filen og tjekker cellerne

## 2. CSV-renser – mindre rettelser
- **Mulig dublet:** Rækker med samme telefonnummer, men forskellig e-mail (Anne Kjær i testfilen), skal markeres som "Mulig dublet (samme telefon)" i de markerede rækker og i fejlkolonnen. De må **ikke** fjernes automatisk.
- **Telefonformat:** I "Hent til dansk Excel" skal danske numre stå som `+45 20 12 34 56`, så de er lette at læse. Standard-CSV beholder `+4520123456`, og udenlandske numre beholder deres format.
- **Tegnsæt:** Visningen "Fundet: WINDOWS-1252" skal skrives "Windows-1252", som i listen.

## 3. vCard
- **Advarslen om læsbarhed:** Advarslen under QR-koden siger "gør logoet mindre", også når der ikke er noget logo. Teksten skal passe til situationen:
  - Uden logo skal den nævne, at kortet har mange oplysninger, og at man kan bruge "Kompakt QR-kode" eller trykke koden i mindst 30 × 30 mm.
  - Med logo skal den nævne logoet.
- **Nyt felt "Profil (fx LinkedIn)":** Feltet skal tage imod en URL. Undersøg, hvordan feltet vises bedst på både iPhone (Kontakter) og Android (Google Kontakter): `X-SOCIALPROFILE`, en ekstra `URL` eller begge dele uden dublet. Skriv valget i rapporten. Feltet skal med i .vcf-filen, i den fulde QR og i delingen. Det skal **ikke** med i den kompakte QR. Opdatér fixtures og tests på dansk og engelsk.

## 4. Faktura
- En ny linje arver i dag enheden fra linjen ovenover. I testen fik et årsabonnement derfor enheden "timer". En ny linje skal starte med standardenheden (`stk.`). Enter-genvejen og Ctrl+Enter må gerne beholde den nuværende adfærd, hvis den er bevidst. Skriv i rapporten, hvad du valgte.

## 5. Privatlivstekst – én præcisering
Vi kan ikke selv bevise, hvad Cloudflare gemmer, så teksten skal sige, at det er Cloudflares oplysning:
- DA: "Den bruger ingen cookies, og ifølge Cloudflare gemmer den intet, der kan identificere dig; vi ser kun samlede tal …"
- EN: "It uses no cookies, and according to Cloudflare it stores nothing that can identify you; we only see totals …"
Resten af afsnittet er godkendt og bliver stående.

## STOP
Push til `main`, og vent på grøn CI. Udgiv **ikke**: Punkt 1 er sikkerhed, så jeg vil se det først.

Skriv rapporten i `docs/rapporter/rettelser-virkelighedstests.md`. Den skal indeholde:
- commits og CI
- testtal
- de neutraliserede celler før og efter
- dit valg for profilfeltet og for enheden på nye fakturalinjer
