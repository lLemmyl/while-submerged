"""Die großen Lösungen der Missionen. Ein Programm, das von Mission zu Mission wächst.

Nur mit dem, was die Missionen bis dahin erklärt haben (prüft StepTests). Schnellere Fassungen für Fortgeschrittene
stehen in walkthroughs.py. Jeder Baustein: (Name, Code, (kurz deutsch, englisch), [(Zeile, deutsch, englisch), ...]).
Beim ersten Mal erklärt die Hilfe ihn Zeile für Zeile, danach nur noch in einem Satz (siehe _build).
"""
import re

from . import lang

GO = ("go", """def go(x, y):
    while get_x() < x:
        move(East)
    while get_x() > x:
        move(West)
    while get_y() < y:
        move(North)
    while get_y() > y:
        move(South)
""", ("Fährt zu Feld (x, y).", "Travels to tile (x, y)."), [
    ("def go(x, y):", "Ein eigener Befehl mit zwei Angaben: go(2, 3) fährt in Spalte 2, Zeile 3.",
     "A command of your own with two values: go(2, 3) travels to column 2, row 3."),
    ("while get_x() < x:", "Solange die Drohne zu weit links ist: nach rechts fahren.",
     "As long as the drone is too far left: move right."),
    ("while get_x() > x:", "Solange sie zu weit rechts ist: nach links. Stimmt es schon, passiert gar nichts.",
     "As long as it is too far right: move left. If it already fits, nothing happens."),
    ("while get_y() < y:", "Dasselbe für oben und unten.", "The same for up and down.")])

CLEAR = ("clear", """def clear():
    if not collect():
        remove()
""", ("Macht das Feld frei.", "Clears the tile."), [
    ("def clear():", "Macht das Feld unter der Drohne frei, egal was darauf steht.",
     "Clears the tile below the drone, whatever stands on it."),
    ("if not collect():", "Erst einsammeln. Hat das nicht geklappt?", "Collect first. Did that not work?"),
    ("remove()", "Dann abbauen, was im Weg steht.", "Then take down whatever is in the way.")])

NODULES = ("nodules", """def nodules():
    for x in range(1, get_size()):
        for y in range(get_size()):
            go(x, y)
            clear()
""", ("Fährt alle Felder ab und sammelt Knollen.", "Visits all tiles and collects nodules."), [
    ("def nodules():", "Holt Knollen: fährt einmal über alle Felder.", "Gets nodules: visits every tile once."),
    ("for x in range(1, get_size()):", "Alle Spalten ab 1. Spalte 0 bleibt frei, dort stehen später die Funkbojen.",
     "All columns from 1 on. Column 0 stays free, that is where the radio buoys will stand."),
    ("for y in range(get_size()):", "In jeder Spalte alle Zeilen. Das ist eine Schleife in der Schleife.",
     "All rows of each column. This is a loop inside a loop.")])

DRILL = ("drill", """def drill():
    if look() == Thing.DRILL:
        while measure() < 60:
            wait(0.2)
    clear()
    build(Thing.DRILL)
""", ("Leert einen Bohrer und baut den nächsten.", "Empties a drill and builds the next one."), [
    ("def drill():", "Kümmert sich um ein einziges Feld.", "Takes care of a single tile."),
    ("if look() == Thing.DRILL:", "Steht hier schon ein Bohrer? Dann warten, bis er heiß genug ist.",
     "Is there already a drill? Then wait until it is hot enough."),
    ("clear()", "Ernten (oder beim ersten Mal: Platz machen).", "Harvest (or, the first time: make room)."),
    ("build(Thing.DRILL)", "Gleich den nächsten Bohrer aufstellen.", "Set up the next drill right away.")])

MINE = ("mine", """def mine():
    for x in range(1, 5):
        for y in range(5):
            if (x + y) % 2 == 0:
                go(x, y)
                drill()
""", ("Holt Erz mit 10 Bohrern.", "Gets ore with 10 drills."), [
    ("def mine():", "Eine Runde um 10 Bohrer. Bis die Drohne wiederkommt, sind sie heiß.",
     "One round past 10 drills. By the time the drone returns, they are hot."),
    ("for x in range(1, 5):", "4 Spalten mit je 5 Zeilen, das sind 20 Felder.", "4 columns with 5 rows each, that is 20 tiles."),
    ("if (x + y) % 2 == 0:", "Davon nur jedes zweite, wie auf einem Schachbrett. So heizen sich die Bohrer nicht gegenseitig auf.",
     "Only every second one, like on a chessboard. That way the drills don't heat each other up.")])

