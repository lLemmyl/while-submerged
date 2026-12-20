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
import traceback


class GameError(Exception):
    """Wird ausgelöst, wenn eine Spielfunktion nicht erlaubt ist."""


def _enum(name, values):
    return enum.Enum(name, {v.upper(): v for v in values.split()})


Direction = enum.Enum("Direction", "North East South West")
Item = _enum("Item", "nodule ore crystal data relic pearl coin alloy glass circuit engine module")
Thing = _enum("Thing", "nodule drill crystal beacon mussel")
Upgrade = _enum("Upgrade", "drive speed size nodules drills crystals beacons sonar fleet "
                "surface growth cooling tuner mussels market workshop station")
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
    reply = _exchange(message)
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


def _variables(frame):
    result = {}
    for name, value in list(frame.f_locals.items()):
        if name.startswith("__") or callable(value) or type(value).__name__ == "module":
            continue
        try:
            text = repr(value)
        except Exception:
            text = "?"
        result[name] = text if len(text) <= 90 else text[:87] + "..."
    return result


def _trace(frame, event, arg):
    if not _is_player_file(frame.f_code.co_filename):
        return None
    if event == "line":
        reply = _exchange({"op": "line", "a": [], "l": frame.f_lineno,
                           "f": os.path.basename(frame.f_code.co_filename),
                           "vars": _variables(frame)})
        if not reply.get("step"):
            sys.settrace(None)
            return None
    return _trace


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
                               get_recipe, craft)}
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
    _send({"op": "finish", "a": [error]})


def _read_replies(stream):
    for line in stream:
        reply = json.loads(line)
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
        code = compile(source, path, "exec")
        if step:
            _start_tracing()
        exec(code, module.__dict__)
        if bench is not None:
            _bench(bench, module.__dict__)

    _run_drone(0, run_script)


if __name__ == "__main__":
    main()
