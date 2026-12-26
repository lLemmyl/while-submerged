"""Die Fragen zu „Weiter vorn einsteigen“ und was die Antworten bedeuten. Einstiege und Sprung stehen in headstart.py.

Neun Themen (TOPICS), jedes baut auf den vorigen auf. Nach jeder Antwort wird neu geschätzt, wie weit jemand kommt, und die nächste Frage
liegt da, wo es noch offen ist: Nach guten Antworten wird es schwerer, sonst leichter. Ein Ausrutscher oder ein Glückstreffer entscheidet deshalb nichts.

Fragen (kind): "print" = Was gibt das Programm aus? "gap" = Füll die Lücken. "line" = Schreib die fehlende Zeile selbst.
Die Tests führen jedes Programm wirklich aus: Genau eine Antwort muss stimmen. Eine selbst geschriebene Zeile wird ausgeführt, jeder Weg zählt.
"""
import os
import random
import shutil
import tempfile
from dataclasses import dataclass

from . import practice, trials
from .engine import Session
from .lang import pick
from .world import World

LEAST, MOST = 4, 10   # So viele Fragen sind es mindestens und höchstens
LONGEST_LINE = 200    # Zeichen in einer selbst geschriebenen Zeile
LINE = "‹1›"          # Hier fehlt bei "line" die Zeile


@dataclass
class Question:
    key: str
    topic: int            # Nummer in TOPICS, ab 1
    kind: str
    code: str
    shows: str            # was das richtige Programm ausgibt
    cards: tuple          # "print": falsche Ausgaben, "gap": alle Kärtchen
    answer: tuple         # "gap": was in die Lücken gehört, "line": eine richtige Zeile
    why: tuple            # für „Deine Antworten“ am Ende
    task: tuple = None    # was die Zeile tun soll, oder was man zum Programm wissen muss
    before: str = ""      # läuft unsichtbar davor, zum Beispiel ein Befehl der Drohne zum Nachstellen
    after: str = ""       # läuft unsichtbar danach und prüft, ob alles stimmt
    others: tuple = ()    # "line": ((statt, hiermit, Ausgabe), ...). Mit anderen Werten muss die Zeile auch stimmen

    @property
    def solution(self):
        return [self.shows] if self.kind == "print" else list(self.answer)

    def filled(self, tiles):
        code = self.code
        for number, tile in enumerate(tiles, 1):
            code = code.replace(f"‹{number}›", tile)
        return code

    def public(self):
        """Für die Oberfläche, ohne die Antwort."""
        cards = [self.shows, *self.cards] if self.kind == "print" else list(self.cards)
        random.Random(self.key).shuffle(cards)
        return {"key": self.key, "kind": self.kind, "code": self.code, "cards": cards, "task": pick(self.task) if self.task else "",
                "shows": "" if self.kind == "print" else self.shows}


# (Name, was dazugehört). Der Name steht im Ergebnis: „Das kannst du: …“
TOPICS = (
    (("Schleifen", "Loops"), ("for, range und while True", "for, range and while True")),
    (("Variablen und if", "Variables and if"), ("Werte merken, rechnen, entscheiden", "values, calculating, deciding")),
    (("Bedingungen", "Conditions"), ("and, or, while mit einer Frage", "and, or, while with a question")),
    (("Eigene Befehle", "Your own commands"), ("def, aufrufen, break", "def, calling, break")),
    (("Zählen und Angaben", "Counting and parameters"), ("Parameter, Schleife in der Schleife", "parameters, a loop inside a loop")),
    (("Listen und return", "Lists and return"), ("zurückgeben, auspacken, None", "giving back, unpacking, None")),
    (("Tabellen und Rekursion", "Tables and recursion"), ("Dictionary, Listen durchgehen", "dictionaries, going through lists")),
    (("Texte und Sortieren", "Texts and sorting"), ("Buchstaben durchgehen, sorted", "going through letters, sorted")),
    (("Texte zerlegen", "Taking texts apart"), ("ausschneiden, split, try", "slicing, split, try")),
)