PLANT = ("plant", """def plant():
    clear()
    if build(Thing.CRYSTAL):
        while measure() != 1:
            tune()
""", ("Baut einen Kristall mit Frequenz 1.", "Builds a crystal on frequency 1."), [
    ("def plant():", "Platz machen, bauen, einstellen. Alles für ein einziges Feld.", "Make room, build, set. All for a single tile."),
    ("if build(Thing.CRYSTAL):", "Nur wenn das Bauen klappt, wird auch eingestellt.", "Only set it if building worked."),
    ("while measure() != 1:", "Weiterschalten, bis die Frequenz 1 ist.", "Keep switching until the frequency is 1.")])

GROW = ("grow", """def grow():
    for x in range(1, get_size()):
        for y in range(get_size()):
            go(x, y)
            plant()
    wait(5)
    collect()
""", ("Züchtet ein Feld voller Kristalle auf Frequenz 1.", "Grows an area full of crystals on frequency 1."), [
    ("def grow():", "Züchtet eine große Kristallgruppe.", "Grows one large group of crystals."),
    ("wait(5)", "Die zuletzt gebauten müssen noch wachsen.", "The last ones still have to grow."),
    ("collect()", "Ein einziges collect() erntet alle zusammen.", "A single collect() harvests all of them.")])

DECODE = ("decode", """def decode(shift, text):
    abc = "abcdefghijklmnopqrstuvwxyz"
    plain = ""
    for letter in text:
        if letter in abc:
            plain = plain + abc[abc.index(letter) - shift]
        else:
            plain = plain + letter
    return plain
""", ("Entschlüsselt einen Geheimtext.", "Decodes a secret text."), [
    ("def decode(shift, text):", "shift sagt, um wie viele Stellen jeder Buchstabe verschoben wurde.",
     "shift says by how many places every letter was moved."),
    ('plain = ""', "Ein leerer Text. Hier wächst das Ergebnis Buchstabe für Buchstabe.", "An empty text. The result grows here, letter by letter."),
    ("if letter in abc:", "Nur Buchstaben werden verschoben, Leerzeichen bleiben, wie sie sind.", "Only letters are moved, spaces stay as they are."),
    ("plain = plain + abc[abc.index(letter) - shift]", "Die Stelle im Alphabet suchen, zurückzählen, den Buchstaben dort nehmen und anhängen.",
     "Find the place in the alphabet, count back, take the letter there and attach it."),
    ("return plain", "Erst ganz am Ende, wenn alle Buchstaben dran waren.", "Only at the very end, when all letters have had their turn.")])

PRIMES = ("primes", """def is_prime(number):
    for other in range(2, number):
        if number % other == 0:
            return False
    return True

def primes(last):
    found = []
    for number in range(2, last + 1):
        if is_prime(number):
            found.append(number)
    return found
""", ("Findet alle Primzahlen.", "Finds all primes."), [
    ("def is_prime(number):", "Beantwortet die kleine Frage: Ist diese eine Zahl eine Primzahl?", "Answers the small question: is this one number a prime?"),
    ("return False", "Eine andere Zahl teilt sie ohne Rest. Dann steht die Antwort fest.", "Another number divides it without a remainder. Then the answer is clear."),
    ("return True", "Keine hat gepasst, also ist es eine Primzahl.", "None of them fit, so it is a prime."),
    ("def primes(last):", "Und das ist die große Frage: alle Primzahlen bis last.", "And this is the big question: all primes up to last."),
    ("for number in range(2, last + 1):", "last + 1, weil range vor der letzten Zahl aufhört.", "last + 1, because range stops before the last number."),
    ("found.append(number)", "Passt sie, kommt sie in die Liste.", "If it fits, it goes into the list.")])

