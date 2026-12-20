"""Rätsel, die Funkbojen empfangen. Jedes Rätsel: (task, payload, answer, level)."""
from collections import deque

from .lang import tr

GERMAN = ("koralle", "anglerfisch", "manganknolle", "strömung", "tauchboot", "druckkammer",
         "leuchtqualle", "tiefsee", "sediment", "kompass", "schwarzer raucher", "periskop",
         "plankton", "riesenkalmar", "ballast", "echolot")
ENGLISH = ("coral", "anglerfish", "nodule", "current", "submarine", "pressure hull",
           "jellyfish", "deep sea", "sediment", "compass", "black smoker", "periscope",
           "plankton", "giant squid", "ballast", "echo sounder")
ALPHABET = "abcdefghijklmnopqrstuvwxyz"


def caesar(text, shift):
    """Verschiebt jeden Kleinbuchstaben a-z um shift Stellen nach rechts."""
    return "".join(ALPHABET[(ALPHABET.index(c) + shift) % 26] if c in ALPHABET else c
                   for c in text)


def shortest_path(grid):
    """Schritte von oben links nach unten rechts oder -1."""
    goal = (len(grid) - 1, len(grid[0]) - 1)
    queue, seen = deque([(0, 0, 0)]), {(0, 0)}
    while queue:
        r, c, dist = queue.popleft()
        if (r, c) == goal:
            return dist
        for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if (0 <= nr <= goal[0] and 0 <= nc <= goal[1]
                    and grid[nr][nc] == "." and (nr, nc) not in seen):
                seen.add((nr, nc))
                queue.append((nr, nc, dist + 1))
    return -1


def balanced(text):
    stack, pairs = [], {")": "(", "]": "[", "}": "{"}
    for c in text:
        if c in "([{":
            stack.append(c)
        elif not stack or stack.pop() != pairs[c]:
            return False
    return not stack


def primes(n):
    return [p for p in range(2, n + 1) if all(p % d for d in range(2, int(p ** 0.5) + 1))]


def _numbers(rng):
    return [rng.randint(-50, 99) for _ in range(rng.randint(4, 9))]


def _sum(rng):
    n = _numbers(rng)
    return n, sum(n)


def _max(rng):
    n = _numbers(rng)
    return n, max(n)


def _words(rng, n):
    return " ".join(rng.sample(tr(GERMAN, ENGLISH), n))


def _reverse(rng):
    w = _words(rng, 1)
    return w, w[::-1]


def _count(rng):
    text = _words(rng, 3)
    letter = rng.choice("aeilnrst")
    return [letter, text], text.count(letter)


def _caesar(rng):
    plain, shift = _words(rng, 2), rng.randint(1, 25)
    return [shift, caesar(plain, shift)], plain


def _sort(rng):
    n = _numbers(rng)
    return n, sorted(n)


def _primes(rng):
    n = rng.randint(20, 200)
    return n, primes(n)


def _brackets(rng):
    text = ""
    for _ in range(rng.randint(3, 6)):
        pair = rng.choice(("()", "[]", "{}"))
        text = pair[0] + text + pair[1] if rng.random() < 0.5 else text + pair
    if rng.random() < 0.5:
        i = rng.randrange(len(text))
        text = text[:i] + rng.choice("()[]{}") + text[i + 1:]
    return text, balanced(text)


def _path(rng):
    size = rng.randint(5, 9)
    grid = [["#" if rng.random() < 0.28 else "." for _ in range(size)] for _ in range(size)]
    grid[0][0] = grid[-1][-1] = "."
    grid = ["".join(row) for row in grid]
    return grid, shortest_path(grid)


def _binary(rng):
    n = rng.randint(20, 4000)
    return f"{n:b}", n


def _common(rng):
    n = rng.randint(1, 20)
    numbers = [n] * 4 + [x for x in rng.sample(range(1, 21), 8) for _ in range(rng.randint(1, 3))
                         if x != n]
    rng.shuffle(numbers)
    return numbers, n


def merge(ranges):
    result = []
    for start, end in sorted(ranges):
        if result and start <= result[-1][1]:
            result[-1][1] = max(result[-1][1], end)
        else:
            result.append([start, end])
    return result


def _merge(rng):
    ranges = []
    for _ in range(rng.randint(4, 8)):
        start = rng.randint(0, 80)
        ranges.append([start, start + rng.randint(2, 20)])
    return ranges, merge(ranges)


TASKS = {
    1: {"sum": _sum, "max": _max, "reverse": _reverse},
    2: {"count": _count, "caesar": _caesar, "sort": _sort},
    3: {"primes": _primes, "brackets": _brackets, "path": _path},
    4: {"binary": _binary, "common": _common, "merge": _merge},
}


def generate(max_level, rng):
    level = rng.randint(1, max(1, min(4, max_level)))
    task = rng.choice(sorted(TASKS[level]))
    payload, answer = TASKS[level][task](rng)
    return [task, payload, answer, level]
