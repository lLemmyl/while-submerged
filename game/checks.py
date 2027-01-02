"""Liest den Code des Spielers: welche Befehle und welche Sprachmittel kommen darin vor?

Damit haken sich Missionen beim Tippen ab, und die Tests prüfen, dass keine Lösung etwas benutzt,
das noch keine Mission erklärt hat.
"""
import ast
from dataclasses import dataclass, field

LOOPS = (ast.While, ast.For, ast.ListComp, ast.SetComp, ast.DictComp, ast.GeneratorExp)
FUNCTIONS = (ast.FunctionDef, ast.AsyncFunctionDef)

# Befehle, die in den Klammern etwas brauchen
NEEDS_VALUE = {"move", "build", "unlock", "count", "send", "launch", "swap", "get_level", "get_cost", "get_price",
               "sell", "get_recipe", "craft", "wait_for"}
DEVICES = {"DRILL", "CRYSTAL", "BEACON", "MUSSEL"}
METHODS = {"append", "items", "index", "replace", "split", "join", "get", "strip", "choice", "randint", "write",
           "read"}   # stehen hinter einem Punkt
WITH_VALUE = {"range", "sum", "max", "min", "sorted", "len", "enumerate", "zip", "int", "round", "input",
              "open"}   # mit Klammern, in die etwas hineingehört

