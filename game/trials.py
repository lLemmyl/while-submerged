"""Probelauf: Tut das Programm wirklich, was die Mission verlangt?

Das Programm läuft unsichtbar auf eigenen Testfeldern, in einer Kopie der Skripte und ohne Wartezeiten. Dabei wird
mitgeschrieben, was die Drohne tut und was das Programm anzeigt. CHECKS beurteilt das für jede Mission. Die Farm des
Spielers bleibt unberührt. Vorher muss schon alles im Code stehen, was Mission.missing verlangt.
"""
import ast
import os
import re
import shutil
import tempfile
import threading
import time
from collections import Counter

from . import balance as B
from . import desktop, practice, puzzles
from .engine import Session
from .lang import pick, tr
from .practice import ripen
from .world import Cell

LETTERS = {"North": "N", "East": "E", "South": "S", "West": "W"}
START, SILENT, LONGEST = 60.0, 8.0, 40.0   # Höchstens so viele Sekunden: bis zum ersten Befehl, ohne neuen Befehl, insgesamt
NAP = 12.0         # Kommt so lange gar kein Lebenszeichen, wird neu gestartet: Manchmal hält etwa ein Virenscanner ein Programm schon beim Start fest
PAUSE = 1.5        # so lange muss der Code unverändert sein: Wer noch tippt, ist noch nicht fertig
CHECKS = {}        # Schlüssel der Mission -> Check


class Unmet(Exception):
    """Eine Forderung der Aufgabe ist noch nicht erfüllt."""


def want(okay, german, english):
    if not okay:
        raise Unmet(tr(german, english))


class Run:
    """Was bei einem Probelauf passiert ist."""

    def __init__(self, session, world, folder):
        self.world, self.error, self.tested = world, session.error, session.tested
        self.events = session.trace
        for index, event in enumerate(self.events):
            if event["op"] == "bench":   # danach probiert das Spiel etwas aus, nicht der Spieler
                self.events = self.events[:index]
                break
        self.ended = any(e["op"] == "finish" and e["drone"] == 0 for e in session.trace)
        self.lines = [line for e in self.events if e["op"] == "print" for line in e["args"][0].split("\n") if line.strip()]
        self.text = "\n".join(self.lines)
        self.files = {}
        for name in os.listdir(folder):
            if not name.endswith(".py") and os.path.isfile(os.path.join(folder, name)):
                with open(os.path.join(folder, name), encoding="utf-8", errors="replace") as f:
                    self.files[name] = f.read()

    def lines_after(self, op):
        """Was das Programm anzeigt, nachdem dieser Befehl zum ersten Mal dran war."""
        start = next((i for i, e in enumerate(self.events) if e["op"] == op), len(self.events))
        return [line for e in self.events[start:] if e["op"] == "print" for line in e["args"][0].split("\n") if line.strip()]

    def all(self, *ops, drone=0):
        return [e for e in self.events if e["op"] in ops and e["drone"] == drone]

    def values(self, op):
        return [e["value"] for e in self.all(op)]

    def path(self, drone=0):
        """Fahrten und Sammeln als Text, etwa NcNcEc. Was am Rand scheitert, fehlt."""
        return "".join("c" if e["op"] == "collect" else LETTERS[e["args"][0]] for e in self.all("collect", "move", drone=drone)
                       if e["op"] == "collect" or e["value"])

    def rhythm(self):
        """Sammeln und Warten der Reihe nach, etwa ['c', 4, 'c']. Wartezeiten hintereinander zählen zusammen."""
        result = []
        for e in self.all("collect", "wait"):
            if e["op"] == "collect":
                result.append("c")
            elif result and result[-1] != "c":
                result[-1] = tidy(result[-1] + e["args"][0])
            else:
                result.append(tidy(e["args"][0]))
        return result

    def waits(self, start=0.0, end=float("inf")):
        return tidy(sum(e["args"][0] for e in self.all("wait") if start <= e["time"] < end))

    def shows(self, value):
        return any(shown_in(line, value) for line in self.lines)

    def gained(self, item):
        return [e for e in self.events if e["gain"].get(item)]

    def tiles(self, drone=0):
        return {(e["x"], e["y"]) for e in self.all("collect", drone=drone)}

    @property
    def spot(self):
        drone = self.world.drones[0]
        return drone.x, drone.y


def tidy(number):
    return int(round(number)) if abs(number - round(number)) < 1e-6 else round(number, 6)


def shown_in(line, value):
    text = re.escape(str(value))
    return bool(re.search(rf"(?<![\w.-]){text}(?!\w|[.,]\d)" if str(value)[:1].isalnum() else text, line))


class Source:
    """Feste Werte und eigene Befehle aus dem Programmtext."""

    def __init__(self, sources):
        self.nodes = [n for text in sources.values() for n in ast.walk(ast.parse(text))]

    def literals(self, kind):
        nodes = {str: ast.Constant, list: (ast.List, ast.Tuple), dict: ast.Dict}[kind]
        result = []
        for node in self.nodes:
            if isinstance(node, nodes):
                try:
                    value = ast.literal_eval(node)
                except (ValueError, TypeError, SyntaxError):
                    continue
                if isinstance(value, (list, tuple) if kind is list else kind):
                    result.append(list(value) if kind is list else value)
        return result

    def names(self):
        """Alle Namen, auch mitgebrachte wie in „from string import ascii_lowercase“ und string.ascii_lowercase"""
        return {name for n in self.nodes for name in (getattr(n, "id", None), getattr(n, "attr", None)) if name}

    def numbers(self, least):
        return [v for v in self.literals(list) if len(v) >= least and all(type(n) in (int, float) for n in v)]

    def words(self, least):
        return [v for v in self.literals(list) if len(v) >= least and all(type(n) is str for n in v)]

    def rounds(self):
        """Wie viele Runden die Schleifen mit range() drehen, soweit es feste Zahlen sind."""
        result = []
        for n in self.nodes:
            if isinstance(n, ast.Call) and getattr(n.func, "id", None) == "range":
                try:
                    result.append(len(range(*[ast.literal_eval(a) for a in n.args])))
                except (ValueError, TypeError):
                    pass
        return result


def command(sources, answers):
    """Fälle für den Prüfstand: der zuletzt geschriebene eigene Befehl mit einer Angabe, der etwas zurückgibt."""
    found = [n for n in Source(sources).nodes if isinstance(n, ast.FunctionDef)
             and len(n.args.args) - len(n.args.defaults) <= 1 <= len(n.args.args)
             and any(isinstance(x, ast.Return) and x.value is not None for x in ast.walk(n))]
    return [f"{found[-1].name}({value}) -> {answer}" for value, answer in answers.items()] if found else None


class Check:
    def __init__(self, judge, scenes=(None,), limit=60, cases=None, answers=("21",) * 40, files=None, starts=1, either=False):
        """scenes: Testfelder, None = wie im Spiel. limit: Spielzeit. starts: so oft nacheinander im selben Ordner.
        answers: was auf input() geantwortet wird, oder eine Funktion dafür (Nummer des Testfelds).
        either: Nicht jedes Testfeld muss zum Programm passen, auch ein Fehler darauf ist erst einmal erlaubt."""
        self.judge, self.scenes, self.limit, self.cases = judge, scenes, limit, cases
        self.answers, self.files, self.starts, self.either = answers, files or {}, starts, either


def check(*keys, **options):
    def register(judge):
        for key in keys:
            CHECKS[key] = Check(judge, **options)
        return judge
    return register


def _are(number):
    return "ist" if number == 1 else "sind"


class Unsure(str):
    """Der Satz, wenn sich das Programm gerade nicht prüfen lässt. Es ist dann weder richtig noch fast richtig."""


class Broken(str):
    """Der Satz für die Missionskarte. error: der Fehler dazu, damit die Hilfe ihn genau erklären kann."""
    error = None


def broken_off(run, sources):
    from . import coach   # coach.py braucht seinerseits die Missionen
    line, reason = run.error["line"], coach.reason(run.error, sources, run.world)
    told = Broken(tr(f"Dein Programm bricht {f'in Zeile {line} ' if line else ''}mit einem Fehler ab: {reason}",
                     f"Your program stops with an error{f' in line {line}' if line else ''}: {reason}"))
    told.error = run.error
    return told


def follow(session, cancelled, nap=None):
    """Wartet, bis der Probelauf fertig ist. Auf einem langsamen Rechner darf er dauern, nur Stillstand beendet ihn. Rückgabe: ob er vorankam

    Ist der Rechner überlastet, bekommt das Programm sekundenlang keine Rechenzeit. Das ist kein Stillstand, deshalb zählt auch, wie viel es gerechnet hat.
    nap: So lange darf es am Anfang ganz ohne Rechenzeit sein, danach kommt None zurück, und ein neuer Versuch lohnt sich."""
    begin = last = time.monotonic()
    seen, first, since = 0, None, desktop.effort(session._job)

    def busy(before, seconds):
        used = desktop.effort(session._job)
        return used is None or before is None or used - before >= seconds

    while session.thread.is_alive() and not cancelled():
        if session.asking:   # Alle Antworten sind verbraucht, und hier sitzt niemand, der eine neue eintippt
            break
        session.thread.join(0.02)
        now = time.monotonic()
        if len(session.trace) != seen:
            since = desktop.effort(session._job)
            begin, first = (begin, first) if seen else (now, since)
            last, seen = now, len(session.trace)
        if nap and not seen and now - last > nap and (since is None or not busy(since, 0.3)):   # auf dem Mac gibt es keine Rechenzeit zu lesen, da zählt nur die Uhr
            return None
        # Vor dem ersten Befehl startet erst Python, das dauert je nach Rechner. Selbst dann gilt: Ohne Rechenzeit hängt nichts fest
        patience = SILENT if seen else START
        if now - last > patience and busy(since, patience / 2 if seen else patience / 6) or now - last > 3 * START:
            return False
        if seen and now - begin > LONGEST and (now - begin > 3 * LONGEST or busy(first, LONGEST / 4)):
            break
    return True


def attempt(mission, sources, name, cancelled=lambda: False, runs=None):
    """Probiert das Programm aus. None: alles erfüllt. Sonst ein Satz, was noch nicht stimmt. runs: Liste für die Probeläufe"""
    plan, runs = CHECKS[mission.key], [] if runs is None else runs
    for number, scene in enumerate(plan.scenes):
        world = practice.field(mission, seed=number + 1, bare=True)
        if scene:
            scene(world)
        world.total.update(world.items)
        folder = tempfile.mkdtemp(prefix="submerged-")
        try:
            for file, text in {**sources, **plan.files}.items():
                with open(os.path.join(folder, file), "w", encoding="utf-8") as f:
                    f.write(text)
            for _ in range(plan.starts):
                bench = plan.cases and plan.cases(sources)
                for nap in (NAP, 2 * NAP, None):   # vor dem ersten Befehl ist auf dem Testfeld noch nichts passiert, es taugt also weiter
                    session = Session(world, folder, name, realtime=False, max_time=world.time + plan.limit, trace=[],
                                      bench=(mission.key, bench) if bench else None,
                                      answers=plan.answers(number) if callable(plan.answers) else plan.answers)
                    alive = follow(session, cancelled, nap)
                    session.stop()
                    if alive is not None:
                        break
                if cancelled():
                    return ""
                if not alive:
                    return tr("Dein Programm bleibt in einer Schleife hängen, in der die Drohne nichts tut.",
                              "Your program gets stuck in a loop in which the drone does nothing.")
                run = Run(session, world, folder)
                if run.error and not plan.either:
                    return broken_off(run, sources)
                runs.append(run)
        finally:
            shutil.rmtree(folder, ignore_errors=True)
    try:
        plan.judge(runs, Source(sources))
    except Unmet as e:
        failed = next((r for r in runs if r.error), None)
        return broken_off(failed, sources) if failed and all(r.error for r in runs) else str(e)
    return None


# Abgehakt wird erst, wenn der Spieler sein Programm hat arbeiten sehen, sonst platzt die nächste Erklärung mitten hinein.
SHOW = 3.0       # So viele Sekunden muss man es laufen sehen, wenn es nicht vorher von selbst fertig ist
ROUND = 30.0     # So lange höchstens auf den ersten ganzen Durchgang einer Schleife ohne Ende warten
FINISH = 120.0   # und so lange auf das Ende eines Programms, das im Probelauf von selbst fertig wurde


