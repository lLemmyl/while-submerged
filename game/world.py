"""Spielregeln ohne Grafik. Zeit vergeht nur durch Aktionen der Drohnen."""
import math
import datetime
import random
from collections import Counter, deque

from . import balance as B
from . import feats, freeplay, missions, orders, puzzles, sea
from .lang import pick, tr

SAVE_VERSION = 1   # erhöhen, wenn ältere Spiele neue Spielstände nicht mehr lesen könnten

DIRS = {"North": (0, 1), "East": (1, 0), "South": (0, -1), "West": (-1, 0)}


class GameError(Exception):
    """Fehler, der im Spielercode als GameError ausgelöst wird."""


def clock(data):
    """Wie lange jemand wirklich gespielt hat. seconds: Zeit vor dem Bildschirm, won und station: wie viel es bei den beiden Kapitelenden war.
    since: Fassung, seit der gezählt wird, None = von Anfang an. In Spielständen von davor ist die Zeit bis dahin nicht bekannt."""
    from .desktop import VERSION
    old, fresh = data.get("played"), {"seconds": 0.0, "since": None if not data.get("time") else VERSION, "won": None, "station": None}
    if not isinstance(old, dict):
        return fresh
    number = lambda key: float(old[key]) if type(old.get(key)) in (int, float) and 0 <= old[key] < 1e9 else None  # noqa: E731
    since = old.get("since")
    return {"seconds": number("seconds") or 0.0, "since": since[:12] if isinstance(since, str) else None, "won": number("won"), "station": number("station")}


class Cell:
    __slots__ = ("kind", "t0", "heat", "heat_t", "rate", "freq", "signal")

    def __init__(self, kind="nodule", t0=0.0):
        self.kind, self.t0 = kind, t0
        self.heat, self.heat_t, self.rate = 0.0, t0, 1.0
        self.freq, self.signal = 0, None

    def to_list(self):
        return [getattr(self, s) for s in self.__slots__]

    @classmethod
    def from_list(cls, values):
        cell = cls()
        for slot, value in zip(cls.__slots__, values):
            setattr(cell, slot, value)
        return cell


class Drone:
    def __init__(self, id, x=0, y=0, time=0.0):
        self.id, self.x, self.y, self.time = id, x, y, time
        self.px, self.py = x, y          # vorherige Position (für die Animation)


