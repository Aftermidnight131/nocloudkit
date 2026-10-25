# Vejledning: NoCloudKit på Cloudflare Pages (gratis, uden domæne)

Gør det først, når commit'en **"Hosting: klar til Cloudflare Pages"** ligger på GitHub (besked 014, punkt 1). Så er testadressen beskyttet mod Google fra første deploy.

Cloudflare ændrer jævnligt navnene i menuerne, så knapperne kan hedde lidt andet end her.

## 1. Opret konto
- Gå til dash.cloudflare.com, og opret en gratis konto (Free-planen; der skal ikke bruges betalingskort).

## 2. Opret Pages-projektet
1. Vælg **Workers & Pages** i menuen til venstre → **Create** (Opret).
2. Vælg fanen **Pages** (ikke Workers) → **Connect to Git / Import an existing Git repository**.
3. Vælg **GitHub**, og log ind. Når GitHub spørger om adgang, så vælg **Only select repositories** og kun `nocloudkit`.
4. Vælg repoet `nocloudkit` → **Begin setup**.
5. Udfyld:
   - **Project name:** `nocloudkit` (giver `nocloudkit.pages.dev`; er navnet taget, får du et forslag).
   - **Production branch:** `main`
   - **Framework preset:** Astro
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - Miljøvariabler: ingen. Node-versionen styres af `.node-version` i repoet.
6. **Save and Deploy.** Første byg tager et par minutter.

## 3. Spar byg (valgfrit, anbefales)
Free-planen har et begrænset antal byg om måneden. Commits, der kun ændrer beskeder og rapporter, behøver ikke et nyt byg:
- Projektet → **Settings → Build → Build watch paths** → Exclude: `docs/*`

## 4. Når det kører
- Åbn `https://nocloudkit.pages.dev/da/` (eller den adresse, Cloudflare viser). Siden er nu online, men skjult for Google.
- Giv adressen til Claude (chat), så den kommer med i næste besked.
- Nu kan telefontestene laves: scan QR og vCard, importér .vcf, "Kopiér billede" i Safari og favicon på iPhone/Android.
- Hvert push til `main` opdaterer sitet automatisk. CI på GitHub kører stadig for sig selv.