def watched(slot, now, ends=False):
    """Hat der Spieler sein Programm arbeiten sehen? ends: Im Probelauf wurde es von selbst fertig."""
    session = slot.session
    if session is None:
        return False
    seconds = (now - slot.started) / session.pace   # im Zeitraffer vergeht die Spielzeit schneller, als man zusehen kann
    long_enough = seconds >= SHOW
    if slot.running:
        enough = seconds >= FINISH if ends else long_enough and session.passes > 1 or seconds >= ROUND
        return session.paused is None and enough
    if session.error or slot.failed:   # mit Fehler beendet: noch einmal starten
        return False
    return long_enough or not session.stopped   # von selbst fertig, oder erst nach einer Weile angehalten


TOLD = {"collect": ("eingesammelt", "collected something"), "salvage": ("etwas geborgen", "salvaged something"), "remove": ("das Feld geräumt", "cleared the tile"),
        "receive": ("ein Signal abgeholt", "picked up a signal"), "send": ("eine Antwort gesendet", "sent an answer"), "tune": ("weitergeschaltet", "tuned"),
        "measure": ("gemessen", "measured"), "sonar": ("das Sonar benutzt", "used the sonar"), "craft": ("etwas hergestellt", "crafted something"), "sell": ("etwas verkauft", "sold something")}
WAYS = {"North": ("nach oben", "up"), "East": ("nach rechts", "right"), "South": ("nach unten", "down"), "West": ("nach links", "left")}


def story(runs, most=6):
    """Was das Programm im ersten Probelauf der Reihe nach getan hat, in einem Satz. Leer, wenn es nichts zu erzählen gibt."""
    if not runs:
        return ""
    steps = []
    for event in runs[0].events:
        op, args, value = event["op"], event["args"], event["value"]
        if event["drone"]:
            continue
        if op == "print":
            text = args[0].strip()
            if not text:
                continue
            step = tr(f"„{text[:40]}“ angezeigt", f"shown “{text[:40]}”")
        elif op == "move":
            way = tr(*WAYS[args[0]])
            step = tr(f"{way} gefahren", f"moved {way}") if value else tr(f"{way} wollen, aber da ist der Rand", f"tried to move {way}, but there is the edge")
        elif op == "wait":
            long = tidy(args[0])
            step = tr(f"{str(long).replace('.', ',')} Sekunde{'n' * (long != 1)} gewartet", f"waited {long} second{'s' * (long != 1)}")
        elif op == "build":
            thing = pick(B.THINGS[args[0]])
            step = tr(f"gebaut: {thing}", f"built: {thing.lower()}") if value else tr(f"nicht gebaut, das Feld war nicht frei: {thing}", f"not built, the tile was not free: {thing.lower()}")
        elif op == "collect" and not value:
            step = tr("sammeln wollen, aber da war nichts", "tried to collect, but there was nothing")
        elif op in TOLD and value is not None and value is not False:
            step = tr(*TOLD[op])
        else:
            continue
        if steps and steps[-1][0] == step:
            steps[-1][1] += 1
        elif len(steps) > most:
            break
        else:
            steps.append([step, 1])
    if not steps:
        return tr("Im Probelauf ist nichts zu sehen gewesen.", "Nothing could be seen in the trial run.")
    said = [tr(f"{times}-mal {step}", f"{step} ({times} times)") if times > 1 else step for step, times in steps[:most]]
    more = tr(" und so weiter", " and so on") if len(steps) > most else ""
    return tr("Im Probelauf hat dein Programm der Reihe nach: ", "In the trial run your program did this, in order: ") + ", ".join(said) + more + "."


class Examiner:
    """Macht im Hintergrund den Probelauf, sobald der Spieler mit Tippen fertig ist."""

    def __init__(self, lock):
        self.lock = lock
        self.task = self.thread = None
        self.since = 0.0
        self.ends = False     # Wird das Programm von selbst fertig?
        self.told = ""        # was das Programm dabei getan hat
        self.verdict = None   # Satz, was noch fehlt. None: noch nicht geprüft oder alles gut
        self.hurry = False    # sofort anfangen, der Spieler hat um Hilfe gebeten

    def forget(self):
        with self.lock:
            self.task = self.thread = self.verdict = None

    def busy(self, name):
        """Läuft gerade der Probelauf für dieses Programm? Dann ist noch offen, ob die Mission damit geschafft ist."""
        return self.task is not None and self.task[2] == name and self.thread is not None and self.thread.is_alive()

    def look(self, world, mission, sources, name, ready=False):
        """Regelmäßig aufrufen. world: wo „geschafft“ vermerkt wird. ready: Das Programm wurde so schon gestartet."""
        task = (id(world), mission.key, name, tuple(sorted(sources.items())))
        with self.lock:
            if task != self.task:
                world.proven.discard(mission.key)
                self.task, self.since, self.thread, self.verdict = task, time.monotonic(), None, None
            if self.thread is None and (ready or self.hurry or time.monotonic() - self.since >= PAUSE):
                self.thread = threading.Thread(target=self._examine, args=(self.task, world, mission, sources, name), daemon=True)
                self.thread.start()

    def _examine(self, task, world, mission, sources, name):
        for attempts in (2, 1, 0):
            runs = []
            try:
                verdict = attempt(mission, sources, name, lambda: self.task is not task, runs)
                break
            except Exception:   # zum Beispiel hält ein Virenscanner den Testordner fest
                if not attempts:
                    verdict = Unsure(tr("Das Spiel konnte dein Programm gerade nicht prüfen. Ändere etwas daran, dann versucht es das noch einmal.",
                                        "The game could not check your program just now. Change something in it and it will try again."))
                time.sleep(0.5)
        with self.lock:
            if self.task is task:
                self.verdict, self.ends = verdict, all(run.ended for run in runs)
                self.told = story(runs) if verdict else ""
                if verdict is None:
                    world.proven.add(mission.key)


# ------------------------------------------------------------- Testfelder
def unripe(world):
    """Nichts ist reif, und in der Zeit des Probelaufs wird es das auch nicht."""
    for row in world.cells:
        for cell in row:
            cell.t0 = 10.0 ** 6


def items(**amounts):
    return lambda world: world.items.update(amounts)


def poor(world):
    world.items.update(dict.fromkeys(world.items, 0))


def at(x, y):
    """Negative Zahlen zählen vom anderen Rand aus."""
    def scene(world):
        drone = world.drones[0]
        drone.x, drone.y = x % world.size, y % world.size
    return scene


def level(**levels):
    return lambda world: world.levels.update(levels)


def size(step):
    def scene(world):
        world.cells = [row[:1] for row in world.cells[:1]]
        world._resize(B.SIZES[step])
        ripen(world)
    return scene


def device(kind, x=0, freq=0, t0=-100.0, signal=None):
    def scene(world):
        cell = world.cells[0][x] = Cell(kind, t0)
        cell.freq, cell.signal = freq, signal and list(signal)
    return scene


def relic(x, y):
    def scene(world):
        world.relic = (x, y)
    return scene


def both(*scenes):
    def scene(world):
        for part in scenes:
            part(world)
    return scene


SIGNALS = (("sum", [3, 14, 5], 22, 1), ("max", [3, 14, 5], 14, 1), ("reverse", "pearl", "lraep", 1))
AROUND = tuple(both(at(1, 1), relic(*spot)) for spot in ((1, 2), (2, 1), (1, 0), (0, 1)))


# ------------------------------------------------------------- wiederkehrende Forderungen
def ends(*runs):
    want(all(r.ended for r in runs), "Dein Programm hört nicht von selbst auf.", "Your program does not stop by itself.")


def speaks(*runs):
    want(all(r.lines for r in runs), "Dein Programm zeigt nicht in jedem Fall etwas an.", "Your program does not show something in every case.")


def prints(run):
    want(run.lines, "Dein Programm zeigt noch nichts an.", "Your program does not show anything yet.")


def differ(some, others, german, english):
    want(not {r.text for r in some} & {r.text for r in others}, german, english)


def apart(groups, german, english):
    """Zu jedem Fall gehört ein Satz, der in keinem anderen erscheint. Eine Begrüßung in allen Fällen stört nicht."""
    lines = [[set(r.lines) for r in group] for group in groups]
    for i, group in enumerate(lines):
        others = set().union(*(own for j, other in enumerate(lines) if j != i for own in other))
        want(all(own - others for own in group), german, english)


def shown(run, value, german, english):
    prints(run)
    want(run.shows(value), german, english)


def waited(number, right):
    german, english = f"{right} Sekunden" if right != 1 else "1 Sekunde", f"{right} seconds" if right != 1 else "1 second"
    want(number == right, f"Die Drohne soll {german} warten. Bei dir {_are(number)} es {number}.", f"The drone should wait for {english}. In your program it is {number}.")


def counted(run):
    """Alle ganzen Zahlen aus der Ausgabe, der Reihe nach."""
    prints(run)
    return [int(n) for n in re.findall(r"(?<![\w.])\d+(?![\w.]*\d)", run.text)]


# ------------------------------------------------------------- Erste Befehle
@check("pause")
def pause(runs, _):
    rhythm = runs[0].rhythm()
    want("c" in rhythm, "Zuerst soll die Drohne einsammeln.", "First the drone should collect.")
    waits = [n for n in rhythm[rhythm.index("c"):] if n != "c"]
    want(waits, "Nach dem Einsammeln wartet deine Drohne noch nicht.", "Your drone does not wait after collecting yet.")
    waited(4 if 4 in waits else waits[0], 4)


@check("sequence")
def sequence(runs, _):
    rhythm = runs[0].rhythm()
    want(rhythm.count("c") > 1, "Die Drohne soll zweimal einsammeln.", "The drone should collect twice.")
    between = rhythm[rhythm.index("c") + 1]
    want(between != "c", "Zwischen den beiden collect() muss die Drohne warten.", "The drone has to wait between the two collect().")
    waited(between, 4)


@check("say")
def say(runs, _):
    prints(runs[0])
    want(re.search(r"\w\w", runs[0].text), "Schreib eine Begrüßung zwischen die Anführungszeichen.", "Write a greeting between the quotation marks.")


def stocked(run):
    """Wie viele Knollen im Lager sein können, wenn das Programm sie zeigt: 37 am Anfang, oder was count() gerade
    gemeldet hat. Wer vorher noch einsammelt, hat ja mehr, und zeigt trotzdem das Richtige."""
    return {37, *(v for v in run.values("count") if isinstance(v, int))}


@check("stock", "name_it", scenes=(items(nodule=37),))
def stock(runs, _):
    prints(runs[0])
    want(any(runs[0].shows(n) for n in stocked(runs[0])),
         "In der Ausgabe steht noch nicht, wie viele Knollen du hast.", "The output does not show yet how many nodules you have.")


@check("echo")
def echo(runs, _):
    prints(runs[0])
    often = Counter(runs[0].lines).most_common(1)[0][1]
    want(often == 3, f"Der Satz soll dreimal erscheinen. Bei dir erscheint er {often}-mal.", f"The sentence should appear 3 times. Yours appears {often}×.")


@check("repeat")
def repeat(runs, _):
    rhythm = runs[0].rhythm()
    count = rhythm.count("c")
    want(count == 3, f"Es sollen 3 Runden sein. Deine Drohne sammelt {count}-mal ein.", f"It should be 3 rounds. Your drone collects {count}×.")
    waits = [n for n in rhythm if n != "c"]
    want(rhythm[0] == "c" and len(waits) == 3, "In jeder Runde soll die Drohne erst einsammeln und dann warten.",
         "In every round the drone should collect first and then wait.")
    for number in waits:
        waited(number, 4)


@check("loop")
def loop(runs, _):
    want(len(runs[0].all("collect")) > 3 and not runs[0].ended, "Deine Drohne sammelt noch nicht ohne Ende.", "Your drone does not collect forever yet.")


def ahoy(run, right):
    prints(run)
    times = run.text.count("Ahoy!")
    want(times == right, f"„Ahoy!“ soll {right}-mal erscheinen. Bei dir {_are(times)} es {times}.", f"“Ahoy!” should appear {right} times. In your program it is {times}.")


