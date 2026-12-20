# ACHTUNG, SPOILER: Dieses Skript spielt das ganze Spiel alleine durch.
# Es dient als Test für Regeln und Balancing.
from collections import Counter, deque

PLAN = [Upgrade.DRIVE, Upgrade.SPEED, Upgrade.SIZE, Upgrade.NODULES, Upgrade.SPEED,
        Upgrade.DRILLS, Upgrade.SPEED, Upgrade.SIZE, Upgrade.NODULES, Upgrade.DRILLS,
        Upgrade.CRYSTALS, Upgrade.SIZE, Upgrade.NODULES, Upgrade.SPEED, Upgrade.DRILLS,
        Upgrade.CRYSTALS, Upgrade.SPEED, Upgrade.SIZE, Upgrade.BEACONS, Upgrade.DRILLS,
        Upgrade.CRYSTALS, Upgrade.NODULES, Upgrade.SPEED, Upgrade.BEACONS, Upgrade.SONAR,
        Upgrade.FLEET, Upgrade.SIZE, Upgrade.BEACONS, Upgrade.SPEED, Upgrade.SONAR,
        Upgrade.FLEET, Upgrade.SPEED, Upgrade.NODULES, Upgrade.DRILLS, Upgrade.CRYSTALS,
        Upgrade.FLEET, Upgrade.SURFACE,
        # Kapitel 2
        Upgrade.GROWTH, Upgrade.COOLING, Upgrade.TUNER, Upgrade.TUNER, Upgrade.MUSSELS,
        Upgrade.MUSSELS, Upgrade.MARKET, Upgrade.MARKET, Upgrade.BEACONS, Upgrade.SPEED,
        Upgrade.WORKSHOP, Upgrade.MUSSELS, Upgrade.NODULES, Upgrade.DRILLS, Upgrade.WORKSHOP,
        Upgrade.MARKET, Upgrade.SONAR, Upgrade.STATION]


def go(x, y):
    while get_x() < x:
        move(East)
    while get_x() > x:
        move(West)
    while get_y() < y:
        move(North)
    while get_y() > y:
        move(South)


def snake():
    n = get_size()
    for x in range(n):
        for y in (range(n) if x % 2 == 0 else reversed(range(n))):
            yield x, y


def clear():
    if look() != Thing.NODULE:
        if not collect():
            remove()


def farm_nodules():
    for x, y in snake():
        go(x, y)
        clear()
        collect()


def farm_ore():
    spots = [(x, y) for x, y in snake() if (x + y) % 2 == 0][:12]
    for x, y in spots:
        go(x, y)
        if look() != Thing.DRILL:
            clear()
            collect()
            build(Thing.DRILL)
    for _ in range(6):
        for x, y in spots:
            go(x, y)
            while 1 < (measure() or 0) < 60:
                wait(0.5)
            collect()
            build(Thing.DRILL)


def farm_crystals():
    n = get_size()
    freq = {}
    for x, y in snake():
        go(x, y)
        if look() != Thing.CRYSTAL:
            clear()
            collect()
            if not build(Thing.CRYSTAL):
                return False
        freq[x, y] = measure()
    goal = Counter(freq.values()).most_common(1)[0][0]
    for x, y in reversed(list(snake())):
        if freq[x, y] != goal:
            go(x, y)
            while measure() != goal:
                tune()
    while not can_collect():
        wait(0.5)
    collect()


def caesar(shift, text):
    abc = "abcdefghijklmnopqrstuvwxyz"
    return "".join(abc[(abc.index(c) - shift) % 26] if c in abc else c for c in text)


def brackets(text):
    while True:
        new = text.replace("()", "").replace("[]", "").replace("{}", "")
        if new == text:
            return not text
        text = new


def path(grid):
    n = len(grid)
    todo, seen = deque([(0, 0, 0)]), {(0, 0)}
    while todo:
        r, c, d = todo.popleft()
        if r == c == n - 1:
            return d
        for a, b in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= a < n and 0 <= b < n and grid[a][b] == "." and (a, b) not in seen:
                seen.add((a, b))
                todo.append((a, b, d + 1))
    return -1


def merge(ranges):
    result = []
    for start, end in sorted(ranges):
        if result and start <= result[-1][1]:
            result[-1][1] = max(result[-1][1], end)
        else:
            result.append([start, end])
    return result


