"""Misst, wie gut die Hilfe (F1) zu typischen falschen Versuchen passt.

python tests/attempts.py [de|en] [MISSION ...] [-v] [-a] [--each N] [--least=PROZENT]

-v zeigt, was nicht genau getroffen ist, -a alle Sätze der genauen Suche.
--other geht von einem anderen Weg aus, den die Suche nicht kennt (better.py). --two baut zwei Fehler auf einmal ein.

Für jede Mission entstehen aus der Lösung die Fehler, die Anfänger machen: ein Schritt fehlt, zwei sind vertauscht, etwas steht neben der Schleife,
eine falsche Zahl, eine Schreibweise aus einer anderen Sprache … Die Variablen heißen dabei anders als in der Lösung. Gezählt wird:
  genau    die Hilfe nennt die Zeile, um die es geht
  passt    sie nennt die Zeile oder das, was fehlt
  leer     sie meldet nichts, obwohl das Programm falsch ist
  falsch   sie bemängelt ein Programm, das richtig ist (darf nie vorkommen)
Mit --least=90 scheitert der Test, wenn seltener die genaue Zeile genannt wird.
"""
import ast
import faulthandler
import io
import keyword
import pathlib
import random
import re
import sys
import threading
import time
import tokenize
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
from game import better, closer, coach, lang, missions, practice, trials  # noqa: E402
from game.engine import Session  # noqa: E402
from game.runner import API  # noqa: E402

NAMES = ("foo", "wert", "ding", "zahl", "neu", "alt", "teil", "rest", "eins", "zwei", "platz", "stueck", "liste2", "menge2", "kram", "x1", "x2", "x3")


def renamed(source, keep=()):
    """Dasselbe Programm mit eigenen Namen, wie sie ein Spieler gewählt hätte. keep: was die Aufgabe vorgibt"""
    tree, own = ast.parse(source), []
    for node in ast.walk(tree):
        found = [node.id] if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Store) else [a.arg for a in node.args.args] if isinstance(node, ast.FunctionDef) else []
        own += [n for n in found if n not in own and n not in keep and n not in API and n != "self" and not keyword.iskeyword(n)]
    if any(isinstance(n, ast.keyword) and n.arg in own for n in ast.walk(tree)) or "f\"" in source and sys.version_info < (3, 12):
        return source
    new = dict(zip(own, (n for n in NAMES if n not in source)))
    result = []
    for token in tokenize.generate_tokens(io.StringIO(source).readline):
        result.append((token.type, new.get(token.string, token.string) if token.type == tokenize.NAME else token.string, token.start, token.end, token.line))
    lines, rows = source.split("\n"), defaultdict(list)
    for kind, text, (row, column), (_, end), _ in result:
        if kind == tokenize.NAME:
            rows[row].append((column, end, text))
    for row, changes in rows.items():
        for column, end, text in sorted(changes, reverse=True):
            lines[row - 1] = lines[row - 1][:column] + text + lines[row - 1][end:]
    changed = "\n".join(lines)
    try:
        ast.parse(changed)
    except SyntaxError:
        return source
    return changed


def indent(line):
    return len(line) - len(line.lstrip())


def words(line):
    """Woran man erkennt, dass die Hilfe von dieser Zeile spricht: die Befehle und Sprachmittel darin."""
    found = set(re.findall(r"[A-Za-z_]\w*", re.sub(r"\"[^\"]*\"", "", line)))
    return {w for w in found if w in API or keyword.iskeyword(w) or w in dir(__builtins__) or w.isupper() or w in ("append", "items", "split", "join", "index", "replace", "get")} or found


