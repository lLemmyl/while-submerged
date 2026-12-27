"""Läuft als eigener Prozess und führt den Code des Spielers mit echtem Python aus.

Jede Spielfunktion schickt eine JSON-Zeile an das Spiel und wartet auf die Antwort.
Aufruf: python runner.py <skript-ordner> <datei> <0|1 Einzelschritt> <de|en> <Prüfstand als JSON>
"""
import builtins
import enum
import io
import json
import os
import queue
import re
import sys
import threading
import time
import traceback
import types


class GameError(Exception):
    """Wird ausgelöst, wenn eine Spielfunktion nicht erlaubt ist."""


def _enum(name, values):
    return enum.Enum(name, {v.upper(): v for v in values.split()})


Direction = enum.Enum("Direction", "North East South West")
Item = _enum("Item", "nodule ore crystal data relic pearl coin alloy glass circuit engine module")
Thing = _enum("Thing", "nodule drill crystal beacon mussel")
Upgrade = _enum("Upgrade", "drive speed size nodules drills crystals beacons sonar fleet "
                "surface growth cooling tuner fast_forward mussels market workshop station outer_field lookout")
for _cls in (Direction, Item, Thing, Upgrade):
    _cls.__repr__ = _cls.__str__ = lambda self: (
        self.name if isinstance(self, Direction) else f"{type(self).__name__}.{self.name}")

ENGLISH = False


def tr(german, english):
    # Eigene Fassung statt game/lang.py: Der Spieler darf ein Skript "lang.py" haben
    return english if ENGLISH else german


HINTS = {
    "NameError": ("Tippfehler? Oder die Variable wurde noch nicht angelegt.",
        "A typo? Or the variable has not been created yet."),
    "IndentationError": ("Prüfe die Einrückung: Nach einem ':' wird die nächste Zeile 4 Leerzeichen eingerückt.",
        "Check the indentation: after a ':' the next line is indented by 4 spaces."),
    "SyntaxError": ("Prüfe diese und die vorherige Zeile: Fehlt ein ':' oder eine Klammer?",
        "Check this line and the one before: is a ':' or a bracket missing?"),
    "TypeError": ("Der Befehl bekommt etwas, womit er nichts anfangen kann, oder zu viele oder zu wenige Angaben.",
        "The command was given something it can't work with, or too many or too few values."),
    "IndexError": ("Die Liste ist kürzer als gedacht. Gezählt wird ab 0.",
        "The list is shorter than expected. Counting starts at 0."),
    "KeyError": ("Danach suchst du vergeblich: Das steht nicht in der Tabelle.",
        "This is not in the table."),
    "ZeroDivisionError": ("Hier wird durch 0 geteilt.",
        "This divides by 0."),
    "RecursionError": ("Die Funktion ruft sich endlos selbst auf.",
        "The function keeps calling itself forever."),
    "UnboundLocalError": ("Die Funktion verändert eine Variable von außen. Schreib in ihre erste Zeile global und den Namen.",
        "The function changes a variable from outside. Write global and the name in its first line."),
}

SCRIPT_DIR = ""
_out = None
_out_lock = threading.Lock()
_queues = {}
_results = {}
_local = threading.local()


def _is_player_file(filename):
    return os.path.normcase(filename).startswith(os.path.normcase(SCRIPT_DIR) + os.sep)


def _player_frame(frame):
    while frame is not None and not _is_player_file(frame.f_code.co_filename):
        frame = frame.f_back
    return frame


def _send(message):
    drone = getattr(_local, "id", None)
    if drone is None:
        raise GameError(tr("Spielfunktionen gehen nicht in eigenen Threads. Nutze launch().",
                           "Game functions don't work in your own threads. Use launch()."))
    message["d"] = drone
    data = json.dumps(message).encode() + b"\n"
    with _out_lock:
        _out.write(data)
        _out.flush()


def _exchange(message):
    _send(message)
    return _queues[_local.id].get()


def _request(op, *args):
    frame = _player_frame(sys._getframe(1))
    message = {"op": op, "a": args}
    if frame is not None:
        message["f"] = os.path.basename(frame.f_code.co_filename)
        message["l"] = frame.f_lineno
    _tell(message, op not in SENSORS)
    reply = _exchange(message)
    if _local.id == 0:
        _seen["then"] = _copy(frame) if reply.get("slow") and frame is not None else None
    if reply.get("step"):
        _start_tracing(frame)
    if "err" in reply:
        raise GameError(reply["err"])
    return reply.get("v")


