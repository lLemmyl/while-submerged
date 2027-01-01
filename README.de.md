# While Submerged

[English](README.md)

**Lerne programmieren und arbeite dich zurück ans Licht.** Du steuerst eine Tauchdrohne mit **echtem Python**, sammelst
Rohstoffe, kaufst Upgrades und automatisierst alles, bis die Meridian, ein altes U-Boot, wieder auftauchen kann. Danach geht es
in Kapitel 2 zurück in die Tiefe, um eine Tiefseestation zu bauen.

<picture><source type="image/avif" srcset="docs/play-de.avif"><img src="docs/play-de.webp" width="960" alt="Kurzer Film: eine erste Schleife tippen, eine Drohne fährt das ganze Gebiet ab, später arbeitet eine ganze Flotte"></picture>

- **Für Leute, die noch nie programmiert haben.** 184 kleine Missionen, jede mit höchstens einer neuen Sache, und alles wird vorher erklärt.
- **Mit einer Geschichte:** Du suchst ein U-Boot, das vor sechzig Jahren in einem Sturm verschwand. Genau daneben fällt deinem eigenen Boot der Strom aus. Ein
  kurzer Film zeigt, wie alles begann. Wer nur programmieren will, schaltet die Geschichte ab.
- **Echtes Python**, keine ausgedachte Sprache. Was du lernst, kannst du überall benutzen. Programme ohne Drohne speicherst du als Datei, und sie laufen auch ohne das Spiel.
- **Eine Hilfe, die deinen Code liest**, dir sagt, woran es hakt, und die Lösung erst ganz am Ende zeigt.
- **Läuft ohne Internet**, ohne Konto, ohne Werbung. Deutsch und Englisch.
- **Für Lehrkräfte:** [Themen, ein Vorschlag für den Ablauf und die Installation](docs/teachers.de.md).

| Erklärt, bevor du es brauchst | Hilfe, wenn du festhängst | Viel zum Freischalten |
|---|---|---|
| ![Fenster „Erklärung“](docs/explain-de.jpg) | ![Hilfe neben dem Code](docs/help-de.jpg) | ![Upgrade-Baum](docs/upgrades-de.jpg) |

## Herunterladen (Windows)

