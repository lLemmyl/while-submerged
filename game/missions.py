"""Alle Missionen in ihrer Reihenfolge, dazu Fortschritt und Spielstände.

Die Missionen selbst stehen in route1.py bis route4.py, steps.py und topics.py, ihr Aufbau in mission.py, die Erkennung im Code in checks.py.
"""
import math

from . import balance as B
from . import better, feats, names, route1, route2, route3, route4, steps, story, topics
from .checks import FORMS, NEEDS_VALUE, Code, analyse, changed, parse, program, show, spelled_out, used_files  # noqa: F401
from .lang import pick
from .mission import *  # noqa: F401,F403
from .mission import Mission  # noqa: F401

MISSIONS = [m for mission in (*route1.MISSIONS, *route2.MISSIONS, *route3.MISSIONS, *route4.MISSIONS)
            for m in (*steps.BEFORE.get(mission.key, ()), mission, *topics.AFTER.get(mission.key, ()))]

# Pflicht ist ein Baustein nur dort, wo er neu ist. Danach zählt jeder richtige Weg, und ob er richtig ist, zeigt der Probelauf.
# Ausnahmen: Die Aufgabe nennt ihn selbst, etwa „erfinde einen Befehl“ oder „ohne Ende“, oder ohne ihn ginge es nur mit Schummeln.
ASKED = {
    "move": ("endless",), "tour": ("endless",), "remember": ("variable", "calc"), "check_build": ("if",), "compare": ("if",), "either": ("if",),
    "fix_call": ("own",), "next_column": ("own",), "harvest": ("own",), "plant": ("own",), "drill_command": ("own",), "look": ("if",), "every_row": ("go",), "clear": ("own",), "part_nodules": ("own",), "part_ore": ("own",),
    "part_crystals": ("own",), "nothing": ("if",), "solve": ("parameter", "return"), "warmer": ("if",), "stop_early": ("parameter",),
    "supply": ("parameter",), "outside": ("own",), "part_get": ("parameter",), "alphabet": ("variable", "spot"), "contains": ("if",),
    "places": ("entry",), "sort_round": ("own",), "cargo": ("class",),
}


# Reine Denkhilfen: Was sie verlangen, sieht schon der Probelauf. Wer statt dreier Fahrten eine Schleife nimmt, hat auch recht
LOOSE = {"path", "twice"}


def _insist():
    known = set()
    for mission in MISSIONS:
        mission.insist = tuple(form for form in mission.forms if form not in known and form not in LOOSE or form in ASKED.get(mission.key, ())
                               or form == "return" and mission.bench)   # ohne return kommt beim Prüfstand nie eine Antwort an
        known.update(mission.forms)


_insist()

# Wer eine Mission ohne den Baustein schafft, erfährt danach, dass es ihn dafür gibt
SHORTER = {
    "add": ("Zum Dazuzählen gibt es auch die kurze Form: Statt zahl = zahl + 1 reicht zahl += 1.",
            "There is a short form for adding, too: instead of number = number + 1 you can write number += 1."),
    "elif": ("Gilt immer nur einer von mehreren Fällen, geht es auch mit elif. Dann hört Python auf zu fragen, sobald einer passt.",
             "If only one of several cases can be true, elif does the job, too. Python then stops asking as soon as one fits."),
    "else": ("Das Gegenteil musst du nicht noch einmal fragen. Dafür gibt es else:, also „sonst“.",
             "You don’t have to ask for the opposite again. That is what else: is for."),
    "unpack": ("Beide Teile eines Signals bekommst du auch auf einmal: links vom = zwei Namen, mit einem Komma dazwischen.",
               "You can also get both parts of a signal at once: two names on the left of the =, with a comma in between."),
    "pairs": ("Eine for-Schleife kann auch zwei Namen auf einmal füllen, etwa for item, amount in tabelle.items():",
              "A for loop can also fill two names at once, for example for item, amount in table.items():"),
    "edge": ("Bis zum Rand geht es auch, ohne die Felder zu zählen: while move(North): fährt, solange dort Platz ist.",
             "You can also reach the edge without counting tiles: while move(North): keeps going as long as there is room."),
    "fstring": ("Text und Werte lassen sich auch in einem Stück schreiben: mit einem f vor den Anführungszeichen und den Werten in geschweiften Klammern.",
                "Text and values can also be written in one piece: with an f in front of the quotation marks and the values in curly brackets."),
    "letters": ("Eine for-Schleife geht auch direkt durch einen Text, Buchstabe für Buchstabe.", "A for loop can also go straight through a text, letter by letter."),
    "with_file": ("Mit with open(...) as datei: schließt Python die Datei von selbst wieder, auch wenn dazwischen etwas schiefgeht.",
                  "With with open(...) as file: Python closes the file by itself, even if something goes wrong in between."),
}