# ------------------------------------------------------------- Einzelschritt
def _start_tracing(frame=None):
    while frame is not None:
        if _is_player_file(frame.f_code.co_filename):
            frame.f_trace = _trace
        frame = frame.f_back
    sys.settrace(_trace)


def _variables(names):
    result = {}
    for name, value in list(names.items()):
        if name.startswith("__") or callable(value) or type(value).__name__ == "module":
            continue
        if not isinstance(value, _Text):
            try:
                value = repr(value)
            except Exception:
                value = "?"
        result[name] = value if len(value) <= 90 else value[:87] + "..."
    return result


class _Text(str):
    """Eine Variable, die schon als Text aufgeschrieben ist."""


_seen = {"then": None}   # die Variablen, als der laufende Befehl begann


def _plain(value, depth=0):
    """Lässt sich der Wert aufschreiben, ohne dass dabei Code des Spielers läuft?"""
    if value is None or type(value) in (int, float, str, bool, Direction, Item, Thing, Upgrade):
        return True
    if type(value) not in (list, tuple, set, dict) or depth > 3 or len(value) > 200:
        return False
    return all(_plain(part, depth + 1) for part in (value.items() if type(value) is dict else value))


def _copy(frame):
    """Hält die Variablen fest. Das Programm rechnet nach einem Befehl gleich weiter, auch wenn die Drohne noch damit beschäftigt ist."""
    result = {}
    for name, value in list(frame.f_locals.items()):
        try:   # Zahlen und Texte ändern sich nicht mehr, Listen und Tabellen schon
            result[name] = _Text(repr(value)) if type(value) in (list, tuple, set, dict) and _plain(value) else value
        except Exception:
            result[name] = value
    return result


def _look(current):
    """Der Spieler hat angehalten, während das Programm auf das Spiel wartet."""
    then = _seen["then"]
    if current or then is None:
        frame = _player_frame(sys._current_frames().get(threading.main_thread().ident))
        then = frame.f_locals if frame is not None else {}
    with _out_lock:
        _out.write(json.dumps({"op": "vars", "vars": _variables(then)}).encode() + b"\n")
        _out.flush()


def _trace(frame, event, arg):
    if not _is_player_file(frame.f_code.co_filename):
        return None
    if event == "line" and not _pause(frame):
        sys.settrace(None)
        if frame.f_lineno in _targets.get(frame.f_code, ()):
            _stops["passed"] = frame.f_code, frame.f_lineno   # sonst hielte ein Haltepunkt in dieser Zeile gleich noch einmal an
        return None
    return _trace


def _pause(frame):
    """Hält vor dieser Zeile an. Gibt zurück, ob es danach im Einzelschritt weitergeht."""
    message = {"op": "line", "a": [], "l": frame.f_lineno,
               "f": os.path.basename(frame.f_code.co_filename), "vars": _variables(frame.f_locals),
               "b": frame.f_lineno in _targets.get(frame.f_code, ())}
    _tell(message, True)
    return bool(_exchange(message).get("step"))


# -------------------------------------------------------------- Haltepunkte
# Python meldet nur die Zeilen, die in _targets stehen. Der Rest des Programms läuft ungebremst weiter.
_stops = {"wanted": {}, "passed": None, "on": False, "halt": False}   # halt: vor der nächsten Zeile anhalten, egal welcher
_codes = {}      # Skript -> alle Codestücke darin
_targets = {}    # Codestück -> Zeilen, vor denen angehalten wird


def _pieces(code):
    yield code
    for part in code.co_consts:
        if isinstance(part, type(code)):
            yield from _pieces(part)


