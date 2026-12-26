"""Handbuch: „Was tun, wenn …?“ und das Wörterbuch.

Format wie in docs.py. Zeilen mit "? " sind Fragen zum Aufklappen. Jede Frage steht für sich,
denn niemand liest das Kapitel von vorne bis hinten.
"""

TROUBLE = (("Was tun, wenn …?", """Klick auf eine Frage, dann klappt die Antwort auf. Oben links kannst du im ganzen Handbuch suchen. Und „Hilfe“ (F1) sieht sich deinen eigenen Code an.

# Das Programm startet nicht oder bricht ab
? Unten steht etwas in Rot. Was jetzt?
Klick auf „Hilfe“. Dort steht auf Deutsch, was los ist und wie die Zeile richtig aussieht. Die Zeile mit dem Fehler ist im Code rot markiert. Findest du dort nichts, sieh in die Zeile darüber.
? SyntaxError: Python versteht eine Zeile nicht
Meist fehlt ein Zeichen. Geh diese Liste durch:
Steht am Ende von while, for, if, else und def ein Doppelpunkt? Gibt es zu jeder Klammer eine zweite? Hat jeder Text vorne und hinten ein Anführungszeichen? Steht jeder Befehl in einer eigenen Zeile?
? IndentationError: Die Einrückung stimmt nicht
Nach einem Doppelpunkt wird die nächste Zeile 4 Leerzeichen eingerückt. Zeilen, die zusammengehören, stehen genau untereinander.
    while True:
        collect()
        wait(1)
Am sichersten: Lösch alle Leerzeichen vor der Zeile und drück dann die Tabulatortaste, einmal je Stufe.
? NameError: Einen Namen gibt es nicht
Fast immer ein Tippfehler, oder groß und klein ist vertauscht. Richtig sind collect, North und Item.ORE. Ist es deine eigene Variable? Dann muss sie weiter oben schon einen Wert bekommen haben. Ist es deine eigene Funktion? Dann muss das def über dem Aufruf stehen.
? „… ist noch gesperrt“
Diesen Befehl musst du erst unter „Upgrades“ kaufen. Setz bis dahin ein # vor die Zeile.
? Etwas mit „NoneType“
Ein Befehl hat mit None geantwortet, also mit „nichts“. Das passiert bei measure() auf einem leeren Feld und bei receive(), solange kein Signal da ist. Frag vorher nach:
    temperatur = measure()
    if temperatur is not None:
        print(temperatur + 1)
? UnboundLocalError: eine Variable in einer Funktion
Du veränderst in einer Funktion eine Variable von außen. Schreib als erste Zeile in die Funktion: global, dann ein Leerzeichen und den Namen. Mehr dazu in Kapitel 11.
? „can only concatenate str“ oder „unsupported operand“
Du rechnest mit Text und Zahl zusammen. Beim Anzeigen hilft ein Komma, dann darf beides nebeneinander stehen:
    print("Erz:", count(Item.ORE))

# Das Programm läuft, aber es passiert nicht das Richtige
? Meine Änderung wirkt nicht
Es läuft noch die alte Fassung. Das Spiel zeigt dann unten einen Hinweis: Klick dort auf „Neu starten“ oder drück F5. Prüfe auch, ob oben der richtige Reiter ausgewählt ist: „Start“ führt immer die Datei aus, die du gerade siehst.
? Das Programm ist sofort wieder fertig
Dann gibt es keine Schleife. Jede Zeile lief einmal, und das war es. Pack alles, was sich wiederholen soll, unter while True: und rück es ein.
? Das Programm bleibt hängen, nichts bewegt sich
Wahrscheinlich steckt es in einer while-Schleife, deren Bedingung immer stimmt. Drück F10 und sieh, welche Zeile immer wieder leuchtet. Beispiel: while get_x() < 3: endet nie, wenn in der Schleife kein move(East) steht, oder wenn das Gebiet gar nicht so breit ist.
? Eine Zeile wird nie ausgeführt
Steht sie unter einer Endlosschleife, aber nicht eingerückt? Dann kommt sie nie dran. Steht sie unter einem if? Dann stimmt die Bedingung nicht. Lass sie dir anzeigen:
    print(can_collect(), count(Item.NODULE))
? Meine Funktion tut nichts
Mit def erklärst du sie nur. Ausgeführt wird sie erst, wenn darunter ihr Name mit Klammern steht, ohne Einrückung.
? Das geht mir zu schnell
Klick auf „Schritt“ und dann auf „Zeitlupe“. Das Programm läuft dann von selbst weiter, aber langsam und Zeile für Zeile. Du siehst, welche Zeile dran ist und was in den Variablen steht. Mit „Weiter“ läuft es wieder normal.
? Mein Programm soll an einer bestimmten Stelle anhalten
Klick auf die Nummer vor der Zeile. Der rote Punkt daneben ist ein Haltepunkt: Dein Programm hält jedes Mal an, bevor es diese Zeile ausführt, und du siehst alle Variablen. „Weiter“ lässt es bis zum nächsten Mal laufen, „Schritt“ nur eine Zeile. Noch ein Klick entfernt den Punkt.
? Woher weiß ich, was in einer Variable steht?
Drück F10. Unter dem Code siehst du dann alle Variablen mit ihrem Wert. Oder schreib print() mit dem Namen in den Code.

# Fahren und sammeln
? Die Drohne bewegt sich nicht
Hast du den Antrieb schon gekauft? Steht sie vielleicht am Rand? Dort antwortet move() mit False und bleibt stehen. Norden ist oben, Osten ist rechts. Jedes move() fährt nur ein Feld.
? Wie lasse ich die Drohne warten?
Mit wait() und der Zahl der Sekunden in der Klammer. Sie bleibt so lange stehen, und um sie herum wächst alles weiter:
    collect()
    wait(4)
    collect()
Weißt du nicht, wie lange es dauert? Dann frag lieber nach, bis es so weit ist:
    while not can_collect():
        wait(1)
? collect() bringt nichts
Auf dem Feld ist noch nichts gewachsen. Knollen brauchen 4 Sekunden, Kristalle 5, Muscheln 6. Fahr inzwischen zu anderen Feldern, statt zu warten.
? Warum wächst nichts, während kein Programm läuft?
Das ist Absicht: Die Zeit im Meer vergeht nur, solange ein Programm läuft. So verpasst du nichts, während du in Ruhe überlegst und tippst. Einfach später noch einmal starten hilft deshalb nicht. Lass dein Programm warten, dann wächst wieder etwas:
    wait(5)
    collect()
? Das Sammeln dauert so lange
Drei Dinge helfen. Kauf Upgrades, die sich schnell lohnen, vor allem „Tempo“. Lass die Drohne nie warten, sondern inzwischen etwas anderes tun. Und wenn das Programm stimmt, spare auf das Upgrade „Zeitraffer“. Es ist teuer, aber danach läuft deine ganze Farm auf Knopfdruck schneller.
? Wie komme ich zu einem bestimmten Feld?
Mit einer eigenen Funktion go(x, y). Sie steht fertig in Kapitel 10, „Jedes Feld erreichen“.
? Wie fahre ich alle Felder ab?
Mit zwei Schleifen ineinander, eine für die Spalten, eine für die Zeilen. Auch das steht in Kapitel 10.
? Es geht mir zu langsam
Das bringt am meisten: mehr Felder abfahren, statt zu warten. can_collect() fragen, bevor du sammelst. Keine Wege leer zurückfahren. Und die Upgrades „Tempo“ und „Greifarm“ kaufen.

# Bauen
? build() tut nichts
Es gibt nur zwei Gründe: Auf dem Feld steht schon ein Gerät, oder dir fehlt Material. Lass es dir anzeigen:
    print(look(), get_cost(Thing.DRILL), count(Item.NODULE))
? Wie räume ich ein Feld frei?
collect() erntet Geräte, die fertig sind, und räumt durchgebrannte Bohrer weg. Alles andere, auch Funkbojen, entfernt remove(). Dieser Befehl macht jedes Feld frei:
    def clear():
        if not collect() and look() != Thing.NODULE:
            remove()
? Meine Bohrer brennen durch
Du kommst zu spät. Warte nur bis 60 oder 70 Grad, stell weniger Bohrer auf und nie zwei direkt nebeneinander. Auch das Upgrade „Kühlung“ hilft.
? Ich bekomme nur wenig Erz
Der Ertrag wächst sehr schnell mit der Zeit: Doppelt so lange bohren bringt viermal so viel. Leerst du bei 30 Grad, verschenkst du fast alles. Warte länger und lass mehrere Bohrer gleichzeitig arbeiten.
? Meine Kristalle bringen kaum etwas
Nur Nachbarn mit gleicher Frequenz werden zusammen geerntet. Stell jeden nach dem Bauen auf dieselbe Zahl ein, füll das ganze Gebiet und warte danach 5 Sekunden. Dann reicht ein einziges collect().
? Meine Muscheln bringen kaum Perlen
Die Reihe muss von links nach rechts größer werden. Schon eine falsche Muschel teilt sie in zwei Stücke. Sortier erst fertig, warte dann 6 Sekunden, und ernte zum Schluss.

# Funkbojen, Wracks, Handel
? receive() gibt immer None
Steht die Drohne genau auf der Boje? Nach dem Bauen und nach jeder Antwort dauert es 6 Sekunden, bis ein neues Signal da ist.
? Meine Antwort ist falsch
Lass dir das Rätsel und deine Antwort anzeigen, und rechne einmal von Hand nach:
    signal = receive()
    if signal is not None:
        aufgabe, daten = signal
        print(aufgabe, daten)
Achte auf die Art der Antwort: Bei sort und primes ist es eine Liste, bei brackets True oder False, bei binary eine Zahl. Alle zwölf Lösungen stehen im Kapitel „Funkrätsel lösen“.
? Ich finde das Wrack nicht
Wird sonar() beim Fahren kleiner, stimmt die Richtung. Nach dem Bergen liegt das nächste Wrack woanders, du musst also neu messen. Das Kapitel „Sonar und Relikte“ zeigt beide Wege.
? Ich verdiene kaum Münzen
Verkaufe nur, wenn der Preis über dem Durchschnitt liegt, nicht zu viel auf einmal und verschiedene Waren im Wechsel.
? craft() gibt False
Es fehlt ein Teil oder ein Rohstoff. get_recipe() zeigt den Bauplan. Teile bestehen oft selbst aus Teilen.

# Mehrere Drohnen
? launch() startet keine weitere Drohne
Es sind schon alle unterwegs. Jede Stufe der „Flotte“ bringt mehr. Und übergib die Funktion ohne Klammern: launch(tour).
? Die Drohnen nehmen sich alles gegenseitig weg
Gib jeder eine eigene Spalte, zum Beispiel mit launch(spalte, x). Wie das geht, steht im Kapitel „Flotte“.
? Kristalle oder Bohrer verschwinden plötzlich
Eine andere Drohne hat dort eingesammelt. Alle Drohnen sollten dieselbe Arbeit machen. Warte mit wait_for(), bis alle fertig sind, bevor die nächste beginnt.

# Spiel und Dateien
? Ich habe mein Programm kaputt gemacht
Klick oben neben den Dateinamen auf die kleine Uhr. Dort liegen die letzten Fassungen, die ohne Fehler gelaufen sind, und du holst sie mit einem Klick zurück. Strg+Z macht einzelne Änderungen rückgängig. Probier Neues in einer eigenen Datei aus: Das + neben main.py legt eine an.
? Darf ich Code aus dem Internet einfügen?
Ja, aber starte ihn erst, wenn du ihn verstehst. Hier läuft echtes Python. Ein Programm darf auf deinem Computer alles, was du auch darfst, zum Beispiel Dateien löschen oder etwas ins Internet schicken. Vorsicht bei import os, shutil oder subprocess. Bist du unsicher, frag jemanden, der sich auskennt.
? import findet meine Datei nicht
Der Name muss genau stimmen, ohne .py. Steht in der Datei unten eine Endlosschleife? Dann kommt dein Hauptprogramm nie dran. Mehr dazu in Kapitel 14.
? Ich weiß nicht, was ich als Nächstes tun soll
Sieh auf die Mission oben rechts. Die Balken zeigen, welcher Rohstoff noch fehlt. Geht es nicht voran, hilft oft ein billiges Upgrade.
? Ich kann schon programmieren, das ist mir zu viel Erklärung
Schalte im Menü oben rechts „Ich kann schon programmieren“ ein. Dann fallen die Übungen weg, Erklärungen bleiben zugeklappt, und der Hilfe-Knopf meldet sich nicht mehr von selbst. Mit „Weiter vorn einsteigen“ gleich darunter überspringst du auch die ersten Käufe: Ein paar Fragen schlagen dir eine passende Stelle vor.
? Die Station steht. Und jetzt?
Dann beginnt das freie Spiel. Jeden Tag wartet eine neue Aufgabe, dazu setzt du dir eigene Ziele, und das Spiel zählt mit. Beides findest du auf der Missionskarte unter „Ziele“ und im Spielmenü. Eine angefangene Aufgabe verfällt nicht. Mit dem Upgrade „Außenfeld“ wächst dein Gebiet noch einmal.
? Ist mein Fortschritt sicher?
Ja. Das Spiel speichert von selbst. Beim Zurücksetzen und vor jedem Update legt es eine Sicherung an. Auch „Neues Spiel“ überschreibt nichts: Dein altes Spiel findest du im Hauptmenü unter „Spiel laden“. Nur was du dort löschst, ist endgültig weg.
? Die Schrift ist mir zu klein
Im Menü oben rechts stellst du „Textgröße“ und „Größe des Codes“ getrennt ein. Dort gibt es auch eine Schrift für Legasthenie und Knöpfe zum Vorlesen.
? Ich sehe zu wenig von meinem Code
Klick in der Mission oben rechts auf den kleinen Pfeil. Dann bleibt von der Aufgabe nur eine Zeile übrig. Zwischen Code und Ausgabe ist außerdem ein Balken zum Ziehen, und auch der linke Rand lässt sich verschieben.
? Das Spiel ruckelt
Stell im Menü die Grafik auf „Automatisch“ oder „Niedrig“.
"""), ("What if …?", """Click a question to open its answer. At the top left you can search the whole handbook. And “Help” (F1) looks at your own code.

# The program won't start or stops
? There is red text at the bottom. What now?
Click “Help”. It tells you in plain words what is going on and what the line should look like. The line with the mistake is marked red in your code. If you can't find anything there, look at the line above.
? SyntaxError: Python does not understand a line
Usually a character is missing. Go through this list:
Is there a colon at the end of while, for, if, else and def? Does every bracket have a partner? Does every text have quotation marks at both ends? Is every command on its own line?
? IndentationError: the indentation is wrong
After a colon the next line is indented by 4 spaces. Lines that belong together start at exactly the same place.
    while True:
        collect()
        wait(1)
The safest way: delete all spaces in front of the line, then press Tab, once per level.
? NameError: a name does not exist
Almost always a typo, or upper and lower case are mixed up. collect, North and Item.ORE are right. Is it a variable of yours? Then it needs a value further up. Is it a function of yours? Then its def has to be above the call.
? “… is still locked”
You have to buy this command under “Upgrades” first. Until then put a # in front of the line.
? Something about “NoneType”
A command answered None, which means “nothing”. measure() does this on an empty tile, and receive() as long as there is no signal. Check first:
    temperature = measure()
    if temperature is not None:
        print(temperature + 1)
? UnboundLocalError: a variable inside a function
Your function changes a variable from outside. Write this as the first line of the function: global, then a space and the name. There is more in chapter 11.
? “can only concatenate str” or “unsupported operand”
You are adding text and a number. When printing, a comma helps, then both may stand side by side:
    print("Ore:", count(Item.ORE))

# The program runs but does the wrong thing
? My change has no effect
The old version is still running. The game then shows a note at the bottom: click “Restart” there or press F5. Also check that the right tab is selected at the top: “Start” always runs the file you are looking at.
? The program is finished right away
Then there is no loop. Every line ran once, and that was it. Put everything that should repeat below while True: and indent it.
? The program is stuck, nothing moves
It is probably caught in a while loop whose condition is always true. Press F10 and see which line keeps lighting up. Example: while get_x() < 3: never ends if there is no move(East) inside the loop, or if the area is not that wide.
? A line is never reached
Is it below an endless loop but not indented? Then it never gets its turn. Is it below an if? Then the condition is not true. Have it shown to you:
    print(can_collect(), count(Item.NODULE))
? My function does nothing
With def you only explain it. It runs once its name with brackets stands below, without indentation.
? This is too fast for me
Click “Step” and then “Slow motion”. The program then carries on by itself, but slowly and line by line. You can see which line is next and what is in the variables. “Continue” makes it run normally again.
? I want my program to pause at a certain place
Click the number in front of the line. The red dot next to it is a breakpoint: your program pauses every time before it runs this line, and you can see all variables. “Continue” lets it run until the next time, “Step” runs only one line. Click again to remove the dot.
? How do I know what is in a variable?
Press F10. Below the code you will then see all variables with their values. Or write print() with the name into your code.

# Moving and collecting
? The drone does not move
Have you bought the drive? Is it perhaps at the edge? There move() answers False and stays put. North is up, east is right. Every move() only travels one tile.
? How do I make the drone wait?
With wait() and the number of seconds in the brackets. It stays where it is for that long, and everything around it keeps growing:
    collect()
    wait(4)
    collect()
You don’t know how long it takes? Then better keep asking until it is ready:
    while not can_collect():
        wait(1)
? collect() gets me nothing
Nothing has grown on that tile yet. Nodules need 4 seconds, crystals 5, mussels 6. Visit other tiles in the meantime instead of waiting.
? Why does nothing grow while no program is running?
That is on purpose: time in the sea only passes while a program is running. That way you miss nothing while you think and type in peace. So simply starting again later does not help. Let your program wait, then things grow again:
    wait(5)
    collect()
? Gathering takes so long
Three things help. Buy upgrades that quickly pay off, above all “Speed”. Never let the drone wait, let it do something else in the meantime. And once the program is right, save up for the upgrade “Fast-forward”. It is expensive, but after that your whole farm runs faster at the push of a button.
? How do I get to a particular tile?
With a function of your own, go(x, y). It is ready for you in chapter 10, “Reaching every tile”.
? How do I visit all tiles?
With two loops inside each other, one for the columns, one for the rows. That is in chapter 10 as well.
? It is too slow for me
These help the most: visit more tiles instead of waiting. Ask can_collect() before you collect. Don't travel back empty. And buy the “Speed” and “Grabber arm” upgrades.

# Building
? build() does nothing
There are only two reasons: there is already a device on the tile, or you lack material. Have it shown to you:
    print(look(), get_cost(Thing.DRILL), count(Item.NODULE))
? How do I clear a tile?
collect() harvests devices that are ready and clears away burnt-out drills. remove() takes away everything else, including radio buoys. This command clears any tile:
    def clear():
        if not collect() and look() != Thing.NODULE:
            remove()
? My drills burn out
You arrive too late. Only wait until 60 or 70 degrees, set up fewer drills and never two right next to each other. The “Cooling” upgrade helps, too.
? I get very little ore
The yield grows very quickly over time: drilling twice as long gives four times as much. If you empty at 30 degrees, you give away almost everything. Wait longer and let several drills work at once.
? My crystals are hardly worth anything
Only neighbours with the same frequency are harvested together. Set each one to the same number after building, fill the whole area and then wait for 5 seconds. After that a single collect() is enough.
? My mussels hardly give any pearls
The row has to get bigger from left to right. A single wrong mussel splits it into two pieces. First finish sorting, then wait for 6 seconds, and harvest last.

# Radio buoys, wrecks, trading
? receive() always gives None
Is the drone right on top of the buoy? After building and after every answer it takes 6 seconds until a new signal arrives.
? My answer is wrong
Print the puzzle and your answer, and work it out by hand once:
    signal = receive()
    if signal is not None:
        task, data = signal
        print(task, data)
Mind the kind of answer: sort and primes want a list, brackets wants True or False, binary wants a number. All twelve solutions are in the chapter “Solving radio puzzles”.
? I can't find the wreck
If sonar() gets smaller while you move, the direction is right. After salvaging, the next wreck is somewhere else, so you have to measure again. The chapter “Sonar and relics” shows both ways.
? I hardly earn any coins
Only sell when the price is above average, not too much at once, and take turns between different goods.
? craft() returns False
A part or a resource is missing. get_recipe() shows the recipe. Parts are often made of parts themselves.

# Several drones
? launch() does not start another drone
All of them are already busy. Every level of the “Fleet” brings more. And pass the function without brackets: launch(tour).
? The drones take everything from each other
Give each one its own column, for example with launch(column, x). The chapter “Fleet” explains how.
? Crystals or drills suddenly disappear
Another drone has collected there. All drones should do the same job. Use wait_for() to wait until all of them are done before the next job begins.

# Game and files
? I broke my program
Click the small clock next to the file name at the top. It keeps the last versions that ran without an error, and one click brings them back. Ctrl+Z undoes single changes. Try new things in a file of their own: the + next to main.py creates one.
? May I paste code from the internet?
Yes, but only start it once you understand it. This is real Python. On your computer a program may do anything you may do, for example delete files or send something to the internet. Be careful with import os, shutil or subprocess. If you are not sure, ask someone who knows about it.
? import can't find my file
The name has to match exactly, without .py. Is there an endless loop at the bottom of that file? Then your main program never gets its turn. There is more in chapter 14.
? I don't know what to do next
Look at the mission at the top right. The bars show which resource is still missing. If you make no progress, a cheap upgrade often helps.
? I can already program, this is too much explaining
Turn on “I can already program” in the menu at the top right. The exercises are then skipped, explanations stay folded, and the help button no longer speaks up by itself. “Skip ahead” right below it also skips the first purchases: a few questions suggest a fitting place for you.
? The station is built. What now?
Then free play begins. A new task is waiting every day, you can also set your own goals, and the game keeps count. You find both on the mission card under “Goals” and in the game menu. A task you have started does not expire. The “Outer field” upgrade makes your area grow once more.
? Is my progress safe?
Yes. The game saves by itself. It makes a backup when you reset and before every update. “New game” doesn't overwrite anything either: you find your old game under “Load game” in the main menu. Only what you delete there is gone for good.
? The text is too small for me
In the menu at the top right you can set “Text size” and “Code size” separately. There is also a font for dyslexia and buttons for reading aloud.
? I can't see enough of my code
Click the small arrow at the top right of the mission. Only one line of the task is left then. There is also a bar to drag between the code and the output, and you can move the left edge, too.
? The game stutters
Set the graphics in the menu to “Automatic” or “Low”.
"""))

