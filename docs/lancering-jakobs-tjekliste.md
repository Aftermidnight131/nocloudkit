# Lancering – Jakobs tjekliste

Claude Code laver alt i koden. Denne liste er de trin, kun du kan gøre, fordi de kræver din konto, MitID eller betaling. Gør dem i den rækkefølge, de står.

## Status og udgifter

| Hvad | Status og pris |
|---|---|
| `offsky.dk` | ✅ Købt 2026-11-25 hos Simply.com. DNS Service er gratis; man betaler kun for fornyelse af domænet. |
| `offsky.app` | ✅ Købt 2026-11-25 hos Cloudflare. Det koster 8,20 USD det første år og derefter 14,20 USD/år, som er kostpris. |
| Cloudflare-konto, Pages (hosting), Web Analytics og e-mailviderestilling | Gratis |

## 1. Bekræft offsky.dk hos Punktum dk ✅
Ingen MitID var nødvendig, fordi Jakob allerede er godkendt hos Punktum dk. Mailen fra Punktum dk sagde, at domænet er klar inden for en time.

## 2. Cloudflare-konto og offsky.app ✅
1. Opret en gratis konto på dash.cloudflare.com, hvis du ikke har en.
2. Vælg **Domain Registration → Register Domains**, og køb `offsky.app`.

## 3. offsky.dk bliver hos Simply
offsky.dk skal ikke flyttes. Den skal kun sende besøgende videre til offsky.app, og det kan Simplys gratis DNS Service klare.
Sæt det op, når sitet kører på offsky.app (efter trin 6):
1. Gå til Simply-kontrolpanelet → `offsky.dk` → **DNS** → URL-viderestilling.
2. Vælg **301** (permanent), og skriv målet `https://offsky.app/da/`. HTTPS virker automatisk.
3. Gør det samme for `www.offsky.dk`, hvis Simply viser den for sig.

## 4. Hosting (Cloudflare Pages) ✅
Sat op 2026-11-25 af Claude i Jakobs Chrome. Jakob godkendte GitHub-adgangen kun til repoet `nocloudkit`. Projektet `offsky` → https://offsky.pages.dev. Produktionsgrenen er `live`, byggekommandoen er `npm run build`, output er `dist`, og `docs/*` er undtaget i build watch paths. Første udgivelse fra `bfda8fd` er tjekket: 200, CSP håndhæves, `x-robots-tag: noindex`. Det rigtige domæne sættes på efter besked 030.
Vent med dette trin, til Claude Code har lavet besked 029. Den opretter grenen `live`, som sitet udgives fra. Følg derefter `docs/vejledning-cloudflare-pages.md`. Sitet kommer først op på `offsky.pages.dev`, som er skjult for Google.

## 5. E-mail til kontakt@offsky.app (gratis) ✅
Sat op 2026-11-25 af Claude i Jakobs Chrome. Reglen kontakt@offsky.app sender videre til kristensen389@gmail.com og er Active. Routing er Enabled, og DNS-posterne (MX, SPF, DKIM) er Locked. Gmail er midlertidig: adressen skal senere sendes videre til NWS' eget mailsystem. Det gøres i Cloudflare under Email Routing → Destination addresses og Routing rules, og koden skal ikke ændres.

## 6. Sig til Claude (chat)
Skriv til Claude, når du er færdig med trin 4: "offsky.app er købt, og Pages kører på <adressen>". Claude skriver så beskeden til Claude Code, der sætter domænet ind i koden. Derefter kobler du offsky.app på Pages og sætter viderestillingen fra offsky.dk op hos Simply (trin 3). Til sidst sætter du Google Search Console op. Claude guider dig gennem hvert trin.

## Sådan bliver sitet opdateret bagefter
Du skal ikke gøre noget. Claude Code arbejder på `main`. Når Claude (chat) har tjekket rapporten, og CI er grøn, står der "udgiv" i næste besked. Claude Code skubber så til `live`, og Cloudflare lægger sitet op af sig selv. Claude Code får ingen adgang til din Cloudflare-konto.
