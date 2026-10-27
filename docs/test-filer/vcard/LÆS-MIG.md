# Test af æøå i vCard (besked 020)

To ens kort med æøå: `uden-charset.vcf` er sådan, vCard-værktøjet laver filen i dag (vCard 3.0, UTF-8 uden BOM, CRLF). `med-charset.vcf` har `CHARSET=UTF-8` på felterne med æøå.

Åbn begge i: Outlook (classic) på Windows, iPhone (send med mail eller AirDrop), Android (Kontakter → Importér) og Google Kontakter (contacts.google.com → Importér). Gem ikke kontakterne bagefter, eller slet dem igen.

Notér for hver: står navn, firma, titel og adresse med rigtige æ, ø og å? Gå "med" igennem alle fire, men "uden" fejler i Outlook, tilføjes `CHARSET=UTF-8` i værktøjet (se `docs/rapporter/classkit-fase-3.md`).
