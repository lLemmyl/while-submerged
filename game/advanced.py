"""Zweiter Teil des Python-Kurses und die Lösungen der Funkrätsel.

Jedes Kapitel: (Titel, Text) als Paar (deutsch, englisch). Format wie in docs.py.
Die Beispiele werden von den Tests wirklich ausgeführt. Steht hinter print(...) ein Kommentar,
muss er genau der Ausgabe entsprechen.
"""

CHAPTERS = [
    (("9. Mit Text arbeiten", """# Ein Text ist eine Kette von Zeichen
Jedes Zeichen hat eine Nummer. Gezählt wird ab 0, genau wie bei Listen.
    wort = "koralle"
    print(wort[0])     # k
    print(wort[-1])    # e
    print(len(wort))   # 7
Das Wort hat 7 Zeichen, sie haben die Nummern 0 bis 6. Mit -1 bekommst du immer das letzte.

# Ein Stück herausschneiden
    wort = "koralle"
    print(wort[0:3])    # kor
    print(wort[3:])     # alle
    print(wort[::-1])   # ellarok
Vor dem Doppelpunkt steht, wo es losgeht. Dahinter steht, wo Schluss ist, und dieses Zeichen gehört nicht mehr dazu. [::-1] bedeutet: alles, aber rückwärts. Bei Listen geht das genauso.

# Fragen an einen Text
    text = "tiefe see"
    print("see" in text)      # True
    print(text.count("e"))    # 4
    print(text.index("f"))    # 3
in fragt, ob etwas vorkommt. count() zählt, wie oft. index() sagt, an welcher Stelle es zum ersten Mal steht. Der Punkt bedeutet: Frag genau diesen Text.

# Text verändern
    text = "a-b-c"
    print(text.replace("-", ""))    # abc
    print(text.upper())             # A-B-C
Das Original bleibt dabei, wie es war. Willst du das Ergebnis behalten, leg es wieder in eine Variable: text = text.replace("-", "")

# Zerlegen und zusammenkleben
    namen = "erz,daten,perle".split(",")
    print(namen[1])           # daten
    print(" + ".join(namen))  # erz + daten + perle
split() macht aus einem Text eine Liste. join() macht aus einer Liste wieder einen Text. Davor steht, was dazwischen soll.

# Zeichen für Zeichen
    neu = ""
    for zeichen in "abc":
        neu += zeichen * 2
    print(neu)   # aabbcc
Das ist das wichtigste Muster: mit einem leeren Text anfangen und in jeder Runde etwas anhängen.

# Werte in einen Text einsetzen
    menge = 12
    print(f"Ich habe {menge} Knollen")   # Ich habe 12 Knollen
Das f vor dem Anführungszeichen erlaubt geschweifte Klammern. Was darin steht, rechnet Python aus.

# Text ist keine Zahl
"5" ist ein Text, 5 ist eine Zahl. Mit int() und str() wandelst du um:
    print(int("5") + 1)   # 6
    print(str(5) + "1")   # 51
"""), ("9. Working with text", """# Text is a chain of characters
Every character has a number. Counting starts at 0, just like in lists.
    word = "current"
    print(word[0])     # c
    print(word[-1])    # t
    print(len(word))   # 7
The word has 7 characters, numbered 0 to 6. -1 always gets you the last one.

# Cutting out a piece
    word = "current"
    print(word[0:4])    # curr
    print(word[4:])     # ent
    print(word[::-1])   # tnerruc
Before the colon you say where to start. After it you say where to stop, and that character is no longer included. [::-1] means: everything, but backwards. Lists work the same way.

# Asking a text questions
    text = "deep sea"
    print("sea" in text)      # True
    print(text.count("e"))    # 3
    print(text.index("p"))    # 3
in asks whether something occurs. count() counts how often. index() tells you the place where it first appears. The dot means: ask this particular text.

# Changing text
    text = "a-b-c"
    print(text.replace("-", ""))    # abc
    print(text.upper())             # A-B-C
The original stays as it was. If you want to keep the result, put it into a variable again: text = text.replace("-", "")

# Taking apart and gluing together
    names = "ore,data,pearl".split(",")
    print(names[1])           # data
    print(" + ".join(names))  # ore + data + pearl
split() turns a text into a list. join() turns a list back into a text. What should go in between stands in front.

# Character by character
    new = ""
    for letter in "abc":
        new += letter * 2
    print(new)   # aabbcc
This is the most important pattern: start with an empty text and add something in every round.

# Putting values into a text
    amount = 12
    print(f"I have {amount} nodules")   # I have 12 nodules
The f in front of the quotation mark allows curly brackets. Python works out whatever is inside them.

# Text is not a number
"5" is text, 5 is a number. int() and str() convert between them:
    print(int("5") + 1)   # 6
    print(str(5) + "1")   # 51
""")),
    (("10. Jedes Feld erreichen", """# Eine Schleife in der Schleife
Dein Gebiet hat Spalten (x) und Zeilen (y). Um jedes Feld zu treffen, brauchst du zwei Schleifen:
    for x in range(2):
        for y in range(3):
            print(x, y)
Die innere Schleife läuft bei jeder Runde der äußeren einmal ganz durch. Ausgegeben wird also: 0 0, 0 1, 0 2 und danach 1 0, 1 1, 1 2.
Stell dir eine Uhr vor: Der große Zeiger läuft einmal ganz herum, dann rückt der kleine ein Stück weiter.

# Zu einem bestimmten Feld fahren
Diesen Befehl wirst du ständig brauchen:
    def go(x, y):
        while get_x() < x:
            move(East)
        while get_x() > x:
            move(West)
        while get_y() < y:
            move(North)
        while get_y() > y:
            move(South)
„Solange ich zu weit links bin, fahr nach rechts“, und so weiter. Steht die Drohne schon richtig, passiert nichts.

# Das ganze Gebiet
    for x in range(get_size()):
        for y in range(get_size()):
            go(x, y)
            collect()

# Schneller: in Schlangenlinien
Nach jeder Spalte fährt die Drohne sonst leer zurück nach unten. Besser geht es abwechselnd hoch und runter:
    for x in range(get_size()):
        zeilen = list(range(get_size()))
        if x % 2 == 1:
            zeilen.reverse()
        for y in zeilen:
            go(x, y)
            collect()
x % 2 == 1 stimmt bei 1, 3, 5 und so weiter. In diesen Spalten wird die Reihenfolge umgedreht.

# Muster mit %
% ist der Rest beim Teilen. Damit baust du Muster:
    print([n % 2 for n in range(6)])   # [0, 1, 0, 1, 0, 1]
    print([n % 3 for n in range(6)])   # [0, 1, 2, 0, 1, 2]
Ein Schachbrett bekommst du, wenn du Spalte und Zeile zusammenzählst: (x + y) % 2 == 0 stimmt auf jedem zweiten Feld, und keine zwei davon liegen direkt nebeneinander.

# continue: diese Runde überspringen
    for x in range(4):
        if x == 2:
            continue
        print(x)
Ausgegeben wird 0, 1 und 3. continue springt sofort zur nächsten Runde. break dagegen beendet die Schleife ganz, aber nur die innerste, in der es steht.

# pass: hier ist absichtlich nichts
    while move(South):
        pass
Nach einem Doppelpunkt muss etwas stehen. pass heißt: Hier gibt es nichts zu tun. Das Fahren passiert schon in der ersten Zeile.
"""), ("10. Reaching every tile", """# A loop inside a loop
Your area has columns (x) and rows (y). To visit every tile you need two loops:
    for x in range(2):
        for y in range(3):
            print(x, y)
The inner loop runs through completely for each round of the outer one. So you will see: 0 0, 0 1, 0 2 and then 1 0, 1 1, 1 2.
Think of a clock: the long hand goes all the way round, then the short one moves on a little.

# Travelling to a particular tile
You will need this command all the time:
    def go(x, y):
        while get_x() < x:
            move(East)
        while get_x() > x:
            move(West)
        while get_y() < y:
            move(North)
        while get_y() > y:
            move(South)
“As long as I am too far left, move right”, and so on. If the drone is already in the right place, nothing happens.

# The whole area
    for x in range(get_size()):
        for y in range(get_size()):
            go(x, y)
            collect()

# Faster: in a zigzag
Otherwise the drone travels back down empty after each column. Going up and down in turns is better:
    for x in range(get_size()):
        rows = list(range(get_size()))
        if x % 2 == 1:
            rows.reverse()
        for y in rows:
            go(x, y)
            collect()
x % 2 == 1 is true for 1, 3, 5 and so on. In those columns the order is reversed.

# Patterns with %
% is the remainder of a division. It lets you build patterns:
    print([n % 2 for n in range(6)])   # [0, 1, 0, 1, 0, 1]
    print([n % 3 for n in range(6)])   # [0, 1, 2, 0, 1, 2]
You get a chessboard by adding column and row: (x + y) % 2 == 0 is true on every second tile, and no two of them are direct neighbours.

# continue: skip this round
    for x in range(4):
        if x == 2:
            continue
        print(x)
This prints 0, 1 and 3. continue jumps straight to the next round. break, on the other hand, ends the loop completely, but only the innermost one it is in.

# pass: nothing here on purpose
    while move(South):
        pass
Something has to follow a colon. pass means: there is nothing to do here. The moving already happens in the first line.
""")),
    (("11. Mehr über Funktionen", """# Variablen in einer Funktion
Was du in einer Funktion anlegst, gibt es nur dort. Wie in einem eigenen Zimmer: Von außen sieht man es nicht.
    def rechne():
        ergebnis = 5
        return ergebnis

    print(rechne())   # 5
ergebnis selbst kennt der Rest des Programms nicht. Deshalb gibst du den Wert mit return heraus.

# Eine Variable von außen verändern
Lesen darf eine Funktion Variablen von außen einfach so. Zum Verändern muss sie das ansagen, mit global:
    runden = 0

    def fertig():
        global runden
        runden += 1

    fertig()
    fertig()
    print(runden)   # 2
Ohne die Zeile mit global bekämst du einen UnboundLocalError. Listen und Dictionaries sind eine Ausnahme: Etwas anhängen oder eintragen geht auch ohne global.

# Angaben mit Vorgabe
    def pflanze(menge=5):
        return menge * 2

    print(pflanze(3))   # 6
    print(pflanze())    # 10
Gibst du nichts an, gilt die Vorgabe.

# Mehrere Antworten auf einmal
    def position():
        return get_x(), get_y()

    x, y = position()
Die zweite Antwort landet in der zweiten Variable.
Andersherum geht es auch. Ein Stern vor einer Liste oder einem Tupel packt es in einzelne Angaben aus:
    def plus(a, b):
        return a + b

    paar = (3, 4)
    print(plus(*paar))   # 7

# Eine Funktion weitergeben
Ohne Klammern ist eine Funktion ein Wert wie jeder andere. Du kannst sie in eine Variable legen oder einem anderen Befehl geben. launch(tour) macht genau das.
    def zweimal(befehl):
        befehl()
        befehl()

    zweimal(collect)

# lambda: eine Funktion in einer Zeile
    doppelt = lambda n: n * 2
    print(doppelt(4))   # 8
Das ist dasselbe wie def doppelt(n): return n * 2. Man braucht es nie unbedingt. Es ist praktisch, wenn ein anderer Befehl nur kurz eine kleine Funktion haben will.

# Eine Funktion, die sich selbst aufruft
Manche Aufgaben bestehen aus kleineren Aufgaben derselben Art. Dann darf eine Funktion sich selbst benutzen. Das heißt Rekursion.
    def summe(zahlen):
        if len(zahlen) == 0:
            return 0
        return zahlen[0] + summe(zahlen[1:])

    print(summe([4, 2, 1]))   # 7
Lies es so: „Die Summe ist die erste Zahl plus die Summe der restlichen.“
Das Wichtigste ist der Schluss: Bei einer leeren Liste kommt 0, ohne neuen Aufruf. Ohne so ein Ende hört die Funktion nie auf.
Im Spiel brauchst du das für die Werkstatt: Um ein Teil zu bauen, baust du erst seine Teile.
"""), ("11. More about functions", """# Variables inside a function
Whatever you create inside a function only exists there. It is like a room of its own: you can't look in from outside.
    def work_out():
        result = 5
        return result

    print(work_out())   # 5
The rest of the program does not know result itself. That is why you hand the value out with return.

# Changing a variable from outside
A function may simply read variables from outside. To change one it has to say so, using global:
    rounds = 0

    def done():
        global rounds
        rounds += 1

    done()
    done()
    print(rounds)   # 2
Without the line with global you would get an UnboundLocalError. Lists and dictionaries are an exception: adding something to them works without global.

# Values with a default
    def plant(amount=5):
        return amount * 2

    print(plant(3))   # 6
    print(plant())    # 10
If you leave it out, the default is used.

# Several answers at once
    def position():
        return get_x(), get_y()

    x, y = position()
The second answer ends up in the second variable.
It also works the other way round. A star in front of a list or tuple unpacks it into separate values:
    def plus(a, b):
        return a + b

    pair = (3, 4)
    print(plus(*pair))   # 7

# Passing a function on
Without brackets a function is a value like any other. You can put it into a variable or give it to another command. launch(tour) does exactly that.
    def twice(command):
        command()
        command()

    twice(collect)

# lambda: a function in one line
    double = lambda n: n * 2
    print(double(4))   # 8
This is the same as def double(n): return n * 2. You never really need it. It is handy when another command just wants a small function.

# A function that calls itself
Some tasks are made of smaller tasks of the same kind. Then a function may use itself. This is called recursion.
    def total(numbers):
        if len(numbers) == 0:
            return 0
        return numbers[0] + total(numbers[1:])

    print(total([4, 2, 1]))   # 7
Read it like this: “The total is the first number plus the total of the rest.”
The most important part is the end: an empty list gives 0, without another call. Without such an end the function never stops.
In the game you need this for the workshop: to build a part, you first build its parts.
""")),
    (("12. Mehr über Listen", """# Eine Liste in einer Zeile bauen
So kennst du es schon:
    zahlen = [3, 8, 5]
    doppelt = []
    for n in zahlen:
        doppelt.append(n * 2)
Dafür gibt es eine Kurzform, die „List Comprehension“:
    doppelt = [n * 2 for n in zahlen]
    print(doppelt)   # [6, 16, 10]
Lies sie von hinten: „Für jedes n in zahlen nimm n mal 2.“ Du musst sie nicht benutzen. Die lange Form ist genauso richtig.

# Nur manche Werte behalten
    zahlen = [3, 8, 5, 12]
    print([n for n in zahlen if n > 4])   # [8, 5, 12]
„Nimm jedes n, aber nur, wenn es größer als 4 ist.“ So filterst du zum Beispiel die Felder heraus, auf denen das Wrack noch liegen kann.

# all() und any()
    print(all(n > 2 for n in [3, 8, 5]))   # True
    print(any(n > 7 for n in [3, 8, 5]))   # True
all() fragt, ob es für alle stimmt. any() fragt, ob es für mindestens einen stimmt.

# Eine Liste verändern
    reihe = [4, 9]
    reihe.insert(1, 7)     # an Stelle 1 einfügen
    print(reihe)   # [4, 7, 9]
    reihe.pop()            # den letzten Wert herausnehmen
    reihe[0] = 5           # an Stelle 0 ersetzen
    print(reihe)   # [5, 7]

# Den besten Wert finden
max() und min() nehmen auch einen Maßstab entgegen. Er heißt key und ist eine Funktion:
    vorrat = {"Erz": 50, "Daten": 3, "Perlen": 20}
    print(min(vorrat, key=vorrat.get))   # Daten
„Such den kleinsten, aber vergleiche nicht die Namen, sondern das, was vorrat.get dazu sagt.“ So findest du, woran es am meisten fehlt.

# Nach einem Maßstab sortieren
    waren = [("Erz", 5), ("Perle", 2)]
    print(sorted(waren, key=lambda ware: ware[1]))   # [('Perle', 2), ('Erz', 5)]
Sortiert wird hier nach dem zweiten Wert jedes Paars.

# Mengen: jeder Wert nur einmal
    besucht = set()
    besucht.add((0, 0))
    besucht.add((0, 0))
    print(len(besucht))          # 1
    print((0, 1) in besucht)     # False
Eine Menge (set) vergisst doppelte Werte und weiß blitzschnell, ob etwas schon drin ist. Ideal, um sich zu merken, wo du schon warst.

# Zählen lassen
    from collections import Counter
    zaehler = Counter([1, 4, 1, 2, 1])
    print(zaehler[1])                  # 3
    print(zaehler.most_common(1))      # [(1, 3)]
Counter zählt, wie oft jeder Wert vorkommt. most_common(1) nennt den häufigsten: die 1, und zwar dreimal. Damit findest du auch heraus, welche Kristallfrequenz du am wenigsten umstellen musst.

# Mit Nummer durchgehen: enumerate()
    for nummer, ware in enumerate(["Erz", "Daten"], start=1):
        print(nummer, ware)
Du bekommst in jeder Runde die Nummer und den Wert. Ohne start=1 wird ab 0 gezählt.

# Zwei Listen zugleich: zip()
    mengen = [2, 3]
    preise = [10, 1]
    print(sum(m * p for m, p in zip(mengen, preise)))   # 23
zip() gibt dir immer das Paar, das in beiden Listen an derselben Stelle steht.

# Runden: round()
    print(round(11 / 3, 2))   # 3.67
    print(round(11 / 3))      # 4
Die zweite Zahl sagt, wie viele Stellen hinter dem Komma bleiben. Liegt der Wert genau in der Mitte, nimmt Python die gerade Zahl: Aus 2.5 wird 2.
"""), ("12. More about lists", """# Building a list in one line
You already know this way:
    numbers = [3, 8, 5]
    doubled = []
    for n in numbers:
        doubled.append(n * 2)
There is a short form for it, called a “list comprehension”:
    doubled = [n * 2 for n in numbers]
    print(doubled)   # [6, 16, 10]
Read it from the back: “For every n in numbers take n times 2.” You don't have to use it. The long form is just as right.

# Keeping only some values
    numbers = [3, 8, 5, 12]
    print([n for n in numbers if n > 4])   # [8, 5, 12]
“Take every n, but only if it is bigger than 4.” You can use this to filter out the tiles where the wreck may still be, for example.

# all() and any()
    print(all(n > 2 for n in [3, 8, 5]))   # True
    print(any(n > 7 for n in [3, 8, 5]))   # True
all() asks whether it is true for all of them. any() asks whether it is true for at least one.

# Changing a list
    row = [4, 9]
    row.insert(1, 7)     # insert at place 1
    print(row)   # [4, 7, 9]
    row.pop()            # take out the last value
    row[0] = 5           # replace at place 0
    print(row)   # [5, 7]

# Finding the best value
max() and min() also accept a yardstick. It is called key and is a function:
    stock = {"ore": 50, "data": 3, "pearls": 20}
    print(min(stock, key=stock.get))   # data
“Find the smallest, but don't compare the names, compare what stock.get says about them.” This is how you find out what you are most short of.

# Sorting by a yardstick
    goods = [("ore", 5), ("pearl", 2)]
    print(sorted(goods, key=lambda item: item[1]))   # [('pearl', 2), ('ore', 5)]
This sorts by the second value of each pair.

# Sets: every value only once
    visited = set()
    visited.add((0, 0))
    visited.add((0, 0))
    print(len(visited))          # 1
    print((0, 1) in visited)     # False
A set forgets duplicates and knows in a flash whether something is already in it. Ideal for remembering where you have been.

# Counting
    from collections import Counter
    counter = Counter([1, 4, 1, 2, 1])
    print(counter[1])                  # 3
    print(counter.most_common(1))      # [(1, 3)]
Counter counts how often every value occurs. most_common(1) names the most frequent: the 1, three times. This also tells you which crystal frequency needs the least retuning.

# Going through with numbers: enumerate()
    for number, item in enumerate(["ore", "data"], start=1):
        print(number, item)
In every round you get the number and the value. Without start=1 it counts from 0.

# Two lists at once: zip()
    amounts = [2, 3]
    prices = [10, 1]
    print(sum(a * p for a, p in zip(amounts, prices)))   # 23
zip() always gives you the pair that is at the same place in both lists.

# Rounding: round()
    print(round(11 / 3, 2))   # 3.67
    print(round(11 / 3))      # 4
The second number says how many decimal places remain. If the value is exactly in the middle, Python takes the even number: 2.5 becomes 2.
""")),
    (("13. Suchen und Sortieren", """# Den kleinsten Wert selbst suchen
    zahlen = [7, 3, 9]
    beste = zahlen[0]
    for n in zahlen:
        if n < beste:
            beste = n
    print(beste)   # 3
Das Muster hilft überall: Merk dir den besten Wert bisher und tausch ihn aus, sobald ein besserer kommt.

# Ausschließen, was nicht sein kann
Beim Wrack weißt du nach jeder Messung nur die Entfernung. Schreib alle Felder auf und streich, was nicht dazu passt:
    felder = [(x, y) for x in range(5) for y in range(5)]
    felder = [(x, y) for x, y in felder if abs(x - 0) + abs(y - 0) == 2]
    print(felder)   # [(0, 2), (1, 1), (2, 0)]
Gemessen wurde bei 0, 0 die Entfernung 2. Von 25 Feldern bleiben 3 übrig. Noch eine Messung von woanders, und meistens ist nur noch eins da.
abs() macht aus einer Minuszahl eine Pluszahl: Der Abstand von 1 zu 4 ist 3, egal in welche Richtung.

# Sortieren durch Tauschen
    reihe = [5, 2, 4, 1]
    getauscht = True
    while getauscht:
        getauscht = False
        for i in range(len(reihe) - 1):
            if reihe[i] > reihe[i + 1]:
                reihe[i], reihe[i + 1] = reihe[i + 1], reihe[i]
                getauscht = True
    print(reihe)   # [1, 2, 4, 5]
Immer zwei Nachbarn ansehen und tauschen, wenn sie falsch herum stehen. Solange in einer Runde etwas getauscht wurde, kommt noch eine. Das heißt Bubblesort.

# Sortieren durch Einfügen
Schneller geht es wie bei Spielkarten auf der Hand: Nimm die nächste Karte und schieb sie nach links, bis sie passt.
    reihe = []
    for neu in [5, 2, 4, 1]:
        platz = len(reihe)
        while platz > 0 and reihe[platz - 1] > neu:
            platz -= 1
        reihe.insert(platz, neu)
    print(reihe)   # [1, 2, 4, 5]
Bei Muscheln wird aus jedem Schritt nach links ein swap(West) und ein move(West).

# Den kürzesten Weg finden
Stell dir vor, du gießt Wasser auf den Start. Es breitet sich Feld für Feld aus. Wo es nach 1 Sekunde ankommt, sind es 1 Schritt, danach 2 und so weiter.
    karte = ["..#",
             "#..",
             "#.."]
    schritte = {(0, 0): 0}
    offen = [(0, 0)]
    for x, y in offen:
        for a, b in [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]:
            frei = 0 <= a < 3 and 0 <= b < 3 and karte[b][a] == "."
            if frei and (a, b) not in schritte:
                schritte[a, b] = schritte[x, y] + 1
                offen.append((a, b))
    print(schritte[2, 2])   # 4
schritte merkt sich für jedes erreichte Feld, wie weit es weg ist. offen ist die Liste der Felder, deren Nachbarn noch drankommen. Sie wächst, während die Schleife sie durchgeht.
Das heißt Breitensuche. Navis arbeiten nach einem ähnlichen Prinzip.
"""), ("13. Searching and sorting", """# Finding the smallest value yourself
    numbers = [7, 3, 9]
    best = numbers[0]
    for n in numbers:
        if n < best:
            best = n
    print(best)   # 3
This pattern helps everywhere: remember the best value so far and replace it as soon as a better one comes along.

# Ruling out what can't be
With the wreck, each reading only tells you the distance. Write down all tiles and cross out whatever does not fit:
    tiles = [(x, y) for x in range(5) for y in range(5)]
    tiles = [(x, y) for x, y in tiles if abs(x - 0) + abs(y - 0) == 2]
    print(tiles)   # [(0, 2), (1, 1), (2, 0)]
At 0, 0 the reading was 2. Of 25 tiles, 3 are left. One more reading from somewhere else, and usually only one remains.
abs() turns a negative number into a positive one: the distance between 1 and 4 is 3, no matter in which direction.

# Sorting by swapping
    row = [5, 2, 4, 1]
    swapped = True
    while swapped:
        swapped = False
        for i in range(len(row) - 1):
            if row[i] > row[i + 1]:
                row[i], row[i + 1] = row[i + 1], row[i]
                swapped = True
    print(row)   # [1, 2, 4, 5]
Always look at two neighbours and swap them if they are the wrong way round. As long as something was swapped in a round, there will be another one. This is called bubble sort.

# Sorting by inserting
It is faster the way you sort playing cards in your hand: take the next card and move it to the left until it fits.
    row = []
    for new in [5, 2, 4, 1]:
        place = len(row)
        while place > 0 and row[place - 1] > new:
            place -= 1
        row.insert(place, new)
    print(row)   # [1, 2, 4, 5]
With mussels, every step to the left becomes a swap(West) and a move(West).

# Finding the shortest path
Imagine pouring water on the start. It spreads tile by tile. Where it arrives after 1 second, it is 1 step, then 2 and so on.
    grid = ["..#",
            "#..",
            "#.."]
    steps = {(0, 0): 0}
    todo = [(0, 0)]
    for x, y in todo:
        for a, b in [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]:
            free = 0 <= a < 3 and 0 <= b < 3 and grid[b][a] == "."
            if free and (a, b) not in steps:
                steps[a, b] = steps[x, y] + 1
                todo.append((a, b))
    print(steps[2, 2])   # 4
steps remembers how far away every tile is that was reached. todo is the list of tiles whose neighbours are still to come. It grows while the loop walks through it.
This is called breadth-first search. Navigation systems work in a similar way.
""")),
    (("14. Fehler abfangen, Dateien, Klassen", """# try und except: Plan B
Normalerweise beendet ein Fehler dein Programm. Mit try sagst du: Versuch es, und wenn es schiefgeht, mach etwas anderes.
    try:
        zahl = int("abc")
    except ValueError:
        zahl = 0
    print(zahl)   # 0
Hinter except steht, welche Art von Fehler du erwartest. Schreib nie einfach nur except: ohne Namen, sonst übersiehst du auch Tippfehler.
Im Spiel heißt der passende Fehler GameError. Er kommt zum Beispiel, wenn du einen Befehl noch nicht gekauft hast.

# Mehrere Dateien
Wird ein Programm lang, verteil es. Leg mit dem + neben main.py eine Datei an, zum Beispiel fahren.py, und schreib deine Funktionen hinein. In main.py holst du sie dir:
    from fahren import go
    go(2, 2)
Oder du nimmst alles und schreibst den Dateinamen davor:
    import fahren
    fahren.go(2, 2)
Die Endung .py lässt du weg.

# Vorsicht beim Importieren
Beim import läuft die ganze Datei einmal durch. Steht dort unten eine Endlosschleife, kommt dein Hauptprogramm nie dran. In eine Datei zum Importieren gehören deshalb nur Funktionen.
Soll die Datei auch allein startbar sein? Dann pack den Start unter diese Zeile. Er läuft nur, wenn du genau diese Datei startest:
    if __name__ == "__main__":
        print("direkt gestartet")

# Was Python mitbringt
Python hat viele fertige Werkzeugkisten. Auch sie holst du mit import:
    import math
    import random
    print(math.ceil(2.1))   # 3
    print(random.choice([7, 7, 7]))   # 7
math.ceil() rundet auf. random.choice() zieht etwas aus einer Liste. Nützlich sind auch collections (Zählen, Warteschlangen) und itertools (Kombinationen).

# Klassen: eigene Bauteile
Eine Klasse fasst Werte und Funktionen zusammen, die zusammengehören. Sie ist ein Bauplan, nach dem du beliebig viele Dinge anlegen kannst:
    class Lager:
        def __init__(self, platz):
            self.platz = platz

        def voll(self, menge):
            return menge >= self.platz

    erz = Lager(100)
    print(erz.voll(120))   # True
__init__ läuft beim Anlegen. self ist das Lager, um das es gerade geht. Beim Aufrufen lässt du es weg.
Jedes Lager merkt sich seine eigenen Werte. Das lohnt sich, sobald du mehrere gleiche Dinge hast, die sich etwas merken müssen, etwa Spielfiguren oder Konten.

# Selbst einen Fehler melden: raise
    def teile(menge, leute):
        if leute == 0:
            raise ValueError("Es ist niemand da.")
        return menge / leute

    try:
        teile(6, 0)
    except ValueError as fehler:
        print(fehler)   # Es ist niemand da.
raise bricht ab und sagt, was falsch war. Das ist besser, als still mit einem falschen Ergebnis weiterzurechnen.
"""), ("14. Catching errors, files, classes", """# try and except: plan B
Normally an error ends your program. With try you say: give it a go, and if it goes wrong, do something else.
    try:
        number = int("abc")
    except ValueError:
        number = 0
    print(number)   # 0
After except you name the kind of error you expect. Never write just except: without a name, or you will miss typos as well.
In the game the matching error is called GameError. You get it, for example, when you have not bought a command yet.

# Several files
When a program gets long, split it up. Use the + next to main.py to create a file, travel.py for example, and write your functions in it. In main.py you fetch them:
    from travel import go
    go(2, 2)
Or you take everything and put the file name in front:
    import travel
    travel.go(2, 2)
Leave out the ending .py.

# Careful when importing
import runs the whole file once. If there is an endless loop at the bottom, your main program never gets its turn. So a file for importing should only contain functions.
Should the file also work on its own? Then put the start below this line. It only runs if you start exactly this file:
    if __name__ == "__main__":
        print("started directly")

# What Python brings along
Python has many ready-made toolboxes. You fetch them with import as well:
    import math
    import random
    print(math.ceil(2.1))   # 3
    print(random.choice([7, 7, 7]))   # 7
math.ceil() rounds up. random.choice() draws something from a list. collections (counting, queues) and itertools (combinations) are useful, too.

# Classes: building blocks of your own
A class bundles values and functions that belong together. It is a blueprint from which you can create as many things as you like:
    class Store:
        def __init__(self, room):
            self.room = room

        def full(self, amount):
            return amount >= self.room

    ore = Store(100)
    print(ore.full(120))   # True
__init__ runs when one is created. self is the store in question. You leave it out when calling.
Every store remembers its own values. This pays off as soon as you have several things of the same kind that need to remember something, such as characters in a game or accounts.

# Reporting an error yourself: raise
    def share(amount, people):
        if people == 0:
            raise ValueError("Nobody is here.")
        return amount / people

    try:
        share(6, 0)
    except ValueError as error:
        print(error)   # Nobody is here.
raise stops and says what was wrong. That is better than silently carrying on with a wrong result.
""")),
    (("15. Wie geht es nach dem Spiel weiter?", """# Fragen stellen mit input()
    name = input("Wie heißt du? ")
    print(f"Hallo {name}!")
input() hält das Programm an, bis jemand etwas tippt und Enter drückt. Im Spiel erscheint dafür ein Feld unter der Ausgabe.
Die Antwort ist immer ein Text. Für Zahlen brauchst du int() oder float():
    alter = int(input("Wie alt bist du? "))
    print(alter + 1)   # 13

# So lange fragen, bis es passt
Menschen vertippen sich. Dieses Muster fragt so lange nach, bis wirklich eine Zahl kommt:
    def frag_zahl(frage):
        while True:
            try:
                return int(input(frage))
            except ValueError:
                print("Bitte nur Ziffern.")

    print(frag_zahl("Wie viele? "))   # 5

# Dateien schreiben und lesen
    with open("logbuch.txt", "w") as datei:
        datei.write("Montag\\n")
        datei.write("Dienstag\\n")

    with open("logbuch.txt") as datei:
        for zeile in datei:
            print(zeile.strip())
"w" fängt die Datei neu an, "a" hängt hinten etwas an, ohne Angabe wird gelesen. \\n beginnt eine neue Zeile. .strip() schneidet Leerzeichen und Zeilenenden am Rand ab.
    with open("logbuch.txt") as datei:
        print(len(datei.readlines()))   # 2

# Tabellen und Listen speichern
In eine Datei passt nur Text. Das Modul json macht aus Tabellen und Listen einen Text und wieder zurück:
    import json
    stand = {"name": "Ada", "punkte": [3, 5]}
    with open("stand.json", "w") as datei:
        json.dump(stand, datei)

    with open("stand.json") as datei:
        geladen = json.load(datei)
    print(geladen["punkte"])   # [3, 5]
Viele Programme und Internetdienste tauschen ihre Daten genau so aus.

# Datum und Uhrzeit
    from datetime import date
    start = date(2025, 3, 1)
    ende = date(2025, 3, 15)
    print((ende - start).days)   # 14
date.today() ist der heutige Tag. Damit zählst du zum Beispiel die Tage bis zu den Ferien.

# Python auf deinem Computer
Das Spiel bringt sein eigenes Python mit. Für eigene Programme holst du dir Python kostenlos von python.org. Unter Windows setzt du beim Installieren den Haken bei „Add python.exe to PATH“.
Zum Schreiben reicht am Anfang IDLE, das ist gleich mit dabei. Viele benutzen später Visual Studio Code, ebenfalls kostenlos. Dort brauchst du noch die Erweiterung „Python“.

# Dein erstes Programm ohne das Spiel
Leg eine Datei an, zum Beispiel raten.py. In IDLE startest du sie mit F5, in Visual Studio Code mit dem Dreieck oben rechts.
Dein Zahlenraten aus dem Spiel läuft dort genauso. Nur die Befehle der Drohne, etwa collect() und move(), gibt es dort nicht.
Abtippen musst du nichts: „Programm mitnehmen“ im Menü oben rechts speichert deine Programme als fertige Datei.

# Werkzeuge aus dem Internet: pip
Außer den mitgelieferten Modulen gibt es sehr viele weitere, die andere gebaut haben. Mit pip holst du sie auf deinen Computer. Das tippst du nicht in Python, sondern in das Terminal, zum Beispiel pip install pygame-ce. Danach geht in deinem Programm import pygame. Achte genau auf den Namen: Unter ähnlich klingenden Namen verstecken sich manchmal Schadprogramme. Im Spiel selbst gibt es diese Module nicht.

# Ideen für eigene Projekte
| Zum Warmwerden | Vokabeltrainer, Würfelspiel, Galgenmännchen, Einkaufsliste in einer Datei
| Etwas größer | Haushaltsbuch, Quiz mit Bestenliste, Geheimschrift für Freunde
| Mit pip | kleine Spiele mit pygame-ce, Diagramme mit matplotlib, Webseiten mit flask
Such dir etwas aus, das du selbst gern hättest. Fang mit der kleinsten Fassung an, die schon etwas kann, und bau sie Stück für Stück aus.

# Wenn du nicht weiterkommst
| Fehlermeldung | Die letzte Zeile zuerst lesen und, falls nötig, genau so in eine Suchmaschine tippen.
| docs.python.org | Das offizielle Nachschlagewerk, auf Englisch.
| print() | Zeigt dir, was wirklich in einer Variable steht.
| Pause machen | Erstaunlich oft fällt einem die Lösung dabei ein.
Niemand kann alles auswendig. Nachschlagen gehört zum Programmieren dazu.

# Was du für später aufheben kannst
Es gibt in Python noch mehr: Klassen, die auf anderen aufbauen (Vererbung), Dekoratoren, Generatoren mit yield, async. Für eigene Programme brauchst du das lange nicht. Wenn es so weit ist, erkennst du es daran, dass dir etwas fehlt.
"""), ("15. What comes after the game?", """# Asking questions with input()
    name = input("What is your name? ")
    print(f"Hello {name}!")
input() stops the program until somebody types something and presses Enter. In the game a field for it appears below the output.
The answer is always text. For numbers you need int() or float():
    age = int(input("How old are you? "))
    print(age + 1)   # 13

# Asking until it fits
People make typing mistakes. This pattern keeps asking until it really gets a number:
    def ask_number(question):
        while True:
            try:
                return int(input(question))
            except ValueError:
                print("Digits only, please.")

    print(ask_number("How many? "))   # 5

# Writing and reading files
    with open("logbook.txt", "w") as file:
        file.write("Monday\\n")
        file.write("Tuesday\\n")

    with open("logbook.txt") as file:
        for line in file:
            print(line.strip())
"w" starts the file afresh, "a" adds something at the end, with nothing given it reads. \\n starts a new line. .strip() cuts off spaces and line ends at the edges.
    with open("logbook.txt") as file:
        print(len(file.readlines()))   # 2

# Saving tables and lists
Only text fits into a file. The module json turns tables and lists into text and back again:
    import json
    state = {"name": "Ada", "points": [3, 5]}
    with open("state.json", "w") as file:
        json.dump(state, file)

    with open("state.json") as file:
        loaded = json.load(file)
    print(loaded["points"])   # [3, 5]
Many programs and internet services exchange their data in exactly this way.

# Date and time
    from datetime import date
    start = date(2025, 3, 1)
    end = date(2025, 3, 15)
    print((end - start).days)   # 14
date.today() is the current day. You can use it to count the days until the holidays, for example.

# Python on your computer
The game brings its own Python. For your own programs you can get Python for free from python.org. On Windows, tick “Add python.exe to PATH” when installing.
IDLE, which comes with it, is enough for writing at first. Later many people use Visual Studio Code, which is free as well. There you also need the extension “Python”.

# Your first program without the game
Create a file, guess.py for example. In IDLE you run it with F5, in Visual Studio Code with the triangle at the top right.
Your guessing game runs there just the same. Only the commands of the drone, such as collect() and move(), don't exist there.
There is no need to type it again: “Take a program with you” in the menu at the top right saves your programs as a finished file.

# Tools from the internet: pip
Besides the modules that come with Python there are very many more that other people have built. pip fetches them to your computer. You don't type this in Python but in the terminal, for example pip install pygame-ce. After that, import pygame works in your program. Mind the exact name: malware sometimes hides behind names that sound similar. These modules are not available in the game itself.

# Ideas for your own projects
| To warm up | vocabulary trainer, dice game, hangman, shopping list in a file
| A little bigger | household budget, quiz with high scores, secret writing for friends
| With pip | small games with pygame-ce, charts with matplotlib, websites with flask
Pick something you would like to have yourself. Start with the smallest version that can already do something and extend it piece by piece.

# When you are stuck
| Error message | Read the last line first and, if necessary, type it into a search engine exactly as it is.
| docs.python.org | The official reference.
| print() | Shows you what is really in a variable.
| Take a break | Surprisingly often the solution comes to you then.
Nobody knows everything by heart. Looking things up is part of programming.

# What you can save for later
There is more in Python: classes that build on other classes (inheritance), decorators, generators with yield, async. You won't need that for your own programs for a long time. When the time comes, you will notice that something is missing.
""")),
]