PAIRS = ("pairs", """def pairs(text):
    for turn in range(len(text)):
        text = text.replace("()", "")
        text = text.replace("[]", "")
        text = text.replace("{}", "")
    return text == ""
""", ("Prüft, ob alle Klammern zusammenpassen.", "Checks whether all brackets match."), [
    ("def pairs(text):", "Streicht fertige Klammerpaare, immer wieder.", "Crosses out finished pairs of brackets, again and again."),
    ("for turn in range(len(text)):", "So viele Runden, wie der Text Zeichen hat. Das reicht auf jeden Fall.", "As many rounds as the text has characters. That is always enough."),
    ('text = text.replace("()", "")', "Das Paar wird durch nichts ersetzt, verschwindet also.", "The pair is replaced by nothing, so it disappears."),
    ('return text == ""', "Ist nichts mehr übrig? Die Antwort ist True oder False.", "Is nothing left? The answer is True or False.")])

TASKS = [
    ([("sum", "sum(data)"), ("max", "max(data)"), ("reverse", "data[::-1]")], [
        ('if task == "sum":', "return gibt die Antwort zurück und beendet den Befehl. Deshalb reicht hier überall ein einfaches if.",
         "return hands back the answer and ends the command. That is why a simple if is enough everywhere.")]),
    ([("sort", "sorted(data)"), ("count", "data[1].count(data[0])"), ("caesar", "decode(data[0], data[1])")], [
        ('if task == "count":', "Hier kommen zwei Dinge an: erst ein Buchstabe, dann ein Text.", "Two things arrive here: first a letter, then a text."),
        ('if task == "caesar":', "Auch hier zwei Dinge: die Verschiebung und der Geheimtext.", "Two things here as well: the shift and the secret text.")]),
    ([("primes", "primes(data)")], [('if task == "primes":', "Die Arbeit macht dein eigener Befehl.", "Your own command does the work.")]),
    ([("brackets", "pairs(data)")], [('if task == "brackets":', "Genauso hier.", "The same here.")]),
]


def solve(stages):
    tasks = [task for group, _ in TASKS[:stages] for task in group]
    code = "def solve(task, data):\n" + "".join(f'    if task == "{name}":\n        return {answer}\n' for name, answer in tasks)
    return ("solve", code, ("Kennt die Antworten auf die Funkrätsel.", "Knows the answers to the radio puzzles."), [
        ("def solve(task, data):", "Bekommt ein Rätsel und gibt die Antwort zurück. Kennt es das Rätsel nicht, kommt None heraus, und die "
         "Boje schickt einfach ein anderes.",
         "Takes a puzzle and returns the answer. If it does not know the puzzle, you get None, and the buoy simply sends another one."),
        *(note for _, notes in TASKS[:stages] for note in notes)])


ANSWER = ("answer", """def answer():
    signal = receive()
    if signal is None:
        wait(0.5)
    else:
        task, data = signal
        send(solve(task, data))
""", ("Löst das Rätsel der Boje unter der Drohne.", "Solves the puzzle of the buoy below the drone."), [
    ("def answer():", "Kümmert sich um eine einzige Boje.", "Takes care of a single buoy."),
    ("if signal is None:", "Noch kein Signal da? Kurz warten.", "No signal yet? Wait a moment."),
    ("send(solve(task, data))", "Erst ausrechnen lassen, dann abschicken.", "Work out the answer first, then send it.")])

SIGNALS = ("signals", """def signals():
    for y in range(get_size()):
        go(0, y)
        if look() != Thing.BEACON:
            clear()
            build(Thing.BEACON)
        answer()
""", ("Fährt die Bojen in Spalte 0 ab und löst ihre Rätsel.", "Visits the buoys in column 0 and solves their puzzles."), [
    ("def signals():", "Fährt einmal alle Bojen in Spalte 0 ab.", "Visits all buoys in column 0 once."),
    ("if look() != Thing.BEACON:", "Steht hier noch keine Boje? Dann eine bauen.", "No buoy here yet? Then build one."),
    ("answer()", "Und das Rätsel dieser Boje lösen.", "And solve the puzzle of this buoy.")])