Lade `While-Submerged-…-Windows-Setup.exe` aus der [neuesten Version](https://github.com/lLemmyl/while-submerged/releases/latest),
öffne sie und klick auf „Installieren“. Python und Administratorrechte sind nicht nötig, nur Windows 10 oder 11 mit 64 Bit.

**Herunterladen musst du es nur einmal.** Das Spiel aktualisiert sich selbst: Beim Start sucht es nach einer neuen Version und
installiert sie, wenn du es schließt. Dein Spielstand und deine Programme bleiben erhalten. Du musst dir also nicht für jede
neue Version wieder ein neues Setup herunterladen.

Das Setup hat kein gekauftes Zertifikat. Deshalb zeigt Windows vielleicht ein blaues Fenster „Der Computer wurde durch
Windows geschützt“. Klick dort auf „Weitere Informationen“ und dann auf „Trotzdem ausführen“. Wer das nicht möchte, startet
das Spiel aus dem Quelltext.

## Aus dem Quelltext starten

Code herunterladen, dann `While Submerged.pyw` doppelklicken oder:

```bash
python main.py
```

Benötigt Python 3.10 oder neuer und einen aktuellen Browser (Edge ist bei Windows dabei).
Keine weiteren Pakete, kein Internet nötig. Das Spiel beendet sich, wenn du das Fenster schließt.

Im Menü oben rechts stellst du Grafik (Niedrig bis Ultra), Textgröße, Musik, Effekte und Sprache ein
(Deutsch, wenn dein System deutsch ist, sonst Englisch) und setzt deinen Fortschritt zurück.
„Automatisch“ passt die Grafik so an, dass das Spiel flüssig bleibt. F2 öffnet den Fotomodus.

Noch nie programmiert? Kein Problem: Eine kurze Einführung zeigt dir beim ersten Start das Wichtigste, und im Handbuch steht ein
Python-Kurs von null bis zu Rekursion und Wegsuche, dazu Antworten auf häufige Probleme und eine Suche. Du hängst fest?
„Hilfe“ (F1) liest deinen Code, sagt dir, woran es liegt, und hat zu jeder Mission Tipps und ganz am Ende eine Lösung. Neue Befehle erklärt vorher ein eigenes Fenster. Kleine Rätsel im Menü üben das Lesen von Code, und in freien Projekten suchst du dir deinen eigenen Weg.
Du kannst schon programmieren? Ein Schalter im Menü überspringt die Übungen.

## Zur Windows-App

Nach der Installation steht das Spiel im Startmenü und lässt sich wie jede App über die Windows-Einstellungen entfernen. Ein neueres Setup aktualisiert das Spiel, der Spielstand bleibt.
Ab dann sucht das Spiel beim Start selbst nach neuen Versionen und installiert sie beim Schließen
(im Menü abschaltbar). Vor jeder neuen Version kopiert es Spielstand und Skripte nach `backups/`.
Wer nichts installieren will, startet das Spiel aus dem Quelltext, siehe oben.

`python packaging/build.py` baut App und Setup nach `dist/`. Die App speichert unter
`%LOCALAPPDATA%\While Submerged`. Eigene Skripte können die ganze Python-Standardbibliothek
nutzen, aber keine zusätzlich installierten Pakete (z. B. numpy).

## Was dich erwartet

| Bereich | Programmieridee dahinter |
|---|---|
| Manganknollen | Schleifen, Gebiet abfahren |
| Bohrer (überhitzen!) | Timing, Muster ohne direkte Nachbarn |
| Kristalle | Gruppen bilden, Dictionaries, Häufigkeiten zählen |
| Funkbojen | Rätsel lösen: Cäsar-Code, Klammern, Primzahlen, Labyrinth |
| Sonar | Position aus Entfernungen berechnen |
| Ausguck | auf Ereignisse reagieren |
| Flotte | mehrere Drohnen gleichzeitig |
| Muscheln (Kapitel 2) | Sortieren |
| Handel (Kapitel 2) | Preise verfolgen, Höchststände erkennen |
| Werkstatt (Kapitel 2) | Rekursion, verschachtelte Baupläne |

Jede geschaffte Mission bringt Rohstoffe als Belohnung. Große Programme entstehen in kleinen Schritten, und stimmt dein Programm, verkürzt ein Zeitraffer das Warten. Übungen laufen neben deiner Farm, die dabei weiterarbeitet. Jede frühere Mission lässt sich wiederholen, und höchstens einmal am Tag gibt es eine kleine Auffrischung.

Alle Funktionen stehen im Spiel im Reiter **Handbuch**.

## Dateien

- `scripts/`: deine Skripte, auch in VS Code bearbeitbar
- `save.json`: Spielstand (wird automatisch gespeichert)
- `desk.json`: Reihenfolge der Skripte und Haltepunkte
- `runs/`: weitere Spielstände, jeder mit eigenen Skripten
- `save.json.backup`, `scripts_backup/`: alter Stand nach dem Zurücksetzen
- `practice_backup/`: frühere Fassungen wiederholter Übungen
- `game/balance.py`: alle Kosten und Zeiten, falls du etwas ändern willst
- `game/world.py`: Spielregeln
- `game/route1.py` bis `route4.py`, `game/topics.py`: Missionen, Erklärungen, Tipps und Lösungen, `game/missions.py`: setzt sie zusammen, `game/checks.py`: erkennt sie im Code
- `game/coach.py`: findet für die Hilfe heraus, wo es hakt
- `game/course.py`, `game/advanced.py`, `game/faq.py`: Python-Kurs, häufige Probleme und Wörterbuch im Handbuch
- `game/solutions.py`: Lösungen der großen Missionen
- `game/docs.py`, `game/docs_en.py`: Handbuch, `game/lang.py`: Spracherkennung
- `game/engine.py`, `game/runner.py`: führen deinen Code in einem eigenen Prozess aus
- `game/server.py`: verbindet Spiel und Oberfläche (nur lokal erreichbar)
- `game/update.py`: automatische Updates
- `game/desktop.py`: alles, was vom Betriebssystem abhängt, `game/place.py`: merkt sich, wo das Fenster war, `packaging/`: Bauplan der App
- `web/`: 3D-Oberfläche. `js/scene.js` Spielfeld, `js/models.js` Modelle, `js/environment.js`
  und `js/nature.js` Umgebung, `js/shaders.js`, `js/textures.js` und `js/post.js` Oberflächen und
  Licht, `js/audio.js` Musik und Effekte, `js/main.js` Anzeigen. Modelle, Meer und Töne entstehen im Code, dafür gibt es
  keine Dateien. Bilder sind nur die Bauteile der Zentrale (`web/surfaces/`: Tasten, Anzeigen und Rahmen aus den
  3D-Modellen in `packaging/console.py` und `packaging/goods.py`, gerechnet mit Blender, Papier und Leder aus `packaging/surfaces.py`) und die
  Tuschezeichnungen im Logbuch (`web/drawings/`, aus den 3D-Modellen gemacht von `packaging/drawings.mjs` und `packaging/drawings.py`)
- `web/vendor/`: Three.js, CodeMirror und Schriften (Lizenzen in `LICENSES.txt`)
- `extras/`: **Spoiler:** beste Farm für volle Upgrades
- `tests/`: Tests. **Spoiler:** `solution_bot.py` spielt das ganze Spiel durch.

Tests starten: `python tests/test_game.py`

Hinweis: Deine Skripte sind normales Python mit vollem Zugriff auf deinen Computer.
Führe fremde Skripte also nur aus, wenn du ihnen vertraust.

## Feedback

Stürzt das Spiel einmal ab, fragt es beim nächsten Start, ob du einen Bericht schicken möchtest, und zeigt dir genau, was darin steht.

Einen Fehler gefunden oder irgendwo hängen geblieben? Im Menü gibt es „Feedback geben“. Deine Nachricht ist nicht öffentlich, und du brauchst
kein Konto. Oder du schreibst ein öffentliches [Issue](https://github.com/lLemmyl/while-submerged/issues/new/choose).
Du willst mitmachen? Siehe [CONTRIBUTING.md](CONTRIBUTING.md).

Inspiriert von „The Farmer Was Replaced“, aber ein eigenständiges Projekt mit eigenem Code, eigener Grafik und eigenem Ton.

## Lizenz

© 2026 lLemmyl. Alle Rechte vorbehalten. Es gibt keine Open-Source-Lizenz: Du darfst den Code ansehen und das Spiel spielen, aber nichts davon weiterverwenden oder weitergeben, siehe [LICENSE](LICENSE).
Die mitgelieferten Bibliotheken und Schriften behalten ihre eigenen Lizenzen, siehe `web/vendor/LICENSES.txt`.
Die Grafikstufe „Tiefsee“ nutzt Fotos und Scans von [Poly Haven](https://polyhaven.com/license) und die menschliche Grundform von [MakeHuman](https://static.makehumancommunity.org/about/license.html), alles gemeinfrei (CC0).

Viele Klänge entstehen aus echten Aufnahmen, alle CC0 oder gemeinfrei: Instrumente aus [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE), Meer, Regen, Donner und Wind vom [U.S. National Park Service](https://www.nps.gov/subjects/sound/gallery.htm) und seiner [Klangsammlung aus Yellowstone](https://www.nps.gov/yell/learn/photosmultimedia/soundlibrary.htm), Walgesang von [NOAA Fisheries](https://www.fisheries.noaa.gov/national/science-data/sounds-ocean-mammals), Metall, Türen, Papier und Platscher von [rubberduck](https://opengameart.org/content/100-cc0-sfx) und [Kenney](https://opengameart.org/content/50-rpg-sound-effects).