def attempts(source, dice):
    """[(Art, Programm, Zeilen, um die es geht, Wörter, die passen), ...]"""
    lines, result = source.split("\n"), []
    full = [i for i, line in enumerate(lines) if line.strip()]
    simple = [i for i in full if not lines[i].rstrip().endswith(":") and not lines[i].strip().startswith(("return", "break", "continue"))]

    def add(kind, new, at, about=()):
        """at: Zeilen im neuen Programm, ab 1"""
        text = "\n".join(new)
        if text != source and text.strip():
            result.append((kind, text, set(at), set(about)))

    def swapped(i, line):
        return [*lines[:i], line, *lines[i + 1:]]

    for i in dice.sample(simple, min(3, len(simple))):
        block_only = i and lines[i - 1].rstrip().endswith(":") and (i + 1 == len(lines) or indent(lines[i + 1]) < indent(lines[i]) or not lines[i + 1].strip())
        if not block_only:
            add("Schritt fehlt", [*lines[:i], *lines[i + 1:]], {i, i + 1}, words(lines[i]))
    pairs = [i for i in simple if i + 1 in simple and indent(lines[i]) == indent(lines[i + 1]) and lines[i] != lines[i + 1]]
    for i in dice.sample(pairs, min(2, len(pairs))):
        add("Reihenfolge", [*lines[:i], lines[i + 1], lines[i], *lines[i + 2:]], {i + 1, i + 2})
    ends = [i for i in simple if indent(lines[i]) and (i + 1 == len(lines) or indent(lines[i + 1]) < indent(lines[i]) or not lines[i + 1].strip()) and i and not lines[i - 1].rstrip().endswith(":")]
    for i in dice.sample(ends, min(2, len(ends))):
        add("Nicht eingerückt", swapped(i, lines[i][4:]), {i + 1})
    after = [i for i in simple if i and lines[i - 1].strip() and indent(lines[i]) < indent(lines[i - 1])]
    for i in dice.sample(after, min(2, len(after))):
        add("Zu weit eingerückt", swapped(i, " " * indent(lines[i - 1]) + lines[i].lstrip()), {i + 1})
    numbers = [(i, m) for i in full for m in re.finditer(r"(?<![\w.\"])\d+(?![\w.\"])", lines[i])]
    for i, m in dice.sample(numbers, min(2, len(numbers))):
        n = int(m[0])
        add("Falsche Zahl", swapped(i, lines[i][:m.start()] + str(dice.choice([n + 1, max(0, n - 1), n * 2 + 1])) + lines[i][m.end():]), {i + 1})
    signs = [(i, m) for i in full for m in re.finditer(r" (<=|>=|==|!=|<|>) ", lines[i])]
    for i, m in dice.sample(signs, min(2, len(signs))):
        other = {"<": ">", ">": "<", "==": "!=", "!=": "==", "<=": ">", ">=": "<"}[m[1]]
        add("Falscher Vergleich", swapped(i, lines[i][:m.start(1)] + other + lines[i][m.end(1):]), {i + 1})
    if signs:
        i, m = dice.choice(signs)
        if m[1] in ("<", ">", "<=", ">="):
            add("Randfall", swapped(i, lines[i][:m.start(1)] + {"<": "<=", ">": ">=", "<=": "<", ">=": ">"}[m[1]] + lines[i][m.end(1):]), {i + 1})
    ways = [(i, m) for i in full for m in re.finditer(r"\b(North|South|East|West)\b", lines[i])]
    for i, m in dice.sample(ways, min(1, len(ways))):
        add("Falsche Richtung", swapped(i, lines[i][:m.start()] + {"North": "South", "South": "North", "East": "West", "West": "East"}[m[1]] + lines[i][m.end():]), {i + 1})
    defined = [re.match(r"def (\w+)", line)[1] for line in lines if line.startswith("def ")]
    calls = [i for i in full if indent(lines[i]) == 0 and re.match(r"(\w+)\(", lines[i]) and re.match(r"(\w+)\(", lines[i])[1] in defined]
    if calls:
        add("Nie aufgerufen", [line for i, line in enumerate(lines) if i not in calls], {i + 1 for i in full if lines[i].startswith("def ")}, defined)
    heads = [i for i in full if lines[i].strip() == "while True:"]
    if heads:
        i = heads[0]
        add("Hört zu früh auf", swapped(i, lines[i].replace("while True:", "for i in range(3):")), {i + 1}, {"while"})
        add("Schleife fehlt", [*lines[:i], *(line[4:] if indent(line) > indent(lines[i]) else line for line in lines[i + 1:])], {i + 1}, {"while", "for"})
    loops = [i for i in full if re.match(r"\s*while (?!True)", lines[i])]
    if loops:
        i = dice.choice(loops)
        add("if statt while", swapped(i, lines[i].replace("while", "if", 1)), {i + 1}, {"while"})
    returns = [i for i in full if re.match(r"\s*return \S", lines[i])]
    if returns:
        i = dice.choice(returns)
        add("print statt return", swapped(i, re.sub(r"return (.*)", r"print(\1)", lines[i])), {i + 1}, {"return"})
    if len(full) > 2:
        cut = dice.choice(full[1:-1])
        if not lines[cut].rstrip().endswith(":"):
            rest = "\n".join(lines[cut + 1:])
            add("Erst angefangen", lines[:cut + 1], {cut + 1}, words(rest))
    # Schreibfehler und andere Sprachen
    commands = [(i, m) for i in full for m in re.finditer(r"\b(collect|wait|move|print|build|measure|count|can_collect|receive|send|sonar)\(", lines[i])]
    if commands:
        i, m = dice.choice(commands)
        add("Groß geschrieben", swapped(i, lines[i][:m.start(1)] + m[1].capitalize() + lines[i][m.end(1):]), {i + 1})
        typo = m[1][:2] + m[1][3:]
        add("Vertippt", swapped(i, lines[i][:m.start(1)] + typo + lines[i][m.end(1):]), {i + 1})
    bare = [(i, m) for i in full for m in re.finditer(r"\b(collect|measure|can_collect|receive|sonar|tune|salvage|look)\(\)", lines[i])]
    if bare:
        i, m = dice.choice(bare)
        add("Klammern vergessen", swapped(i, lines[i][:m.start()] + m[1] + lines[i][m.end():]), {i + 1})
    colons = [i for i in full if lines[i].rstrip().endswith(":")]
    if colons:
        i = dice.choice(colons)
        add("Doppelpunkt fehlt", swapped(i, lines[i].rstrip()[:-1]), {i + 1})
        i = dice.choice(colons)
        add("Geschweifte Klammer", swapped(i, lines[i].rstrip()[:-1] + " {"), {i + 1})
    asks = [i for i in full if re.match(r"\s*(if|elif|while) .*==", lines[i])]
    if asks:
        i = dice.choice(asks)
        add("= statt ==", swapped(i, lines[i].replace("==", "=", 1)), {i + 1})
    closed = [i for i in full if lines[i].rstrip().endswith(")")]
    if closed:
        i = dice.choice(closed)
        add("Klammer fehlt", swapped(i, lines[i].rstrip()[:-1]), {i + 1})
    return result