SEARCH = ("search", """def search(there, back):
    before = sonar()
    while move(there):
        if sonar() > before:
            move(back)
            return
        before = sonar()
""", ("Fährt in eine Richtung, solange es wärmer wird.", "Travels in one direction as long as it gets warmer."), [
    ("def search(there, back):", "Zwei Angaben: wohin es geht und wie es zurück geht.", "Two values: where to go and how to get back."),
    ("while move(there):", "Immer weiter, höchstens bis zum Rand.", "Keep going, up to the edge at most."),
    ("if sonar() > before:", "Kälter geworden? Einen Schritt zurück und aufhören.", "Has it become colder? Take one step back and stop."),
    ("before = sonar()", "Sonst die neue Entfernung merken und weiterfahren.", "Otherwise remember the new distance and travel on.")])

WRECK = ("find_wreck", """def find_wreck():
    search(North, South)
    search(South, North)
    search(East, West)
    search(West, East)
    salvage()
""", ("Findet ein Wrack und birgt das Relikt.", "Finds a wreck and recovers the relic."), [
    ("def find_wreck():", "Probiert alle vier Richtungen nacheinander.", "Tries all four directions one after the other."),
    ("search(East, West)", "Oben und unten stimmt schon. Jetzt noch rechts und links.", "Up and down is already right. Now right and left."),
    ("salvage()", "Näher geht es nicht: Die Drohne steht genau über dem Wrack.", "It can't get any closer: the drone is right above the wreck.")])

SORT = ("sort_round", """def sort_round():
    biggest = measure()
    while move(East):
        if measure() < biggest:
            swap(West)
        else:
            biggest = measure()
""", ("Geht eine Muschelreihe einmal durch und tauscht, was falsch liegt.", "Goes through a row of mussels once and swaps what is out of order."), [
    ("def sort_round():", "Ein Durchgang von links nach rechts.", "One pass from left to right."),
    ("if measure() < biggest:", "Ist diese hier kleiner als die größte bisher? Dann tauschen. Die größte wandert so mit nach rechts.",
     "Is this one smaller than the biggest so far? Then swap. That way the biggest one moves along to the right."),
    ("biggest = measure()", "Sonst ist das hier die neue größte.", "Otherwise this one is the new biggest.")])

PEARLS = ("pearls", """def pearls():
    for x in range(1, get_size()):
        go(x, 0)
        clear()
        build(Thing.MUSSEL)
    for turn in range(get_size()):
        go(1, 0)
        sort_round()
    wait(6)
    collect()
""", ("Baut eine Muschelreihe, sortiert und erntet sie.", "Builds a row of mussels, sorts and harvests it."), [
    ("def pearls():", "Erst die ganze Reihe bauen.", "First build the whole row."),
    ("for turn in range(get_size()):", "Dann so viele Durchgänge, wie das Gebiet breit ist. Danach ist sicher alles sortiert.",
     "Then as many passes as the area is wide. After that everything is sure to be sorted."),
    ("wait(6)", "Wartet, bis alle reif sind. Dann erntet collect() alles auf einmal.",
     "Waits until all of them are ripe. Then collect() harvests everything at once.")])


def coins(*goods):
    lines = "".join(f"    (Item.{name}, {price}, {amount}),\n" for name, price, amount in goods)
    return ("coins", f"""GOODS = [
{lines}]

def coins():
    for item, price, amount in GOODS:
        get(item, amount)
        if get_price(item) > price:
            sell(item, amount)
    wait(1)
""", ("Verkauft, was gerade teuer ist.", "Sells whatever is expensive right now."), [
        ("GOODS = [", "Was verkauft wird: Ware, ab welchem Preis und wie viel auf einmal.", "What gets sold: the item, from which price on, and how much at once."),
        ("def coins():", "Geht alle Waren durch.", "Goes through all items."),
        ("get(item, amount)", "Sorgt dafür, dass so viel davon da ist.", "Makes sure that there is that much of it."),
        ("if get_price(item) > price:", "Liegt der Preis über dem Durchschnitt? Dann verkaufen.", "Is the price above average? Then sell.")])


