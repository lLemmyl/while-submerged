"""Wann welche Upgrade-Stufe dran ist.

Jede Stufe wird an einer festen Stelle im Spiel verlangt: entweder von einer Kauf-Mission oder nebenbei (HERE). Vorher ist sie gesperrt.
So weiß man immer, was als Nächstes zu kaufen ist, und niemand kauft sich versehentlich weit am Spiel vorbei.
Nach der letzten Mission und für Leute, die schon programmieren können, ist alles offen.
"""
from . import balance as B
from . import missions
from .lang import pick, tr

# Mission -> was mit ihr nebenbei dran ist, zusätzlich zu dem, was Kauf-Missionen selbst verlangen
HERE = {
    "shop": (("drills", 1),),            # hier kauft das Programm, die Mission „Kaufe den Bohrer“ kommt erst danach
    "own_command": (("nodules", 1),),
    "limit": (("speed", 2), ("speed", 3)),
    "frequency": (("nodules", 2),),
    "counting": (("growth", 1),),
    "go": (("drills", 2),),
    "unpack": (("crystals", 2),),
    "puzzle": (("speed", 4),),
    "solve": (("cooling", 1),),
    "buoy_row": (("fast_forward", 1),),
    "warmer": (("growth", 2),),
    "wreck": (("tuner", 1),),
    "directions": (("size", 3),),
    "table": (("nodules", 3),),
    "supply": (("drills", 3),),
    "second_drone": (("cooling", 2),),
    "crew": (("fleet", 2),),
    "radio_2": (("speed", 5),),
    "sorting": (("crystals", 3),),
    "glue": (("tuner", 2),),
    "cut": (("growth", 3),),
    "safe_number": (("lookout", 1),),
    "is_prime": (("fast_forward", 2),),
    "gather": (("sonar", 2),),
    "brackets": (("size", 4),),
    "places": (("nodules", 4),),
    "side_by_side": (("drills", 4),),
    "kinds": (("speed", 6),),
    "average": (("fleet", 3),),
    "top_three": (("crystals", 4),),
    "part_answers": (("size", 5),),
    "part_relics": (("speed", 7),),
    "first_mussel": (("cooling", 3),),
    "swap": (("sonar", 3),),
    "sort_round": (("fast_forward", 3),),
    "own_file": (("fleet", 4),),
    "price": (("speed", 8),),
    "sell": (("drills", 5),),
    "profit": (("nodules", 5),),
    "ask_number": (("beacons", 4),),
    "write_file": (("mussels", 2),),
    "part_pearls": (("crystals", 5),),
    "part_coins": (("market", 2),),
    "first_part": (("size", 6),),
    "recipe": (("workshop", 2),),
    "engine": (("speed", 9),),
    "blueprint": (("sonar", 4),),
    "method": (("nodules", 6),),
    "full_tank": (("drills", 6),),
    "cargo": (("fleet", 5), ("market", 3)),
    "store": (("mussels", 3), ("crystals", 6)),
    "report": (("speed", 10), ("nodules", 7)),
    "part_make": (("workshop", 3), ("drills", 7)),
    "station": (("fleet", 6), ("fast_forward", 4)),
}
LATE = {"outer_field"}   # erst nach der Station


def _opens():
    result = {}
    for number, mission in enumerate(missions.MISSIONS):
        for step in (*HERE.get(mission.key, ()), *([(mission.upgrade, mission.level)] if mission.upgrade else [])):
            result.setdefault(step, number)
    return result


OPENS = _opens()   # (Upgrade, Stufe) -> Nummer der Mission, ab der sie dran ist


def free(world):
    """Ob schon alles offen ist."""
    return not world.ordered or world.mission >= len(missions.MISSIONS) or world.station_at is not None


def opens(world, key):
    """Nummer der Mission, ab der die nächste Stufe dran ist. None: Sie ist es schon oder es gibt keine mehr."""
    level = world.levels[key] + 1
    if free(world) or level > len(B.UPGRADES[key][3]):
        return None
    number = OPENS.get((key, level), len(missions.MISSIONS))
    return number if number > world.mission else None


def waiting(world):
    """Was jetzt nebenbei gekauft werden soll, das Älteste zuerst: [[Upgrade, Stufe], ...]"""
    if free(world):
        return []
    current = missions.MISSIONS[world.mission]
    wanted = sorted((number, key, level) for (key, level), number in OPENS.items()
                    if number <= world.mission and level == world.levels[key] + 1 and key != current.upgrade and not world.missing_requirements(key))
    return [[key, level] for _, key, level in wanted]


def later(world, key):
    """Der Satz dazu, wenn jemand zu früh kaufen will."""
    number = opens(world, key)
    name, level = pick(B.UPGRADES[key][1]), world.levels[key] + 1
    return number is not None and tr(f"„{name}“ Stufe {level} ist noch nicht dran. Sie öffnet sich mit Mission {number + 1}, du bist bei {world.mission + 1}.",
                                     f"“{name}” level {level} is not available yet. It opens with mission {number + 1}, you are at {world.mission + 1}.")
