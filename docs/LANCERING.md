# Lancering (fase 5b) – når domænet er købt

Tjekliste til Jakob og Claude Code. Intet her bygges på forhånd; alt i koden er klar, så domænet kun ændrer én fil.
Sitet kører allerede på `<projekt>.pages.dev`, som altid har `X-Robots-Tag: noindex` (`public/_headers`).

## 1. Beslut det primære domæne
- Vælg `nocloudkit.dk` eller `nocloudkit.com` som primært. Det andet omdirigerer dertil (punkt 3).
- Skriv valget i en besked til Claude Code og i `docs/BESLUTNINGER.md`.

## 2. Koble domænerne på Cloudflare Pages
- Domænerne skal ligge i Cloudflare (som DNS-zone). Er de købt et andet sted, flyt navneserverne til Cloudflare først.
- Pages-projektet › **Custom domains** › **Set up a custom domain**: tilføj det primære domæne. Tilføj også `www.<primært>` og det sekundære domæne, så de har certifikater.
- Vent, til status er **Active** (certifikat udstedt).

## 3. Omdirigering til det primære domæne
- Cloudflare › det sekundære domæne (og `www`) › **Rules** › **Redirect Rules**: 301 til `https://<primært>/` med samme sti (bevar sti og query).
- Tjek: `curl -sI https://<sekundært>/da/` giver `301` og `location: https://<primært>/da/`.

## 4. Ændring i koden (én commit: "Lancering: domæne")
- `src/config/site.ts`: `url` = `https://<primært>` og `email` = `kontakt@<primært>` (kun disse to linjer).
- `exampleUrl` følger `url` af sig selv, når pladsholderen er væk.
- Kør `npm test` og `npm run test:e2e`. `e2e/dist.spec.ts` viser, at domænet kun står dér, hvor `SITE.url` bruges.
- Opret postkassen/viderestillingen til `kontakt@<primært>`, før siden går live. Brug ikke en privat adresse.
- Push. Cloudflare bygger automatisk.

## 5. Kontrol af X-Robots-Tag
- Det rigtige domæne må **ikke** have noindex: `curl -sI https://<primært>/da/` → ingen `x-robots-tag`, status `200`.
- Testadressen skal fortsat have noindex: `curl -sI https://<projekt>.pages.dev/da/` → `x-robots-tag: noindex`.
- Også en forhåndsvisning: `curl -sI https://<hash>.<projekt>.pages.dev/da/` → `x-robots-tag: noindex`.
- 404: `curl -sI https://<primært>/findes-ikke/` → `404` og NoCloudKits egen 404-side.

## 6. Cloudflare Web Analytics
- Cloudflare › **Analytics & Logs** › **Web Analytics** › tilføj sitet, og kopiér tokenet.
- Indsæt tokenet i `SITE.analyticsToken` i `src/config/site.ts`. Scriptet kommer kun med, når tokenet er udfyldt.
- Opdatér privatlivssiden ("Besøgsstatistik": fra planlagt til slået til) i samme commit.
- Slås en Content-Security-Policy til (forslag i `docs/rapporter/fase-5a.md`), skal den tillade `static.cloudflareinsights.com` og `cloudflareinsights.com`.

## 7. Google Search Console (og evt. Bing Webmaster Tools)
- Tilføj en **domæne-ejendom** for det primære domæne, og bekræft med den TXT-post, Google giver, i Cloudflares DNS.
- Indsend `https://<primært>/sitemap.xml`.
- Brug "URL-inspektion" på `/da/` og `/en/qr-code-generator/`, og bed om indeksering.
- Tjek efter et par dage under "Sider", at sprogversionerne er fundet, og at ingen sider er udelukket med `noindex`.

## 8. Efter lanceringen
- Kør Lighthouse igen på det rigtige domæne (sammenlign med tallene i `docs/rapporter/fase-5a.md`).
- Del en side på LinkedIn/Facebook, og tjek, at delingsbilledet vises (Facebooks Sharing Debugger kan genindlæse det).
- Opdatér `docs/STATUS.md`.
