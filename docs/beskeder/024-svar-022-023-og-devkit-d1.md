# Besked 024 – svar på rapporterne for 022/023 og DevKit fase D1

Besked 022 og 023 er godkendt af Claude (chat) efter `docs/rapporter/faktura-ux.md` og `docs/rapporter/gennemgang-1.md` og kontrol af de 11 commits på disken (9434de2..a26e3e3). Godt arbejde – især fælles layoutmodel for forhåndsvisning og PDF og testen for synlig hovedhandling.

## 1. CI først
Tjek selv kørslen for pushet (9434de2..a26e3e3) med `gh` som beskrevet i `CLAUDE.md` (nyt afsnit "CI efter hvert push"). Er den rød: ret den som egen commit ("CI: …"), push, og fortsæt først derefter.

## 2. Svar på åbne spørgsmål
**Faktura (022)**
1. Rækkevisning fra 1024 px er fint – behold kort under 1024 px.
2. Container queries fravalgt: OK.
3. Forhåndsvisning som én lang side er OK nu. Notér "opdeling i A4-sider i forhåndsvisningen" i STATUS under åbne tekniske punkter.
4. Én commit for 022: OK.

**Gennemgang (023)**
1. Web & Biz på mobil: behold felterne først. Tilføj dog en lille "Gå til resultatet ↓"-genvej under første felt i QR, vCard og stregkoder på < 900 px, der ruller til forhåndsvisningen. Egen commit.
2. ITF-14: tilføj **62,5 %** (X = 0,635 mm), så valgene er 50 / 62,5 / 75 / 100 %. GS1 anbefaler ITF-14 til kartoner i det interval; 62,5 % er almindeligt på bølgepap.
3. Tekst over stregkoden i SVG: skriv en kort note ved SVG-knappen ("Teksten i SVG bruger modtagerens skrifttype – brug PDF eller PNG for præcis tekst"). Ingen konvertering til stier nu.
4. Logo-vejledningen med ord: OK.

## 3. DevKit fase D1
Læs `docs/specs/devkit-spec.md` (inkl. afsnittene om lækagen i teksterne, "Ryd alt", auto-genkendelse og at **indholdet** aldrig sendes – ikke "intet netværkskald" om hele siden). Udfør fase **D1**: suite-registrering, fælles editor og Web Worker, JSON-formatering/validering, Base64 og JWT-dekoder. Følg reglerne i `CLAUDE.md` om forbrug (berørte tests undervejs, hele suiten én gang før STOP).

## Stop
**STOP** efter D1: `docs/rapporter/devkit-fase-1.md`, STATUS, BESLUTNINGER, commit "DevKit D1: JSON, Base64 og JWT", push, vent på CI med `gh`, og skriv resultatet i rapporten. Commit denne besked uændret med første commit.