def shorter(mission, code):
    """Der freundliche Hinweis nach einer geschafften Mission: So geht es auch, und kürzer. None, wenn es nichts zu sagen gibt."""
    code = mission.called(code)
    form = next((form for form in mission.forms if form not in mission.insist and form not in code.forms and form in SHORTER
                 and (form != "else" or "if" in code.forms)), None)
    return form and pick(SHORTER[form])


# Abschnitte: Schlüssel der ersten Mission -> Überschrift
SECTIONS = {
    "first_run": ("Erste Befehle", "First commands"),
    "first_move": ("Losfahren", "Getting around"),
    "ask": ("Mitdenken", "Thinking ahead"),
    "first_drill": ("Erz fördern", "Mining ore"),
    "edge": ("Eigene Befehle", "Your own commands"),
    "first_crystal": ("Kristalle züchten", "Growing crystals"),
    "counting": ("Das ganze Gebiet", "The whole area"),
    "part_nodules": ("Dein großes Programm", "Your big program"),
    "first_signal": ("Funkrätsel", "Radio puzzles"),
    "ping": ("Wracks suchen", "Searching wrecks"),
    "directions": ("Vorausplanen", "Planning ahead"),
    "second_drone": ("Die Flotte", "The fleet"),
    "radio_2": ("Schwere Rätsel", "Harder puzzles"),
    "cut": ("Texte zerlegen", "Taking texts apart"),
    "radio_3": ("Noch schwerere Rätsel", "Even harder puzzles"),
    "places": ("Listen im Griff", "Mastering lists"),
    "mussel_bed": ("Muscheln", "Mussels"),
    "own_file": ("Die Werkzeugkiste", "The toolbox"),
    "trade": ("Handel", "Trading"),
    "ask_name": ("Dein Programm spricht mit dir", "Your program talks to you"),
    "part_pearls": ("Alles auf Bestellung", "Everything on demand"),
    "first_part": ("Die Werkstatt", "The workshop"),
    "blueprint": ("Eigene Baupläne", "Your own blueprints"),
    "part_make": ("Das große Ziel", "The big goal"),
}


REWARD_SHARE = 0.4   # so viel vom Preis der nächsten Kauf-Mission bringen die Missionen davor zusammen ein


# Bis 1.1.4 gab es den Zeitraffer für diese Missionen geschenkt: Stufe des Upgrades, die solche Spielstände behalten
GIVEN = {1: "longer", 3: "drill_field"}


def given_pace(world):
    order = [m.key for m in MISSIONS]
    return max((level for level, key in GIVEN.items() if order.index(key) < world.mission), default=0)


def _nice(amount):
    """Eine glatte Zahl: 3, 20, 150, 1500."""
    if amount < 10:
        return max(1, round(amount))
    step = 5 * 10 ** (math.floor(math.log10(amount)) - 1)
    return round(amount / step) * step


def _rewards():
    """Mission -> Rohstoffe, die es beim ersten Mal dafür gibt. Köpfchen-Aufgaben zählen doppelt, bei Kauf-Missionen ist das Upgrade die Belohnung."""
    result, waiting = {}, []
    for mission in MISSIONS:
        if not mission.upgrade:
            waiting.append(mission)
            continue
        cost = B.UPGRADES[mission.upgrade][3][mission.level - 1]
        weight = sum(1 + m.challenge for m in waiting)
        for m in waiting:
            result[m.key] = {item: _nice(REWARD_SHARE * amount * (1 + m.challenge) / weight)
                             for item, amount in cost.items() if item not in B.RECIPES}
        waiting = []
    return result


REWARDS = _rewards()


