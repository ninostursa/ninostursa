# Übergabe „Patent Future“ (Stand 6. Dezember 2026)

> **So benutzen:** Neuen Chat in der Claude-App **auf dem PC** im Ordner
> `D:\CloudeCodeAI\Patent Future Youtube Kanal` starten und schreiben:
> „Lies `UEBERGABE.md` und mach dort weiter.“
> Mit Nino auf **Deutsch** sprechen, die Videos selbst sind auf **Englisch**.

Was automatisch mitkommt (nichts zu tun):
- **Gedächtnis** für diesen Ordner (Ninos Vorlieben und Regeln), wird automatisch geladen
- **Skill `figuren-pruefen`** in `.claude/skills/`: vor jedem Zeichnen oder Rendern von Figuren laden
- **Code und Dateien** in `repo\` (GitHub `ninostursa/ninostursa`, Branch `claude/light-speed-animation-c9s1xx`)

---

## 1. Kanal
- **Patent Future** (@patentfuture): Erfindungen, die es noch nicht gibt, erklärt. Pro Folge eine Zukunftsmaschine, die echte Wissenschaft dahinter, der Haken und ein ehrliches Urteil.
- Folgen heißen **File 001, 002, …**. Jede Folge hat ein neues Thema und neue Figuren, keine Gags oder Querverweise aus anderen Folgen oder Kanälen.
- Branding (Profilbild, Banner, Wasserzeichen, Kanalbeschreibung) ist fertig und hochgeladen.

## 2. Stand
| Folge | Status | Ordner |
|---|---|---|
| File 001 · The Copy (Roboter-Papa am Esstisch) | fertig: Video, Short, Thumbnail, Short-Titelbild (9:16), Untertitel, Checkliste | `repo/patent-future/001-the-copy/` |
| File 002 · The Mind Reader (Gedanken-Chip, Tom) | fertig: Video 3:02, Short, Thumbnail, Short-Titelbild, Untertitel, Upload-Texte | `repo/patent-future/002-the-mind-reader/` |
| „What If You Never Had to Sleep Again?“, „He Deleted One Memory“ | stammen aus **einem anderen Chat**, sind schon auf YouTube, aber **nicht im Repo** | ? |

**Wichtig:** Ein anderer Chat hat parallel auf denselben Branch gepusht. Vor jeder Arbeit `git fetch` machen und neue Commits ansehen. Am besten arbeitet ab jetzt nur noch **ein** Chat am Projekt. Mit Nino klären, welche File-Nummern die Folgen aus dem anderen Chat haben und ob deren Dateien ins Repo kommen sollen.

**Performance (Dashboard 6.12.):** 2 Abonnenten, 622 Aufrufe in 28 Tagen. Am besten lief „Never Had to Sleep Again?“ mit 245 Aufrufen in 48 Stunden. Nino findet das schwach und will **schockierendere, topaktuelle Themen**.

## 3. Nächste Folge: „The Baby Catalog“ (Embryo-Auswahl nach IQ und Größe)
Nino will dieses Thema. Die Recherche ist erledigt, als Nächstes kommt das **Skript zum Absegnen**. Die File-Nummer vorher mit Nino klären.

**Richtigstellung für das Skript:** Ausgewählt werden **Embryonen aus einer künstlichen Befruchtung**, nicht Spermien. Bei Spermien geht nur die Sortierung nach Geschlecht.

**Fakten (belegt):**
- **Nucleus**, New York, 17.11.2025: U-Bahn-Kampagne „Have your best baby“, „IQ is 50% genetic“, „Height is 80% genetic“, „These babies have great genes“. Über 1.000 Anzeigen in Wagen und eine ganze Station. Die Verkehrsbehörde verbot „Have a girl / Have a boy“. Preis: 5.999 $. Ein Kritiker (Eric Turkheimer) spricht von „new eugenics companies“.
- **Herasight** (Juli 2025): wirbt mit „bis zu 9 IQ-Punkten“, bis zu 50.000 $. Musk nannte es „cool“. Die Grundlage für die IQ-Vorhersage ist nicht veröffentlicht.
- **Heliospect** (Guardian/Hope Not Hate undercover, Okt. 2024): bis zu 100 Embryonen reihen nach „IQ and the other naughty traits that everybody wants“, bis zu 50.000 $.
- **Orchid**: in rund 100 US-Kliniken, 2.500 $ pro Embryo, dazu ca. 20.000 $ pro künstlicher Befruchtung. Geldgeber aus dem Silicon Valley (Thiel, Armstrong, Altman bei Genomic Prediction).
- **Rechtslage:** In den USA erlaubt. In Großbritannien ist die Auswahl nach IQ verboten, in Deutschland ist die Embryo-Untersuchung nur bei schweren Erbkrankheiten zulässig.
- **Haken:** Unabhängige Schätzung nur etwa 2,5 IQ-Punkte und 2,5 cm Größe (Karavani et al., Cell 2019). Embryonen derselben Eltern sind sich ähnlich. Die ACMG nennt den Nutzen „unproven“.

**Idee für die Umsetzung:** Kalt-Einstieg mit einem Paar, das wie in einer Dating-App durch seine Embryonen wischt („Baby #7: 1.88 m, IQ +6 … swipe right?“). Dann der Schnitt: Diese Werbung hängt wirklich in New York. Das Urteil: Die Technik gibt es, aber das Versprechen ist größer als die Wirkung. Und die Frage bleibt: Was passiert mit den aussortierten Embryonen?
**Titel-Ideen:** „They're Ranking Babies by IQ Before Birth“ oder „This Startup Lets You Pick Your Baby's IQ. It's Legal in America.“
**Achtung:** Schockieren mit echten Fakten, nicht übertreiben. Bei einem medizinischen Thema keine falschen Zahlen bringen, und neutral bleiben, keine Werbung für die Firmen.

**Quellen:** MIT Technology Review (5.12.2025, Nucleus-Anzeigen), Fast Company, Guardian/Futurism (Heliospect), Fortune (29.11.2025), Washington Post (Super-Babys, Juli 2025), Karavani et al. 2019 (PMC6957074), UCLA Anderson Review, Universität Melbourne, Wikipedia „Nucleus Genomics“.

## 4. Technik
- Neue Folge entsteht als Kopie von `repo/animation/mind-reader/` nach `repo/animation/<thema>/`. Dann anpassen: `narration.py` (Sprechertext), `scenes.js` (Szenen), `render.js` (Dateiname des Videos), `make-short.js` und `short.html` (Short).
- Ablauf:
  1. `python narration.py` (Stimmen und `timeline.json`), danach `python preview_audio.py <mp3>` als Hörprobe
  2. `node render.js --sheet` / `--stills t1,t2`, die Bilder **immer ansehen**
  3. Prüfskripte: `node tools/check-hair.js <folge>/lib.js` und `node tools/check-arms.js <folge>`
  4. `node render.js` (Video, ca. 15–25 Minuten, im Hintergrund laufen lassen)
  5. `node make-short.js` (Short 9:16)
  6. `python make_srt.py` (Untertitel)
- Thumbnails: `node thumb.js <folge>/thumbnail.html <png>`, fürs Hochformat zusätzlich `--vertical` (`short-thumbnail.html`).
- ElevenLabs: Werkzeug `python animation/voices.py list|sample`. Der Schlüssel steht in `repo/.env` und wird nicht hochgeladen.
- Windows: Schriften sind fest eingebunden (`animation/fonts`), `python` statt `python3`.
- Die Stimm- und Ton-Vorgaben (`eleven_v3` mit Gefühl, langsamer, leise Effekte) stehen im Gedächtnis. Vor der Vertonung nachlesen.

## 5. Wie Nino arbeitet
- Deutsch, kurz und klar. Ergebnisse **zeigen** und vorher selbst prüfen.
- Bei größeren Fragen erst antworten, dann umsetzen. Skripte und Probebilder vorher absegnen lassen.
- Figuren: richtig gezeichnet, ganzer Körper, ruhig am Tisch, keine Glatzenstellen, **keine Bärte ohne Freigabe**, Arme nicht zu lang (siehe Skill).
- Zu jeder Folge: Video, Thumbnail (16:9), Short, Short-Titelbild (9:16), Untertitel, Upload-Texte und Checkliste.