# Was eine Mission außer Befehlen verlangen kann. Die Schlüssel stehen auch in den Seiten der Erklärung.
FORMS = {
    "glue": ("eine Variable, an die du in der Schleife etwas anhängst", "a variable that you keep adding to in the loop"),
    "text": ("ein Text in Anführungszeichen", "a text in quotation marks"),
    "twice": ("ein zweites collect()", "a second collect()"),
    "path": ("mindestens drei Fahrten nacheinander", "at least three moves in a row"),
    "for": ("eine Schleife mit for", "a loop with for"),
    "endless": ("eine Schleife mit while True:", "a loop with while True:"),
    "until": ("eine Schleife mit while und einer Bedingung", "a loop with while and a condition"),
    "edge": ("eine while-Schleife, die bis zum Rand fährt", "a while loop that travels to the edge"),
    "if": ("eine Entscheidung mit if", "a decision with if"),
    "else": ("else: für den anderen Fall", "else: for the other case"),
    "elif": ("elif für eine weitere Möglichkeit", "elif for another option"),
    "variable": ("eine Variable (name = wert), die du danach benutzt",
                 "a variable (name = value) that you use afterwards"),
    "calc": ("eine Rechnung", "a calculation"),
    "compare": ("ein Vergleich mit < oder >", "a comparison with < or >"),
    "equal": ("ein Vergleich mit ==", "a comparison with =="),
    "unequal": ("ein Vergleich mit !=", "a comparison with !="),
    "not": ("not, also „nicht“", "the word not"),
    "in": ("in, also „kommt vor in“", "a check with in"),
    "second": ("der Rest mit %", "the remainder with %"),
    "none": ("die Frage, ob etwas None ist", "the question whether something is None"),
    "own": ("ein eigener Befehl mit def, den du auch aufrufst", "a command of your own (def) that you also call"),
    "parameter": ("ein eigener Befehl, der eine Angabe bekommt", "a command of your own that takes a value"),
    "go": ("ein eigener Befehl mit zwei Angaben, der in einer Schleife fährt",
           "a command of your own with two values that travels in a loop"),
    "return": ("ein eigener Befehl, der mit return antwortet", "a command of your own that answers with return"),
    "early": ("return ohne Antwort, um früher aufzuhören", "return without an answer, to stop early"),
    "yesno": ("eine Antwort mit True oder False", "an answer with True or False"),
    "recursion": ("ein Befehl, der sich selbst aufruft", "a command that calls itself"),
    "pass": ("pass, also „tu nichts“", "pass, which means “do nothing”"),
    "counter": ("die Zahl der Runde, in der Schleife benutzt", "the number of the round, used inside the loop"),
    "from_one": ("range() mit Anfang und Ende", "range() with a start and an end"),
    "nested": ("eine for-Schleife in einer for-Schleife", "a for loop inside a for loop"),
    "list": ("eine Liste in eckigen Klammern", "a list in square brackets"),
    "each": ("eine for-Schleife, die eine Liste durchgeht", "a for loop that goes through a list"),
    "pairs": ("eine for-Schleife mit zwei Namen", "a for loop with two names"),
    "unpack": ("zwei Namen mit Komma, um beides auszupacken", "two names with a comma to unpack both"),
    "backwards": ("[::-1], also „rückwärts“", "[::-1], which means “backwards”"),
    "spot": ("eine Stelle in eckigen Klammern", "a place in square brackets"),
    "letters": ("eine for-Schleife über einen Text", "a for loop over a text"),
    "letter_count": (".count() hinter einem Text", ".count() after a text"),
    "fstring": ("ein Text mit f davor und einem Wert in geschweiften Klammern", "a text with f in front and a value in curly brackets"),
    "add": ("+=, also „dazuzählen“", "+=, which means “add to it”"),
    "and": ("and, also „und“", "the word and"),
    "or": ("or, also „oder“", "the word or"),
    "break": ("break, um die Schleife zu verlassen", "break, to leave the loop"),
    "continue": ("continue, um eine Runde zu überspringen", "continue, to skip a round"),
    "default": ("eine Angabe mit Vorgabe", "a value with a default"),
    "two_answers": ("return mit zwei Antworten", "return with two answers"),
    "global": ("global, um eine Variable von außen zu ändern", "global, to change a variable from outside"),
    "table": ("eine Tabelle in geschweiften Klammern", "a table in curly brackets"),
    "entry": ("ein neuer Eintrag: name[schlüssel] = wert", "a new entry: name[key] = value"),
    "slice": ("ein Ausschnitt mit Doppelpunkt in eckigen Klammern", "a piece cut out with a colon in square brackets"),
    "comp": ("eine Liste, in einer Zeile gebaut", "a list built in one line"),
    "comp_if": ("eine Liste in einer Zeile mit if am Ende", "a list in one line with an if at the end"),
    "set": ("eine Menge mit set()", "a set made with set()"),
    "by_key": ("key= beim Sortieren", "key= when sorting"),
    "lambda": ("lambda, ein kleiner Befehl in einer Zeile", "lambda, a tiny command in one line"),
    "try": ("try und except", "try and except"),
    "import": ("import für ein fertiges Werkzeug", "import for a ready-made tool"),
    "import_own": ("import aus deiner eigenen zweiten Datei", "import from your own second file"),
    "with_file": ("with open(...) as ...", "with open(...) as ..."),
    "class": ("eine Klasse, von der du etwas anlegst", "a class that you create something from"),
    "attribute": ("ein Wert, den du mit self. ablegst", "a value that you store with self."),
    "method": ("ein eigener Befehl in der Klasse, den du auch aufrufst", "a command inside the class that you also call"),
    "launch_with": ("launch() mit einer Angabe für die Drohne", "launch() with a value for the drone"),
}


def show(name):
    """So steht ein gesuchter Name im Code."""
    if name in METHODS:
        return f".{name}()"
    return "Item.NODULE" if name == "NODULE" else f"Thing.{name}" if name in DEVICES else name if name[0].isupper() else f"{name}()"


@dataclass
class Code:
    """Welche Namen der Code benutzt. Aufgerufene eigene Funktionen zählen mit."""
    names: set = field(default_factory=set)      # irgendwo im ausgeführten Code
    looped: set = field(default_factory=set)     # innerhalb einer Schleife
    tours: bool = False                          # eigene Funktion, die in einer Schleife fährt
    forms: set = field(default_factory=set)      # Schlüssel aus FORMS
    broken: tuple = None                         # (Datei, Zeile) des ersten Syntaxfehlers
    sources: dict = field(default_factory=dict)  # woraus das gelesen wurde

    def calling(self, names):
        """Dasselbe, als würde der Code diese Befehle auch noch aufrufen."""
        return analyse(self.sources, names) if self.sources else self


