"""Weiter vorn einsteigen: für alle, die schon programmieren können.

Ein paar Fragen (placement.py) schlagen einen Abschnitt vor. Wer dort anfängt, bekommt die Upgrades und Vorräte, die man an der Stelle sonst hätte,
und danach eine Übersicht der Befehle bis dahin (toolbox.py). Die übersprungenen Missionen bleiben unter „Alle Missionen“ zum Nachholen.
Läuft es dort schlecht, bietet das Spiel einen früheren Einstieg an. Verloren geht dabei nie etwas, es kommt nur dazu.
"""
from . import balance as B
from . import missions, placement, practice
from .lang import pick, tr

# Einstieg (erste Mission eines Abschnitts), wie viele Themen man dafür können sollte, und was dort kommt.
# Hinter dem letzten kommt das Auftauchen, und das soll niemand überspringen.
STATIONS = (
    ("ask", 1, ("Ab hier sieht die Drohne nach, bevor sie etwas tut. Dazu kommen if, else und Variablen.",
                "From here on the drone looks before it acts. You get if, else and variables along the way.")),
    ("first_drill", 2, ("Ab hier baust du Bohrer. Dazu kommen Vergleiche, and, or und while mit einer Frage.",
                        "From here on you build drills. You get comparisons, and, or, and while with a question along the way.")),
    ("edge", 3, ("Ab hier erfindest du eigene Befehle mit def und fährst das ganze Gebiet ab.",
                 "From here on you invent your own commands with def and cover the whole area.")),
    ("first_crystal", 4, ("Ab hier züchtest du Kristalle. Danach kommen Zähler, Angaben und Schleifen in Schleifen.",
                          "From here on you grow crystals. Then come counters, parameters and loops inside loops.")),
    ("counting", 4, ("Ab hier geht es um Zähler, Angaben und Schleifen in Schleifen. Kristalle kannst du dann schon züchten.",
                     "From here on it is about counters, parameters and loops inside loops. You can already grow crystals then.")),
    ("first_signal", 5, ("Ab hier löst du Funkrätsel. Dazu kommen Listen, Auspacken und return.",
                         "From here on you solve radio puzzles. You get lists, unpacking and return along the way.")),
    ("ping", 6, ("Ab hier suchst du Wracks mit dem Sonar. Danach gehst du Listen durch und legst Tabellen an.",
                 "From here on you search for wrecks with the sonar. Then you go through lists and set up tables.")),
    ("directions", 6, ("Ab hier gehst du Listen durch und legst Tabellen an. Das Sonar hast du dann schon.",
                       "From here on you go through lists and set up tables. You already have the sonar then.")),
    ("second_drone", 7, ("Ab hier steuerst du mehrere Drohnen. Danach geht es um Buchstaben, Sortieren und schwerere Funkrätsel.",
                         "From here on you control several drones. Then it is about letters, sorting and harder radio puzzles.")),
    ("cut", 8, ("Ab hier zerlegst du Texte, fängst Fehler ab und sammelst Werte in Listen.",
                "From here on you take texts apart, catch errors and collect values in lists.")),
    ("places", 9, ("Ab hier sortierst du nach eigenen Regeln und baust dein großes Programm fertig.",
                   "From here on you sort by your own rules and finish your big program.")),
)
TOPICS = {key: topics for key, topics, _ in STATIONS}
NEAR = 5        # In so vielen Missionen nach dem Sprung wird geschaut, ob es dort zu schwer ist
RUNS, PEEKS = 8, 2   # Zu schwer heißt: so oft an einer Mission gestartet oder bei so vielen die Lösung angesehen


def _index(key):
    return [m.key for m in missions.MISSIONS].index(key)


def overview():
    """Für das Fenster. gives: Namen der Upgrades, items: Vorräte."""
    result = []
    for key, _, ahead in STATIONS:
        world = practice.field(practice.by_key(key))
        result.append({"key": key, "index": _index(key), "title": pick(missions.SECTIONS[key]), "ahead": pick(ahead),
                       "gives": [pick(B.UPGRADES[u][1]) for u, level in world.levels.items() if level], "items": [[i, n] for i, n in world.items.items() if n]})
    return result


