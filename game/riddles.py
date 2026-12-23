"""Rätsel zum Mitdenken: Hier schreibt man keinen Code, man liest ihn. Freiwillig, nach einer passenden Mission.

Drei Arten (kind): "print" = Was gibt das Programm aus? "order" = Bring die Zeilen in die richtige Reihenfolge,
"gap" = Füll die Lücken. Ein Rätsel benutzt nur, was die Mission after und alle davor erklärt haben.
Die Tests führen jedes Programm wirklich aus: Genau eine Antwort muss stimmen.
"""
import random
from dataclasses import dataclass

from .lang import pick, tr


@dataclass
class Riddle:
    key: str          # steht in Spielständen: nie ändern
    after: str        # Schlüssel der Mission, nach der es auftaucht
    kind: str
    code: str         # bei "gap" mit Lücken ‹1›, ‹2›
    shows: str        # was das richtige Programm ausgibt
    wrong: tuple      # "print": falsche Ausgaben, "gap": alle Kärtchen, "order": nichts
    fills: tuple      # "gap": was in die Lücken gehört, sonst nichts
    hint: tuple       # nach einer falschen Antwort (deutsch, englisch)
    why: tuple        # nach der richtigen

    @property
    def solution(self):
        """Die richtige Antwort, wie sie die Oberfläche schickt."""
        return {"print": [self.shows], "order": self.code.split("\n"), "gap": list(self.fills)}[self.kind]

    def filled(self, tiles):
        code = self.code
        for number, tile in enumerate(tiles, 1):
            code = code.replace(f"‹{number}›", tile)
        return code

    def cards(self):
        """Was zur Auswahl steht, gemischt, aber jedes Mal gleich. Eine Reihenfolge ist nie schon richtig."""
        cards = {"print": [self.shows, *self.wrong], "order": self.code.split("\n"), "gap": list(self.wrong)}[self.kind]
        mixed, dice = list(cards), random.Random(self.key)
        while len(cards) > 1 and (mixed == cards or mixed[0] == cards[0] and self.kind == "order"):
            dice.shuffle(mixed)
        return mixed


def _print(key, after, code, shows, wrong, hint, why):
    return Riddle(key, after, "print", code, shows, wrong, (), hint, why)


def _order(key, after, code, shows, hint, why):
    return Riddle(key, after, "order", code, shows, (), (), hint, why)


def _gap(key, after, code, shows, tiles, fills, hint, why):
    return Riddle(key, after, "gap", code, shows, tiles, fills, hint, why)


