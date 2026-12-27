"""Startet den Spielercode als Prozess und taktet die Aktionen aller Drohnen.

Jede Drohne hat ihre eigene Uhr. Es ist immer die Drohne mit der frühesten Zeit dran,
und zwar erst, wenn von allen laufenden Drohnen die nächste Aktion bekannt ist.
"""
import itertools
import json
import os
import subprocess
import threading
import time
from collections import deque

from . import balance as B
from . import desktop, lang
from .lang import tr
from .world import Drone, GameError

# Diese Befehle sieht man, aber nur, wenn sie geklappt haben
VISIBLE = {"move", "collect", "build", "remove", "swap", "tune", "send", "salvage", "sell", "craft", "unlock"}
ERROR_COST = 0.1  # damit "while True: try/except" die Zeit nicht anhält


class Session:
    numbers = itertools.count(1)

    def __init__(self, world, script_dir, filename, step=False, realtime=True, max_time=None,
                 lock=None, bench=None, answers=(), trace=None, pace=1, stops=None):
        """bench: (Schlüssel der Mission, Fälle) für den Prüfstand. answers: Antworten auf input().
        trace: Liste, in der jede Aktion mitgeschrieben wird, siehe trials.py
        pace: Zeitraffer, so viele Spielsekunden vergehen in einer echten
        stops: Haltepunkte {Skript: [Zeile, ...]}"""
        self.world = world
        self.number = next(self.numbers)     # daran erkennt die Oberfläche einen neuen Start
        self.lock = lock or threading.RLock()
        self.realtime, self.max_time = realtime, max_time
        self.output = deque(maxlen=1000)     # (Art, Text)
        self.error = None
        self.asking = None                   # Frage von input(), auf die das Programm wartet
        self.bench, self.answers, self.trace = bench, list(answers), trace
        self.tested = None                   # Ergebnis des Prüfstands: [[Aufruf, soll, ist, richtig], ...]
        self.line = None                     # (Datei, Zeile) der Hauptdrohne
        self.paused = None                   # angehalten: die Variablen, wie sie in dieser Zeile sind
        self.running = True
        self.harvests = 0                    # wie oft collect() etwas gebracht hat
        self.asked = []               # wie die Fragen von if und while ausgingen, siehe runner._answers
        self.passes = 0                      # wie oft die Hauptschleife von vorn begonnen hat, zählt nur bis 2
        self.visible = False                 # hat man vom Programm irgendetwas gesehen?
        self.unbuilt = None                  # ... und dasselbe für ein build(), dem auch später keins folgte, das klappte
        self.futile = None                   # sonst der erste Befehl, der nicht geklappt hat: (Befehl, Angaben, Gerät, Sekunden bis reif)
        self.explained = False               # hat das Spiel dann schon gesagt, warum?
        self.ended = None                    # wann es zu Ende war (time.monotonic)
        self.stopped = False                 # vom Spieler angehalten, nicht von selbst zu Ende
        self.stops = stops or {}
        self._want = "next" if step else None   # "now": sofort anhalten, "next": vor der nächsten Zeile
        self._tracing = step                 # meldet das Programm gerade jede Zeile?
        self._busy = False                   # Wartet das Programm auf das Spiel? Dann kann es selbst nicht anhalten
        self._stop, self._go, self._wake = threading.Event(), threading.Event(), threading.Event()
        self._alive, self._pending, self._parked, self._finished = {0}, {}, {}, set()
        self._next_id = 1
        self.pace = pace
        self._pacing = threading.Lock()      # schützt pace, _target, _anchor und _want, wenn der Spieler mittendrin umschaltet oder anhält
        self._target = time.perf_counter()
        self._anchor = (world.time, self._target, 0.0)

        main = world.drones[0]
        main.time = world.time
        world.drones = {0: main}

        env = {k: v for k, v in os.environ.items() if not k.startswith("PYTHON")}
        env[desktop.CHILD] = "1"
        if trace is not None:
            env["WHILE_SUBMERGED_TRIAL"] = "1"
        if any(self.stops.values()):
            env["WHILE_SUBMERGED_STOPS"] = json.dumps(self.stops)
        self.process = subprocess.Popen(
            [*desktop.runner_command(), script_dir, filename, "1" if step else "0", lang.current,
             *([json.dumps(bench[1])] if bench else [])],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
            cwd=script_dir, env=env,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0), start_new_session=os.name != "nt")
        self._job = desktop.contain(self.process)
        self.thread = threading.Thread(target=self._loop, daemon=True)
        self.thread.start()

    # ------------------------------------------------- vom Fenster aufgerufen
    def stop(self):
        self.stopped = True
        self._stop.set()
        self._go.set()
        self._wake.set()
        self.process.kill()
        self.thread.join(2 if self.realtime else 20)

    def step(self):
        """Hält das laufende Programm sofort an, auch mitten in einem Befehl, oder führt eine Zeile aus."""
        with self._pacing:
            if self.paused is not None:
                self.paused, self._want = None, "next"
                self._go.set()
                return
            # Wer F10 schnell hintereinander drückt, will weiter Schritte machen und nicht mitten in einem davon anhalten
            soon = self._target - time.perf_counter() < 1 and 0 not in self._parked and self.asking is None
            if self._want == "next" and soon:
                return
            self._want = "now"
            self._wake.set()
            computing = not self._busy
        if computing:
            self._write({"halt": True})

    def resume(self):
        with self._pacing:
            self._want = self.paused = None
            self._go.set()

    def set_stops(self, stops):
        """Haltepunkte ändern, während das Programm läuft."""
        if stops != self.stops:
            self.stops = stops
            self._write({"stops": stops})

    def set_pace(self, pace):
        """Zeitraffer umschalten. Gilt sofort, auch mitten in einem langen wait()."""
        with self._pacing:
            now, (sim, wall, span) = time.perf_counter(), self._anchor
            done = min(span, max(0.0, now - wall) * self.pace)
            if span > done:
                self._anchor = (sim + done, now, span - done)
                self._target = now + (span - done) / pace
            self.pace = pace
            self._wake.set()

    def answer(self, text):
        """Antwort des Spielers auf input()."""
        with self.lock:
            if self.asking is None:
                return
            (drone, question), self.asking = self.asking, None
            self.output.append(("info", f"{question}{text}"))
        self._reply(drone, v=text)

    def view_time(self):
        """Spielzeit für flüssige Animationen zwischen zwei Aktionen."""
        sim, wall, span = self._anchor
        return sim + min(span, max(0.0, time.perf_counter() - wall) * self.pace)

    def silent(self):
        """Echte Sekunden, in denen das Programm nur rechnet und der Drohne nichts befiehlt."""
        _, wall, span = self._anchor
        waiting = self.realtime and self.running and self.paused is None and self.asking is None
        return max(0.0, time.perf_counter() - wall - span / self.pace) if waiting else 0.0

    # -------------------------------------------------------------- Ablauf
    def _reply(self, drone, **data):
        self._write({**data, "d": drone})

    def _write(self, data):
        try:
            self.process.stdin.write(json.dumps(data).encode() + b"\n")
            self.process.stdin.flush()
        except (OSError, ValueError):
            pass  # Prozess wurde gerade beendet

    def _loop(self):
        try:
            for raw in self.process.stdout:
                message = json.loads(raw)
                if "q" in message:
                    self.asked = message["q"]
                self._busy = True
                self._pending[message["d"]] = message
                while (self._pending and not self._stop.is_set()
                       and len(self._pending) + len(self._parked) == len(self._alive)):
                    self._advance()
                if self._stop.is_set() or not self._alive:
                    break
                if len(self._parked) == len(self._alive):
                    self._fail(tr("Alle Drohnen warten aufeinander. So geht es nie weiter.",
                                  "All drones are waiting for each other. This will never end."))
                    break
                with self._pacing:
                    self._busy = False
                    late = self._want == "now"   # der Wunsch kam, als es für diesen Befehl zu spät war
                if late:
                    self._write({"halt": True})
            else:
                if not self._stop.is_set():
                    self._fail(tr("Das Programm wurde unerwartet beendet.",
                                  "The program ended unexpectedly."))
        except Exception as e:   # nie ohne Meldung stehen bleiben
            self._fail(tr(f"Damit kann das Spiel nicht umgehen: {e!r}",
                          f"The game can't handle this: {e!r}"))
        finally:
            self._stop.set()
            self.process.kill()
            desktop.release(self._job)
            self.process.wait()
            for pipe in (self.process.stdin, self.process.stdout):
                try:
                    pipe.close()
                except OSError:
                    pass
            with self.lock:
                # Bei Stopp mitten in einer Aktion die schon gezeigte Zeit behalten
                if self.realtime:
                    self.world.time = max(self.world.time, self.view_time())
                self.world.drones = {0: self.world.drones[0]}
            self._anchor = (self.world.time, 0.0, 0.0)
            self.paused = self.asking = None
            self.ended = time.monotonic()
            self.running = False

    def _fail(self, text):
        self.error = {"type": tr("Abbruch", "Aborted"), "msg": text, "file": None, "line": None, "hint": ""}

    def _sleep_until(self, sim_time):
        if not self.realtime:
            return
        delta = max(0.0, sim_time - self.world.time)
        now = time.perf_counter()
        with self._pacing:
            # Kleine Verspätungen aufholen, große nicht
            self._target = max(self._target, now - 0.1)
            self._anchor = (self.world.time, self._target, delta)
            self._target += delta / self.pace
        while not self._stop.is_set() and (left := self._target - time.perf_counter()) > 0:
            if self._want == "now":
                self._hold(False)
                continue
            self._wake.wait(min(left, 0.2))   # wacht auf, sobald der Spieler anhält, abbricht oder den Zeitraffer umschaltet
            self._wake.clear()

    def _hold(self, current, values=None, always=False):
        """Hält die Zeit an, bis der Spieler weitermacht. Danach vergeht genau der Rest des Befehls, der gerade läuft.

        current: Das Programm steht vor einem Befehl. Sonst steckt es noch in einem, dann gelten die Variablen von dort."""
        with self._pacing:
            now, (sim, wall, span) = time.perf_counter(), self._anchor
            done = min(span, max(0.0, now - wall) * self.pace)
            self._anchor = (sim + done, now, 0.0)
        if values is None:
            values = self._look(current)
        with self._pacing:
            wanted = self._want or always    # der Spieler kann es sich inzwischen anders überlegt haben
            if wanted:
                self._want = None
                self._go.clear()
                self.paused = values
        if wanted and not self._stop.is_set():
            self._go.wait()
        with self._pacing:
            now = time.perf_counter()
            self._anchor = (sim + done, now, span - done)
            self._target = now + (span - done) / self.pace

    def _look(self, current):
        """Fragt das Programm nach seinen Variablen. Es wartet gerade auf das Spiel, also kommt als Nächstes diese Antwort."""
        self._write({"look": current})
        try:
            return json.loads(self.process.stdout.readline()).get("vars", {})
        except (OSError, ValueError):
            return {}   # Prozess wurde gerade beendet

    def _advance(self):
        world = self.world
        drone_id = min(self._pending, key=lambda i: (world.drones[i].time, i))
        message = self._pending[drone_id]
        drone, op = world.drones[drone_id], message["op"]
        self._sleep_until(drone.time)
        if self._stop.is_set():
            return
        if self.max_time is not None and drone.time > self.max_time:
            self._stop.set()
            return
        with self.lock:
            world.time = max(world.time, drone.time)
            self._anchor = (world.time, self._target, 0.0)
            if drone_id == 0 and message.get("l") and (op == "line" or self._want):
                self.line = (message["f"], message["l"])
        if op == "line":   # Das Programm steht vor dieser Zeile, im Einzelschritt oder an einem Haltepunkt
            if self._want or message["b"]:
                self._hold(True, message["vars"], message["b"])
            del self._pending[drone_id]
            self._tracing = self._want == "next"
            self._reply(drone_id, **({"step": True} if self._tracing else {}))
            return
        if op != "finish" and (self._want == "now" or self._want and drone_id == 0 and not self._tracing):
            self._hold(True)
        if self._stop.is_set():
            return
        del self._pending[drone_id]
        with self.lock:
            self.passes = max(self.passes, message.get("p", 0))
            self.visible = self.visible or "w" in message
            if drone_id == 0 and message.get("l"):
                self.line = (message["f"], message["l"])
            handle = self._handle if self.trace is None else self._record
            reply = handle(drone, op, message["a"])
        if reply is not None:
            if drone_id == 0:
                if self._want == "next" and not self._tracing:
                    self._tracing = reply["step"] = True
                if self.realtime and (drone.time - world.time) / self.pace > 0.1:
                    reply["slow"] = True   # Hier kann der Spieler mittendrin anhalten und will die Variablen von jetzt sehen
            self._reply(drone_id, **reply)

    def _record(self, drone, op, args):
        world, before = self.world, dict(self.world.items)
        entry = {"drone": drone.id, "time": world.time, "op": op, "args": args, "x": drone.x, "y": drone.y,
                 "kind": world.cells[drone.y][drone.x].kind, "value": None, "gain": {}}
        self.trace.append(entry)
        reply = self._handle(drone, op, args)
        entry["value"] = reply.get("v") if reply else None
        entry["gain"] = {k: n - before[k] for k, n in world.items.items() if n > before[k]}
        return reply

    def _handle(self, drone, op, args):
        world, cost = self.world, B.SENSOR_COST / self.world.speed
        reply = {}
        if op in ("print", "input", "bench", "launch"):
            self.visible = True
        try:
            if op == "print":
                self.output.append((args[1], args[0]))
                cost = B.COST["print"] / world.speed
            elif op == "input":
                drone.time = world.time + cost
                if self.answers:
                    reply["v"] = self.answers.pop(0)
                else:
                    self.asking = (drone.id, args[0])
                    return None
            elif op == "begin":
                cost = 0.0
            elif op == "bench":
                self._judge(args[0])
            elif op == "launch":
                reply["v"] = self._launch(drone)
                cost = B.COST["launch"] / world.speed
            elif op == "wait_for":
                target = args[0]
                if target == drone.id:
                    raise GameError(tr("Eine Drohne kann nicht auf sich selbst warten.",
                                       "A drone can't wait for itself."))
                if target in self._alive:
                    self._parked[drone.id] = target
                    return None
                if target not in self._finished:
                    raise GameError(tr(f"Drohne {target} wurde nie gestartet.",
                                       f"Drone {target} was never launched."))
            elif op == "finish":
                self._finish(drone, args[0])
                return None
            else:
                cell = world.cells[drone.y][drone.x]
                before = cell.kind, world.time_left(cell)
                reply["v"], cost = world.act(drone, op, args)
                self._notice(op, args, reply["v"], before, cell is not world.cells[drone.y][drone.x])
                self.harvests += op == "collect" and bool(reply["v"])
        except GameError as e:
            reply, cost = {"err": str(e)}, ERROR_COST
        drone.time = world.time + cost
        return reply

    def _notice(self, op, args, value, before, changed):
        """Merkt sich, ob der Spieler etwas gesehen hat, damit das Spiel sonst erklären kann, warum nicht."""
        if op == "sonar" or op in VISIBLE and (value or changed):
            self.visible = True
        elif op in VISIBLE and self.futile is None:
            self.futile = (op, args, *before)
        if op == "build":
            self.unbuilt = None if value else self.unbuilt or (op, args, *before)

    def _judge(self, results):
        """None: Das Ausprobieren beginnt. Sonst die Ergebnisse."""
        if results is None:
            self.output.append(("info", tr("Prüfstand: Das Spiel probiert deinen Befehl aus.", "Test bench: the game tries out your command.")))
            return
        self.tested = results
        for call, wanted, got, right in results:
            if right:
                self.output.append(("good", f"✓ {call} → {wanted}"))
            elif got is not None:
                self.output.append(("err", tr(f"✗ {call} → {got}, richtig wäre {wanted}", f"✗ {call} → {got}, it should be {wanted}")))
        if all(right for *_, right in results):
            self.world.passed.add(self.bench[0])

    def _launch(self, drone):
        world = self.world
        world.unlocked("launch")
        if len(self._alive) >= world.max_drones:
            return None
        new = Drone(self._next_id, drone.x, drone.y,
                    world.time + B.COST["launch"] / world.speed)
        self._next_id += 1
        world.drones[new.id] = new
        self._alive.add(new.id)
        return new.id

    def _finish(self, drone, error):
        self._alive.discard(drone.id)
        self._finished.add(drone.id)
        if error:
            self.error = error
            self._stop.set()
            return
        if drone.id != 0:
            del self.world.drones[drone.id]
        for waiting in [w for w, t in self._parked.items() if t == drone.id]:
            del self._parked[waiting]
            self.world.drones[waiting].time = self.world.time
            self._reply(waiting, v=None)