def _walk(nodes):
    """Alle Knoten, ohne in Funktionsdefinitionen hineinzugehen."""
    todo = list(nodes)
    while todo:
        node = todo.pop()
        yield node
        if not isinstance(node, FUNCTIONS):
            todo.extend(ast.iter_child_nodes(node))


def _names(nodes):
    nodes, found = list(_walk(nodes)), set()
    # „move()“ ohne Richtung ist noch nicht fertig getippt
    unfinished = {id(n.func) for n in nodes if isinstance(n, ast.Call) and not n.args and not n.keywords
                  and isinstance(n.func, ast.Name) and n.func.id in NEEDS_VALUE}
    for node in nodes:
        if id(node) in unfinished:
            continue
        if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load):
            found.add(node.id)
        elif isinstance(node, ast.Attribute):
            # "text".count() ist etwas anderes als count()
            found.add(f".{node.attr}" if node.attr in NEEDS_VALUE else node.attr)
    return found


def parse(source):
    try:
        return ast.parse(source)
    except (SyntaxError, ValueError, RecursionError, MemoryError):
        return None


def _calls(node, name):
    return isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id == name


def _forms(nodes, used, files=()):
    """Sprachmittel im ausgeführten Code. used: Name -> [Funktionsdefinition, ...]"""
    found = {"own"} if used else set()
    moves = collects = 0
    stored, loaded = set(), {n.id for n in nodes if isinstance(n, ast.Name) and isinstance(n.ctx, ast.Load)}
    targets = set()   # Namen von for-Schleifen sind keine Variablen, die man selbst anlegt
    endless = set()
    for n in nodes:
        if isinstance(n, (ast.For, ast.comprehension)):
            targets |= {id(x) for x in ast.walk(n.target)}
    for n in nodes:
        if isinstance(n, ast.While):
            inside = list(ast.walk(n.test))
            if isinstance(n.test, ast.Constant):
                endless.add(id(n.test))
                found.add("endless" if n.test.value else "until")
            elif any(_calls(x, "move") for x in inside):
                found.add("edge")
            else:
                found.add("until")
        elif isinstance(n, ast.For):
            found.add("for")
            names = {x.id for x in ast.walk(n.target) if isinstance(x, ast.Name)}
            body = {x.id for part in n.body for x in ast.walk(part) if isinstance(x, ast.Name)}
            if isinstance(n.target, ast.Tuple):
                found.add("pairs")
            elif _calls(n.iter, "range"):
                found |= {"counter"} if names & body else set()
            elif isinstance(n.iter, ast.Constant):
                found.add("letters")
            elif isinstance(n.iter, (ast.List, ast.Tuple)):
                found.add("each")
            elif not isinstance(n.iter, ast.Call):
                found |= {"each", "letters"}      # hinter einem Namen kann beides stecken
            if any(isinstance(x, ast.For) for part in n.body for x in ast.walk(part)):
                found.add("nested")
        elif isinstance(n, ast.If):
            found.add("if")
            if n.orelse:
                found.add("elif" if len(n.orelse) == 1 and isinstance(n.orelse[0], ast.If) else "else")
        elif isinstance(n, ast.IfExp):
            found |= {"if", "else"}
        elif isinstance(n, ast.Match):
            found |= {"if", "elif", "else"}
        elif isinstance(n, ast.Assign):
            if any(isinstance(t, ast.Tuple) for t in n.targets):
                found.add("unpack")
            own = {t.id for t in n.targets if isinstance(t, ast.Name)}
            if any(isinstance(t, ast.Subscript) for t in n.targets):
                found.add("entry")
            if isinstance(n.value, ast.BinOp) and own & {x.id for x in ast.walk(n.value) if isinstance(x, ast.Name)}:
                found.add("glue")
        elif isinstance(n, ast.AugAssign):
            found |= {"calc", "glue"} | ({"add"} if isinstance(n.op, ast.Add) else set())
        elif isinstance(n, ast.BinOp):
            found.add("second" if isinstance(n.op, ast.Mod) else "calc")
        elif isinstance(n, ast.UnaryOp) and isinstance(n.op, ast.Not):
            found.add("not")
        elif isinstance(n, ast.Compare):
            for op, right in zip(n.ops, n.comparators):
                if isinstance(right, ast.Constant) and right.value is None:
                    found.add("none")
                elif isinstance(op, (ast.Lt, ast.Gt, ast.LtE, ast.GtE)):
                    found.add("compare")
                elif isinstance(op, (ast.Eq, ast.NotEq)):
                    found.add("equal" if isinstance(op, ast.Eq) else "unequal")
                elif isinstance(op, (ast.In, ast.NotIn)):
                    found.add("in")
        elif isinstance(n, ast.List) and n.elts:
            found |= {"list"} | ({"pairs"} if any(isinstance(e, ast.Tuple) for e in n.elts) else set())
        elif isinstance(n, ast.Subscript):
            if isinstance(n.slice, ast.Slice):
                found.add("slice" if n.slice.step is None else "backwards")
            elif isinstance(n.ctx, ast.Load):
                found.add("spot")
        elif isinstance(n, ast.BoolOp):
            found.add("and" if isinstance(n.op, ast.And) else "or")
        elif isinstance(n, (ast.Break, ast.Continue, ast.Global, ast.Lambda, ast.Try, ast.Set)):
            found.add(type(n).__name__.lower())
        elif isinstance(n, ast.Dict):
            found.add("table")
        elif isinstance(n, ast.ListComp):
            found.add("comp_if" if any(g.ifs for g in n.generators) else "comp")
        elif isinstance(n, (ast.Import, ast.ImportFrom)):
            modules = [a.name for a in n.names] if isinstance(n, ast.Import) else [n.module]
            found |= {"import_own" if f"{m}.py" in files else "import" for m in modules}
        elif isinstance(n, ast.With) and any(_calls(i.context_expr, "open") for i in n.items):
            found.add("with_file")
        elif isinstance(n, ast.Attribute) and isinstance(n.ctx, ast.Store) and getattr(n.value, "id", None) == "self":
            found.add("attribute")
        elif isinstance(n, ast.Pass):
            found.add("pass")
        elif isinstance(n, (ast.Constant, ast.JoinedStr)):
            if isinstance(n, ast.JoinedStr) or isinstance(n.value, str):
                found.add("text")
                if isinstance(n, ast.JoinedStr) and any(isinstance(v, ast.FormattedValue) for v in n.values):
                    found.add("fstring")
            elif isinstance(n.value, bool) and id(n) not in endless:
                found.add("yesno")
        elif isinstance(n, ast.Name) and isinstance(n.ctx, ast.Store) and id(n) not in targets:
            stored.add(n.id)
        elif isinstance(n, ast.Call):
            moves += _calls(n, "move") and bool(n.args)
            collects += _calls(n, "collect")
            if _calls(n, "range") and len(n.args) > 1:
                found.add("from_one")
            if _calls(n, "launch") and len(n.args) > 1:
                found.add("launch_with")
            if isinstance(n.func, ast.Attribute) and n.func.attr == "count":
                found.add("letter_count")
            if _calls(n, "set"):
                found.add("set")
            if any(k.arg == "key" for k in n.keywords):
                found.add("by_key")
        elif isinstance(n, ast.ClassDef) and n.name in used:
            found.add("class")
            if any(isinstance(f, FUNCTIONS) and f.name != "__init__" and f.name in used for f in n.body):
                found.add("method")
    for name, definitions in used.items():
        for function in definitions:
            inside = list(_walk(function.body))
            count = len(function.args.args)
            given = any((_calls(n, name) and (n.args or n.keywords))
                        or (_calls(n, "launch") and len(n.args) > 1 and getattr(n.args[0], "id", None) == name) for n in nodes)
            if count and given:
                found.add("parameter")
                if count > 1 and "move" in _names(n for n in inside if isinstance(n, LOOPS)):
                    found.add("go")
            answers = [n.value for n in inside if isinstance(n, ast.Return)]
            if any(value is not None for value in answers):
                found.add("return")
            if any(isinstance(value, ast.Tuple) for value in answers):
                found.add("two_answers")
            if function.args.defaults:
                found.add("default")
            if any(value is None for value in answers):
                found.add("early")
            if any(_calls(n, name) for n in inside):
                found.add("recursion")
    if stored & loaded:
        found.add("variable")
    repeated = [n for loop in nodes if isinstance(loop, LOOPS) for n in ast.walk(loop)]   # in einer Schleife zählt eine Zeile so oft, wie sie läuft
    if collects > 1 or any(_calls(n, "collect") for n in repeated):
        found.add("twice")
    if moves > 2 or any(_calls(n, "move") for n in repeated):
        found.add("path")
    return found


