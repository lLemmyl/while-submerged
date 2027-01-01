"""Bausteine für die Missionen in route1.py bis route4.py und topics.py.

Eine Mission bringt genau einen kleinen Schritt bei (höchstens zwei neue Dinge) oder stellt eine Köpfchen-Aufgabe:
nichts Neues, dafür ein Ziel, das man nur mit einem schlauen Programm erreicht.
text = nur die Aufgabe. pages = das Fenster „Erklärung“. hints und solution = erst in der Hilfe, in dieser Reihenfolge.
"""
import math
import re
from dataclasses import dataclass
from typing import Callable

from .checks import FORMS, show
from .lang import pick, tr
from .solutions import KNOWN, spoken

# Kapitel im Handbuch, in der Reihenfolge von docs.arrange()
(START, TROUBLE, GLOSSARY,                                                          # docs.py, faq.py
 FIRST, VALUES, LOOPING, DECIDING, DEFINING, LISTS, MISTAKES, PLANNING,             # course.py
 TEXT, NESTED, FUNCTIONS_2, LISTS_2, SEARCHING, MODULES, OUTSIDE,                   # advanced.py
 CHEATSHEET, MOVING, DRILLS, CRYSTALS, BEACONS, SIGNALS, SONAR, FLEET, SHOPPING,    # docs.py
 MUSSELS, MARKET, WORKSHOP, EVENTS) = range(31)

# Jede Stufe dieser Upgrades verdoppelt den Ertrag. So bleibt ein Ziel immer gleich schwer.
DOUBLES = {"nodule": ("nodules", 0), "ore": ("drills", 1), "crystal": ("crystals", 1), "relic": ("sonar", 1),
           "pearl": ("mussels", 1), "coin": ("market", 1)}


def P(names, title, what, form, how, words):
    """Eine Seite der Erklärung. names: was danach als erklärt gilt (Befehle und Schlüssel aus checks.FORMS).

    Muster (form) haben Lücken ‹so›, die der Spieler selbst füllt. Nie die fertige Lösung hineinschreiben.
    """
    return tuple(names.split()), title, what, (form, form) if isinstance(form, str) else form, how, words


# Diese Aufgaben gehen nur von einem bestimmten Feld aus: „zwei Felder nach oben“ klappt nicht, wenn die Drohne schon oben steht.
# Deshalb beginnt sie dort bei jedem Start, und die Aufgabe sagt es dazu. Negative Zahlen zählen vom anderen Rand aus
PLACES = {**dict.fromkeys(("first_move", "path", "move", "edge", "column", "next_column", "one_round", "drill_column", "crystal_column"), (0, 0)), "way_back": (0, -1)}
STARTS = {(0, 0): ("Die Drohne startet dabei immer unten links.", "For this, the drone always starts at the bottom left."),
          (0, -1): ("Die Drohne startet dabei immer oben links.", "For this, the drone always starts at the top left.")}


