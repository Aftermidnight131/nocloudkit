# Besked 010 – tillæg til besked 009

Læs, før fase 4 starter (eller tilpas, hvis den er i gang). Alt i 009 gælder stadig; dette præciserer.

## Firefox i Playwright
`firefox-desktop` og `firefox-mobile` skal kun med, når `process.env.CI` er sat (eller `FIREFOX=1` for manuel kørsel). Lokalt kører `npm run test:e2e` så de 4 Chromium/WebKit-projekter uden at fejle på Windows-DLL'en. GitHub Actions kører alle 6.

## CSV-eksportknapperne – tekster
- Under **"Hent til dansk Excel"**: "Til at åbne direkte i Excel: æøå, semikolon og bevarede nuller og +45." / "For opening directly in Excel: special characters, semicolons and preserved leading zeros and +45."
- Under **"Hent som standard-CSV"**: "Rene værdier med komma – til import i regnskab, webshop, nyhedsbrev eller CRM." / "Plain values with commas – for importing into accounting, webshops, newsletters or CRMs."

## Fase 4 – præciseringer til e-mailsignaturen
- **Felter:** fornavn/efternavn, titel, firma, telefon, mobil, e-mail, hjemmeside, adresse, logo-URL og sociale links: LinkedIn, Facebook, Instagram, X og GitHub (vises kun, hvis udfyldt).
- **Design:** 3 skabeloner, accentfarve med hex-felt (som på QR) og skriftstørrelse (lille/normal/stor). "Husk mit design" gemmer skabelon, farve og skriftstørrelse – aldrig personlige oplysninger.
- **Eksport:** primær "Kopiér signatur" (text/html + text/plain); sekundær "Kopiér HTML-kode" og "Hent som .html-fil".
- **Logo-URL:** forklar på siden, at Gmail og Outlook blokerer eller fjerner `data:`-billeder, derfor en offentlig billed-URL. Advar straks ved ugyldig eller ikke-https URL.
- Sociale links som tekst eller som små ikoner fra brugerens egne URL'er – ingen ikoner hentet fra tredjeparter.
- Commit-besked ved afslutning: "Fase 4: e-mailsignatur".