MAKE = ("make", """def make(item):
    for part, amount in get_recipe(item).items():
        get(part, amount)
    craft(item, 1)
""", ("Baut ein Teil und holt vorher alles, was dafür fehlt.", "Builds a part and first gets everything that is missing."), [
    ("def make(item):", "Baut ein Stück von item.", "Builds one piece of item."),
    ("for part, amount in get_recipe(item).items():", "Geht den Bauplan durch: welches Teil und wie viele davon.",
     "Goes through the recipe: which part and how many of it."),
    ("get(part, amount)", "Besorgt das Teil. Muss es selbst erst gebaut werden, ruft get() wieder make() auf.",
     "Gets the part. If that has to be built first, get() calls make() again.")])


def get(*kinds, usual=("NODULE", "ORE", "CRYSTAL", "DATA")):
    branches = [("NODULE", "nodules()", ()), ("ORE", "mine()", (("NODULE", 100),)),
                ("CRYSTAL", "grow()", (("NODULE", 250), ("ORE", 500))),
                ("DATA", "signals()", (("CRYSTAL", 600), ("ORE", 800))),
                ("RELIC", "find_wreck()", ()), ("PEARL", "pearls()", (("CRYSTAL", 12000), ("NODULE", 600))), ("COIN", "coins()", ())]
    code, word = "def get(item, amount):\n    while count(item) < amount:\n", "if"
    for name, action, before in branches:
        if name in kinds or name in usual:
            code += f"        {word} item == Item.{name}:\n" + "".join(f"            get(Item.{n}, {a})\n" for n, a in before) + f"            {action}\n"
            word = "elif"
    if "MAKE" in kinds:
        code += "        else:\n            make(item)\n"
    return ("get", code, ("Besorgt so viel von item, bis amount da ist.", "Gets item until there is amount of it."), [
        ("def get(item, amount):", "Das Herzstück: besorgt einen beliebigen Rohstoff, bis genug davon da ist.",
         "The heart of it all: gets any resource until there is enough."),
        ("if item == Item.NODULE:", "Für jeden Rohstoff der passende Befehl.", "The right command for every resource."),
        ("get(Item.NODULE, 100)", "Bohrer kosten Knollen. Also ruft sich get() selbst auf und holt die zuerst.",
         "Drills cost nodules. So get() calls itself and gets those first."),
        *([("make(item)", "Alles andere wird gebaut.", "Everything else is built.")] if "MAKE" in kinds else [])])


def plan(*steps):
    lines = "".join(f"    (Upgrade.{name}, {level}),\n" for name, level in steps)
    return ("PLAN", f"""PLAN = [
{lines}]

for upgrade, level in PLAN:
    while get_level(upgrade) < level:
        for item, amount in get_cost(upgrade).items():
            get(item, amount)
        unlock(upgrade)
""", ("Der Einkaufszettel: Upgrade und gewünschte Stufe.", "The shopping list: upgrade and desired level."), [
        ("PLAN = [", "Der Einkaufszettel: welches Upgrade bis zu welcher Stufe. Was du schon hast, wird übersprungen.",
         "The shopping list: which upgrade up to which level. Whatever you already have is skipped."),
        ("while get_level(upgrade) < level:", "Solange die Stufe noch nicht erreicht ist.", "As long as the level has not been reached."),
        ("for item, amount in get_cost(upgrade).items():", "Fragt die Kosten ab und besorgt alles der Reihe nach.",
         "Asks for the cost and gets everything one after the other."),
        ("unlock(upgrade)", "Kaufen. Hat unterwegs etwas nicht gereicht, geht es noch eine Runde weiter.",
         "Buy. If something ran short along the way, it simply goes another round.")])