@check("fix_loop")
def fix_loop(runs, _):
    ahoy(runs[0], 3)


@check("fix_call")
def fix_call(runs, _):
    ahoy(runs[0], 2)


@check("fix_name", scenes=(items(nodule=37), items(nodule=52)))
def fix_name(runs, _):
    for run, right in zip(runs, (42, 57)):
        shown(run, right, "Angezeigt werden soll die Zahl der Knollen plus 5.", "It should show the number of nodules plus 5.")


@check("fix_range")
def fix_range(runs, _):
    want(counted(runs[0]) == list(range(2, 21, 2)), "Angezeigt werden sollen genau 2, 4, 6 und so weiter bis 20.", "It should show exactly 2, 4, 6 and so on up to 20.")


# ------------------------------------------------------------- Losfahren
@check("first_move")
def first_move(runs, _):
    way = runs[0].path()
    want("N" in way, "Die Drohne soll nach Norden fahren.", "The drone should go north.")
    want(re.fullmatch("c*Nc*", way), "Die Drohne soll nur ein einziges Feld nach Norden fahren.", "The drone should only go one tile north.")
    want(way[-1] == "c", "Sammle auch nach der Fahrt ein.", "Collect after the move as well.")


@check("path")
def path(runs, _):
    way = runs[0].path()
    want(way.replace("c", "") == "NNE", "Die Drohne soll zwei Felder nach oben und dann eins nach rechts fahren.",
         "The drone should go two tiles up and then one to the right.")
    want(re.fullmatch("c*Nc+Nc+Ec+", way), "Sammle nach jedem einzelnen Schritt ein.", "Collect after every single step.")


@check("move")
def move(runs, _):
    way = runs[0].path()
    want("NNSSNNSS" in way.replace("c", ""), "Die Drohne soll immer wieder zwei Felder nach oben und zwei nach unten fahren.",
         "The drone should keep going two tiles up and two tiles down.")
    want(not re.search("[NS][NS]", way), "Sammle auf jedem Feld ein, also zwischen allen Fahrten.", "Collect on every tile, so between all moves.")


# ------------------------------------------------------------- Mitdenken
@check("ask", scenes=(None, unripe))
def ask(runs, _):
    speaks(*runs)
    differ(runs[:1], runs[1:], "Die Ausgabe ist immer gleich, egal ob etwas da ist.", "The output is always the same, whether there is something or not.")


@check("decide", scenes=(None, unripe))
def decide(runs, _):
    want(runs[0].gained("nodule"), "Ist etwas da, soll die Drohne einsammeln.", "If there is something, the drone should collect.")
    want(not runs[1].all("collect"), "Die Drohne sammelt auch dann, wenn nichts da ist.", "The drone collects even when there is nothing.")


@check("otherwise", scenes=(None, unripe))
def otherwise(runs, source):
    decide(runs, source)
    want(runs[1].lines, "Ist nichts da, soll dein Programm einen Satz anzeigen.", "If there is nothing, your program should show a sentence.")
    want(runs[0].text != runs[1].text, "Der Satz soll nur erscheinen, wenn nichts da ist.", "The sentence should only appear when there is nothing.")


@check("keep_asking", limit=30)
def keep_asking(runs, _):
    run = runs[0]
    collects, waits = run.all("collect"), run.all("wait")
    want(len(collects) > 2 and not run.ended, "Die Drohne soll ohne Ende weiter nachsehen und sammeln.", "The drone should keep checking and collecting forever.")
    want(all(e["value"] for e in collects), "Die Drohne sammelt auch dann, wenn nichts da ist.", "The drone collects even when there is nothing.")
    want(waits, "Ist nichts da, soll die Drohne warten.", "If there is nothing, the drone should wait.")
    for e in waits:
        waited(tidy(e["args"][0]), 1)
    asked = ""
    for e in run.all("can_collect", "collect", "wait"):
        if e["op"] == "wait":
            want(asked != "found", "Hat die Drohne etwas gefunden, soll sie nicht warten, sondern gleich weiter nachsehen.",
                 "When the drone has found something, it should not wait but check again right away.")
            asked = ""
        else:   # nach jedem Nein muss ein Warten kommen, bevor sie wieder fragt
            want(asked != "nothing", "Ist nichts da, soll die Drohne eine Sekunde warten, bevor sie wieder nachsieht.",
                 "If there is nothing, the drone should wait one second before it checks again.")
            asked = "found" if e["value"] else "nothing"


@check("sentence", scenes=(items(nodule=37),))
def sentence(runs, source):
    stock(runs, source)
    want(any(shown_in(line, n) and len(re.findall(r"[^\W\d]+", line)) > 1 for line in runs[0].lines for n in stocked(runs[0])),
         "Die Zahl soll mitten in einem ganzen Satz stehen.", "The number should be in the middle of a whole sentence.")


@check("calculate", scenes=(items(nodule=37),))
def calculate(runs, _):
    prints(runs[0])
    want(not any(runs[0].shows(n - 60) for n in stocked(runs[0])),
         "Du hast andersherum gerechnet. Was fehlt, ist der Preis minus das, was du hast: erst die 60, dann deine Knollen.",
         "You calculated the other way round. What is missing is the price minus what you have: first the 60, then your nodules.")
    want(any(runs[0].shows(60 - n) for n in stocked(runs[0])),
         "In der Ausgabe steht noch nicht, wie viele Knollen bis 60 fehlen.", "The output does not show yet how many nodules are missing to reach 60.")


@check("remember", scenes=(both(items(nodule=37), level(nodules=2)),))
def remember(runs, _):
    run = runs[0]
    want(len(run.all("count")) > 1 and run.gained("nodule"), "Zähl vor und nach dem Einsammeln.", "Count before and after collecting.")
    gain = run.gained("nodule")[0]["gain"]["nodule"]
    want(not run.shows(-gain),
         "Du hast andersherum gerechnet. Der Unterschied ist die neue Zahl minus die gemerkte.",
         "You calculated the other way round. The difference is the new number minus the remembered one.")
    shown(run, gain, "In der Ausgabe steht noch nicht der Unterschied zwischen vorher und nachher.",
          "The output does not show the difference between before and after yet.")


@check("shop", limit=400)
def shop(runs, _):
    run = runs[0]
    tries = run.all("unlock")
    want(tries and all(e["args"][0] == "drills" for e in tries), "Gekauft werden soll der Bohrer, also Upgrade.DRILLS.", "It should buy the drill, so Upgrade.DRILLS.")
    want(len(run.all("collect")) > 2 and len(tries) > 2, "Das soll ohne Ende so gehen: sammeln, dann versuchen zu kaufen.", "This should go on forever: collect, then try to buy.")


# ------------------------------------------------------------- Erz
def drilled(run):
    builds = [e for e in run.all("build") if e["args"][0] == "drill" and e["value"]]
    want(builds, "Dein Programm baut noch keinen Bohrer.", "Your program does not build a drill yet.")
    return builds


@check("first_drill", scenes=(items(nodule=100),))
def first_drill(runs, _):
    run = runs[0]
    waited(run.waits(drilled(run)[0]["time"]), 10)
    want(run.gained("ore"), "Leere den Bohrer nach dem Warten mit collect().", "Empty the drill with collect() after waiting.")


@check("check_build", scenes=(items(nodule=100), poor))
def check_build(runs, _):
    drilled(runs[0])
    speaks(*runs)
    differ(runs[:1], runs[1:], "Es erscheint immer derselbe Satz, egal ob das Bauen klappt.", "The same sentence always appears, whether building works or not.")
    apart((runs[:1], runs[1:]), "Es soll immer nur einer der beiden Sätze erscheinen: der eine, wenn das Bauen klappt, der andere, wenn nicht.",
          "Only one of the two sentences should appear each time: one if building works, the other if it does not.")


@check("thermometer", scenes=(items(nodule=100),))
def thermometer(runs, _):
    run = runs[0]
    drilled(run)
    measured = [e for e in run.all("measure") if e["value"] is not None]
    want(len(measured) == 5, f"Es sollen 5 Messungen sein. Dein Programm misst {len(measured)}-mal.", f"It should be 5 measurements. Your program measures {len(measured)}×.")
    want(all(run.shows(e["value"]) for e in measured), "Zeig jede gemessene Temperatur an.", "Show every temperature you measure.")
    for a, b in zip(measured, measured[1:]):
        waited(run.waits(a["time"], b["time"]), 2)
    want(run.gained("ore") and run.gained("ore")[0]["time"] > measured[-1]["time"], "Leere den Bohrer am Ende, nach der letzten Messung.",
         "Empty the drill at the end, after the last measurement.")


@check("compare", scenes=(items(nodule=21), items(nodule=90), items(nodule=20), items(nodule=3)))
def compare(runs, _):
    speaks(*runs)
    differ(runs[:2], runs[2:], "Der Satz passt noch nicht immer. Der eine gehört zu mehr als 20 Knollen, der andere zu 20 oder weniger.",
           "The sentence is not always right yet. One belongs to more than 20 nodules, the other to 20 or fewer.")
    apart((runs[:2], runs[2:]), "Es soll immer nur einer der beiden Sätze erscheinen: der eine bei mehr als 20 Knollen, der andere bei 20 oder weniger.",
          "Only one of the two sentences should appear each time: one for more than 20 nodules, the other for 20 or fewer.")


@check("both", scenes=(items(nodule=100), items(nodule=499), items(nodule=500), both(items(nodule=100), unripe)))
def both_true(runs, _):
    want(runs[0].gained("nodule") and runs[1].gained("nodule"), "Ist eine Knolle reif und das Lager noch nicht bei 500, soll die Drohne sammeln.",
         "If a nodule is ripe and the store is below 500, the drone should collect.")
    want(not runs[2].all("collect"), "Ab 500 Knollen im Lager soll die Drohne nicht mehr sammeln.", "From 500 nodules on the drone should stop collecting.")
    want(not runs[3].all("collect"), "Ist keine Knolle reif, soll die Drohne nicht sammeln.", "If no nodule is ripe, the drone should not collect.")


@check("either", scenes=(items(nodule=5, ore=90), items(nodule=90, ore=5), items(nodule=5, ore=5), items(nodule=90, ore=90), items(nodule=20, ore=20)))
def either(runs, _):
    speaks(*runs[:3])
    differ(runs[:3], runs[3:], "Der Alarm stimmt noch nicht immer. Er soll kommen, wenn Knollen oder Erz unter 20 liegen, sonst nicht.",
           "The alarm is not always right yet. It should come when nodules or ore are below 20, otherwise not.")


def hot_harvests(run):
    """Wie heiß der Bohrer bei jeder Ernte laut der letzten Messung war, und wie viel Erz es gab."""
    heat, result = 0, []
    for e in run.all("measure", "collect"):
        if e["op"] == "measure":
            heat = e["value"] or 0
        elif e["kind"] == "drill":
            result.append((heat, e["gain"].get("ore", 0)))
            heat = 0
    return result


def hot(harvests, degrees):
    want(all(heat >= degrees for heat, _ in harvests), "Deine Drohne leert den Bohrer, bevor er heiß genug ist.", "Your drone empties the drill before it is hot enough.")
    want(all(amount for _, amount in harvests), "Deine Drohne wartet zu lange, der Bohrer brennt durch.", "Your drone waits too long, the drill burns out.")


@check("wait_until", scenes=(items(nodule=100),))
def wait_until(runs, _):
    drilled(runs[0])
    harvests = hot_harvests(runs[0])
    want(harvests, "Leere den Bohrer, sobald er 80 Grad heiß ist.", "Empty the drill as soon as it reaches 80 degrees.")
    hot(harvests, 80)


@check("ore", limit=400, scenes=(items(nodule=0),))
def ore(runs, _):
    drilled(runs[0])
    harvests = hot_harvests(runs[0])
    want(len(harvests) > 1 and not runs[0].ended, "Das Bohren soll ohne Ende weitergehen: sammeln, bauen, warten, leeren.", "Drilling should go on forever: collect, build, wait, empty.")
    hot(harvests, 60)