class World:
    def __init__(self, seed=None):
        self.rng = random.Random(seed)
        self.time = 0.0
        self.items = {k: 0 for k in B.ITEMS}
        self.total = {k: 0 for k in B.ITEMS}
        self.levels = {k: 0 for k in B.UPGRADES}
        self.won_at = None
        self.station_at = None
        self.played = {"seconds": 0.0, "since": None, "won": None, "station": None}   # echte Zeit vor dem Bildschirm, siehe clock()
        self.glut = {}                    # Markt: Item -> (Überangebot, Zeitpunkt)
        self.solved = 0
        self.passed = set()       # Missionen, deren Prüfstand gerade bestanden wurde (wird nicht gespeichert)
        self.proven = set()       # Missionen, deren Probelauf gerade bestanden wurde (wird nicht gespeichert)
        self.shown = set()        # Missionen, deren Programm der Spieler gestartet und arbeiten gesehen hat (wird nicht gespeichert)
        self.kinds = set()        # welche Rätselarten schon gelöst sind
        self.heard = False        # seit dem Spielstart schon ein Signal abgeholt?
        self.mission = 0                  # Nummer der aktuellen Mission
        self.skipped = set()              # Schlüssel übersprungener Missionen, zum Nachholen
        self.ahead = set()                # schon geschafft, aber nach einem früheren Einstieg liegen sie wieder vor einem, siehe headstart.back
        self.jump = None                  # der letzte Sprung nach vorn, siehe headstart.begin
        self.record = feats.Record()      # Statistik, Erfolge, Sterne
        self.sea = None                   # Ereignisse im Meer, siehe sea.py
        self.free = freeplay.Free()       # Tagesaufgabe und eigenes Ziel nach der Station
        self.riddles = set()              # gelöste Rätsel, siehe riddles.py
        self.projects = set()             # geschaffte Projekte, siehe projects.py
        self.practised = {}               # Mission -> (Tag, wie oft aufgefrischt), siehe practice.refresh
        self.refreshed = 0                # Tag der letzten Auffrischung
        self.attempts = set()             # angefangene Wiederholungen, deren Datei bleibt
        self.visited = {(0, 0)}           # befahrene Felder seit der letzten Vergrößerung
        self.size = B.SIZES[0]
        # Beim Start liegen überall schon fertige Knollen
        self.cells = [[Cell("nodule", -B.NODULE_TIME) for _ in range(self.size)]
                      for _ in range(self.size)]
        self.relic = (1, 1)
        self._move_relic()
        self.drones = {0: Drone(0)}
        self.events = deque(maxlen=150)   # Effekte für die Anzeige
        self.moves = deque(maxlen=400)    # (Drohne, von x, y, nach x, y, Start, Ende)
        self.gains = deque()              # (Zeit, Item, Menge) für "pro Minute"
        self.ordered = False             # Upgrades nur, wenn sie dran sind (orders.py). Der Server schaltet das ein, Testfelder brauchen es nicht
        self.habits = deque(maxlen=800)   # (Zeit, was geklappt hat oder nicht), nur für die Hilfe

    # ---------------------------------------------------------------- Hilfen
    @property
    def speed(self):
        return B.SPEED_FACTOR ** self.levels["speed"]

    @property
    def fastest(self):
        """So viel schneller darf die Farm im Zeitraffer höchstens laufen."""
        return 1 + self.levels["fast_forward"]

    @property
    def frequencies(self):
        return B.FREQUENCIES - self.levels["tuner"]

    @property
    def nodule_time(self):
        return B.NODULE_TIME * B.GROWTH_FACTOR ** self.levels["growth"]

    @property
    def max_drones(self):
        return B.FLEET[self.levels["fleet"]]

    @property
    def relics(self):
        """So viele Relikte liegen in einem Wrack."""
        return self.size * 2 ** (self.levels["sonar"] - 1)

    def neighbours(self, x, y):
        for dx, dy in DIRS.values():
            if 0 <= x + dx < self.size and 0 <= y + dy < self.size:
                yield x + dx, y + dy

    def progress(self, cell, now=None):
        """Reifegrad 0..1 eines Feldes."""
        now = self.time if now is None else now
        duration = {"nodule": self.nodule_time, "crystal": B.CRYSTAL_TIME,
                    "beacon": B.BEACON_TIME, "mussel": B.MUSSEL_TIME}.get(cell.kind)
        if duration is None:
            return 1.0
        return min(1.0, max(0.0, (now - cell.t0 + 1e-9) / duration))

    def time_left(self, cell):
        """Sekunden, bis collect() hier etwas bringt."""
        if cell.kind == "drill":   # bis zum ersten Stück Erz, siehe drill_ore
            return max(0.0, cell.t0 + math.sqrt(10 / 2 ** (self.levels["drills"] - 1)) - self.time)
        duration = {"nodule": self.nodule_time, "crystal": B.CRYSTAL_TIME, "mussel": B.MUSSEL_TIME}.get(cell.kind, 0.0)
        return max(0.0, cell.t0 + duration - self.time)

    def heat(self, cell, now=None):
        now = self.time if now is None else now
        degrees = cell.heat + (now - cell.heat_t) * cell.rate * 100 / B.DRILL_HEAT_TIME
        return min(100.0, max(0.0, degrees))

    def _update_rates(self, x, y):
        """Nachbarschaft von (x, y) hat sich geändert: Erwärmung neu berechnen."""
        for cx, cy in [(x, y), *self.neighbours(x, y)]:
            cell = self.cells[cy][cx]
            if cell.kind != "drill":
                continue
            cell.heat, cell.heat_t = self.heat(cell), self.time
            near = sum(self.cells[ny][nx].kind == "drill" for nx, ny in self.neighbours(cx, cy))
            # freq speichert beim Bohrer dessen individuelle Streuung
            cell.rate = (cell.freq * (1 + B.DRILL_NEIGHBOUR_HEAT * near)
                         / B.COOLING_FACTOR ** self.levels["cooling"])

    def _move_relic(self):
        options = [(x, y) for x in range(self.size) for y in range(self.size)
                   if (x, y) != self.relic]
        self.relic = self.rng.choice(options)

    def _gain(self, item, amount, x, y, gift=0):
        """gift: ein Geschenk des Meeres obendrauf. Es zählt nicht zur Leistung der Farm, also nicht für „pro Minute“ und Rekorde."""
        self.items[item] += amount + gift
        self.total[item] += amount + gift
        self.events.append(("gain", x, y, f"+{amount + gift}", B.ITEMS[item][2]))
        if not amount:
            return
        self.gains.append((self.time, item, amount))
        self.record.gain(self.time, item, amount)

    def learned(self, key):
        """Diese Mission wurde gerade geschafft, zum ersten Mal oder noch einmal. Die Belohnung gibt es nur beim ersten Mal."""
        if key in self.skipped or self.mission < len(missions.MISSIONS) and missions.MISSIONS[self.mission].key == key:
            for item, amount in missions.REWARDS.get(key, {}).items():
                self.items[item] += amount   # nicht über _gain: „pro Minute“ und „auf einmal“ zählen nur Geerntetes
            if key == "first_run":   # Die Zeit steht, solange nichts läuft: Sonst träfe collect() in Mission 2 auf ein leeres Feld
                cell = self._cell(self.drones[0])
                if cell.kind == "nodule":
                    cell.t0 = min(cell.t0, self.time - self.nodule_time)
        day = datetime.date.today().toordinal()
        last, times = self.practised.get(key, (day, -1))
        self.practised[key] = (day, times + (day > last or times < 0))
        self.skipped.discard(key)
        self.attempts.discard(key)

    def note(self, *what):
        self.habits.append((self.time, what))

    def rates(self, window=60.0):
        while self.gains and self.gains[0][0] < self.time - window:
            self.gains.popleft()
        result = Counter()
        for _, item, amount in self.gains:
            result[item] += amount
        return {k: result[k] * 60 / window for k in self.items}

    def can_pay(self, cost):
        return all(self.items[k] >= v for k, v in cost.items())

    def _pay(self, cost):
        for k, v in cost.items():
            self.items[k] -= v

    def require(self, upgrade, what):
        if not self.levels[upgrade]:
            name = pick(B.UPGRADES[upgrade][1])
            raise GameError(tr(f"{what} ist noch gesperrt. Schalte zuerst das Upgrade '{name}' frei.",
                               f"{what} is still locked. Unlock the '{name}' upgrade first."))

    def unlocked(self, command):
        self.require(B.LOCKS[command], f"{command}()")

    # -------------------------------------------------------------- Upgrades
    def upgrade_cost(self, key):
        """Kosten der nächsten Stufe oder None, wenn ausgebaut."""
        costs = B.UPGRADES[key][3]
        level = self.levels[key]
        return costs[level] if level < len(costs) else None

    def missing_requirements(self, key):
        return [r for r in B.UPGRADES[key][4] if not self.levels[r]]

    def unlock(self, key):
        cost = self.upgrade_cost(key)
        if self.ordered and orders.opens(self, key) is not None:
            self.note("early", key)
            return False
        if cost is None or self.missing_requirements(key) or not self.can_pay(cost):
            return False
        self._pay(cost)
        self.levels[key] += 1
        if key in ("size", "outer_field"):
            self._resize(B.SIZES[self.levels["size"]] + B.OUTER_FIELD * self.levels["outer_field"])
        if key == "cooling":
            for y in range(self.size):
                for x in range(self.size):
                    self._update_rates(x, y)
        if key == "surface":
            self.won_at, self.played["won"] = self.time, self.played["seconds"]
        if key == "station":
            self.station_at, self.played["station"] = self.time, self.played["seconds"]
        if key == "lookout":
            self.sea = sea.start(self)
        return True

    def _resize(self, size):
        for row in self.cells:
            row.extend(Cell("nodule", self.time) for _ in range(size - len(row)))
        self.cells.extend([Cell("nodule", self.time) for _ in range(size)]
                          for _ in range(size - len(self.cells)))
        self.size = size
        self.visited.clear()
        self._move_relic()

    # -------------------------------------------------------------- Aktionen
    def act(self, drone, op, args):
        """Führt eine Aktion aus. Rückgabe: (Ergebnis, Dauer in Sekunden)."""
        handler = getattr(self, "do_" + op, None)
        if handler is None:
            raise GameError(tr(f"Unbekannte Aktion: {op}", f"Unknown action: {op}"))
        # Dauer vorher bestimmen, damit ein Tempo-Upgrade erst danach wirkt
        cost = args[0] if op == "wait" else B.COST.get(op, B.SENSOR_COST) / self.speed
        drone.px, drone.py = drone.x, drone.y
        value = handler(drone, *args)
        if op == "craft" and value:
            cost = B.CRAFT_TIME * args[1] / self.speed / 2 ** (self.levels["workshop"] - 1)
        if (drone.px, drone.py) != (drone.x, drone.y):
            self.moves.append((drone.id, drone.px, drone.py, drone.x, drone.y,
                               self.time, self.time + cost))
        return value, cost

    def _cell(self, d):
        return self.cells[d.y][d.x]

    def _clear(self, d):
        self.cells[d.y][d.x] = Cell("nodule", self.time)
        self._update_rates(d.x, d.y)

    def do_move(self, d, direction):
        self.unlocked("move")
        dx, dy = DIRS[direction]
        if not (0 <= d.x + dx < self.size and 0 <= d.y + dy < self.size):
            self.note("wall")
            return False
        self.note("moved")
        self.visited.add((d.x, d.y))
        d.x, d.y = d.x + dx, d.y + dy
        self.visited.add((d.x, d.y))
        return True

    def _harvest(self, item, amount, d):
        self._gain(item, amount, d.x, d.y, sea.bonus(self, item, amount))

    def do_collect(self, d):
        cell = self._cell(d)
        if cell.kind == "nodule":
            if self.progress(cell) < 1:
                return False
            cell.t0 = self.time
            self._harvest("nodule", 2 ** self.levels["nodules"], d)
            return True
        if cell.kind == "drill":
            ore = self.drill_ore(cell)
            burnt = self.heat(cell) >= 100
            self._clear(d)
            self.note("burnt" if burnt else "drilled")
            if ore:
                self._harvest("ore", ore, d)
            elif burnt:
                self.events.append(("gain", d.x, d.y, tr("durchgebrannt", "burnt out"), "#ff5a5a"))
            return ore > 0
        if cell.kind == "crystal":
            if self.progress(cell) < 1:
                return False
            group = self.crystal_group(d.x, d.y)
            self.note("group" if len(group) > 2 else "single")
            for x, y in group:
                self.cells[y][x] = Cell("nodule", self.time)
                self.events.append(("flash", x, y, "", "#b58cff"))
            amount = len(group) ** 2 * 2 ** (self.levels["crystals"] - 1)
            self._harvest("crystal", amount, d)
            return True
        if cell.kind == "mussel":
            if self.progress(cell) < 1:
                return False
            first, last = self.mussel_run(d.x, d.y)
            for x in range(first, last + 1):
                self.cells[d.y][x] = Cell("nodule", self.time)
                self.events.append(("flash", x, d.y, "", "#ffc4dd"))
            self._harvest("pearl", (last - first + 1) ** 2 * 2 ** (self.levels["mussels"] - 1), d)
            return True
        return False  # Bojen werden mit send() geleert oder mit remove() abgebaut

    def drill_ore(self, cell, now=None):
        now = self.time if now is None else now
        if self.heat(cell, now) >= 100:
            return 0
        return int((now - cell.t0) ** 2 / 10 * 2 ** (self.levels["drills"] - 1))

    def crystal_group(self, x, y):
        """Zusammenhängende reife Kristalle gleicher Frequenz."""
        freq = self.cells[y][x].freq
        group, todo = {(x, y)}, [(x, y)]
        while todo:
            for nx, ny in self.neighbours(*todo.pop()):
                c = self.cells[ny][nx]
                if ((nx, ny) not in group and c.kind == "crystal"
                        and c.freq == freq and self.progress(c) >= 1):
                    group.add((nx, ny))
                    todo.append((nx, ny))
        return group

    def mussel_run(self, x, y):
        """Längstes Stück der Reihe um x herum, das reif und von West nach Ost sortiert ist."""
        row = self.cells[y]

        def fits(left, right):
            return (row[right].kind == row[left].kind == "mussel"
                    and row[left].freq <= row[right].freq
                    and min(self.progress(row[left]), self.progress(row[right])) >= 1)
        first = last = x
        while first > 0 and fits(first - 1, first):
            first -= 1
        while last < self.size - 1 and fits(last, last + 1):
            last += 1
        return first, last

    def do_swap(self, d, direction):
        self.unlocked("swap")
        x, y = d.x + DIRS[direction][0], d.y + DIRS[direction][1]
        if not (0 <= x < self.size and 0 <= y < self.size
                and self._cell(d).kind == self.cells[y][x].kind == "mussel"):
            return False
        self.cells[d.y][d.x], self.cells[y][x] = self.cells[y][x], self.cells[d.y][d.x]
        return True

    def do_can_collect(self, d):
        cell = self._cell(d)
        if cell.kind == "drill":
            return self.drill_ore(cell) > 0
        return cell.kind != "beacon" and self.progress(cell) >= 1

    def do_build(self, d, kind):
        if kind not in B.BUILD_COST:
            raise GameError(tr("Manganknollen wachsen von selbst und können nicht gebaut werden.",
                               "Nodules grow by themselves and can't be built."))
        self.require(B.THING_LOCKS[kind], f"Thing.{kind.upper()}")
        free = self._cell(d).kind == "nodule"
        if not free or not self.can_pay(B.BUILD_COST[kind]):
            self.note("poor" if free else "full", kind)
            return False
        self.note("built", kind)
        self._pay(B.BUILD_COST[kind])
        cell = self.cells[d.y][d.x] = Cell(kind, self.time)
        if kind == "drill":
            cell.freq = self.rng.uniform(0.75, 1.3)
            self._update_rates(d.x, d.y)
        elif kind == "crystal":
            cell.freq = self.rng.randint(1, self.frequencies)
        elif kind == "mussel":
            cell.freq = self.rng.randint(1, 9)
        else:
            cell.signal = puzzles.generate(self.levels["beacons"], self.rng)
        return True

    def do_remove(self, d):
        self.unlocked("remove")
        if self._cell(d).kind == "nodule":
            return False
        self._clear(d)
        return True

    def do_look(self, d):
        return self._cell(d).kind

    def do_measure(self, d):
        self.unlocked("measure")
        cell = self._cell(d)
        if cell.kind == "drill":
            return round(self.heat(cell), 1)
        return cell.freq if cell.kind in ("crystal", "mussel") else None

    def do_tune(self, d):
        self.unlocked("tune")
        cell = self._cell(d)
        if cell.kind != "crystal":
            return False
        cell.freq = cell.freq % self.frequencies + 1
        return True

    def do_receive(self, d):
        self.unlocked("receive")
        cell = self._cell(d)
        if cell.kind != "beacon" or self.progress(cell) < 1:
            return None
        self.heard = True
        return [cell.signal[0], cell.signal[1]]

    def do_send(self, d, answer):
        self.unlocked("send")
        cell = self._cell(d)
        if cell.kind != "beacon" or self.progress(cell) < 1:
            return False
        correct = answer == cell.signal[2]
        self.note("right" if correct else "skipped" if answer is None else "wrong", cell.signal[0])
        if correct:
            self.solved += 1
            self.kinds.add(cell.signal[0])
            self._gain("data", B.PUZZLE_REWARD[cell.signal[3]], d.x, d.y)
        else:
            self.events.append(("gain", d.x, d.y, tr("falsch", "wrong"), "#ff5a5a"))
        cell.signal = puzzles.generate(self.levels["beacons"], self.rng)
        cell.t0 = self.time
        return correct

    def do_sonar(self, d):
        self.unlocked("sonar")
        self.events.append(("ping", d.x, d.y, "", "#5be0c8"))
        return abs(d.x - self.relic[0]) + abs(d.y - self.relic[1])

    def do_salvage(self, d):
        self.unlocked("salvage")
        found = sea.catch(self, d.x, d.y)
        if found:
            self._gain(found[0], 0, d.x, d.y, found[1])
        if (d.x, d.y) != self.relic:
            return bool(found)
        self._gain("relic", self.relics, d.x, d.y)
        self._move_relic()
        return True

    def do_get_event(self, d):
        self.unlocked("get_event")
        return sea.told(self)

    # ------------------------------------------------------------------ Markt
    def _glut(self, item):
        amount, since = self.glut.get(item, (0.0, 0.0))
        return amount * math.exp((since - self.time) / B.MARKET_RECOVERY)

    def price(self, item):
        base, period, offset = B.PRICES[item]
        wave = 1 + B.PRICE_SWING * math.sin(2 * math.pi * (self.time / period + offset))
        return base * wave * math.exp(-self._glut(item))

    def _tradable(self, item):
        self.require(B.LOCKS["sell"], tr("Der Markt", "The market"))
        if item not in B.PRICES:
            raise GameError(tr("Münzen kann man nicht verkaufen.", "Coins can't be sold."))

    def do_get_price(self, d, item):
        self._tradable(item)
        return float(f"{self.price(item):.4g}")

    def do_sell(self, d, item, amount):
        """Je mehr auf einmal, desto tiefer fällt der Preis. Gibt die Einnahmen zurück."""
        self._tradable(item)
        if self.items[item] < amount:
            return 0
        depth = B.MARKET_DEPTH * 2 ** (self.levels["market"] - 1)
        pressure = amount * B.PRICES[item][0] / depth
        coins = int(self.price(item) / B.PRICES[item][0] * depth * (1 - math.exp(-pressure)))
        if coins < 1:
            return 0
        self.items[item] -= amount
        self.glut[item] = (self._glut(item) + pressure, self.time)
        self._gain("coin", coins, d.x, d.y)
        return coins

    # -------------------------------------------------------------- Werkstatt
    def do_get_recipe(self, d, item):
        self.unlocked("get_recipe")
        return B.RECIPES.get(item)

    def do_craft(self, d, item, amount):
        self.unlocked("craft")
        if item not in B.RECIPES:
            name = f"Item.{item.upper()}"
            raise GameError(tr(f"{name} ist ein Rohstoff und hat keinen Bauplan.",
                               f"{name} is a raw material and has no recipe."))
        cost = {part: n * amount for part, n in B.RECIPES[item].items()}
        if not self.can_pay(cost):
            return False
        self._pay(cost)
        self._gain(item, amount, d.x, d.y)
        return True

    def do_wait(self, d, seconds):
        return None

    def do_get_x(self, d):
        return d.x

    def do_get_y(self, d):
        return d.y

    def do_get_size(self, d):
        return self.size

    def do_get_time(self, d):
        return round(self.time, 3)

    def do_count(self, d, item):
        return self.items[item]

    def do_get_level(self, d, key):
        return self.levels[key]

    def do_get_cost(self, d, kind, key):
        if kind == "upgrade":
            return self.upgrade_cost(key)
        return B.BUILD_COST.get(key, {})

    def do_unlock(self, d, key):
        return self.unlock(key)

    # ------------------------------------------------------------- Speichern
    def to_dict(self):
        d = self.drones[0]
        return {"version": SAVE_VERSION, "time": self.time, "items": self.items, "total": self.total,
                "levels": self.levels, "won_at": self.won_at, "solved": self.solved, "kinds": sorted(self.kinds),
                "missions": missions.finished(self.mission), "skipped": sorted(self.skipped), "attempts": sorted(self.attempts), "ahead": sorted(self.ahead), "jump": self.jump,
                "record": self.record.to_dict(), "practised": self.practised, "riddles": sorted(self.riddles), "projects": sorted(self.projects), "refreshed": self.refreshed,
                "station_at": self.station_at, "played": dict(self.played), "free": self.free.to_dict(), "sea": self.sea, "glut": self.glut,
                "relic": self.relic, "drone": [d.x, d.y],
                "cells": [[c.to_list() for c in row] for row in self.cells]}

    def sound(self):
        """Ob ein Spielstand aus einer fremden Datei nur Bekanntes und Zahlen enthält."""
        def fine(values, known):
            return all(k in known and type(v) in (int, float) and 0 <= v < 1e300 for k, v in values.items())
        drone = self.drones[0]
        return (fine(self.items, B.ITEMS) and fine(self.total, B.ITEMS) and fine(self.levels, B.UPGRADES) and type(self.time) in (int, float)
                and 0 <= self.time < 1e12 and 0 < self.size <= 50 and all(len(row) == self.size for row in self.cells)
                and drone.x in range(self.size) and drone.y in range(self.size))

    @classmethod
    def from_dict(cls, data):
        w = cls()
        w.time, w.won_at, w.solved = data["time"], data["won_at"], data["solved"]
        # Fehlt in älteren Spielständen
        done = data.get("missions", missions.FIRST_ORDER[:data.get("mission", 0)])
        w.mission = missions.resume(done)
        w.skipped = missions.left_out(data, done, w.mission)
        w.record = feats.Record.from_dict(data.get("record"))
        w.practised = {k: tuple(v) for k, v in data.get("practised", {}).items()}
        for name in ("riddles", "projects"):
            solved = data.get(name)
            setattr(w, name, {key for key in solved if isinstance(key, str)} if isinstance(solved, list) else set())
        w.refreshed, w.attempts = data.get("refreshed", 0), set(data.get("attempts", ()))
        from . import headstart   # braucht seinerseits World
        w.ahead, w.jump = {k for k in data.get("ahead", ()) if isinstance(k, str)}, headstart.load(data.get("jump"))
        w.station_at = data.get("station_at")
        w.played = clock(data)
        w.free = freeplay.Free.from_dict(data.get("free"))
        w.kinds = set(data.get("kinds", ()))
        w.glut = {k: tuple(v) for k, v in data.get("glut", {}).items()}
        for name in ("items", "total", "levels"):
            getattr(w, name).update(data[name])
        if "fast_forward" not in data["levels"]:
            w.levels["fast_forward"] = missions.given_pace(w)
        w.sea = sea.load(data.get("sea"), w)
        w.relic = tuple(data["relic"])
        w.cells = [[Cell.from_list(c) for c in row] for row in data["cells"]]
        w.size = len(w.cells)
        w.drones = {0: Drone(0, *data["drone"], time=w.time)}
        return w
