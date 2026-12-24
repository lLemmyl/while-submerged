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
    "larger": ("def larger(a, b):\n    return max(a, b)", (
        "max() sucht den größten Wert heraus und ist in Python schon eingebaut. Trotzdem war deine Arbeit nicht umsonst: Jetzt weißt du, was darin passiert.",
        "max() picks the largest value and is already built into Python. Your work was not wasted, though: now you know what happens inside.")),
    "count_all": ("from collections import Counter\n\ndef count_all(words):\n    return Counter(words)", (
        "Zählen braucht man so oft, dass Python ein fertiges Werkzeug dafür mitbringt: Counter. Es liefert eine Tabelle, mit der du genauso arbeitest wie mit deiner eigenen.",
        "Counting is needed so often that Python comes with a ready-made tool for it: Counter. It gives you a table that you use just like your own.")),
    "richest": ("def richest(stock):\n    return max(stock, key=stock.get)", (
        "max() vergleicht normalerweise die Dinge selbst. Mit key= sagst du, wonach verglichen wird. Hier fragt stock.get zu jedem Namen die Menge ab, und der Name mit der größten gewinnt.",
        "max() normally compares the things themselves. With key= you say what to compare by. Here stock.get looks up the amount for every name, and the name with the largest one wins.")),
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
    "top_three": ("def top_three(stock):\n    return sorted(stock, key=stock.get, reverse=True)[:3]", (
        "Eine Tabelle lässt sich direkt sortieren, dabei kommen ihre Namen heraus. key=stock.get sortiert sie nach der Menge, und reverse=True fängt mit dem Größten an.",
        "A table can be sorted directly, and its names come out. key=stock.get sorts them by amount, and reverse=True starts with the largest.")),
}


def entry(key):
    """[Programm, Erklärung] oder None"""
    return [spoken(key, BETTER[key][0]), pick(BETTER[key][1])] if key in BETTER else None