def analyse(sources, called=()):
    """Untersucht alle Skripte {Name: Inhalt} zusammen. Solche mit Syntaxfehlern zählen nicht.

    called: eigene Befehle, die als aufgerufen gelten, auch wenn im Code kein Aufruf steht."""
    top, functions, broken = [], {}, None
    for name, source in sources.items():
        try:
            tree = ast.parse(source)
        except (SyntaxError, ValueError, RecursionError, MemoryError) as e:
            broken = broken or (name, getattr(e, "lineno", None))
            continue
        top.extend(tree.body)
        for node in ast.walk(tree):
            if isinstance(node, FUNCTIONS):
                functions.setdefault(node.name, []).append(node)
            elif isinstance(node, ast.ClassDef):   # Wer die Klasse aufruft, führt __init__ aus
                functions.setdefault(node.name, []).extend(f for f in node.body if getattr(f, "name", "") == "__init__")

    def body(name):
        return [n for function in functions.get(name, ()) for n in function.body]

    def expand(names):
        names, todo = set(names), list(names)
        while todo:
            new = _names(body(todo.pop())) - names
            names |= new
            todo.extend(new)
        return names

    def loops(nodes):
        return expand(_names(n for n in _walk(nodes) if isinstance(n, LOOPS)))

    names = expand(_names(top) | set(called))
    used = {name: functions[name] for name in functions if name in names}
    looped = loops(top).union(*(loops(body(name)) for name in used))
    tours = any("move" in loops(body(name)) for name in used)
    nodes = list(_walk([*top, *(n for name in used for n in body(name))]))
    return Code(names, looped, tours, _forms(nodes, used, sources), broken, sources)