def _print(key, topic, code, shows, wrong, why, task=None, before=""):
    return Question(key, topic, "print", code, shows, wrong, (), why, task, before)


def _gap(key, topic, code, shows, cards, answer, why, task=None):
    return Question(key, topic, "gap", code, shows, cards, answer, why, task)


def _line(key, topic, code, shows, answer, why, task, others=(), before="", after=""):
    return Question(key, topic, "line", code, shows, (), (answer,), why, task, before, after, others)


QUESTIONS = (
    _print("two_lines", 1, 'print("A")\nfor i in range(2):\n    print("B")\n    print("C")', "A\nB\nC\nB\nC", ("A\nB\nB\nC\nC", "A\nB\nC", "A\nB\nC\nA\nB\nC"),
           ("Beide eingerückten Zeilen gehören zur Schleife. Sie laufen zusammen, zweimal hintereinander.", "Both indented lines belong to the loop. They run together, twice in a row.")),
    _gap("make_loop", 1, 'for i in ‹1›(3):\n    ‹2›("Ping")', "Ping\nPing\nPing", ("range", "print", "while", "loop"), ("range", "print"),
         ("range(3) macht drei Runden, und print zeigt in jeder davon Ping.", "range(3) makes three rounds, and print shows Ping in each of them.")),
    _line("four_times", 1, '‹1›\n    print("Ping")', "Ping\nPing\nPing\nPing", "for i in range(4):",
          ("Mit for i in range(4): läuft die eingerückte Zeile viermal. Der Doppelpunkt am Ende gehört dazu.", "With for i in range(4): the indented line runs four times. The colon at the end belongs there.")
          , ("Ping soll viermal erscheinen. Welche Zeile fehlt?", "Ping should appear four times. Which line is missing?")),
    _print("after_loop", 1, 'for i in range(3):\n    print("A")\nprint("B")', "A\nA\nA\nB", ("A\nB\nA\nB\nA\nB", "A\nB", "A\nA\nA"),
           ("Nur die eingerückte Zeile wird wiederholt. B steht wieder ganz links und kommt danach einmal.", "Only the indented line is repeated. B is back at the left edge and comes once afterwards.")),

    _print("add_two", 2, 'ore = 3\nore = ore + 2\nprint("ore")\nprint(ore)', "ore\n5", ("5\n5", "ore\n3", "ore\nore + 2"),
           ("In Anführungszeichen ist es nur ein Wort. Ohne schaut Python nach, was gerade in ore steckt: 3 + 2.", "In quotation marks it is just a word. Without them Python looks up what is in ore right now: 3 + 2.")),
    _print("not_enough", 2, 'ore = 4\nif ore > 5:\n    print("A")\nelse:\n    print("B")\nprint("C")', "B\nC", ("A\nC", "B", "A\nB\nC"),
           ("4 ist nicht größer als 5, also ist else dran. C steht ganz links und kommt in jedem Fall.", "4 is not greater than 5, so it is else's turn. C is at the left edge and comes in any case.")),
    _line("double_it", 2, "coins = 7\n‹1›\nprint(coins)", "14", "coins = coins * 2",
          ("coins = coins * 2 rechnet mit dem alten Wert und merkt sich den neuen. Kürzer geht es mit coins *= 2.", "coins = coins * 2 calculates with the old value and remembers the new one. coins *= 2 is shorter."),
          ("In coins soll danach doppelt so viel stecken, egal wie viel es vorher war.", "Afterwards coins should hold twice as much, no matter how much it was before."), (("7", "20", "40"),)),
    _gap("say_number", 2, 'n = 5\nprint(‹1›"‹2› Ping")', "5 Ping", ("f", "{n}", "n", "(n)"), ("f", "{n}"),
         ("Mit einem f vor dem Text setzt Python an die Stelle von {n} den Wert ein.", "With an f in front of the text, Python puts the value in place of {n}.")),

    _print("and_or", 3, 'n = 4\nif n > 2 or n > 6:\n    print("A")\nif n > 2 and n > 6:\n    print("B")\nprint("C")', "A\nC", ("A\nB\nC", "C", "B\nC"),
           ("4 ist größer als 2, aber nicht größer als 6. Bei or reicht eins davon, bei and muss beides stimmen.", "4 is greater than 2, but not greater than 6. With or, one of them is enough, with and both have to be true.")),
    _print("times_three", 3, "n = 1\nwhile n < 10:\n    n = n * 3\nprint(n)", "27", ("9", "10", "3\n9\n27"),
           ("Bei 9 heißt die Antwort auf n < 10 noch Ja, also gibt es eine weitere Runde. Erst bei 27 ist Schluss.", "At 9 the answer to n < 10 is still Yes, so there is one more round. It only ends at 27.")),
    _line("wait_until", 3, '‹1›\n    wait(1)\nprint("Ping")', "Ping", "while measure() < 50:",
          ("while measure() < 50: wartet Sekunde um Sekunde, solange es noch zu kalt ist.", "while measure() < 50: waits second by second as long as it is still too cold."),
          ("measure() misst die Temperatur, wait(1) wartet eine Sekunde. Ping soll kommen, sobald es mindestens 50 Grad sind.",
           "measure() takes the temperature, wait(1) waits one second. Ping should come as soon as it is at least 50 degrees."),
          (("heat = 20", "heat = 50", "Ping"), ("heat = 20", "heat = 31", "Ping")),
          "heat = 20\nstart = heat\ndef measure():\n    return heat\ndef wait(seconds):\n    global heat\n    heat += seconds\n    if heat > 60:\n        raise SystemExit\n",
          "\nif heat != 50:\n    print(heat)"),
    _gap("in_between", 3, "for n in range(8):\n    if (n ‹1› 2) ‹2› (n ‹3› 6):\n        print(n)", "3\n4\n5", (">", "<", "and", "or"), (">", "and", "<"),
         ("Größer als 2 und zugleich kleiner als 6: Das sind 3, 4 und 5.", "Greater than 2 and at the same time less than 6: that is 3, 4 and 5.")),

    _print("call_twice", 4, 'def ping():\n    print("A")\n\nprint("B")\nping()\nping()', "B\nA\nA", ("A\nB\nA\nA", "A\nB\nA", "B"),
           ("Mit def lernt Python den Befehl nur. Ausgeführt wird er erst da, wo er aufgerufen wird: zweimal ganz unten.", "With def, Python only learns the command. It runs where it is called: twice at the very bottom.")),
    _line("use_it", 4, 'def ping():\n    print("Ping")\n    print("Pong")\n\n‹1›', "Ping\nPong", "ping()",
          ("Ein Befehl läuft, sobald sein Name mit Klammern dasteht: ping()", "A command runs as soon as its name is written with brackets: ping()"),
          ("Der Befehl ping soll einmal laufen.", "The command ping should run once."), (("Pong", "Boom", "Ping\nBoom"),)),
    _print("to_the_edge", 4, 'while move(North):\n    print("A")\nprint("B")', "A\nA\nB", ("A\nA\nA\nB", "A\nB", "B"),
           ("move sagt zweimal True. Beim dritten Mal ist der Rand da, es kommt False, und die Schleife ist zu Ende.", "move says True twice. The third time the edge is there, it says False, and the loop is over."),
           ("move(North) fährt ein Feld weiter und sagt True. Am Rand bleibt die Drohne stehen, dann sagt es False. Vor der Drohne sind noch zwei Felder frei.",
            "move(North) moves one tile and says True. At the edge the drone stays put and it says False. There are two free tiles left in front of the drone."),
           "left = 2\nNorth = 0\ndef move(way):\n    global left\n    left -= 1\n    return left >= 0\n"),
    _gap("get_out", 4, "n = 0\nwhile True:\n    n = n + 1\n    if n == 3:\n        ‹1›\n    print(n)\nprint(‹2›)", "1\n2\n3", ("break", "continue", "pass", "n"), ("break", "n"),
         ("break verlässt die Schleife sofort. Bei 3 wird darin nichts mehr ausgegeben, aber n ist danach noch 3.", "break leaves the loop at once. At 3 nothing more is shown inside it, but afterwards n is still 3.")),

    _print("grid", 5, "for x in range(1, 3):\n    for y in range(2):\n        print(x, y)", "1 0\n1 1\n2 0\n2 1", ("1 0\n2 1", "1 0\n2 0\n1 1\n2 1", "1 1\n1 2\n2 1\n2 2"),
           ("Für jedes x läuft die innere Schleife einmal ganz durch. range(1, 3) sind 1 und 2, range(2) sind 0 und 1.", "For every x the inner loop runs all the way through. range(1, 3) is 1 and 2, range(2) is 0 and 1.")),
    _line("add_up", 5, "total = 0\nfor i in range(1, 5):\n    ‹1›\nprint(total)", "10", "total += i",
          ("total += i zählt in jeder Runde die Zahl dazu: 1 + 2 + 3 + 4.", "total += i adds the number in every round: 1 + 2 + 3 + 4."),
          ("total soll am Ende die Summe aller Zahlen sein, die i war.", "At the end, total should be the sum of all the numbers that i has been."), (("5", "4", "6"), ("1, 5", "2, 8", "27"))),
    _gap("give_number", 5, "def show(‹1›):\n    print(‹2› * 2)\n\nshow(3)\nshow(5)", "6\n10", ("n", "3", '"n"', "5"), ("n", "n"),
         ("In der Klammer bei def steht ein Name. Bei jedem Aufruf steckt darin, was man übergibt.", "The bracket after def holds a name. With every call it contains whatever you pass on.")),
    _print("left_out", 5, "for i in range(5):\n    if i % 2 == 0:\n        continue\n    print(i)", "1\n3", ("0\n2\n4", "1\n2\n3\n4", "1\n3\n5"),
           ("i % 2 ist der Rest beim Teilen durch 2. Bei geraden Zahlen ist er 0, und continue überspringt den Rest der Runde.", "i % 2 is what is left over when dividing by 2. For even numbers it is 0, and continue skips the rest of the round.")),

    _print("twice", 6, "def twice(n):\n    return n * 2\n\nprint(twice(3) + twice(1))", "8", ("6\n2", "62", "7"),
           ("An die Stelle eines Aufrufs tritt, was zurückkommt: 6 + 2.", "A call is replaced by what comes back: 6 + 2.")),
    _line("bigger", 6, "def bigger(a, b):\n    if a > b:\n        return a\n    ‹1›\n\nprint(bigger(2, 5))", "5", "return b",
          ("return b. Ist a größer, war der Befehl schon vorher zu Ende, also braucht es hier kein else.", "return b. If a is greater, the command is already over, so there is no need for else here."),
          ("bigger soll immer die größere der beiden Zahlen zurückgeben.", "bigger should always give back the greater of the two numbers."), (("2, 5", "4, 9", "9"), ("2, 5", "7, 3", "7"))),
    _print("list_facts", 6, "numbers = [4, 9, 2]\na, b, c = numbers\nprint(b, max(numbers), sum(numbers))", "9 9 15", ("4 9 15", "9 9 3", "9 2 15"),
           ("a, b und c bekommen der Reihe nach 4, 9 und 2. max ist die größte Zahl, sum alle zusammen.", "a, b and c get 4, 9 and 2 in this order. max is the greatest number, sum is all of them together.")),
    _gap("nothing_there", 6, 'def find(n):\n    if n > 5:\n        return n\n\nif find(3) ‹1›:\n    print("Ping")\nprint(find(8) ‹2› 1)', "Ping\n9", ("is None", "== 0", "+", "is not None"), ("is None", "+"),
         ("Endet ein Befehl ohne return, kommt None zurück. Das ist nicht 0, sondern: nichts da.", "If a command ends without return, None comes back. That is not 0, it means: nothing there.")),

    _print("price_list", 7, 'price = {"ore": 3, "relic": 9}\nprice["ore"] = 5\nprint(price["ore"], price.get("glass", 0))', "5 0", ("3 0", "5 None", "8 0"),
           ("Das Gleichheitszeichen ersetzt den alten Eintrag. glass gibt es nicht, also nimmt .get() den Wert nach dem Komma.", "The equals sign replaces the old entry. There is no glass, so .get() takes the value after the comma.")),
    _line("each_entry", 7, 'store = {"ore": 3, "glass": 8}\n‹1›\n    print(name, amount)', "ore 3\nglass 8", "for name, amount in store.items():",
          (".items() gibt die Einträge paarweise heraus, und for packt jedes Paar in zwei Namen aus.", ".items() hands out the entries in pairs, and for unpacks every pair into two names."),
          ("Jeder Eintrag aus store soll in einer eigenen Zeile stehen.", "Every entry of store should be in a line of its own."), (('"glass": 8', '"pearl": 1, "coin": 2', "ore 3\npearl 1\ncoin 2"),)),
    _print("dive", 7, 'def dive(n):\n    if n == 0:\n        return\n    print(n)\n    dive(n - 1)\n\ndive(3)\nprint("A")', "3\n2\n1\nA", ("3\n2\n1\n0\nA", "3\nA", "3\n2\n1"),
           ("dive ruft sich selbst mit einer kleineren Zahl auf. Bei 0 kommt return, und alle Aufrufe sind zu Ende.", "dive calls itself with a smaller number. At 0 there is return, and all the calls are over.")),
    _gap("best_one", 7, "numbers = [5, 2, 8, 3]\nbest = numbers[0]\nfor n in ‹1›:\n    if n > best:\n        best = ‹2›\nprint(best)", "8", ("numbers", "n", "best", "numbers[0]"), ("numbers", "n"),
         ("Die Schleife geht jede Zahl der Liste durch, und best merkt sich die größte bis dahin.", "The loop goes through every number in the list, and best remembers the greatest one so far.")),

    _print("pass_on", 8, "def show(n):\n    print(n)\n\ndef run(job):\n    job(1)\n    job(2)\n\nrun(show)", "1\n2", ("show\nshow", "1", "job\njob"),
           ("Ohne Klammern wird show nicht ausgeführt, sondern weitergegeben. In run heißt es dann job.", "Without brackets show is not run but passed on. Inside run it is then called job.")),
    _line("turn_round", 8, 'word = "abc"\nnew = ""\nfor letter in word:\n    ‹1›\nprint(new)', "cba", "new = letter + new",
          ("new = letter + new setzt jeden Buchstaben vorn an. So dreht sich das Wort um.", "new = letter + new puts every letter in front. That turns the word around."),
          ("new soll am Ende das Wort rückwärts sein.", "At the end, new should be the word backwards."), (('"abc"', '"SONAR"', "RANOS"),)),
    _gap("letter_at", 8, 'word = "SONAR"\nprint(word[‹1›], word.index(‹2›))', "N 4", ("2", "3", '"R"', '"N"'), ("2", '"R"'),
         ("Gezählt wird ab 0: S, O, N. index sagt umgekehrt, an welcher Stelle etwas steht.", "Counting starts at 0: S, O, N. index tells you the other way round where something is.")),
    _print("sorted_copy", 8, "a = [3, 1, 2]\nb = sorted(a)\nprint(a[0], b[0], 2 in a)", "3 1 True", ("1 1 True", "3 1 1", "3 3 True"),
           ("sorted macht eine neue, sortierte Liste. a bleibt, wie es war. 2 in a fragt, ob die 2 vorkommt.", "sorted makes a new, sorted list. a stays as it was. 2 in a asks whether there is a 2.")),

    _print("date", 9, 'text = "12-7-30"\nparts = text.split("-")\nprint(len(parts), parts[1] + parts[2])', "3 730", ("3 37", "2 730", "3 127"),
           ("split macht aus dem Text eine Liste aus drei Texten. Texte werden mit + aneinandergehängt, nicht ausgerechnet.", "split turns the text into a list of three texts. Texts are joined with +, not calculated.")),
    _line("collect_odd", 9, "found = []\nfor n in range(6):\n    if n % 2 == 1:\n        ‹1›\nprint(found)", "[1, 3, 5]", "found.append(n)",
          ("found.append(n) hängt n hinten an die Liste an.", "found.append(n) adds n to the end of the list."),
          ("In found sollen alle Zahlen landen, die durch das if kommen.", "All the numbers that get past the if should end up in found."), (("== 1", "== 0", "[0, 2, 4]"),)),
    _gap("caught", 9, '‹1›:\n    n = int("a7")\n‹2› ValueError:\n    n = 0\nprint(n)', "0", ("try", "except", "if", "else"), ("try", "except"),
         ("Aus „a7“ wird keine Zahl, das gibt einen ValueError. except fängt ihn ab, und es geht weiter.", "“a7” is not a number, which causes a ValueError. except catches it, and things carry on.")),
    _print("pieces", 9, 'word = "HARBOR"\nprint(word[1:4], word[-1], word.replace("R", ""))', "ARB R HABO", ("HARB R HABO", "ARBO R HABO", "ARB H HABO"),
           ("Gezählt wird ab 0, und die zweite Zahl ist nicht mehr dabei. -1 ist der letzte Buchstabe, und replace ersetzt jedes R durch nichts.", "Counting starts at 0, and the second number is not included. -1 is the last letter, and replace swaps every R for nothing.")),
)
BY_KEY = {q.key: q for q in QUESTIONS}