GLOSSARY = (("Wörterbuch", """# Englische Wörter im Code
| collect | einsammeln
| move | fahren, bewegen
| wait | warten
| build | bauen
| remove | entfernen
| look | hinsehen
| measure | messen
| tune | einstellen
| receive | empfangen
| send | senden
| salvage | bergen
| launch | starten lassen
| count | zählen
| unlock | freischalten
| swap | tauschen
| sell | verkaufen
| craft | herstellen
| recipe | Bauplan
| North | Norden, oben
| East | Osten, rechts
| South | Süden, unten
| West | Westen, links
| get_... | „gib mir ...“
| size | Größe
| level | Stufe
| cost | Kosten
| price | Preis
| time | Zeit

# Englische Wörter in Python
| while | solange
| for ... in | für jedes ... in
| if | wenn
| else | sonst
| elif | sonst, wenn
| not | nicht
| and | und
| or | oder
| True | wahr, ja
| False | falsch, nein
| None | nichts
| def | Funktion erfinden
| return | Antwort zurückgeben
| break | Schleife verlassen
| continue | nächste Runde
| pass | nichts tun
| print | anzeigen
| range | Zahlenreihe
| import | Datei dazuholen
| try | versuchen
| except | falls es schiefgeht
| global | Variable von außen
| input | den Menschen fragen
| open | Datei öffnen
| with ... as | mit ... und nenn es so
| class | Bauplan
| self | dieses Ding hier
| int | ganze Zahl
| float | Kommazahl
| str | Text
| lambda | kleine Funktion ohne Namen
| raise | einen Fehler melden

# Fachwörter
? Argument
Eine Angabe in der Klammer eines Befehls. Bei wait(4) ist die 4 das Argument.
? Ausdruck
Etwas, das Python ausrechnen kann: 3 + 4 oder count(Item.ORE) > 10.
? Bedingung
Eine Frage, die sich mit wahr oder falsch beantworten lässt. Sie steht hinter if und while.
? Boolean
Ein Wert, der nur True (wahr) oder False (falsch) sein kann.
? Bug
Ein Fehler im Programm. Die Suche danach heißt „Debuggen“.
? Dictionary
Eine Tabelle zum Nachschlagen: Zu jedem Schlüssel gehört ein Wert. Geschrieben mit { }.
? Einrücken
Leerzeichen am Zeilenanfang. Daran erkennt Python, was zusammengehört.
? Endlosschleife
Eine Schleife, die nie aufhört, zum Beispiel while True:
? Funktion
Ein eigener Befehl mit einem Namen. Du erfindest ihn mit def und benutzt ihn mit seinem Namen und Klammern.
? Aufrufen
Eine Funktion ausführen lassen: den Namen mit Klammern schreiben.
? Index
Die Nummer eines Werts in einer Liste oder eines Zeichens in einem Text. Gezählt wird ab 0.
? Interpreter
Das Programm, das deinen Code liest und ausführt. Bei Python heißt es selbst Python.
? Iterieren
Etwas der Reihe nach durchgehen, meist mit for.
? Klasse
Ein Bauplan für eigene Dinge, geschrieben mit class. Siehe Kapitel 14.
? Kommentar
Eine Notiz hinter einem #. Python beachtet sie nicht.
? Koordinaten
Die Lage eines Felds: erst die Spalte x, dann die Zeile y. Unten links ist 0, 0.
? Liste
Viele Werte hintereinander, geschrieben mit [ ].
? Methode
Ein Befehl, der zu einem Ding gehört und hinter einem Punkt steht, zum Beispiel .append() bei Listen.
? Modul
Eine Datei mit fertigen Funktionen, die du mit import dazuholst.
? Objekt
Ein Ding, das nach einem Bauplan (class) angelegt wurde und sich eigene Werte merkt.
? Parameter
Der Name in der Klammer hinter def, unter dem eine Funktion ihre Angabe bekommt. Beim Aufrufen heißt der Wert dafür Argument.
? Quadratisch
Doppelt so viel Zeit oder Menge bringt viermal so viel, dreimal so viel bringt neunmal so viel.
? Rekursion
Eine Funktion ruft sich selbst auf. Siehe Kapitel 11.
? Rückgabewert
Die Antwort eines Befehls. Eigene Funktionen geben sie mit return.
? Schleife
Eine Wiederholung, mit for oder while.
? String
Ein anderes Wort für Text. Er steht in Anführungszeichen.
? Syntax
Die Rechtschreibung einer Programmiersprache.
? Terminal
Ein Fenster, in das man Befehle für den Computer tippt. Unter Windows heißt es auch so: „Terminal“.
? Tupel
Ein paar Werte, die zusammengehören, geschrieben mit ( ). Zum Beispiel ein Ort: (2, 5).
? Variable
Ein Name, unter dem sich das Programm einen Wert merkt.
"""), ("Glossary", """# What the words in Python mean
| while | as long as
| for ... in | for every ... in
| if | only when
| else | otherwise
| elif | otherwise, if
| def | invent a function
| return | give back an answer
| break | leave the loop
| continue | next round
| pass | do nothing
| None | nothing
| range | a row of numbers
| import | fetch a file
| try | give it a go
| except | if it goes wrong
| global | variable from outside
| input | ask the human
| open | open a file
| with ... as | with ... and call it that
| class | blueprint
| self | this thing here
| int | whole number
| float | number with decimal places
| str | text
| lambda | small function without a name
| raise | report an error

# Technical terms
? Argument
A value in the brackets of a command. In wait(4), the 4 is the argument.
? Boolean
A value that can only be True or False.
? Bug
A mistake in a program. Looking for it is called “debugging”.
? Call
To have a function carried out: write its name with brackets.
? Class
A blueprint for your own things, written with class. See chapter 14.
? Comment
A note after a #. Python ignores it.
? Condition
A question that can be answered with true or false. It stands after if and while.
? Coordinates
The position of a tile: first the column x, then the row y. The bottom left is 0, 0.
? Dictionary
A table for looking things up: every key has a value. Written with { }.
? Endless loop
A loop that never stops, such as while True:
? Expression
Something Python can work out: 3 + 4 or count(Item.ORE) > 10.
? Function
A command of your own with a name. You invent it with def and use it by writing its name and brackets.
? Indentation
Spaces at the start of a line. They tell Python what belongs together.
? Index
The number of a value in a list or of a character in a text. Counting starts at 0.
? Interpreter
The program that reads and runs your code. For Python it is itself called Python.
? Iterate
To go through something one by one, usually with for.
? List
Many values in a row, written with [ ].
? Loop
A repetition, using for or while.
? Method
A command that belongs to a thing and stands after a dot, such as .append() for lists.
? Module
A file with ready-made functions that you fetch with import.
? Object
A thing that was created from a blueprint (class) and remembers its own values.
? Parameter
The name in the brackets after def under which a function receives its value. When calling, that value is called an argument.
? Recursion
A function calls itself. See chapter 11.
? Return value
The answer of a command. Your own functions give it with return.
? Squared
Twice the time or amount gives four times as much, three times gives nine times as much.
? String
Another word for text. It stands in quotation marks.
? Syntax
The spelling rules of a programming language.
? Terminal
A window for typing commands to the computer. On Windows it is simply called “Terminal”.
? Tuple
A few values that belong together, written with ( ). A place, for example: (2, 5).
? Variable
A name under which the program remembers a value.
"""))
