# Lancering – Jakobs tjekliste

Claude Code laver alt i koden. Denne liste er de trin, kun du kan gøre, fordi de kræver din konto, MitID eller betaling. Gør dem i den rækkefølge, de står.

## Status og udgifter

| Hvad | Status og pris |
|---|---|
| `offsky.dk` | ✅ Købt 2026-11-25 hos Simply.com som DNS Service. Punktum dk opkræver 72,50 kr./år, og Simply lægger sit tillæg oveni. |
| `offsky.app` | Købes hos Cloudflare. Det koster 8,20 USD det første år og derefter 14,20 USD/år, som er kostpris. |
| Cloudflare-konto, Pages (hosting), Web Analytics og e-mailviderestilling | Gratis |

## 1. Bekræft offsky.dk hos Punktum dk
Simply skriver: "Tjek din mail for evt. instruktioner". Punktum dk sender en mail om ID-kontrol, og den skal du bekræfte med MitID. Domænet virker ikke, før du har gjort det.

## 2. Cloudflare-konto og offsky.app
1. Opret en gratis konto på dash.cloudflare.com, hvis du ikke har en.
2. Vælg **Domain Registration → Register Domains**, og køb `offsky.app`.

## 3. Flyt offsky.dk's DNS til Cloudflare
1. I Cloudflare: vælg **Add a domain** → skriv `offsky.dk` → vælg Free-planen. Cloudflare viser derefter to navneservere.
2. Skift domænets navneservere til de to fra Cloudflare. Hvor du gør det, afhænger af, hvem der administrerer domænet:
   - **Simply administrerer domænet:** Simply-kontrolpanelet → `offsky.dk` → **DNS** → **Sæt navneservere**.
   - **Simply viser stadig "Domænet administreres ikke igennem Simply.com":** så administrerer du selv domænet hos Punktum dk, og navneserverne skiftes på selvbetjening.punktum.dk med MitID.
3. Det kan tage op til et døgn, før skiftet slår igennem. Cloudflare sender en mail, når domænet er aktivt. Bagefter kan du opsige DNS Service hos Simply, hvis den koster noget.

## 4. Hosting (Cloudflare Pages)
Vent med dette trin, til Claude Code har lavet besked 029. Den opretter grenen `live`, som sitet udgives fra. Følg derefter `docs/vejledning-cloudflare-pages.md`. Sitet kommer først op på `offsky.pages.dev`, som er skjult for Google.

## 5. E-mail til kontakt@offsky.app (gratis)
1. Gå til Cloudflare → `offsky.app` → **Email → Email Routing**, og slå det til.
2. Tilføj `kontakt@offsky.app`, så mails bliver sendt videre til din egen mail. Du skal bekræfte din egen mail én gang.

## 6. Sig til Claude (chat)
Skriv til Claude, når du er færdig med trin 2–4: "offsky.app er købt, og Pages kører på <adressen>". Claude skriver så beskeden til Claude Code, der sætter domænet ind i koden. Derefter kobler du domænerne på Pages og sætter viderestillingen fra offsky.dk op efter `docs/LANCERING.md`. Til sidst sætter du Google Search Console op. Claude guider dig gennem hvert trin.

## Sådan bliver sitet opdateret bagefter
Du skal ikke gøre noget. Claude Code arbejder på `main`. Når Claude (chat) har tjekket rapporten, og CI er grøn, står der "udgiv" i næste besked. Claude Code skubber så til `live`, og Cloudflare lægger sitet op af sig selv. Claude Code får ingen adgang til din Cloudflare-konto.