# Die Funktionen heißen solve_ und der Name des Rätsels. Die Tests prüfen damit jede Lösung.
SIGNALS = (("Funkrätsel lösen", """# So gehst du an jedes Rätsel heran
Es gibt 12 Arten. Lies erst, was verlangt ist, und rechne ein Beispiel von Hand. Dann schreib es als Code. Die Lösungen sind zugeklappt, damit du es selbst versuchen kannst.
Ist eine Antwort falsch, verlierst du nichts. Die Boje schickt nach einer Pause ein neues Rätsel.

# Das Gerüst
    def loese(aufgabe, daten):
        if aufgabe == "sum":
            return sum(daten)
        print("Kenne ich noch nicht:", aufgabe, daten)
Für jede Aufgabe kommt ein weiteres if dazu. Auf dem Feld der Boje benutzt du es so:
    signal = receive()
    if signal is not None:
        aufgabe, daten = signal
        send(loese(aufgabe, daten))

# Stufe 1
sum, max und reverse kann Python schon von selbst.
? Lösungen zu sum, max und reverse
    def solve_sum(daten):
        return sum(daten)

    def solve_max(daten):
        return max(daten)

    def solve_reverse(daten):
        return daten[::-1]

# Stufe 2: sort
Aus [4, 1, 3] wird [1, 3, 4].
? Lösung zu sort
    def solve_sort(daten):
        return sorted(daten)

# Stufe 2: count
Du bekommst einen Buchstaben und einen Text, zum Beispiel ["e", "tiefe see"]. Wie oft kommt er vor? Hier 4-mal.
? Lösung zu count
    def solve_count(daten):
        buchstabe, text = daten
        return text.count(buchstabe)

# Stufe 2: caesar
Eine Geheimschrift. Jeder Buchstabe wurde im Alphabet um n Stellen weitergeschoben. Bei [2, "gtb"] heißt das: g war vorher e, t war r, b war z. Ergebnis: „erz“.
So geht es von Hand: Schreib das Alphabet auf, such den Buchstaben und geh n Stellen zurück. Kommst du vorne an, geht es hinten bei z weiter.
? Lösung zu caesar
    def solve_caesar(daten):
        n, text = daten
        abc = "abcdefghijklmnopqrstuvwxyz"
        klar = ""
        for zeichen in text:
            if zeichen in abc:
                stelle = abc.index(zeichen)
                klar += abc[stelle - n]
            else:
                klar += zeichen
        return klar
abc.index() sucht die Stelle im Alphabet. Wird stelle - n kleiner als 0, zählt Python von hinten, also kommt nach a wieder z. Leerzeichen und Umlaute stehen nicht in abc und bleiben deshalb gleich.

# Stufe 3: primes
Eine Primzahl lässt sich nur durch 1 und sich selbst teilen: 2, 3, 5, 7, 11. Gesucht sind alle bis zur Zahl n.
Idee: Probier für jede Zahl alle kleineren aus. Bleibt beim Teilen irgendwo kein Rest, ist es keine Primzahl.
? Lösung zu primes
    def solve_primes(n):
        ergebnis = []
        for zahl in range(2, n + 1):
            prim = True
            for teiler in range(2, zahl):
                if zahl % teiler == 0:
                    prim = False
            if prim:
                ergebnis.append(zahl)
        return ergebnis
zahl % teiler ist der Rest. Ist er 0, geht die Teilung auf. n + 1, weil range() vor der letzten Zahl aufhört.

# Stufe 3: brackets
Passt zu jeder Klammer, die aufgeht, eine, die zugeht? "([])" stimmt, "([)]" nicht.
Idee: Ein Paar wie () ist fertig und kann weg. Streich so lange Paare, bis keins mehr da ist. War alles richtig, bleibt nichts übrig.
? Lösung zu brackets
    def solve_brackets(text):
        for runde in range(len(text)):
            text = text.replace("()", "")
            text = text.replace("[]", "")
            text = text.replace("{}", "")
        return text == ""

# Stufe 3: path
Du bekommst eine Karte als Liste von Texten. Ein Punkt ist frei, # ist Fels. Gesucht ist die Zahl der Schritte von oben links nach unten rechts. Gibt es keinen Weg, ist die Antwort -1.
Wie das geht, steht genau in Kapitel 13 unter „Den kürzesten Weg finden“.
? Lösung zu path
    def solve_path(karte):
        n = len(karte)
        schritte = {(0, 0): 0}
        offen = [(0, 0)]
        for x, y in offen:
            for a, b in [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]:
                frei = 0 <= a < n and 0 <= b < n and karte[b][a] == "."
                if frei and (a, b) not in schritte:
                    schritte[a, b] = schritte[x, y] + 1
                    offen.append((a, b))
        return schritte.get((n - 1, n - 1), -1)
get() schlägt das Ziel nach. Wurde es nie erreicht, kommt -1.

# Stufe 4: binary
Computer schreiben Zahlen nur mit 0 und 1. Jede Stelle ist doppelt so viel wert wie die rechts daneben: 1, 2, 4, 8. "101" ist also 4 + 1 = 5.
? Lösung zu binary
    def solve_binary(text):
        return int(text, 2)
Von Hand ginge es auch: mit 0 anfangen, für jedes Zeichen verdoppeln und das Zeichen dazuzählen.

# Stufe 4: common
Welche Zahl kommt am häufigsten vor? Bei [3, 7, 3, 1] ist es die 3.
? Lösung zu common
    def solve_common(zahlen):
        return max(zahlen, key=zahlen.count)
„Nimm die größte, aber vergleiche danach, wie oft sie vorkommt.“ Mehr dazu in Kapitel 12.

# Stufe 4: merge
Bereiche, die sich überlappen oder berühren, sollen zu einem werden. Aus [[5, 9], [1, 3], [8, 12]] wird [[1, 3], [5, 12]].
Idee: Sortier sie nach dem Anfang. Dann musst du jeden nur noch mit dem letzten im Ergebnis vergleichen. Fängt er an, bevor der letzte aufhört, verlänger den letzten. Sonst beginnt ein neuer.
? Lösung zu merge
    def solve_merge(bereiche):
        ergebnis = []
        for anfang, ende in sorted(bereiche):
            if ergebnis and anfang <= ergebnis[-1][1]:
                ergebnis[-1][1] = max(ergebnis[-1][1], ende)
            else:
                ergebnis.append([anfang, ende])
        return ergebnis
ergebnis[-1] ist der letzte Bereich, [1] davon sein Ende. „if ergebnis“ prüft, ob überhaupt schon einer drin ist.
"""), ("Solving radio puzzles", """# How to tackle any puzzle
There are 12 kinds. First read what is asked and work out an example by hand. Then write it as code. The solutions are folded away so that you can try it yourself.
You lose nothing if an answer is wrong. The buoy sends a new puzzle after a pause.

# The framework
    def solve(task, data):
        if task == "sum":
            return sum(data)
        print("I don't know this yet:", task, data)
Every task adds another if. On the buoy's tile you use it like this:
    signal = receive()
    if signal is not None:
        task, data = signal
        send(solve(task, data))

# Level 1
Python can already do sum, max and reverse by itself.
? Solutions for sum, max and reverse
    def solve_sum(data):
        return sum(data)

    def solve_max(data):
        return max(data)

    def solve_reverse(data):
        return data[::-1]

# Level 2: sort
[4, 1, 3] becomes [1, 3, 4].
? Solution for sort
    def solve_sort(data):
        return sorted(data)

# Level 2: count
You get a letter and a text, for example ["e", "deep sea"]. How often does it occur? Here it is 3 times.
? Solution for count
    def solve_count(data):
        letter, text = data
        return text.count(letter)

# Level 2: caesar
A secret code. Every letter was moved n places further in the alphabet. With [2, "qtg"] this means: q used to be o, t was r, g was e. The result is “ore”.
By hand you would write down the alphabet, look up the letter and go back n places. If you reach the front, carry on at the back with z.
? Solution for caesar
    def solve_caesar(data):
        n, text = data
        abc = "abcdefghijklmnopqrstuvwxyz"
        plain = ""
        for letter in text:
            if letter in abc:
                place = abc.index(letter)
                plain += abc[place - n]
            else:
                plain += letter
        return plain
abc.index() finds the place in the alphabet. If place - n drops below 0, Python counts from the back, so z comes before a. Spaces are not in abc and therefore stay the same.

# Level 3: primes
A prime can only be divided by 1 and itself: 2, 3, 5, 7, 11. You are looking for all of them up to the number n.
Idea: for every number, try all smaller ones. If any of them divides it without a remainder, it is not a prime.
? Solution for primes
    def solve_primes(n):
        result = []
        for number in range(2, n + 1):
            prime = True
            for divisor in range(2, number):
                if number % divisor == 0:
                    prime = False
            if prime:
                result.append(number)
        return result
number % divisor is the remainder. If it is 0, the division works out evenly. n + 1 because range() stops before the last number.

# Level 3: brackets
Does every opening bracket have a matching closing one? "([])" is right, "([)]" is not.
Idea: a pair like () is finished and can go. Keep crossing out pairs until there are none left. If everything was right, nothing remains.
? Solution for brackets
    def solve_brackets(text):
        for turn in range(len(text)):
            text = text.replace("()", "")
            text = text.replace("[]", "")
            text = text.replace("{}", "")
        return text == ""

# Level 3: path
You get a map as a list of texts. A dot is free, # is rock. You are looking for the number of steps from top left to bottom right. If there is no way, the answer is -1.
Chapter 13 explains exactly how this works, under “Finding the shortest path”.
? Solution for path
    def solve_path(grid):
        n = len(grid)
        steps = {(0, 0): 0}
        todo = [(0, 0)]
        for x, y in todo:
            for a, b in [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]:
                free = 0 <= a < n and 0 <= b < n and grid[b][a] == "."
                if free and (a, b) not in steps:
                    steps[a, b] = steps[x, y] + 1
                    todo.append((a, b))
        return steps.get((n - 1, n - 1), -1)
get() looks up the goal. If it was never reached, you get -1.

# Level 4: binary
Computers write numbers using only 0 and 1. Every place is worth twice as much as the one to its right: 1, 2, 4, 8. So "101" is 4 + 1 = 5.
? Solution for binary
    def solve_binary(text):
        return int(text, 2)
You could also do it by hand: start with 0, and for every character double it and add the character.

# Level 4: common
Which number occurs most often? In [3, 7, 3, 1] it is the 3.
? Solution for common
    def solve_common(numbers):
        return max(numbers, key=numbers.count)
“Take the biggest, but compare by how often it occurs.” There is more about this in chapter 12.

# Level 4: merge
Ranges that overlap or touch should become one. [[5, 9], [1, 3], [8, 12]] becomes [[1, 3], [5, 12]].
Idea: sort them by where they start. Then you only have to compare each one with the last one in the result. If it starts before the last one ends, extend the last one. Otherwise a new one begins.
? Solution for merge
    def solve_merge(ranges):
        result = []
        for start, end in sorted(ranges):
            if result and start <= result[-1][1]:
                result[-1][1] = max(result[-1][1], end)
            else:
                result.append([start, end])
        return result
result[-1] is the last range, and [1] of that is its end. “if result” checks whether there is one in it at all.
"""))