# ------------------------------------------------------------- Eigene Befehle
@check("edge", scenes=(size(1), size(3)))
def edge(runs, _):
    for run in runs:
        top = run.world.size - 1
        want(run.spot[1] == top, "Die Drohne kommt noch nicht bis ganz nach oben. Das soll auch in einem größeren Gebiet klappen.",
             "The drone does not reach the very top yet. This should work in a larger area as well.")
        want({y for _, y in run.tiles()} >= set(range(1, top + 1)), "Sammle auf jedem Feld unterwegs ein.", "Collect on every tile along the way.")


@check("own_command")
def own_command(runs, _):
    rhythm = runs[0].rhythm()
    count = rhythm.count("c")
    want(count == 2, f"Benutz deinen Befehl genau zweimal. Deine Drohne sammelt {count}-mal ein.", f"Use your command exactly twice. Your drone collects {count}×.")
    want(len(rhythm) == 4 and rhythm[0] == "c", "Dein Befehl soll erst einsammeln und dann warten.", "Your command should collect first and then wait.")
    waited(rhythm[1], 4)
    waited(rhythm[3], 4)


@check("column", scenes=(size(1), size(3)), limit=120)
def column(runs, _):
    for run in runs:
        steps = run.world.size - 1
        moves = run.path().replace("c", "")
        want("N" * steps in moves, "Die Drohne soll bis ganz nach oben fahren.", "The drone should go to the very top.")
        want("N" * steps + "S" * steps in moves, "Danach soll die Drohne wieder bis ganz nach unten fahren.", "After that the drone should go all the way down again.")
        want({y for _, y in run.tiles()} >= set(range(1, steps + 1)), "Sammle überall in der Spalte ein.", "Collect everywhere in the column.")
        want(not re.search("[NS][NS]", run.path()), "Sammle auf dem Hinweg und auf dem Rückweg ein.", "Collect on the way there and on the way back.")


@check("at_edge", scenes=(at(0, 0), at(-1, 0)))
def at_edge(runs, _):
    want(runs[0].spot == (1, 0), "Ist rechts noch Platz, soll die Drohne genau ein Feld nach rechts fahren.", "If there is room on the right, the drone should go exactly one tile right.")
    want(runs[1].spot == (0, 0), "Steht die Drohne am rechten Rand, soll sie bis ganz nach links zurückfahren.", "At the right edge the drone should go all the way back left.")


@check("next_column", scenes=(size(1), size(3)), limit=200)
def next_column(runs, _):
    for run in runs:
        ends(run)
        rows, been = set(range(run.world.size)), {(0, 0)} | {(e["x"], e["y"]) for e in run.all("move", "collect")}
        for x, german, english in ((0, "ersten", "first"), (1, "zweiten", "second")):
            want(rows <= {y for column, y in been if column == x}, f"In der {german} Spalte von links kommt deine Drohne noch nicht auf jedes Feld.",
                 f"In the {english} column from the left your drone does not get to every tile yet.")


@check("one_round", limit=400)
def one_round(runs, _):
    run = runs[0]
    ends(run)
    wide, been = run.world.size, {(0, 0)} | {(e["x"], e["y"]) for e in run.all("move", "collect")}
    left = [x + 1 for x in range(wide) if any((x, y) not in been for y in range(wide))]
    want(not left, f"Im Probelauf gab es {wide} Spalten. In Spalte {min(left, default=0)} von links kommt deine Drohne noch nicht auf jedes Feld.",
         f"In the trial run there were {wide} columns. In column {min(left, default=0)} from the left your drone does not get to every tile yet.")


def covers(run):
    """Kommt die Drohne überall hin, und das immer wieder? Auf welchem Weg, ist egal: Spalte für Spalte, in Schlangenlinien oder Zeile für Zeile.

    Es zählt, wo sie war. Wer am Wendepunkt nicht einsammelt, ist trotzdem überall gewesen."""
    wide, seen, full, events = run.world.size, {(0, 0)}, None, run.all("collect", "move")
    wanted = {(x, y) for x in range(wide) for y in range(wide)}
    for index, event in enumerate(events):
        seen.add((event["x"], event["y"]))
        if full is None and wanted <= seen:
            full = index
    where = tr(f"Im Probelauf war das Gebiet {wide} mal {wide} Felder groß.", f"In the trial run the area was {wide} by {wide} tiles.")
    want(not run.ended, "Deine Drohne hört von selbst auf. Sie soll das Gebiet ohne Ende abfahren.", "Your drone stops by itself. It should keep covering the area forever.")
    left = sorted({x for x, _ in wanted - seen})
    if left:
        first = left[0] + 1
        raise Unmet(tr(f"{where} Dort kommt deine Drohne in Spalte {first} von links noch nicht auf jedes Feld.",
                       f"{where} There your drone does not get to every tile of column {first} from the left yet."))
    again = {event["x"] for event in events[full + 1:]}
    want({0, wide - 1} <= again or len(again) == wide, "Einmal kommt deine Drohne schon überall hin. Danach bleibt sie am Rand hängen. Sie soll immer wieder von vorn anfangen.",
         "Your drone already gets everywhere once. After that it is stuck at the edge. It should start over again and again.")


@check("tour", limit=900, scenes=(size(1), size(2)))
def tour(runs, _):
    for run in runs:
        covers(run)


@check("harvest", scenes=(items(nodule=100), poor))
def harvest(runs, _):
    drilled(runs[0])
    want(runs[0].gained("ore"), "Leere den Bohrer mit deinem neuen Befehl.", "Empty the drill with your new command.")
    hot(hot_harvests(runs[0]), 75)
    want(runs[1].gained("nodule"), "Steht kein Bohrer da, soll dein Befehl trotzdem einsammeln.", "If there is no drill, your command should still collect.")


@check("drill_column", scenes=(items(nodule=100),), limit=200)
def drill_column(runs, _):
    run = runs[0]
    ends(run)
    want(drilled(run)[0]["y"] == 0, "Der Bohrer soll ganz unten in der Spalte stehen.", "The drill should stand at the very bottom of the column.")
    want({y for _, y in run.tiles()} >= set(range(run.world.size)), "Sammle unterwegs auf jedem Feld der Spalte ein.", "Collect on every tile of the column along the way.")
    want(run.gained("ore"), "Unten angekommen, soll die Drohne den Bohrer leeren.", "Back at the bottom, the drone should empty the drill.")
    hot(hot_harvests(run), 75)


@check("limit", scenes=tuple(both(level(speed=n), items(nodule=10 ** 7, ore=10 ** 7, crystal=10 ** 7)) for n in (1, 2, 3)))
def limit(runs, _):
    want(all(any(e["args"][0] == "speed" for e in r.all("unlock")) for r in runs[:2]), "Unter Stufe 3 soll dein Programm „Tempo“ kaufen.", "Below level 3 your program should buy “Speed”.")
    want(not runs[2].all("unlock"), "Ab Stufe 3 soll dein Programm nicht mehr kaufen.", "From level 3 on your program should not buy any more.")


@check("stop_when", limit=900, scenes=(items(nodule=90), items(nodule=99)))
def stop_when(runs, _):
    ends(*runs)
    for run in runs:
        want(run.world.items["nodule"] > 100, "Deine Drohne hört zu früh auf. Erst wenn es mehr als 100 Knollen sind, ist sie fertig.",
             "Your drone stops too early. It is only done when there are more than 100 nodules.")
        want(all(n <= 100 for n in run.values("count")[:-1]), "Deine Drohne soll aufhören, sobald es mehr als 100 Knollen sind.",
             "Your drone should stop as soon as there are more than 100 nodules.")
        want(run.all("collect", "print")[-1]["op"] == "print", "Melde am Ende, dass die Drohne fertig ist.", "Report at the end that the drone is done.")


@check("look", scenes=(device("drill"), None))
def look(runs, _):
    speaks(*runs)
    differ(runs[:1], runs[1:], "Es erscheint immer derselbe Satz, egal ob dort ein Bohrer steht.", "The same sentence always appears, whether there is a drill or not.")
    apart((runs[:1], runs[1:]), "Es soll immer nur einer der beiden Sätze erscheinen: der eine bei einem Bohrer, der andere sonst.",
          "Only one of the two sentences should appear each time: one for a drill, the other otherwise.")


# ------------------------------------------------------------- Kristalle
def grown(run):
    want(any(e["args"][0] == "crystal" and e["value"] for e in run.all("build")), "Dein Programm baut noch keinen Kristall.", "Your program does not build a crystal yet.")


@check("first_crystal")
def first_crystal(runs, _):
    grown(runs[0])
    want(runs[0].gained("crystal"), "Beim Ernten ist der Kristall noch nicht reif. Er braucht 5 Sekunden.", "The crystal is not ripe yet when you harvest. It needs 5 seconds.")


@check("frequency")
def frequency(runs, _):
    run = runs[0]
    grown(run)
    steps = [e for e in run.all("measure", "tune") if e["kind"] == "crystal"]
    want(re.fullmatch("m+tm+", "".join(e["op"][0] for e in steps)), "Die Reihenfolge ist: messen, einmal weiterschalten, noch einmal messen.",
         "The order is: measure, tune once, measure again.")
    want(all(run.shows(e["value"]) for e in steps if e["op"] == "measure"), "Zeig beide Frequenzen an.", "Show both frequencies.")


@check("tune_to", scenes=(None,) * 4)
def tune_to(runs, _):
    for run in runs:
        grown(run)
        want(run.ended and run.values("measure")[-1:] == [1], "Am Ende soll die Frequenz immer 1 sein.", "At the end the frequency should always be 1.")


@check("plant", scenes=(None, None, None))
def plant(runs, _):
    for run in runs:
        grown(run)
        want(run.values("measure")[-1:] == [1], "Der Kristall steht noch nicht auf Frequenz 1.", "The crystal is not on frequency 1 yet.")


@check("crystal_column", limit=200)
def crystal_column(runs, _):
    run = runs[0]
    grown(run)
    want(len({e["y"] for e in run.all("build") if e["value"]}) == run.world.size, "Bau auf jedem Feld der Spalte einen Kristall.", "Build a crystal on every tile of the column.")
    want(run.values("measure")[-1:] == [1], "Alle Kristalle sollen Frequenz 1 haben.", "All crystals should be on frequency 1.")
    want(any(e["gain"]["crystal"] >= run.world.size ** 2 for e in run.gained("crystal")),
         "Am Ende soll eine einzige Ernte alle Kristalle bringen. Dafür müssen alle reif sein und Frequenz 1 haben.",
         "At the end a single harvest should bring in all crystals. For that all of them have to be ripe and on frequency 1.")


@check("way_back", scenes=(both(size(1), at(0, -1)), both(size(3), at(0, -1))))
def way_back(runs, _):
    ends(*runs)
    want(all(r.spot[1] == 0 for r in runs), "Die Drohne kommt noch nicht bis ganz nach unten.", "The drone does not reach the very bottom yet.")
    want(not any(r.all("collect") for r in runs), "Unterwegs soll die Drohne nichts einsammeln.", "The drone should not collect anything on the way.")


# ------------------------------------------------------------- Das ganze Gebiet
@check("counting")
def counting(runs, _):
    want(counted(runs[0]) in ([0, 1, 2, 3, 4], [1, 2, 3, 4, 5]), "Es sollen genau fünf Runden sein, jede mit ihrer Nummer.", "It should be exactly five rounds, each with its number.")


@check("count_from")
def count_from(runs, _):
    want(counted(runs[0]) == [1, 2, 3, 4, 5], "Angezeigt werden sollen genau die Zahlen 1, 2, 3, 4 und 5.", "It should show exactly the numbers 1, 2, 3, 4 and 5.")


@check("tally_up", limit=120)
def tally_up(runs, _):
    run = runs[0]
    rounds = len(run.all("can_collect"))
    want(rounds == 10, f"Die Drohne soll 10-mal nachsehen. Bei dir {_are(rounds)} es {rounds}-mal.", f"The drone should check 10 times. Yours checks {rounds}×.")
    want(run.all("collect") and all(run.values("collect")), "Sammle nur dann, wenn etwas reif ist.", "Only collect when something is ripe.")
    shown(run, len(run.all("collect")), "Die angezeigte Zahl stimmt noch nicht. Sie soll sagen, wie oft das Einsammeln geklappt hat.",
          "The number shown is not right yet. It should say how often collecting worked.")