# ------------------------------------------------------------- Stimmt die Antwort?
_tried = {}   # (Frage, Zeile) -> ob sie stimmt. Nach jeder Antwort wird der ganze Test neu ausgewertet, laufen muss eine Zeile dafür nur einmal


def _output(code):
    """Was ein kurzes Programm ausgibt, oder None, wenn es abbricht oder nicht fertig wird. Es läuft wie jeder Probelauf in einem eigenen Ordner."""
    folder = tempfile.mkdtemp(prefix="submerged-")
    try:
        with open(os.path.join(folder, "main.py"), "w", encoding="utf-8") as f:
            f.write(code)
        world = World(1)
        for nap in (trials.NAP, 2 * trials.NAP, None):
            session = Session(world, folder, "main.py", realtime=False, max_time=60, trace=[], answers=())
            alive = trials.follow(session, lambda: False, nap)
            session.stop()
            if alive is not None:
                break
        run = trials.Run(session, world, folder)
        return run.text if alive and run.ended and not run.error else None
    finally:
        shutil.rmtree(folder, ignore_errors=True)


def _works(question, line):
    """Führt das Programm mit dieser Zeile aus, danach mit anderen Werten. Sonst ginge auch eine Zeile, die nur die Antwort hinschreibt."""
    for old, new, shows in (("", "", question.shows), *question.others):
        parts = [part.replace(old, new) if old else part for part in (question.before, question.code)]
        if _output(parts[0] + parts[1].replace(LINE, line) + question.after) != shows:
            return False
    return True


