# Vejledning: Offsky på Cloudflare Pages (gratis)

Start først, når Claude Code har lavet besked 029. Grenen `live` skal ligge på GitHub, før du begynder.

Cloudflare ændrer jævnligt navnene i menuerne, så knapperne kan hedde lidt andet end her.

## 1. Konto
Du skal bruge den Cloudflare-konto, du købte `offsky.app` med.

## 2. Opret Pages-projektet
1. Vælg **Workers & Pages** i menuen til venstre → **Create**.
2. Vælg fanen **Pages**, ikke Workers → **Connect to Git** (eller **Import an existing Git repository**).
3. Vælg **GitHub**, og log ind. Når GitHub spørger om adgang, så vælg **Only select repositories** og kun `nocloudkit`. Repoet hedder stadig det, og det er kun internt.
4. Vælg repoet `nocloudkit` → **Begin setup**.
5. Udfyld felterne:

   | Felt | Værdi |
   |---|---|
   | **Project name** | `offsky`. Det giver adressen `offsky.pages.dev`. Hvis navnet er taget, foreslår Cloudflare et andet. |
   | **Production branch** | `live`. Ikke `main`, for det er arbejdsgrenen. |
   | **Framework preset** | Astro |
   | **Build command** | `npm run build` |
   | **Build output directory** | `dist` |
   | Miljøvariabler | Ingen. Node-versionen styres af `.node-version` i repoet. |
6. Klik **Save and Deploy**. Første byg tager et par minutter.

## 3. Spar byg (anbefales)
Free-planen har et begrænset antal byg om måneden. Commits, der kun ændrer beskeder og rapporter, behøver ikke et nyt byg.
- Gå til projektet → **Settings → Build → Build watch paths** → Exclude: `docs/*`

Lad forhåndsvisninger være slået til. Hvert push til `main` får sin egen testadresse, fx `main.offsky.pages.dev`, som også er skjult for Google. Den bruger Claude (chat) til at tjekke ændringer, før de udgives.

## 4. Når det kører
- Åbn `https://offsky.pages.dev/da/` eller den adresse, Cloudflare viser. Siden er nu online, men skjult for Google.
- Giv adressen til Claude (chat), så den kommer med i domænebeskeden.
- Nu kan telefontestene laves:
  - scan QR og vCard
  - importér .vcf
  - "Kopiér billede" i Safari
  - favicon på iPhone og Android
- Sitet opdateres kun, når Claude Code skubber til `live`. Det sker kun efter Claudes tjek og grøn CI, se `CLAUDE.md` › "Udgivelse". CI på GitHub kører stadig for sig selv ved hvert push til `main`.