# ------------------------------------------------------------- Die Fragen
def ask(world, answers, mix=0):
    """Nächste Frage oder Ergebnis. answers: [[Frage, Antwort], ...], was die Oberfläche bisher gesammelt hat."""
    clean = {}
    for pair in answers if isinstance(answers, list) else ():
        if isinstance(pair, list) and len(pair) == 2 and pair[0] in placement.BY_KEY and (pair[1] is None or isinstance(pair[1], list)):
            clean[pair[0]] = pair[1]
    answers = list(clean.items())[:placement.MOST]
    base = 0 if world.mission >= len(missions.MISSIONS) else max((topics for key, topics, _ in STATIONS if _index(key) <= world.mission), default=0)
    question, known, _ = placement.step(answers, base, mix if type(mix) in (int, float) else 0)
    if question:
        return {"next": question.public(), "number": len(answers) + 1, "most": placement.MOST}
    return {"result": _result(answers, known, base)}


def _join(names):
    """„A, B und C“"""
    return names[0] if len(names) == 1 else f"{', '.join(names[:-1])}{tr(' und ', ' and ')}{names[-1]}"


def _result(answers, known, base):
    marks = {}
    for key, answer in answers:
        marks.setdefault(placement.BY_KEY[key].topic, []).append(placement.right(key, answer))
    topics, shaky = [], []
    for number, (name, what) in enumerate(placement.TOPICS, 1):
        given = marks.get(number, [])
        wobbles = number <= known and not all(given)
        topics.append({"name": pick(name), "what": pick(what), "state": "shaky" if wobbles else "known" if number <= known else "new"})
        if wobbles:
            shaky.append(pick(name))
    names = [topic["name"] for topic in topics]
    if known == base:
        why = tr("Unser Tipp: Fang ganz vorn an. Die ersten Missionen sind kurz, und du lernst dabei gleich deine Drohne kennen.",
                 "Our tip: start at the very beginning. The first missions are short, and you get to know your drone right away.") if not base else \
              tr("Unser Tipp: Bleib, wo du bist. Als Nächstes kommt genau das, was für dich neu ist.", "Our tip: stay where you are. What comes next is exactly what is new to you.")
    elif known == len(names):
        why = tr("Du kennst alles, was bis zum Auftauchen vorkommt. Weiter nach vorn geht es nicht: Auftauchen sollst du selbst.",
                 "You know everything that comes up before you surface. There is no start further ahead: surfacing is something you should do yourself.")
    else:
        last = _join([tr(f"„{name}“", f"“{name}”") for name in names[max(0, known - 2):known]])
        why = tr(f"{last} kannst du schon. Als Nächstes ist „{names[known]}“ dran, und das kommt hier.",
                 f"You already know {last}. “{names[known]}” is next, and that is what comes up here.")
    if shaky and known > base:
        why += " " + tr(f"Bei {_join([f'„{name}“' for name in shaky])} hat es einmal gehakt. Die Missionen dazu kannst du jederzeit nachholen.", f"You stumbled once at {_join([f'“{name}”' for name in shaky])}. You can catch up on those missions at any time.")
    looked = []
    for key, answer in answers:
        question = placement.BY_KEY[key]
        looked.append({"code": question.filled(question.answer) if question.kind != "print" else question.code, "kind": question.kind, "right": placement.right(key, answer),
                       "given": answer and answer[:4], "solution": question.solution, "why": pick(question.why), "shows": question.shows})
    return {"station": next((key for key, needed, _ in STATIONS if needed == known), None) if known > base else None, "topics": topics, "why": why, "answers": looked}


