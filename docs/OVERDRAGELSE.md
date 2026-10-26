# Overdragelse – sådan skifter du session

Alt, en ny session skal vide, ligger i mappen. Intet vigtigt må kun stå i en chat.

## Hvor vi er (2026-10-25 aften)
- Web & Biz: fase 1–4 færdige (alle 6 værktøjer), CI grøn. Domænet er ikke købt; sitet sættes gratis op på Cloudflare Pages (`pages.dev`, noindex), og fase 5 deles i 5a (indhold/SEO nu) og 5b (domæne, når det købes). Jakobs vejledning: `docs/vejledning-cloudflare-pages.md`.
- Koden ligger i et privat GitHub-repo: `https://github.com/Aftermidnight131/nocloudkit`. CI kører alle browsere inkl. Firefox ved hvert push.
- Næste instruktion til Claude Code: `docs/beskeder/015-fase-5a-faerdiggoer-v1.md` (5A nu). Derefter `docs/beskeder/016-start-v2-fase-1.md` (start v2, sendes når 5A er grøn). 5B (domæne) om ca. en uge: nocloudkit.com primær, .dk viderestilles.

## Før et skift (tjekliste)
- [ ] Claude Code har opdateret `docs/STATUS.md` ("Lige nu" og "Færdigt").
- [ ] Nye beslutninger står i `docs/BESLUTNINGER.md`.
- [ ] Seneste rapport ligger i `docs/rapporter/`.
- [ ] Åbne spørgsmål står i `docs/STATUS.md`.
- [ ] Hvis du er midt i en fase: bed Claude Code om at stoppe ved næste stop-punkt først.
- [ ] Ændringer er committet og pushet til GitHub.

Send dette til Claude Code før et skift (ikke nødvendigt, hvis den allerede står ved et STOP):

```
Vi skifter session. Opdater docs/STATUS.md og docs/BESLUTNINGER.md med alt fra denne session, inkl. hvor du er i den aktuelle fase og hvad næste skridt er. Commit og push. Stop derefter.
```

## Ny Claude Code-session
Åbn Claude Code i LokalKit-mappen og send:

```
Læs CLAUDE.md, docs/STATUS.md, docs/BESLUTNINGER.md og den nyeste fil i docs/beskeder/. Fortæl kort, hvor projektet står, og hvad næste skridt er. Start ikke på noget, før jeg skriver "fortsæt".
```

## Ny chat med Claude
Start en ny chat, link den til computeren, og send:

```
Vi arbejder på NoCloudKit (tidligere LokalKit) – én PWA med flere suiter af lokale værktøjer. Projektmappen er Documents\LokalKit, og koden ligger i det private repo github.com/Aftermidnight131/nocloudkit. Læs CLAUDE.md, docs/OVERDRAGELSE.md, docs/STATUS.md, docs/BESLUTNINGER.md, docs/ROADMAP.md, den nyeste rapport i docs/rapporter/ og den nyeste besked i docs/beskeder/. Du er rådgiver og arkitekt; Claude Code bygger. Instruktioner til Claude Code skriver du som nye filer i docs/beskeder/, og du giver mig den færdige tekst, jeg skal sende. Fortæl mig kort, hvor vi står.
```
