"""Freies Spiel nach der Station: jeden Tag eine Aufgabe und dazu ein eigenes Ziel.

Beides ist freiwillig. Eine angefangene Aufgabe verfällt nie, und es gibt keine Serie, die man verlieren könnte. Die Mengen richten sich
nach der besten Minute des Spielers, damit eine Aufgabe für kleine wie große Farmen etwa gleich lange dauert.
"""
import datetime
import math
import random

from . import balance as B
from .lang import pick, tr

# Beste Minute, solange der Spielstand noch keine kennt
USUAL = {"nodule": 2000, "ore": 2000, "crystal": 5000, "data": 300, "relic": 60, "pearl": 200}
PARTS = {"alloy": 20, "glass": 10, "circuit": 20, "engine": 4}
SIGNALS = 25
ORDER = ("order", "rush", "craft", "order", "signals")   # Art der Aufgabe, jeden Tag die nächste
REWARD = {"module": 1}
REWARD_TEXT = ("1 Modul", "1 module")
MOST = 10 ** 12
KINDS = ("total", "minute", "signals")
OWN_KINDS = ("total", "minute")

TASKS = {
    "order": (("Großbestellung", "Bulk order"),
              ("Die Vorratskammer der Station ist fast leer. Ernte Nachschub, es zählt alles ab jetzt.", "The station’s storeroom is almost empty. Harvest supplies, everything from now on counts.")),
    "rush": (("Im Eiltempo", "In a hurry"),
             ("Ein Schiff legt gleich ab. Ernte so viel innerhalb von einer Spielminute.", "A ship is about to leave. Harvest this much within one minute of game time.")),
    "craft": (("Aus der Werkstatt", "From the workshop"),
              ("Irgendwo klappert immer etwas. Baue Ersatzteile für die Station, es zählen alle ab jetzt.", "Something is always rattling. Build spare parts for the station, all of them count from now on.")),
    "signals": (("Funkdienst", "Radio duty"),
                ("Du hast Dienst im Funkraum. Beantworte Funkrätsel richtig, es zählen alle ab jetzt.", "You are on duty in the radio room. Answer radio puzzles correctly, all of them count from now on.")),
}


def today():
    return datetime.date.today().toordinal()