@dataclass
class Mission:
    key: str                     # steht in Spielständen: nie ändern, Reihenfolge ist frei
    title: tuple
    text: tuple
    hints: list                  # Tipps, vom kleinen Schubs bis zur genauen Anleitung
    solution: str = ""           # vollständiges Programm
    pages: tuple = ()            # Seiten im Fenster „Erklärung“, siehe P()
    notes: tuple = ()            # (Zeile der Lösung, deutsch, englisch), in der Reihenfolge der Lösung
    book: int = None             # passendes Kapitel im Handbuch
    # Code-Mission: diese Namen müssen im Code (names) oder in einer Schleife (looped) stehen
    names: tuple = ()
    looped: tuple = ()
    tours: bool = False
    forms: tuple = ()            # Schlüssel aus checks.FORMS: die Bausteine der Lösung
    insist: tuple = None         # Davon ist nur das Pflicht, siehe missions._insist. None: alles
    proof: Callable = None       # World -> erledigt? Für alles, was man am Code nicht sieht
    unproven: tuple = None       # was die Hilfe sagt, wenn nur das noch fehlt: ((Titel), (Text), (Schritt))
    rate: dict = None            # Köpfchen-Aufgabe: so viel soll in einer Minute zusammenkommen
    record: dict = None          # Köpfchen-Aufgabe: so viel soll eine einzige Ernte bringen
    bench: tuple = None          # Prüfstand: ("doppelt(4) -> 8", ...) wird nach dem Programm ausprobiert. (): Es muss nur durchlaufen
    smart: bool = False          # Köpfchen-Aufgabe, obwohl bestimmte Dinge im Code stehen müssen
    starter: str = None          # kaputtes Programm, mit dem die Übungsdatei beginnt
    follows: str = None          # die Übungsdatei beginnt mit dem Stand dieser Mission
    files: tuple = ()            # weitere Dateien der Lösung: ((Dateiname, Code), ...)
    upgrade: str = None          # Kauf-Mission: dieses Upgrade ...
    level: int = 1               # ... bis zu dieser Stufe

    def begin(self, world):
        """Stellt die Drohne vor dem Start dorthin, wo die Aufgabe beginnt."""
        if self.key in PLACES and len(world.drones) == 1:
            drone, (x, y) = world.drones[0], PLACES[self.key]
            drone.x, drone.y = x % world.size, y % world.size

    @property
    def wants_code(self):
        return bool(self.names or self.looped or self.tours or self.forms)

    @property
    def practice(self):
        """Reine Übung: Wer programmieren kann, darf sie überspringen."""
        return self.wants_code and not self.smart

    @property
    def trial(self):
        """Ob ein unsichtbarer Probelauf zeigen muss, dass das Programm tut, was verlangt ist (trials.py)."""
        return bool(self.wants_code and not self.bench and not self.rate and not self.record)

    @property
    def challenge(self):
        """Nichts Neues lernen, sondern das Gelernte schlau einsetzen."""
        return self.smart or (not self.upgrade and not self.wants_code and self.key != "first_run")

    @property
    def command(self):
        """Der Befehl oder Bauplan, den der Prüfstand ausprobiert, oder None."""
        return re.search(r"(?<![\w.])(\w+)\(", self.bench[0])[1] if self.bench else None

    def called(self, code):
        """Was der Prüfstand aufruft, muss der Spieler nicht selbst aufrufen."""
        return code.calling(re.findall(r"\w+(?=\()", " ".join(self.bench))) if self.bench else code

    def lacking(self, code):
        """Pflicht-Bausteine, die im Code noch fehlen."""
        code = self.called(code)
        return [form for form in (self.forms if self.insist is None else self.insist) if form not in code.forms]

    def missing(self, code):
        """Was im Code noch fehlt, als Texte für die Hilfe."""
        code = self.called(code)
        result = [show(n) for n in self.names if n not in code.names]
        result += [tr(f"{show(n)} in einer Schleife", f"{show(n)} inside a loop")
                   for n in self.looped if n not in code.looped]
        result += [tr(*FORMS[form]) for form in self.lacking(code)]
        if self.tours and not code.tours:
            result.append(tr("eine eigene Funktion mit def, die in einer Schleife move() benutzt "
                             "und auch aufgerufen wird",
                             "a function of your own (def) that uses move() inside a loop "
                             "and is actually called"))
        return result

    def done(self, world, code):
        if self.upgrade:
            return world.levels[self.upgrade] >= self.level
        if self.rate or self.record:
            return all(have >= need for _, have, need in self.goals(world))
        if self.bench is not None and self.key not in world.passed:
            return False
        if self.trial and self.key not in world.proven:   # Die richtigen Wörter allein reichen nicht
            return False
        if self.trial and self.key not in world.shown:    # und abgehakt wird erst, wenn man es hat laufen sehen
            return False
        if self.wants_code or self.bench is not None:
            return not self.missing(code) and bool(self.proof is None or self.proof(world))
        return bool(self.proof and self.proof(world))

    def goals(self, world):
        """Was noch fehlt: [[Item, vorhanden, nötig], ...], bei Köpfchen-Aufgaben pro Minute oder auf einmal."""
        if self.rate or self.record:
            rates, result = world.rates(), []   # vergisst dabei alles, was älter als eine Minute ist
            for item, need in (self.rate or self.record).items():
                need = need(world) if callable(need) else need
                if item in DOUBLES:
                    upgrade, first = DOUBLES[item]
                    need *= 2 ** max(0, world.levels[upgrade] - first)
                have = rates[item] if self.rate else max((n for _, i, n in world.gains if i == item), default=0)
                result.append([item, int(have), math.ceil(need)])
            return result
        cost = world.upgrade_cost(self.upgrade) if self.upgrade else None
        return [[item, world.items[item], need] for item, need in (cost or {}).items()]

    def concepts(self):
        return [{"title": pick(title), "what": pick(what), "form": pick(form) if form else "", "how": pick(how), "words": pick(words)}
                for _, title, what, form, how, words in self.pages]

    def to_dict(self):
        place = PLACES.get(self.key)
        return {"title": pick(self.title), "text": pick(self.text) + (f" {pick(STARTS[place])}" if place else ""), "key": self.key, "concepts": self.concepts(),
                "starter": bool(self.starter), "bench": self.bench is not None, "book": self.book,
                "upgrade": self.upgrade, "goal": bool(self.rate or self.record), "solution": "\n\n".join([*(f"# {name}\n{code}" for name, code in self.files),
                                                                   *([tr("# Übungsdatei", "# Exercise file")] if self.files else []), spoken(self.key, self.solution)]),
                # Was „Lösung kopieren“ kopiert: je Datei ein eigener Knopf, sonst landet alles in einer
                "copies": [*([name, code] for name, code in self.files),
                           [tr("Übungsdatei", "exercise file") if self.files else "", spoken(self.key, self.solution)]],
                "challenge": self.challenge,
                "per": tr("pro Minute", "per minute") if self.rate else tr("auf einmal", "at once") if self.record else "",
                "hints": [pick(hint) for hint in self.hints],
                # [Zeile, Erklärung, aus einer früheren Lösung bekannt?]
                "notes": [[spoken(self.key, line), tr(*note), note[0].startswith(KNOWN[0])] for line, *note in self.notes]}

