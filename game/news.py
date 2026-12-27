"""Was neu ist: Nach einem Update zeigt das Spiel einmal die neuen Funktionen seit der Version, die vorher installiert war.

Bei jeder Version, die etwas wirklich Neues bringt, hier einen Eintrag ergänzen. Kurz, in einfachen Worten, für Spieler
geschrieben. Fehlerbehebungen gehören nicht hierher, dafür reicht die kurze Einblendung „Jetzt Version …“.
Bringt eine Version nur Fehlerbehebungen, bekommt sie keinen Eintrag, und es erscheint kein Fenster.
"""
from . import desktop
from .lang import pick

# Version -> neue Funktionen als (Deutsch, Englisch), die älteste Version zuerst
NEWS = {
    "1.0.1": [
        ("Feedback aus dem Spielmenü ist jetzt privat und wird direkt aus dem Spiel verschickt, ohne GitHub-Konto.",
         "Feedback from the game menu is now private and is sent straight from the game, no GitHub account needed."),
    ],
    "1.0.2": [
        ("Eine Mission wird erst abgehakt, wenn du dein Programm gestartet und arbeiten gesehen hast. Ist dein Code richtig, "
         "leuchtet „Start“ auf.",
         "A mission is only ticked off once you have started your program and watched it work. If your code is right, "
         "“Start” lights up."),
        ("Fehlt noch etwas, sagt dir die Mission genau, was, zum Beispiel „Die Drohne soll 4 Sekunden warten“.",
         "If something is still missing, the mission tells you exactly what, for example “The drone should wait for 4 seconds”."),
    ],
    "1.0.3": [
        ("Nach einem Update siehst du hier, was neu ist.", "After an update you see here what is new."),
    ],
    "1.0.8": [
        ("Du siehst jetzt überall, wie etwas im Code heißt, zum Beispiel Erz = Item.ORE: beim Zeigen oder Klicken auf einen Rohstoff, bei den Upgrades, in "
         "den Vorschlägen beim Tippen, in der Erklärung und im Wörterbuch.",
         "You now see everywhere what things are called in code, for example Ore = Item.ORE: when you point at or click a resource, in the upgrades, in the "
         "suggestions while typing, in the explanations and in the glossary."),
        ("Befehle, die du noch nicht freigeschaltet hast, sind in den Vorschlägen grau, und es steht dabei, welches Upgrade du brauchst.",
         "Commands you have not unlocked yet are grey in the suggestions, along with the upgrade you need."),
        ("Die Hilfe sieht sich nur noch das Programm an, das du gerade offen hast, und die Hinweise bei den Missionen sind genauer.",
         "Help now only looks at the program you have open, and the hints in the missions are more precise."),
    ],
    "1.0.9": [
        ("Neben if und while steht nach dem Lauf in Grau, wie die Frage ausging, zum Beispiel „← Nein: can_collect() war Nein“.",
         "After a run, a grey note next to if and while shows how the question was answered, for example “← No: can_collect() was No”."),
        ("Passiert nach dem Start nichts, erklärt dir das Spiel sofort, warum. In den Einstellungen lässt sich beides abschalten.",
         "If nothing happens after you press Start, the game tells you why right away. Both can be switched off in the settings."),
        ("Eine Mission wird erst abgehakt, wenn dein Programm fertig ist oder eine Endlosschleife einmal ganz durchgelaufen ist.",
         "A mission is only ticked off once your program has finished, or once an endless loop has gone round completely."),
    ],
    "1.1.0": [
        ("Jede Mission bringt dir jetzt beim ersten Mal Rohstoffe als Belohnung, „Köpfchen“-Aufgaben doppelt so viele.",
         "Every mission now pays you resources the first time you complete it, “Think smart” missions twice as many."),
        ("Viel mehr Platz für deinen Code: Die Ausgabe ist klein, solange nichts darin steht, und die Aufgabe klappst du mit dem kleinen Pfeil zu einer Zeile ein.",
         "Much more room for your code: the output stays small while it is empty, and the small arrow folds the task into a single line."),
        ("Text und Code lassen sich in den Einstellungen größer stellen, beides getrennt.",
         "You can make the text and the code larger in the settings, each on its own."),
    ],
    "1.1.1": [
        ("Viel weniger Warten: Fast alle großen Upgrades kosten weniger als die Hälfte. Mit einem guten Programm hast du jedes in etwa 5 bis 10 Minuten.",
         "Much less waiting: almost all big upgrades cost less than half. With a good program you get each one in about 5 to 10 minutes."),
        ("Die großen Programme entstehen jetzt in kleinen Schritten. Zehn neue Missionen lassen dich jeden Baustein einzeln bauen und ausprobieren.",
         "The big programs now grow in small steps. Ten new missions let you build and try out each part on its own."),
    ],
    "1.1.2": [
        ("Das Spiel erzählt jetzt eine Geschichte: Jeder neue Abschnitt beginnt mit einem Eintrag im Logbuch. Alle bisherigen findest du unter "
         "„Alle Missionen“, abschalten kannst du sie in den Einstellungen.",
         "The game now tells a story: every new section starts with a logbook entry. You find all earlier ones under “All missions”, and you can switch "
         "them off in the settings."),
        ("Auftauchen und die Station sind jetzt richtige Höhepunkte: mit Szene, Rückblick auf alles, was du geschafft hast, und einer Urkunde zum "
         "Speichern. Schon geschafft? Sieh sie dir unter „Alle Missionen“ noch einmal an.",
         "Surfacing and the station are now proper highlights: with a scene, a look back at everything you have achieved and a certificate to save. "
         "Already done? Watch them again under “All missions”."),
        ("Auch schwere Themen wie Listen und Texte übst du jetzt mit deiner Drohne im Meer. Zwei Missionen sind neu.",
         "You now practise harder topics such as lists and texts with your drone in the sea, too. Two missions are new."),
    ],
    "1.1.3": [
        ("Programm kaputt gemacht? Die kleine Uhr neben den Dateien holt frühere Fassungen zurück, die ohne Fehler liefen.",
         "Broke your program? The small clock next to the files brings back earlier versions that ran without an error."),
        ("Zeitlupe: Klick auf „Schritt“ und dann auf „Zeitlupe“. Dein Programm läuft langsam weiter, Zeile für Zeile.",
         "Slow motion: click “Step” and then “Slow motion”. Your program carries on slowly, line by line."),
        ("Vier neue Missionen, in denen du ein kaputtes Programm reparierst.", "Four new missions in which you repair a broken program."),
        ("Unter „Alle Missionen“ kannst du suchen und dir zu manchen Missionen einen zweiten Weg zeigen lassen.",
         "Under “All missions” you can search and look at another way to solve some missions."),
        ("Die Upgrades lassen sich größer und kleiner stellen. In den Einstellungen gibt es alle Tasten auf einer Seite, weniger Bewegung und eine Grenze für die Bildrate.",
         "The upgrades can be made larger and smaller. The settings now have a page with all keys, less motion and a frame limit."),
    ],
    "1.1.4": [
        ("Haltepunkte: Klick auf die Nummer vor einer Zeile, und dein Programm hält dort an und zeigt dir alle Variablen.",
         "Breakpoints: click the number in front of a line, and your program pauses there and shows you all variables."),
        ("Statistik und 17 Erfolge: zu finden im Spielmenü unter „Dein Fortschritt“.",
         "Statistics and 17 achievements: you find them in the game menu under “Your progress”."),
        ("Zwei freiwillige Sterne je Mission: einer, wenn du die Lösung nicht ansiehst, einer für ein kurzes Programm.",
         "Two optional stars per mission: one for not looking at the solution, one for a short program."),
        ("Mit „Spielstand mitnehmen“ im Menü spielst du auf einem anderen Rechner weiter.",
         "“Take a game with you” in the menu lets you carry on playing on another computer."),
        ("Skripte lassen sich ordnen und wegräumen: mit dem Knopf neben den Dateien, sobald du zwei hast.",
         "You can sort your scripts and put them away: with the button next to the files, once you have two."),
    ],
    "1.1.5": [
        ("28 kleine Rätsel: Was gibt das Programm aus? Zeilen ordnen, Lücken füllen. Du findest sie im Spielmenü unter „Dein Fortschritt“, neue kommen mit den Missionen dazu.",
         "28 small puzzles: what does the program print? Put lines in order, fill in the gaps. You find them in the game menu under “Your progress”, and missions unlock new ones."),
        ("Der Zeitraffer ist jetzt ein eigenes, wertvolles Upgrade mit vier Stufen, bis 5×. Hattest du ihn schon, behältst du ihn.",
         "Fast-forward is now a valuable upgrade of its own with four levels, up to 5×. If you already had it, you keep it."),
        ("Statistik, Erfolge und „Was kann ich schon?“ stehen jetzt im Spielmenü.",
         "Statistics, achievements and “What can I do already?” are now in the game menu."),
    ],
    "1.1.6": [
        ("14 freie Projekte, zum Beispiel ein Spiegelmuster aus Bohrern, eine Geheimschrift oder dein eigenes Quiz. Es zählt nur das Ergebnis, den Weg suchst du dir aus. Du findest sie im Spielmenü unter „Dein Fortschritt“.",
         "14 free projects, for example a mirror pattern of drills, a secret code or your own quiz. Only the result counts, you choose the way. You find them in the game menu under “Your progress”."),
        ("Du kannst schon programmieren? Mit „Weiter vorn einsteigen“ in den Einstellungen schlagen dir ein paar Fragen eine passende Stelle vor.",
         "Already know how to program? With “Skip ahead” in the settings, a few questions suggest a fitting place for you."),
        ("Geht im Spiel selbst etwas schief, fragt es beim nächsten Start, ob du einen Bericht schicken möchtest. Ohne dein Ja wird nichts gesendet.",
         "If something goes wrong in the game itself, it asks at the next start whether you want to send a report. Nothing is sent without your yes."),
    ],
    "1.1.7": [
        ("Freies Spiel nach der Station: jeden Tag eine neue Aufgabe, eigene Ziele und das Upgrade „Außenfeld“ mit bis zu 16 mal 16 Feldern.",
         "Free play after the station: a new task every day, your own goals and the “Outer field” upgrade with up to 16 by 16 tiles."),
        ("Gestalte deine Drohne mit Farbe, Licht und Aufklebern. Jeder Erfolg schaltet etwas frei, und gekaufte Upgrades sieht man ihr an.",
         "Design your drone with paint, light and stickers. Every achievement unlocks something, and bought upgrades show up on it."),
        ("Programm mitnehmen: Was keine Drohne braucht, speicherst du im Spielmenü als normale Python-Datei und startest es ohne das Spiel.",
         "Take a program with you: whatever needs no drone can be saved from the game menu as a normal Python file and run without the game."),
        ("Leichter lesen: In den Einstellungen gibt es eine Schrift für Legasthenie und Knöpfe zum Vorlesen.",
         "Easier reading: the settings offer a font for dyslexia and buttons that read texts aloud."),
        ("Die Musik ändert sich, je weiter du kommst, und schnelle Farmen klingen ruhiger.",
         "The music changes the further you get, and fast farms sound calmer."),
    ],
    "1.1.8": [
        ("Im Meer ist jetzt etwas los: Mit dem neuen Upgrade „Ausguck“ bemerken deine Programme Kisten, Schildkröten und Strömungen. Wer etwas verpasst, verliert nichts.",
         "Things now happen in the sea: with the new “Lookout” upgrade, your programs notice chests, turtles and currents. If you miss something, you lose nothing."),
        ("Das Meer verändert sich, je weiter du kommst: anderes Licht, andere Farben und immer wieder etwas Neues am Horizont.",
         "The sea changes the further you get: different light, different colours and something new on the horizon every now and then."),
    ],
    "1.1.9": [
        ("Das Spiel sieht ganz neu aus: Du bedienst ein altes U-Boot aus Stahl und schlägst in einem abgegriffenen Logbuch nach. Alles ist noch da, wo du es kennst.",
         "The game has a completely new look: you operate an old submarine made of steel and look things up in a worn logbook. Everything is still where you know it."),
        ("Die Texte klingen jetzt nach Logbuch: Die Geschichte erzählst du selbst, Tag für Tag, und am Rand stehen kleine Notizen von Bord.",
         "The texts now read like a logbook: you tell the story yourself, day by day, and there are little notes from on board in the margins."),
        ("Ein Schild „Die Zeit steht“ zeigt dir, dass deine Farm wartet, solange kein Programm läuft.",
         "A sign saying “Time stands still” shows you that your farm waits while no program is running."),
    ],
    "1.1.10": [
        ("Die Hilfe versteht deine Programme besser: Sie erkennt mehr typische Fehler und sagt nicht mehr „Es ist nichts passiert“, wenn du eine Mission gerade geschafft hast.",
         "The help understands your programs better: it recognises more typical mistakes and no longer says “Nothing happened” when you have just completed a mission."),
        ("Das Meer ist schöner geworden: neue Rochen, Korallen und Schildkröten, ein neuer Bohrer, und auf großen Feldern findest du deine Drohne leichter.",
         "The sea has become more beautiful: new rays, corals and turtles, a new drill, and on large fields your drone is easier to find."),
        ("Jeder Erfolg hat jetzt sein eigenes Abzeichen, und kleine Texte und Knöpfe sind größer.",
         "Every achievement now has its own badge, and small texts and buttons are larger."),
    ],
    "1.1.11": [
        ("Dein altes U-Boot, die Meridian, wird jetzt mit jedem Kapitel ein Stück weiter repariert, genau wie du es im Logbuch liest.",
         "Your old submarine, the Meridian, now gets repaired a bit more with every chapter, just as you read it in the logbook."),
        ("Das Meer verändert sich mit jedem Kapitel: Das Riff wächst, Tiere ziehen ein, es wird Tag und Nacht, und ab und zu passiert etwas ganz Großes.",
         "The sea changes with every chapter: the reef grows, animals move in, day turns into night, and now and then something really big happens."),
        ("Handbuch, Hilfe und Missionen sind jetzt ein richtiges Buch: mit Zeichnungen, Lesezeichen, Seiten zum Umblättern und Stempeln für geschaffte Kapitel.",
         "Handbook, help and missions are now a real book: with drawings, a bookmark, pages that turn and stamps for finished chapters."),
        ("Die Bedienung fühlt sich mehr nach U-Boot an: Knöpfe aus Messing, Zählwerke, die sich drehen, und eine Stromanzeige.",
         "The controls feel more like a submarine: brass buttons, counters that roll and a power gauge."),
    ],
    "1.1.12": [
        ("Wie alles begann: Ein kurzer Film zeigt, wie die Meridian vor sechzig Jahren unterging. Du findest ihn unter „Alle Missionen“, ganz oben im ersten Kapitel.",
         "How it all began: a short film shows how the Meridian sank sixty years ago. You find it under “All missions”, at the very top of the first chapter."),
        ("Du kannst jetzt in die Meridian hineinschauen, am Ende taucht sie selbst auf, und die Tiefseestation ist ganz neu gebaut.",
         "You can now look inside the Meridian, she rises to the surface herself at the end, and the deep-sea station has been built from scratch."),
        ("Was du kaufst und sammelst, siehst du jetzt auch rund um dein Feld.", "What you buy and gather now also shows around your field."),
        ("Die Hilfe erkennt viel mehr Tippfehler, und ein gelöschtes Skript lässt sich zurückholen.",
         "Help recognises many more typing mistakes, and a deleted script can be brought back."),
    ],
    "1.2.0": [
        ("Du sitzt jetzt am Steuerpult eines alten U-Boots: Tasten, Schalter, Lampen und Zeiger sind ganz neu gebaut. Am Anfang bist du in deinem eigenen kleinen Boot.",
         "You now sit at the control desk of an old submarine: keys, switches, lamps and needles have been built from scratch. At the start you are in your own small boat."),
        ("Neue, längere Filme mit eigener Musik. Den ersten findest du unter „Alle Missionen“, ganz oben im ersten Kapitel.",
         "New, longer films with their own music. You find the first one under “All missions”, at the very top of the first chapter."),
        ("Die Upgrades sind eine große Schalttafel: Mausrad zoomt, Ziehen verschiebt. Was du kaufst, sieht man deiner Drohne genau an.",
         "The upgrades are a large switchboard: the mouse wheel zooms, dragging moves it. What you buy shows clearly on your drone."),
        ("Das Meer lebt: Wale, riesige Schwärme, ein Krake und Meeresleuchten. Zeig auf etwas am Meeresgrund, und du liest, was es ist.",
         "The sea is alive: whales, huge swarms, an octopus and sea sparkle. Point at anything on the seabed to read what it is."),
        ("Die Hilfe zeigt auf die genaue Zeile, und auch andere richtige Wege zählen bei einer Mission.",
         "Help points at the exact line, and other correct ways to solve a mission count, too."),
        ("Vorlesen mit natürlicherer Stimme: Der Satz, der gerade dran ist, ist markiert. Stimme und Tempo wählst du in den Einstellungen.",
         "Reading aloud with a more natural voice: the sentence being read is marked. Choose the voice and speed in the settings."),
    ],
}


def number(version):
    try:
        return tuple(int(part) for part in str(version).split("."))
    except ValueError:
        return ()


def since(before, now=None):
    """Neue Funktionen nach Version before bis zur jetzigen, als [[Version, [Text, ...]], ...], die neueste zuerst.

    Ist before unbekannt (sehr alter Spielstand), nur die der jetzigen Version."""
    now = number(now or desktop.VERSION)
    old = number(before) if before else ()
    found = [[version, [pick(text) for text in texts]] for version, texts in NEWS.items()
             if number(version) <= now and (number(version) > old if old else number(version) == now)]
    return sorted(found, key=lambda entry: number(entry[0]), reverse=True)