def manager(target, crystals, last, *extras, spare=None):
    """Hauptprogramm, das in jeder Runde nachsieht, was am nötigsten fehlt. spare: erst ab so viel Erz kaufen."""
    ore = 400 if last == "signals()" else 500
    code = f"""while True:
    if count(Item.NODULE) < 100:
        nodules()
    elif count(Item.ORE) < {ore}:
        mine()
    elif count(Item.CRYSTAL) < {crystals}:
        grow()
    else:
        {last}
"""
    for name, level in extras:
        code += f"    if get_level(Upgrade.{name}) < {level}:\n        unlock(Upgrade.{name})\n"
    code += f"    if count(Item.ORE) > {spare}:\n        unlock(Upgrade.{target})\n" if spare else f"    unlock(Upgrade.{target})\n"
    return ("main", code, ("Entscheidet in jeder Runde, was am meisten fehlt.", "Decides in every round what is needed most."), [
        ("while True:", "Das Hauptprogramm. Es macht nichts selbst, sondern entscheidet nur, wer dran ist.",
         "The main program. It does nothing by itself, it only decides whose turn it is."),
        ("if count(Item.NODULE) < 100:", "Ohne Knollen geht nichts anderes, deshalb kommen sie zuerst.", "Nothing else works without nodules, so they come first."),
        ("elif count(Item.ORE)", "Genug Knollen? Dann nachsehen, ob Erz fehlt.", "Enough nodules? Then check if ore is missing."),
        ("else:", "Alles da? Dann das, was für den Kauf noch fehlt.", "Everything there? Then whatever is still missing for the purchase."),
        (f"if get_level(Upgrade.{extras[0][0]}) < {extras[0][1]}:", "Nebenbei Upgrades, die sich schnell lohnen, aber nur bis zu dieser Stufe.",
         "Upgrades along the way that quickly pay off, but only up to this level."),
        *([(f"if count(Item.ORE) > {spare}:", "Erst kaufen, wenn danach noch Erz zum Bauen übrig ist.", "Only buy when there will still be ore left for building.")] if spare else []),
        (f"unlock(Upgrade.{target})", "Am Ende jeder Runde: versuchen zu kaufen.", "At the end of every round: try to buy.")])


def main(code, *notes):
    """Ein kurzes Hauptprogramm, das einen Baustein benutzt."""
    return ("main", code, ("", ""), list(notes))


def more(item, amount):
    """Zum Ausprobieren: so viel mehr besorgen, als gerade da ist."""
    line = f"get(Item.{item}, count(Item.{item}) + {amount})"
    return main(line + "\n", (line, f"Zum Ausprobieren: {amount} mehr, als jetzt da {'ist' if amount == 1 else 'sind'}.", f"To try it out: {amount} more than there {'is' if amount == 1 else 'are'} now."))