def _set_stops(wanted=None):
    """wanted: {Skript: [Zeile, ...]}. In Zeilen ohne Befehl, zum Beispiel else, gilt die nächste mit einem."""
    if wanted is not None:
        _stops["wanted"] = wanted
    if not _stops["on"]:
        if not any(_stops["wanted"].values()) and not _stops["halt"]:
            return
        sys.monitoring.use_tool_id(sys.monitoring.DEBUGGER_ID, "While Submerged")
        sys.monitoring.register_callback(sys.monitoring.DEBUGGER_ID, sys.monitoring.events.LINE, _at_line)
        sys.monitoring.register_callback(sys.monitoring.DEBUGGER_ID, sys.monitoring.events.JUMP, _at_jump)
        _stops["on"] = True
    line_event, both = sys.monitoring.events.LINE, sys.monitoring.events.LINE | sys.monitoring.events.JUMP
    for file, codes in list(_codes.items()):
        lines = {code: {line for _, _, line in code.co_lines() if line} for code in codes}
        known = sorted(set().union(*lines.values()))
        targets = {next((n for n in known if n >= line), None) for line in _stops["wanted"].get(file, ())}
        for code in codes:
            _targets[code] = lines[code] & targets
            sys.monitoring.set_local_events(sys.monitoring.DEBUGGER_ID, code, both if _stops["halt"] else line_event if _targets[code] else 0)
    sys.monitoring.restart_events()


def _at_jump(code, start, end):
    """Eine Schleife, die in einer einzigen Zeile steht, meldet sonst keine neue Zeile."""
    if _stops["halt"] and getattr(_local, "id", None) == 0:
        _at_line(code, sys._getframe(1).f_lineno, 2)


def _at_line(code, line, depth=1):
    halt = _stops["halt"] and getattr(_local, "id", None) == 0
    if halt:
        _stops["halt"] = False
        _set_stops()
    elif line not in _targets.get(code, ()):
        return None if _stops["halt"] else sys.monitoring.DISABLE
    passed, _stops["passed"] = _stops["passed"], None
    # Andere Drohnen halten nicht an, und im Einzelschritt hält das Programm ohnehin vor jeder Zeile
    if getattr(_local, "id", None) == 0 and sys.gettrace() is None and (halt or passed != (code, line)):
        frame = sys._getframe(depth)
        if _pause(frame):
            _start_tracing(frame)


# ---------------------------------------------------- Antworten von if und while
# Neben jeder Frage zeigt das Spiel später, wie sie ausging und warum. Dafür merkt sich das Programm beim Rechnen die
# Zwischenergebnisse in versteckten Variablen (__ask0_1__). Das kostet fast nichts, auch nicht in schnellen Schleifen,
# und es kommt kein Aufruf dazu, der in einer Fehlermeldung oder im Einzelschritt auftauchen würde.
SENSORS = {"can_collect", "look", "count", "measure", "get_x", "get_y", "get_size", "get_time", "get_level", "get_cost",
           "get_price", "get_recipe", "get_event", "print"}   # so kurz, dass sich eine Meldung dafür nicht lohnt
_questions = []      # siehe _Marker.ask
_loops = []          # (Variablen, Name des Zählers, Rang)
_told = {"at": 0.0, "answers": None, "passes": 0, "quiet": False, "wrote": False}