RIDDLES = (
    _print("first_lines", "say", 'print("Ping")\nprint("Pong")\nprint("Ping")', "Ping\nPong\nPing", ("Ping\nPong", "Pong\nPing\nPing"),
           ("Python liest von oben nach unten. Geh Zeile für Zeile mit.", "Python reads from top to bottom. Follow it line by line."),
           ("Jede Zeile kommt genau einmal dran, von oben nach unten. Dass „Ping“ schon einmal da war, stört Python nicht.",
            "Every line gets its turn exactly once, from top to bottom. Python doesn't mind that “Ping” was there before.")),
    _print("loop_end", "repeat", 'for i in range(2):\n    print("Ping")\nprint("Pong")', "Ping\nPing\nPong", ("Ping\nPong\nPing\nPong", "Ping\nPong"),
           ("Schau auf den Rand: Welche Zeile ist eingerückt?", "Look at the left edge: which line is indented?"),
           ("Nur die eingerückte Zeile gehört zur Schleife. „Pong“ steht wieder ganz links, also kommt es erst danach, und nur einmal.",
            "Only the indented line belongs to the loop. “Pong” is back at the left edge, so it comes afterwards, and only once.")),
    _order("build_loop", "fix_loop", 'for i in range(3):\n    print("Ping")\nprint("Pong")', "Ping\nPing\nPing\nPong",
           ("Was wiederholt wird, steht eingerückt direkt unter der Zeile mit for.", "What gets repeated is indented, directly below the line with for."),
           ("Erst die Schleife mit ihrer eingerückten Zeile, danach geht es ganz links weiter.", "First the loop with its indented line, then things carry on at the left edge.")),
    _print("in_quotes", "sentence", 'ore = 3\nprint("ore")\nprint(ore)', "ore\n3", ("3\n3", "ore\nore"),
           ("Einmal steht ore in Anführungszeichen, einmal nicht.", "One time ore is in quotation marks, the other time it is not."),
           ("In Anführungszeichen ist es ein Text, den Python genau so ausgibt. Ohne ist es der Name der Variable, und Python schaut nach, was darin steckt.",
            "In quotation marks it is a text that Python shows exactly as it is. Without them it is the name of the variable, and Python looks up what is inside.")),
    _print("old_value", "remember", "a = 5\nb = a + 2\na = 1\nprint(b)", "7", ("3", "5"),
           ("Wann rechnet Python b aus: in der zweiten Zeile oder erst beim Ausgeben?", "When does Python work out b: in the second line or only when showing it?"),
           ("Python rechnet b in der zweiten Zeile aus und merkt sich 7. Dass sich a danach ändert, bekommt b nicht mehr mit.",
            "Python works out b in the second line and remembers 7. When a changes later, b doesn't notice.")),
    _order("name_first", "fix_name", "ore = 4\ndouble = ore * 2\nprint(double)", "8",
           ("Python kennt einen Namen erst, wenn du ihm etwas gegeben hast.", "Python only knows a name once you have given it something."),
           ("Erst bekommt ore seinen Wert, dann kann Python damit rechnen, dann das Ergebnis zeigen.", "First ore gets its value, then Python can calculate with it, then show the result.")),
    _gap("compare_gap", "compare", 'ore = 12\nif ore ‹1› 10:\n    print("Ping")\n‹2›:\n    print("Pong")', "Ping", (">", "<", "else", "if"), (">", "else"),
         ("Setz für ore die 12 ein und lies die Frage laut vor.", "Put 12 in place of ore and read the question out loud."),
         ("12 ist größer als 10, also Ping. else fängt alles andere auf und braucht deshalb keine eigene Frage.", "12 is greater than 10, so Ping. else catches everything else, that is why it needs no question of its own.")),
    _print("both_true", "either", 'ore = 3\nif ore > 1 and ore > 5:\n    print("Ping")\nelse:\n    print("Pong")', "Pong", ("Ping", "Ping\nPong"),
           ("Beantworte beide Fragen einzeln. Und was verlangt and?", "Answer both questions one by one. And what does and ask for?"),
           ("3 ist größer als 1, aber nicht größer als 5. Bei and muss beides stimmen, also ist else dran.", "3 is greater than 1, but not greater than 5. With and, both have to be true, so it is else's turn.")),
    _print("later_call", "own_command", 'def ping():\n    print("Ping")\n\nprint("Pong")\nping()', "Pong\nPing", ("Ping\nPong", "Ping\nPong\nPing"),
           ("Was passiert bei def: Führt Python die Zeile darunter schon aus?", "What happens at def: does Python already run the line below it?"),
           ("Mit def lernt Python den Befehl nur. Ausgeführt wird er erst ganz unten bei ping(), und da stand Pong schon da.",
            "With def, Python only learns the command. It is run at the very bottom at ping(), and by then Pong was already there.")),
    _order("call_it", "fix_call", 'def ping():\n    print("Ping")\nping()', "Ping",
           ("Einen Befehl kannst du erst benutzen, wenn Python ihn kennt.", "You can only use a command once Python knows it."),
           ("Erst erklären, dann benutzen. Ohne die letzte Zeile würde gar nichts passieren.", "First explain it, then use it. Without the last line nothing would happen at all.")),
    _print("last_number", "count_from", "for i in range(1, 4):\n    print(i)", "1\n2\n3", ("1\n2\n3\n4", "0\n1\n2\n3"),
           ("Die erste Zahl ist dabei. Und die zweite?", "The first number is included. And the second one?"),
           ("range(1, 4) beginnt bei 1 und hört vor der 4 auf.", "range(1, 4) starts at 1 and stops before the 4.")),
    _order("sum_up", "tally_up", "total = 0\nfor i in range(1, 4):\n    total += i\nprint(total)", "6",
           ("Bevor man dazuzählen kann, muss es einen Anfang geben.", "Before you can add to something, there has to be a start."),
           ("Bei 0 anfangen, in der Schleife 1, 2 und 3 dazuzählen und erst am Ende das Ergebnis zeigen.", "Start at 0, add 1, 2 and 3 inside the loop, and show the result only at the end.")),
    _print("while_down", "tally_up", "n = 3\nwhile n > 0:\n    print(n)\n    n = n - 1", "3\n2\n1", ("3\n2\n1\n0", "2\n1\n0"),
           ("Python stellt die Frage vor jeder Runde neu. Was ist bei n = 0?", "Python asks the question again before every round. What about n = 0?"),
           ("Bei 0 ist die Antwort auf n > 0 Nein, also gibt es keine Runde mehr, und die 0 erscheint nie.", "At 0 the answer to n > 0 is No, so there is no further round and the 0 never appears.")),
    _gap("one_name", "with_value", 'def greet(‹1›):\n    print(‹2›)\n\ngreet("Ping")', "Ping", ("name", '"name"', "5"), ("name", "name"),
         ("In der Klammer bei def steht ein Name für das, was später kommt.", "The bracket after def holds a name for whatever comes later."),
         ("Was du beim Benutzen in die Klammer schreibst, landet in name. In Anführungszeichen wäre es nur das Wort „name“.",
          "Whatever you write in the bracket when using it ends up in name. In quotation marks it would only be the word “name”.")),
    _print("two_loops", "all_tiles", "for x in range(2):\n    for y in range(2):\n        print(x, y)", "0 0\n0 1\n1 0\n1 1", ("0 0\n1 1", "0 0\n1 0\n0 1\n1 1"),
           ("Für jedes x läuft die innere Schleife einmal ganz durch.", "For every x the inner loop runs all the way through once."),
           ("x bleibt 0, bis y alle Zahlen hatte. Erst dann wird x zu 1, und y fängt von vorn an.", "x stays 0 until y has had all its numbers. Only then x becomes 1, and y starts over.")),
    _gap("every_third", "every_second", "for i in range(6):\n    if i % ‹1› == ‹2›:\n        print(i)", "0\n3", ("0", "1", "2", "3"), ("3", "0"),
         ("0 und 3 liegen drei auseinander. Was bleibt übrig, wenn du sie durch 3 teilst?", "0 and 3 are three apart. What is left over when you divide them by 3?"),
         ("Bei jeder dritten Zahl bleibt beim Teilen durch 3 nichts übrig.", "With every third number, nothing is left over when you divide by 3.")),
    _gap("leave_out", "skip", "for i in range(4):\n    if i == 2:\n        ‹1›\n    print(i)", "0\n1\n3", ("break", "continue", "pass"), ("continue",),
         ("Die 2 fehlt, aber die 3 kommt noch.", "The 2 is missing, but the 3 still comes."),
         ("continue springt gleich zur nächsten Runde. Mit break wäre bei 1 Schluss, und pass tut gar nichts, dann käme auch die 2.",
          "continue jumps straight to the next round. With break it would be over after 1, and pass does nothing at all, so the 2 would appear, too.")),
    _print("first_match", "choose", 'ore = 5\nif ore > 1:\n    print("A")\nelif ore > 3:\n    print("B")\nelse:\n    print("C")', "A", ("A\nB", "B"),
           ("Python geht die Fragen von oben durch. Was passiert nach dem ersten Ja?", "Python goes through the questions from the top. What happens after the first Yes?"),
           ("Beide Fragen hätten ein Ja, aber nach dem ersten hört Python auf zu fragen.", "Both questions would get a Yes, but after the first one Python stops asking.")),
    _print("list_facts", "numbers", "a = [3, 8, 5]\nprint(max(a))\nprint(sum(a))", "8\n16", ("5\n16", "8\n3"),
           ("max ist die größte Zahl, sum alle zusammen.", "max is the largest number, sum is all of them together."),
           ("8 ist die größte, und 3 + 8 + 5 ergibt 16.", "8 is the largest, and 3 + 8 + 5 makes 16.")),
    _print("give_back", "return", "def double(n):\n    return n * 2\n\nprint(double(4) + 1)", "9", ("8", "10"),
           ("Setz an die Stelle von double(4) das ein, was zurückkommt.", "Put what comes back in place of double(4)."),
           ("double(4) wird zu 8, dann kommt 1 dazu.", "double(4) turns into 8, then 1 is added.")),
    _print("after_return", "stop_early", 'def test():\n    print("Ping")\n    return\n    print("Pong")\n\ntest()', "Ping", ("Ping\nPong", "Pong"),
           ("Was macht return mit dem Rest des Befehls?", "What does return do to the rest of the command?"),
           ("Bei return ist der Befehl sofort zu Ende. Was darunter steht, erreicht Python nie.", "At return the command is over at once. Python never reaches what is below it.")),
    _print("not_there", "lookup", 'price = {"ore": 3, "relic": 9}\nprint(price.get("relic", 0))\nprint(price.get("glass", 0))', "9\n0", ("9\n3", "9"),
           ("glass steht nicht in der Tabelle. Wofür ist die 0?", "glass is not in the table. What is the 0 for?"),
           ("Findet .get() nichts, nimmt es den Wert nach dem Komma.", "If .get() finds nothing, it takes the value after the comma.")),
    _print("calls_itself", "countdown", 'def down(n):\n    if n == 0:\n        print("Go")\n    else:\n        print(n)\n        down(n - 1)\n\ndown(2)', "2\n1\nGo", ("2\nGo", "2\n1\n0\nGo"),
           ("Schreib auf, mit welcher Zahl down jedes Mal aufgerufen wird.", "Write down which number down is called with each time."),
           ("down(2) ruft down(1) auf, das ruft down(0) auf. Bei 0 kommt Go statt einer Zahl, und dann ist Schluss.", "down(2) calls down(1), which calls down(0). At 0 there is Go instead of a number, and then it is over.")),
    _order("turn_around", "glue", 'word = ""\nfor letter in "abc":\n    word = letter + word\nprint(word)', "cba",
           ("Womit fängt ein Text an, in den noch nichts gekommen ist?", "What does a text start with when nothing has been put into it yet?"),
           ("Jeder neue Buchstabe kommt vorn dran. So dreht sich das Wort um.", "Every new letter is put in front. That turns the word around.")),
    _print("piece", "cut", 'word = "SONAR"\nprint(word[1:3])', "ON", ("SON", "ONA"),
           ("Gezählt wird ab 0, und die zweite Zahl ist nicht mehr dabei.", "Counting starts at 0, and the second number is no longer included."),
           ("An Stelle 0 steht S, an 1 steht O, an 2 steht N. Vor der 3 ist Schluss.", "S is at position 0, O at 1, N at 2. It stops before the 3.")),
    _order("collect_list", "gather", "found = []\nfor n in range(3):\n    found.append(n)\nprint(found)", "[0, 1, 2]",
           ("Du brauchst zuerst eine leere Kiste.", "First you need an empty box."),
           ("Leere Liste, in jeder Runde etwas hinten anhängen, am Ende zeigen. Dieses Muster kommt überall vor.", "An empty list, add something at the end in every round, show it at the end. You will see this pattern everywhere.")),
    _gap("keep_some", "keep", "a = [4, 9, 2, 7]\nprint([n for n in a if n ‹1› ‹2›])", "[9, 7]", (">", "<", "4", "9"), (">", "4"),
         ("Was haben 9 und 7 gemeinsam, das 4 und 2 nicht haben?", "What do 9 and 7 have in common that 4 and 2 do not?"),
         ("Übrig bleibt nur, was größer als 4 ist. Die 4 selbst ist nicht größer als 4.", "Only what is greater than 4 stays. The 4 itself is not greater than 4.")),
    _print("own_things", "method", "class Tank:\n    def __init__(self):\n        self.air = 5\n\n    def use(self):\n        self.air = self.air - 2\n\ntank = Tank()\ntank.use()\ntank.use()\nprint(tank.air)", "1", ("3", "5"),
           ("Der Tank merkt sich seine Luft. Wie oft wird sie weniger?", "The tank remembers its air. How many times does it go down?"),
           ("Der Tank beginnt mit 5, und jedes use() nimmt 2 weg.", "The tank starts with 5, and every use() takes away 2.")),
)
BY_KEY = {riddle.key: riddle for riddle in RIDDLES}