@check("position", scenes=(at(2, 1), at(1, 2)))
def position(runs, _):
    for run in runs:
        prints(run)
        want(run.shows(run.spot[0]) and run.shows(run.spot[1]), "Zeig beides an: die Spalte und die Zeile.", "Show both: the column and the row.")


@check("go_east", scenes=(at(0, 0), at(1, 1)))
def go_east(runs, _):
    want(all(r.ended and r.spot[0] == 2 for r in runs), "Die Drohne steht am Ende noch nicht immer in Spalte 2.", "The drone is not always in column 2 at the end yet.")


@check("with_value")
def with_value(runs, _):
    rhythm = runs[0].rhythm()
    want(rhythm.count("c") == 2 and len(rhythm) == 4 and rhythm[-1] == "c", "Dein Befehl soll erst warten und dann ernten. Benutz ihn zweimal.",
         "Your command should wait first and then harvest. Use it twice.")
    want(rhythm[0] != rhythm[2], "Gib deinem Befehl zwei verschiedene Zahlen.", "Give your command two different numbers.")


@check("go", scenes=(at(0, 0), at(-1, -1), at(0, -1)), limit=90)
def go(runs, _):
    want(all(r.ended for r in runs) and len({r.spot for r in runs}) == 1 and any(r.all("move") for r in runs),
         "Dein Befehl findet das Feld noch nicht von überall aus. Die Drohne muss in alle vier Richtungen fahren können.",
         "Your command does not find the tile from everywhere yet. The drone has to be able to go in all four directions.")


@check("every_row", scenes=(size(1), both(size(2), at(1, 1))), limit=200)
def every_row(runs, _):
    for run in runs:
        want(run.tiles() >= {(0, y) for y in range(run.world.size)}, "Deine Drohne sammelt noch nicht auf jedem Feld der ersten Spalte.",
             "Your drone does not collect on every tile of the first column yet.")


@check("all_tiles", scenes=(size(1), both(size(2), at(-1, -1))), limit=600)
def all_tiles(runs, _):
    for run in runs:
        want(len(run.tiles()) == run.world.size ** 2, "Deine Drohne sammelt noch nicht auf jedem Feld des Gebiets.", "Your drone does not collect on every tile of the area yet.")


@check("every_second")
def every_second(runs, _):
    want(counted(runs[0]) == [0, 2, 4, 6, 8], "Angezeigt werden sollen genau 0, 2, 4, 6 und 8.", "It should show exactly 0, 2, 4, 6 and 8.")


@check("skip")
def skip(runs, _):
    want(counted(runs[0]) == [1, 2, 4, 5, 7, 8], "Von 0 bis 9 sollen alle Zahlen erscheinen, außer denen, die sich durch 3 teilen lassen.",
         "All numbers from 0 to 9 should appear, except those that can be divided by 3.")


@check("clear", scenes=(None, device("crystal", t0=10.0 ** 6)))
def clear(runs, _):
    want(runs[0].gained("nodule"), "Zuerst soll dein Befehl einsammeln.", "Your command should collect first.")
    want(not runs[0].all("remove"), "Hat das Einsammeln geklappt, muss nichts mehr abgebaut werden.", "If collecting worked, nothing has to be removed any more.")
    want(any(runs[1].values("remove")), "Klappt das Einsammeln nicht, soll dein Befehl abbauen, was dort steht.", "If collecting fails, your command should remove what is there.")


@check("drill_command", scenes=(items(nodule=300),), limit=120)
def drill_command(runs, _):
    run = runs[0]
    want(len(drilled(run)) > 1, "Benutz deinen Befehl zweimal: Beim ersten Mal stellt er einen Bohrer auf, beim zweiten Mal leert er ihn und stellt den nächsten auf.",
         "Use your command twice: the first time it sets up a drill, the second time it empties it and sets up the next one.")
    want(run.gained("ore"), "Beim zweiten Mal soll dein Befehl den Bohrer leeren, bevor er einen neuen aufstellt.", "The second time, your command should empty the drill before it sets up a new one.")
    hot(hot_harvests(run), 60)


@check("choose", scenes=(items(nodule=99, ore=900), items(nodule=5, ore=5), items(nodule=100, ore=99), items(nodule=900, ore=5),
                         items(nodule=100, ore=100), items(nodule=900, ore=900)))
def choose(runs, _):
    speaks(*runs)
    want(all(runs[i].text == runs[i + 1].text for i in (0, 2, 4)) and len({r.text for r in runs}) == 3,
         "Es erscheint noch nicht immer das Richtige: unter 100 Knollen das Erste, sonst bei unter 100 Erz das Zweite, sonst das Dritte.",
         "The right thing does not always appear yet: below 100 nodules the first, otherwise below 100 ore the second, otherwise the third.")
    apart((runs[:2], runs[2:4], runs[4:]), "Es soll immer nur eins von den dreien erscheinen.", "Only one of the three should appear each time.")


# ------------------------------------------------------------- Bausteine der großen Programme (steps.py)
def old_crystal(world):
    """Etwas Unreifes steht im Weg."""
    world.cells[1][1] = Cell("crystal", 10.0 ** 6)


@check("part_nodules", scenes=(size(1), both(size(2), at(-1, -1), old_crystal)), limit=300)
def part_nodules(runs, _):
    ends(*runs)
    for run in runs:
        n = run.world.size
        want(run.tiles() >= {(x, y) for x in range(1, n) for y in range(n)}, "Deine Drohne war noch nicht auf jedem Feld ab Spalte 1.",
             "Your drone has not been to every tile from column 1 on yet.")
    want(runs[1].world.cells[1][1].kind == "nodule", "Steht noch etwas Altes auf einem Feld, soll dein Baustein es wegräumen.",
         "If something old is still on a tile, your part should clear it away.")


@check("part_ore", scenes=(items(nodule=300, ore=0),), limit=400)
def part_ore(runs, _):
    ends(*runs)
    spots = {(e["x"], e["y"]) for e in drilled(runs[0])}
    want(len(spots) == 10, f"Es sollen zehn Bohrer sein. Bei dir stehen sie auf {len(spots)} Feldern.", f"There should be ten drills. Yours stand on {len(spots)} tiles.")
    want(runs[0].gained("ore"), "Es kam noch kein Erz an. Lass deinen Baustein zweimal laufen, und warte, bis die Bohrer heiß genug sind.",
         "No ore has arrived yet. Let your part run twice, and wait until the drills are hot enough.")


@check("part_crystals", scenes=(items(nodule=500, ore=500, crystal=0),), limit=400)
def part_crystals(runs, _):
    run, n = runs[0], runs[0].world.size
    grown(run)
    ends(run)
    want(any(e["gain"]["crystal"] >= (n * (n - 1)) ** 2 for e in run.gained("crystal")),
         "Eine einzige Ernte soll alle Kristalle ab Spalte 1 bringen. Dafür müssen alle reif sein und Frequenz 1 haben.",
         "A single harvest should bring in all crystals from column 1 on. For that all of them have to be ripe and on frequency 1.")


def delivered(run, item, amount):
    """Der Befehl zum Besorgen hat gearbeitet und danach aufgehört. Am Anfang lag nichts davon im Lager."""
    names = {"ore": ("Erz", "ore"), "crystal": ("Kristalle", "crystals"), "data": ("Daten", "data"), "relic": ("Relikte", "relics"), "pearl": ("Perlen", "pearls"),
             "coin": ("Münzen", "coins"), "engine": ("Motor", "engine")}[item]
    want(run.gained(item), f"Dein Programm besorgt noch nichts. Gefragt: {names[0]}.", f"Your program does not get anything yet. Wanted: {names[1]}.")
    ends(run)
    have = run.world.items[item]
    want(have >= amount, f"Dein Programm hört zu früh auf. Gefragt: {amount} {names[0]}, geschafft: {have}.",
         f"Your program stops too early. Wanted: {amount} {names[1]}, done: {have}.")


@check("get_ore", scenes=(poor,), limit=3600)
def get_ore(runs, _):
    delivered(runs[0], "ore", 50)


@check("part_costs", scenes=(poor,), limit=7200)
def part_costs(runs, _):
    for item, amount in B.UPGRADES["fleet"][3][0].items():
        delivered(runs[0], item, amount)


@check("part_get", scenes=(poor,), limit=7200)
def part_get(runs, _):
    delivered(runs[0], "crystal", 300)


def buoys(*tasks):
    """In Spalte 0 warten schon Bojen mit genau diesen Rätseln, und nur Daten fehlen."""
    def scene(world):
        world.items.update(nodule=10 ** 4, ore=10 ** 5, crystal=10 ** 5, data=0)
        for y, task in enumerate(tasks):
            tier = next(n for n, group in puzzles.TASKS.items() if task in group)
            payload, answer = puzzles.TASKS[tier][task](world.rng)
            cell = world.cells[y][0] = Cell("beacon", -100.0)
            cell.signal = [task, payload, answer, tier]
    return scene


def solved(run, *tasks):
    for task in tasks:
        want(task in run.world.kinds, f"Bei der Aufgabe „{task}“ kommt noch keine richtige Antwort an.", f"The task “{task}” does not get the right answer yet.")


@check("part_cipher", scenes=(buoys("sort", "count", "caesar", "sum"),), limit=3600)
def part_cipher(runs, _):
    solved(runs[0], "sort", "count", "caesar", "sum")
    delivered(runs[0], "data", 100)


@check("part_answers", scenes=(buoys("primes", "brackets", "caesar", "max"),), limit=3600)
def part_answers(runs, _):
    solved(runs[0], "primes", "brackets", "caesar", "max")
    delivered(runs[0], "data", 100)


@check("part_relics", scenes=(items(relic=0),), limit=3600)
def part_relics(runs, _):
    delivered(runs[0], "relic", 20)


@check("part_pearls", scenes=(items(pearl=0),), limit=3600)
def part_pearls(runs, _):
    delivered(runs[0], "pearl", 100)


@check("part_coins", scenes=(items(coin=0),), limit=7200)
def part_coins(runs, _):
    delivered(runs[0], "coin", 200)


@check("part_make", scenes=(items(engine=0),), limit=7200)
def part_make(runs, _):
    delivered(runs[0], "engine", 1)


# ------------------------------------------------------------- Funkrätsel
@check("first_signal")
def first_signal(runs, _):
    run = runs[0]
    want(any(e["args"][0] == "beacon" and e["value"] for e in run.all("build")), "Dein Programm baut noch keine Boje.", "Your program does not build a buoy yet.")
    signals = [v for v in run.values("receive") if v]
    want(signals, "Beim Abholen ist noch kein Signal da. Die Boje braucht etwas Zeit, warte 7 Sekunden.", "There is no signal yet when you fetch it. The buoy needs some time, wait for 7 seconds.")
    shown(run, signals[0][0], "Zeig das Signal an.", "Show the signal.")


@check("unpack", scenes=(device("beacon", signal=SIGNALS[0]),))
def unpack(runs, _):
    prints(runs[0])
    want(runs[0].shows("sum") and runs[0].shows("[3, 14, 5]") and len(runs[0].lines) > 1, "Zeig beide Teile einzeln an: den Namen der Aufgabe und die Daten.",
         "Show both parts separately: the name of the task and the data.")


@check("numbers")
def numbers(runs, source):
    prints(runs[0])
    lists = source.numbers(3)
    want(lists, "In deiner Liste sollen drei Zahlen stehen.", "Your list should contain three numbers.")
    want(any(runs[0].shows(sum(v)) and runs[0].shows(max(v)) for v in lists), "Zeig beides an: die Summe und die größte Zahl deiner Liste.", "Show both: the sum and the largest number of your list.")


@check("backwards")
def backwards(runs, source):
    prints(runs[0])
    want(any(len(w) > 1 and w[::-1] in runs[0].text for w in source.literals(str)), "In der Ausgabe steht noch kein Wort rückwärts.", "The output does not show a word backwards yet.")


@check("puzzle", scenes=tuple(device("beacon", signal=s) for s in SIGNALS))
def puzzle(runs, _):
    for run, (name, *_) in zip(runs, SIGNALS):
        want(run.values("send")[:1] == [True], f"Bei der Aufgabe „{name}“ kommt noch keine richtige Antwort an.", f"The task “{name}” does not get the right answer yet.")


