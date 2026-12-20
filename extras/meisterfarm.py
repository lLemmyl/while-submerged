# ============================================================
#  MEISTERFARM: für voll ausgebaute Upgrades (12x12, 12 Drohnen)
#  Start mit F5. Läuft endlos, bis du auf „Stopp“ drückst.
#
#  Die Idee: Alle 12 Drohnen machen immer dasselbe, jede in ihrer
#  eigenen Spalte. Danach wird nachgesehen, was am knappsten ist,
#  und genau das kommt als Nächstes dran.
#  Während etwas wächst, wird verkauft und gebaut.
# ============================================================
from collections import Counter, deque

N = get_size()

# So viel schafft die Flotte ungefähr in einer Minute. Das Programm sammelt so,
# dass von allem im selben Verhältnis da ist. Willst du von etwas mehr haben?
# Dann mach die Zahl größer. Hier darfst du gern herumprobieren!
ZIEL = {
    Item.NODULE: 260_000,
    Item.ORE: 700_000,
    Item.CRYSTAL: 6_000_000,
    Item.DATA: 44_000,
    Item.RELIC: 40_000,
    Item.PEARL: 40_000,
}


# ------------------------------------------------ Fahren und Aufräumen
def go(x, y):
    """Fährt auf dem kürzesten Weg zu Feld (x, y)."""
    while get_x() < x: move(East)
    while get_x() > x: move(West)
    while get_y() < y: move(North)
    while get_y() > y: move(South)


def clear():
    """Sammelt ein, was auf dem Feld liegt, und räumt ein Gerät notfalls ab."""
    here = look()
    if not collect() and here != Thing.NODULE:
        remove()


def prepare(thing):
    """Macht das Feld frei und baut thing. Steht es schon da, passiert nichts."""
    if look() != thing:
        clear()
        build(thing)


def wait_until(time):
    if get_time() < time:
        wait(time - get_time())


def column(x):
    """Fährt die Spalte x einmal ab und hält auf jedem Feld an."""
    up = get_y() < N / 2
    for y in range(N) if up else reversed(range(N)):
        go(x, y)
        yield y


def team(task):
    """Gibt jeder Drohne eine eigene Spalte (oder Reihe). Die erste Drohne macht selbst mit."""
    crew = [launch(task, i) for i in range(1, N)]
    task(0)
    for drone in crew:
        wait_for(drone)


# ------------------------------------------------ Erz und Knollen
HEISS = 93   # je heißer, desto mehr Erz. Bei 100 Grad ist alles weg!


def ore(x):
    """Schachbrett: auf jedem zweiten Feld ein Bohrer, dazwischen Knollen.
    So heizen sich die Bohrer nicht gegenseitig auf."""
    left = 0   # so viele Bohrer stehen in dieser Spalte
    for y in column(x):
        if (x + y) % 2 == 0:
            prepare(Thing.DRILL)
            if look() == Thing.DRILL:
                left += 1
        else:
            clear()
    while left > 0:
        if x == 0:
            business(2)
        for y in column(x):
            heat = measure()
            if heat is None:
                collect()
            elif heat > HEISS:
                collect()
                left -= 1


# ------------------------------------------------ Kristalle
def crystals(x):
    """Baut das ganze Feld voll und stellt alles auf Frequenz 1.
    Eine Gruppe aus 144 Kristallen bringt 144 mal 144!"""
    for y in column(x):
        prepare(Thing.CRYSTAL)
        while measure() not in (1, None):
            tune()


def harvest_crystals():
    ripe = get_time() + 5
    business()
    wait_until(ripe)
    collect()


# ------------------------------------------------ Daten
def caesar(shift, text):
    abc = "abcdefghijklmnopqrstuvwxyz"
    return "".join(abc[abc.index(c) - shift] if c in abc else c for c in text)


def brackets(text):
    for _ in text:
        text = text.replace("()", "").replace("[]", "").replace("{}", "")
    return text == ""


def path(grid):
    n = len(grid)
    todo, seen = deque([(0, 0, 0)]), {(0, 0)}
    while todo:
        r, c, steps = todo.popleft()
        if r == c == n - 1:
            return steps
        for a, b in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= a < n and 0 <= b < n and grid[a][b] == "." and (a, b) not in seen:
                seen.add((a, b))
                todo.append((a, b, steps + 1))
    return -1