SOLVERS = {
    "sum": sum, "max": max, "reverse": lambda s: s[::-1], "sort": sorted,
    "count": lambda p: p[1].count(p[0]), "caesar": lambda p: caesar(*p),
    "primes": lambda n: [p for p in range(2, n + 1) if all(p % d for d in range(2, p))],
    "brackets": brackets, "path": path,
    "binary": lambda t: int(t, 2), "common": lambda n: Counter(n).most_common(1)[0][0],
    "merge": lambda r: merge(r),
}


def farm_data(rounds=10):
    spots = [(0, 0), (0, 1), (0, 2), (1, 2), (1, 1), (1, 0)]
    for _ in range(rounds):
        for x, y in spots:
            go(x, y)
            if look() != Thing.BEACON:
                clear()
                build(Thing.BEACON)
                continue
            while (signal := receive()) is None:
                wait(0.2)
            task, payload = signal
            assert send(SOLVERS[task](payload)), task


def farm_relics(rounds=5):
    n = get_size()
    for _ in range(rounds):
        options = [(x, y) for x in range(n) for y in range(n)]
        while len(options) > 1:
            x, y, d = get_x(), get_y(), sonar()
            options = [(a, b) for a, b in options if abs(a - x) + abs(b - y) == d]
            if len(options) > 1:
                go(*min(options, key=lambda o: abs(o[0] - x) + abs(o[1] - y)))
        go(*options[0])
        assert salvage()


def farm_pearls():
    """Schiebt jede neue Muschel gleich nach Westen an ihren Platz (Insertionsort)."""
    for y in range(get_size()):
        row = []
        for x in range(get_size()):
            go(x, y)
            clear()
            collect()
            if not build(Thing.MUSSEL):
                return
            new = measure()
            while row and get_x() > 0 and row[get_x() - 1] > new:
                swap(West)
                move(West)
            row.insert(get_x(), new)
        while not can_collect():
            wait(0.2)
        go(get_size() - 1, y)
        while not can_collect():
            wait(0.2)
        collect()


AVERAGE = {Item.NODULE: 0.02, Item.ORE: 0.01, Item.CRYSTAL: 0.002, Item.DATA: 0.3, Item.PEARL: 0.5}


def farm_coins():
    for item, average in AVERAGE.items():
        amount = int(200 / average)
        if count(item) < amount and item in (Item.ORE, Item.CRYSTAL, Item.DATA):
            FARM[item]()
        if get_price(item) > average and count(item) >= amount:
            sell(item, amount)
    wait(1)


def make(item, amount):
    for part, each in get_recipe(item).items():
        missing = each * amount - count(part)
        if missing > 0:
            if part in FARM:
                get(part, each * amount)
            else:
                make(part, missing)
    craft(item, amount)


FARM = {Item.NODULE: farm_nodules, Item.ORE: farm_ore, Item.CRYSTAL: farm_crystals,
        Item.DATA: farm_data, Item.RELIC: farm_relics,
        Item.PEARL: farm_pearls, Item.COIN: farm_coins}


def get(item, amount):
    while count(item) < amount:
        if item not in FARM:
            make(item, min(5, amount - count(item)))
            continue
        if item == Item.PEARL:
            get(Item.NODULE, 50 * get_size() ** 2)
            get(Item.CRYSTAL, 1000 * get_size() ** 2)
        if item == Item.ORE and count(Item.NODULE) < 60:
            get(Item.NODULE, 100)
        if item == Item.CRYSTAL:
            fields = get_size() ** 2
            get(Item.NODULE, fields * 2)
            get(Item.ORE, fields * 4)
        if item == Item.DATA and count(Item.CRYSTAL) < 600:
            get(Item.CRYSTAL, 600)
        if item == Item.DATA and count(Item.ORE) < 1200:
            get(Item.ORE, 1200)
        if get_level(Upgrade.DRIVE):
            FARM[item]()
        else:
            collect()


for upgrade in PLAN:
    while not unlock(upgrade):
        for item, amount in sorted(get_cost(upgrade).items(), key=lambda p: -list(Item).index(p[0])):
            get(item, amount)
    print(f"{get_time() / 60:6.1f} min  {upgrade.name} {get_level(upgrade)}")