@check("nothing", scenes=(device("beacon", signal=SIGNALS[0]), poor))
def nothing(runs, _):
    speaks(*runs)
    differ(runs[:1], runs[1:], "Die Ausgabe ist immer gleich, egal ob ein Signal da ist.", "The output is always the same, whether there is a signal or not.")


def probed(runs):
    want(runs[0].tested, "Dein Befehl braucht eine Angabe und muss eine Antwort zurückgeben.", "Your command needs a value and has to return an answer.")
    for call, wanted, got, right in runs[0].tested:
        want(right, f"{call} antwortet mit {got}, richtig wäre {wanted}.", f"{call} answers {got}, it should be {wanted}.")


@check("return", cases=lambda sources: command(sources, {"4": "8", "15": "30"}))
def returned(runs, _):
    prints(runs[0])
    probed(runs)


@check("solve", scenes=tuple(device("beacon", signal=s) for s in SIGNALS), limit=90)
def solve(runs, _):
    puzzle(runs, None)
    want(all(len(r.all("send")) > 2 and all(r.values("send")) for r in runs), "Dein Programm soll immer weiter Rätsel lösen, jedes richtig.",
         "Your program should keep solving puzzles, every one correctly.")


# ------------------------------------------------------------- Wracks
@check("ping")
def ping(runs, _):
    shown(runs[0], runs[0].values("sonar")[0] if runs[0].all("sonar") else "?", "Zeig die Entfernung an, die das Sonar meldet.", "Show the distance that the sonar reports.")


@check("warmer", scenes=AROUND)
def warmer(runs, _):
    closer, further = [], []
    for run in runs:
        steps = [e for e in run.all("sonar", "move") if e["op"] == "sonar" or e["value"]]
        want(re.fullmatch("s+ms+", "".join(e["op"][0] for e in steps)), "Die Reihenfolge ist: Entfernung merken, ein Feld fahren, noch einmal fragen.",
             "The order is: remember the distance, go one tile, ask again.")
        (closer if steps[-1]["value"] < steps[0]["value"] else further).append(run)
    speaks(*closer)
    differ(closer, further, "Die Ausgabe passt noch nicht dazu, ob die Drohne näher gekommen ist.", "The output does not match yet whether the drone came closer.")


@check("wreck", scenes=(relic(2, 1), both(relic(1, 3), at(-1, -1))), limit=600)
def wreck(runs, _):
    want(all(r.gained("relic") for r in runs), "Deine Drohne findet das Wrack noch nicht überall im Gebiet.", "Your drone does not find the wreck everywhere in the area yet.")
    want(all(all(r.values("salvage")) for r in runs), "Die Drohne soll nur bergen, wenn sie genau über dem Wrack steht.", "The drone should only salvage when it is exactly above the wreck.")


@check("stop_early", scenes=AROUND)
def stop_early(runs, _):
    ends(*runs)
    want(all(r.all("move") for r in runs), "Benutz deinen neuen Befehl auch.", "Use your new command as well.")
    for run in runs:
        x, y = run.world.relic
        now = abs(run.spot[0] - x) + abs(run.spot[1] - y)
        want(now <= min(run.values("sonar"), default=0), "Wird es kälter, soll die Drohne genau einen Schritt zurückfahren und dann aufhören.",
             "If it gets colder, the drone should go exactly one step back and then stop.")
    want(any(run.spot == run.world.relic for run in runs), "Wird es wärmer, soll die Drohne weiterfahren und nicht umkehren.",
         "If it gets warmer, the drone should keep going and not turn back.")


# ------------------------------------------------------------- Vorausplanen
@check("directions")
def directions(runs, _):
    want(runs[0].path().replace("c", "") == "NESW", "Die Drohne soll hoch, rechts, runter und links fahren, in dieser Reihenfolge.", "The drone should go up, right, down and left, in this order.")


@check("pairs")
def pairs(runs, _):
    entries = [line for line in runs[0].lines if "Upgrade." in line and re.search(r"\d", line)]
    want(len(entries) > 1, "Zeig beide Einträge an, jeden mit Upgrade und Stufe.", "Show both entries, each with upgrade and level.")


def amounts(run, table):
    prints(run)
    want(all(any(f"Item.{item.upper()}" in line and shown_in(line, n) for line in run.lines) for item, n in table.items()),
         "Zeig alles an: jedes Teil und wie viel davon.", "Show everything: each part and how many of it.")


@check("cost")
def cost(runs, _):
    found = [e["value"] for e in runs[0].all("get_cost") if e["args"] == ["upgrade", "fleet"]]
    want(found, "Nachschlagen sollst du die Flotte, also Upgrade.FLEET.", "You should look up the fleet, so Upgrade.FLEET.")
    amounts(runs[0], found[0])


@check("table")
def table(runs, source):
    prints(runs[0])
    tables = [t for t in source.literals(dict) if len(t) > 2]
    want(tables, "In deiner Tabelle sollen drei Dinge stehen.", "Your table should contain three things.")
    want(any(runs[0].shows(v) for t in tables for v in t.values()), "Zeig die Zahl an, die zu einem deiner Dinge gehört.", "Show the number that belongs to one of your things.")


@check("entry", scenes=(device("drill", 1),))
def entry(runs, _):
    run = runs[0]
    seen = {(e["x"], e["y"]): e["value"] for e in run.all("look")}
    want(len(seen) > 2, "Die Drohne soll auf drei verschiedenen Feldern nachsehen.", "The drone should look at three different tiles.")
    prints(run)
    last = run.lines[-1]
    want("{" in last and "}" in last, "Zeig am Ende die ganze Tabelle an.", "Show the whole table at the end.")
    want(last.count(":") >= 3 and last.count("Thing.") >= 3 and "Thing.DRILL" in last, "In deiner Tabelle soll für jedes der drei Felder stehen, was dort ist.",
         "Your table should say for each of the three tiles what is there.")


@check("supply", scenes=(items(nodule=0),), limit=3000)
def supply(runs, _):
    run = runs[0]
    want(run.gained("nodule"), "Deine Drohne sammelt dabei noch nichts ein.", "Your drone does not collect anything yet.")
    want(run.ended or len(run.gained("nodule")) > 50, "Dein Befehl hört nicht auf, obwohl genug da ist.", "Your command does not stop although there is enough.")


@check("countdown")
def countdown(runs, _):
    numbers = counted(runs[0])
    want(numbers[-1:] == [0], "Der Countdown soll bei 0 enden.", "The countdown should end at 0.")
    want(len(numbers) > 1 and numbers == list(range(numbers[0], -1, -1)), "Jede Zahl soll um 1 kleiner sein als die davor.", "Every number should be 1 less than the one before.")


@check("outside")
def outside(runs, _):
    number = len(runs[0].all("collect"))
    want(number == 3, f"Dein Befehl soll 3-mal sammeln. Bei dir {_are(number)} es {number}-mal.", f"Your command should collect 3 times. Yours does it {number}×.")
    shown(runs[0], 3, "Zeig am Ende den Zähler an. Er sollte bei 3 stehen.", "Show the counter at the end. It should be at 3.")


# ------------------------------------------------------------- Flotte
def two_columns(run):
    drones = {e["drone"] for e in run.events}
    want(len(drones) > 1, "Es arbeitet noch keine zweite Drohne mit.", "There is no second drone working yet.")
    places = {d: Counter(e["x"] for e in run.all("collect", drone=d)) for d in drones}
    want(all(places.values()), "Beide Drohnen sollen sammeln.", "Both drones should collect.")
    homes = {d: c.most_common(1)[0][0] for d, c in places.items()}
    want(len(set(homes.values())) > 1, "Beide Drohnen arbeiten in derselben Spalte.", "Both drones work in the same column.")
    for drone, x in homes.items():
        way = run.path(drone).replace("c", "").lstrip("EW")
        want("NS" in way and "SN" in way, "Jede Drohne soll immer wieder hoch und runter fahren.", "Each drone should keep going up and down.")
        want(not re.search("[NS][NS]", run.path(drone)[-30:]), "Die Drohnen sollen auf jedem Feld sammeln, beim Hochfahren und beim Runterfahren.",
             "The drones should collect on every tile, on the way up and on the way down.")
        want(len({y for a, y in run.tiles(drone) if a == x}) >= run.world.size - 1, "Jede Drohne soll ihre ganze Spalte abfahren.", "Each drone should cover its whole column.")
    want(not any(e["op"] == "finish" for e in run.events), "Beide Drohnen sollen ohne Ende weiterarbeiten.", "Both drones should keep working forever.")
    return homes


@check("second_drone")
def second_drone(runs, _):
    two_columns(runs[0])


@check("briefing", scenes=(None, at(-1, -1)), limit=90)
def briefing(runs, _):
    homes = [two_columns(run) for run in runs]
    want(all(h[0] == 2 and 1 in h.values() for h in homes), "Die zweite Drohne soll in Spalte 1 arbeiten und deine eigene in Spalte 2.", "The second drone should work in column 1 and your own in column 2.")


# ------------------------------------------------------------- Texte und Listen
def readings(run, number):
    """Was das Sonar gemessen hat, wenn die Drohne dafür weit genug gefahren ist."""
    places = {(e["x"], e["y"]) for e in run.all("sonar")}
    want(len(places) >= number, f"Miss auf {number} verschiedenen Feldern. Bei dir {_are(len(places))} es {len(places)}.", f"Measure on {number} different tiles. Yours are {len(places)}.")
    return run.values("sonar")


@check("sorting", scenes=(relic(1, 0),))
def sorting(runs, _):
    found = readings(runs[0], 3)
    prints(runs[0])
    want(any(str(sorted(found, reverse=down)) in runs[0].text for down in (False, True)), "Zeig die sortierte Liste mit deinen Messwerten an.", "Show the sorted list of your readings.")


@check("letters")
def letters(runs, source):
    prints(runs[0])
    words = source.literals(str)
    want(any(runs[0].shows(word.count(letter)) for word in words if len(word) > 1 for letter in words if len(letter) == 1),
         "In der Ausgabe steht noch nicht, wie oft der Buchstabe in deinem Wort vorkommt.", "The output does not show yet how often the letter occurs in your word.")


@check("alphabet")
def alphabet(runs, source):
    prints(runs[0])
    want(puzzles.ALPHABET in source.literals(str) or "ascii_lowercase" in source.names(), "Das Alphabet ist noch nicht vollständig: a bis z, klein und ohne Lücken.", "The alphabet is not complete yet: a to z, lower case and without gaps.")
    want(runs[0].shows(2), "Zeig an, an welcher Stelle das c steht.", "Show at which place the c stands.")
    want(runs[0].shows("f"), "Zeig an, welcher Buchstabe an Stelle 5 steht.", "Show which letter stands at place 5.")


def travels(run, way, german, english):
    want(run.path().replace("c", "") == way, german, english)


@check("each_letter")
def each_letter(runs, _):
    travels(runs[0], "NNEE", "Die Drohne soll genau die Route „nnee“ fahren: zweimal hoch, dann zweimal nach rechts.", "The drone should travel exactly the route “nnee”: up twice, then right twice.")


@check("glue")
def glue(runs, source):
    prints(runs[0])
    want(3 in source.rounds(), "Häng genau dreimal etwas an.", "Add something exactly three times.")
    want(len(runs[0].lines[-1].strip()) > 2, "Zeig am Ende den fertigen Text an.", "Show the finished text at the end.")


@check("contains", "own_file")
def something(runs, _):
    prints(runs[0])


@check("cut")
def cut(runs, source):
    prints(runs[0])
    want(any(len(w) > 3 and line.strip().endswith(w[:3]) for w in source.literals(str) for line in runs[0].lines), "Angezeigt werden sollen nur die ersten drei Buchstaben deines Wortes.",
         "It should show only the first three letters of your word.")


@check("split")
def split(runs, _):
    travels(runs[0], "NEN", "Die Drohne soll genau die Route „north,east,north“ fahren: hoch, rechts, hoch.", "The drone should travel exactly the route “north,east,north”: up, right, up.")