def merge(ranges):
    result = []
    for start, end in sorted(ranges):
        if result and start <= result[-1][1]:
            result[-1][1] = max(result[-1][1], end)
        else:
            result.append([start, end])
    return result


SOLVE = {
    "sum": sum, "max": max, "sort": sorted, "path": path, "merge": merge, "brackets": brackets,
    "reverse": lambda text: text[::-1],
    "count": lambda p: p[1].count(p[0]),
    "caesar": lambda p: caesar(p[0], p[1]),
    "primes": lambda n: [p for p in range(2, n + 1) if all(p % d for d in range(2, p))],
    "binary": lambda text: int(text, 2),
    "common": lambda numbers: Counter(numbers).most_common(1)[0][0],
}


def data(x):
    """Überall Funkbojen. Jede hat alle 6 Sekunden ein neues Rätsel."""
    for y in column(x):
        prepare(Thing.BEACON)
    for _ in range(5):
        if x == 0:
            business()
        for y in column(x):
            while look() == Thing.BEACON:
                signal = receive()
                if signal:
                    task, puzzle = signal
                    send(SOLVE[task](puzzle))
                    break
                wait(0.05)


# ------------------------------------------------ Perlen
def pearls(y):
    """Jede Drohne nimmt eine Reihe und schiebt jede neue Muschel gleich an ihren Platz."""
    row = []
    for x in range(N):
        go(x, y)
        prepare(Thing.MUSSEL)
        size = measure()
        if size is None:
            return
        while x > 0 and row[x - 1] > size:
            swap(West)
            move(West)
            x -= 1
        row.insert(x, size)
    ripe = get_time() + 6
    go(N - 1, y)
    if y == 0:
        business()
    wait_until(ripe)
    collect()


# ------------------------------------------------ Relikte
found, echoes = [], {}


def relics(i):
    """Jede Drohne bewacht 3x4 Felder. Aus allen Echos zusammen ergibt sich sofort, wo das Wrack liegt."""
    left, bottom = i % 4 * 3, i // 4 * 4
    zone = [(x, y) for x in range(left, left + 3) for y in range(bottom, bottom + 4)]
    go(left + 1, bottom + 1 + i % 2)
    while len(found) < 100:
        if i == 0 and len(found) % 30 == 0:
            business(1)
        turn, x, y = len(found), get_x(), get_y()
        distance = sonar()
        if turn != len(found):
            continue
        echoes.setdefault(turn, {})[x, y] = distance
        spots = [(a, b) for a, b in zone
                 if all(abs(a - p) + abs(b - q) == d for (p, q), d in list(echoes[turn].items()))]
        if spots:
            go(*spots[0])
            if salvage():
                found.append(spots[0])


# ------------------------------------------------ Verkaufen und Bauen
PRICE = {
    Item.NODULE: 0.02, Item.ORE: 0.01, Item.CRYSTAL: 0.002, Item.DATA: 0.3, Item.RELIC: 1,
    Item.PEARL: 0.5, Item.ALLOY: 6, Item.GLASS: 6, Item.CIRCUIT: 7, Item.ENGINE: 40, Item.MODULE: 160,
}


def trade():
    """Verkauft nur, was gerade über dem mittleren Preis liegt, und höchstens ein Fünftel vom Vorrat."""
    for item, average in PRICE.items():
        amount = min(count(item) // 5, int(600 / average))
        if amount > 0 and get_price(item) > average:
            sell(item, amount)


def make(item, amount):
    """Baut item und vorher alles, was dafür noch fehlt (ruft sich selbst auf)."""
    recipe = get_recipe(item)
    if recipe is None:
        return
    for part, each in recipe.items():
        missing = each * amount - count(part)
        if missing > 0:
            make(part, missing)
    craft(item, amount)


def business(modules=8):
    trade()
    make(Item.MODULE, modules)


# ------------------------------------------------ Hauptprogramm
def farm(item):
    if item in (Item.NODULE, Item.ORE):
        team(ore)
    elif item == Item.CRYSTAL:
        team(crystals)
        harvest_crystals()
    elif item == Item.DATA:
        team(data)
    elif item == Item.PEARL:
        team(pearls)
    elif item == Item.RELIC:
        found.clear()
        echoes.clear()
        team(relics)


while True:
    farm(min(ZIEL, key=lambda item: count(item) / ZIEL[item]))