class _Marker:
    """Baut die versteckten Variablen in ein Skript ein. space: die Variablen des Skripts."""

    def __init__(self, source, path, space):
        import ast
        self.ast, self.source, self.space = ast, source, space
        self.file, self.questions, self.loops = os.path.basename(path), [], []
        self.tree = ast.parse(source, path)
        # Variablen, die das Programm mit Klammern benutzt oder weitergibt: Da steckt mit Absicht ein Befehl drin
        calls = [node for node in ast.walk(self.tree) if isinstance(node, ast.Call)]
        self.used = {part.id for call in calls for part in (call.func, *call.args) if isinstance(part, ast.Name)}
        for node in self.tree.body:
            self.visit(node, [], False, False, True)

    def visit(self, node, names, again, inside, top):
        """names: versteckte Variablen dieser Funktion. again: Der Code läuft mehrmals. inside: in einer Schleife. top: in keiner Funktion"""
        ast = self.ast
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            own, function = [], not isinstance(node, ast.ClassDef)
            for child in list(node.body):
                self.visit(child, own, again or function, inside and not function, top and not function)
            if own:
                place = int(ast.get_docstring(node, clean=False) is not None)
                node.body.insert(place, ast.copy_location(ast.Global(own), node.body[0]))
            return
        loop, constant = isinstance(node, (ast.While, ast.For, ast.AsyncFor)), None
        if isinstance(node, (ast.If, ast.While)):
            constant = isinstance(node.test, ast.Constant)
            if not constant:
                node.test = self.ask(node, names, again)
        for child in [n for n in ast.iter_child_nodes(node) if isinstance(n, (ast.stmt, ast.excepthandler, ast.match_case))]:
            self.visit(child, names, again or loop, inside or loop, top)
        if isinstance(node, ast.While) and not inside:   # zählt, wie oft die äußere Schleife von vorn beginnt
            name = f"__pass{len(self.loops)}__"
            self.space[name] = 0
            names.append(name)
            self.loops.append((self.space, name, 2 * bool(constant and node.test.value) + top))
            step = ast.AugAssign(ast.Name(name, ast.Store()), ast.Add(), ast.Constant(1))
            node.body.insert(0, ast.fix_missing_locations(ast.copy_location(step, node.body[0])))

    def ask(self, node, names, again):
        ast, test, number = self.ast, node.test, len(self.questions)

        def keep(value, answer=False):
            name = f"__ask{number}_{len(kept)}__"
            kept.append(name)
            self.space[name] = None
            if answer:   # nur Ja oder Nein aufheben: Eine Liste kann später anders aussehen
                value = ast.UnaryOp(ast.Not(), ast.UnaryOp(ast.Not(), value))
            return name, ast.NamedExpr(ast.Name(name, ast.Store()), value)

        def varies(value):
            """Lohnt es sich, den Wert zu zeigen? 20, Item.ORE oder North sagen schon selbst, was sie sind."""
            if isinstance(value, ast.UnaryOp):
                value = value.operand
            if isinstance(value, ast.Attribute):
                value = value.value
            return not isinstance(value, ast.Constant) and not (isinstance(value, ast.Name) and value.id in API)

        def write(value):
            text = " ".join((ast.get_source_segment(self.source, value) or ast.unparse(value)).split())
            return text if len(text) <= 60 else text[:57] + "..."

        def bare(value):
            """Merkt sich einen Namen ohne Klammern: Steckt ein Befehl darin, wurden sie wohl vergessen."""
            if not isinstance(value, (ast.Name, ast.Attribute)):
                return value
            name, new = keep(value)
            word = value.id if isinstance(value, ast.Name) else value.attr
            forgotten.append((name, word, isinstance(value, ast.Name) and word not in self.used))
            return new

        kept, parts, forgotten = [], [], []
        several = isinstance(test, ast.BoolOp)
        for index, part in enumerate(test.values if several else [test]):
            turned = isinstance(part, ast.UnaryOp) and isinstance(part.op, ast.Not)
            core, values = part.operand if turned else part, []
            text = write(core)
            if isinstance(core, ast.Compare) and len(core.ops) == 1:
                for owner, key, value in ((core, "left", core.left), (core.comparators, 0, core.comparators[0])):
                    if varies(value):
                        name, new = keep(bare(value))
                        values.append((write(value), name))
                    else:
                        new = bare(value) if isinstance(value, ast.Name) and isinstance(API[value.id], types.FunctionType) else None
                    if new is not None:
                        if key:
                            setattr(owner, key, new)
                        else:
                            owner[0] = new
            elif not isinstance(core, (ast.BoolOp, ast.Compare)):
                shows = varies(core)
                core = bare(core)
                if shows:
                    name, core = keep(core)
                    values.append((None, name))
            name, core = keep(core, True)
            parts.append((text, name, turned, values))
            core = ast.UnaryOp(ast.Not(), core) if turned else core
            if several:
                test.values[index] = core
            else:
                test = core
        name, test = keep(test, True)
        names.extend(kept)
        kind = type(test.value.operand.operand.op).__name__ if several else None
        inside = [n.func.id for part in getattr(node, "body", ()) for n in ast.walk(part) if isinstance(n, ast.Call) and isinstance(n.func, ast.Name)]
        harvested = isinstance(node, ast.If) and "collect" in inside and any("can_collect()" in text for text, *_ in parts)
        self.questions.append((self.space, self.file, node.lineno, kind, name, parts, again, forgotten, harvested))
        return ast.fix_missing_locations(ast.copy_location(test, node.test))


def _prepare(source, path, space):
    """Übersetzt ein Skript des Spielers. Echte Fehlermeldungen kommen dabei immer vom unveränderten Text."""
    code = _translate(source, path, space)
    _codes[os.path.basename(path)] = list(_pieces(code))
    _set_stops()
    return code