@check("coordinates", scenes=(at(0, 0), at(4, 4)))
def coordinates(runs, _):
    want(all(r.spot == (3, 2) for r in runs), "Die Drohne soll am Ende in Spalte 3 und Zeile 2 stehen, egal wo sie losfährt.", "In the end the drone should be in column 3 and row 2, no matter where it starts.")


@check("join")
def join(runs, source):
    prints(runs[0])
    want(any(len(w) == 3 and re.search(r"\s*\+\s*".join(map(re.escape, w)), runs[0].text) for w in source.words(3)),
         "Zwischen allen drei Wörtern soll ein Pluszeichen stehen.", "There should be a plus sign between all three words.")


@check("is_prime", cases=lambda sources: command(sources, {"7": "True", "4": "False", "2": "True", "9": "False"}))
def is_prime(runs, _):
    want(runs[0].shows("True"), "Probier deinen Befehl mit der 7 aus und zeig die Antwort an.", "Try your command with 7 and show the answer.")
    probed(runs)


@check("gather", scenes=(relic(5, 0),))
def gather(runs, _):
    found = readings(runs[0], 5)
    prints(runs[0])
    want(any(str(found[:n]) in runs[0].lines[-1] for n in range(5, len(found) + 1)), "Zeig am Ende die ganze Liste mit allen fünf Messwerten an.", "Show the whole list with all five readings at the end.")


@check("replace")
def replace(runs, source):
    prints(runs[0])
    texts = source.literals(str)
    want(any("." in t.strip(".") and t.replace(".", "") in runs[0].text for t in texts), "Zeig deinen Text ganz ohne Punkte an.", "Show your text without any dots.")
    want(any(runs[0].shows(len(t)) for t in texts if len(t) > 1), "Zeig auch an, wie viele Zeichen das Wort hat.", "Also show how many characters the word has.")


@check("places", scenes=(relic(4, 0),))
def places(runs, _):
    found = readings(runs[0], 3)
    shown(runs[0], found[2], "Zeig am Ende den dritten Messwert an, also den letzten in der Liste.", "Show the third reading at the end, which is the last one in the list.")


@check("numbered")
def numbered(runs, _):
    travels(runs[0], "NESW", "Die Drohne soll hoch, rechts, runter und links fahren, in dieser Reihenfolge.", "The drone should go up, right, down and left, in this order.")
    want(any(all(runs[0].shows(n + first) for n in range(4)) for first in (0, 1)), "Zeig bei jeder Fahrt ihre Nummer an.", "Show the number of every trip.")


@check("kinds", scenes=(both(device("drill", 2), device("crystal", 3, 5), device("drill", 4)),))
def kinds(runs, _):
    run = runs[0]
    want(len({(e["x"], e["y"]) for e in run.all("look")}) >= run.world.size, "Die Drohne soll auf jedem Feld der Zeile nachsehen.", "The drone should look at every tile of the row.")
    shown(run, 3, "Zeig an, wie viele verschiedene Dinge es sind. Auf dem Testfeld sind es 3.", "Show how many different things there are. On the test field there are 3.")


# ------------------------------------------------------------- Muscheln
def mussels(run, number):
    built = {(e["x"], e["y"]) for e in run.all("build") if e["args"][0] == "mussel" and e["value"]}
    want(len(built) >= number, "Es fehlt noch eine Muschel.", "There is still a mussel missing.")


@check("first_mussel")
def first_mussel(runs, _):
    mussels(runs[0], 1)
    sizes = [v for v in runs[0].values("measure") if v is not None]
    want(sizes, "Miss die Muschel erst, wenn sie gebaut ist.", "Only measure the mussel once it is built.")
    shown(runs[0], sizes[0], "Zeig an, wie groß die Muschel ist.", "Show how big the mussel is.")


@check("swap")
def swap(runs, _):
    mussels(runs[0], 2)
    want(any(runs[0].values("swap")), "Das Tauschen klappt noch nicht. Die Drohne muss auf der einen Muschel stehen und zur anderen hin tauschen.",
         "Swapping does not work yet. The drone has to stand on one mussel and swap towards the other.")


def two_mussels(left, right, start):
    return both(device("mussel", 0, freq=left), device("mussel", 1, freq=right), at(start, 0))


# Die Drohne steht nach der Mission davor auf der rechten Muschel. Wer links anfängt, hat aber auch recht.
@check("swap_if", scenes=(two_mussels(3, 7, 1), two_mussels(7, 3, 1), two_mussels(3, 7, 0), two_mussels(7, 3, 0)), either=True)
def swap_if(runs, _):
    right = [not run.error and [run.world.cells[0][x].freq for x in (0, 1)] == [3, 7] and any(v is not None for v in run.values("measure")) for run in runs]
    want(all(right[:2]) or all(right[2:]), "Am Ende liegt die größere Muschel noch nicht immer rechts.", "The bigger mussel is not always on the right at the end yet.")


def bed(world):
    for x, freq in enumerate((9, 3, 5, 2, 8, 1, 7, 4, 6, 2, 3, 1)[:world.size]):
        device("mussel", x, freq=freq)(world)


# Die Muschelreihe baut das Programm entweder selbst, oder sie steht schon da
@check("sort_round", scenes=(None, None, None, bed), limit=300, either=True)
def sort_round(runs, _):
    def biggest_is_last(run):
        row = run.world.cells[0]
        return not run.error and all(c.kind == "mussel" for c in row) and row[-1].freq == max(c.freq for c in row)
    want(all(map(biggest_is_last, runs[:3])) or biggest_is_last(runs[3]), "Am Ende liegt die größte Muschel noch nicht ganz rechts.", "The biggest mussel is not at the far right at the end yet.")


# ------------------------------------------------------------- Handel
@check("price", limit=120)
def price(runs, _):
    run = runs[0]
    asked = run.all("get_price")
    want(asked and all(e["args"][0] == "ore" for e in asked), "Gefragt ist der Preis von Erz.", "The price of ore is wanted.")
    want(len(asked) == 10, f"Der Preis soll 10-mal erscheinen. Bei dir {_are(len(asked))} es {len(asked)}-mal.", f"The price should appear 10 times. Yours appears {len(asked)}×.")
    want(all(run.shows(e["value"]) for e in asked), "Zeig jeden Preis an.", "Show every price.")
    for a, b in zip(asked, asked[1:]):
        waited(run.waits(a["time"], b["time"]), 5)


@check("first_sale")
def first_sale(runs, _):
    sales = runs[0].all("sell")
    want(sales and sales[0]["args"] == ["ore", 1000], "Verkauft werden sollen 1.000 Erz.", "It should sell 1,000 ore.")
    shown(runs[0], sales[0]["value"], "Zeig an, wie viele Münzen du bekommen hast.", "Show how many coins you got.")


@check("sell", limit=900)
def sell(runs, _):
    run, last = runs[0], 0
    want(not run.ended, "Dein Programm soll ohne Ende weiterlaufen.", "Your program should keep running forever.")
    want(run.all("sell"), "Dein Programm verkauft nie etwas.", "Your program never sells anything.")
    for e in run.all("get_price", "sell"):
        if e["op"] == "get_price":
            last = e["value"]
        else:
            want(e["args"] == ["ore", 1000], "Verkauft werden sollen immer 1.000 Erz.", "It should always sell 1,000 ore.")
            want(last > 0.01, "Dein Programm verkauft auch dann, wenn der Preis nicht über 0.01 liegt.", "Your program also sells when the price is not above 0.01.")


# ------------------------------------------------------------- Fertige Werkzeuge, Eingaben, Dateien
@check("dice")
def dice(runs, _):
    found = counted(runs[0])
    want(len(found) == 5, f"Dein Programm soll 5-mal würfeln. Bei dir erscheinen {len(found)} Zahlen.", f"Your program should roll 5 times. Yours shows {len(found)} numbers.")
    want(all(1 <= n <= 6 for n in found), "Ein Würfel zeigt nur die Zahlen 1 bis 6.", "A die only shows the numbers 1 to 6.")


@check("ask_name", answers=("Nixe Qwert",))
def ask_name(runs, _):
    want(runs[0].shows("Nixe Qwert"), "In der Begrüßung steht der eingetippte Name noch nicht.", "The greeting does not contain the typed name yet.")


@check("ask_number", scenes=(None, None), answers=lambda number: ("3", "5")[number:] * 5)
def ask_number(runs, _):
    for run, right in zip(runs, (3, 5)):
        number = len([e for e in run.all("move") if e["args"][0] == "East"])
        want(number == right, f"Auf die Antwort {right} soll die Drohne {right}-mal nach rechts fahren. Bei dir {_are(number)} es {number}-mal.",
             f"For the answer {right} the drone should move right {right}×. Yours does it {number}×.")


@check("guess", answers=lambda number: [str(n) for n in (range(20, 0, -1) if number % 2 else range(1, 21))], scenes=(None,) * 6)
def guess(runs, _):
    ends(*runs)
    want(all(len(r.lines) >= len(r.all("input")) for r in runs), "Nach jedem Versuch soll dein Programm etwas dazu sagen.", "Your program should say something after every try.")
    want(len({len(r.all("input")) for r in runs}) > 1, "Die gesuchte Zahl soll jedes Mal eine andere sein.", "The number to guess should be different each time.")
    # Was vor dem ersten Versuch steht, ist eine Begrüßung und sagt nichts darüber, ob die Zahl zu klein oder zu groß war
    low, high = ({line for r in runs[start::2] for line in r.lines_after("input")[:-1] if len(r.all("input")) > 1} for start in (0, 1))
    want(not low & high, "Dein Programm sagt dasselbe, egal ob die Zahl zu klein oder zu groß war.", "Your program says the same, whether the number was too small or too big.")


@check("write_file", scenes=(device("drill"),))
def write_file(runs, _):
    want("log.txt" in runs[0].files, "Die Datei soll log.txt heißen.", "The file should be called log.txt.")
    want("Thing.DRILL" in runs[0].files["log.txt"], "In der Datei steht noch nicht, was unter der Drohne ist.", "The file does not say yet what is below the drone.")


@check("cargo", limit=600)
def cargo(runs, _):
    run = runs[0]
    number = sum(1 for e in run.all("collect") if e["value"])
    ends(run)
    want(number == 5, f"Nach 5 gelungenen Ernten ist der Tank voll. Bei dir {_are(number)} es {number}.", f"After 5 successful harvests the tank is full. Yours has {number}.")
    want(run.all("move"), "Die Drohne soll dabei auch fahren.", "The drone should travel, too.")
    shown(run, 5, "Zeig am Ende den Füllstand an.", "Show the level at the end.")


@check("read_file", files={"log.txt": "Tag 7: alles ruhig"})
def read_file(runs, _):
    shown(runs[0], "Tag 7: alles ruhig", "Angezeigt werden soll, was in log.txt steht.", "It should show what log.txt contains.")


@check("start_count", starts=3)
def start_count(runs, _):
    for number, run in enumerate(runs, 1):
        shown(run, number, f"Beim {number}. Start soll auch {number} in der Ausgabe stehen.", f"At start number {number} the output should say {number}.")


# ------------------------------------------------------------- Werkstatt
@check("first_part")
def first_part(runs, _):
    want(runs[0].gained("alloy"), "Die Werkstatt stellt noch keine Legierung her.", "The workshop does not make an alloy yet.")


@check("recipe")
def recipe(runs, _):
    found = [e["value"] for e in runs[0].all("get_recipe") if e["args"][0] == "engine"]
    want(found, "Gefragt ist der Bauplan für den Motor, also Item.ENGINE.", "The recipe for the engine is wanted, so Item.ENGINE.")
    amounts(runs[0], found[0])


# ------------------------------------------------------------- Projekte (projects.py): nur das Ergebnis zählt
def harvests(run, item):
    return [e for e in run.events if e["op"] == "collect" and e["gain"].get(item)]


@check("report_home")
def project_report_home(runs, _):
    run = runs[0]
    prints(run)
    want(run.all("print", "collect")[0]["op"] == "print", "Zuerst soll deine Drohne dich begrüßen.", "First your drone should greet you.")
    got = len(harvests(run, "nodule"))
    want(got >= 5, f"Deine Drohne hat erst {got} von 5 Knollen gesammelt. Lass ihr nach jedem Sammeln Zeit, damit etwas nachwächst.",
         f"Your drone has only collected {got} of 5 nodules. Give it time after each collect so that something grows back.")
    ends(run)
    want(run.all("print", "collect")[-1]["op"] == "print" and shown_in(run.lines[-1], run.world.items["nodule"]),
         "Zeig ganz am Ende an, wie viele Knollen jetzt im Lager sind.", "Show at the very end how many nodules are in the store now.")