GOODS = coins(("ORE", 0.01, 20000), ("CRYSTAL", 0.002, 100000), ("DATA", 0.3, 700))
BASE = (GO, CLEAR, NODULES, DRILL, MINE, PLANT, GROW)
RADIO = (solve(1), ANSWER, SIGNALS)
HARD = (DECODE, PRIMES, PAIRS, solve(4), ANSWER, SIGNALS, SEARCH, WRECK)
PARTS = {
    "drill_field": (GO, CLEAR, DRILL, MINE, main("while True:\n    mine()\n    if get_level(Upgrade.SPEED) < 2:\n        unlock(Upgrade.SPEED)\n", (
        "while True:", "Runde für Runde. In der ersten wird nur gebaut.", "Round after round. The first one only builds."), (
        "if get_level(Upgrade.SPEED) < 2:", "Ist die Drohne noch zu langsam für zehn Bohrer? Dann kauft das Programm Tempo.", "Is the drone still too slow for ten drills? Then the program buys speed."))),
    # Zwischenschritte (steps.py): Jeder endet mit einer Zeile zum Ausprobieren
    "part_nodules": (GO, CLEAR, NODULES, main("nodules()\n", ("nodules()", "Eine Runde zum Ausprobieren.", "One round to try it out."))),
    "part_ore": (GO, CLEAR, NODULES, DRILL, MINE, main("mine()\nmine()\n", (
        "mine()", "Die erste Runde baut auf, die zweite erntet.", "The first round sets up, the second one harvests."))),
    "part_crystals": (*BASE, main("grow()\n", ("grow()", "Einmal pflanzen, warten und ernten.", "Plant, wait and harvest once."))),
    "buoy": (GO, CLEAR, NODULES, DRILL, MINE, PLANT, GROW, manager("BEACONS", 900, "mine()", ("SPEED", 3), ("DRILLS", 2), spare=1300)),
    "buoy_row": (GO, CLEAR, *RADIO, main("while True:\n    signals()\n", (
        "while True:", "Immer wieder die Reihe entlang. Bis die Drohne zurück ist, hat die erste Boje wieder ein Signal.",
        "Along the row again and again. By the time the drone is back, the first buoy has a new signal."))),
    "sonar": (*BASE, *RADIO, manager("SONAR", 2000, "signals()", ("SPEED", 4), ("CRYSTALS", 2))),
    "hunt": (SEARCH, WRECK, main("while True:\n    find_wreck()\n", (
        "while True:", "Ist ein Wrack geborgen, taucht woanders ein neues auf.", "Once a wreck is recovered, a new one appears somewhere else."))),
    "get_ore": (GO, CLEAR, NODULES, DRILL, MINE, get(usual=("NODULE", "ORE")), more("ORE", 50)),
    "part_get": (*BASE, *RADIO, get(), more("CRYSTAL", 300)),
    "part_costs": (*BASE, *RADIO, get(), main("for item, amount in get_cost(Upgrade.FLEET).items():\n    get(item, amount)\n", (
        "for item, amount in get_cost(Upgrade.FLEET).items():", "Die Kosten sind eine Tabelle: Rohstoff und Menge. Ein Paar nach dem anderen.", "The cost is a table: resource and amount. One pair after the other."), (
        "get(item, amount)", "Den Rest erledigt dein großer Befehl.", "Your big command does the rest."))),
    "fleet": (*BASE, *RADIO, get(), plan(("SPEED", 4), ("CRYSTALS", 2), ("FLEET", 1))),
    "radio_2": (*BASE, *RADIO, get(), plan(("SPEED", 5), ("BEACONS", 2))),
    "caesar": (GO, CLEAR, DECODE, solve(2), ANSWER, SIGNALS, main("while True:\n    signals()\n")),
    "part_cipher": (*BASE, DECODE, solve(2), ANSWER, SIGNALS, get(), more("DATA", 100)),
    "radio_3": (*BASE, DECODE, solve(2), ANSWER, SIGNALS, get(),
                plan(("SIZE", 3), ("NODULES", 3), ("DRILLS", 3), ("CRYSTALS", 3), ("BEACONS", 3))),
    "primes": (GO, CLEAR, DECODE, PRIMES, solve(3), ANSWER, SIGNALS, main("while True:\n    signals()\n")),
    "brackets": (GO, CLEAR, DECODE, PRIMES, PAIRS, solve(4), ANSWER, SIGNALS, main("while True:\n    signals()\n")),
    "part_answers": (*BASE, DECODE, PRIMES, PAIRS, solve(4), ANSWER, SIGNALS, get(), more("DATA", 100)),
    "part_relics": (*BASE, *HARD, get("RELIC"), more("RELIC", 20)),
    "surface": (*BASE, *HARD, get("RELIC"), plan(
        ("SIZE", 4), ("DRILLS", 4), ("SPEED", 6), ("SONAR", 2), ("SIZE", 5), ("SPEED", 7), ("NODULES", 4), ("CRYSTALS", 4), ("SURFACE", 1))),
    "mussel_bed": (*BASE, *HARD, get("RELIC"), plan(("SPEED", 7), ("MUSSELS", 1))),
    "trade": (*BASE, *HARD, get("RELIC"), plan(("SPEED", 7), ("DRILLS", 4), ("MARKET", 1))),
    "part_pearls": (*BASE, *HARD, SORT, PEARLS, get("RELIC", "PEARL"), more("PEARL", 100)),
    "part_coins": (*BASE, *HARD, SORT, PEARLS, GOODS, get("RELIC", "PEARL", "COIN"), more("COIN", 200)),
    "workshop": (*BASE, *HARD, SORT, PEARLS, GOODS,
                 get("RELIC", "PEARL", "COIN"), plan(("MUSSELS", 2), ("WORKSHOP", 1))),
    "part_make": (*BASE, *HARD, SORT, PEARLS, MAKE, GOODS, get("RELIC", "PEARL", "COIN", "MAKE"), more("ENGINE", 1)),
    "station": (*BASE, DECODE, PRIMES, PAIRS, solve(4), ANSWER, SIGNALS, SEARCH, WRECK, SORT, PEARLS, MAKE, GOODS,
                get("RELIC", "PEARL", "COIN", "MAKE"),
                plan(("SPEED", 8), ("DRILLS", 5), ("SIZE", 6), ("MARKET", 2), ("WORKSHOP", 2), ("STATION", 1))),
}
KNOWN = ("Kennst du schon: ", "You already know this: ")