# ------------------------------------------------------------- Der Sprung
def begin(world, key, skip_practice=False):
    """Setzt den Spielstand nach vorn. False: Dort ist er schon, oder den Einstieg gibt es nicht.

    skip_practice: Der Spieler will keine Übungen, also liegen auch die am neuen Ort schon hinter ihm."""
    if key not in TOPICS or _index(key) <= world.mission:
        return False
    there, target, origin = practice.field(practice.by_key(key)), _index(key), missions.MISSIONS[world.mission].key
    world.skipped.update(m.key for m in missions.MISSIONS[world.mission:target] if not m.upgrade and m.key not in world.ahead)
    for upgrade, level in there.levels.items():
        world.levels[upgrade] = max(world.levels[upgrade], level)
    for item, amount in there.items.items():
        world.items[item] = max(world.items[item], amount)
    if there.size > world.size:
        world._resize(there.size)
    world.mission = target
    while skip_practice and missions.MISSIONS[world.mission].practice:
        world.skipped.add(missions.MISSIONS[world.mission].key)
        world.mission += 1
    first = world.jump["from"] if world.jump and _index(world.jump["from"]) < target else origin
    world.jump = {"from": first, "to": key, "at": missions.MISSIONS[world.mission].key, "runs": {}, "peeks": []}
    return True


def started(world, mission):
    """Ein Programm zur aktuellen Mission wurde gestartet."""
    if world.jump and mission:
        world.jump["runs"][mission.key] = world.jump["runs"].get(mission.key, 0) + 1


def peeked(world, key):
    if world.jump and key not in world.jump["peeks"]:
        world.jump["peeks"].append(key)


def too_far(world):
    """Ob es kurz nach dem Sprung schlecht läuft."""
    if not world.jump or world.mission >= len(missions.MISSIONS):
        return False
    order = [m.key for m in missions.MISSIONS]
    first = order.index(world.jump["at"])
    near = order[first:first + NEAR]
    return first <= world.mission < first + NEAR and bool(earlier(world)) and (
        world.jump["runs"].get(order[world.mission], 0) >= RUNS or len(set(near) & set(world.jump["peeks"])) >= PEEKS)


def earlier(world):
    """Frühere Einstiege, der nächste zuerst, zuletzt die Stelle, von der aus gesprungen wurde: [{key, index, title, ahead}, ...]"""
    if not world.jump:
        return []
    start, landed = _index(world.jump["from"]), _index(world.jump["to"])
    result = [{"key": key, "index": _index(key), "title": pick(missions.SECTIONS[key]), "ahead": pick(ahead)} for key, _, ahead in reversed(STATIONS) if start < _index(key) < landed]
    mission = missions.MISSIONS[start]
    return [*result, {"key": mission.key, "index": start, "title": tr("Dort, wo ich vor dem Sprung war", "Where I was before I skipped ahead"),
                      "ahead": tr(f"Weiter geht es mit „{pick(mission.title)}“.", f"You carry on with “{pick(mission.title)}”.")}]


def back(world, key):
    """Geht nach einem Sprung ein Stück zurück. Upgrades, Vorräte und alles Geschaffte bleiben, nur Übersprungenes kommt wieder dran."""
    if key not in {place["key"] for place in earlier(world)}:
        return False
    target, first = _index(key), world.jump["from"]
    between = [m.key for m in missions.MISSIONS[target:world.mission] if not m.upgrade]
    world.ahead |= {k for k in between if k not in world.skipped}
    world.skipped -= set(between)
    world.mission = target
    world.jump = {"from": first, "to": key, "at": key, "runs": {}, "peeks": []} if key != first else None
    return True


def load(data):
    """Der Sprung aus einem Spielstand, oder None, wenn darin etwas nicht stimmt."""
    order = {m.key for m in missions.MISSIONS}
    if not isinstance(data, dict) or not all(isinstance(data.get(name), str) for name in ("from", "to", "at")) or {data["from"], data["at"]} - order or data["to"] not in TOPICS:
        return None
    runs, peeks = data.get("runs"), data.get("peeks")
    return {"from": data["from"], "to": data["to"], "at": data["at"], "runs": {k: n for k, n in runs.items() if type(n) is int} if isinstance(runs, dict) else {},
            "peeks": [k for k in peeks if k in order] if isinstance(peeks, list) else []}