def right(key, answer):
    """Ob die Antwort stimmt. answer: Liste aus Texten, wie sie die Oberfläche schickt. None: „Weiß ich nicht“"""
    question = BY_KEY.get(key) if isinstance(key, str) else None
    if question is None or not isinstance(answer, list) or not all(isinstance(text, str) for text in answer):
        return False
    if question.kind != "line":
        return answer == question.solution
    line = answer[0].strip() if len(answer) == 1 else ""
    if not line or "\n" in line or len(line) > LONGEST_LINE:
        return False
    if (key, line) not in _tried:
        if len(_tried) > 500:
            _tried.clear()
        _tried[key, line] = line == question.answer[0] or _works(question, line)
    return _tried[key, line]


# ------------------------------------------------------------- Schätzen
# Wie wahrscheinlich eine richtige Antwort ist: wenn man das Thema kann, und wenn nicht (geraten)
KNOWS, GUESSES = 0.92, {"print": 0.27, "gap": 0.15, "line": 0.04}
UNSURE = 0.03, 0.45   # „Weiß ich nicht“, wenn man es kann und wenn nicht
SURE = 0.72           # So sicher muss sein, dass jemand ein Thema kann. Zu weit vorn ist schlimmer als etwas zu weit hinten


def _chances(answers, base):
    """Für jede Zahl von Themen, wie wahrscheinlich jemand genau so viele kann. base: So viele gelten schon als gekonnt."""
    chances = [0.0] * base + [1.0] * (len(TOPICS) + 1 - base)
    for key, answer in answers:
        question = BY_KEY[key]
        good = answer is not None and right(key, answer)
        for known in range(base, len(chances)):
            can = known >= question.topic
            if answer is None:
                chances[known] *= UNSURE[not can]
            else:
                chance = KNOWS if can else GUESSES[question.kind]
                chances[known] *= chance if good else 1 - chance
    total = sum(chances)
    return [c / total for c in chances]