def known(part):
    """Die Erklärung für einen Baustein, den der Spieler schon einmal geschrieben hat."""
    _, code, short, _ = part
    return code.split("\n")[0], KNOWN[0] + short[0], KNOWN[1] + short[1]


def _build():
    solutions, notes = {}, {}
    seen = {part[0]: part[1] for part in (GO, CLEAR)}   # dafür gibt es eigene Missionen
    for key, parts in PARTS.items():
        solutions[key] = "\n".join(code for _, code, _, _ in parts).rstrip()
        notes[key] = []
        for part in parts:
            name, code, _, explained = part
            if seen.get(name) == code:
                notes[key].append(known(part))
            else:   # neu, oder es ist etwas dazugekommen
                notes[key] += explained
            seen[name] = code
    return solutions, notes


SOLUTIONS, NOTES = _build()


# Texte in Lösungen und Beispielen, die im deutschen Spiel auf Deutsch dastehen. Wörter, die eine Aufgabe genau so verlangt, gehören nicht hierher
SPOKEN = {
    "Nope": "Nein", "Done": "Fertig", "Yes": "Ja", "Drill!": "Bohrer!", "Nodules": "Knollen", "Ore": "Erz", "Crystals": "Kristalle", "Signal!": "Funkspruch!",
    "I have {amount} nodules": "Ich habe {amount} Knollen", "I have": "Ich habe", "nodules": "Knollen", "ore": "Erz", "crystals": "Kristalle",
    "Supplies are low!": "Der Vorrat wird knapp!", "Warmer!": "Wärmer!", "Colder": "Kälter", "What is your name? ": "Wie heißt du? ", "Hello {name}!": "Hallo {name}!",
    "How many tiles? ": "Wie viele Felder? ", "Your guess: ": "Dein Tipp: ", "Too small": "Zu klein", "Too big": "Zu groß", "You got it!": "Getroffen!",
    "Day 1: {look()} below me.": "Tag 1: {look()} unter mir.", "Start number {starts}": "Start Nummer {starts}", "Hello, this is your drone.": "Hallo, hier ist deine Drohne.",
    "I brought {count(Item.NODULE) - before} new nodules.": "Ich habe {count(Item.NODULE) - before} neue Knollen mitgebracht.", "Ore in the store: {count(Item.ORE)}": "Erz im Lager: {count(Item.ORE)}",
    "Deepest dive: {max(dives)}": "Tiefster Tauchgang: {max(dives)}", "All together: {sum(dives)}": "Alle zusammen: {sum(dives)}", "Deeper than 20: {deep}": "Tiefer als 20: {deep}",
    "Treasure in column {get_x()}, row {get_y()}": "Schatz in Spalte {get_x()}, Zeile {get_y()}", "Right!": "Richtig!", "No, it is {right}": "Nein, es ist {right}",
    "What is 6 * 7? ": "Was ist 6 * 7? ", "What is 2 ** 3? ": "Was ist 2 ** 3? ", "How many letters does sonar have? ": "Wie viele Buchstaben hat sonar? ",
    "{points} right, best score {best}": "{points} richtig, Bestwert {best}", "{self.name} is still hungry.": "{self.name} hat noch Hunger.", "{self.name} is happy.": "{self.name} ist zufrieden."}
# Nur in diesen Aufgaben: Anderswo sind kleine Wörter wie "ore" Namen in einer Tabelle, nach denen das Programm sucht
SMALL = {"sentence", "bars"}


def spoken(key, code):
    """Der Programmtext so, wie der Spieler ihn sieht: im deutschen Spiel mit deutschen Texten."""
    if lang.current != "de":
        return code

    def german(m):
        text = m.group(2)
        return m.group(1) + (SPOKEN.get(text, text) if key in SMALL or text not in ("ore", "nodules", "crystals") else text) + m.group(1)

    return re.sub(r"""(["'])([^"'\n]*)\1""", german, code)
