"""Sucht die Stelle, an der ein fast richtiges Programm noch scheitert.

Das Programm des Spielers wird mit einer Lösung verglichen, Zeile für Zeile und unabhängig von den eigenen Namen. Jeder Unterschied ist erst einmal
nur eine Vermutung, denn viele Wege führen zum Ziel. Behauptet wird deshalb nur, was sich beweisen lässt: Ein Unterschied zählt, wenn das Programm
mit dieser Änderung (und den übrigen gefundenen) seine Prüfung besteht und ohne sie nicht. Lässt sich nichts beweisen, sagt search() auch nichts.
Was die Hilfe daraus macht, steht in closer.py.
"""
import ast
import difflib
import inspect
import io
import keyword
import os
import re
import time
import tokenize
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field

from .runner import API

MOST_LINES = 220    # Längere Programme werden nicht verglichen, das dauert zu lange
MOST_EDITS = 7      # Bei mehr Unterschieden ist es ein anderer Weg oder ein anderes Programm
PATIENCE = 12.0     # So viele Sekunden darf die Suche dauern
TOGETHER = max(1, min(3, (os.cpu_count() or 2) // 2))   # So viele Fassungen werden gleichzeitig ausprobiert
TURNED = {"North": "South", "South": "North", "East": "West", "West": "East"}
EMPTY = {name for name, value in API.items() if callable(value) and not isinstance(value, type) and not inspect.signature(value).parameters}
NEAR = {ast.Lt: ast.LtE, ast.LtE: ast.Lt, ast.Gt: ast.GtE, ast.GtE: ast.Gt}
FLIPPED = {ast.Lt: ast.Gt, ast.Gt: ast.Lt, ast.LtE: ast.Gt, ast.GtE: ast.Lt, ast.Eq: ast.NotEq, ast.NotEq: ast.Eq}


@dataclass
class Unit:
    """Eine Anweisung oder die Kopfzeile eines Blocks."""
    depth: int
    text: str                       # in einheitlicher Schreibweise
    line: int                       # Zeile im Programm, ab 1
    last: int                       # letzte Zeile davon
    node: object = None             # None bei else, try, finally
    head: bool = False              # Darunter steht etwas Eingerücktes
    tokens: tuple = ()


@dataclass
class Edit:
    """Eine Änderung, die das Programm der Lösung näher bringt.

    kind: change (andere Zeile), indent (Einrückung), missing (Zeilen fehlen), extra (Zeile zu viel), moved (falsche Reihenfolge),
          wrap (die Zeilen sollen in einen Block, dessen Kopfzeile fehlt), unwrap (die Kopfzeile ist zu viel)"""
    kind: str
    steps: set                      # Nummern im Vergleich
    line: int                       # Zeile beim Spieler, um die es geht. 0: ganz am Anfang
    old: list = field(default_factory=list)      # seine Zeilen (Unit)
    new: list = field(default_factory=list)      # die Zeilen der Lösung mit seinen Namen (Unit)
    after: int = None               # moved: Zeile, hinter die sie gehört, None: weiter nach vorn
    before: int = None              # moved: Zeile, vor die sie gehört
    end: bool = False               # missing: Danach kommt nichts mehr
    use: dict = field(default_factory=dict)      # Schritt -> Zeile, wenn nur ein Teil der Zeile geändert wird


@dataclass
class Found:
    edits: list                     # wichtigste zuerst
    whole: str                      # das Programm mit allen Änderungen
    mine: list                      # die Zeilen des Spielers (Unit)
    names: dict                     # Name in der Lösung -> Name beim Spieler
    known: bool = False             # Verglichen wurde mit der ersten Lösung, zu ihr gibt es Erklärungen


# ------------------------------------------------------------- Zerlegen
def tokens(text):
    """Die Wörter und Zeichen darin. Was zu einem Ding gehört, bleibt mit seinem Punkt zusammen: self .level"""
    try:
        found = [t for t in tokenize.generate_tokens(io.StringIO(text).readline)
                 if t.type not in (tokenize.NEWLINE, tokenize.NL, tokenize.ENDMARKER, tokenize.INDENT, tokenize.DEDENT, tokenize.COMMENT)]
        result = []
        for t in found:
            if t.type == tokenize.NAME and result and result[-1] == ".":
                result[-1] = "." + t.string
            else:
                result.append(t.string)
        return tuple(result)
    except (tokenize.TokenError, IndentationError, SyntaxError):
        return tuple(text.split())


def _units(tree, source):
    lines, result = source.split("\n"), []

    def add(depth, text, line, last, node=None, head=False):
        result.append(Unit(depth, text, line, last, node, head, tokens(text)))

    def word(name, before, start):
        """Zeile, in der else, except oder finally steht: die letzte passende vor dem Block"""
        return next((n for n in range(before, start - 1, -1) if re.match(rf"\s*{name}\b", lines[n - 1])), before)

    def block(body, depth):
        for node in body:
            walk(node, depth)

    def walk(node, depth, first="if"):
        inner = getattr(node, "body", None)
        if not isinstance(inner, list) or not inner or hasattr(ast, "Match") and isinstance(node, ast.Match):
            text = ast.unparse(node)
            add(depth, text, node.lineno, node.end_lineno, node)
            return
        if isinstance(node, ast.Try):
            add(depth, "try:", node.lineno, node.lineno, None, True)
        else:
            whole = ast.unparse(node).split("\n")
            start = next(i for i, line in enumerate(whole) if not line.startswith("@"))
            text = whole[start] if whole[start].endswith(":") else whole[start] + "\n" + whole[start + 1]
            add(depth, text if first == "if" else "el" + text, node.lineno, max(node.lineno, min(inner[0].lineno - 1, node.lineno)), node, True)
        block(inner, depth + 1)
        for handler in getattr(node, "handlers", ()):
            add(depth, "except" + (f" {ast.unparse(handler.type)}" if handler.type else "") + (f" as {handler.name}" if handler.name else "") + ":",
                handler.lineno, handler.lineno, None, True)
            block(handler.body, depth + 1)
        other = getattr(node, "orelse", None)
        if other:
            if isinstance(node, ast.If) and len(other) == 1 and isinstance(other[0], ast.If) and lines[other[0].lineno - 1].lstrip().startswith("elif"):
                walk(other[0], depth, "elif")
            else:
                at = word("else", other[0].lineno, node.lineno)
                add(depth, "else:", at, at, None, True)
                block(other, depth + 1)
        if getattr(node, "finalbody", None):
            at = word("finally", node.finalbody[0].lineno, node.lineno)
            add(depth, "finally:", at, at, None, True)
            block(node.finalbody, depth + 1)

    block(tree.body, 0)
    return result


def units(source):
    """Das Programm als Liste von Anweisungen, None bei einem Schreibfehler."""
    try:
        return _units(ast.parse(source), source)
    except (SyntaxError, ValueError, RecursionError, StopIteration, IndexError):
        return None


def written(parts):
    """Aus Anweisungen wieder ein Programm. parts: [(Tiefe, Text), ...]"""
    return "\n".join("    " * depth + line for depth, text in parts for line in text.split("\n")) + "\n"


def own_names(source):
    """Was der Schreiber selbst benannt hat: Variablen, Angaben und Befehle."""
    found = []
    for node in ast.walk(ast.parse(source)):
        new = ([node.id] if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Store) else [node.arg] if isinstance(node, ast.arg)
               else [node.name] if isinstance(node, (ast.FunctionDef, ast.ClassDef)) else ["." + node.attr] if isinstance(node, ast.Attribute) and isinstance(node.ctx, ast.Store) else [])
        found += [n for n in new if n not in found and n != "self" and n not in API and not keyword.iskeyword(n)]
    return found


# ------------------------------------------------------------- Vergleichen
def _alignment(mine, ideal):
    """Legt zwei Programme nebeneinander: [(Nummer bei mir, Nummer in der Lösung), ...], None: kein Gegenstück."""
    seen = {}

    def cost(a, b):
        key = (a.tokens, b.tokens)
        if key not in seen:
            if a.tokens == b.tokens:
                seen[key] = 0.0
            else:
                first, second = shown(a.tokens), shown(b.tokens)
                match = difflib.SequenceMatcher(None, first, second, autojunk=False)
                near = match.ratio() if match.quick_ratio() > 0.4 else 0.0
                seen[key] = 0.25 + 1.4 * (1 - near) if near > 0.45 and a.head == b.head else 9.0
        return seen[key] + 0.12 * abs(a.depth - b.depth)

    def shown(words):
        """print(x) und return x liegen für Anfänger nah beieinander und sind doch der Unterschied zwischen anzeigen und antworten."""
        return ("print", *words[2:-1]) if words[:2] == ("print", "(") else ("print", *words[1:]) if words[:1] == ("return",) and len(words) > 1 else words

    rows, columns = len(mine), len(ideal)
    best = [[0.0] * (columns + 1) for _ in range(rows + 1)]
    for i in range(rows, -1, -1):
        for j in range(columns, -1, -1):
            if i == rows or j == columns:
                best[i][j] = 0.62 * (rows - i + columns - j)
            else:
                best[i][j] = min(cost(mine[i], ideal[j]) + best[i + 1][j + 1], 0.62 + best[i + 1][j], 0.62 + best[i][j + 1])
    result, i, j = [], 0, 0
    while i < rows or j < columns:
        if i < rows and j < columns and abs(best[i][j] - cost(mine[i], ideal[j]) - best[i + 1][j + 1]) < 1e-9:
            result.append((i, j))
            i, j = i + 1, j + 1
        elif i < rows and abs(best[i][j] - 0.62 - best[i + 1][j]) < 1e-9:
            result.append((i, None))
            i += 1
        else:
            result.append((None, j))
            j += 1
    return result, best[0][0]


def _renamed(parts, names):
    """Dieselben Anweisungen mit anderen Namen."""
    if not names:
        return parts
    pattern = re.compile("(" + "|".join((r"(?<=\w)" if n[0] == "." else r"(?<![\w.])") + re.escape(n) for n in sorted(names, key=len, reverse=True)) + r")(?!\w)")

    def change(text):
        # Nur Namen, nicht was zwischen Anführungszeichen steht. In f-Texten stehen in den geschweiften Klammern wieder Namen
        pieces = re.split(r"(f'(?:[^'\\]|\\.)*'|f\"(?:[^\"\\]|\\.)*\"|'(?:[^'\\]|\\.)*'|\"(?:[^\"\\]|\\.)*\")", text)
        for k, piece in enumerate(pieces):
            if k % 2 == 0:
                pieces[k] = pattern.sub(lambda m: names[m[1]], piece)
            elif piece[0] == "f":
                pieces[k] = re.sub(r"\{[^{}]*\}", lambda m: pattern.sub(lambda n: names[n[1]], m[0]), piece)
        return "".join(pieces)

    result = []
    for u in parts:
        text = change(u.text)
        result.append(Unit(u.depth, text, u.line, u.last, u.node, u.head, tokens(text)))
    return result


def _pairs(mine, ideal, mine_own, ideal_own, fixed):
    """Welcher Name der Lösung heißt beim Spieler wie? Erst ohne Namen vergleichen, dann abstimmen lassen, was einander gegenübersteht."""
    def bare(parts, own):
        return [Unit(u.depth, u.text, u.line, u.last, u.node, u.head, tuple("§" if t in own else t for t in u.tokens)) for u in parts]

    aligned, _ = _alignment(bare(mine, mine_own - fixed), bare(ideal, ideal_own - fixed))
    votes = {}
    for i, j in aligned:
        if i is None or j is None:
            continue
        a, b = mine[i].tokens, ideal[j].tokens
        hidden_a, hidden_b = (tuple("§" if t in own else t for t in ts) for ts, own in ((a, mine_own - fixed), (b, ideal_own - fixed)))
        for tag, i1, i2, j1, _ in difflib.SequenceMatcher(None, hidden_a, hidden_b, autojunk=False).get_opcodes():
            if tag == "equal":
                for k in range(i2 - i1):
                    if hidden_a[i1 + k] == "§":
                        pair = (b[j1 + k], a[i1 + k])
                        votes[pair] = votes.get(pair, 0) + (3 if hidden_a == hidden_b else 1)
    names, taken = {}, set()
    for (ideal_name, my_name), _ in sorted(votes.items(), key=lambda v: -v[1]):
        if ideal_name not in names and my_name not in taken and (ideal_name[0] == ".") == (my_name[0] == "."):
            names[ideal_name] = my_name
            taken.add(my_name)
    free = iter(f"new_{n}" for n in range(1, 99))
    for name in ideal_own - fixed - set(names):   # Heißt beim Spieler schon etwas anderes so, braucht der neue Wert einen eigenen Namen
        if name in taken:
            names[name] = "." * (name[0] == ".") + next(free)
    return {a: b for a, b in names.items() if a != b}


def _edits(steps, mine, ideal):
    """Fasst die einzelnen Unterschiede zu Änderungen zusammen, wie ein Mensch sie beschreiben würde."""
    result, used = [], set()

    def my_line(k):
        """Zeile des Spielers vor diesem Schritt."""
        return next((mine[i].last for i, _ in reversed(steps[:k]) if i is not None), 0)

    # Dieselbe Zeile fehlt hier und steht dort zu viel: verschoben
    for k, (i, j) in enumerate(steps):
        if j is not None or k in used:
            continue
        twins = [n for n, (a, b) in enumerate(steps) if a is None and n not in used and ideal[b].tokens == mine[i].tokens]
        if not twins:
            continue
        n = min(twins, key=lambda n: abs(n - k))
        lines = [mine[a].line for a, _ in steps[min(k, n) + 1:max(k, n)] if a is not None]
        if lines:
            used |= {k, n}
            result.append(Edit("moved", {k, n}, mine[i].line, [mine[i]], [ideal[steps[n][1]]],
                               after=lines[-1] if n > k else None, before=lines[0] if n < k else None))
    # Kopfzeile fehlt oder ist zu viel, und was darunter steht, ist nur anders eingerückt
    for k, (i, j) in enumerate(steps):
        if k in used or (i is None) == (j is None) or not (mine[i] if j is None else ideal[j]).head:
            continue
        head, inside = mine[i] if j is None else ideal[j], []
        for n in range(k + 1, len(steps)):
            a, b = steps[n]
            here = a if j is None else b
            if here is None:
                break
            if (mine[a] if j is None else ideal[b]).depth <= head.depth:
                break
            if a is None or b is None or ideal[b].depth - mine[a].depth != (-1 if j is None else 1):
                break
            inside.append(n)
        same = [n for n in inside if mine[steps[n][0]].tokens == ideal[steps[n][1]].tokens]
        if inside and same:
            used |= {k, *same}
            kind = "unwrap" if j is None else "wrap"
            old = [*([mine[i]] if j is None else []), *(mine[steps[n][0]] for n in same)]
            result.append(Edit(kind, {k, *same}, old[0].line, old, [ideal[j]] if j is not None else []))
    k = 0
    while k < len(steps):
        i, j = steps[k]
        if k in used or i is not None and j is not None and mine[i].tokens == ideal[j].tokens and mine[i].depth == ideal[j].depth:
            k += 1
            continue
        if i is None:
            run = [k]
            while run[-1] + 1 < len(steps) and steps[run[-1] + 1][0] is None and run[-1] + 1 not in used:
                run.append(run[-1] + 1)
            result.append(Edit("missing", set(run), my_line(k), [], [ideal[steps[n][1]] for n in run], end=all(a is None for a, _ in steps[k:])))
            k = run[-1]
        elif j is None:
            result.append(Edit("extra", {k}, mine[i].line, [mine[i]], []))
        else:
            a, b = mine[i], ideal[j]
            result.append(Edit("indent" if a.tokens == b.tokens else "change", {k}, a.line, [a], [b]))
        k += 1
    # Nebeneinander gleich eingerückte Zeilen, die zusammen woandershin gehören, sind ein einziger Fehler
    joined = []
    for edit in sorted(result, key=lambda e: min(e.steps)):
        last = joined[-1] if joined else None
        if (last and last.kind == edit.kind == "indent" and max(last.steps) + 1 == min(edit.steps)
                and last.new[0].depth - last.old[0].depth == edit.new[0].depth - edit.old[0].depth):
            last.steps |= edit.steps
            last.old += edit.old
            last.new += edit.new
        else:
            joined.append(edit)
    return joined


def _patched(steps, mine, ideal, edits):
    """Das Programm des Spielers, in dem nur diese Änderungen gemacht sind."""
    chosen, use, parts = set().union(*(e.steps for e in edits)), {k: u for e in edits for k, u in e.use.items()}, []
    for k, (i, j) in enumerate(steps):
        unit = use[k] if k in use else (ideal[j] if j is not None else None) if k in chosen else (mine[i] if i is not None else None)
        if unit:
            parts.append((unit.depth, unit.text))
    return written(parts)


def _smaller(edit):
    """In einer Zeile ist mehreres anders. Vielleicht liegt es nur an einem davon: an der Einrückung, am Inhalt oder an einer einzigen Stelle darin."""
    if edit.kind != "change":
        return []
    (k,), old, new = edit.steps, edit.old[0], edit.new[0]

    def only(kind, depth, u):
        unit = Unit(depth, u.text, new.line, new.last, u.node, u.head, u.tokens)
        return Edit(kind, {k}, edit.line, [old], [unit], use={k: unit})

    result = [only("indent", new.depth, old), only("change", old.depth, new)] if old.depth != new.depth else []
    regions = [r for r in difflib.SequenceMatcher(None, old.tokens, new.tokens, autojunk=False).get_opcodes() if r[0] != "equal"]
    if 1 < len(regions) < 5 and not re.search(r"\bf['\"]", old.text + new.text):
        for _, i1, i2, j1, j2 in regions:
            text = " ".join([*old.tokens[:i1], *new.tokens[j1:j2], *old.tokens[i2:]])
            made = units(text + " pass" if old.head and not text.startswith(("elif", "else", "except", "finally")) else text)
            if made and made[0].text != old.text:
                result.append(only("change", old.depth, made[0]))
    return result


WEIGHT = {"wrap": 0, "unwrap": 0, "missing": 2, "moved": 3, "extra": 5}


def weight(edit):
    """Was zuerst dran ist: erst der Aufbau, dann fehlende Schritte und die Reihenfolge, zuletzt einzelne Werte."""
    if edit.kind == "change":
        return (1 if edit.old[0].head and edit.old[0].tokens[:1] != edit.new[0].tokens[:1] else 4, edit.line)
    if edit.kind == "indent":
        return (1, edit.line)
    return (WEIGHT[edit.kind], edit.line)


# ------------------------------------------------------------- Beweisen
def _small_changes(source, mine, numbers=()):
    """Kleine Änderungen, die ohne Vergleich mit der Lösung auskommen: [(Edit, Programm), ...], die häufigsten Fehler zuerst."""
    result = []

    def put(kind, i, unit, order, **more):
        parts = [(u.depth, u.text) for u in mine]
        if unit is None:
            del parts[i]
        else:
            parts[i] = (unit.depth, unit.text)
        text = written(parts)
        if units(text) is not None:
            result.append((order, Edit(kind, {i}, mine[i].line, [mine[i]], [unit] if unit else [], **more), text))

    def outside(text, at):
        """Steht diese Stelle außerhalb von Anführungszeichen?"""
        return not (text[:at].count("'") % 2 or text[:at].count('"') % 2)

    def with_text(u, text):
        return Unit(u.depth, text, u.line, u.last, u.node, u.head, tokens(text))

    for i, u in enumerate(mine):
        before, after = mine[i - 1] if i else None, mine[i + 1] if i + 1 < len(mine) else None
        if not u.head:
            if before and u.depth < before.depth:
                put("indent", i, Unit(before.depth, u.text, u.line, u.last, u.node, u.head, u.tokens), 0)
            if u.depth and not before.head and (after is None or after.depth < u.depth):
                put("indent", i, Unit(u.depth - 1, u.text, u.line, u.last, u.node, u.head, u.tokens), 1)
        if u.text.startswith("print(") and u.depth and i == len(mine) - 1 or u.text.startswith("print(") and after and after.depth < u.depth:
            put("change", i, with_text(u, "return " + u.text[6:-1]), 2)
        if u.text.startswith("if ") and not (after and after.text == "else:"):
            put("change", i, with_text(u, "while" + u.text[2:]), 3)
        for m in re.finditer(r"(?<![\w.])(" + "|".join(EMPTY) + r")(?!\w|\()", u.text):
            if outside(u.text, m.start()):
                put("change", i, with_text(u, u.text[:m.end()] + "()" + u.text[m.end():]), -1)
        inside = getattr(u.node, "test", None) if u.head else u.node
        for test in ast.walk(inside) if inside else ():
            if isinstance(test, ast.Compare) and len(test.ops) == 1:
                for order, others in ((4, FLIPPED), (6, NEAR)):
                    if type(test.ops[0]) in others:
                        turned = ast.unparse(ast.Compare(test.left, [others[type(test.ops[0])]()], test.comparators))
                        put("change", i, with_text(u, u.text.replace(ast.unparse(test), turned, 1)), order)
        if not u.head and after and not after.head and after.depth == u.depth and u.text != after.text:
            parts = [(x.depth, x.text) for x in mine]
            parts[i], parts[i + 1] = parts[i + 1], parts[i]
            result.append((5, Edit("moved", {i, i + 1}, u.line, [u], [u], after=after.line), written(parts)))
        for m in re.finditer(r"\b(North|South|East|West)\b", u.text):
            put("change", i, with_text(u, u.text[:m.start()] + TURNED[m[1]] + u.text[m.end():]), 6)
        for m in re.finditer(r"(?<![\w.])\d+(?![\w.])", u.text):
            if outside(u.text, m.start()):
                for n in dict.fromkeys((int(m[0]) + 1, int(m[0]) - 1, *sorted(map(int, numbers))[:4])):
                    if n >= 0 and n != int(m[0]):
                        put("change", i, with_text(u, u.text[:m.start()] + str(n) + u.text[m.end():]), 7 if abs(n - int(m[0])) == 1 else 8)
    return [(edit, text) for _, edit, text in sorted(result, key=lambda r: r[0])]


def search(source, answers, passes, fixed=(), cancelled=lambda: False, patience=None):
    """Der kleinste Satz an Änderungen, mit dem das Programm seine Prüfung besteht. None: Es lässt sich nichts beweisen.

    answers: Lösungen als Text. passes(Programm) -> besteht es? fixed: Namen, die die Aufgabe vorgibt."""
    mine = units(source)
    if not mine or len(mine) > MOST_LINES:
        return None
    ends, tried = time.monotonic() + (patience or PATIENCE), {}

    def okay(text):
        if text not in tried:
            tried[text] = not cancelled() and time.monotonic() < ends and units(text) is not None and passes(text)
        return tried[text]

    def first(options):
        """Der erste Eintrag, dessen Programm besteht. options: [(Eintrag, Programm), ...]"""
        with ThreadPoolExecutor(TOGETHER) as pool:
            for start in range(0, len(options), TOGETHER):
                group = options[start:start + TOGETHER]
                for option, fine in zip(group, pool.map(okay, [text for _, text in group])):
                    if fine:
                        return option[0]
                if cancelled() or time.monotonic() > ends:
                    break
        return None

    def trimmed(edits, steps, ideal):
        """Fehlen wirklich alle diese Zeilen? Manche gehören nur zum Weg der Lösung."""
        edits = list(edits)
        for n, edit in enumerate(edits):
            if edit.kind == "missing" and 1 < len(edit.steps) < 7:
                for k in sorted(edit.steps):
                    left = edits[n].steps - {k}
                    less = Edit("missing", left, edit.line, [], [ideal[steps[x][1]] for x in sorted(left)], end=edit.end)
                    if left and okay(_patched(steps, mine, ideal, [*edits[:n], less, *edits[n + 1:]])):
                        edits[n] = less
        return edits

    my_own, compared = set(own_names(source)), []
    for answer in answers:
        ideal = units(answer)
        if not ideal or len(ideal) > MOST_LINES:
            continue
        names = _pairs(mine, ideal, my_own, set(own_names(answer)), set(fixed))
        ideal = _renamed(ideal, names)
        steps, cost = _alignment(mine, ideal)
        compared.append((cost, _edits(steps, mine, ideal), steps, ideal, names, answer is answers[0]))
    ways = []
    for _, edits, steps, ideal, names, known in sorted(compared, key=lambda c: c[0]):
        kept = sum(i is not None and j is not None for i, j in steps)
        if 0 < len(edits) <= MOST_EDITS and kept and (len(edits) <= 2 or len(edits) <= kept):
            ways.append((sorted(edits, key=weight), steps, ideal, names, known))
    for edits, steps, ideal, names, known in ways:   # Erst: Reicht eine einzige Änderung?
        single = first([([e], _patched(steps, mine, ideal, [e])) for edit in edits for e in (*_smaller(edit), edit)][:12])
        if single:
            single = trimmed(single, steps, ideal)
            return Found(single, _patched(steps, mine, ideal, single), mine, names, known)
    # Dann ohne die Lösung: Der Spieler geht vielleicht einen eigenen Weg, und darin steckt nur ein kleiner Fehler
    numbers = {t for _, _, ideal, _, _ in ways for u in ideal for t in u.tokens if t.isdigit()}
    options = _small_changes(source, mine, numbers)[:24 if len(mine) < 40 else 9]
    edit = first(options)
    if edit:
        return Found([edit], next(text for e, text in options if e is edit), mine, {})
    for edits, steps, ideal, names, known in ways:
        if len(edits) > 1 and okay(_patched(steps, mine, ideal, edits)):
            needed = list(edits)
            for edit in reversed(edits):   # Was es nicht braucht, war nur ein anderer Weg
                fewer = [e for e in needed if e is not edit]
                if fewer and okay(_patched(steps, mine, ideal, fewer)):
                    needed = fewer
            for n, edit in enumerate(needed):
                needed[n] = next((e for e in _smaller(edit) if okay(_patched(steps, mine, ideal, [*needed[:n], e, *needed[n + 1:]]))), edit)
            needed = trimmed(needed, steps, ideal)
            if time.monotonic() < ends and not cancelled():
                return Found(needed, _patched(steps, mine, ideal, needed), mine, names, known)
    return None