@check("round_trip")
def project_round_trip(runs, _):
    run = runs[0]
    ends(run)
    places = len({(e["x"], e["y"]) for e in harvests(run, "nodule")})
    want(places >= 6, f"Gesammelt hat deine Drohne auf {places} verschiedenen Feldern. Es sollen mindestens 6 sein.", f"Your drone collected on {places} different tiles. It should be at least 6.")
    want(run.spot == (0, 0), "Am Ende soll deine Drohne wieder dort stehen, wo sie losgefahren ist.", "At the end your drone should be back where it started.")


@check("careful", scenes=(None, unripe))
def project_careful(runs, _):
    ends(*runs)
    want(all(all(r.values("collect")) for r in runs), "Deine Drohne sammelt auch dort, wo nichts reif ist.", "Your drone also collects where nothing is ripe.")
    want(all(len(re.sub("c", "", r.path())) >= 3 for r in runs), "Deine Drohne soll über mindestens vier Felder fahren.", "Your drone should travel over at least four tiles.")
    want(len(harvests(runs[0], "nodule")) > 0, "Ist etwas reif, soll deine Drohne es einsammeln.", "If something is ripe, your drone should collect it.")
    for run in runs:
        shown(run, sum(e["gain"]["nodule"] for e in harvests(run, "nodule")), "In der Ausgabe steht noch nicht, wie viele Knollen neu dazugekommen sind.",
              "The output does not show yet how many nodules are new.")


@check("shift", limit=120)
def project_shift(runs, _):
    run = runs[0]
    ore, nodules = len(harvests(run, "ore")), len(harvests(run, "nodule"))
    want(ore >= 2, f"Erz hat deine Drohne bisher {ore}-mal gefördert. Es soll zweimal sein.", f"So far your drone has mined ore {ore}×. It should be twice.")
    want(nodules >= 10, f"Nebenbei sind {nodules} Knollen zusammengekommen. Es sollen mindestens 10 sein.", f"{nodules} nodules were collected on the side. It should be at least 10.")
    want(run.ended, "Nach zwei Minuten arbeitet deine Drohne immer noch. Sie soll vorher fertig sein.", "After two minutes your drone is still working. It should be finished before that.")
    shown(run, run.world.items["ore"], "Zeig am Ende an, wie viel Erz im Lager ist.", "Show at the end how much ore is in the store.")


@check("two_columns", limit=240)
def project_two_columns(runs, _):
    run = runs[0]
    mine = {(e["x"], e["y"]) for e in harvests(run, "ore")}
    want(len({x for x, _ in mine}) <= 1, "Dein Bergwerk soll nur in einer einzigen Spalte stehen.", "Your mine should only be in a single column.")
    want(len(mine) >= 3, f"Erz kommt bisher von {len(mine)} Feldern des Bergwerks. Es sollen mindestens 3 sein.", f"So far ore comes from {len(mine)} tiles of the mine. It should be at least 3.")
    column = next(iter(mine))[0]
    garden = Counter(e["x"] for e in harvests(run, "nodule") if e["x"] != column)
    most = max(garden.values(), default=0)
    want(most >= 8, f"Aus dem Garten kamen {most} Knollen. Es sollen mindestens 8 sein, alle aus derselben Spalte.", f"{most} nodules came from the garden. It should be at least 8, all from the same column.")


@check("mirror", limit=900)
def project_mirror(runs, _):
    run = runs[0]
    ends(run)
    rows = [[cell.kind == "drill" for cell in row] for row in run.world.cells]
    drills = sum(map(sum, rows))
    want(drills >= 6, f"In deinem Muster stehen {drills} Bohrer. Es sollen mindestens 6 sein.", f"Your pattern has {drills} drills. It should be at least 6.")
    want(sum(map(len, rows)) - drills >= 6, "Mindestens 6 Felder sollen ohne Bohrer bleiben, sonst sieht man kein Muster.", "At least 6 tiles should stay without a drill, otherwise there is no pattern to see.")
    odd = next((y for y, row in enumerate(rows) if row != row[::-1]), None)
    want(odd is None, f"In Zeile {odd} sieht es links anders aus als rechts. Gezählt wird ab 0, von unten.", f"In row {odd} the left looks different from the right. Rows are counted from 0, starting at the bottom.")


@check("dive_log")
def project_dive_log(runs, source):
    run = runs[0]
    lists = source.numbers(5)
    want(lists, "Dein Programm braucht eine Liste mit mindestens fünf Tiefen.", "Your program needs a list with at least five depths.")
    prints(run)
    depths = max(lists, key=lambda found: sum(run.shows(n) for n in _facts(found)))
    deepest, total, deep = _facts(depths)
    want(run.shows(deepest), "In der Ausgabe fehlt noch, wie tief der tiefste Tauchgang war.", "The output does not show yet how deep the deepest dive was.")
    want(run.shows(total), "In der Ausgabe fehlt noch, wie tief alle zusammen waren.", "The output does not show yet how deep all of them were together.")
    want(run.shows(deep), "In der Ausgabe fehlt noch, wie viele Tauchgänge tiefer als 20 Meter gingen.", "The output does not show yet how many dives went deeper than 20 metres.")


def _facts(depths):
    return tidy(max(depths)), tidy(sum(depths)), sum(n > 20 for n in depths)


@check("treasure", scenes=(relic(2, 1), both(relic(1, 3), at(-1, -1)), relic(4, 3)), limit=600)
def project_treasure(runs, _):
    want(all(harvests_of(r) for r in runs), "Deine Drohne findet das Wrack noch nicht überall im Gebiet.", "Your drone does not find the wreck everywhere in the area yet.")
    ends(*runs)
    for run in runs:
        found = harvests_of(run)[0]
        want(run.shows(found["x"]) and run.shows(found["y"]), "In der Ausgabe fehlen noch die Spalte und die Zeile, in der das Wrack lag.",
             "The output does not show yet in which column and row the wreck was.")


def harvests_of(run):
    return run.gained("relic")


@check("inventory", scenes=(both(device("drill", 1), device("drill", 3)), both(device("crystal", 0), device("drill", 2), device("crystal", 4), device("crystal", 3))), limit=600)
def project_inventory(runs, _):
    ends(*runs)
    want(not any(r.all("collect", "remove", "build") for r in runs), "Bei der Inventur soll deine Drohne nichts verändern, nur nachsehen.", "During the inventory your drone should not change anything, only look.")
    for run in runs:
        prints(run)
        numbers = Counter(cell.kind for row in run.world.cells for cell in row)
        want(all(run.shows(n) for n in numbers.values()), "Die Zahlen stimmen noch nicht ganz. Zählt deine Drohne wirklich jedes Feld, und jedes nur einmal?",
             "The numbers are not quite right yet. Does your drone really count every tile, and each one only once?")


@check("teamwork", limit=120)
def project_teamwork(runs, _):
    run = runs[0]
    crew = {e["drone"] for e in run.events if e["op"] == "collect"}
    want(len(crew) > 1, "Bisher arbeitet nur eine Drohne. Starte eine zweite.", "So far only one drone is working. Launch a second one.")
    ore, nodules = (Counter(e["drone"] for e in harvests(run, item)) for item in ("ore", "nodule"))
    pairs = [(a, b) for a in crew for b in crew if a != b and ore[a] >= 2 and nodules[b] >= 8]
    want(pairs, "Eine Drohne soll mindestens zwei Ladungen Erz fördern und eine andere mindestens 8 Knollen sammeln. In zwei Minuten reicht es noch nicht.",
         "One drone should mine at least two loads of ore and another one collect at least 8 nodules. Two minutes are not enough yet.")
    want(any(not run.tiles(a) & run.tiles(b) for a, b in pairs), "Beide Drohnen arbeiten noch auf denselben Feldern. Gib jeder ihren eigenen Teil.", "Both drones still work on the same tiles. Give each one its own part.")


@check("messenger")
def project_messenger(runs, source):
    run = runs[0]
    prints(run)
    texts = sorted((t.strip() for t in source.literals(str) if len(re.findall(r"[^\W\d_]", t)) >= 4), key=len, reverse=True)
    secret, readable = [], []
    for i, line in enumerate(run.lines):
        rest = line
        for t in texts:   # was so im Programm steht, ist nicht geheim, auch nicht die Beschriftung davor
            rest = rest.replace(t, "")
        if len(re.findall(r"\w", rest)) >= 4:
            secret.append(i)
        elif rest != line:
            readable.append(i)
    want(secret, "Dein Programm zeigt noch keinen geheimen Text an.", "Your program does not show any secret text yet.")
    want(any(i > secret[0] for i in readable), "Nach dem geheimen Text soll deine Nachricht noch einmal lesbar erscheinen.", "After the secret text your message should appear readable once more.")


@check("bars", scenes=(items(nodule=300, ore=600, crystal=1000), items(nodule=900, ore=200, crystal=500)))
def project_bars(runs, _):
    for run in runs:
        prints(run)
        long = [max((len(m[0]) for m in re.finditer(r"([^\s\w])\1+|([^\W\d])\2\2+", line)), default=0) for line in run.lines]
        long = [n for n in long if n]
        want(len(long) == 3, f"Es sollen drei Zeilen mit einem Balken sein. Bei dir {_are(len(long))} es {len(long)}.", f"There should be three lines with a bar. Yours has {len(long)}.")
        want(long == sorted(long, reverse=True), "Der längste Balken soll oben stehen.", "The longest bar should be at the top.")
        stock = sorted((run.world.items[i] for i in ("nodule", "ore", "crystal")), reverse=True)
        want(runs[0].text != runs[1].text, "Deine Balken sind immer gleich, egal was im Lager ist.", "Your bars are always the same, no matter what is in the store.")
        want(all(abs(n - long[0] * have / stock[0]) <= 1.5 for n, have in zip(long, stock)), "Die Längen passen noch nicht zu den Mengen. Doppelt so viel soll auch doppelt so lang sein.",
             "The lengths do not match the amounts yet. Twice as much should also be twice as long.")


@check("quiz", starts=2)
def project_quiz(runs, _):
    for run in runs:
        asked = len(run.all("input"))
        want(asked >= 3, f"Dein Quiz stellt {asked} Fragen. Es sollen mindestens 3 sein.", f"Your quiz asks {asked} questions. It should be at least 3.")
        ends(run)
        want(run.all("print", "input")[-1]["op"] == "print" and re.search(r"\d", run.text), "Zeig am Ende an, wie viele Antworten richtig waren.", "Show at the end how many answers were right.")
    kept = [n for text in runs[0].files.values() for n in re.findall(r"\d+", text)]
    want(kept, "Dein Bestwert steht noch in keiner Datei.", "Your best score is not in any file yet.")
    want(any(runs[1].shows(n) for n in kept), "Beim zweiten Start zeigt dein Quiz den Bestwert aus der Datei noch nicht an.", "When started a second time, your quiz does not show the best score from the file yet.")


@check("aquarium")
def project_aquarium(runs, source):
    run = runs[0]
    plans = {n.name: sum(isinstance(part, ast.FunctionDef) and not part.name.startswith("__") for part in n.body) for n in source.nodes if isinstance(n, ast.ClassDef)}
    want(plans, "Dein Aquarium braucht einen eigenen Bauplan.", "Your aquarium needs a blueprint of its own.")
    want(max(plans.values()) >= 2, "Deine Tiere sollen mindestens zwei Dinge können.", "Your animals should be able to do at least two things.")
    want(sum(isinstance(n, ast.Call) and getattr(n.func, "id", None) in plans for n in source.nodes) >= 2, "In deinem Aquarium sollen mindestens zwei Tiere leben.", "At least two animals should live in your aquarium.")
    want(len(set(run.lines)) >= 3, "Lass deine Tiere mehr erzählen: mindestens drei verschiedene Zeilen.", "Let your animals tell you more: at least three different lines.")