def _able(chances, topic):
    """Wie wahrscheinlich jemand dieses Thema kann."""
    return sum(chances[topic:])


def _next(answers, chances, base, mix):
    """Die nächste Frage: aus dem Thema, bei dem es am ungewissesten ist, aber nie mehr als zwei über dem, was schon stimmte."""
    asked = {key for key, _ in answers}
    reach = max([base + 2, *(BY_KEY[key].topic + 2 for key, answer in answers if right(key, answer))])
    fresh = [q for q in QUESTIONS if q.key not in asked and base < q.topic <= reach]
    if not fresh:
        return None
    topic = min({q.topic for q in fresh}, key=lambda t: (round(abs(_able(chances, t) - 0.5), 6), t))
    pool, kinds = [q for q in fresh if q.topic == topic], [BY_KEY[key].kind for key, _ in answers]
    start = random.Random(f"{mix}{topic}").random()   # beim nächsten Mal andere Fragen, aber innerhalb eines Tests bleibt es dabei
    return min(pool, key=lambda q: (kinds.count(q.kind), (pool.index(q) / len(pool) + start) % 1))


def _twice(answers, known, base):
    """Ob beides zweimal belegt ist: dass jemand so weit kommt und dass es dahinter hakt. Einmal kann immer Zufall sein."""
    below = sum(right(key, answer) for key, answer in answers if known - 1 <= BY_KEY[key].topic <= known)
    above = sum(not right(key, answer) for key, answer in answers if known < BY_KEY[key].topic <= known + 2)
    return (below >= 2 or known == base) and (above >= 2 or known == len(TOPICS))


def step(answers, base=0, mix=0):
    """Wie es weitergeht. answers: [(Frage, Antwort), ...] bisher. Rückgabe: (nächste Frage oder None, wie viele Themen jemand kann, Chancen)"""
    chances = _chances(answers, base)
    known = max(t for t in range(base, len(TOPICS) + 1) if t == base or _able(chances, t) >= SURE)
    settled = all(not 1 - SURE < _able(chances, t) < SURE + 0.13 for t in range(base + 1, len(TOPICS) + 1)) and _twice(answers, known, base)
    done = len(answers) >= MOST or len(answers) >= LEAST and settled
    return None if done else _next(answers, chances, base, mix), known, chances