def answers(mission):
    return trials.CHECKS[mission.key].answers if mission.key in trials.CHECKS else ()


def bench(mission, sources, name):
    """Startet ein Programm mit Prüfstand, wie es der Spieler täte."""
    import os
    import shutil
    import tempfile
    folder = tempfile.mkdtemp(prefix="submerged-")
    try:
        for file, text in sources.items():
            with open(os.path.join(folder, file), "w", encoding="utf-8") as f:
                f.write(text)
        session = Session(practice.field(mission, seed=1), folder, name, realtime=False, max_time=60, trace=[], bench=(mission.key, mission.bench))
        trials.follow(session, lambda: False)
        session.stop()
        return session
    finally:
        shutil.rmtree(folder, ignore_errors=True)


def helped(mission, text, known=None):
    """Was die Hilfe sagt, nachdem dieses Programm einmal gelaufen ist. Rückgabe: (Fund, ob es richtig ist)"""
    name = practice.file_name(mission) if mission.bench is not None else "main.py"
    sources = {**dict(mission.files), name: text}
    code, world = missions.analyse(sources), practice.field(mission, seed=1)
    s = coach.Situation(world, mission, sources, name, code, ran=sources)
    right = wrong = False
    if coach.syntax_error(name, text) or coach.mistakes(name, text):
        wrong = True   # Das sagt die Hilfe schon ohne Probelauf
    elif mission.bench is not None:
        session = bench(mission, sources, name)
        s.tested, s.error = session.tested, session.error
        right = not mission.missing(code) and not session.error and all(t[3] for t in session.tested or ())
        if right:
            world.passed.add(mission.key)
    elif mission.trial and not mission.missing(code):
        s.almost = trials.attempt(mission, sources, name)
        s.proven = right = s.almost is None
        s.ran = None if right else sources   # Gelaufen ist es nur auf dem Testfeld
    if not right and not wrong:
        s.closer = closer.sharpen(mission, sources, name, answers=known)
    return coach.diagnose(s), right


# Darauf antwortet die Hilfe ohne Probelauf
EASY = {"Doppelpunkt fehlt", "Geschweifte Klammer", "Groß geschrieben", "Klammer fehlt", "Vertippt", "= statt =="}


def judge(finding, right, at, about):
    said = " ".join(str(finding[k] or "") for k in ("title", "text", "right", "form", "wrong"))
    empty = finding["kind"] == "good" or re.search(r"Starte (ihn|dein)|Run (it|your)", finding["title"])
    if right:
        return "richtig" if empty else "falsch"
    if finding["line"] in at:
        return "genau"
    if any(re.search(rf"(?<!\w){re.escape(w)}(?!\w)", said) for w in about):
        return "passt"
    return "leer" if empty else "allgemein"


