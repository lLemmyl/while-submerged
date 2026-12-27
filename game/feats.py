"""Was der Spieler geschafft hat: Statistik, Erfolge und die beiden freiwilligen Sterne je Mission.

Nichts davon ist nötig, um weiterzukommen, und nichts geht je wieder verloren.
"""
import ast
from collections import deque

from . import balance as B
from . import puzzles
from .lang import pick

MINUTES = 60          # so viele Spielminuten zeigt die Kurve
OWN, SHORT = "o", "s"   # Sterne: ohne die Lösung geschafft, nicht länger als die Lösung
COUNTS = ("starts", "fixed", "lines", "crew", "files", "stops", "longest")


class Record:
    def __init__(self):
        self.counts = dict.fromkeys(COUNTS, 0)
        self.minutes = deque(maxlen=MINUTES + 1)   # [Spielminute, {Rohstoff: geerntet}]
        self.best = {}                             # Rohstoff -> die meisten in einer Spielminute
        self.stars = {}                            # Mission -> OWN, SHORT oder beides
        self.peeked = set()                        # Missionen, deren Lösung er sich gezeigt hat
        self.earned = []                           # Schlüssel der Erfolge, der älteste zuerst

    def gain(self, time, item, amount):
        minute = int(time // 60)
        if not self.minutes or self.minutes[-1][0] != minute:
            self.minutes.append([minute, {}])
        got = self.minutes[-1][1]
        got[item] = got.get(item, 0) + amount
        if got[item] > self.best.get(item, 0):
            self.best[item] = got[item]

    def most(self, name, value):
        self.counts[name] = max(self.counts[name], value)

    def star(self, mission, files):
        """Eine Mission ist geschafft, files: das Programm dazu. Gibt die neuen Sterne zurück."""
        if not starred(mission):
            return ""
        before = self.stars.get(mission.key, "")
        now = (OWN if mission.key not in self.peeked else "") + (SHORT if files and length(files.values()) <= allowed(mission) else "")
        new = "".join(s for s in now if s not in before)
        if new:
            self.stars[mission.key] = "".join(s for s in (OWN, SHORT) if s in before + new)
        return new

    def look(self, world):
        """Trägt ein, welche Erfolge dazugekommen sind."""
        for key, _, _, need, have in FEATS:
            if key not in self.earned and have(world, self) >= need:
                self.earned.append(key)

    def to_dict(self):
        return {"counts": self.counts, "minutes": list(self.minutes), "best": self.best, "stars": self.stars, "peeked": sorted(self.peeked), "earned": self.earned}

    @classmethod
    def from_dict(cls, data):
        """Kann aus einer fremden Datei kommen: Was nicht passt, fällt weg."""
        record = cls()
        data = data if isinstance(data, dict) else {}
        part = lambda key, kind: data[key] if isinstance(data.get(key), kind) else kind()  # noqa: E731
        record.counts.update({k: v for k, v in part("counts", dict).items() if k in COUNTS and _number(v)})
        record.best = _amounts(part("best", dict))
        for entry in part("minutes", list):
            if isinstance(entry, list) and len(entry) == 2 and _number(entry[0]) and isinstance(entry[1], dict):
                record.minutes.append([int(entry[0]), _amounts(entry[1])])
        record.stars = {k: "".join(s for s in (OWN, SHORT) if s in v) for k, v in part("stars", dict).items() if isinstance(v, str)}
        record.peeked = {k for k in part("peeked", list) if isinstance(k, str)}
        known = {feat[0] for feat in FEATS}
        record.earned = [k for k in dict.fromkeys(k for k in part("earned", list) if isinstance(k, str)) if k in known]
        return record


def _number(value):
    return type(value) in (int, float) and 0 <= value < 1e300


def _amounts(data):
    return {k: v for k, v in data.items() if k in B.ITEMS and _number(v)}


def starred(mission):
    """Sterne gibt es nur, wo man etwas programmiert, nicht für Käufe und Sammelziele."""
    return bool(mission.trial or mission.bench is not None)


def length(sources):
    """Zahl der Anweisungen. Zeilen zu zählen würde belohnen, alles in eine zu quetschen."""
    try:
        return sum(isinstance(node, ast.stmt) for source in sources for node in ast.walk(ast.parse(source)))
    except (SyntaxError, ValueError):
        return 10**6


def allowed(mission):
    return length([mission.solution, *(code for _, code in mission.files)])


def _done(world, wanted):
    from . import missions
    return sum(wanted(m) for m in missions.MISSIONS[:world.mission] if m.key not in world.skipped)


# (Schlüssel, Name, was man dafür tut, wie viel nötig ist, wie viel es schon ist)
FEATS = (
    ("starts", ("Los geht’s", "Off we go"), ("Starte 10 Programme.", "Start 10 programs."), 10, lambda w, r: r.counts["starts"]),
    ("fixed", ("Selbst repariert", "Fixed it myself"), ("Bring ein Programm zum Laufen, das vorher einen Fehler hatte.", "Get a program to run that had an error before."), 1, lambda w, r: r.counts["fixed"]),
    ("fixer", ("Fehlerjäger", "Bug hunter"), ("Behebe 25 Fehler.", "Fix 25 errors."), 25, lambda w, r: r.counts["fixed"]),
    ("stops", ("Genau hingesehen", "A closer look"), ("Halte ein Programm mit einem Haltepunkt an.", "Pause a program with a breakpoint."), 1, lambda w, r: r.counts["stops"]),
    ("lines", ("100 Zeilen", "100 lines"), ("Hab 100 Zeilen Code in deinen Skripten.", "Have 100 lines of code in your scripts."), 100, lambda w, r: r.counts["lines"]),
    ("files", ("Gut aufgeteilt", "Well divided"), ("Starte ein Programm, das ein anderes deiner Skripte benutzt.", "Start a program that uses another one of your scripts."), 1, lambda w, r: r.counts["files"] - 1),
    ("steady", ("Dauerläufer", "Long runner"), ("Lass ein Programm 10 Spielminuten ohne Fehler laufen.", "Let a program run for 10 minutes of game time without an error."), 10, lambda w, r: int(r.counts["longest"] // 60)),
    ("crew", ("Eine ganze Flotte", "A whole fleet"), ("Lass 4 Drohnen gleichzeitig arbeiten.", "Have 4 drones working at the same time."), 4, lambda w, r: r.counts["crew"]),
    ("minute", ("Volle Minute", "Busy minute"), ("Ernte 10.000 von einem Rohstoff in einer Spielminute.", "Harvest 10,000 of one resource in one minute of game time."), 10_000, lambda w, r: int(max(r.best.values(), default=0))),
    ("built", ("Voll ausgebaut", "Fully built"), ("Bring ein Upgrade mit mindestens 3 Stufen auf die höchste.", "Take an upgrade with at least 3 levels to the top."), 1,
     lambda w, r: sum(w.levels[k] >= len(costs) for k, (_, _, _, costs, _) in B.UPGRADES.items() if len(costs) >= 3)),
    ("own", ("Eigener Kopf", "On my own"), ("Schaffe 25 Missionen, ohne die Lösung anzusehen.", "Complete 25 missions without looking at the solution."), 25, lambda w, r: sum(OWN in s for s in r.stars.values())),
    ("short", ("Kurz und gut", "Short and sweet"), ("Schaffe 25 Missionen mit höchstens so vielen Anweisungen wie die Lösung.", "Complete 25 missions with no more statements than the solution."), 25, lambda w, r: sum(SHORT in s for s in r.stars.values())),
    ("again", ("Übung macht den Meister", "Practice makes perfect"), ("Wiederhole 5 Missionen an einem späteren Tag.", "Repeat 5 missions on a later day."), 5, lambda w, r: sum(times > 0 for _, times in w.practised.values())),
    ("smart", ("Köpfchen", "Sharp mind"), ("Löse 5 Aufgaben zum Nachdenken.", "Solve 5 “Think smart” missions."), 5, lambda w, r: _done(w, lambda m: m.challenge)),
    ("riddles", ("Scharfer Blick", "A keen eye"), ("Löse 10 Rätsel.", "Solve 10 puzzles."), 10, lambda w, r: len(w.riddles)),
    ("projects", ("Eigene Ideen", "Your own ideas"), ("Schaffe 5 Projekte.", "Finish 5 projects."), 5, lambda w, r: len(w.projects)),
    ("signals", ("Alle Funkrätsel", "Every radio puzzle"), ("Löse jede Art von Funkrätsel einmal.", "Solve every kind of radio puzzle once."), sum(map(len, puzzles.TASKS.values())), lambda w, r: len(w.kinds)),
    ("surface", ("Zurück am Licht", "Back to the light"), ("Tauche auf.", "Reach the surface."), 1, lambda w, r: w.won_at is not None),
    ("station", ("Zuhause in der Tiefe", "At home in the deep"), ("Baue die Tiefseestation.", "Build the deep-sea station."), 1, lambda w, r: w.station_at is not None),
    ("duty", ("Im Dienst der Station", "On station duty"), ("Schaffe 3 Aufgaben des Tages nach dem Bau der Station.", "Finish 3 tasks of the day after building the station."), 3, lambda w, r: w.free.counts[0]),
)


def progress(world):
    """Alles für das Fenster „Statistik und Erfolge“."""
    from . import missions
    record, counts = world.record, world.record.counts
    return {"time": world.time, "played": dict(world.played), "minute": int(world.time // 60), "minutes": list(record.minutes), "best": record.best, "counts": counts,
            "stars": [sum(map(len, record.stars.values())), 2 * sum(map(starred, missions.MISSIONS))],
            "feats": [{"key": key, "title": pick(title), "text": pick(text), "need": need, "have": max(0, min(need, int(have(world, record)))), "done": key in record.earned}
                      for key, title, text, need, have in FEATS]}


def titles():
    return {key: pick(title) for key, title, *_ in FEATS}