def _translate(source, path, space):
    code = compile(source, path, "exec")
    if os.environ.get("WHILE_SUBMERGED_TRIAL"):
        return code
    try:
        import warnings
        with warnings.catch_warnings():   # die gab es eben schon
            warnings.simplefilter("ignore")
            marker = _Marker(source, path, space)
            code = compile(marker.tree, path, "exec")
    except Exception:   # dann eben ohne Notizen
        return code
    _questions.extend(marker.questions)
    _loops.extend(marker.loops)
    return code


def _watch_imports():
    """Auch in importierten Skripten des Spielers auf die Fragen achten."""
    from importlib import machinery, util

    class Loader(machinery.SourceFileLoader):
        def exec_module(self, module):
            source = util.decode_source(self.get_data(self.path))
            exec(_prepare(source, self.path, module.__dict__), module.__dict__)

    def hook(path):
        if os.path.normcase(os.path.abspath(path)) != os.path.normcase(SCRIPT_DIR):
            raise ImportError
        return machinery.FileFinder(path, (machinery.ExtensionFileLoader, machinery.EXTENSION_SUFFIXES), (Loader, machinery.SOURCE_SUFFIXES))

    sys.path_hooks.insert(0, hook)
    sys.path_importer_cache.clear()


def _yes(answer):
    return tr("Ja", "Yes") if answer else tr("Nein", "No")


def _value(value):
    """Nur einfache Werte lassen sich kurz zeigen. Sonst None."""
    if isinstance(value, float):
        value = round(value, 2)
    if value is None or isinstance(value, (int, float, str, enum.Enum)):
        text = repr(value)
        return text if len(text) <= 24 else text[:21] + "..."
    return None


def _reason(space, kind, answer, parts):
    """Der Teil der Frage, der sie entschieden hat."""
    was = tr("war", "was")
    if kind is None:
        text, name, turned, values = parts[0]
        shown = [(label or text, space[key]) for label, key in values]
        return ", ".join(f"{label} {was} {_yes(value) if isinstance(value, bool) else _value(value)}" for label, value in shown
                         if _value(value) is not None and (turned or not isinstance(value, bool) or label != text))
    if kind == "And" and answer:
        return ""
    found = []
    for text, name, turned, values in parts:
        decided = (space[name] != turned) == (kind == "Or")
        if decided or kind == "Or":
            details = [_value(space[key]) for label, key in values if label or not isinstance(space[key], bool)]
            found.append(f"{text} {was} {_yes(space[name])}" + (f" ({', '.join(details)})" if details and None not in details else ""))
        if decided:
            break
    return ", ".join(found[-1:] if answer else found)


def _forgotten(space, names):
    """Der Befehl, bei dem in dieser Frage die Klammern fehlen, oder None. Ein Befehl ohne Klammern zählt in Python immer als Ja."""
    for key, word, stored in names:
        value = space.get(key)
        if isinstance(value, (types.FunctionType, types.BuiltinFunctionType, types.MethodType)) and (value.__name__ == word or stored):
            return value.__name__ if value.__name__.isidentifier() else word
    return None


def _answers():
    """Wie jede Frage zuletzt ausging: [[Datei, Zeile, Ja?, Begründung, lief mehrmals?], ...]. Ja? ist None, wenn Klammern fehlen: Dann sagt die Antwort nichts aus."""
    alone, result = len(_queues) == 1, []   # mehrere Drohnen mischen ihre Zwischenergebnisse
    for space, file, line, kind, name, parts, again, forgotten, harvested in _questions:
        answer = space.get(name)
        if answer is not None:
            command = _forgotten(space, forgotten)
            if command:
                result.append([file, line, None, tr(f"die Klammern fehlen: {command}()", f"the brackets are missing: {command}()"), again])
                continue
            try:
                reason = _reason(space, kind, answer, parts) if alone else ""
                if alone and answer and harvested and not reason:   # Inzwischen ist das Feld leer, und das Ja sähe falsch aus
                    reason = tr("das war vor dem Einsammeln", "that was before collecting")
            except Exception:   # zum Beispiel ein eigenes __repr__, das nicht klappt
                reason = ""
            result.append([file, line, answer, reason, again])
    return result


