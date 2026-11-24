# Lancering – Jakobs tjekliste (denne uge)

Alt i koden gøres af Claude Code. Det her er de trin, kun du kan gøre, fordi de kræver din konto og betaling. Rækkefølgen betyder noget.

## Udgifter
- `nocloudkit.com`: ca. 10–11 USD/år hos Cloudflare (kostpris, samme pris ved fornyelse).
- `nocloudkit.dk`: Punktum dk's gebyr er 72,50 kr./år inkl. moms + forhandlerens tillæg. Tjek prisen ved fornyelse, ikke kun første år. Køb **kun domænet** – ingen webhotel- eller mailpakke.
- Cloudflare-konto, Pages (hosting), Web Analytics og e-mailviderestilling: gratis.

## 1. Cloudflare-konto og nocloudkit.com
1. Opret en gratis konto på dash.cloudflare.com (hvis du ikke har en).
2. **Domain Registration → Register Domains** → køb `nocloudkit.com`. Overvej at registrere det på NWS (CVR 46400348).

## 2. nocloudkit.dk
1. Køb `nocloudkit.dk` hos en dansk forhandler (liste på punktum.dk). Regn med MitID-bekræftelse.
2. I Cloudflare: **Add a domain** → `nocloudkit.dk` → Free-planen. Cloudflare viser to navneservere.
3. Hos forhandleren: skift domænets navneservere til de to fra Cloudflare. Det kan tage op til et døgn.

## 3. Hosting (Cloudflare Pages)
Følg `docs/vejledning-cloudflare-pages.md` (kobl GitHub-repoet `nocloudkit` til Pages). Sitet kommer først op på `nocloudkit.pages.dev`, som er skjult for Google.

## 4. E-mail til kontakt@nocloudkit.com (gratis)
Cloudflare → `nocloudkit.com` → **Email → Email Routing** → slå til → tilføj `kontakt@nocloudkit.com` med videresendelse til din egen mail (du skal bekræfte din mail én gang).

## 5. Sig til Claude (chat)
Når 1–3 er gjort, skriver du til Claude: "Domænerne er købt, og Pages kører på <adressen>." Så skriver Claude beskeden til Claude Code, der skifter domænet i koden. Derefter kobler du domænerne på i Pages og sætter omdirigeringen op efter `docs/LANCERING.md` (Claude guider dig skridt for skridt), og til sidst Google Search Console.
