# Overdragelse – sådan skifter du session

Alt, en ny session skal vide, ligger i mappen. Intet vigtigt må kun stå i en chat.

## Før et skift (tjekliste)
- [ ] Claude Code har opdateret `docs/STATUS.md` ("Lige nu" og "Færdigt").
- [ ] Nye beslutninger står i `docs/BESLUTNINGER.md`.
- [ ] Seneste rapport ligger i `docs/rapporter/`.
- [ ] Åbne spørgsmål står i `docs/STATUS.md`.
- [ ] Hvis du er midt i en fase: bed Claude Code om at stoppe ved næste stop-punkt først.

Send dette til Claude Code før et skift:

```
Vi skifter session. Opdater docs/STATUS.md og docs/BESLUTNINGER.md med alt fra denne session, inkl. hvor du er i den aktuelle fase og hvad næste skridt er. Stop derefter.
```

## Ny Claude Code-session
Åbn Claude Code i LokalKit-mappen og send:

```
Læs CLAUDE.md, docs/STATUS.md, docs/BESLUTNINGER.md og den nyeste fil i docs/beskeder/. Fortæl kort, hvor projektet står, og hvad næste skridt er. Start ikke på noget, før jeg skriver "fortsæt".
```

## Ny chat med Claude
Start en ny chat, link den til computeren, og send:

```
Vi arbejder på NoCloudKit (tidligere LokalKit) – én PWA med flere suiter af lokale værktøjer. Projektmappen er Documents\LokalKit. Læs CLAUDE.md, docs/STATUS.md, docs/BESLUTNINGER.md, docs/ROADMAP.md og den nyeste rapport i docs/rapporter/. Du er rådgiver og arkitekt; Claude Code bygger. Instruktioner til Claude Code skriver du som nye filer i docs/beskeder/. Fortæl mig kort, hvor vi står.
```
