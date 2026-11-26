# Lancering (fase 5b) – når domænet er købt

Tjekliste til Jakob og Claude Code. Intet her bygges på forhånd; alt i koden er klar, så domænet kun ændrer én fil.
Sitet kører allerede på `<projekt>.pages.dev`, som altid har `X-Robots-Tag: noindex` (`public/_headers`).
Pages udgiver fra grenen `live` (produktionsgren), ikke fra `main`. Alt, der lander på `live`, bliver offentligt; se `CLAUDE.md` › "Udgivelse".

## 1. Primært domæne (besluttet 2026-11-25, besked 029)
- **`https://offsky.app`** er det primære domæne med `/da/` og `/en/`. `offsky.dk` viderestilles permanent dertil (punkt 3).
- Bekræft købet af `offsky.app` i en besked til Claude Code (`offsky.dk` er købt 2026-11-25); først derefter ændres `SITE.url`.

## 2. Koble offsky.app på Cloudflare Pages
- `offsky.app` købes hos Cloudflare og er dermed en Cloudflare-zone. `offsky.dk` bliver hos Simply.com og kobles ikke på Pages (punkt 3).
- Pages-projektet › **Custom domains** › **Set up a custom domain**: tilføj `offsky.app` og `www.offsky.app`, så begge har certifikater.
- Vent, til status er **Active** (certifikat udstedt).

## 3. Viderestilling fra offsky.dk (hos Simply.com)
- `offsky.dk` bliver hos Simply.com og bliver ikke en Cloudflare-zone. Den sendes videre med Simplys URL-viderestilling: Simply-kontrolpanelet › `offsky.dk` › **DNS** › URL-viderestilling, **301** (permanent), mål `https://offsky.app/da/`. HTTPS virker automatisk. Gør det samme for `www.offsky.dk`, hvis Simply viser den for sig.
- `www.offsky.app` → `https://offsky.app/<sti>`: Cloudflare › `offsky.app` › **Rules** › **Redirect Rules**, permanent (301), med bevaret sti og query.
- Tjek: `curl -sI https://offsky.dk/` → `301`, `location: https://offsky.app/da/`; `curl -sI https://www.offsky.app/en/csv-cleaner/` → `location: https://offsky.app/en/csv-cleaner/`.

## 4. Ændring i koden (én commit: "Lancering: domæne") – ✅ udført 2026-11-25 (besked 030)
- `src/config/site.ts`: `url` = `https://offsky.app` og `email` = `kontakt@offsky.app` (kun disse to linjer).
- `exampleUrl` følger `url` af sig selv og bliver dermed `https://offsky.app`, når pladsholderen er væk.
- Kør `npm test` og `npm run test:e2e`. `e2e/dist.spec.ts` viser, at domænet kun står dér, hvor `SITE.url` bruges.
- Opret postkassen/viderestillingen til `kontakt@offsky.app`, før siden går live. Brug ikke en privat adresse.
- Push til `main`, vent på grøn CI, og udgiv med `git push origin main:live`. Cloudflare bygger automatisk, når `live` ændres.

## 5. Kontrol af X-Robots-Tag – ✅ tjekket 2026-11-26 af Claude (chat), besked 031
- Det rigtige domæne må **ikke** have noindex: `curl -sI https://<primært>/da/` → ingen `x-robots-tag`, status `200`.
- Testadressen skal fortsat have noindex: `curl -sI https://<projekt>.pages.dev/da/` → `x-robots-tag: noindex`.
- Også en forhåndsvisning: `curl -sI https://<hash>.<projekt>.pages.dev/da/` → `x-robots-tag: noindex`.
- 404: `curl -sI https://<primært>/findes-ikke/` → `404` og Offskys egen 404-side.
- Resultat 2026-11-26 (`live` = `0434f34`): `https://offsky.app/da/` → 200, CSP håndhæves, ingen `x-robots-tag`; `/findes-ikke/` → 404 med vores egen side; `www.offsky.app` → 301 til `offsky.app` med bevaret sti og query; sitemap og robots.txt bruger `offsky.app`; `offsky.pages.dev` har stadig `noindex`; `http://offsky.dk` → 301 til `https://offsky.app/da/` (hos Simply; HTTPS på .dk afventer Simplys certifikat).

## 6. Cloudflare Web Analytics – ✅ udgivet 2026-11-26 (besked 031, `live` = `fc4027e`)
- Sitet er oprettet med "Enable with JS Snippet installation", så Cloudflare indsætter intet selv.
- Tokenet står i `SITE.analyticsToken`. `public/analytics.js` indlæser beaconen (`type="module"`) kun i produktionsbyggeriet, kun når adressen hverken har query eller hash, og ikke i automatiserede browsere (`navigator.webdriver`). Testbyggeriet (`dist-test`) har ingen statistik, og e2e erstatter beaconen med en stub.
- Privatlivssiden ("Besøgsstatistik") er opdateret i samme commit og skal udgives sammen med scriptet.
- CSP tillader `static.cloudflareinsights.com` (script) og `cloudflareinsights.com` (connect) – og ingen andre eksterne værter.

## 7. Google Search Console (og evt. Bing Webmaster Tools)
- Tilføj en **domæne-ejendom** for det primære domæne, og bekræft med den TXT-post, Google giver, i Cloudflares DNS.
- Indsend `https://<primært>/sitemap.xml`.
- Brug "URL-inspektion" på `/da/` og `/en/qr-code-generator/`, og bed om indeksering.
- Tjek efter et par dage under "Sider", at sprogversionerne er fundet, og at ingen sider er udelukket med `noindex`.

## 8. Efter lanceringen
- Kør Lighthouse igen på det rigtige domæne (sammenlign med tallene i `docs/rapporter/fase-5a.md`).
- Del en side på LinkedIn/Facebook, og tjek, at delingsbilledet vises (Facebooks Sharing Debugger kan genindlæse det).
- Opdatér `docs/STATUS.md`.
