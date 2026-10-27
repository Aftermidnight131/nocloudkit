# Besked 020 – K2 godkendt: svar, vCard-vejledning og ClassKit K3

K2 er godkendt, og CI-forklaringen (roden sender videre, så `page.goto('/')` giver `null` i Firefox) er god. Udfør punkterne i rækkefølge.

## 1. Svar på K2-rapporten
- **Timerens forvalg starter uret med det samme** (ét klik er det, læreren vil have foran klassen). "Egen tid" kræver stadig Start. Pause og nulstil som nu.
- Smartboard-testen tager Jakob, når sitet er online.
- STATUS: CI-resultatet for K2 noteres, når Jakob har givet det.

## 2. vCard (lille, egen commit: "vCard: vejledning til modtageren")

Jakob lavede et kort i vCard-værktøjet, sendte .vcf-filen med Gmail og kunne ikke åbne den på sin Windows-pc. Filen er korrekt (vCard 3.0, UTF-8 uden BOM, CRLF – kontrolleret), men Windows har ingen app, der åbner .vcf, medmindre Outlook er installeret, og Gmail i browseren viser ikke indholdet. Brugerne vil møde det samme.
- Tilføj på vCard-siden (da og en), tæt ved download-knappen, en kort foldbar "Sådan åbner modtageren kortet": iPhone (tryk → Opret ny kontakt), Android (Kontakter → Importér, hvis Gmail-appen ikke kan åbne filen), Gmail/Google Kontakter i browseren (contacts.google.com → Importér), Outlook på Windows/Mac, og at Windows uden Outlook ikke kan åbne filen direkte.
- Tilføj et FAQ-svar: "Hvorfor kan jeg ikke åbne .vcf-filen på min pc?"
- Undersøg og test, om Outlook til Windows viser æøå korrekt i vCard 3.0 uden `CHARSET`-parameter. Hvis ikke, og hvis `CHARSET=UTF-8` på felter med ikke-ASCII-tegn ikke ødelægger iPhone, Android og Google Kontakter, så tilføj det. Dokumentér valget i BESLUTNINGER.
- Overvej knappen "Del" (Web Share API med filen) på mobil, så kortet kan sendes direkte fra telefonen; vis den kun, hvor browseren kan dele filer.

## 3. ClassKit K3
Fortsæt med fase **K3** i `docs/specs/classkit-spec.md` (bankoplader med opråber og PDF, ord-bingo, tekster/FAQ på naturligt dansk, OG-billeder, sitemap, Lighthouse ≥ 90 på alle nye sider, CI grøn). **STOP** efter K3 med `docs/rapporter/classkit-fase-3.md`, STATUS, BESLUTNINGER, commit "ClassKit K3: bankoplader og ord-bingo", push – og spørg Jakob om CI-resultatet.
