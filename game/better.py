"""„Geht auch so“: ein zweiter Weg für eine geschaffte Mission, freiwillig und mit Erklärung.

Schlüssel der Mission -> (Programm, Erklärung). Der Test probiert jedes Programm aus. Neues wird hier erklärt und nirgends vorausgesetzt.
"""
from .lang import pick
from .solutions import spoken

BETTER = {
    "sentence": ("print(\"I have\", count(Item.NODULE), \"nodules\")", (
        "print() darf mehrere Dinge auf einmal bekommen, getrennt durch Kommas. Es setzt von selbst Leerzeichen dazwischen. Das ist kürzer. Der Text mit f davor ist übersichtlicher, sobald ein Satz mehrere Lücken hat.",
        "print() can take several things at once, separated by commas. It puts spaces in between by itself. That is shorter. The text with an f in front is clearer once a sentence has several gaps.")),
    "fix_range": ("for number in range(2, 21, 2):\n    print(number)", (
        "range() kennt noch eine dritte Zahl: die Schrittweite. So zählt die Schleife gleich in Zweierschritten, und es gibt nichts mehr zu verdoppeln.",
        "range() knows a third number: the size of the step. That way the loop counts in twos straight away and there is nothing left to double.")),
    "compare": ("print(\"OK\" if count(Item.NODULE) > 20 else \"Nope\")", (
        "if und else passen auch in eine einzige Zeile. Vorn steht, was bei Ja herauskommt, hinten, was bei Nein herauskommt. Das lohnt sich nur bei kurzen Dingen. Sobald mehrere Befehle dazugehören, bleibt die lange Form besser lesbar.",
        "if and else also fit on a single line. In front is what you get for yes, at the end what you get for no. That is only worth it for short things. As soon as several commands belong to it, the long form stays easier to read.")),
    "every_second": ("for i in range(0, 10, 2):\n    print(i)", (
        "Statt jede Zahl anzusehen und die Hälfte wegzulassen, kannst du gleich in Zweierschritten zählen: Die dritte Zahl bei range() ist die Schrittweite. Der Rest mit % bleibt trotzdem nützlich, denn er funktioniert auch bei Feldern und bei allem, was nicht der Reihe nach kommt.",
        "Instead of looking at every number and leaving out half of them, you can count in twos straight away: the third number in range() is the size of the step. The remainder with % is still useful, because it also works for tiles and for anything that does not come in order.")),
    "skip": ("for n in range(10):\n    if n % 3 != 0:\n        print(n)", (
        "Du kannst die Frage auch umdrehen: Nicht „Wann überspringe ich?“, sondern „Wann schreibe ich?“. Dann brauchst du kein continue. Mit continue bleibt der Code dafür flacher, wenn danach noch viel kommt.",
        "You can also turn the question around: not “When do I skip?” but “When do I print?”. Then you don’t need continue. With continue, on the other hand, the code stays flatter if a lot follows.")),
    "larger": ("def larger(a, b):\n    return max(a, b)", (
        "max() sucht den größten Wert heraus und ist in Python schon eingebaut. Trotzdem war deine Arbeit nicht umsonst: Jetzt weißt du, was darin passiert.",
        "max() picks the largest value and is already built into Python. Your work was not wasted, though: now you know what happens inside.")),
    "repair_1": ("def middle(a, b):\n    return (a + b) / 2", (
        "Hinter return darf eine ganze Rechnung stehen, dann brauchst du keine Variable dafür. Die Klammern sind wichtig: Ohne sie würde Python zuerst b durch 2 teilen, denn Mal und Geteilt kommen vor Plus und Minus.",
        "A whole calculation may follow return, then you don’t need a variable for it. The brackets matter: without them Python would divide b by 2 first, because times and divided by come before plus and minus.")),
    "count_all": ("from collections import Counter\n\ndef count_all(words):\n    return Counter(words)", (
        "Zählen braucht man so oft, dass Python ein fertiges Werkzeug dafür mitbringt: Counter. Es liefert eine Tabelle, mit der du genauso arbeitest wie mit deiner eigenen.",
        "Counting is needed so often that Python comes with a ready-made tool for it: Counter. It gives you a table that you use just like your own.")),
    "richest": ("def richest(stock):\n    return max(stock, key=stock.get)", (
        "max() vergleicht normalerweise die Dinge selbst. Mit key= sagst du, wonach verglichen wird. Hier fragt stock.get zu jedem Namen die Menge ab, und der Name mit der größten gewinnt.",
        "max() normally compares the things themselves. With key= you say what to compare by. Here stock.get looks up the amount for every name, and the name with the largest one wins.")),
    "countdown": ("def countdown(number):\n    for now in range(number, -1, -1):\n        print(now)\n\ncountdown(3)", (
        "Ein Countdown geht auch mit einer Schleife: range() zählt rückwärts, wenn die Schrittweite -1 ist. Das Ende gehört wie immer nicht dazu, deshalb steht dort -1 und nicht 0. Für einfaches Zählen ist die Schleife der übliche Weg. Eine Funktion, die sich selbst aufruft, lohnt sich, wenn ein Problem kleinere Probleme derselben Art enthält.",
        "A countdown also works with a loop: range() counts backwards if the size of the step is -1. As always, the end is not included, so it says -1 there and not 0. For simple counting, the loop is the usual way. A function that calls itself is worth it when a problem contains smaller problems of the same kind.")),
    "outside": ("def harvest():\n    collect()\n    return 1\n\nharvests = 0\nfor i in range(3):\n    harvests += harvest()\nprint(harvests)", (
        "Ohne global geht es, wenn die Funktion ihr Ergebnis mit return zurückgibt und draußen gezählt wird. Viele schreiben es lieber so: Dann sieht man an einer einzigen Stelle, wer die Variable verändert.",
        "It works without global if the function hands back its result with return and the counting happens outside. Many people prefer it this way: then you can see in one single place who changes the variable.")),
    "alphabet": ("from string import ascii_lowercase\n\nabc = ascii_lowercase\nprint(abc.index(\"c\"))\nprint(abc[5])", (
        "Das Alphabet musst du nicht abtippen. Python bringt es mit: ascii_lowercase aus dem Modul string enthält alle 26 Kleinbuchstaben. So kann auch keiner vergessen werden.",
        "You don’t have to type the alphabet. Python comes with it: ascii_lowercase from the module string contains all 26 small letters. That way none can be forgotten.")),
    "glue": ("print(\"ha\" * 3)", (
        "Python kann Text malnehmen: Er wird dann so oft aneinandergehängt. Das klappt nur, wenn immer dasselbe kommt. Soll jede Runde etwas anderes dazukommen, brauchst du weiter die Schleife.",
        "Python can multiply text: it is then joined together that many times. This only works if it is always the same. If something different is to be added each round, you still need the loop.")),
    "is_prime": ("def is_prime(number):\n    return all(number % other != 0 for other in range(2, number))\n\nprint(is_prime(7))", (
        "all() heißt „alle“: Es antwortet nur dann mit True, wenn jede einzelne Prüfung stimmt. Lies die Zeile als Satz: Bei allen kleineren Zahlen bleibt ein Rest.",
        "all() answers True only if every single check is true. Read the line as a sentence: for all smaller numbers there is a remainder.")),
    "side_by_side": ("def bill(amounts, prices):\n    return sum(amount * price for amount, price in zip(amounts, prices))", (
        "sum() zählt zusammen, was die Schleife in der Klammer der Reihe nach ausrechnet. So brauchst du keine eigene Variable für die Summe.",
        "sum() adds up what the loop inside the brackets works out one after the other. So you don’t need a variable of your own for the total.")),
    "repair_2": ("def longest(words):\n    return max(words, key=len, default=\"\")", (
        "Auch hier hilft max(). key=len heißt: Vergleiche die Länge. default sagt, was gilt, wenn die Liste leer ist.",
        "max() helps here, too. key=len means: compare the length. default says what counts if the list is empty.")),
    "kinds": ("things = set()\nfor x in range(get_size()):\n    things.add(look())\n    move(East)\nprint(len(things))", (
        "Statt erst alles in eine Liste zu legen und dann auszusortieren, kannst du gleich in einer Menge sammeln. Doppeltes nimmt sie gar nicht erst auf. Hinein kommt etwas mit .add() statt mit .append().",
        "Instead of putting everything into a list first and sorting it out later, you can collect in a set right away. It does not even take duplicates. Things go in with .add() instead of .append().")),
    "average": ("from statistics import mean\n\ndef average(numbers):\n    return round(mean(numbers), 1)", (
        "Für Durchschnitt, Mittelwert und Ähnliches gibt es ein eigenes Modul: statistics. mean() heißt „Mittelwert“ und rechnet genau das aus, was du mit sum() und len() geschrieben hast.",
        "There is a module of its own for averages and the like: statistics. mean() works out exactly what you wrote with sum() and len().")),
    "top_three": ("def top_three(stock):\n    return sorted(stock, key=stock.get, reverse=True)[:3]", (
        "Eine Tabelle lässt sich direkt sortieren, dabei kommen ihre Namen heraus. key=stock.get sortiert sie nach der Menge, und reverse=True fängt mit dem Größten an.",
        "A table can be sorted directly, and its names come out. key=stock.get sorts them by amount, and reverse=True starts with the largest.")),
    "full_tank": ("class Tank:\n    def __init__(self, room):\n        self.room = room\n        self.level = 0\n\n    def fill(self, amount):\n        self.level = min(self.level + amount, self.room)\n        return self.level\n\n    def free(self):\n        return self.room - self.level", (
        "min() nimmt den kleineren von zwei Werten. Hier heißt das: so viel, wie zusammenkommt, aber höchstens so viel, wie hineinpasst. Mit max() begrenzt du genauso nach unten, damit zum Beispiel nichts unter null fällt.",
        "min() takes the smaller of two values. Here that means: as much as there is in total, but at most as much as fits in. With max() you set a lower limit in the same way, so that nothing drops below zero, for example.")),
}


def entry(key):
    """[Programm, Erklärung] oder None"""
    return [spoken(key, BETTER[key][0]), pick(BETTER[key][1])] if key in BETTER else None