def _tell(message, important):
    """Hängt an eine Nachricht an, was sich bei den Fragen und Schleifen getan hat."""
    if _told["quiet"]:
        return
    if _told["passes"] < 2 and _loops:
        # Am ehesten ist „while True“ die Hauptschleife, sonst irgendein while. Außerhalb von Funktionen geht vor
        started = [(rank, space.get(name) or 0) for space, name, rank in _loops]
        best = max(rank for rank, _ in started)
        passes = max(count for rank, count in started if rank == best)
        if passes != _told["passes"]:
            message["p"] = _told["passes"] = passes
    now = time.monotonic()
    if _questions and (important or now - _told["at"] > 0.25):
        answers, _told["at"] = _answers(), now
        if answers != _told["answers"]:
            message["q"] = _told["answers"] = answers


# ------------------------------------------------------------ Spielfunktionen
def _check(value, kind, func):
    if not isinstance(value, kind):
        examples = ", ".join(map(str, list(kind)[:2]))
        raise TypeError(tr(f"{func}() erwartet z. B. {examples}, nicht {value!r}",
                           f"{func}() expects something like {examples}, not {value!r}"))
    return value


def move(direction):
    return _request("move", _check(direction, Direction, "move").name)


def build(thing):
    return _request("build", _check(thing, Thing, "build").value)


def look():
    return Thing(_request("look"))


def wait(seconds=1):
    if isinstance(seconds, bool) or not isinstance(seconds, (int, float)):
        raise TypeError(tr("wait() erwartet eine Zahl", "wait() expects a number"))
    if not 0 <= seconds <= 3600:
        raise ValueError(tr("wait() erwartet 0 bis 3600 Sekunden", "wait() expects 0 to 3600 seconds"))
    _request("wait", max(0.02, seconds))


def receive():
    signal = _request("receive")
    return None if signal is None else tuple(signal)


def get_event():
    event = _request("get_event")
    if event is None:
        return None
    kind, data = event
    return kind, tuple(data) if isinstance(data, list) else Item(data)


def send(answer):
    try:
        json.dumps(answer)
    except (TypeError, ValueError):
        kind = type(answer).__name__
        raise TypeError(tr(f"send() kann {kind} nicht senden. Erlaubt: int, str, bool, list",
                           f"send() can't send {kind}. Allowed: int, str, bool, list")) from None
    return _request("send", answer)


def count(item):
    return _request("count", _check(item, Item, "count").value)


def swap(direction):
    return _request("swap", _check(direction, Direction, "swap").name)


def _amount(value, func):
    if isinstance(value, bool) or not isinstance(value, int):
        raise TypeError(tr(f"{func}() erwartet als Menge eine ganze Zahl, nicht {value!r}",
                           f"{func}() expects a whole number as amount, not {value!r}"))
    if value < 0:
        raise ValueError(tr("Die Menge darf nicht negativ sein", "The amount can't be negative"))
    return value


def get_price(item):
    return _request("get_price", _check(item, Item, "get_price").value)


def sell(item, amount=1):
    return _request("sell", _check(item, Item, "sell").value, _amount(amount, "sell"))


def get_recipe(item):
    recipe = _request("get_recipe", _check(item, Item, "get_recipe").value)
    return None if recipe is None else {Item(k): v for k, v in recipe.items()}


def craft(item, amount=1):
    _check(item, Item, "craft")
    if _amount(amount, "craft") == 0:
        return True
    return _request("craft", item.value, amount)


def get_level(upgrade):
    return _request("get_level", _check(upgrade, Upgrade, "get_level").value)


def get_cost(what):
    if not isinstance(what, (Upgrade, Thing)):
        raise TypeError(tr("get_cost() erwartet ein Thing oder ein Upgrade",
                           "get_cost() expects a Thing or an Upgrade"))
    cost = _request("get_cost", type(what).__name__.lower(), what.value)
    return None if cost is None else {Item(k): v for k, v in cost.items()}


def unlock(upgrade):
    return _request("unlock", _check(upgrade, Upgrade, "unlock").value)


def launch(function, *args):
    if not callable(function):
        raise TypeError(tr("launch() erwartet eine Funktion ohne Klammern, z. B. launch(tour)",
                           "launch() expects a function without brackets, e.g. launch(tour)"))
    drone = _request("launch")
    if drone is not None:
        _queues[drone] = queue.SimpleQueue()
        threading.Thread(target=_run_drone, args=(drone, lambda: function(*args))).start()
    return drone


