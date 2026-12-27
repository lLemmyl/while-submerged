"""Übungen neben der Farm: eigene Datei, eigenes Übungsfeld, dazu die Auswahl der täglichen Auffrischung.

Was in einer Übungsdatei steht, läuft nie auf der Farm des Spielers. Deshalb arbeitet dort alles weiter.
"""
import datetime
import os

from . import balance as B
from . import missions, projects, puzzles, solutions
from .lang import tr
from .world import Cell, World

PREFIX = "practice_"
# Mehr Vorrat nach diesen Upgrades, damit das Übungsfeld nicht erst gefüllt werden muss
STOCK = {"drills": {"nodule": 100}, "crystals": {"nodule": 300, "ore": 600}, "beacons": {"crystal": 1000},
         "mussels": {"nodule": 9000, "ore": 50000, "crystal": 10 ** 6, "data": 1000}, "workshop": {"pearl": 1000, "coin": 1000}}
# Was beim ersten Mal aus der Mission davor noch dasteht: [(Gerät, Feld in der untersten Reihe, Größe oder Farbe), ...] und wo die Drohne steht
PLACED = {"look": ([("drill", 0, 1)], 0), "unpack": ([("beacon", 0, 0)], 0), "nothing": ([("beacon", 0, 0)], 0), "entry": ([("drill", 1, 1)], 0),
          "kinds": ([("drill", 1, 1), ("crystal", 2, 2), ("drill", 3, 1)], 0), "swap_if": ([("mussel", 0, 7), ("mussel", 1, 3)], 1),
          "write_file": ([("drill", 0, 1)], 0), "inventory": ([("crystal", 0, 2), ("drill", 1, 1), ("drill", 3, 1)], 0)}
DAYS = (1, 3, 8, 21, 60)   # Abstand bis zur nächsten Auffrischung, nach jeder bestandenen länger
FIRST_REFRESH = "ask"      # was davor kommt, benutzt man ohnehin ständig


def file_name(mission):
    return f"{PREFIX}{mission.key}.py"


def by_key(key):
    return next((m for m in (*missions.MISSIONS, *projects.PROJECTS) if m.key == key), None)


def mission_of(name):
    """Zu welcher Mission diese Übungsdatei gehört, oder None bei allen anderen Dateien."""
    return by_key(name[len(PREFIX):-3]) if isinstance(name, str) and name.startswith(PREFIX) and name.endswith(".py") else None


def ripen(world):
    """Überall ist schon etwas gewachsen."""
    for row in world.cells:
        for cell in row:
            cell.t0 = -100.0


def field(mission, seed=None, bare=False):
    """Ein Spielfeld, wie es in diesem Moment des Spiels aussieht. Alles ist reif, damit schon der erste Start etwas bringt.

    bare: ohne Geräte. Der Probelauf stellt seine eigenen auf."""
    world = World(seed)
    done = projects.needs(mission) if isinstance(mission, projects.Project) else missions.MISSIONS.index(mission)
    for before in missions.MISSIONS[:done]:
        if before.upgrade:
            world.levels[before.upgrade] = before.level
            if not mission.upgrade:
                world.items.update(STOCK.get(before.upgrade, {}))
    world.total.update(world.items)
    world._resize(B.SIZES[world.levels["size"]])
    ripen(world)
    if not bare:
        place(world, mission.key)
    return world


def place(world, key):
    devices, start = PLACED.get(key, ((), 0))
    for kind, x, freq in devices:
        cell = world.cells[0][x] = Cell(kind, 0.0 if kind == "drill" else -100.0)   # ein alter Bohrer wäre schon durchgebrannt
        cell.freq = freq
        if kind == "beacon":
            cell.signal = puzzles.generate(world.levels["beacons"], world.rng)
    world.drones[0].x = start


def supply(mission, folder):
    """Dateien, die eine Mission davor angelegt hätte. Was schon da ist, bleibt, wie es ist."""
    if mission.key == "read_file":
        try:
            with open(os.path.join(folder, "log.txt"), "x", encoding="utf-8") as file:
                file.write(tr("Tag 1: Thing.DRILL unter mir.", "Day 1: Thing.DRILL below me."))
        except OSError:
            pass


def first_code(mission, scripts):
    """Womit die Übungsdatei beginnt: leer, mit einem kaputten Programm oder mit dem Stand der Aufgabe davor."""
    if mission.starter:
        return mission.starter
    if mission.follows:
        before = by_key(mission.follows)
        return scripts.get(file_name(before), "").strip() and scripts[file_name(before)] or before.solution + "\n"
    return ""


def today():
    return datetime.date.today().toordinal()


def refreshable(mission):
    """Kleine Aufgaben zu einem einzelnen Thema, die ein paar Minuten dauern."""
    return bool(mission.wants_code and not (mission.rate or mission.record or mission.proof and not mission.unproven or mission.files or mission.follows)
                and mission.key not in solutions.SOLUTIONS and any(page[0] for page in mission.pages))


def refresh(world, day=None):
    """Welche Mission heute zum Auffrischen dran ist, oder None. Höchstens eine am Tag."""
    day = today() if day is None else day
    if world.refreshed == day:
        return None
    start = [m.key for m in missions.MISSIONS].index(FIRST_REFRESH)
    waiting = []
    for index, mission in enumerate(missions.MISSIONS[start:world.mission], start):
        if mission.key in world.skipped or not refreshable(mission):
            continue
        last, times = world.practised.get(mission.key, (0, 0))   # 0: vor langer Zeit, unbekannt wann
        if day - last >= DAYS[min(times, len(DAYS) - 1)]:
            waiting.append((times, last, index, mission))
    return min(waiting, key=lambda w: w[:3])[3] if waiting else None
