"""Python-Kurs im Handbuch, für Leute, die noch nie programmiert haben.

Jedes Kapitel: (Titel, Text) als Paar (deutsch, englisch). Format wie in docs.py.
"""

# Ab welchem Kapitel im Handbuch welche Überschrift steht
GROUPS = {0: ("Einstieg", "Start here"), 3: ("Python lernen", "Learn Python"),
          11: ("Python für Fortgeschrittene", "Advanced Python"), 18: ("Nachschlagen", "Reference")}

# Die Tuschezeichnung zu jedem Kapitel des Handbuchs, Bilder in web/drawings
PICTURES = ("boat stuck school drone beacon circle coral bit row starfish field manta brain sponge table mussel whale station anemone "
            "collect drill crystal beacon school whale fleet drone mussel boat bit manta").split()

CHAPTERS = [
    (("1. Dein erstes Programm", """# Was ist ein Programm?
Ein Programm ist eine Liste von Befehlen. Der Computer liest sie von oben nach unten und führt sie genau so aus, wie sie dastehen. Er rät nicht, was du gemeint hast, und er überspringt nichts.
Die Sprache, in der du die Befehle aufschreibst, heißt Python. Sie wird auf der ganzen Welt benutzt. Was du hier lernst, kannst du auch außerhalb des Spiels gebrauchen.

# Ein Befehl
    collect()
„collect“ ist der Name des Befehls und heißt „einsammeln“. Die beiden Klammern bedeuten: Tu es jetzt. Ohne Klammern passiert nichts.

# Mehrere Befehle
Jeder Befehl bekommt seine eigene Zeile.
    collect()
    wait(4)
    collect()
Die Drohne sammelt ein, wartet 4 Sekunden und sammelt noch einmal ein. Die 4 in der Klammer ist eine zusätzliche Angabe für den Befehl: wie lange er warten soll.

# Notizen
Alles hinter einem # ist eine Notiz für Menschen. Python beachtet sie nicht.
    collect()   # hier liegt eine Knolle

# Python ist pingelig
Groß und klein ist ein Unterschied: collect() gibt es, Collect() nicht. Auch ein vergessenes Zeichen fällt auf. Das ist am Anfang lästig, aber völlig normal. Auch Profis machen solche Fehler jeden Tag.

# Programm starten
F5 oder „Start“ führt dein Programm aus. Wenn du etwas änderst, während es läuft, gilt die Änderung erst beim nächsten Start: Unten erscheint dann „Neu starten“.
Mit „Schritt“ (F10) läuft immer nur eine Zeile. So siehst du in Ruhe, was dein Programm tut.
"""),
     ("1. Your first program", """# What is a program?
A program is a list of commands. The computer reads them from top to bottom and does exactly what they say. It does not guess what you meant, and it does not skip anything.
The language you write the commands in is called Python. It is used all over the world. What you learn here is useful outside the game, too.

# One command
    collect()
“collect” is the name of the command. The two brackets mean: do it now. Without the brackets nothing happens.

# Several commands
Each command gets its own line.
    collect()
    wait(4)
    collect()
The drone collects, waits for 4 seconds and collects again. The 4 in the brackets is extra information for the command: how long to wait.

# Notes
Everything after a # is a note for humans. Python ignores it.
    collect()   # there is a nodule here

# Python is picky
Upper and lower case matter: collect() exists, Collect() does not. A single missing character matters as well. That is annoying at first, but completely normal. Professionals make such mistakes every day.

# Running your program
F5 or “Start” runs your program. If you change something while it is running, the change only takes effect the next time: “Restart” then appears at the bottom.
With “Step” (F10) only one line runs at a time. That lets you watch calmly what your program does.
""")),
    (("2. Ausgeben und merken", """# print() zeigt dir etwas an
    print("Hallo Tiefsee!")
    print(5 + 3)
Das Ergebnis erscheint unten im Ausgabefeld. Text steht immer in Anführungszeichen, Zahlen nicht.
print() ist dein bestes Werkzeug, um zu verstehen, was dein Programm gerade tut.

# Befehle, die antworten
Manche Befehle geben dir etwas zurück, wie auf eine Frage. count(Item.NODULE) fragt: „Wie viele Knollen habe ich?“ Mit print() machst du die Antwort sichtbar.
    print(count(Item.NODULE))

# Variablen: sich etwas merken
Eine Variable ist wie eine beschriftete Kiste. Du legst etwas hinein und holst es später über den Namen wieder heraus.
    knollen = count(Item.NODULE)
    print(knollen)
Das = bedeutet hier nicht „ist gleich“, sondern „leg den Wert rechts in die Kiste links“.
Den Namen denkst du dir selbst aus. Erlaubt sind Buchstaben, Ziffern und _, aber keine Leerzeichen.

# Der Wert kann sich ändern
    runde = 0
    runde = runde + 1
    print(runde)   # zeigt 1
Die zweite Zeile liest den alten Wert, rechnet 1 dazu und legt das Ergebnis zurück in dieselbe Kiste. Kurz geht das auch so: runde += 1

# Rechnen
| 7 + 2 | plus
| 7 - 2 | minus
| 7 * 2 | mal
| 7 / 2 | geteilt, ergibt 3.5
| 7 // 2 | geteilt ohne Rest, ergibt 3
| 7 % 2 | nur der Rest, ergibt 1
"""),
     ("2. Showing and remembering", """# print() shows you something
    print("Hello deep sea!")
    print(5 + 3)
The result appears in the output box at the bottom. Text always goes in quotation marks, numbers do not.
print() is your best tool for understanding what your program is doing.

# Commands that answer
Some commands give something back, like the answer to a question. count(Item.NODULE) asks: “How many nodules do I have?” Use print() to see the answer.
    print(count(Item.NODULE))

# Variables: remembering something
A variable is like a box with a label. You put something in and later get it out again by its name.
    nodules = count(Item.NODULE)
    print(nodules)
Here the = does not mean “is equal to”. It means “put the value on the right into the box on the left”.
You make up the name yourself. Letters, digits and _ are allowed, spaces are not.

# The value can change
    turn = 0
    turn = turn + 1
    print(turn)   # shows 1
The second line reads the old value, adds 1 and puts the result back into the same box. There is a short form: turn += 1

# Maths
| 7 + 2 | plus
| 7 - 2 | minus
| 7 * 2 | times
| 7 / 2 | divided, gives 3.5
| 7 // 2 | divided, whole number only, gives 3
| 7 % 2 | just the remainder, gives 1
""")),
    (("3. Schleifen", """# Wozu Schleifen?
Computer werden nie müde. Statt einen Befehl hundertmal hinzuschreiben, sagst du einmal: Wiederhole das. So etwas heißt Schleife.

# for: eine feste Anzahl
    for i in range(3):
        collect()
        wait(4)
    print("fertig")
Lies es so: „Mach dreimal, was eingerückt darunter steht.“ Danach geht es mit der nächsten Zeile weiter, die nicht eingerückt ist.
i ist eine Variable, die mitzählt: erst 0, dann 1, dann 2. Computer fangen bei 0 an zu zählen.

# Einrücken
Die 4 Leerzeichen am Zeilenanfang sind wichtig. Daran erkennt Python, was zur Schleife gehört. Die Tabulatortaste fügt sie für dich ein. Nach einem Doppelpunkt macht es der Editor von selbst.
    for i in range(3):
        collect()      # gehört zur Schleife, läuft 3-mal
    wait(4)            # gehört nicht dazu, läuft 1-mal

# while: solange etwas stimmt
    while count(Item.NODULE) < 10:
        collect()
„Solange ich weniger als 10 Knollen habe, sammle.“ Vor jeder Runde prüft Python neu, ob das noch stimmt.

# while True: für immer
    while True:
        collect()
True heißt „wahr“. Das stimmt immer, also hört die Schleife nie auf. Für deine Drohne ist das genau richtig. Mit „Stopp“ beendest du sie.
Alles, was nicht eingerückt unter einer Endlosschleife steht, kommt nie an die Reihe.

# break: vorzeitig raus
    while True:
        collect()
        if count(Item.NODULE) > 50:
            break
break verlässt die Schleife sofort.
"""),
     ("3. Loops", """# Why loops?
Computers never get tired. Instead of writing a command a hundred times, you say once: repeat this. That is called a loop.

# for: a fixed number of times
    for i in range(3):
        collect()
        wait(4)
    print("done")
Read it like this: “Do what is indented below three times.” After that it carries on with the next line that is not indented.
i is a variable that keeps count: first 0, then 1, then 2. Computers start counting at 0.

# Indenting
The 4 spaces at the start of a line matter. They tell Python what belongs to the loop. The Tab key inserts them for you. After a colon the editor does it by itself.
    for i in range(3):
        collect()      # belongs to the loop, runs 3 times
    wait(4)            # does not belong to it, runs once

# while: as long as something is true
    while count(Item.NODULE) < 10:
        collect()
“As long as I have fewer than 10 nodules, collect.” Before every round Python checks again whether that still holds.

# while True: forever
    while True:
        collect()
True is always true, so the loop never ends. For your drone that is exactly right. “Stop” ends it.
Anything that is not indented below an endless loop never gets its turn.

# break: leave early
    while True:
        collect()
        if count(Item.NODULE) > 50:
            break
break leaves the loop at once.
""")),
    (("4. Entscheidungen", """# if: nur wenn
    if can_collect():
        collect()
„Wenn es hier etwas zu holen gibt, dann sammle ein.“ Stimmt es nicht, überspringt Python die eingerückten Zeilen.

# else: sonst
    if can_collect():
        collect()
    else:
        wait(1)

# elif: noch eine Möglichkeit
    if get_x() == 0:
        print("ganz links")
    elif get_x() == 2:
        print("ganz rechts")
    else:
        print("dazwischen")
Python prüft von oben nach unten und nimmt nur den ersten Zweig, der passt.

# Vergleichen
| a == b | sind sie gleich?
| a != b | sind sie verschieden?
| a < b | kleiner?
| a > b | größer?
| a <= b | kleiner oder gleich?
| a >= b | größer oder gleich?
Achtung: Ein einzelnes = legt etwas in eine Variable. Zum Vergleichen brauchst du zwei: ==

# Wahr und falsch
Jeder Vergleich ergibt True (wahr) oder False (falsch). Auch viele Spielbefehle antworten so. move(North) gibt zum Beispiel False zurück, wenn dort Fels ist.
    if not move(North):
        print("Hier geht es nicht weiter")
not dreht das Ergebnis um: „wenn nicht“.

# Verknüpfen
    if can_collect() and count(Item.NODULE) < 50:
        collect()
Bei and muss beides stimmen, bei or reicht eins von beiden.
"""),
     ("4. Decisions", """# if: only when
    if can_collect():
        collect()
“If there is something to get here, collect it.” If not, Python skips the indented lines.

# else: otherwise
    if can_collect():
        collect()
    else:
        wait(1)

# elif: another option
    if get_x() == 0:
        print("far left")
    elif get_x() == 2:
        print("far right")
    else:
        print("in between")
Python checks from top to bottom and only takes the first branch that fits.

# Comparing
| a == b | are they equal?
| a != b | are they different?
| a < b | smaller?
| a > b | bigger?
| a <= b | smaller or equal?
| a >= b | bigger or equal?
Careful: a single = puts something into a variable. To compare you need two: ==

# True and False
Every comparison gives True or False. Many game commands answer like that, too. move(North), for example, returns False if there is rock in the way.
    if not move(North):
        print("No way through here")
not turns the result around: “if not”.

# Combining
    if can_collect() and count(Item.NODULE) < 50:
        collect()
With and both have to be true, with or one of them is enough.
""")),
    (("5. Eigene Befehle", """# def: einen Befehl erfinden
Wenn du mehrere Zeilen immer wieder brauchst, gib ihnen einen Namen. Das nennt man eine Funktion.
    def ernte():
        collect()
        wait(4)

    ernte()
    ernte()
Die ersten drei Zeilen erklären nur, was ernte() bedeutet. Dabei passiert noch nichts. Erst ernte() mit Klammern und ohne Einrückung führt die Zeilen aus. Das heißt: die Funktion aufrufen.

# Angaben mitgeben
In die Klammern kommen Werte, mit denen die Funktion arbeiten soll.
    def fahre(richtung, schritte):
        for i in range(schritte):
            move(richtung)

    fahre(North, 2)
    fahre(East, 1)
Beim ersten Aufruf ist richtung North und schritte 2.

# return: eine Antwort geben
    def fehlt(menge):
        return menge - count(Item.NODULE)

    print(fehlt(20))
return gibt einen Wert zurück und beendet die Funktion.

# Warum die Mühe?
Aus kleinen Befehlen baust du größere, und jeder bekommt einen Namen, der sagt, was er tut. So bleibt auch ein langes Programm verständlich. Und wenn etwas nicht stimmt, musst du es nur an einer Stelle ändern.
"""),
     ("5. Commands of your own", """# def: inventing a command
If you need the same few lines again and again, give them a name. That is called a function.
    def harvest():
        collect()
        wait(4)

    harvest()
    harvest()
The first three lines only explain what harvest() means. Nothing happens yet. Only harvest() with brackets and without indentation runs the lines. This is called calling the function.

# Passing information
Values the function should work with go into the brackets.
    def go(direction, steps):
        for i in range(steps):
            move(direction)

    go(North, 2)
    go(East, 1)
In the first call direction is North and steps is 2.

# return: giving an answer
    def missing(amount):
        return amount - count(Item.NODULE)

    print(missing(20))
return gives a value back and ends the function.

# Why bother?
You build bigger commands out of small ones, and each gets a name that says what it does. That keeps even a long program easy to read. And if something is wrong, you only have to change it in one place.
""")),
    (("6. Listen und Dictionaries", """# Listen: viele Werte hintereinander
    weg = [North, North, South, South]
Eine Liste steht in eckigen Klammern, die Werte sind durch Kommas getrennt. Mit for gehst du sie der Reihe nach durch:
    for richtung in weg:
        move(richtung)
In der ersten Runde ist richtung North, in der zweiten wieder North, dann zweimal South.

# Einzelne Werte
    zahlen = [5, 8, 2]
    print(zahlen[0])     # der erste Wert: 5
    print(zahlen[-1])    # der letzte Wert: 2
    print(len(zahlen))   # wie viele: 3
    zahlen.append(9)     # hinten anhängen
Auch hier beginnt das Zählen bei 0. Eine Liste mit 3 Werten hat also die Nummern 0, 1 und 2.

# Fertige Helfer
| sum([5, 8, 2]) | alles zusammenzählen: 15
| max([5, 8, 2]) | der größte Wert: 8
| min([5, 8, 2]) | der kleinste Wert: 2
| sorted([5, 8, 2]) | der Größe nach: [2, 5, 8]

# Dictionaries: nachschlagen
Ein Dictionary ist wie ein Wörterbuch: Zu jedem Schlüssel gehört ein Wert.
    preise = {"Erz": 3, "Daten": 20}
    print(preise["Erz"])       # 3
    preise["Perle"] = 50       # neuer Eintrag

    for name, preis in preise.items():
        print(name, "kostet", preis)

# Tupel: Werte, die zusammengehören
    ort = (2, 5)
    x, y = ort
Die zweite Zeile packt das Tupel aus: x ist 2, y ist 5.

# None: nichts da
Manche Befehle antworten mit None, wenn es keine Antwort gibt. Prüfe das, bevor du damit weiterarbeitest:
    signal = receive()
    if signal is not None:
        print(signal)
"""),
     ("6. Lists and dictionaries", """# Lists: many values in a row
    path = [North, North, South, South]
A list goes in square brackets, with commas between the values. Use for to go through them one by one:
    for direction in path:
        move(direction)
In the first round direction is North, in the second North again, then South twice.

# Single values
    numbers = [5, 8, 2]
    print(numbers[0])     # the first value: 5
    print(numbers[-1])    # the last value: 2
    print(len(numbers))   # how many: 3
    numbers.append(9)     # add to the end
Counting starts at 0 here as well. So a list with 3 values has the numbers 0, 1 and 2.

# Ready-made helpers
| sum([5, 8, 2]) | add everything up: 15
| max([5, 8, 2]) | the biggest value: 8
| min([5, 8, 2]) | the smallest value: 2
| sorted([5, 8, 2]) | in order of size: [2, 5, 8]

# Dictionaries: looking things up
A dictionary works like a real one: every key has a value.
    prices = {"ore": 3, "data": 20}
    print(prices["ore"])       # 3
    prices["pearl"] = 50       # new entry

    for name, price in prices.items():
        print(name, "costs", price)

# Tuples: values that belong together
    place = (2, 5)
    x, y = place
The second line unpacks the tuple: x is 2, y is 5.

# None: nothing there
Some commands answer None when there is no answer. Check for it before you carry on:
    signal = receive()
    if signal is not None:
        print(signal)
""")),
    (("7. Fehler finden", """# Fehler sind normal
Jedes Programm hat am Anfang Fehler. Programmieren heißt zur Hälfte, sie zu finden. Kaputt machen kannst du hier nichts.

# Schritt 1: die Meldung lesen
Wenn etwas schiefgeht, wird die Zeile rot und unten steht eine Meldung. Klick dann auf „Hilfe“: Dort steht auf Deutsch, was los ist und wie du es behebst.
| SyntaxError | Python versteht die Zeile nicht, oft fehlt : oder )
| IndentationError | Die Einrückung stimmt nicht
| NameError | Diesen Namen gibt es nicht, meist ein Tippfehler
| TypeError | Der Befehl bekommt etwas, womit er nichts anfangen kann
| GameError | Das geht im Spiel gerade nicht
Schau auch in die Zeile darüber. Fehlt dort eine Klammer, merkt Python es oft erst in der nächsten.

# Schritt 2: zuschauen
Drück F10. Jetzt läuft nur eine Zeile nach der anderen, und du siehst, was in deinen Variablen steht. Frag dich bei jeder Zeile: Passiert das, was ich erwarte?
Ist dein Programm lang, klick auf die Nummer der Zeile, die dich interessiert. Dort hält es dann von selbst an.

# Schritt 3: nachfragen
    print("Temperatur:", measure())
Lass dir Werte ausgeben. Meistens ist einer davon anders, als du dachtest.

# Schritt 4: kleiner machen
Setz mit Strg+# ein # vor ein paar Zeilen. Sie sind dann ausgeschaltet. Läuft der Rest, steckt der Fehler in ihnen.

# Beliebte Fallen
| Collect() | klein schreiben: collect()
| collect | Klammern vergessen: collect()
| while True | Doppelpunkt fehlt: while True:
| if x = 3: | Vergleichen mit zwei Zeichen: if x == 3:
| move("North") | ohne Anführungszeichen: move(North)

# Das Programm tut nicht, was du geändert hast?
Dann läuft noch die alte Fassung. Drück „Stopp“ und danach „Start“.
"""),
     ("7. Finding mistakes", """# Mistakes are normal
Every program has mistakes at first. Half of programming is finding them. You can't break anything here.

# Step 1: read the message
When something goes wrong, the line turns red and a message appears at the bottom. Then click “Help”: it tells you in plain words what is wrong and how to fix it.
| SyntaxError | Python does not understand the line, often : or ) is missing
| IndentationError | The indentation is not right
| NameError | This name does not exist, usually a typo
| TypeError | The command was given something it can't work with
| GameError | This is not possible in the game right now
Look at the line above as well. If a bracket is missing there, Python often only notices on the next line.

# Step 2: watch
Press F10. Now one line runs at a time and you can see what is in your variables. Ask yourself at every line: does this do what I expect?
If your program is long, click the number of the line you are interested in. It will then pause there by itself.

# Step 3: ask
    print("temperature:", measure())
Print some values. Usually one of them is different from what you thought.

# Step 4: make it smaller
Press Ctrl+/ to put a # in front of a few lines. They are switched off then. If the rest works, the mistake is in those lines.

# Popular traps
| Collect() | lower case: collect()
| collect | brackets forgotten: collect()
| while True | colon missing: while True:
| if x = 3: | comparing takes two signs: if x == 3:
| move("North") | no quotation marks: move(North)

# The program ignores your change?
Then the old version is still running. Press “Stop” and then “Start”.
""")),
    (("8. Ein Programm planen", """# Erst denken, dann tippen
Ein leeres Blatt ist für alle schwer. So kommst du trotzdem los:

# 1. Auf Deutsch aufschreiben
Schreib den Plan als Notizen in dein Skript:
    # immer wieder:
    #   einsammeln, wenn etwas da ist
    #   ein Feld weiterfahren
    #   am Rand umdrehen

# 2. Den kleinsten Teil zuerst
Bau nur einen Punkt und starte das Programm. Erst wenn er klappt, kommt der nächste dazu. Wer alles auf einmal schreibt, sucht danach an zehn Stellen gleichzeitig.
    while True:
        if can_collect():
            collect()

# 3. Den nächsten Teil dazu
    richtung = North
    while True:
        if can_collect():
            collect()
        if not move(richtung):
            if richtung == North:
                richtung = South
            else:
                richtung = North
Die Variable richtung merkt sich, wohin es gerade geht. Geht es nicht weiter, dreht die Drohne um.

# 4. Aufräumen
Wiederholt sich etwas? Mach eine Funktion daraus und gib ihr einen guten Namen.

# Eigene Dateien
Mit dem + neben main.py legst du ein neues Skript an. So kannst du etwas ausprobieren, ohne dein gutes Programm zu verändern. „Start“ führt immer die Datei aus, die du gerade siehst.
"""),
     ("8. Planning a program", """# Think first, then type
An empty page is hard for everyone. Here is how to get going anyway:

# 1. Write it down in plain words
Put your plan into your script as notes:
    # again and again:
    #   collect if there is something
    #   move on one tile
    #   turn around at the edge

# 2. The smallest part first
Build just one point and run the program. Only add the next one when it works. If you write everything at once, you end up searching in ten places at the same time.
    while True:
        if can_collect():
            collect()

# 3. Add the next part
    direction = North
    while True:
        if can_collect():
            collect()
        if not move(direction):
            if direction == North:
                direction = South
            else:
                direction = North
The variable direction remembers where you are heading. If there is no way on, the drone turns around.

# 4. Tidy up
Does something repeat? Turn it into a function and give it a good name.

# Files of your own
The + next to main.py creates a new script. That lets you try something out without changing your good program. “Start” always runs the file you are looking at.
""")),
]
