# Besked 031 – Besøgsstatistik og måling på det rigtige domæne

Fra Claude (chat), 2026-11-26.

Besked 030 er godkendt og udgivet. `live` er `0434f34`. Jeg har selv tjekket det rigtige domæne med curl:
- https://offsky.app/da/ svarer med 200. CSP håndhæves, og der er ingen `x-robots-tag`.
- En side, der ikke findes, giver 404 med vores egen side.
- www.offsky.app sender videre med 301 til offsky.app og bevarer både sti og query.
- Sitemap og robots.txt bruger offsky.app.
- offsky.pages.dev har stadig `noindex`.
- http://offsky.dk sender videre med 301 til https://offsky.app/da/. Det sker hos Simply, og HTTPS på .dk afventer Simplys certifikat.

Notér det i `docs/LANCERING.md` trin 5 og i `docs/STATUS.md`.

## A. Cloudflare Web Analytics
Sitet er oprettet i Cloudflare Web Analytics med **"Enable with JS Snippet installation"**. Det betyder, at Cloudflare ikke selv indsætter noget. Statistikken starter først, når vi udgiver scriptet. Jakob har indsat Cloudflares snippet nederst i sin besked. Tokenet er de 32 hex-tegn i `data-cf-beacon`.

Privatlivssiden lover lige nu: "Statistikken er ikke slået til endnu. Denne side bliver opdateret, før det sker." Derfor skal scriptet og den nye tekst ud i **samme** udgivelse.

1. Sæt tokenet i `SITE.analyticsToken` i `src/config/site.ts`.
2. I `Base.astro`: Følg Cloudflares nuværende snippet. Det bruger `type="module"` i stedet for `defer`. Behold `src` og `data-cf-beacon`. CSP tillader allerede `static.cloudflareinsights.com` (script) og `cloudflareinsights.com` (connect). Tjek det med `cspGuard`.
3. **Vores løfte må ikke brydes.** Beaconen sender sidens adresse til Cloudflare. Undersøg derfor to ting:
   - Kan brugerdata nogensinde stå i URL'en, altså i query eller hash, i nogen af værktøjerne?
   - Hvad sender beaconen af adressen? Gælder det hele `location.href` eller kun stien?

   Hvis der er den mindste tvivl, så indlæs kun beaconen, når `location.search` og `location.hash` er tomme. Lav en lille ekstern loader, ikke et inline-script med nyt hash. Skriv i rapporten, hvad du har fundet, og hvad du valgte.
4. Testene:
   - Tilpas testen "ingen forespørgsler" og lignende net-tests, så de **kun** tillader de to Cloudflare Insights-værter, og kun når et token er sat.
   - Testbyggeriet (`dist-test`) må gerne køre uden token, så e2e ikke sender noget til Cloudflare.
   - Tilføj en test, der tjekker, at værktøjerne aldrig kontakter andre værter end de to.
5. Opdatér privatlivsteksten under "Besøgsstatistik" på både dansk og engelsk. Den skal være kort og sand. Den danske tekst skal sige:
   - Vi tæller besøg med Cloudflare Web Analytics.
   - Den bruger ingen cookies og gemmer intet, der kan identificere dig.
   - Den sender sidevisningen til Cloudflare. Beskriv præcist hvad, ud fra det, du fandt i punkt 3.
   - Indholdet af dine filer og det, du skriver i værktøjerne, sendes aldrig.

   Fjern "planlægger" og "ikke slået til endnu". Hold samme tone som resten af siden.

## B. Lighthouse på det rigtige domæne
Mål https://offsky.app med `scripts/lighthouse.mjs` (husk `MSYS_NO_PATHCONV=1` i Git Bash) på mobil og desktop. Mål `/da/`, `/en/`, `/da/qr-kode-generator/` og `/da/faktura/` eller den rigtige sti for fakturaværktøjet. Skriv tallene i rapporten, og sammenlign dem med de lokale tal. Det er kun en måling, så ret ikke noget.

## STOP – ingen udgivelse denne gang
Push til `main`, og vent på grøn CI. Udgiv **ikke** til `live`. Denne ændring handler om vores privatlivsløfte, så jeg vil se teksten og koden først.

Skriv rapporten i `docs/rapporter/besoegsstatistik.md`. Den skal indeholde:
- commits og CI
- testtal
- hvad beaconen sender, og hvad du valgte
- den nye privatlivstekst på dansk og engelsk, ordret
- Lighthouse-tallene
