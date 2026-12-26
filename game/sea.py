"""Ereignisse im Meer, nach dem Kauf des Ausgucks: eine Kiste, eine Schildkröte oder eine Strömung.

Alles ist ein Geschenk: Wer nichts tut, verliert nichts. Wann was passiert, folgt allein aus einer Startzahl und der Spielzeit. So muss
nichts mitlaufen, und im Probelauf und auf Übungsfeldern (World.sea ist dort None) bleibt das Meer ruhig.
"""
import math
import random

from . import balance as B

KINDS = ("chest", "current", "turtle")
CYCLE = 120.0        # Sekunden: höchstens ein Ereignis je Abschnitt
LASTS = 45.0
FIRST = 10.0         # so bald kommt das erste nach dem Kauf
STEP = 3.0           # so lange bleibt die Schildkröte auf einem Feld
CHEST = 5            # so viele Wracks ist eine Kiste wert
TURTLE = 8           # so viele Funkrätsel ist ein Treffen mit der Schildkröte wert
CURRENT = 2          # so viel mal so viel bringt der Rohstoff der Strömung
SOURCES = {"nodule": None, "ore": "drills", "crystal": "crystals", "pearl": "mussels"}


def start(world):
    return {"seed": world.rng.randrange(10 ** 9), "since": world.time, "taken": -1}


def load(data, world):
    """Kann aus einer fremden Datei kommen: Passt etwas nicht, fängt der Ausguck von vorn an."""
    if not world.levels["lookout"]:
        return None
    if not isinstance(data, dict) or type(data.get("seed")) is not int or type(data.get("taken")) is not int:
        return start(world)
    since = data.get("since")
    if type(since) not in (int, float) or not math.isfinite(since) or not 0 <= since <= world.time or not abs(data["seed"]) < 10 ** 12:
        return start(world)
    return {"seed": data["seed"], "since": since, "taken": data["taken"]}


def now(world, at=None):
    """Was gerade los ist (oder zur Spielzeit at): {"kind", "number", "left" und "x", "y" oder "item"}. Sonst None."""
    if world.sea is None or not world.levels["lookout"]:
        return None
    number, inside = divmod((world.time if at is None else at) - world.sea["since"], CYCLE)
    number = int(number)
    rng = random.Random(f"{world.sea['seed']} {number}")
    age = inside - (rng.uniform(FIRST, CYCLE - LASTS) if number else FIRST)
    if number == world.sea["taken"] or not 0 <= age < LASTS:
        return None
    # Zuerst einmal jede Art, danach der Zufall
    kind = KINDS[number] if number < len(KINDS) else rng.choice(KINDS)
    event, size = {"kind": kind, "number": number, "left": LASTS - age}, world.size
    if kind == "current":
        return {**event, "item": rng.choice([item for item, upgrade in SOURCES.items() if upgrade is None or world.levels[upgrade]])}
    x, y = int(rng.random() * size), int(rng.random() * size)
    if kind == "turtle" and size > 1:   # schwimmt ihre Reihe entlang und kehrt am Rand um
        way = (x + int(age / STEP)) % (2 * size - 2)
        x = min(way, 2 * size - 2 - way)
    return {**event, "x": x, "y": y}


def stage(world, kind):
    """Lässt ein Ereignis sofort beginnen, für den Entwicklermodus. Die Uhr geht dafür vor, wenn es noch zu früh ist."""
    number, seed = KINDS.index(kind), world.rng.randrange(10 ** 9)
    begins = number * CYCLE + (random.Random(f"{seed} {number}").uniform(FIRST, CYCLE - LASTS) if number else FIRST) + 0.01
    world.time = max(world.time, begins)
    world.sea = {"seed": seed, "since": world.time - begins, "taken": -1}


def told(world):
    """Antwort von get_event()."""
    event = now(world)
    return event and [event["kind"], event.get("item") or [event["x"], event["y"]]]


def bonus(world, item, amount):
    """Was die Strömung zusätzlich bringt."""
    event = now(world)
    return amount * (CURRENT - 1) if event and event.get("item") == item else 0


def catch(world, x, y):
    """Holt Kiste oder Schildkröte auf diesem Feld: (Rohstoff, Menge) oder None."""
    event = now(world)
    if not event or (event.get("x"), event.get("y")) != (x, y):
        return None
    world.sea["taken"] = event["number"]
    if event["kind"] == "chest":
        return "relic", CHEST * world.relics
    return "data", TURTLE * B.PUZZLE_REWARD[world.levels["beacons"]]


def view(world, at):
    """Für die Oberfläche. at: Spielzeit, die gerade zu sehen ist. Mitten in einem langen Befehl ist sie weiter als world.time"""
    event = now(world, at)
    return event and {**event, "left": round(event["left"], 1)}