def new_names():
    """Zu jeder Mission die Namen wie Item.ORE, die ihre Lösung als erste braucht. Die zeigt die Erklärung."""
    known, result = set(), {}
    for mission in MISSIONS:
        new = [name for name in names.used(mission.solution) if name not in known]
        known.update(new)
        result[mission.key] = [[names.title(*name), ".".join(name)] for name in new]
    return result


def _part(mission):
    """Das Kapitel „Fehler abfangen, Dateien, Klassen“ hat drei Teile. Welchen davon diese Mission beibringt, sonst None."""
    if mission.book != MODULES:
        return None
    return 0 if "try" in mission.forms else 1 if {"import_own", "import"} & set(mission.forms) else 2


def overview():
    """Alle Missionen für die Oberfläche. section: [Überschrift, die wievielte darin, wie viele]"""
    result, section, fresh = [], [], new_names()
    for mission in MISSIONS:
        if mission.key in SECTIONS:
            section = []
        data = {**mission.to_dict(), "names": fresh[mission.key], "reward": list(REWARDS.get(mission.key, {}).items()), "story": story.entry(mission.key), "picture": story.PICTURES.get(mission.key),
                "better": better.entry(mission.key), "stars": feats.starred(mission),
                "part": _part(mission),
                "topics": [pick(page[1]) for page in mission.pages if page[0]],
                "teaches": " ".join([*(name for page in mission.pages for name in page[0]), *mission.names, *mission.looped])}
        title = pick(SECTIONS[mission.key]) if mission.key in SECTIONS else section[0]["section"][0]
        section.append(data)
        data["section"] = [title, len(section), 0]
        for entry in section:
            entry["section"][2] = len(section)
        result.append(data)
    return result


def page(name):
    """Die Seite, die einen Befehl oder eine Form erklärt, oder None."""
    return next((page for mission in MISSIONS for page in mission.pages if name in page[0]), None)


def pattern(name):
    """Das Muster mit Lücken dazu, für die Hilfe. None, wenn es keins gibt."""
    found = page(name)
    return pick(found[3]) if found and found[3] else None


def advance(world, code, skip_practice=False):
    """Hakt alle Missionen ab, die der Reihe nach erledigt sind."""
    while world.mission < len(MISSIONS):
        mission = MISSIONS[world.mission]
        if (mission.key in world.ahead or mission.key in LATER and mission.key in world.practised) and mission.key not in world.skipped:
            world.ahead.discard(mission.key)   # schon geschafft, als sie noch weiter vorn stand
        elif mission.done(world, code):
            world.learned(mission.key)
        elif skip_practice and mission.practice:
            world.skipped.add(mission.key)
        else:
            break
        world.mission += 1


# Reihenfolge in Spielständen, die sich nur die Nummer gemerkt haben. Nicht mehr ändern.
FIRST_ORDER = (
    "first_run", "loop", "drive", "move", "drill", "ore", "size", "tour", "resonance", "crystals", "buoy",
    "puzzle", "sonar", "wreck", "fleet", "second_drone", "surface", "mussel_bed", "sort", "trade", "sell",
    "workshop", "engine", "station")


def finished(index):
    """Was im Spielstand steht: die Schlüssel aller erledigten Missionen."""
    return [m.key for m in MISSIONS[:index]]


def left_out(data, done, index):
    """Was auf dem Weg bis hierher übersprungen wurde, auch weil es die Mission damals noch nicht gab."""
    if "skipped" in data:
        done = set(done) - set(data["skipped"])
    else:   # Damals hat sich das Spiel nicht gemerkt, dass die Python-Themen nachträglich dazukamen
        done = set(done) - {m.key for added in topics.AFTER.values() for m in added}
    return {m.key for m in MISSIONS[:index] if m.key not in done and not m.upgrade}


LATER = {"repair_1"}   # stand früher weiter vorn: Sie allein heißt nicht, dass alles davor geschafft ist


def resume(keys):
    """Weiter geht es nach der letzten erledigten Mission, auch wenn neue dazugekommen sind."""
    return max((i + 1 for i, m in enumerate(MISSIONS) if m.key in keys and (m.key not in LATER or MISSIONS[i - 1].key in keys)), default=0)