def wait_for(drone):
    if isinstance(drone, bool) or not isinstance(drone, int):
        raise TypeError(tr("wait_for() erwartet die Nummer, die launch() zurückgegeben hat",
                           "wait_for() expects the number that launch() returned"))
    _request("wait_for", drone)
    return _results.get(drone)


def _simple(op):
    def function():
        return _request(op)
    function.__name__ = function.__qualname__ = op
    return function


API = {f.__name__: f for f in (move, build, look, wait, receive, send, count, get_level,
                               get_cost, unlock, launch, wait_for, swap, get_price, sell,
                               get_recipe, craft, get_event)}
API.update({n: _simple(n) for n in ("collect", "can_collect", "remove", "measure", "tune", "sonar",
                                    "salvage", "get_x", "get_y", "get_size", "get_time")})
API.update({d.name: d for d in Direction})
API.update(Direction=Direction, Item=Item, Thing=Thing, Upgrade=Upgrade, GameError=GameError)


# ----------------------------------------------------------------- Ausführung
class _Writer:
    encoding = "utf-8"

    def __init__(self, kind):
        self.kind = kind

    def write(self, text):
        text = str(text)
        buffers = _local.__dict__.setdefault("buffers", {})
        *lines, rest = (buffers.get(self.kind, "") + text).split("\n")
        buffers[self.kind] = rest
        if lines:
            _request("print", "\n".join(lines)[:5000], self.kind)
        return len(text)

    def finish(self):
        if _local.__dict__.get("buffers", {}).get(self.kind):
            self.write("\n")

    def flush(self):
        pass

    def isatty(self):
        return False


def _describe(error):
    info = {"type": type(error).__name__, "msg": str(error), "file": None, "line": None}
    if isinstance(error, SyntaxError) and error.filename and _is_player_file(error.filename):
        info.update(msg=error.msg, file=os.path.basename(error.filename), line=error.lineno)
    else:
        frames = [f for f in traceback.extract_tb(error.__traceback__)
                  if _is_player_file(f.filename)]
        if frames:
            info.update(file=os.path.basename(frames[-1].filename), line=frames[-1].lineno)
            info["calls"] = [[os.path.basename(f.filename), f.lineno, f.name]
                             for f in frames[:-1][-4:]]
    info["hint"] = tr(*HINTS.get(info["type"], ("", "")))
    if "NoneType" in info["msg"]:
        info["hint"] = tr("None heißt: Hier ist gerade nichts. Zum Beispiel ist noch kein Signal da, oder unter der Drohne steht keine Funkboje. Der Knopf „Hilfe“ sieht für dich nach.",
                          "None means: there is nothing here right now. For example no signal has arrived yet, or there is no radio buoy below the drone. The “Help” button checks for you.")
    return info


def _run_drone(drone, function):
    _local.id = drone
    error = None
    try:
        _results[drone] = function()
    except SystemExit:
        pass
    except BaseException as e:
        sys.settrace(None)
        error = _describe(e)
    sys.settrace(None)
    sys.stdout.finish()
    sys.stderr.finish()
    message = {"op": "finish", "a": [error]}
    if _told["wrote"]:
        message["w"] = True
    _tell(message, True)
    _send(message)


def _read_replies(stream):
    for line in stream:
        reply = json.loads(line)
        if "stops" in reply:
            _set_stops(reply["stops"])
            continue
        if "look" in reply:
            _look(reply["look"])
            continue
        if "halt" in reply:
            _stops["halt"] = True
            _set_stops()
            continue
        _queues[reply["d"]].put(reply)
    os._exit(0)  # Das Spiel wurde beendet


def _input(prompt=""):
    """Fragt im Spiel nach. Solange niemand antwortet, steht die Spielzeit still."""
    sys.stdout.finish()
    return _request("input", str(prompt)[:500])


def _open(file, mode="r", buffering=-1, encoding=None, *args, **options):
    """Wie open(), aber Umlaute überleben auch unter Windows."""
    if encoding is None and "b" not in mode:
        encoding = "utf-8"
    if set(mode) & set("wax+"):
        _told["wrote"] = True   # auch das ist ein Ergebnis, siehe coach.why_nothing
    return io.open(file, mode, buffering, encoding, *args, **options)


