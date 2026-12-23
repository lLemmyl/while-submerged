"""Weiter vorn einsteigen: für alle, die schon programmieren können.

Ein paar Fragen schlagen einen Abschnitt vor. Wer dort anfängt, bekommt die Upgrades und Vorräte, die man an der Stelle sonst hätte.
Die übersprungenen Missionen bleiben unter „Alle Missionen“ zum Nachholen. Verloren geht dabei nie etwas, es kommt nur dazu.
"""
from . import balance as B
from . import missions, practice, riddles
from .lang import pick

# Einstieg (erste Mission eines Abschnitts) -> Rätsel, das man dafür lesen können sollte. Vom leichten zum schweren.
# Weiter als bis hierher geht es nicht: Danach kommt viel, was es nur in diesem Spiel gibt.
STATIONS = (("ask", "loop_end"), ("first_drill", "in_quotes"), ("edge", "both_true"), ("counting", "later_call"),
            ("first_signal", "two_loops"), ("directions", "after_return"))


def _index(key):
    return [m.key for m in missions.MISSIONS].index(key)


def overview():
    """Für das Fenster. gives: Namen der Upgrades, items: Vorräte. Die richtigen Antworten stehen nicht darin."""
    result = []
    for key, question in STATIONS:
        riddle, world = riddles.BY_KEY[question], practice.field(practice.by_key(key))
        result.append({"key": key, "index": _index(key), "title": pick(missions.SECTIONS[key]), "question": question, "code": riddle.code, "cards": riddle.cards(),
                       "gives": [pick(B.UPGRADES[u][1]) for u, level in world.levels.items() if level], "items": [[i, n] for i, n in world.items.items() if n]})
    return result


def right(question, answer):
    """Ob die Antwort stimmt. Belohnungen gibt es hier nicht, das Rätsel bleibt für später offen."""
    return question in {q for _, q in STATIONS} and answer == riddles.BY_KEY[question].shows


def begin(world, key):
    """Setzt den Spielstand nach vorn. False: Dort ist er schon, oder den Einstieg gibt es nicht."""
    if key not in {k for k, _ in STATIONS} or _index(key) <= world.mission:
        return False
    there, target = practice.field(practice.by_key(key)), _index(key)
    world.skipped.update(m.key for m in missions.MISSIONS[world.mission:target] if not m.upgrade)
    for upgrade, level in there.levels.items():
        world.levels[upgrade] = max(world.levels[upgrade], level)
    for item, amount in there.items.items():
        world.items[item] = max(world.items[item], amount)
    if there.size > world.size:
        world._resize(there.size)
    world.mission = target
    return True