def run(language="de", keys=(), each=99, workers=6, seed=1, other=False, two=False):
    lang.current = language
    chosen = [m for m in missions.MISSIONS if m.solution and not m.upgrade and (m.trial or m.bench is not None) and (not keys or m.key in keys)]
    jobs, lock, results = [], threading.Lock(), []
    for mission in chosen:
        dice, keep = random.Random(f"{mission.key}{seed}"), re.findall(r"\w+", " ".join(mission.bench or ()) + " " + pick_text(mission))
        if other and mission.key not in better.BETTER:
            continue
        found = attempts(renamed(better.BETTER[mission.key][0] if other else mission.solution, keep), dice)
        if two:   # Zwei Fehler auf einmal: in das falsche Programm kommt noch einer
            firsts, found = [f for f in found if f[0] not in EASY], []
            for kind, text, at, about in dice.sample(firsts, min(5, len(firsts))):
                more = [m for m in attempts(text, dice) if m[0] not in EASY and m[0] != kind]
                if more:
                    second = dice.choice(more)
                    found.append((f"{kind} + {second[0]}", second[1], at | second[2], about | second[3]))
        jobs += [(mission, *a) for a in (dice.sample(found, each) if len(found) > each else found)]

    begin = time.monotonic()

    def work(job):
        mission, kind, text, at, about = job
        start = time.monotonic()
        finding, right = helped(mission, text, [mission.solution] if other else None)
        with lock:
            results.append((mission.key, kind, judge(finding, right, at, about), text, at, finding))
            now, count = time.monotonic(), len(results)
        if now - start > 60 or count % 50 == 0:   # Dauert es einmal viel zu lange, sieht man, woran es lag
            print(f"{now - begin:5.0f} s  {count}/{len(jobs)}  {mission.key} · {kind} {now - start:.0f} s", file=sys.stderr, flush=True)
    with ThreadPoolExecutor(workers) as pool:
        list(pool.map(work, jobs))
    return sorted(results, key=lambda r: (r[0], r[1], r[3]))


def pick_text(mission):
    return " ".join(mission.text)


def summary(results):
    kinds, total = defaultdict(Counter), Counter()
    for _, kind, verdict, *_ in results:
        kinds[kind][verdict] += 1
        total[verdict] += 1
    rows = []
    for kind, c in [*sorted(kinds.items()), ("Alle", total)]:
        wrong = sum(c.values()) - c["richtig"] - c["falsch"]
        rows.append(f"{kind:20} {wrong:5} falsche Versuche: genau {100 * c['genau'] / max(1, wrong):3.0f} %, passt {100 * (c['genau'] + c['passt']) / max(1, wrong):3.0f} %, "
                    f"allgemein {c['allgemein']:3}, leer {c['leer']:3} | doch richtig {c['richtig'] + c['falsch']:3}, zu Unrecht bemängelt {c['falsch']}")
    return "\n".join(rows)


if __name__ == "__main__":
    words_, flags = [a for a in sys.argv[1:] if not a.startswith("-")], [a for a in sys.argv[1:] if a.startswith("-")]
    each = int(words_.pop(words_.index(next(w for w in words_ if w.isdigit())))) if "--each" in flags else 99
    least = int(next((f.split("=")[1] for f in flags if f.startswith("--least=")), 0))
    language = words_.pop(0) if words_ and words_[0] in ("de", "en") else "de"
    if not words_ and each < 99:
        faulthandler.dump_traceback_later(1200, exit=True)   # hängt es, zeigt es wo, statt still zu warten
    results = run(language, words_, each, other="--other" in flags, two="--two" in flags)
    if "-v" in flags:
        for key, kind, verdict, text, at, finding in results:
            if verdict not in ("genau", "richtig") or "-a" in flags and kind not in EASY:
                if text.count("\n") > 45:
                    text = "\n".join(f"{n:4} {line}" for n, line in enumerate(text.split("\n"), 1) if any(abs(n - a) < 6 for a in (*at, finding["line"] or -9)))
                print(f"--- {key} · {kind} · {verdict} · Zeile {sorted(at)}\n{text}\n>>> {finding['line']} {finding['title']} | {finding['text'][:500]} [{finding['form'] and finding['form'].split(chr(10))[0]}] {finding.get('more') or ''}")
    faulthandler.cancel_dump_traceback_later()
    print(summary(results))
    wrong = [r for r in results if r[2] not in ("richtig", "falsch")]
    exact = 100 * sum(r[2] == "genau" for r in wrong) / max(1, len(wrong))
    if exact < least:
        print(f"Zu wenig: genau {exact:.0f} %, es sollen mindestens {least} % sein")
    sys.exit(any(r[2] == "falsch" for r in results) or exact < least)
