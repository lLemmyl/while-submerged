"""Wie die Dinge aus dem Spiel im Code heißen: Erz = Item.ORE, Scheinwerfer = Upgrade.SIZE.

Alles kommt aus balance.py. So stimmen Rohstoffleiste, Upgrades, Vorschläge, Wörterbuch und Hilfe immer überein.
"""
import difflib
import re

from . import balance as B
from .lang import pick

# Klasse im Code -> {Name darin: Anzeigename (deutsch, englisch)}
NAMES = {
    "Item": {code: title for code, title, _ in B.ITEMS.values()},
    "Thing": {key.upper(): title for key, title in B.THINGS.items()},
    "Upgrade": {code: title for code, title, *_ in B.UPGRADES.values()},
    "Direction": {"North": ("Norden, oben", "Up"), "East": ("Osten, rechts", "Right"),
                  "South": ("Süden, unten", "Down"), "West": ("Westen, links", "Left")},
}


# Wie Anfänger die Richtungen nennen. Einzelne Buchstaben zählen nur in den Klammern von move() und swap()
DIRECTIONS = {word: code for code, words in {
    "North": "north nord norden noerdlich oben hoch rauf hinauf aufwaerts up upwards top n", "East": "east ost osten oestlich rechts right e o",
    "South": "south sued sueden suedlich suden unten runter hinunter abwaerts down downwards bottom s", "West": "west westen westlich links left w"}.items()
              for word in words.split()}


def direction(word):
    """North, East, South oder West zu Wörtern wie Nord, oben oder right, sonst None."""
    return DIRECTIONS.get(_plain(word))


def title(kind, name):
    """Der Anzeigename zu Item.ORE und so weiter."""
    return pick(NAMES[kind][name])


def needs(kind, name):
    """Das Upgrade, das man dafür braucht, oder None."""
    return B.THING_LOCKS.get(name.lower()) if kind == "Thing" else None


def _plain(text):
    text = text.lower()
    for umlaut, letters in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss")):
        text = text.replace(umlaut, letters)
    return re.sub(r"[^a-z]", "", text)


def meant(word, kinds=("Item", "Thing", "Upgrade"), rough=True):
    """Welchen Namen aus dem Code jemand mit seinem Wort meint, zum Beispiel ERZ -> ("Item", "ORE"). Sonst None.

    rough: auch bei kleinen Abweichungen wie Knolle statt Knollen. kinds: wo gesucht wird, das Wahrscheinlichste zuerst."""
    word = _plain(word)
    for kind in kinds:
        words = {_plain(name): code for code, titles in NAMES[kind].items() for name in (code, *titles)}
        if word in words:
            return kind, words[word]
    if rough and len(word) > 3:
        for kind in kinds:
            words = {_plain(name): code for code, titles in NAMES[kind].items() for name in titles}
            close = difflib.get_close_matches(word, words, 1, 0.8)
            if close:
                return kind, words[close[0]]
    return None


def used(code):
    """Alle Namen wie Item.ORE, die in diesem Code vorkommen, als (Klasse, Name)."""
    return list(dict.fromkeys((kind, name) for kind, name in re.findall(r"\b(Item|Thing|Upgrade)\.(\w+)", code) if name in NAMES[kind]))


def tables(english):
    """Das Verzeichnis fürs Wörterbuch im Handbuch."""
    heads = (("Item", "Rohstoffe und Teile im Code", "Resources and parts in code"), ("Thing", "Geräte und Gewächse im Code", "Devices and growing things in code"),
             ("Upgrade", "Upgrades im Code", "Upgrades in code"))
    return "".join(f"\n# {(german, other)[english]}\n" + "".join(f"| {titles[english]} | {kind}.{code}\n" for code, titles in NAMES[kind].items())
                   for kind, german, other in heads)