def overview():
    """Alle Rätsel für die Oberfläche, ohne die Antworten. after: Nummer der Mission davor"""
    from . import missions
    order = [m.key for m in missions.MISSIONS]
    texts = {"print": tr("Was gibt dieses Programm aus?", "What does this program print?"),
             "order": tr("Bring die Zeilen in die richtige Reihenfolge. Das Programm soll das hier ausgeben:", "Put the lines in the right order. The program should print this:"),
             "gap": tr("Füll die Lücken. Das Programm soll das hier ausgeben:", "Fill in the gaps. The program should print this:")}
    return [{"key": r.key, "after": order.index(r.after), "kind": r.kind, "question": texts[r.kind], "code": "" if r.kind == "order" else r.code,
             "shows": "" if r.kind == "print" else r.shows, "cards": r.cards(), "gaps": len(r.fills)} for r in RIDDLES]


def reward(riddle):
    """Halb so viel wie die Mission davor."""
    from . import missions
    return {item: max(1, amount // 2) for item, amount in missions.REWARDS.get(riddle.after, {}).items()}


def solve(world, key, answer):
    """Prüft eine Antwort. Beim ersten Mal gibt es Rohstoffe dafür. None: Dieses Rätsel ist noch nicht dran."""
    from . import missions
    riddle = BY_KEY.get(key) if isinstance(key, str) else None
    if riddle is None or [m.key for m in missions.MISSIONS].index(riddle.after) >= world.mission:
        return None
    if answer != riddle.solution:
        return {"right": False, "text": pick(riddle.hint), "reward": []}
    gain = {} if key in world.riddles else reward(riddle)
    world.riddles.add(key)
    for item, amount in gain.items():
        world.items[item] += amount
    return {"right": True, "text": pick(riddle.why), "reward": list(gain.items())}