def _bench(cases, names):
    """Probiert die Befehle des Spielers aus. cases: ["doppelt(4) -> 8", "t = Tank(5); t.level -> 0", ...]"""
    results = []
    for case in cases:
        call, wanted = case.split(" -> ")
        *before, last = call.split("; ")
        if re.search(r"(?<![\w.])(\w+)\(", call)[1] not in names:
            results.append([call, wanted, None, False])
            continue
        if not results:
            _request("bench", None)   # Überschrift, bevor der Befehl selbst etwas anzeigt
            _told["quiet"] = True     # ab jetzt fragt das Spiel und nicht mehr der Spieler
        expected = eval(wanted)
        space = dict(names)   # Hilfsnamen des Prüfstands gehen den Spieler nichts an
        try:
            exec(compile("\n".join(before), "<test>", "exec"), space)
            value = eval(compile(last, "<test>", "eval"), space)
        except Exception as e:
            if any(_is_player_file(f.filename) for f in traceback.extract_tb(e.__traceback__)):
                print(tr(f"Dieser Aufruf ging schief: {call}", f"This call went wrong: {call}"))
                raise
            results.append([call, wanted, f"{type(e).__name__}: {e}", False])
            continue
        # True == 1 soll nicht als richtig durchgehen
        right = isinstance(value, bool) == isinstance(expected, bool) and value == expected
        results.append([call, wanted, repr(value)[:120], bool(right)])
    _request("bench", results)


def main():
    global SCRIPT_DIR, ENGLISH, _out
    SCRIPT_DIR = os.path.abspath(sys.argv[1])
    path = os.path.join(SCRIPT_DIR, sys.argv[2])
    step = sys.argv[3] == "1"
    ENGLISH = sys.argv[4] == "en"
    bench = json.loads(sys.argv[5]) if len(sys.argv) > 5 else None
    _stops["wanted"] = json.loads(os.environ.pop("WHILE_SUBMERGED_STOPS", "{}"))

    # Die Pipes gehören dem Spielprotokoll, der Spielercode bekommt sie nicht zu sehen
    _out = os.fdopen(os.dup(1), "wb")
    replies = os.fdopen(os.dup(0), "rb")
    null = os.open(os.devnull, os.O_RDWR)
    os.dup2(null, 0)
    os.dup2(null, 1)
    sys.stdout, sys.stderr = _Writer("out"), _Writer("err")
    _queues[0] = queue.SimpleQueue()
    threading.Thread(target=_read_replies, args=(replies,), daemon=True).start()

    builtins.input, builtins.open = _input, _open
    for name, value in API.items():
        setattr(builtins, name, value)  # auch in importierten Skripten verfügbar
    if getattr(sys, "frozen", False):   # in der App liegt auf Platz 0 die Python-Bibliothek
        import _sitebuiltins
        sys.path.insert(0, SCRIPT_DIR)
        sys.dont_write_bytecode = True
        # Das gibt es in jedem normalen Python, beim Packen geht es verloren
        for name in ("exit", "quit"):
            setattr(builtins, name, _sitebuiltins.Quitter(name, "Ctrl+Z"))
        builtins.help = _sitebuiltins._Helper()
        # Für multiprocessing: packaging/app.py verhält sich dort wie python.exe
        del sys.frozen
        if "multiprocessing.spawn" in sys.modules:
            sys.modules["multiprocessing.spawn"].WINEXE = False
    else:
        sys.path[0] = SCRIPT_DIR
    if not os.environ.get("WHILE_SUBMERGED_TRIAL"):
        _watch_imports()
    sys.argv = [path]
    module = type(sys)("__main__")
    module.__file__ = path
    sys.modules["__main__"] = module

    def run_script():
        for attempt in range(20):
            try:
                with open(path, encoding="utf-8-sig") as f:
                    source = f.read()
                break
            except PermissionError:   # kurz gesperrt, z. B. durch einen Virenscanner
                if attempt == 19:
                    raise
                threading.Event().wait(0.05)
        if os.environ.get("WHILE_SUBMERGED_TRIAL"):
            _request("begin")   # ab jetzt liegt Stille am Programm und nicht mehr am langsamen Rechner
        code = _prepare(source, path, module.__dict__)
        if step:
            _start_tracing()
        exec(code, module.__dict__)
        if bench is not None:
            _bench(bench, module.__dict__)

    _run_drone(0, run_script)


if __name__ == "__main__":
    main()
