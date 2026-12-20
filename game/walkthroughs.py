"""Ausführliche Programme für das Handbuch, für alle, die es noch schneller haben wollen als in den Missionen."""
from .solutions import CLEAR, GO, NODULES

MINE = """def mine():
    spots = []
    for x in range(1, get_size()):
        for y in range(get_size()):
            if (x + y) % 2 == 0:
                spots.append((x, y))
    for turn in range(5):
        for x, y in spots[:10]:
            go(x, y)
            if look() == Thing.DRILL:
                while measure() < 60:
                    wait(0.2)
            clear()
            build(Thing.DRILL)
"""
GROW = """def grow():
    for x in range(1, get_size()):
        for y in range(get_size()):
            go(x, y)
            clear()
            if build(Thing.CRYSTAL):
                while measure() != 1:
                    tune()
    wait(5)
    collect()
"""
SOLVE = """def solve(task, data):
    if task == "sum":
        return sum(data)
    if task == "max":
        return max(data)
    if task == "reverse":
        return data[::-1]
    if task == "sort":
        return sorted(data)
    if task == "count":
        letter, text = data
        return text.count(letter)
    if task == "caesar":
        shift, text = data
        abc = "abcdefghijklmnopqrstuvwxyz"
        plain = ""
        for letter in text:
            if letter in abc:
                letter = abc[abc.index(letter) - shift]
            plain += letter
        return plain
    if task == "primes":
        result = []
        for n in range(2, data + 1):
            if all(n % d != 0 for d in range(2, n)):
                result.append(n)
        return result
    if task == "brackets":
        for turn in data:
            data = data.replace("()", "")
            data = data.replace("[]", "")
            data = data.replace("{}", "")
        return data == ""
    if task == "path":
        size = len(data)
        steps = {(0, 0): 0}
        todo = [(0, 0)]
        for x, y in todo:
            for a, b in [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]:
                if 0 <= a < size and 0 <= b < size and data[b][a] == "." and (a, b) not in steps:
                    steps[a, b] = steps[x, y] + 1
                    todo.append((a, b))
        return steps.get((size - 1, size - 1), -1)
    if task == "binary":
        return int(data, 2)
    if task == "common":
        return max(data, key=data.count)
    if task == "merge":
        result = []
        for start, end in sorted(data):
            if result and start <= result[-1][1]:
                result[-1][1] = max(result[-1][1], end)
            else:
                result.append([start, end])
        return result
    print(task, data)
"""
WRECK = """def find_wreck():
    spots = [(x, y) for x in range(get_size()) for y in range(get_size())]
    steps = sonar()
    while steps > 0:
        spots = [(x, y) for x, y in spots if abs(x - get_x()) + abs(y - get_y()) == steps]
        go(*spots[0])
        steps = sonar()
    salvage()
"""
PEARLS = """def pearls():
    for y in range(get_size()):
        row = []
        for x in range(1, get_size()):
            go(x, y)
            clear()
            if not build(Thing.MUSSEL):
                return
            size = measure()
            place = len(row)
            while place > 0 and row[place - 1] > size:
                swap(West)
                move(West)
                place -= 1
            row.insert(place, size)
        wait(6)
        collect()
"""
TEAM = """def column(x):
    go(x, 0)
    clear()
    while move(North):
        clear()

def team(task):
    crew = []
    for x in range(1, get_size()):
        number = launch(task, x)
        if number is None:
            task(x)
        else:
            crew.append(number)
    task(0)
    for number in crew:
        wait_for(number)

while True:
    team(column)
"""
WAVE = """before = get_price(Item.ORE)
rising = False
while True:
    wait(1)
    price = get_price(Item.ORE)
    if rising and price < before:
        sell(Item.ORE, count(Item.ORE) // 5)
    rising = price > before
    before = price
"""
WORK = """def make(item, amount):
    recipe = get_recipe(item)
    if recipe is None:
        return
    for part, each in recipe.items():
        missing = each * amount - count(part)
        if missing > 0:
            make(part, missing)
    craft(item, amount)

make(Item.MODULE, 1)
"""
# Kapitel (Name in missions.py) -> (deutsch, Code, englisch). {} = Stelle für den Code
WALKTHROUGHS = {
    "MOVING": ("""
# Alles auf einmal
? Ein Befehl, der jedes Gebiet abfährt
{}
Erkläre ihn dir so: Zu Feld x, y fahren, das Feld leeren, weiter zum nächsten. Warum das so geht, steht in Kapitel 10.
""", GO[1] + "\n" + CLEAR[1] + "\n" + NODULES[1].replace("range(1, ", "range(") + "\nwhile True:\n    nodules()\n", """
# All at once
? A command that covers any area
{}
Read it like this: travel to tile x, y, empty the tile, go on to the next. Chapter 10 explains why this works.
"""),
    "DRILLS": ("""
# So wird viel Erz daraus
Ein Bohrer allein bedeutet Warten. Besser: zehn Bohrer aufstellen und im Kreis abfahren. Bis du wieder beim ersten bist, ist er heiß genug.
? Zeig mir das Programm
go() steht in Kapitel 10, clear() unter „Was tun, wenn …?“.
{}
spots ist die Liste der Plätze, im Schachbrett verteilt. In der ersten Runde wird nur gebaut, in den nächsten geerntet und neu gebaut.
""", MINE, """
# Turning this into a lot of ore
A single drill means waiting. It is better to set up ten drills and do the rounds. By the time you are back at the first one, it is hot enough.
? Show me the program
go() is in chapter 10, clear() is under “What if …?”.
{}
spots is the list of places, spread out like a chessboard. The first round only builds, the next ones harvest and build again.
"""),
    "CRYSTALS": ("""
# Schritt für Schritt
1. Fahr jedes Feld ab und mach es frei.
2. Bau einen Kristall und stell ihn gleich auf Frequenz 1.
3. Warte am Ende 5 Sekunden, damit auch der letzte reif ist.
4. Ein einziges collect() erntet alles.
? Zeig mir das Programm
go() steht in Kapitel 10, clear() unter „Was tun, wenn …?“.
{}
Es braucht je Feld 2 Knollen und 4 Erz. Sorge vorher für Vorrat.
""", GROW, """
# Step by step
1. Visit every tile and clear it.
2. Build a crystal and set it to frequency 1 right away.
3. At the end wait for 5 seconds so that the last one is ripe, too.
4. A single collect() harvests everything.
? Show me the program
go() is in chapter 10, clear() is under “What if …?”.
{}
It needs 2 nodules and 4 ore per tile. Stock up beforehand.
"""),
    "SONAR": ("""
# Weg 1: wärmer, kälter
Fahr in eine Richtung, solange die Zahl kleiner wird. Wird sie größer, geh einen Schritt zurück und nimm die nächste Richtung. Das klappt immer und ist leicht zu verstehen. Die Lösung zur Mission „Finde Wracks schneller“ macht es so.

# Weg 2: ausschließen
Schneller ist es, alle Felder zu streichen, die nicht zur Messung passen. Kapitel 13 erklärt die Idee.
? Zeig mir das Programm
go() steht in Kapitel 10.
{}
Nach jeder Messung bleiben nur wenige Felder übrig. Die Drohne fährt zum ersten davon und misst dort neu.
""", WRECK, """
# Way 1: warmer, colder
Move in one direction as long as the number gets smaller. If it gets bigger, take a step back and try the next direction. This always works and is easy to understand. The solution to the mission “Find wrecks faster” does it this way.

# Way 2: ruling out
It is faster to cross out all tiles that don't fit the reading. Chapter 13 explains the idea.
? Show me the program
go() is in chapter 10.
{}
After each reading only a few tiles are left. The drone goes to the first of them and measures again there.
"""),
    "FLEET": ("""
# Arbeit aufteilen
Am einfachsten ist es, wenn alle Drohnen dasselbe tun, jede in ihrer eigenen Spalte. Danach warten alle aufeinander, und es geht von vorne los.
? Zeig mir das Programm
go() steht in Kapitel 10, clear() unter „Was tun, wenn …?“.
{}
crew merkt sich die Nummern der Drohnen. Sind schon alle unterwegs, antwortet launch() mit None, dann macht die erste Drohne diese Spalte selbst. Schreibst du in team() etwas anderes hinein, zum Beispiel ein Programm für Kristalle, arbeiten sofort alle daran.

# Gemeinsame Variablen
Alle Drohnen sehen dieselben Listen und Dictionaries. So können sie sich Nachrichten hinterlassen: Eine schreibt in eine Liste, wo sie war, und die anderen lesen es.
""", TEAM, """
# Sharing the work
The easiest way is for all drones to do the same job, each in its own column. Then they wait for each other and start again.
? Show me the program
go() is in chapter 10, clear() is under “What if …?”.
{}
crew remembers the numbers of the drones. If all of them are already out, launch() answers None, and the first drone does this column itself. If you pass something else to team(), a program for crystals for example, all of them work on that straight away.

# Shared variables
All drones see the same lists and dictionaries. That way they can leave messages: one writes into a list where it has been, and the others read it.
"""),
    "MUSSELS": ("""
# Schritt für Schritt
Am schnellsten sortierst du gleich beim Bauen: Jede neue Muschel wandert so lange nach links, bis die linke Nachbarin nicht mehr größer ist. Wie beim Einsortieren von Spielkarten.
? Zeig mir das Programm
go() steht in Kapitel 10, clear() unter „Was tun, wenn …?“. Die einfachere, langsamere Art steht in der Lösung zur Mission „Sortiere eine Muschelreihe“.
{}
row merkt sich die Größen. So muss die Drohne nicht jedes Mal nachmessen.
""", PEARLS, """
# Step by step
Sorting while you build is the fastest way: every new mussel moves left until the one to its left is no longer bigger. Like sorting a hand of cards.
? Show me the program
go() is in chapter 10, clear() is under “What if …?”. The simpler, slower way is in the solution to the mission “Sort a row of mussels”.
{}
row remembers the sizes. That way the drone does not have to measure every time.
"""),
    "MARKET": ("""
# Antworten
? Wie erkenne ich den höchsten Punkt?
Merk dir den vorigen Preis. Ist er eben noch gestiegen und fällt jetzt, war das der Gipfel. // teilt ohne Rest, hier wird also ein Fünftel verkauft.
{}
? Wie lang ist eine Welle?
Je nach Ware zwischen 50 und 120 Sekunden. Motoren und Module haben die längsten.
? Welche Ware lohnt sich?
Im Durchschnitt bringen: Knollen 0,02, Erz 0,01, Kristalle 0,002, Daten 0,3, Perlen 0,5, Relikte 1, Legierung und Panzerglas 6, Schaltkreise 7, Motoren 40 und Module 160 Münzen. Liegt der Preis darüber, verkaufe. Wechsle zwischen mehreren Waren ab, dann erholen sich die Preise.
""", WAVE, """
# Answers
? How do I recognise the top?
Remember the previous price. If it was rising just now and is falling, that was the peak. // divides without a remainder, so this sells a fifth.
{}
? How long is a wave?
Between 50 and 120 seconds, depending on the good. Engines and modules have the longest.
? Which good is worth it?
On average you get: nodules 0.02, ore 0.01, crystals 0.002, data 0.3, pearls 0.5, relics 1, alloy and glass 6, circuits 7, engines 40 and modules 160 coins. If the price is above that, sell. Take turns between several goods, then the prices recover.
"""),
    "WORKSHOP": ("""
# Schritt für Schritt
? Zeig mir das Programm
{}
Für jedes Teil, das fehlt, ruft sich make() selbst auf. Bei Rohstoffen gibt es keinen Bauplan, dort hört es auf. Warum das klappt, steht in Kapitel 11. Fehlt ein Rohstoff, gibt craft() False zurück, und du musst ihn erst sammeln.
? Was brauche ich für ein Modul?
Alles zusammen: 1 Motor, 3 Legierungen, 3 Panzerglas und 50 Münzen. Mit dem Motor sind das 850 Erz, 500 Knollen, 6.000 Kristalle, 30 Daten und 20 Perlen.
""", WORK, """
# Step by step
? Show me the program
{}
For every part that is missing, make() calls itself. Raw materials have no recipe, so that is where it ends. Chapter 11 explains why this works. If a raw material is missing, craft() returns False, and you have to gather it first.
? What do I need for one module?
All in all: 1 engine, 3 alloys, 3 glass and 50 coins. Including the engine this makes 850 ore, 500 nodules, 6,000 crystals, 30 data and 20 pearls.
"""),
}


def walkthrough(chapter, english):
    german_text, code, english_text = WALKTHROUGHS[chapter]
    return (english_text if english else german_text).replace("{}", "".join(
        f"    {line}".rstrip() + "\n" for line in code.rstrip().split("\n")).rstrip("\n"))
