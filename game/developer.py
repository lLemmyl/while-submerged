"""Entwicklermodus: überall hinspringen und alles auslösen, ohne es erst freizuspielen.

Er hat einen eigenen Spielstand (in save.json steht "developer": true), und nur dort wirkt etwas davon. So kann er den echten
Fortschritt nie anfassen. Geöffnet wird er mit fünf Klicks auf die Versionsnummer in den Einstellungen.
"""
from . import balance as B
from . import feats, freeplay, missions, practice, projects, riddles, sea
from .world import World

END = "end"            # statt einer Mission: alles geschafft, freies Spiel
STOCK = 5_000_000


def _whole(value, low, high):
    if type(value) is not int or not low <= value <= high:
        raise ValueError(value)
    return value


def resize(world):
    """Das Feld passt zu den Upgrades, auch wenn es dafür kleiner werden muss."""
    size = B.SIZES[world.levels["size"]] + B.OUTER_FIELD * world.levels["outer_field"]
    if size < world.size:
        world.cells = [row[:size] for row in world.cells[:size]]
        world.drones = {0: world.drones[0]}
        world.drones[0].x = world.drones[0].y = 0
    if size != world.size:
        world._resize(size)


def level(world, key, value):
    """Stellt ein Upgrade auf genau diese Stufe, ohne dass es etwas kostet."""
    world.levels[key] = _whole(value, 0, len(B.UPGRADES[key][3]))
    resize(world)
    if key == "surface":
        world.won_at = world.time if value else None
    elif key == "station":
        world.station_at = world.time if value else None
    elif key == "lookout":
        world.sea = sea.start(world) if value else None
    elif key == "cooling":
        for y in range(world.size):
            for x in range(world.size):
                world._update_rates(x, y)


def jump(world, key):
    """Ein neues Feld, wie es bei dieser Mission aussieht. Statistik, Erfolge und gelöste Rätsel bleiben."""
    if key == END:
        there = World()
        for upgrade, (_, _, _, costs, _) in B.UPGRADES.items():
            level(there, upgrade, len(costs) if upgrade != "outer_field" else 0)
        there.items = dict.fromkeys(there.items, STOCK)
        practice.ripen(there)
        there.mission = len(missions.MISSIONS)
    else:
        number = missions.finished(None).index(key)
        there = practice.field(missions.MISSIONS[number])
        there.mission = number
        for ending, name in (("surface", "won_at"), ("station", "station_at")):
            if there.levels[ending]:
                setattr(there, name, there.time)
        if there.levels["lookout"]:
            there.sea = sea.start(there)
    there.total.update({item: max(there.total[item], amount) for item, amount in there.items.items()})
    there.record, there.riddles, there.projects, there.practised = world.record, world.riddles, world.projects, world.practised
    return there


def solve(world):
    """Was man für die aktuelle Mission schreiben muss. Fehlt für das Upgrade etwas im Lager, liegt es danach da."""
    if world.mission >= len(missions.MISSIONS):
        return {"text": None}
    mission = missions.MISSIONS[world.mission]
    if mission.upgrade:
        for item, amount in B.UPGRADES[mission.upgrade][3][mission.level - 1].items():
            world.items[item] = max(world.items[item], amount)
    return {"text": mission.solution, "files": [list(file) for file in mission.files], "practice": mission.bench is not None, "buy": mission.upgrade}


def everything(world, on):
    """Erfolge, Sterne, Rätsel und Projekte: alles geschafft oder alles wieder offen."""
    if not on:
        world.record, world.riddles, world.projects = feats.Record(), set(), set()
        return
    world.record.stars = {m.key: feats.OWN + feats.SHORT for m in missions.MISSIONS if feats.starred(m)}
    world.riddles = {riddle.key for riddle in riddles.RIDDLES}
    world.projects = {project.key for project in projects.PROJECTS}
    world.record.earned += [key for key, *_ in feats.FEATS if key not in world.record.earned]


def puzzles(world):
    """Rätsel und Projekte sind wieder ungelöst, alles andere bleibt."""
    world.riddles, world.projects = set(), set()


def refresher(world):
    """Heute steht wieder eine Auffrischung an, falls schon eine passende Mission geschafft ist."""
    world.refreshed = 0
    world.practised = {}


def daily(world):
    """Eine andere Aufgabe des Tages."""
    if world.station_at is not None:
        kinds = list(dict.fromkeys(freeplay.ORDER))   # „order“ kommt an zwei Tagen vor, hier reicht jede Art einmal
        now = world.free.task["kind"] if world.free.task else None
        kind = kinds[(kinds.index(now) + 1) % len(kinds)] if now in kinds else kinds[0]
        world.free.task = {**freeplay._daily(world, freeplay.ORDER.index(kind)), "day": freeplay.today()}


def stock(world, amount):
    for item in world.items:
        world.items[item] = _whole(amount, 0, 10 ** 12)
        world.total[item] = max(world.total[item], amount)


def forward(world, seconds):
    """Dreht die Uhr vor: Alles wächst so lange weiter, nur geerntet hat niemand."""
    world.time += _whole(seconds, 1, 86400)


def event(world, kind):
    if not world.levels["lookout"]:
        world.levels["lookout"] = 1
    sea.stage(world, kind)