def changed(before, now):
    """Namen der Skripte, die jetzt etwas anderes tun. Kommentare und Leerzeilen zählen nicht."""
    def same(a, b):
        if a == b:
            return True
        a, b = parse(a or ""), parse(b or "")   # eine neue, leere Datei ändert nichts
        return a is not None and b is not None and ast.dump(a) == ast.dump(b)
    return [name for name in {**before, **now} if not same(before.get(name), now.get(name))]


def program(sources, name, likely=None):
    """Zu welchem Programm diese Datei gehört: die Namen aller Dateien darin. Holt eine andere sie mit import, ist es deren Programm.

    likely: Hauptdatei, die bei mehreren Möglichkeiten den Vorrang hat."""
    mains = [n for n in sources if n != name and name in used_files(sources, n)]
    main = likely if likely in mains else mains[0] if mains else name
    return used_files(sources, main) | {name}


def spelled_out(sources, name):
    """Wie oft ein Befehl im Text steht. Bei mehreren Dateien zählt die mit den meisten."""
    return max((sum(_calls(n, name) for n in ast.walk(parse(text) or ast.Module([], []))) for text in sources.values()), default=0)


def used_files(sources, name):
    """Das Skript und alle, die es direkt oder über andere importiert."""
    found, todo = set(), [name]
    while todo:
        name = todo.pop()
        if name in found or name not in sources:
            continue
        found.add(name)
        for node in ast.walk(parse(sources[name]) or ast.Module([], [])):
            if isinstance(node, ast.Import):
                todo.extend(f"{a.name}.py" for a in node.names)
            elif isinstance(node, ast.ImportFrom) and node.module:
                todo.append(f"{node.module}.py")
    return found
