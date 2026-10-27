# Besked 021 – e-mailsignatur: hilsen, etiketter og telefonformat (fra Jakobs test 2026-10-27)

Jakob har brugt signaturværktøjet til sin egen Gmail og fundet mangler. Sammenlignet med en signatur, han selv har rettet til i Gmail, mangler værktøjet følgende. Egen commit: "Signatur: hilsen, etiketter og telefonformat".

## 1. Hilsen før navnet
- Nyt felt øverst i "Navn og firma": **Hilsen** med valg: ingen (standard), "Med venlig hilsen", "Venlig hilsen", "De bedste hilsner", "Mvh." og "Egen tekst" (fritekst, maks. ca. 40 tegn). Engelsk side: none, "Kind regards", "Best regards", "Best wishes", "Sincerely", egen tekst.
- Hilsenen står på sin egen linje over navnet i alle 3 skabeloner, i kursiv eller normal efter skabelonens stil, og følger accentfarven diskret (ikke større end navnet). Escapes som alt andet input.
- Valget af hilsen gemmes med "Husk mit design" (det er stil, ikke en personoplysning); egen tekst gemmes ikke.

## 2. Etiketter foran alle kontaktlinjer
- I dag har telefon, mobil og e-mail etiketter, men adressen har ingen. Alle linjer skal kunne have en etiket: **Telefon, Mobil, E-mail, Web, Adresse** (en: Phone, Mobile, Email, Web, Address).
- Indstilling under Design: "Etiketter": fulde ord (standard), korte (Tlf., Mob., Mail, Web, Adr.) eller ingen. Etiketterne står i fed eller i accentfarven efter skabelonen, så de skiller sig ud fra værdien.
- Valget gemmes med "Husk mit design".

## 3. Telefonnumre vises pænt
- Visningen formateres læsbart (`+45 22 22 19 66`, `22 22 19 66` for danske numre; udenlandske med + beholdes som indtastet med mellemrum), mens `tel:`-linket altid er det rene nummer (`tel:+4522221966`). Genbrug den danske regel fra CSV-renseren.
- E-mailadressen vises, som brugeren skrev den (ingen ændring af store/små bogstaver).

## 4. Gmail-vejledningen
- Tilføj i den foldbare Gmail-vejledning, at Gmail sætter "--" foran signaturen, og hvordan den fjernes (indstillingen om at indsætte signaturen før citeret tekst og fjerne "--"-linjen). Bekræft menunavnet i den aktuelle Gmail, før det skrives.

## Tests
Hilsen i alle skabeloner og på begge sprog, egen tekst escapes (`<script>`, `"`, `&`), etiket-indstillingens tre varianter, adresse med etiket, telefonformat i visning vs. `tel:`-link, "Husk mit design" gemmer hilsen-valg og etiketter, men ikke egen tekst eller personoplysninger. Kun tabeller og inline-styles som før.
