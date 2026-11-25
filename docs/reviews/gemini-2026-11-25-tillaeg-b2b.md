# Tillæg til Gemini-gennemgangen (2026-11-25): B2B-spor, delbar firmaprofil og forside-hierarki

**Formål:** Opfølgning til den samlede gennemgang. Hovedplanen lukker produkt- og lanceringshullerne, men for at løfte NoCloudKit fra "god sideindtægt" til en skalerbar forretning bør dette B2B-spor og forside-hierarki tænkes ind i arkitekturen nu – **uden at forsinke Fase 0-lanceringen**.

---

## 1. Hvorfor et B2B-spor er nødvendigt (matematikken bag engangskøb)

Ren B2C-monetisering med engangskøb på 149–199 kr. har et hårdt loft: for at omsætte for 20.000 kr./md. skal sitet skaffe **100–130 helt nye betalende kunder hver eneste måned** **[Skøn]**, fordi man starter på 0 kr. den 1. i hver måned.

Med *Fil & Privatliv* (Lokal AI-anonymisør, ID-/pas-sikring, destruktiv PDF-overstregning, udfyld/underskriv, dokument-diff) og *Web & Biz* har NoCloudKit et oplagt B2B-ben, hvor ét salg svarer til 10–15 privatsalg.

---

## 2. Team- / Kontorlicens (Fase 2–3)

* **Målgruppe:** Små og mellemstore kontorer (bogholdere, revisorer, rådgivere, ejendomsmæglere, klinikker, bureauer, advokatsekretærer), hvor medarbejdere i dag indsætter kundedata i ChatGPT/Claude eller uploader fortrolige kontrakter og ID-kort til tilfældige gratis PDF-sider.
* **Produktpakke:** Fuld Pro-adgang til *Fil & Privatliv* + *Web & Biz* (inkl. delbar firmaprofil, se punkt 3) for hele kontoret.
* **Pris og model [Skøn]:** Fx op til 10 medarbejdere for **1.495–2.495 kr. ekskl. moms** (enten som engangskøb pr. version eller en enkel, gennemskuelig årlig kontorlicens) med mulighed for faktura/EAN (via Paddle/Stripe Invoicing eller manuel fakturering i starten).
* **Salgsargument (holdt inden for juridiske rammer):** Alt kører lokalt i medarbejderens browser – virksomhedens dokumenter, kundedata og bilag sendes aldrig til NoCloudKits servere. *(Vigtigt: lov aldrig absolut "GDPR-godkendt" eller "kræver ingen risikovurdering" uden juridisk gennemgang – hold formuleringen 100 % faktuel om den lokale arkitektur).*
* **NWS-synergi:** Kontorlicensen kan pitches direkte som tillægsprodukt eller anbefaling i forbindelse med Nordic Web Sikrings erhvervskontakter og sikkerhedsindhold.

---

## 3. Produktgreb uden backend: Delbare lokale firmaprofiler (Fase 2)

For at give en Team-licens reel arbejdspladsværdi – og gøre den svær for gratis-sider at kopiere – indføres **delbare lokale profilfiler** (ren JSON, fx `virksomhed.nck-profile.json`):

* **Sådan virker det (0 backend):** En kontoransvarlig opretter én gang virksomhedens lokale profil i NoCloudKit med:
  * fast firmalogo, accentfarver og standard-fakturadata/e-mailsignatur,
  * virksomhedens egen **ordliste over kundenavne, sagsnumre og interne begreber** til *Lokal AI-anonymisør*,
  * fast standard-vandmærke til *ID- & Pas-sikring*.
* **Distribution hos kunden:** Profilfilen gemmes på kundens eget SharePoint, Google Drive eller lokale netværksdrev. Nye medarbejdere trækker blot filen ind i NoCloudKit én gang – så er alle værktøjer sat ens op.
* **Arkitekturkrav allerede i Fase 1:** Når *Fil & Privatliv* (især AI-anonymisør og ID-sikring) bygges, skal brugerens egne ordlister og indstillinger fra start ligge i et rent, versioneret JSON-skema, så eksport/import af firmaprofiler senere bliver en lille, nem overbygning.

---

## 4. Skarpere forside-hierarki (let justering i Fase 0/1)

Et produkt med 5–6 sidestillede suiter (fra navnehjul og terninger til JWT-dekoder og faktura) risikerer at virke uskarpt på forsiden over for erhvervs- og privatlivsbrugere.

* **Løsning:**
  * **Forsiden ejer én hovedidentitet:** *"Dit lokale værksted til følsomme filer, AI-sikkerhed og små virksomheder – intet uploades, intet abonnement."*
  * **Primær placering øverst på forsiden:** *Web & Biz* og (så snart den bygges) *Fil & Privatliv* – de to suiter der bærer både brandet, B2B-sporet og den største betalingsvilje.
  * **Sekundær sektion ("Flere lokale værktøjer"):** *Undervisning & Grupper*, *CareerKit* og *DevKit*. De taber intet ved denne placering, fordi deres besøgende alligevel næsten udelukkende lander direkte på de enkelte værktøjs-URL'er via Google eller direkte delinger (fx `/da/bankoplader/`).

---

## 5. Indplacering i arbejdsplanen (blokerer IKKE lancering)

| Fase | Konkret handling for B2B-sporet |
| :--- | :--- |
| **Fase 0 (nu – Dag 1–7)** | **Intet må forsinke lanceringen.** Gå live først. Overvej kun at fremhæve Web & Biz øverst på forsiden og evt. tilføje én diskret linje på Om-/Privatlivssiden om erhvervsbrug. |
| **Fase 1 (Dag 8–60)** | Forbered JSON-datastrukturen i *Fil & Privatliv* (AI-anonymisør + ID-sikring), så egne ordlister og skabelonindstillinger nemt kan deles som profilfil senere. |
| **Fase 2–3 (Dag 61+)** | Når Pro-salget åbner og de første B2C-kunder/henvendelser validerer efterspørgslen: tilføj **delbar lokal firmaprofil** + **Team-/Kontorlicens** (med egen `/da/erhverv/`- eller `/da/pro/`-sektion og faktura/EAN-mulighed). |