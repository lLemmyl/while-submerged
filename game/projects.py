"""Kleine Projekte am Ende eines Abschnitts: freiwillig, mit vielen möglichen Lösungen.

Eine Mission verlangt einen bestimmten Befehl, ein Projekt nur ein Ergebnis. Wie man dorthin kommt, ist frei. Deshalb steht hier nie
in names, looped oder forms, was im Code vorkommen muss: Ob es klappt, zeigt allein der Probelauf (CHECKS in trials.py).
Gespielt wird ein Projekt wie eine wiederholte Mission: eigene Datei, eigenes Übungsfeld, die Farm arbeitet weiter.
"""
from dataclasses import dataclass

from . import missions, solutions
from .lang import tr
from .mission import Mission


@dataclass
class Project(Mission):
    after: str = ""      # die Mission davor, danach ist das Projekt offen. key und after nie ändern, sie stehen in Spielständen

    trial = True         # es zählt nur, was das Programm tut
    practice = False
    challenge = False

    def done(self, world, code):
        return self.key in world.proven and self.key in world.shown


GO = solutions.GO[1]
PROJECTS = (
    Project(
        "report_home", ("Der erste Bericht", "The first report"),
        ("Erste Meldung an Bord. Erst begrüßt dich die Drohne, dann sammelt sie mindestens fünf Knollen, und am Ende zeigt sie an, wie viele jetzt im Lager sind. Danach ist sie fertig.",
         "First report on board. First the drone greets you, then it collects at least five nodules, and at the end it shows how many are in the store now. Then it is finished."),
        [("Drei Teile nacheinander: begrüßen, sammeln, zählen. Bau erst einen und probier ihn aus.", "Three parts, one after the other: greet, collect, count. Build one first and try it out."),
         ("Der mittlere Teil wiederholt sich fünfmal. Vergiss die Pause nicht, sonst ist noch nichts nachgewachsen.", "The middle part repeats five times. Don't forget the break, otherwise nothing has grown back yet."),
         ("Der Bericht soll erst nach der Schleife kommen. Schreib ihn deshalb wieder ganz an den linken Rand.", "The report should only come after the loop. So write it at the left edge again.")],
        'print("Hello, this is your drone.")\nfor i in range(5):\n    collect()\n    wait(4)\nprint(count(Item.NODULE))', after="loop"),
    Project(
        "round_trip", ("Die Rundfahrt", "The round trip"),
        ("Plan eine Rundfahrt: Deine Drohne sammelt auf mindestens sechs verschiedenen Feldern und steht am Ende wieder dort, wo sie losgefahren ist. Den Weg suchst du aus.",
         "Plan a round trip: your drone collects on at least six different tiles and ends up exactly where it started. You choose the way."),
        [("Zeichne den Weg erst auf Papier. Dein Gebiet hat drei mal drei Felder.", "Draw the way on paper first. Your area has three by three tiles."),
         ("Für jede Fahrt nach oben brauchst du irgendwann eine nach unten, für jede nach rechts eine nach links.", "Every move up needs a move down at some point, every move right needs one left."),
         ("Sammle nach jeder Fahrt einmal ein.", "Collect once after every move.")],
        "move(North)\ncollect()\nmove(North)\ncollect()\nmove(East)\ncollect()\nmove(South)\ncollect()\nmove(South)\ncollect()\nmove(West)\ncollect()", after="quicker"),
    Project(
        "careful", ("Der sparsame Sammler", "The careful collector"),
        ("Deine Drohne fährt über mindestens vier Felder und sammelt nur dort, wo wirklich etwas reif ist. Am Ende sagt sie dir in einem Satz, wie viele Knollen neu dazugekommen sind.",
         "Your drone travels over at least four tiles and only collects where something is really ripe. At the end it tells you in a sentence how many nodules are new."),
        [("Neu dazugekommen heißt: am Ende minus am Anfang. Du musst dir also ganz am Anfang etwas merken.", "New means: at the end minus at the start. So you have to remember something right at the beginning."),
         ("Nach jeder Fahrt kommt dieselbe Frage: Ist hier etwas reif?", "After every move comes the same question: is something ripe here?"),
         ("Fahren und fragen passt gut in eine Schleife. Der Satz kommt danach.", "Moving and asking fit well into a loop. The sentence comes afterwards.")],
        'before = count(Item.NODULE)\nfor i in range(2):\n    if can_collect():\n        collect()\n    move(North)\n    if can_collect():\n        collect()\n    move(East)\n'
        'print(f"I brought {count(Item.NODULE) - before} new nodules.")', after="fix_name"),
    Project(
        "shift", ("Zwei Schichten", "Two shifts"),
        ("Organisier zwei Arbeitsschichten: Deine Drohne fördert zweimal Erz und sammelt nebenbei mindestens zehn Knollen, alles in zwei Minuten. Danach meldet sie, wie viel Erz im Lager ist, und macht Feierabend.",
         "Organise two work shifts: your drone mines ore twice and collects at least ten nodules on the side, all within two minutes. Then it reports how much ore is in the store and calls it a day."),
        [("Eine Schicht ist: Bohrer bauen, unterwegs Knollen sammeln, zurückkommen und den Bohrer leeren.", "One shift is: build a drill, collect nodules on the way, come back and empty the drill."),
         ("Wenn eine Schicht klappt, lass sie einfach zweimal laufen.", "Once one shift works, simply let it run twice."),
         ("Die Meldung kommt nach beiden Schichten, also außerhalb der Schleife.", "The report comes after both shifts, so outside the loop.")],
        "for i in range(2):\n    collect()\n    build(Thing.DRILL)\n    for j in range(2):\n        move(North)\n        collect()\n        move(North)\n        collect()\n        move(East)\n        collect()\n"
        '        move(South)\n        collect()\n        move(South)\n        collect()\n        move(West)\n    collect()\nprint(f"Ore in the store: {count(Item.ORE)}")', after="meanwhile"),
    Project(
        "two_columns", ("Bergwerk und Garten", "Mine and garden"),
        ("Leg ein Bergwerk und einen Garten an: eine Spalte nur für Bohrer, eine andere nur für Knollen. Deine Drohne holt aus dem Bergwerk Erz von mindestens drei Feldern und aus dem Garten mindestens acht Knollen, alles in vier Minuten.",
         "Set up a mine and a garden: one column only for drills, another one only for nodules. Your drone fetches ore from at least three tiles of the mine and at least eight nodules from the garden, all within four minutes."),
        [("Erfinde zwei Befehle: einen für das Bergwerk, einen für den Garten.", "Invent two commands: one for the mine, one for the garden."),
         ("Du kannst im Bergwerk nach oben fahren und im Garten nach unten. Dann stehst du schon fast wieder am Anfang.", "You can go up in the mine and down in the garden. Then you are almost back at the start."),
         ("In jedem Feld des Bergwerks: erst leeren, dann gleich neu bauen. Lass den Bohrern Zeit, heiß zu werden.", "On every tile of the mine: empty it first, then build again right away. Give the drills time to heat up.")],
        "def drill():\n    collect()\n    build(Thing.DRILL)\n\ndef mine():\n    drill()\n    while move(North):\n        drill()\n\ndef garden():\n    collect()\n    while move(South):\n        collect()\n\n"
        "while True:\n    mine()\n    move(East)\n    garden()\n    move(West)\n    wait(5)", after="longer"),
    Project(
        "mirror", ("Das Spiegelmuster", "The mirror pattern"),
        ("Gestalte den Meeresboden: Bau ein Muster aus mindestens sechs Bohrern, das links und rechts genau gleich aussieht, wie in einem Spiegel. Mindestens sechs Felder bleiben ohne Bohrer. Wie es aussieht, entscheidest du.",
         "Design the sea floor: build a pattern of at least six drills that looks exactly the same on the left and on the right, like in a mirror. At least six tiles stay without a drill. What it looks like is up to you."),
        [("Mal das Muster erst auf Karopapier, so breit wie dein Gebiet. In der Mitte ist der Spiegel.", "Draw the pattern on squared paper first, as wide as your area. The mirror is in the middle."),
         ("Zu jedem Bohrer links gehört einer rechts in derselben Zeile. Ganze Zeilen sind immer gleich auf beiden Seiten.", "Every drill on the left needs one on the right in the same row. Whole rows always look the same on both sides."),
         ("Fahr mit zwei Schleifen zu jedem Feld und bau nur, wenn es zum Muster gehört. Mach das Feld vorher frei.", "Go to every tile with two loops and only build if it belongs to the pattern. Clear the tile first.")],
        GO + "\n\nfor x in range(get_size()):\n    for y in range(get_size()):\n        if y % 2 == 0:\n            go(x, y)\n            if not collect():\n                remove()\n            build(Thing.DRILL)", after="choose"),
    Project(
        "dive_log", ("Das Tauchbuch", "The dive log"),
        ("Das Tauchbuch: Schreib die Tiefen von mindestens fünf Tauchgängen in eine Liste, denk sie dir ruhig aus. Dein Programm wertet sie aus: Wie tief war der tiefste, wie tief waren alle zusammen, und wie viele gingen tiefer als 20 Meter?",
         "The dive log: write the depths of at least five dives into a list, feel free to make them up. Your program evaluates them: how deep was the deepest, how deep were all of them together, and how many went deeper than 20 metres?"),
        [("Zwei der drei Antworten geben dir fertige Befehle für Listen.", "Ready-made commands for lists give you two of the three answers."),
         ("Für die dritte gehst du die Liste durch und zählst mit, sobald eine Zahl größer als 20 ist.", "For the third one, go through the list and keep count whenever a number is greater than 20."),
         ("Der Zähler fängt vor der Schleife bei 0 an, und gezeigt wird er danach.", "The counter starts at 0 before the loop, and it is shown afterwards.")],
        'dives = [12, 31, 8, 24, 45]\ndeep = 0\nfor i in range(5):\n    if dives[i] > 20:\n        deep = deep + 1\nprint(f"Deepest dive: {max(dives)}")\nprint(f"All together: {sum(dives)}")\nprint(f"Deeper than 20: {deep}")',
        after="two_answers"),
    Project(
        "treasure", ("Die Schatzmeldung", "The treasure report"),
        ("Finde das Wrack, birg den Schatz und melde, in welcher Spalte und welcher Zeile er lag. Danach hört dein Programm auf. Es muss klappen, egal wo das Wrack liegt.",
         "Find the wreck, salvage the treasure and report in which column and which row it was. Then your program stops. It has to work no matter where the wreck is."),
        [("Einen Befehl, der ein Wrack findet, hast du schon gebaut. Was fehlt, ist die Meldung.", "You have already built a command that finds a wreck. What is missing is the report."),
         ("Die Drohne weiß immer, in welcher Spalte und Zeile sie steht.", "The drone always knows which column and row it is in."),
         ("Das Sonar zeigt 0, wenn du genau darüber bist.", "The sonar shows 0 when you are exactly above it.")],
        "def search(there, back):\n    before = sonar()\n    while move(there):\n        if sonar() > before:\n            move(back)\n            return\n        before = sonar()\n\n"
        'search(North, South)\nsearch(South, North)\nsearch(East, West)\nsearch(West, East)\nprint(f"Treasure in column {get_x()}, row {get_y()}")\nsalvage()', after="hunt"),
    Project(
        "inventory", ("Die Inventur", "The inventory"),
        ("Mach Inventur: Deine Drohne fährt das ganze Gebiet ab und zählt, was wie oft auf dem Boden steht. Am Ende zeigt sie alle Zahlen an. Verändern soll sie dabei nichts.",
         "Take stock: your drone travels the whole area and counts how often each thing stands on the floor. At the end it shows all the numbers. It should not change anything on the way."),
        [("Eine Tabelle passt gut: links, was dort steht, rechts, wie oft.", "A table fits well: on the left what is there, on the right how often."),
         ("Beim ersten Mal steht etwas noch nicht in der Tabelle. Dafür kennst du .get() mit einem Wert für diesen Fall.", "The first time, a thing is not in the table yet. You know .get() with a value for that case."),
         ("Geh mit zwei Schleifen zu jedem Feld und zähl eins dazu. Zeig die Tabelle erst ganz am Ende.", "Go to every tile with two loops and add one. Only show the table at the very end.")],
        GO + "\n\ntable = {}\nfor x in range(get_size()):\n    for y in range(get_size()):\n        go(x, y)\n        thing = look()\n        table[thing] = table.get(thing, 0) + 1\nprint(table)", after="outside"),
    Project(
        "teamwork", ("Zwei Berufe", "Two jobs"),
        ("Gib deinen Drohnen Berufe: Eine fördert Erz, die andere sammelt Knollen. In zwei Minuten sollen mindestens zwei Ladungen Erz und acht Knollen zusammenkommen, und keine Drohne arbeitet auf einem Feld der anderen.",
         "Give your drones jobs: one mines ore, the other one collects nodules. Within two minutes there should be at least two loads of ore and eight nodules, and no drone works on a tile of the other one."),
        [("Schreib für jeden Beruf einen eigenen Befehl.", "Write a command of its own for each job."),
         ("Die Sammlerin fährt zuerst weit genug weg und bleibt dann in ihrem Teil des Gebiets.", "The collecting drone first goes far enough away and then stays in its part of the area."),
         ("Starte die zweite Drohne, bevor die erste mit ihrer Arbeit ohne Ende beginnt.", "Launch the second drone before the first one starts its endless work.")],
        GO + "\n\ndef mine():\n    while True:\n        collect()\n        build(Thing.DRILL)\n        wait(10)\n        collect()\n\ndef gather():\n    while True:\n        for y in range(get_size()):\n            go(3, y)\n            collect()\n\n"
        "launch(gather)\nmine()", after="crew"),
    Project(
        "messenger", ("Der Geheimbote", "The secret messenger"),
        ("Erfinde eine Geheimschrift. Dein Programm verschlüsselt eine Nachricht von dir und zeigt sie geheim an. Danach entschlüsselt es sie wieder und zeigt sie noch einmal lesbar.",
         "Invent a secret code. Your program encrypts a message of yours and shows it in secret form. Then it decrypts it again and shows it readable once more."),
        [("Du kannst Buchstaben im Alphabet verschieben, das Wort umdrehen oder dir etwas ganz anderes ausdenken.", "You can shift letters in the alphabet, turn the word around or come up with something completely different."),
         ("Bau erst das Verschlüsseln. Zum Entschlüsseln machst du dasselbe rückwärts.", "Build the encrypting first. For decrypting, do the same thing backwards."),
         ("Entschlüssle wirklich den geheimen Text und nicht noch einmal das Original, dann merkst du, ob beides zusammenpasst.", "Really decrypt the secret text and not the original again, then you will notice whether both parts match.")],
        'def shift(text, places):\n    abc = "abcdefghijklmnopqrstuvwxyz"\n    result = ""\n    for letter in text:\n        if letter in abc:\n            result = result + abc[(abc.index(letter) + places) % 26]\n        else:\n            result = result + letter\n'
        '    return result\n\nsecret = shift("dive at dawn", 3)\nprint(secret)\nprint(shift(secret, -3))', after="read_list"),
    Project(
        "bars", ("Das Balkendiagramm", "The bar chart"),
        ("Zeichne dein Lager: Für Knollen, Erz und Kristalle erscheint je eine Zeile mit einem Balken aus lauter gleichen Zeichen. Je mehr du hast, desto länger der Balken, und der längste steht oben.",
         "Draw your store: nodules, ore and crystals each get a line with a bar made of the same character. The more you have, the longer the bar, and the longest one is at the top."),
        [("Bei 600 Erz wären 600 Zeichen zu viel. Nimm ein Zeichen für je 50 Stück. Mit // teilst du so, dass eine ganze Zahl herauskommt.", "With 600 ore, 600 characters would be too many. Use one character for every 50 pieces. // divides so that you get a whole number."),
         ("Leg eine Liste aus Paaren an, Name und Menge, und sortier sie nach der Menge.", "Make a list of pairs, name and amount, and sort it by the amount."),
         ("Den Balken klebst du in einer Schleife zusammen: mit einem leeren Text anfangen und jedes Mal ein Zeichen anhängen.", "Glue the bar together in a loop: start with an empty text and add one character every time.")],
        'stock = [("nodules", count(Item.NODULE)), ("ore", count(Item.ORE)), ("crystals", count(Item.CRYSTAL))]\nstock = sorted(stock, key=lambda pair: pair[1])\nfor name, amount in stock[::-1]:\n    bar = ""\n    for i in range(amount // 50):\n'
        '        bar = bar + "#"\n    print(bar, name)', after="top_three"),
    Project(
        "quiz", ("Dein eigenes Quiz", "Your own quiz"),
        ("Quizabend an Bord! Bau ein Quiz mit mindestens drei Fragen. Am Ende zeigt es, wie viele Antworten richtig waren, und merkt sich deinen Bestwert in einer Datei. Beim nächsten Start weiß es ihn noch und zeigt ihn an.",
         "Quiz night on board! Build a quiz with at least three questions. At the end it shows how many answers were right and remembers your best score in a file. The next time you start it, it still knows the score and shows it."),
        [("Ein Befehl, der eine Frage stellt und die Antwort vergleicht, erspart dir viel Tipparbeit.", "A command that asks a question and compares the answer saves you a lot of typing."),
         ("Beim ersten Start gibt es die Datei noch nicht. Darauf hast du schon einmal reagiert.", "At the first start the file does not exist yet. You have dealt with that before."),
         ("Schreib den Bestwert nur neu in die Datei, wenn du ihn übertroffen hast.", "Only write the best score to the file again if you have beaten it.")],
        'def ask(question, right):\n    if input(question) == right:\n        print("Right!")\n        return 1\n    print(f"No, it is {right}")\n    return 0\n\ntry:\n    with open("best.txt") as file:\n        best = int(file.read())\n'
        'except FileNotFoundError:\n    best = 0\n\npoints = ask("What is 6 * 7? ", "42")\npoints += ask("What is 2 ** 3? ", "8")\npoints += ask("How many letters does sonar have? ", "5")\nif points > best:\n    best = points\n'
        'with open("best.txt", "w") as file:\n    file.write(f"{best}")\nprint(f"{points} right, best score {best}")', after="start_count"),
    Project(
        "aquarium", ("Das Aquarium", "The aquarium"),
        ("Leben für die leeren Fenster: Bau ein Aquarium aus eigenen Bauplänen: mindestens zwei Tiere, die sich etwas merken und mindestens zwei Dinge können, zum Beispiel fressen und erzählen, wie es ihnen geht. Lass etwas mit ihnen passieren und zeig es an.",
         "Life for the empty windows: build an aquarium from blueprints of your own: at least two animals that remember something and can do at least two things, for example eat and tell you how they feel. Let something happen to them and show it."),
        [("Ein einziger Bauplan reicht für beliebig viele Tiere.", "A single blueprint is enough for any number of animals."),
         ("Was sich ein Tier merkt, bekommt es beim Bauen, zum Beispiel seinen Namen und wie hungrig es ist.", "What an animal remembers is given to it when it is built, for example its name and how hungry it is."),
         ("Steck alle Tiere in eine Liste, dann kannst du sie in einer Schleife füttern und erzählen lassen.", "Put all animals into a list, then you can feed them and let them talk in a loop.")],
        'class Fish:\n    def __init__(self, name, hunger):\n        self.name = name\n        self.hunger = hunger\n\n    def eat(self, amount):\n        self.hunger = max(0, self.hunger - amount)\n\n    def talk(self):\n        if self.hunger > 0:\n'
        '            print(f"{self.name} is still hungry.")\n        else:\n            print(f"{self.name} is happy.")\n\nfish = [Fish("Nemo", 2), Fish("Bubbles", 5)]\nfor one in fish:\n    one.talk()\nfor one in fish:\n    one.eat(3)\n    one.talk()',
        after="report"),
)
BY_KEY = {project.key: project for project in PROJECTS}


def needs(project):
    """So viele Missionen müssen geschafft sein, bis es offen ist."""
    return [m.key for m in missions.MISSIONS].index(project.after) + 1


def reward(project):
    """Dreimal so viel wie die Mission davor, denn es ist auch mehr Arbeit."""
    return {item: 3 * amount for item, amount in missions.REWARDS.get(project.after, {}).items()}


def overview():
    """Alle Projekte für die Oberfläche, mit denselben Angaben wie eine Mission."""
    return [{**p.to_dict(), "project": True, "after": needs(p) - 1, "reward": list(reward(p).items()), "section": [tr("Projekt", "Project"), i, len(PROJECTS)],
             "names": [], "topics": [], "stars": False, "better": None, "story": "", "teaches": ""} for i, p in enumerate(PROJECTS, 1)]


def finish(world, project):
    """Geschafft. Rohstoffe gibt es nur beim ersten Mal."""
    if project.key in world.projects:
        return
    world.projects.add(project.key)
    for item, amount in reward(project).items():
        world.items[item] += amount