def _nice(amount):
    """Rundet auf zwei Stellen ab: 1234 -> 1200."""
    amount = int(amount)
    step = 10 ** max(0, len(str(amount)) - 2)
    return max(1, amount // step * step)


class Free:
    def __init__(self):
        self.task = None      # {"day", "kind", "goals", "done"}
        self.own = None       # {"goals", "done"}
        self.counts = [0, 0]  # erfüllte Tagesaufgaben, erreichte eigene Ziele

    def update(self, world):
        """Stellt die Aufgabe des Tages und zählt mit. Vor dem Bau der Station passiert nichts."""
        if world.station_at is None:
            return
        if self.task is None or self.task["done"] and self.task["day"] != today():
            self.task = _daily(world, today())
        world.rates()   # vergisst alles, was älter als eine Minute ist
        for index, entry in enumerate((self.task, self.own)):
            if not entry or entry["done"]:
                continue
            for goal in entry["goals"]:
                if goal["kind"] == "minute":
                    goal["best"] = max(goal["best"], sum(n for t, item, n in world.gains if item == goal["item"] and t > goal["since"] and t >= world.time - 60))
            if all(_have(world, goal) >= goal["need"] for goal in entry["goals"]):
                entry["done"] = True
                self.counts[index] += 1
                if index == 0:
                    for item, amount in REWARD.items():
                        world.items[item] += amount   # nicht über _gain: zählt nicht als gebaut

    def swap(self, world):
        """Nimmt statt einer alten, unfertigen Aufgabe die von heute."""
        if world.station_at is None or self.task and self.task["day"] == today():
            return False
        self.task = _daily(world, today())
        return True

    def aim(self, world, kind, item, amount):
        """Setzt ein eigenes Ziel. False: Das geht nicht."""
        if world.station_at is None or kind not in OWN_KINDS or item not in B.ITEMS or type(amount) is not int or not 1 <= amount <= MOST:
            return False
        self.own = {"goals": [_goal(world, kind, item, amount)], "done": False}
        return True

    def to_dict(self):
        return {"task": self.task, "own": self.own, "counts": self.counts}

    @classmethod
    def from_dict(cls, data):
        """Kann aus einer fremden Datei kommen: Was nicht passt, fällt weg."""
        free = cls()
        if not isinstance(data, dict):
            return free
        free.task, free.own = _entry(data.get("task"), True), _entry(data.get("own"), False)
        counts = data.get("counts")
        if isinstance(counts, list) and len(counts) == 2 and all(type(n) is int and 0 <= n < 10 ** 9 for n in counts):
            free.counts = list(counts)
        return free


def _entry(data, daily):
    if not isinstance(data, dict) or not isinstance(data.get("goals"), list) or not 1 <= len(data["goals"]) <= 3 or type(data.get("done")) is not bool:
        return None
    goals = []
    for goal in data["goals"]:
        numbers = {name: goal.get(name) for name in ("need", "since", "base", "best")} if isinstance(goal, dict) else {}
        if not numbers or not all(type(n) in (int, float) and math.isfinite(n) and 0 <= n < 1e300 for n in numbers.values()):
            return None
        if goal.get("kind") not in KINDS or goal.get("item") not in B.ITEMS or numbers["need"] < 1:
            return None
        goals.append({"kind": goal["kind"], "item": goal["item"], **numbers})
    result = {"goals": goals, "done": data["done"]}
    if not daily:
        return result
    if data.get("kind") not in TASKS or type(data.get("day")) is not int:
        return None
    return {**result, "day": data["day"], "kind": data["kind"]}


def _goal(world, kind, item, need):
    return {"kind": kind, "item": item, "need": need, "since": world.time, "base": world.solved if kind == "signals" else world.total[item], "best": 0}


def _have(world, goal):
    if goal["kind"] == "minute":
        return goal["best"]
    return max(0, (world.solved if goal["kind"] == "signals" else world.total[goal["item"]]) - goal["base"])


def _daily(world, day):
    """Am selben Tag bekommt jeder dieselbe Art von Aufgabe."""
    rng, kind = random.Random(day), ORDER[day % len(ORDER)]
    best = {item: world.record.best.get(item) or usual for item, usual in USUAL.items()}
    if kind == "order":
        chosen = set(rng.sample(sorted(USUAL), 3))
        goals = [_goal(world, "total", item, _nice(best[item] * 2)) for item in USUAL if item in chosen]
    elif kind == "rush":
        item = rng.choice(sorted(USUAL))
        goals = [_goal(world, "minute", item, _nice(best[item] * 0.9))]
    elif kind == "craft":
        item = rng.choice(sorted(PARTS))
        goals = [_goal(world, "total", item, PARTS[item])]
    else:
        goals = [_goal(world, "signals", "data", SIGNALS)]
    return {"day": day, "kind": kind, "goals": goals, "done": False}


def _rows(world, entry):
    """[Rohstoff, erreicht, nötig, Beschriftung] wie World-Ziele einer Mission. Ohne Beschriftung gilt der Name des Rohstoffs."""
    rows = []
    for goal in entry["goals"]:
        name = pick(B.ITEMS[goal["item"]][1])
        label = {"signals": tr("Funkrätsel", "Radio puzzles"), "minute": tr(f"{name} in einer Minute", f"{name} in one minute")}.get(goal["kind"], name)
        rows.append([goal["item"], goal["need"] if entry["done"] else min(goal["need"], _have(world, goal)), goal["need"], label])
    return rows


def view(world):
    """Für die Oberfläche. None, solange die Station fehlt."""
    free = world.free
    if world.station_at is None or free.task is None:
        return None
    task, (title, text) = free.task, TASKS[free.task["kind"]]
    return {"title": pick(title), "text": pick(text), "goals": _rows(world, task), "done": task["done"], "old": task["day"] != today(), "reward": pick(REWARD_TEXT),
            "own": {"goals": _rows(world, free.own), "done": free.own["done"]} if free.own else None, "counts": list(free.counts)}
