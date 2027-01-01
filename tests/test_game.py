"""Start: python -m pytest tests   (oder: python tests/test_game.py)"""
import ast
import contextlib
import hashlib
import http.server
import io
import json
import os
import random
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import unittest.mock
import urllib.error
import urllib.request
import zipfile
from collections import Counter
from types import SimpleNamespace

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from game import balance as B  # noqa: E402
from game import advanced, checks, closer, coach, course, docs, docs_en, lang, missions, names, orders, place, practice, puzzles, repair, sights, solutions, story, trials, walkthroughs  # noqa: E402
from game.engine import Session  # noqa: E402
from game.runner import API  # noqa: E402
from game.world import Cell, GameError, World  # noqa: E402

lang.use("de")  # unabhängig von der Sprache des Rechners


def rich_world(size_level=2, **levels):
    world = World(seed=1)
    for key in B.UPGRADES:
        world.levels[key] = 1
    world.levels.update(growth=0, cooling=0, tuner=0, outer_field=0, lookout=0)   # ändern sonst Zeiten und Zufall
    world.levels.update(levels)
    world.levels["size"] = size_level
    world._resize(B.SIZES[size_level])
    for key in world.items:
        world.items[key] = 10 ** 6
    return world


class CodeCase(unittest.TestCase):
    def setUp(self):
        lang.use("de")   # ein anderer Test kann die Sprache umgestellt haben

    def run_code(self, code, world=None, max_time=1000, timeout=30, until=None, bench=None, answers=(), **extra_files):
        """until: Bedingung, bei der das Programm vorzeitig angehalten wird."""
        world = world or rich_world()
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
            for name, text in {"main": code, **extra_files}.items():
                with open(os.path.join(folder, name + ".py"), "w", encoding="utf-8") as f:
                    f.write(text)
            session = Session(world, folder, "main.py", realtime=False, max_time=max_time, bench=bench, answers=answers)
            end, reached = time.time() + timeout, False
            while session.thread.is_alive() and time.time() < end and not reached:
                session.thread.join(0.02 if until else timeout)
                reached = bool(until and until())
            alive = session.thread.is_alive()
            session.stop()
            session.thread.join(5)
            self.assertTrue(reached or not alive, "Programm hängt")
        return session, [text for _, text in session.output]

    def wait(self, condition):
        end = time.time() + 5
        while not condition():
            self.assertLess(time.time(), end, "Zeitüberschreitung")
            time.sleep(0.01)


class LanguageTests(CodeCase):
    def test_real_python(self):
        session, out = self.run_code(
            "from dataclasses import dataclass\nimport helper\n"
            "@dataclass\nclass P:\n    x: int\n"
            "match [1, 2]:\n    case [a, b]: print(f'{a + b=}', P(3))\n"
            "print(helper.go(), end='')\nprint('!')\nprint(North, Item.ORE)",
            helper="def go():\n    return move(North)\n")
        self.assertIsNone(session.error)
        self.assertEqual(out, ["a + b=3 P(x=3)", "True!", "North Item.ORE"])

    def test_errors_have_line_numbers(self):
        for code, kind, line in (("x = 1\nprint(y)", "NameError", 2),
                                 ("if True\n    pass", "SyntaxError", 1),
                                 ("\nmove('North')", "TypeError", 2),
                                 ("\n\nint('x')", "ValueError", 3)):
            session, _ = self.run_code(code)
            self.assertEqual((session.error["type"], session.error["line"]), (kind, line))

    def test_locked_function_can_be_caught(self):
        session, out = self.run_code(
            "try:\n    sonar()\nexcept GameError as e:\n    print(e)", World())
        self.assertIsNone(session.error)
        self.assertIn("Sonar", out[0])

    def test_endless_loops_can_be_stopped(self):
        for code in ("while True:\n    pass",
                     "while True:\n    try:\n        collect()\n    except BaseException:\n        pass"):
            with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
                with open(os.path.join(folder, "main.py"), "w") as f:
                    f.write(code)
                session = Session(World(), folder, "main.py")
                time.sleep(0.4)
                self.assertTrue(session.running)
                session.stop()
                self.assertFalse(session.running)
                self.assertIsNone(session.error)

    def test_stop_keeps_elapsed_time(self):
        world = World()
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
            with open(os.path.join(folder, "main.py"), "w") as f:
                f.write("wait(60)")
            session = Session(world, folder, "main.py")
            time.sleep(1)
            session.stop()
        self.assertGreater(world.time, 0.2)
        self.assertLess(world.time, 1.5)

    def test_step_mode_and_pause(self):
        until = self.wait
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
            with open(os.path.join(folder, "main.py"), "w") as f:
                f.write("a = 1\nb = a + 1\nwhile True:\n    wait(0.02)\n")
            session = Session(World(), folder, "main.py", step=True)
            until(lambda: session.paused is not None)
            self.assertEqual(session.line[1], 1)
            session.step()
            until(lambda: session.paused is not None)
            self.assertEqual((session.line[1], session.paused), (2, {"a": "1"}))
            session.resume()
            until(lambda: session.line[1] == 4)
            self.assertIsNone(session.paused)
            session.step()  # laufendes Programm anhalten
            until(lambda: session.paused is not None)
            self.assertEqual(session.paused["b"], "2")
            session.stop()

    def test_pause_inside_a_command(self):
        """Pause wirkt mitten im wait(): Die Zeit steht, danach vergeht genau der Rest, und die Variablen stimmen für diese Zeile."""
        world, paused = World(), lambda: session.paused is not None
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
            with open(os.path.join(folder, "main.py"), "w", encoding="utf-8") as f:
                f.write("n = 1\nseen = [1]\nwait(4)\nseen.append(2)\nn = 2\nwait(2)\nprint(get_time())")
            session = Session(world, folder, "main.py", pace=2)
            self.wait(lambda: session.view_time() > 0.5)
            begin = time.time()
            session.step()
            self.wait(paused)
            self.assertLess(time.time() - begin, 1)
            self.assertEqual((session.line[1], session.paused), (3, {"n": "1", "seen": "[1]"}))
            before = session.view_time()
            time.sleep(0.4)
            session.set_pace(4)
            self.assertEqual((session.view_time(), session.silent()), (before, 0))
            session.step()   # führt den angefangenen Befehl zu Ende und hält vor dem nächsten
            self.wait(paused)
            self.assertEqual((session.line[1], session.paused), (6, {"n": "2", "seen": "[1, 2]"}))
            self.assertAlmostEqual(session.view_time(), 4, delta=0.001)
            session.resume()
            self.wait(lambda: not session.running)
            self.assertEqual((session.output[0][1], session.error), ("6.0", None))
            session = Session(world, folder, "main.py")
            start = world.time
            self.wait(lambda: session.view_time() > start + 0.3)
            session.step()
            self.wait(paused)
            before = session.view_time()
            session.stop()
            self.assertAlmostEqual(world.time, before, delta=0.01)

    def test_pauses_change_nothing(self):
        """Viele Pausen und Schritte, mit zwei Drohnen und im Zeitraffer: Das Programm macht genau dasselbe wie ohne."""
        code = ("def rounds():\n    for i in range(5):\n        move(East)\n        wait(0.3)\n    print('b', get_time())\nother = launch(rounds)\n"
                "for i in range(4):\n    move(North)\n    wait(0.7)\nwait_for(other)\nprint(get_time())")
        results = []
        for seed in (0, 1, 2):
            world, chance, pauses = World(seed=1), random.Random(seed), 0
            world.levels.update(fleet=1, size=2, drive=1)
            with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
                with open(os.path.join(folder, "main.py"), "w", encoding="utf-8") as f:
                    f.write(code)
                session, end = Session(world, folder, "main.py", pace=2), time.time() + 60
                while seed and session.running and time.time() < end:
                    time.sleep(chance.random() * 0.15)
                    session.step()
                    halt = time.time() + 0.1
                    while session.paused is None and time.time() < halt:
                        time.sleep(0.002)
                    pauses += session.paused is not None
                    session.step() if seed == 2 and chance.random() < 0.4 else session.resume()
                session.thread.join(30)
                results.append(([text for _, text in session.output], round(world.time, 6), session.error))
                self.assertTrue(pauses > 3 or not seed, pauses)
        self.assertEqual(results[0], results[1])
        self.assertEqual(results[0], results[2])

    def test_pause_while_computing(self):
        """Auch wenn das Programm nur rechnet und der Drohne nichts befiehlt, sogar in einer einzigen Zeile."""
        for code, name in (("n = 0\nwhile True:\n    n += 1\n", "n"), ("n = 0\nwhile True: n += 1\n", "n"), ("def f():\n    k = 0\n    while True:\n        k += 1\nf()", "k")):
            with self.subTest(code), tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
                with open(os.path.join(folder, "main.py"), "w", encoding="utf-8") as f:
                    f.write(code)
                session, last = Session(World(), folder, "main.py"), -1
                time.sleep(0.5)
                for _ in range(2):
                    session.step()
                    self.wait(lambda: session.paused is not None)
                    now = int(session.paused.get(name, 0))
                    self.assertGreater(now, last)
                    last = now
                    session.resume()
                    time.sleep(0.2)
                    self.assertIsNone(session.paused)
                session.stop()

    def test_fast_forward(self):
        """Der Zeitraffer wirkt sofort, auch mitten in einer langen Pause, und die Spielzeit springt dabei nicht."""
        world = World()
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
            with open(os.path.join(folder, "main.py"), "w", encoding="utf-8") as f:
                f.write("wait(8)\nprint('da')")
            session = Session(world, folder, "main.py", pace=2)
            self.wait(lambda: session.view_time() > 0.2)
            begin = time.time()
            before = session.view_time()
            session.set_pace(8)
            self.assertAlmostEqual(session.view_time(), before, delta=0.6)
            self.wait(lambda: not session.running)
            self.assertLess(time.time() - begin, 2.5)          # ohne Umschalten wären es fast 4 Sekunden
            self.assertGreater(time.time() - begin, 0.7)
            self.assertIsNone(session.error)
            self.assertAlmostEqual(world.time, 8, delta=0.1)   # in der Welt vergeht genau so viel wie sonst
            session.thread.join(5)

    def test_fast_forward_is_an_upgrade(self):
        world = World()
        self.assertEqual(world.fastest, 1)
        world.levels["crystals"] = 1
        costs = B.UPGRADES["fast_forward"][3]
        for level, cost in enumerate(costs, 1):
            world.items.update({item: 10 ** 6 for item in B.ITEMS})
            self.assertTrue(world.unlock("fast_forward"))
            self.assertEqual(world.fastest, 1 + level)
        self.assertFalse(world.unlock("fast_forward"))

    def test_old_saves_keep_their_fast_forward(self):
        """Bis 1.1.4 kam er mit zwei Missionen."""
        order = [m.key for m in missions.MISSIONS]
        for key, pace in (("first_run", 1), ("longer", 1), ("resonance", 2), ("drill_field", 2), ("choose", 4), ("station", 4)):
            world = World()
            world.mission = order.index(key)
            data = json.loads(json.dumps(world.to_dict()))
            self.assertEqual(World.from_dict(data).fastest, 1, key)   # neue Spielstände bekommen nichts geschenkt
            del data["levels"]["fast_forward"]
            self.assertEqual(World.from_dict(data).fastest, pace, key)

    def test_stops(self):
        """Haltepunkte: vor der richtigen Zeile, bei jedem Durchlauf, in Funktionen, in anderen Skripten und zusammen mit „Schritt“."""
        loop = "a = 0\nfor i in range(2):\n    a += i\n    if a > 100:\n        print(1)\n    else:\n        # Notiz\n        a += 1\nprint(a)\n"
        for code, stops, step, actions, lines in (
                (loop, {"main.py": [3]}, False, "rr", [3, 3]), (loop, {"main.py": [6]}, False, "rr", [8, 8]), (loop, {"main.py": [99]}, False, "", []),
                (loop, {"main.py": [3]}, False, "sssssrr", [3, 4, 8, 2, 3, 4]), (loop, {"main.py": [3]}, True, "rrr", [1, 3, 3]), (loop, {"main.py": [1, 3]}, True, "ssrr", [1, 2, 3, 3]),
                ("import helfer\nprint(helfer.f(3))\n", {"helfer.py": [2]}, False, "sr", [2, 3]), (loop, {}, False, "", [])):
            with self.subTest(stops=stops, step=step), tempfile.TemporaryDirectory() as folder:
                for name, text in (("main.py", code), ("helfer.py", "def f(x):\n    y = x + 1\n    return y\n")):
                    with open(os.path.join(folder, name), "w", encoding="utf-8") as f:
                        f.write(text)
                session, seen = Session(World(), folder, "main.py", step=step, stops=stops), []
                for action in actions + "r":
                    end = time.time() + 40   # auf einem ausgelasteten Rechner startet Python langsam
                    while session.running and session.paused is None and time.time() < end:
                        time.sleep(0.005)
                    if session.paused is None:
                        break
                    seen.append(session.line[1])
                    session.step() if action == "s" else session.resume()
                session.thread.join(5)
                self.assertEqual((seen, session.running, session.error), (lines, False, None))

    def test_fast_steps_do_not_pause_again(self):
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
            with open(os.path.join(folder, "main.py"), "w", encoding="utf-8") as f:
                f.write("a = 1\ncollect()\ncollect()\ncollect()\n")
            session = Session(World(), folder, "main.py", step=True)
            self.wait(lambda: session.paused is not None)
            for _ in range(4):
                session.step()
            self.wait(lambda: session.paused is not None)
            session.resume()
            self.wait(lambda: not session.running)
            self.assertIsNone(session.error)

    def test_game_survives_strange_values(self):
        world = World()
        world.levels["market"] = 1
        session, output = self.run_code("print(sell(Item.ORE, 10 ** 400))\nsell(Item.ORE, 10 ** 400000)", world)
        self.assertEqual(output[0], "0")
        self.assertIsNotNone(session.error)


class AnswerTests(CodeCase):
    """Neben if und while steht, wie die Frage ausging, und passiert nichts, wird erklärt, warum."""

    def look(self, code, files=None, items=None, ripe=False, limit=30, **levels):
        world = World(seed=1)
        world.items.update({"nodule": 175, "ore": 30, **(items or {})})
        world.levels.update(levels)
        for row in world.cells:
            for cell in row:
                cell.t0 = -100.0 if ripe else 0.0
        with tempfile.TemporaryDirectory() as folder:
            for name, text in {"main.py": code, **(files or {})}.items():
                with open(os.path.join(folder, name), "w", encoding="utf-8") as f:
                    f.write(text)
            session = Session(world, folder, "main.py", realtime=False, max_time=limit)
            session.thread.join(20)
            session.stop()
        self.world = world
        return session

    def asked(self, code, **rest):
        return [(line, yes, reason) for _, line, yes, reason, _ in self.look(code, **rest).asked]

    def test_what_decided(self):
        N, O = "count(Item.NODULE)", "count(Item.ORE)"
        for question, yes, reason in (
                ("can_collect()", False, ""),
                ("not can_collect()", True, "can_collect() war Nein"),
                (f"{N} < 20", False, f"{N} war 175"),
                (f"{N} > {O}", True, f"{N} war 175, {O} war 30"),
                (f"can_collect() and {N} < 500", False, "can_collect() war Nein"),
                (f"{N} < 500 and {O} < 20", False, f"{O} < 20 war Nein (30)"),
                (f"{N} < 500 and {O} < 50", True, ""),
                (f"{N} < 20 or {O} < 20", False, f"{N} < 20 war Nein (175), {O} < 20 war Nein (30)"),
                (f"{N} < 20 or {O} < 50", True, f"{O} < 50 war Ja (30)"),
                (f"{N} > 20 and not {O} > 20", False, f"{O} > 20 war Ja (30)"),
                (f"{N} > 500 and (can_collect() or {O} > 1)", False, f"{N} > 500 war Nein (175)"),
                ("1 < get_x() < 3", False, ""), ("[1, 2]", True, ""), ("(n := 5) > 3", True, "n := 5 war 5"),
                ("look() == Thing.NODULE", True, "look() war Thing.NODULE")):
            with self.subTest(question):
                self.assertEqual(self.asked(f"if {question}:\n    pass"), [(1, yes, reason)])

    def test_forgotten_brackets(self):
        """can_collect ohne Klammern zählt in Python als Ja. Die Notiz sagt dann, was fehlt, statt etwas Falsches zu bestätigen."""
        def noted(code, command, line=1):
            with self.subTest(code):
                self.assertIn((line, None, f"die Klammern fehlen: {command}()"), self.asked(code))
        noted("if can_collect:\n    collect()", "can_collect")
        noted("while can_collect:\n    if collect():\n        break\n    wait(3)", "can_collect")
        noted("if not can_collect:\n    collect()", "can_collect")
        noted("if can_collect and count(Item.NODULE) > 5:\n    pass", "can_collect")
        noted("if count(Item.NODULE) > 500 or can_collect:\n    pass", "can_collect")
        noted("if False:\n    pass\nelif can_collect:\n    pass", "can_collect", 3)
        noted("if look == Thing.NODULE:\n    pass", "look")
        noted("ripe = can_collect\nif ripe:\n    collect()", "can_collect", 2)
        noted("def ready():\n    return True\nif ready:\n    pass", "ready", 3)
        noted("class T:\n    def full(self):\n        return True\nt = T()\nif t.full:\n    pass", "full", 5)
        self.assertIn("Zeile 1, dort fehlen die Klammern: can_collect()", self.why("if can_collect:\n    collect()"))
        # Hier steckt mit Absicht ein Befehl in der Variable
        self.assertEqual(self.asked("job = collect\nif job:\n    job()"), [(2, True, "")])
        self.assertEqual(self.asked("def do(job=None):\n    if job:\n        job()\ndo(collect)"), [(2, True, "")])
        self.assertEqual(self.asked("if can_collect():\n    collect()", ripe=True), [(1, True, "das war vor dem Einsammeln")])
        self.assertEqual(self.asked("if can_collect():\n    print(1)", ripe=True), [(1, True, "")])

    def test_loops_functions_and_files(self):
        self.assertEqual(self.asked("n = 0\nwhile n < 3:\n    n += 1\n    if n == 9:\n        pass\nwhile True:\n    wait(1)"),
                         [(2, False, "n war 3"), (4, False, "n war 3")])
        self.assertEqual(self.asked("if False:\n    pass\nelif get_x() == 1:\n    pass\nelse:\n    wait(1)"), [(3, False, "get_x() war 0")])
        self.assertEqual(self.asked("def f():\n    if get_x() > 1:\n        pass"), [])   # nie benutzt, also nie gefragt
        session = self.look("import other\nother.Tank(3)", {"other.py": 'class Tank:\n    """Tank"""\n    def __init__(self, n):\n        """Neu"""\n'
                                                                       "        if n > 2 and self.__init__.__doc__ == 'Neu':\n            print(Tank.__doc__)\n"})
        self.assertEqual((session.asked, session.output[0]), ([["other.py", 5, True, "", True]], ("out", "Tank")))

    def test_programs_behave_as_before(self):
        """Die versteckten Variablen dürfen an Python nichts ändern."""
        code = ("import dis\ntodo = [3, 2, 1]\ndef walk(n):\n    'doc'\n    total = 0\n    while n and n % 7:\n        n -= 1\n        total += 1\n"
                "    return total\nwhile todo:\n    if (last := todo.pop()) > 1 and last != 3:\n        continue\n    print(last, walk(last), walk.__doc__)\n"
                "else:\n    print('leer')\n")
        self.assertEqual("\n".join(text for _, text in self.look(code).output), "1 1 doc\n3 3 doc\nleer")
        error = self.look("def f(n):\n    if n > 1:\n        return n / 0\nif f(5) and 1:\n    pass").error
        self.assertEqual((error["type"], error["line"], error["calls"]), ("ZeroDivisionError", 3, [["main.py", 4, "<module>"]]))

    def test_rounds_of_the_main_loop(self):
        for code, passes in (("while True:\n    wait(20)\n    wait(20)", 1), ("while True:\n    wait(6)", 2),
                             ("for i in range(9):\n    wait(1)\nwhile True:\n    wait(50)", 1),
                             ("def tour():\n    while move(North):\n        pass\n    while move(South):\n        pass\n    wait(50)\nwhile True:\n    tour()", 1),
                             ("def main():\n    while True:\n        wait(3)\nmain()", 2), ("wait(9)", 0)):
            with self.subTest(code):
                self.assertEqual(self.look(code, drive=1).passes, passes)

    def why(self, code, **rest):
        session = self.look(code, **rest)
        self.assertIsNone(session.error)
        return coach.why_nothing(self.world, session)

    def test_why_nothing_happened(self):
        both = "if can_collect() and count(Item.NODULE) < 500:\n    collect()"
        for code, rest, parts in (
                (both, {}, ("kein Fehler", "Zeile 1", "can_collect() war Nein", "wait(5)", "solange ein Programm läuft")),
                (both, {"ripe": True, "items": {"nodule": 612}}, ("count(Item.NODULE) < 500 war Nein (612)",)),
                ("if can_collect():\n    collect()", {}, ("Zeile 1", "wait(5)")),
                ("collect()", {}, ("noch nichts reif", "wait(5)")),
                ("if count(Item.NODULE) < 20:\n    print('!')", {}, ("count(Item.NODULE) war 175",)),
                ("move(South)", {"drive": 1}, ("Rand",)),
                ("build(Thing.DRILL)\nbuild(Thing.DRILL)", {"drills": 1, "items": {"nodule": 1}}, ("4 Knollen",)),
                ("x = 5", {}, ("print()",))):
            with self.subTest(code):
                text = self.why(code, **rest)
                for part in parts:
                    self.assertIn(part, text)
                lang.use("en")
                try:
                    self.assertNotRegex(self.why(code, **rest), r"\b(war|ist|Nein|und)\b")
                finally:
                    lang.use("de")
        self.assertNotIn("wait(", self.why(both, ripe=True, items={"nodule": 612}))
        for code, rest in (("collect()", {"ripe": True}), ("print(1)", {}), ("wait(5)\n" + both, {}), ("build(Thing.DRILL)", {"drills": 1}),
                           ("collect()\nmove(North)", {"drive": 1}), ("with open('log.txt', 'w') as f:\n    f.write('Ahoi')", {})):
            with self.subTest(code):
                self.assertIsNone(self.why(code, **rest))

    def test_an_old_drill_is_in_the_way(self):
        """„Warte, bis es heiß ist“: Der Bohrer der letzten Mission steht noch da und ist längst durchgebrannt."""
        world = World(seed=1)
        world.items["nodule"] = 100
        world.levels["drills"] = 1
        drone = world.drones[0]
        world.act(drone, "build", ["drill"])
        world.time += 60
        with tempfile.TemporaryDirectory() as folder:
            with open(os.path.join(folder, "main.py"), "w", encoding="utf-8") as f:
                f.write("build(Thing.DRILL)\nwhile measure() < 80:\n    wait(1)\ncollect()")
            session = Session(world, folder, "main.py", realtime=False)
            session.thread.join(20)
        text = coach.why_nothing(world, session)
        self.assertIn("noch von vorhin", text)
        self.assertIn("collect()", text)


class FleetTests(CodeCase):
    def test_launch_runs_in_parallel(self):
        world = rich_world(fleet=2)
        session, out = self.run_code(
            "def job(n):\n    wait(10)\n    return n * 2\n"
            "a, b = launch(job, 4), launch(job, 5)\nprint(launch(job, 6))\n"
            "print(wait_for(a), wait_for(b), get_time() < 12)", world)
        self.assertIsNone(session.error)
        self.assertEqual(out, ["None", "8 10 True"])
        self.assertEqual(list(world.drones), [0])

    def test_deadlock_is_reported(self):
        session, _ = self.run_code("launch(lambda: wait_for(0))\nwait_for(1)")
        self.assertIn("warten aufeinander", session.error["msg"])


class RuleTests(CodeCase):
    def test_nodules_regrow(self):
        _, out = self.run_code("print(collect(), collect())\nwait(4)\nprint(collect())", World())
        self.assertEqual(out, ["True False", "True"])

    def test_walls(self):
        _, out = self.run_code("print(move(South), move(North), get_y())")
        self.assertEqual(out, ["False True 1"])

    def test_drill_overheats_faster_with_neighbours(self):
        world = rich_world()
        for x, y in ((0, 0), (1, 0), (4, 4)):
            world.cells[y][x] = Cell("drill", 0)
            world.cells[y][x].freq = 1
        for x, y in ((0, 0), (4, 4)):
            world._update_rates(x, y)
        world.time = 10
        self.assertAlmostEqual(world.heat(world.cells[4][4]), 50)
        self.assertAlmostEqual(world.heat(world.cells[0][0]), 75)
        world.time = 15
        self.assertEqual(world.drill_ore(world.cells[0][0]), 0)
        self.assertEqual(world.drill_ore(world.cells[4][4]), 22)

    def test_crystal_groups_pay_squared(self):
        world = rich_world()
        for x, freq in enumerate((2, 2, 2, 3, 2)):
            world.cells[0][x] = Cell("crystal", -10)
            world.cells[0][x].freq = freq
        before = world.items["crystal"]
        self.run_code("collect()", world)
        self.assertEqual(world.items["crystal"] - before, 9)
        self.assertEqual([c.kind for c in world.cells[0]], ["nodule"] * 3 + ["crystal"] * 2)

    def test_puzzle_answers(self):
        self.assertEqual(puzzles.caesar("xyz ä", 3), "abc ä")
        self.assertTrue(puzzles.balanced("([]{})"))
        self.assertFalse(puzzles.balanced("([)]"))
        self.assertEqual(puzzles.shortest_path(["..", "#."]), 2)
        self.assertEqual(puzzles.shortest_path([".#", "#."]), -1)
        rng = random.Random(0)
        for _ in range(500):
            json.dumps(puzzles.generate(4, rng))
        self.assertEqual(puzzles.merge([[5, 9], [1, 3], [8, 12], [12, 13]]), [[1, 3], [5, 13]])
        for _ in range(200):   # die häufigste Zahl muss eindeutig sein
            numbers, answer = puzzles._common(rng)
            self.assertTrue(all(numbers.count(n) < numbers.count(answer) for n in numbers if n != answer))

    def test_sorted_mussels_pay_squared(self):
        world = rich_world()
        for x, size in enumerate((5, 2, 7, 7, 3)):
            world.cells[0][x] = Cell("mussel", -10)
            world.cells[0][x].freq = size
        before = world.items["pearl"]
        _, out = self.run_code("print(swap(South), swap(North), swap(East), measure())\ncollect()", world)
        self.assertEqual(out, ["False False True 2"])
        self.assertEqual(world.items["pearl"] - before, 16)   # 2 5 7 7, die 3 passt nicht
        self.assertEqual([c.kind for c in world.cells[0]], ["nodule"] * 4 + ["mussel"])

    def test_market_prices(self):
        world = rich_world()
        _, out = self.run_code(
            "a = get_price(Item.ORE)\nprint(sell(Item.ORE, 10000))\nprint(get_price(Item.ORE) < a)\n"
            "print(sell(Item.ORE, 0), sell(Item.ORE, 1), sell(Item.ORE, 10**7))\n"
            "try:\n    sell(Item.COIN, 5)\nexcept GameError as e:\n    print(e)", world)
        self.assertGreater(int(out[0]), 50)
        self.assertEqual(out[1:3], ["True", "0 0 0"])
        self.assertIn("Münzen", out[3])
        self.assertEqual(world.items["ore"], 990000)
        base, period, _ = B.PRICES["pearl"]
        prices = []
        for second in range(period):
            world.time = 10000 + second
            prices.append(world.price("pearl"))
        self.assertAlmostEqual(max(prices) / base, 1.6, 1)
        self.assertAlmostEqual(min(prices) / base, 0.4, 1)

    def test_workshop(self):
        world = rich_world()
        for part in B.RECIPES:
            world.items[part] = 0
        session, out = self.run_code(
            "print(get_recipe(Item.ORE), craft(Item.ENGINE))\nt = get_time()\n"
            "print(craft(Item.ALLOY, 3), get_time() - t > 4, count(Item.ALLOY))\ncraft(Item.ORE)", world)
        self.assertEqual(out, ["None False", "True True 3"])
        self.assertEqual(world.items["ore"], 10 ** 6 - 450)
        self.assertIn("Rohstoff", session.error["msg"])

    def test_helpers(self):
        world = rich_world(growth=3, cooling=2, tuner=2)
        self.assertAlmostEqual(world.nodule_time, 2.048)
        _, out = self.run_code(
            "seen = set()\nfor i in range(40):\n    collect()\n    build(Thing.CRYSTAL)\n"
            "    seen.add(measure())\n    remove()\nprint(sorted(seen))", world)
        self.assertEqual(out, ["[1, 2]"])

    def test_old_saves_still_load(self):
        data = World(seed=1).to_dict()
        for key in ("missions", "station_at", "glut"):
            del data[key]
        for key in ("growth", "cooling", "tuner", "mussels", "market", "workshop", "station"):
            del data["levels"][key]
        for group in ("items", "total"):
            data[group] = dict(list(data[group].items())[:5])
        world = World.from_dict(json.loads(json.dumps(data)))
        self.assertEqual((world.levels["market"], world.items["module"], world.station_at), (0, 0, None))

    def test_time_played(self):
        """Gezählt wird echte Zeit. In Spielständen von davor ist sie nicht bekannt, das steht dann auch da."""
        from game.desktop import VERSION
        world = World(seed=1)
        self.assertEqual(world.played, {"seconds": 0.0, "since": None, "won": None, "station": None})
        world.played["seconds"] = 7200.5
        world.items.update({key: 10 ** 9 for key in world.items})
        world.levels.update({key: len(B.UPGRADES[key][3]) for key in world.levels if key not in ("surface", "station")})
        self.assertTrue(world.unlock("surface"))
        self.assertEqual(world.played["won"], 7200.5)
        again = World.from_dict(json.loads(json.dumps(world.to_dict())))
        self.assertEqual(again.played, world.played)
        data = world.to_dict()
        del data["played"]
        data["time"] = 50.0
        self.assertEqual(World.from_dict(data).played, {"seconds": 0.0, "since": VERSION, "won": None, "station": None})
        for strange in (7, {"seconds": -5, "since": 9}, {"seconds": "viel", "won": [1]}, {"seconds": float("nan")}):
            self.assertEqual(World.from_dict({**data, "played": strange}).played["seconds"], 0.0)

    def test_missions_survive_a_new_order(self):
        data = World(seed=1).to_dict()
        del data["missions"]
        data["mission"] = 17   # so stand es früher im Spielstand: Kapitel 1 geschafft
        world = World.from_dict(data)
        self.assertEqual(missions.MISSIONS[world.mission].key, "mussel_bed")
        saved, extra = world.to_dict(), [missions.Mission(f"neu{i}", ("", ""), ("", ""), []) for i in range(3)]
        old = missions.MISSIONS
        last = world.mission   # hier beginnt Kapitel 2
        longer = [extra[0], *old[:last], extra[1], *old[last:], extra[2]]
        with unittest.mock.patch.object(missions, "MISSIONS", longer):
            self.assertEqual(World.from_dict(saved).mission, last + 1)   # die neue gleich danach
        with unittest.mock.patch.object(missions, "MISSIONS", old[:last - 1] + old[last:]):   # letzte gestrichen
            self.assertEqual(missions.MISSIONS[World.from_dict(saved).mission].key, "mussel_bed")
        saved["missions"] = missions.finished(len(old))
        with unittest.mock.patch.object(missions, "MISSIONS", longer):
            self.assertIs(longer[World.from_dict(saved).mission], extra[2])
        self.assertEqual(len(set(missions.FIRST_ORDER) & {m.key for m in old}), 24)
        # repair_1 stand bis 1.1.1 vor solve: Wer sie schon hat, bekommt solve trotzdem, aber sie nicht noch einmal
        order = [m.key for m in old]
        saved["missions"] = [*order[:order.index("solve")], "repair_1"]
        saved["practised"] = {"repair_1": [1, 0]}
        world = World.from_dict(saved)
        self.assertEqual(order[world.mission], "solve")
        world.mission += 1
        missions.advance(world, missions.analyse({}))
        self.assertEqual(order[world.mission], "default")

    def test_save_and_load(self):
        world = rich_world()
        self.run_code("build(Thing.BEACON)\nmove(East)\nbuild(Thing.DRILL)\nmove(East)\n"
                      "build(Thing.MUSSEL)\nsell(Item.ORE, 9000)\nwait(3)", world)
        data = json.loads(json.dumps(world.to_dict()))
        self.assertEqual(json.loads(json.dumps(World.from_dict(data).to_dict())), data)


def best(world, mission, item, since=0):
    """Der höchste Stand, den der Balken einer Köpfchen-Aufgabe erreicht hat."""
    gains = [(at, n) for at, i, n in world.gains if i == item and at > since]
    if mission.record:
        return max((n for _, n in gains), default=0)
    return max((sum(n for at, n in gains if end - 60 <= at <= end) for end, _ in gains), default=0)


class MissionTests(CodeCase):
    # Andere Wege als die Lösung aus der Hilfe, die sofort abgehakt werden müssen
    GOOD = {
        "Mehrere Befehle nacheinander": ["collect()\nwait(4)\ncollect()", "for i in range(2): collect()\nwait(4)\ncollect()"],
        "Lass dein Programm sprechen": ["print('Hallo')\nprint(count(Item.NODULE))", "n = count(Item.NODULE)\nprint(f'Ich habe {n}')"],
        "Wiederhole zwei Befehle": ["for i in range(3):\n    collect()\n    wait(4)", "for _ in range(5):\n    wait(4)\n    collect()"],
        "Mach die erste Fahrt": ["move(North)", "collect()\nmove(East)\ncollect()"],
        "Triff eine Entscheidung": ["if can_collect():\n    collect()", "while True:\n    if can_collect() == True: collect()\n    else: wait(1)"],
        "Merk dir etwas": ["before = count(Item.NODULE)\ncollect()\nprint(count(Item.NODULE) - before)",
                           "x = count(Item.NODULE)\ncollect()\ny = count(Item.NODULE)\nprint(y - x)"],
        "Sammle ohne Pause": [
            "while True:\n    collect()", "while True: collect()", "while 1:\n  collect()",
            "# Text\ncollect()\nwhile True:\n    if can_collect():\n        collect()",
            "def los():\n    collect()\nwhile True:\n    los()",
            "def los():\n    while True:\n        collect()\nlos()"],
        "Fahr los": [
            "while True:\n    collect()\n    if not move(North):\n        while move(South): pass",
            "def weiter(r):\n    move(r)\n    collect()\nwhile True:\n    for r in [North, South] * 9: weiter(r)"],
        "Fördere Erz": [
            "while True:\n    build(Thing.DRILL)\n    if measure() > 80:\n        collect()",
            "b = Thing.DRILL\nwhile True:\n    build(b)\n"
            "    while measure() < 80: wait(1)\n    collect()"],
        "Fahr das ganze Gebiet ab": [
            "def tour():\n    for x in range(get_size()):\n        while move(North): pass\n"
            "        while move(South): pass\n        move(East)\n        # und zurück\n"
            "while True:\n    tour()",
            "def hoch():\n    while move(North): pass\ndef tour():\n    hoch()\n"
            "while True:\n    tour()\n    move(East)"],
        "Löse ein Funkrätsel": [
            "build(Thing.BEACON)\nwhile True:\n    s = receive()\n    if s:\n        art, zahlen = s\n        send(sum(zahlen))"],
        "Starte eine zweite Drohne": ["def f():\n    while True: move(North)\nlaunch(f)", "def f():\n    while move(East): collect()\nlaunch(f)\nf()"],
        "Verkaufe zum guten Preis": ["while True:\n    if get_price(Item.ORE) > 0.01: sell(Item.ORE, 1000)\n    wait(5)"],
    }
    BAD = {
        "Mehrere Befehle nacheinander": ["collect()\nwait(4)", "collect()\ncollect()"],
        "Lass dein Programm sprechen": ["print(count())", "print(3)"],
        "Mach die erste Fahrt": ["move()", "def f():\n    move(North)"],
        "Triff eine Entscheidung": ["can_collect()\ncollect()"],
        "Merk dir etwas": ["print(count(Item.NODULE))", "for i in range(3): print(count(Item.NODULE), i)"],
        "Sammle ohne Pause": [
            "", "collect()", "# while True: collect()", "while True:\n    pass\ncollect()",
            "for i in range(3):\n    collect()", "while True\n    collect()", "def los():\n    while True:\n        collect()"],
        "Fahr los": ["while True:\n    collect()", "move(North)\nwhile True:\n    collect()"],
        "Fördere Erz": ["build(Thing.DRILL)\ncollect()"],
        "Fahr das ganze Gebiet ab": ["while True:\n    move(North)",
                                     "def tour():\n    while True: move(North)"],
    }

    @staticmethod
    def read(mission):
        """Der Code der Lösung, samt ihrer weiteren Dateien."""
        return missions.analyse({"main.py": mission.solution, **dict(mission.files)})

    def test_code_is_recognised(self):
        by_title = {m.title[0]: m for m in missions.MISSIONS}
        for mission in missions.MISSIONS:
            if mission.wants_code:
                with self.subTest(mission.key):
                    self.assertEqual(mission.missing(self.read(mission)), [])
        for table, expected in ((self.GOOD, True), (self.BAD, False)):
            for title, codes in table.items():
                for code in codes:
                    with self.subTest(title, code=code):
                        self.assertEqual(not by_title[title].missing(missions.analyse({"main.py": code})), expected)

    def test_helper_files_count(self):
        code = missions.analyse({"main.py": "import h\nwhile True:\n    h.los()",
                                 "h.py": "def los():\n    collect()"})
        self.assertIn("collect", code.looped)

    def test_one_program_does_not_finish_two_missions(self):
        """Sonst rauscht eine Aufgabe ungelesen vorbei, während noch der alte Code im Editor steht."""
        for before, mission in zip(missions.MISSIONS, missions.MISSIONS[1:]):
            if mission.wants_code and before.solution and not mission.bench:   # der Prüfstand braucht einen eigenen Start
                with self.subTest(mission.key):
                    old = {"main.py": before.solution}
                    self.assertTrue(mission.missing(missions.analyse(old)) or trials.attempt(mission, old, "main.py"))

    def test_every_mission_can_be_finished_in_order(self):
        world = World(seed=1)
        for index, mission in enumerate(missions.MISSIONS):
            self.assertEqual(world.mission, index, mission.title)
            code = missions.Code()
            if mission.upgrade:
                self.assertTrue(mission.goals(world))
                world.levels[mission.upgrade] = mission.level
            elif mission.wants_code:
                code = self.read(mission)
                missions.advance(world, code)
                self.assertEqual(world.mission, index, mission.key)   # Die richtigen Wörter allein reichen nicht
                world.proven.add(mission.key)
                if mission.trial:
                    missions.advance(world, code)
                    self.assertEqual(world.mission, index, mission.key)   # richtig, aber noch nicht gestartet
                    world.shown.add(mission.key)
                if mission.key == "first_signal":
                    missions.advance(world, code)
                    self.assertEqual(world.mission, index)   # gestartet, aber die Boje stand gar nicht da
                    world.heard = True
                if mission.bench is not None:
                    missions.advance(world, code)
                    self.assertEqual(world.mission, index, mission.key)   # Tippen allein reicht nicht
                    world.passed.add(mission.key)
            elif mission.bench:
                world.passed.add(mission.key)
            elif mission.rate or mission.record:
                self.assertTrue(mission.goals(world))
                world.gains.extend([(world.time, item, need) for item, _, need in mission.goals(world)])
            else:
                world.total["engine" if mission.key == "engine" else "nodule"] = 1
                if mission.key in ("caesar", "primes", "brackets"):
                    world.kinds.add(mission.key)
            missions.advance(world, code)
            world.gains.clear()
        self.assertEqual(world.mission, len(missions.MISSIONS))

    def worlds(self):
        """Zu jeder Mission ein Spielstand, wie er in diesem Moment aussieht."""
        return ((mission, practice.field(mission, seed=4)) for mission in missions.MISSIONS)

    def test_every_solution_works_on_its_practice_field(self):
        """„Noch einmal machen“, „Nachholen“ und die Auffrischung: Auf dem Übungsfeld steht alles, was die Lösung braucht, auch beim zweiten Start."""
        from concurrent.futures import ThreadPoolExecutor
        from game import projects

        def attempt(mission):
            wrong, world = [], practice.field(mission, seed=3)
            world.proven.add(mission.key), world.shown.add(mission.key), world.passed.add(mission.key)
            files = {**dict(mission.files), "practice.py": mission.solution}
            code = missions.analyse(files)
            for number in (1, 2):
                with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
                    practice.supply(mission, folder)
                    for name, text in files.items():
                        with open(os.path.join(folder, name), "w", encoding="utf-8") as f:
                            f.write(text)
                    begin = world.time
                    if number == 2:   # auf langsamen Rechnern läuft der erste Start weiter als nötig und verkauft dabei alles
                        fresh = practice.field(mission, seed=3)
                        world.items.update({item: max(amount, fresh.items[item]) for item, amount in world.items.items() if item != "coin"})
                    session, end, done = Session(world, folder, "practice.py", realtime=False, max_time=world.time + 900, answers=[str(n % 20 + 1) for n in range(60)]), time.time() + 240, False   # die Macs bei GitHub sind langsam
                    while session.running and not done and time.time() < end:
                        with session.lock:
                            done = world.time > begin + 60 and mission.done(world, code)   # Schleifen ohne Ende: eine Minute lang ohne Fehler
                        time.sleep(0.003)
                    session.stop()
                    if session.error or not (done or mission.done(world, code)):
                        wrong.append((mission.key, number, session.error, mission.goals(world)))
            return wrong

        with ThreadPoolExecutor(min(4, os.cpu_count() or 1)) as pool:
            found = [problem for wrong in pool.map(attempt, [m for m in (*missions.MISSIONS, *projects.PROJECTS) if not m.upgrade]) for problem in wrong]
        self.assertEqual(found, [])

    def test_a_greeting_is_fine(self):
        """Zahlenraten: Was vor dem ersten Versuch dasteht, zählt nicht als Antwort."""
        mission = next(m for m in missions.MISSIONS if m.key == "guess")
        greeting = 'print("Rate eine Zahl von 1 bis 20")\nprint()\nprint("Los!")\n'
        self.assertIsNone(trials.attempt(mission, {"main.py": greeting + mission.solution}, "main.py"))
        same = 'import random\nsecret = random.randint(1, 20)\nguess = 0\nprint("Hallo")\nwhile guess != secret:\n    guess = int(input("?"))\n    print("falsch" if guess != secret else "richtig")'
        self.assertIn("dasselbe", trials.attempt(mission, {"main.py": greeting + same}, "main.py"))

    def test_missions_pay_a_reward_once(self):
        """Jede Mission außer den Käufen bringt etwas, aber nur beim ersten Mal, und nichts, was man noch nicht kennt."""
        found = {"nodule"}
        for mission in missions.MISSIONS:
            prize = missions.REWARDS.get(mission.key, {})
            self.assertEqual(bool(prize), not mission.upgrade, mission.key)
            self.assertFalse(set(prize) & set(B.RECIPES), mission.key)
            self.assertTrue(all(amount >= 1 for amount in prize.values()), mission.key)
            found |= {"drills": {"ore"}, "crystals": {"crystal"}, "beacons": {"data"}, "sonar": {"relic"}, "mussels": {"pearl"},
                      "market": {"coin"}}.get(mission.upgrade, set())
            self.assertLessEqual(set(prize), found, mission.key)
        # Zusammen nie mehr als gut die Hälfte vom nächsten Kauf, sonst muss niemand mehr sammeln.
        # Nur der Antrieb ist so billig, dass schon eine Knolle je Mission dafür reicht
        waiting = Counter()
        for mission in missions.MISSIONS:
            waiting.update(missions.REWARDS.get(mission.key, {}))
            if mission.upgrade:
                cost = B.UPGRADES[mission.upgrade][3][mission.level - 1]
                for item, amount in waiting.items():
                    self.assertLessEqual(amount, max(cost[item] * 0.55, 9), (mission.key, item))
                waiting.clear()
        world = World()
        rates = world.rates()
        world.learned("first_run")
        once = dict(world.items)
        self.assertEqual(once["nodule"], missions.REWARDS["first_run"]["nodule"])
        self.assertEqual(world.rates(), rates)             # „pro Minute“ zählt nur Geerntetes
        world.mission = 1
        world.learned("first_run")                          # noch einmal gemacht
        self.assertEqual(world.items, once)
        world.mission = 9
        world.skipped.add("loop")
        world.learned("loop")                               # nachgeholt
        world.learned("loop")
        self.assertEqual(world.items["nodule"], once["nodule"] + missions.REWARDS["loop"]["nodule"])

    def test_solutions_really_work(self):
        """Führt jede Lösung aus der Hilfe im Spiel aus, mit den bis dahin gekauften Upgrades."""
        code = {m.key: m.solution for m in missions.MISSIONS}
        for mission, world in self.worlds():
            self.assertTrue(mission.solution, mission.key)
            if mission.key in solutions.SOLUTIONS and not mission.trial:   # die großen prüft BigSolutionsTest
                continue
            with self.subTest(mission.key):
                goal = {item: need for item, _, need in mission.goals(world)}
                owned = (lambda: all(world.items[i] >= n for i, n in goal.items())) if mission.upgrade else None   # kaufen geht auch per Klick
                for key in {"unpack": ["first_signal"], "swap_if": ["swap"]}.get(mission.key, ()):   # baut auf der Mission davor auf
                    self.run_code(code[key], world, max_time=60)
                answers = {"ask_name": ["Ada"], "ask_number": ["21"], "guess": map(str, range(1, 21))}.get(mission.key, ())
                before = [code["write_file"], mission.solution] if mission.key == "read_file" else [mission.solution]
                if mission.bench is not None:
                    self.assertEqual(self.try_out(mission, "\n".join(before), world, answers), [])
                    continue
                session, _ = self.run_code(mission.solution, world, max_time=world.time + 3600 if mission.upgrade else world.time + 400, timeout=60, answers=answers,
                                           until=owned and (lambda: owned() or mission.done(world, None)))
                self.assertIsNone(session.error)
                if mission.upgrade:
                    self.assertTrue(owned() or mission.done(world, None), world.items)
                elif mission.challenge:
                    if mission.proof:
                        self.assertTrue(mission.proof(world))
                    for item, need in goal.items():
                        self.assertGreaterEqual(best(world, mission, item), need, item)
                elif "launch" in mission.names:
                    self.assertEqual(session._next_id, 2)

    def try_out(self, mission, code, world=None, answers=()):
        """Was der Prüfstand zu bemängeln hat. []: bestanden"""
        world = world or rich_world()
        session, _ = self.run_code(code, world, bench=(mission.key, mission.bench), answers=answers,
                                   **{name[:-3]: text for name, text in mission.files})
        self.assertEqual(mission.key in world.passed, session.error is None and all(right for *_, right in session.tested))
        return [session.error] if session.error else [result for result in session.tested if not result[3]]

    def test_the_bench_finds_mistakes(self):
        """Was Anfänger wirklich schreiben, darf nicht als richtig durchgehen."""
        by_key = {m.key: m for m in missions.MISSIONS}
        for key, code in (
                ("tested", "def double(n):\n    print(n * 2)"), ("tested", "def Double(n):\n    return n * 2"), ("tested", "double = 4"),
                ("tested", "def double(n):\n    return 8"), ("tested", ""), ("larger", "def larger(a, b):\n    if a > b:\n        return a"),
                ("default", "def cost(amount, price):\n    return amount * price"), ("lookup", "def price_of(n):\n    return {'ore': 2, 'pearl': 9}[n]"),
                ("count_all", "def count_all(words):\n    t = {}\n    for w in words:\n        t[w] = 1\n    return t"),
                ("add_texts", "def add_texts(a, b):\n    return a + b"), ("safe_number", "def to_number(t):\n    return int(t)"),
                ("read_list", "def read_list(line):\n    return dict(e.split(':') for e in line.split(','))"),
                ("keep", "def heavy(n):\n    return [x for x in n if x >= 10]"),
                ("average", "def average(n):\n    return sum(n) / len(n)"), ("by_amount", "def by_amount(p):\n    return sorted(p)"),
                ("method", "class Tank:\n    level = 0\n    def __init__(self, r):\n        pass\n    def fill(self, a):\n        Tank.level += a\n        return Tank.level"),
                ("full_tank", by_key["method"].solution), ("store", "class Store:\n    things = {}\n    def put(self, n, a):\n        self.things[n] = a"),
                ("repair_1", by_key["repair_1"].starter), ("repair_2", by_key["repair_2"].starter), ("dice", "import randm")):
            with self.subTest(key, code=code):
                self.assertTrue(self.try_out(by_key[key], code))
        world = rich_world()
        _, out = self.run_code("def double(n):\n    print('x')", world, bench=("tested", ("double(4) -> 8",)))
        self.assertEqual(out, ["Prüfstand: Das Spiel probiert deinen Befehl aus.", "x", "✗ double(4) → None, richtig wäre 8"])
        # Andere richtige Wege zählen genauso
        for key, code in (
                ("tested", "def double(x):\n    return x + x"), ("tested", "double = lambda x: 2 * x"), ("larger", "def larger(a, b):\n    return max(a, b)"),
                ("count_all", "from collections import Counter\ndef count_all(words):\n    return Counter(words)"),
                ("richest", "def richest(s):\n    return max(s, key=s.get)"), ("repair_1", "def middle(a, b):\n    return (a + b) / 2"),
                ("top_three", "def top_three(s):\n    return sorted(s, key=s.get, reverse=True)[:3]")):
            with self.subTest(key, code=code):
                self.assertEqual(self.try_out(by_key[key], code), [])

    def test_programs_can_ask(self):
        world = World()
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
            with open(os.path.join(folder, "main.py"), "w", encoding="utf-8") as f:
                f.write("a = input('Name? ')\nwith open('log.txt', 'w') as f:\n    f.write(a + ' ß')\nprint(open('log.txt').read())")
            session = Session(world, folder, "main.py")
            self.wait(lambda: session.asking)
            self.assertEqual((session.asking[1], session.silent()), ("Name? ", 0.0))
            session.answer("Zoë")
            self.wait(lambda: not session.running)
            self.assertIsNone(session.error)
            self.assertEqual([text for _, text in session.output], ["Name? Zoë", "Zoë ß"])
            session.answer("zu spät")   # darf nichts kaputt machen
            session.thread.join(5)

    def test_challenges_need_a_better_program(self):
        """Mit dem Programm von vorher darf eine Köpfchen-Aufgabe nicht zu schaffen sein."""
        simple = {"quicker": "move", "meanwhile": "ore", "longer": "meanwhile", "crystals": "crystal_column", "drill_field": "longer",
                  "nonstop": "puzzle", "buoy_row": "nonstop", "hunt": "wreck", "crew": "tour", "sort": "sort_round", "profit": "sell"}
        self.assertEqual(set(simple), {m.key for m in missions.MISSIONS if m.rate or m.record})
        code = {m.key: m.solution for m in missions.MISSIONS}
        for mission, world in self.worlds():
            if mission.key in simple:
                with self.subTest(mission.key):
                    source = code[simple[mission.key]]
                    if mission.key in ("crystals", "sort", "nonstop"):   # in einer Schleife wäre es schon die Lösung
                        self.run_code(source, world, max_time=400)
                    else:
                        self.run_code(source if "while True" in source else "while True:\n" + re.sub("(?m)^", "    ", source), world, max_time=400)
                    self.assertTrue(any(best(world, mission, item) < need for item, _, need in mission.goals(world)))

    def test_help_names_what_is_missing(self):
        ore = next(m for m in missions.MISSIONS if m.title[0] == "Fördere Erz")
        code = missions.analyse({"main.py": "build(Thing.DRILL)\nwhile True:\n    collect()"})
        self.assertEqual(ore.missing(code), ["build() in einer Schleife", "measure() in einer Schleife"])
        broken = missions.analyse({"a.py": "collect()", "b.py": "x = 1\nwhile True\n"}).broken
        self.assertEqual(broken, ("b.py", 2))


class CoachTests(CodeCase):
    """Der Hilfe-Knopf muss typische Anfängerfehler erkennen und darf richtigen Code nie bemängeln."""

    def look(self, key, source, world=None, **rest):
        mission = next(m for m in missions.MISSIONS if m.key == key)
        scripts = source if isinstance(source, dict) else {"main.py": source}
        return coach.Situation(world or World(seed=1), mission, scripts, "main.py", missions.analyse(scripts), **rest)

    def test_typing_mistakes(self):
        for source, line, right in (
                ("while True\n    collect()", 1, "while True:"), ("while True:\ncollect()", 2, "    collect()"),
                ("collect()\nwait(4", 2, "wait(4)"), ("collect()\n  wait(4)", 2, "wait(4)"), ("print(“Hi”)", 1, 'print("Hi")'),
                ('print("Hi)', 1, 'print("Hi")'), ("if measure() = 3:\n    wait()", 1, "if measure() == 3:"),
                ("Collect()", 1, "collect()"), ("wait(1)\ncolect()", 2, "collect()"), ("collect", 1, "collect()"),
                ("while can_collect:\n    collect()", 1, "while can_collect():"), ("sammle()", 1, "collect()"),
                ("wenn True:\n    wait()", 1, "if True:"), ("While True:\n    wait()", 1, "while True:"),
                ("collect() wait(4)", 1, "collect()\nwait(4)"), ("i = 0\ni++", 2, "i += 1"), ("move()", 1, "move(North)"),
                ("collect(3)", 1, "collect()"), ('move("North")', 1, "move(North)"), ("move(north)", 1, "move(North)"),
                ("build(Thing.drill)", 1, "build(Thing.DRILL)"), ("while true:\n    collect()", 1, "while True:"),
                ("for i in range(3:\n    collect()", 1, "for i in range(3):"), ("print hallo", 1, "print(hallo)"),
                ("x = 1\nif x == 1:\n    wait()\nelse if x == 2:\n    wait()", 4, "elif x == 2:"),
                ("def a():\n    pass\nlaunch(a())", 3, "launch(a)"), ("wait = 3", 1, "my_wait = 3"),
                ("for i in range(3):\n", 1, "for i in range(3):\n    collect()"), ("collect()\nwhile True:\n    pass", 2, "while True:\n    collect()"),
                ("x = 1\nx == 5\nprint(x)", 2, "x = 5"), ("for i in 5:\n    wait()", 1, "for i in range(5):"),
                ("for x in get_size():\n    move(East)", 1, "for x in range(get_size()):"),
                ("while True:\n    collect()\nwait(4)", 3, None), ("print(hallo)", 1, None), ("return 3", 1, None),
                ("whle True:\n    wait()", 1, "while True:"), ("while True:\n    if can_collect():\n        collect()\n    ele:\n        wait()", 4, "else:"),
                ("for i n range(3):\n    wait()", 1, "for i in range(3):"), ("for i range(3):\n    wait()", 1, "for i in range(3):"),
                ("defgo():\n    wait()\ngo()", 1, "def go():"), ("ifcan_collect():\n    wait()", 1, "if can_collect():"),
                ("collect)", 1, "collect()"), ("collect())", 1, "collect()"), ("print(1]", 1, "print(1)"), ('collect()"', 1, "collect()"),
                ('for c in "abc:\n    print(c)', 1, 'for c in "abc":'), ('print(Hi")', 1, 'print("Hi")'), ('print"Hi")', 1, 'print("Hi")'),
                ("while True:\n    collect()\n        wait(4)", 3, "    wait(4)"), ("while get_x() > 1:(\n    wait()", 1, "while get_x() > 1:"),
                ("if can_collect and count(Item.ORE) < 5:\n    collect()", 1, "if can_collect() and count(Item.ORE) < 5:"),
                ("count = 0\nprint(count(Item.ORE))", 1, "my_count = 0"), ("print(xyz)\ncount = 0\ncount += 1", 1, None),
                ("if 1:\n    wait()\n  wait()", 3, "    wait()"), ("collect()\nelse:\n    wait()", 2, None), ("a b c", 1, None)):
            with self.subTest(source=source):
                found = coach.diagnose(self.look("loop", source))
                self.assertEqual((found["kind"], found["line"], found["right"]), ("problem", line, right), found["title"])

    def test_advice_about_else_leads_to_running_code(self):
        """Wer jedem Vorschlag folgt, hat nach wenigen Schritten ein Programm, das Python versteht (#315)"""
        for source in ("if not move(East):\n    while move(West):\nelse:\n    collect()", "if not move(East):\n    while move(West):\n        collect()\n        else:\n    collect()",
                       "if can_collect():\n    collect()\n    else:\n        move(North)", "while True:\n    if can_collect():\n        collect()\n  else:\n        wait()",
                       "while True:\n    if can_collect():\n        collect()\nelse if get_x() == 2:\n    wait()", "if can_collect():\n    while True:\nwait()",
                       "try:\n    collect()\n    except GameError:\n    wait()", "if can_collect():\nelse:\n    wait()", "if can_collect():\n    collect()\n    elif get_x() == 1:\n    wait()"):
            with self.subTest(source=source):
                now, seen = source, set()
                for _ in range(5):
                    error = coach.syntax_error("main.py", now)
                    if error is None:
                        break
                    found = coach.explain_syntax("main.py", now, error)
                    self.assertIsNotNone(found["right"], (found["title"], now))
                    lines, at = now.split("\n"), found["line"] - 1
                    space = lines[at][:len(lines[at]) - len(lines[at].lstrip())]
                    lines[at] = found["right"] if found["wrong"] == lines[at] and (space or found["right"] != found["right"].lstrip() or "\n" in found["right"]) else space + found["right"]
                    now = "\n".join(lines)
                    self.assertNotIn(now, seen, "Die Hilfe schickt im Kreis")
                    seen.add(now)
                self.assertIsNone(coach.syntax_error("main.py", now), now)

    # Programm -> die richtige Zeile. None: Es gibt keinen Vorschlag, aber eine passende Erklärung
    SLIPS = {
        # Richtungen
        "move(Nord)": "move(North)", "move(Ost)": "move(East)", "move(Süd)": "move(South)", "move(Sued)": "move(South)", "move(oben)": "move(North)",
        "move(hoch)": "move(North)", "move(rechts)": "move(East)", "move(links)": "move(West)", "move(up)": "move(North)", "move(right)": "move(East)", "move(N)": "move(North)",
        "move(\"oben\")": "move(North)", "nord()": "move(North)", "for r in [Nord, Ost]:\n    move(r)": "for r in [North, East]:", "move(Direction.oben)": "move(Direction.North)",
        "bewege()": "move(North)", "gehe()": "move(North)", "bewege(rechts)": "move(East)",
        "move(2)": "for i in range(2):\n    move(North)", "move(North, 2)": "for i in range(2):\n    move(North)", "move.North()": "move(North)", "move.rechts(2)": "for i in range(2):\n    move(East)",
        # Zahlen
        "sell(Item.ORE, 1.000)": "sell(Item.ORE, 1000)", "sell(Item.ORE, 1,000)": "sell(Item.ORE, 1000)", "sell(Item.ORE, 1 000)": "sell(Item.ORE, 1000)",
        "if get_price(Item.ORE) > 0,01:\n    wait()": "if get_price(Item.ORE) > 0.01:", "if count(Item.ORE) > 1,000:\n    wait()": "if count(Item.ORE) > 1000:",
        "if count(Item.ORE) > 1.000:\n    wait()": "if count(Item.ORE) > 1000:", "wait(4,0)": "wait(4.0)", "wait(0,5)": "wait(0.5)", "preis = 0,5\nprint(preis)": "preis = 0.5",
        "for i in range(1,000):\n    wait()": "for i in range(1000):", "sell(Item.ORE, \"100\")": "sell(Item.ORE, 100)", "sell(100)": "sell(Item.ORE, 100)",
        # Namen aus dem Spiel
        "build('DRILL')": "build(Thing.DRILL)", "count(\"ore\")": "count(Item.ORE)", "unlock('SPEED')": "unlock(Upgrade.SPEED)", "build(\"bohrer\")": "build(Thing.DRILL)",
        "build(3)": "build(Thing.DRILL)", "count(Thing.CRYSTAL)": "count(Item.CRYSTAL)", "build(Item.ORE)": None, "count(item.nodule)": "count(Item.NODULE)", "build(thing.drill)": "build(Thing.DRILL)",
        "build.Thing.DRILL()": "build(Thing.DRILL)", "zähle(Item.ORE)": "count(Item.ORE)",
        # Schreibweisen aus anderen Sprachen
        "while True;\n    collect()": "while True:",  "function greet():\n    wait()": "def greet():", "function greet() {\n    wait()\n}": "def greet():",
        "if 3 => 2:\n    wait()": "if 3 >= 2:", "if 3 =< 4\n    wait()": "if 3 <= 4:", "if 1 <> 2:\n    wait()": "if 1 != 2:", "if can_collect() && True:\n    collect()": "if can_collect() and True:",
        "if !can_collect():\n    wait()": "if not can_collect():", "let x = 5;": "x = 5", "console.log(\"Hi\")": "print(\"Hi\")", "wait(4) // warten": "wait(4)  # warten", "// Notiz": "# Notiz",
        "end": None, "}": None, "sleep(3)": "wait(3)", "zeige(\"Hi\")": "print(\"Hi\")",
        "for (i = 0; i < 3; i++) {\n    collect()\n}": "for i in range(3):", "for (int i = 0; i < 3; i++) {\n    collect()\n}": "for i in range(3):",
        "for (let runde = 1; runde <= 10; runde++) {\n    collect()\n}": "for runde in range(1, 11):", "for (var i = 10; i > 0; i--) {\n    collect()\n}": "for i in range(10, 0, -1):",
        "for (i = 0; i < get_size(); i += 2) {\n    collect()\n}": "for i in range(0, get_size(), 2):",
        "for (i = 0; i <= get_size(); ++i) {\n    collect()\n}": "for i in range(get_size() + 1):", "for (int i = 9; i >= 0; i = i - 3) {\n    collect()\n}": "for i in range(9, -1, -3):",
        "for (let x of [1, 2]) {\n    collect()\n}": "for x in [1, 2]:", "for (int x : [1, 2]) {\n    collect()\n}": "for x in [1, 2]:", "while (true) {\n    collect()\n}": "while True:",
        "while (True) {\n    collect()\n}": "while True:", "while(1){\n    collect()\n}": "while 1:",
        "while (count(Item.ORE) < 5 && !can_collect()) {\n    collect()\n}": "while count(Item.ORE) < 5 and not can_collect():",
        "if (count(Item.ORE) === 5) {\n    collect()\n}": "if count(Item.ORE) == 5:", "do {\n    collect()\n}": "while True:", "void greet() {\n    collect()\n}": "def greet():",
        "public static void greet(int n, String name) {\n    collect()\n}": "def greet(n, name):", "const greet = () => {\n    collect()\n}": "def greet():",
        "for i = 0; i < 3; i++:\n    collect()": "for i in range(3):", "for (i in range(3)):\n    collect()": "for i in range(3):",
        "if (can_collect()) collect();": "if can_collect():\n    collect()", "if can_collect():\n    collect()\n} else if (measure() > 5) {\n    wait(1)\n}": "elif measure() > 5:",
        "if can_collect():\n    collect()\n} else {\n    wait(1)\n}": "else:", "switch (3) {\n    case 1:\n        collect()\n}": None, "i = 0\ni++;": "i += 1", "i = 0\ni--": "i -= 1",
        "i = 0\n++i": "i += 1", "i = 0\n--i;": "i -= 1", "x = can_collect() ? 1 : 2;": "x = 1 if can_collect() else 2", "cout << \"Hallo\" << endl;": "print(\"Hallo\")",
        "echo \"Hallo\";": "print(\"Hallo\")", "String name = \"Ada\";": "name = \"Ada\"", "double x = 5;": "x = 5", "x = null": "x = None",
        # Texte
        "print('Ich hab's')": "print(\"Ich hab's\")", "print(\"Sag \"Hallo\" laut\")": "print('Sag \"Hallo\" laut')", "print(\"Hallo\nWelt\")": "print(\"Hallo Welt\")",
        "print(\"Ich habe \" + 5)": "print(\"Ich habe\", 5)", "print(5 + \"a\")": "print(5, \"a\")", "x = \"a\" + 5\nprint(x)": "x = \"a\" + str(5)", "print[\"Hallo\"]": "print(\"Hallo\")",
        "print = 'Hallo'": "print('Hallo')",
        # Aufbau
        "def f(a b):\n    return a": "def f(a, b):", "def greet:\n    wait()": "def greet():", "def meine funktion():\n    wait()": "def meine_funktion():", "try:\n    sonar()\nprint(1)": None,
        "1x = 5": "x1 = 5", "meine zahl = 5\nprint(1)": "meine_zahl = 5", "mein-name = 5": "mein_name = 5", "x = ['ore': 2]": "x = {'ore': 2}", "print([for x in [1]: x*2])": "print([x*2 for x in [1]])",
        "print([x if x > 1 for x in [1]])": "print([x for x in [1] if x > 1])", "collect()collect()": "collect()\ncollect()", "def double(): return 2 * x": "def double(x): return 2 * x",
        "class Tank:\n    def __init__(self):\n        self.room = 1\n    def fill():\n        self.room = 2": "def fill(self):", "range = 5\nfor i in range(3):\n    wait()": "my_range = 5"}

    def test_typical_slips(self):
        """Jeder Vorschlag muss selbst stimmen: Danach meldet die Hilfe in dieser Zeile keinen Fehler mehr."""
        for language in ("de", "en"):
            with unittest.mock.patch.object(lang, "current", language):
                for source, right in self.SLIPS.items():
                    with self.subTest(source, language=language):
                        found = coach.diagnose(self.look("loop", source))
                        self.assertEqual((found["kind"], found["right"]), ("problem", right), found["title"])
                        self.assertNotIn(found["title"], ("Diese Zeile versteht Python nicht", "Python does not understand this line"))
                        if right:
                            lines, line = source.split("\n"), found["line"]
                            before = lines[line - 1][:len(lines[line - 1]) - len(lines[line - 1].lstrip())]
                            gone = 1 if "\nWelt" in source else 0
                            fixed = "\n".join([*lines[:line - 1], *(before + part for part in right.split("\n")), *lines[line + gone:]])
                            again = coach.diagnose(self.look("loop", fixed))
                            self.assertFalse(again["kind"] == "problem" and again["line"] == line, (fixed, again["title"]))

    def test_the_reason_is_named_everywhere(self):
        """Missionskarte und Ausgabe sagen dasselbe wie die Hilfe, statt nur „bricht mit einem Fehler ab“."""
        for source, reason in (("move(Nord)", "Meinst du North?"), ("move(2)", "move() fährt immer genau ein Feld."), ("print([1][3])", "So lang ist die Liste nicht."),
                               ("wait('x')", "wait() erwartet eine Zahl."), ("a = 'x'\nprint(a + 5)", "Text und Zahl lassen sich nicht zusammenrechnen.")):
            with self.subTest(source):
                error, scripts = self.run_code(source, World(seed=1))[0].error, {"main.py": source}
                self.assertEqual(coach.reason(error, scripts, World(seed=1)), reason)
        error = self.run_code("move(Nord)", World(seed=1))[0].error
        self.assertEqual(coach.hint(error, {"main.py": "move(Nord)"}), "Meinst du North? So stimmt die Zeile: move(North)")
        self.assertEqual(coach.hint(error, {}), error["hint"])

    def test_guessed_names(self):
        for source, right in (("count(Item.ERZ)", "count(Item.ORE)"), ("count(Item.Erz)", "count(Item.ORE)"), ("count(Item.KNOLLE)", "count(Item.NODULE)"),
                              ("count(Item.NODULES)", "count(Item.NODULE)"), ("build(Thing.BOHRER)", "build(Thing.DRILL)"),
                              ("build(Item.BOHRER)", "build(Thing.DRILL)"), ("count(Item.MÜNZEN)", "count(Item.COIN)"), ("count(Erz)", "count(Item.ORE)"),
                              ("unlock(Upgrade.SCHEINWERFER)", "unlock(Upgrade.SIZE)"), ("unlock(Upgrade.FLOODLIGHTS)", "unlock(Upgrade.SIZE)"),
                              ("count(Item.ore)", "count(Item.ORE)"), ("build(Thing.DRIL)", "build(Thing.DRILL)")):
            with self.subTest(source):
                found = coach.diagnose(self.look("loop", source))
                self.assertEqual((found["kind"], found["right"]), ("problem", right), found["title"])

    def test_written_out_instead_of_a_loop(self):
        five = "    print(measure())\n    wait(2)\n" * 5
        for source, title in ((f"if build(Thing.DRILL):\n    print('ok')\n{five}    collect()\nelse:\n    print('x')", "Das geht auch kürzer"),
                              ("build(Thing.DRILL)\nprint(measure())\ncollect()", "Es fehlt noch eine Schleife")):
            found = coach.diagnose(self.look("thermometer", source))
            self.assertEqual(found["title"], title)
            self.assertNotIn("nur einmal.", found["text"])
        self.assertIn("ohne Ende", coach.diagnose(self.look("loop", "collect()\nwait(4)\ncollect()"))["text"])
        for mission in missions.MISSIONS:   # richtige Lösungen bekommen den Hinweis nie
            self.assertIsNone(coach.written_out(mission, {"main.py": mission.solution}), mission.key)

    def test_correct_code_is_never_criticised(self):
        with open(os.path.join(ROOT, "tests", "solution_bot.py"), encoding="utf-8") as f:
            codes = [f.read(), *(m.solution for m in missions.MISSIONS), *MissionTests.GOOD.values(),
                     "from math import *\nprint(sqrt(4))", "import h\nh.los()", "los = collect\nlos()",
                     "while True:\n    if collect():\n        break\nwait(1)", "def f(x=North, *a, **k):\n    return x, a, k\nmove(f())",
                     "try:\n    sonar()\nexcept GameError as e:\n    print(e)", "print([x for x in range(3)], __name__)",
                     "def f():\n    while True:\n        for i in range(3):\n            return i\n    wait()\nf()",
                     "match [1, 2]:\n    case [a, *b]: print(a, b)", "n = 1\nprint((lambda q: q + n)(2))",
                     "count = 0\nfor i in range(3):\n    count += 1\nprint(count)", "def f(g=move):\n    return g is collect\nprint(f())",
                     "def total(numbers):\n    total = 0\n    for n in numbers:\n        total += n\n    if total > 5:\n        return 5\n    return total\nprint(total([2]))"]
        for code in codes:
            for source in code if isinstance(code, list) else [code]:
                with self.subTest(source=source[:80]):
                    self.assertIsNone(coach.syntax_error("main.py", source))
                    self.assertEqual(coach.mistakes("main.py", source), [])

    def test_errors_from_the_last_run(self):
        for source, line, title in (
                ("x = [1]\nprint(x[3])", 2, "So lang ist die Liste nicht"), ("print(1 / 0)", 1, "Durch 0 kann man nicht teilen"),
                ("wait(1)\nmove(North)", 2, "Das kannst du noch nicht"), ("import gibtsnicht", 1, "Diese Datei gibt es nicht"),
                ("print({}['a'])", 1, "Das steht nicht im Dictionary"), ("x = None\nprint(x + 1)", 2, "Hier ist gerade nichts: None"),
                ("def f():\n    f()\nf()", 2, "Die Funktion ruft sich endlos selbst auf"), ("wait('a')", 1, "Damit kann der Befehl nichts anfangen"),
                ("n = 0\ndef f():\n    n += 1\nf()", 3, "Diese Variable gehört nicht der Funktion"),
                ("print('a' + 1)", 1, "Text und Zahl lassen sich nicht zusammenrechnen"),
                ("print(1 + 'a')", 1, "Text und Zahl lassen sich nicht zusammenrechnen"),
                ("def f(a, b):\n    return a\nf(1)", 3, "f() braucht noch Angaben"),
                ("def f(a):\n    return a\nf(1, 2)", 3, "Zu viele Angaben für f()"),
                ("tank = 3\ntank([1])", 2, "Hier steht ein Wert, kein Befehl"),
                ("n = 3\nfor i in n:\n    pass", 2, "Das lässt sich nicht der Reihe nach durchgehen"),
                ("x = 5\nprint(x[0])", 2, "Eckige Klammern gehen hier nicht"), ("print('a' < 3)", 1, "Diese beiden lassen sich nicht vergleichen"),
                ("print({[1]: 2})", 1, "Damit kann man hier nicht nachschlagen"), ("a, b = [1, 2, 3]", 1, "Die Anzahl passt nicht"),
                ("int('3 Erz')", 1, "Dieser Text ist keine Zahl"), ("[1].index(2)", 1, "Das kommt darin nicht vor"),
                ("max([])", 1, "Die Liste ist leer"), ("[1].apend(2)", 1, "Meinst du .append?"),
                ("from json import dumbs", 1, "Das gibt es in der Datei nicht"),
                ("open('weg.txt')", 1, "Diese Datei gibt es noch nicht"),
                ("raise OSError('x')", 1, "Das Programm ist abgebrochen")):
            with self.subTest(source=source):
                error = self.run_code(source, World(seed=1))[0].error
                found = coach.diagnose(self.look("loop", source, error=error, ran={"main.py": source}))
                self.assertEqual((found["title"], found["line"]), (title, line))
                # Nach einer Änderung ist die alte Meldung kein Thema mehr
                found = coach.diagnose(self.look("loop", "collect()", error=error, ran={"main.py": source}))
                self.assertEqual(found["title"], "Es fehlt noch eine Schleife")

    def test_every_mission_names_the_next_step(self):
        for mission in missions.MISSIONS:
            if not mission.wants_code:
                continue
            for source in ("", "collect()", "def f():\n    collect()\n    move(North)"):
                with self.subTest(mission.key, source=source):
                    s = self.look(mission.key, source)
                    self.assertNotIn("Starte ihn", coach.diagnose(s)["title"])
                    self.assertIn(False, [done for _, done in coach.checklist(s)])
            world = World(seed=1)
            world.passed.add(mission.key)
            world.shown.add(mission.key)   # gestartet und zugesehen
            world.heard = True             # und ein Signal abgeholt
            solution = {"main.py": mission.solution, **dict(mission.files)}
            self.assertTrue(all(done for _, done in coach.checklist(self.look(mission.key, solution, world, proven=True))), mission.key)
        for key, source, title in (("tested", "", "noch kein double"), ("tested", "def dubble(n):\n    return n * 2", "noch kein double"),
                                   ("tested", "def double(n):\n    print(n * 2)", "mit return antwortet"), ("larger", "", "noch kein larger"),
                                   ("tested", "def double(n):\n    return n", "Starte dein Programm"), ("store", "", "noch kein Store"),
                                   ("repair_1", "collect()", "Es gibt noch kein middle")):
            self.assertIn(title, coach.diagnose(self.look(key, source))["title"])
        self.assertIn("nie benutzt", coach.diagnose(self.look("sequence", "def f():\n    collect()"))["title"])
        self.assertIn("nicht in der Schleife", coach.diagnose(
            self.look("loop", "for i in range(3):\n    wait(1)\ncollect()"))["title"])

    def test_a_raw_material_has_no_recipe(self):
        """Fehlen beim Motor Perlen, bricht auch unsere Lösung ab. Die Hilfe sagt dann, was los ist."""
        source, world = practice.by_key("engine").solution, World(seed=1)
        error = {"type": "AttributeError", "msg": "'NoneType' object has no attribute 'items'", "file": "main.py", "line": 2, "hint": ""}
        found = coach.diagnose(self.look("engine", source, world, ran={"main.py": source}, error=error))
        self.assertIn("fehlt ein Rohstoff", found["title"])

    def test_first_mistakes(self):
        """Was Anfänger wirklich tippen: Der Vorschlag muss stimmen und in beiden Sprachen da sein."""
        for source, right in (
                ("print(Guten Morgen)", 'print("Guten Morgen")'), ("print(Hallo, wie geht es dir?)", 'print("Hallo, wie geht es dir?")'),
                ("print('Hallo\")", "print('Hallo')"), ("print(\"Hallo')", 'print("Hallo")'), ("wait 4", "wait(4)"), ("wait('4')", "wait(4)"),
                ("wait(4 Sekunden)", "wait(4)"), ("move North", "move(North)"), ("collect[]", "collect()"), ("move[North]", "move(North)"),
                ("if move North:\n    collect()", "if move(North):"), ("for i in range 3:\n    collect()", "for i in range(3):"),
                ("for in range(3):\n    collect()", "for i in range(3):"), ("repeat(5):\n    collect()", "for i in range(5):"),
                ("count(Item.NODULE) = x", "x = count(Item.NODULE)"), ("5 = x", "x = 5"), ("x = count(NODULE)", "x = count(Item.NODULE)"),
                ("build(DRILL)", "build(Thing.DRILL)"), ("if look() == NODULE:\n    collect()", "if look() == Thing.NODULE:"),
                ("nodules = 3\nafter = nodule + 5", "after = nodules + 5"), ("x = 5\nprint(x Hallo)", None), ("print(1 2)", None),
                ("if can_collect() = True:\n    collect()", "if can_collect() == True:")):
            for language in ("de", "en"):
                with self.subTest(source, language=language):
                    lang.use(language)
                    try:
                        found = coach.diagnose(self.look("sequence", source))
                    finally:
                        lang.use("de")
                    self.assertEqual(found["right"], right, found)

    def test_steps_begin_with_a_capital_letter(self):
        for mission in missions.MISSIONS:
            for text, _ in coach.checklist(self.look(mission.key, "")):
                word = text.split()[0]
                self.assertTrue(not word.isalpha() or text[0].isupper() or word in ("else", "elif", "not", "in", "return", "pass", "break", "try", "global", "with", "import", "from", "class", "continue"), text)

    def test_amounts(self):
        self.assertEqual([coach.B.amount("nodule", 1), coach.B.amount("nodule", 20), coach.B.amount("ore", 5000)], ["1 Knolle", "20 Knollen", "5.000 Erz"])

    def test_receive_without_signal(self):
        source = "task, data = receive()\nprint(task)"
        error = {"type": "TypeError", "msg": "cannot unpack non-iterable NoneType object", "file": "main.py", "line": 1, "hint": ""}
        world = World(seed=1)
        world.levels.update(drills=1, crystals=1, beacons=1)
        drone = world.drones[0]
        world.cells[drone.y][drone.x].kind = "crystal"                    # Boje konnte hier nicht gebaut werden
        found = coach.diagnose(self.look("unpack", source, world, ran={"main.py": source}, error=error))
        self.assertIn("keine Funkboje", found["title"])
        self.assertIn("remove()", found["text"])
        world.cells[drone.y][drone.x].kind = "beacon"                     # Boje da, aber noch zu früh
        found = coach.diagnose(self.look("unpack", source, world, ran={"main.py": source}, error=error))
        self.assertIn("noch kein Signal", found["title"])
        # Eine Boje baut man nur einmal: Schon der erste Fehlschlag auf besetztem Feld wird erklärt
        world.habits.append((world.time, ("full", "beacon")))
        code = "build(Thing.BEACON)\nwait(7)\nprint(receive())"
        found = coach.diagnose(self.look("first_signal", code, world, ran={"main.py": code}))
        self.assertIn("besetzt", found["title"])
        world.habits.clear()
        found = coach.diagnose(self.look("first_signal", code, world, ran={"main.py": code}))
        self.assertIn("noch kein Signal", found["title"])
        # Ist das Programm fertig, gilt das auch für einen Bohrer. Läuft es noch, klappt es vielleicht in der nächsten Runde
        world.habits.clear()
        world.habits.append((world.time, ("full", "drill")))
        code = "build(Thing.DRILL)\nwhile measure() < 80:\n    wait(1)\ncollect()"
        for running in (False, True):
            found = coach.diagnose(self.look("wait_until", code, world, ran={"main.py": code}, running=running))
            self.assertEqual("besetzt" in found["title"], not running, found)

    def test_the_exercise_comes_first(self):
        """Ist statt der Übung das Programm der Farm offen, führt die Hilfe erst dorthin. Wer es in main.py löst, hat trotzdem recht."""
        farm, seen = "while True:\n    collect()\n    wait(4)\n", 0
        for mission in missions.MISSIONS:
            if mission.bench is None or not (mission.missing(missions.analyse({"main.py": farm})) or mission.command):
                continue
            seen += 1
            with self.subTest(mission.key):
                found = coach.diagnose(self.look(mission.key, farm, practising=False))
                self.assertIn("Öffne zuerst die Übung", found["title"])
                self.assertTrue(found["go"])
                self.assertFalse(coach.diagnose(self.look(mission.key, farm, practising=True)).get("go"), "Wer schon dort ist, wird nicht noch einmal hingeschickt")
                solved = coach.diagnose(self.look(mission.key, {"main.py": mission.solution, **dict(mission.files)}, practising=False))
                self.assertNotIn("Öffne zuerst die Übung", solved["title"] if solved else "")
        self.assertGreater(seen, 25)

    def test_running_programs(self):
        code = "while True:\n    collect()"
        same, world = {"main.py": code}, World(seed=1)

        def title(key="drive", source=code, **rest):
            return coach.diagnose(self.look(key, source, world, **rest))["title"]
        self.assertIn("Starte ihn", title())
        self.assertIn("altes Programm", title(ran={"main.py": "x"}, running=True))
        self.assertIn("angehalten", title(ran=same, running=True, paused=True))
        self.assertIn("schon fertig", title(source="collect()", ran={"main.py": "collect()"}))
        self.assertIn("sammelt gerade nichts davon: Knollen", title(ran=same, running=True, seconds=20))
        world.items["nodule"] = 3
        world.gains.append((world.time, "nodule", 3))
        self.assertIn("Alles in Ordnung", title(ran=same, running=True, seconds=20))
        self.assertIn("Zuerst brauchst du: Antrieb", title("drill"))
        world.items["nodule"] = 8
        found = coach.diagnose(self.look("drive", code, world, ran=same, running=True, seconds=20))
        self.assertEqual((found["kind"], found["buy"]), ("good", True))
        everything = coach.Situation(world, None, same, code=missions.analyse(same))
        self.assertIn("Starte ihn", coach.diagnose(everything)["title"])
        self.assertEqual(coach.checklist(everything), [])
        aside = coach.Situation(world, practice.by_key("repair_1"), same, code=missions.analyse(same), practising=False)
        self.assertIn("Öffne zuerst die Übung", coach.diagnose(aside)["title"])

    def test_old_drills_are_no_mistake(self):
        """Holt das Programm zwischendurch etwas anderes, brennen die alten Bohrer durch. Darüber meckert die Hilfe nicht."""
        world = rich_world()
        world.time = 300.0
        world.habits.extend((float(at), ("drilled",)) for at in range(100, 120))
        for at in range(270, 280):
            world.habits.extend(((float(at), ("burnt",)), (float(at), ("built", "drill"))))
        situation = lambda seconds: coach.explain_habits(coach.Situation(world, None, {"main.py": ""}, ran={"main.py": ""}, seconds=seconds))
        self.assertIsNone(situation(250))
        self.assertIn("brennen durch", situation(100)["title"])   # neu gestartet und seitdem keinen rechtzeitig geleert

    def test_bad_habits_are_noticed(self):
        """Programme ohne Fehlermeldung, die trotzdem nichts bringen."""
        for source, title, stock in (
                ("build(Thing.BEACON)\nwhile True:\n    if receive(): send(None)\n    wait(1)", "stimmt nicht", 10 ** 6),
                ("while True:\n    build(Thing.DRILL)\n    wait(40)\n    collect()", "brennen durch", 10 ** 6),
                ("while True:\n    build(Thing.DRILL)\n    wait(1)", "Zum Bauen fehlt dir: Knollen", 0),
                ("while True:\n    build(Thing.CRYSTAL)\n    wait(6)\n    collect()", "einzeln", 10 ** 6),
                ("while True:\n    move(South)", "gegen den Rand", 0)):
            world = rich_world()
            world.items.update(dict.fromkeys(world.items, stock))
            self.run_code(source, world, max_time=130)
            for english in (False, True):
                lang.use("en" if english else "de")
                found = coach.diagnose(self.look("station", source, world, ran={"main.py": source}, running=True, seconds=130))
                lang.use("de")
                if not english:
                    self.assertIn(title, found["title"])
                self.assertIsNotNone(found["book"])
        found = coach.diagnose(self.look("station", "while True: pass", running=True, silent=9))
        self.assertIn("passiert nichts", found["title"])
        source = "x = 1\nwhile x < 2:\n    print(end='')"
        self.assertIn("im Kreis", coach.diagnose(self.look("station", source, ran={"main.py": source}, running=True, silent=9))["title"])

    def test_notes_fit_the_solutions(self):
        for mission in missions.MISSIONS:
            left = [note[0] for note in mission.notes]
            for line in mission.solution.split("\n"):   # so verteilt die Oberfläche die Erklärungen
                if left and left[0] in line:
                    left.pop(0)
            self.assertEqual(left, [], mission.key)
        for book in (docs.HANDBOOK, docs_en.HANDBOOK):
            self.assertLess(max(course.GROUPS), len(book))
            self.assertEqual(len(course.PICTURES), len(book))   # jedes Kapitel hat seine Zeichnung

    def test_the_meridian_knows_every_chapter(self):
        """Die 3D-Welt zeigt, was im Logbuch steht. Kommt dort ein Abschnitt dazu, muss auch das Boot davon wissen."""
        with open(os.path.join(ROOT, "web", "js", "meridian.js"), encoding="utf-8") as f:
            text = f.read()
        chapters = re.findall(r"'(\w+)'", text[text.index("export const CHAPTERS"):].split(";")[0])
        self.assertEqual(chapters, list(story.STORY))
        named = set(re.findall(r"(?:from|to): '(\w+)'", text)) | set(re.findall(r"when\('(\w+)'\)", text))
        self.assertLessEqual(named, set(chapters))
        changes = set(re.findall(r"(?:from|to): '(\w+)'", text)) | set(re.findall(r"\['(\w+)', [\d.]", text))
        self.assertEqual(set(chapters) - changes, set())   # jedes Kapitel verändert etwas

    def test_every_drawing_exists(self):
        self.assertEqual(list(story.PICTURES), list(story.STORY))   # jeder Eintrag im Logbuch hat eine, die zu ihm passt
        folder = os.path.join(ROOT, "web", "drawings")
        self.assertEqual({f"{name}.webp" for name in (*course.PICTURES, *story.PICTURES.values())}, set(os.listdir(folder)))

    def test_tables_are_complete(self):
        """Tabellen stehen Zeile für Zeile als „| Wort | Bedeutung“ im Text, nie als Leerzeichen-Spalten."""
        for book in (docs.HANDBOOK, docs_en.HANDBOOK):
            for title, text in book:
                for line in text.split("\n"):
                    if line.startswith("|"):
                        self.assertRegex(line, r"^\| \S.* \| \S", title)
                    if line.startswith("    ") and "#" not in line:
                        self.assertNotRegex(line.strip(), r"\S {3,}\S", title)

    def test_examples_in_the_course_are_valid(self):
        for text in [t for book in (docs.HANDBOOK, docs_en.HANDBOOK) for _, t in book]:
            for block in re.split(r"\n[#?] ", "\n" + text):
                code = "\n".join(line[4:] for line in block.split("\n") if line.startswith("    "))
                wrong = any(word in block.lower() for word in ("falsch", "wrong", "fehler", "error", "strg", "ctrl"))
                if code and not wrong:
                    with self.subTest(code=code):
                        self.assertIsNone(coach.syntax_error("x", code + " pass" * code.endswith(":")))


class ConceptTests(CodeCase):
    """Neues wird erklärt, bevor man es braucht, und die Lösung steht nirgends vor den Tipps."""

    def test_no_gaps_in_knowledge(self):
        """Was eine Mission verlangt oder ihre Lösung benutzt, wurde vorher erklärt, und nie viel auf einmal."""
        words = set(docs.API) | checks.DEVICES | {"print", "range", "sum", "max", "sorted", "len", "append", "items", "index", "replace",
                                                  *checks.METHODS, *checks.WITH_VALUE}
        known = set()
        for mission in missions.MISSIONS:
            new = {name for page in mission.pages for name in page[0]} - known
            known |= new
            code = MissionTests.read(mission)
            code = mission.called(code)
            needed = {*mission.names, *mission.looped, *mission.forms, *(["tours"] if mission.tours else [])}
            with self.subTest(mission.key):
                # Hinter einem Namen kann auch eine Liste stecken
                maybe = {"letters"} if "each" in code.forms else set()
                self.assertEqual((needed | (code.names & words) | code.forms - maybe) - known, set())
                self.assertLessEqual(len(new - {"North", "East", "South", "West"}), 4)
                if mission.challenge:
                    self.assertEqual(new, set())   # dort geht es ums Vorgehen
                self.assertTrue(mission.pages)

    def test_the_drone_is_never_away_for_long(self):
        """Höchstens drei Missionen hintereinander, in denen die Drohne nichts zu tun hat (Issue 29)."""
        busy = {"collect", "move", "build", "remove", "measure", "tune", "wait", "look", "sonar", "salvage", "receive", "send", "swap", "sell",
                "craft", "launch", "can_collect", "unlock", "get_x", "get_price"}
        away = []
        for mission in missions.MISSIONS:
            away = [] if MissionTests.read(mission).names & busy else [*away, mission.key]
            self.assertLessEqual(len(away), 3, away)

    def test_names_in_code(self):
        """Was zum ersten Mal gebraucht wird, steht in der Erklärung, und jeder Name steht im Wörterbuch."""
        fresh = {m["key"]: m["names"] for m in missions.overview()}
        self.assertEqual(fresh["either"], [["Erz", "Item.ORE"]])
        for english, book in ((False, docs.HANDBOOK), (True, docs_en.HANDBOOK)):
            glossary = book[missions.GLOSSARY][1]
            for kind, entries in names.NAMES.items():
                for code, titles in entries.items() if kind != "Direction" else ():
                    self.assertIn(f"| {titles[english]} | {kind}.{code}\n", glossary)
                self.assertEqual(set(entries), {m.name for m in API[kind]}, kind)

    def test_locks_match_the_rules(self):
        """Grau ist im Editor genau das, was die Regeln ohne Upgrade ablehnen."""
        arguments = {"move": "North", "swap": "North", "send": "1", "launch": "print", "sell": "Item.ORE, 1", "get_price": "Item.ORE",
                     "get_recipe": "Item.ALLOY", "craft": "Item.ALLOY, 1", "wait_for": None}
        for command in docs.API:
            if command in coach.FUNCTIONS and command not in ("wait_for", "unlock"):
                session, _ = self.run_code(f"{command}({arguments.get(command, coach.NEEDED.get(command, ''))})", World(seed=1), max_time=5)
                locked = bool(session.error) and "gesperrt" in session.error["msg"]
                self.assertEqual(locked, command in B.LOCKS or command == "build", (command, session.error))

    def test_patterns_are_python_with_gaps(self):
        for language in lang.LANGUAGES:
            lang.use(language)
            for mission in missions.MISSIONS:
                for page in mission.concepts():
                    with self.subTest(mission.key, title=page["title"], language=language):
                        count = iter(range(99))
                        names = {}
                        code = re.sub("‹([^›]*)›", lambda m: names.setdefault(m[1], f"x{next(count)}"), page["form"])
                        self.assertNotRegex(code, "[‹›]")
                        self.assertIsNone(coach.syntax_error("x", code))
                        self.assertTrue(all(page[k].strip() for k in ("title", "what", "how", "words")))
                        for k in ("what", "how"):
                            self.assertEqual(page[k].count("‹"), page[k].count("›"))
                        self.assertNotRegex(page["title"] + page["words"], "[‹›]")

    def test_the_solution_comes_last(self):
        def lines(text):
            return [line.strip() for line in text.split("\n") if line.strip()]
        for language in lang.LANGUAGES:
            lang.use(language)
            for mission in missions.MISSIONS:
                data = mission.to_dict()
                self.assertNotIn("sample", data)
                solution = lines(mission.solution)
                shown = [page["form"] for page in data["concepts"]]
                if mission.wants_code:
                    for source in ("", "collect()", "move(North)"):
                        found = coach.diagnose(CoachTests.look(self, mission.key, source))
                        shown.append(found["form"] or "")
                        self.assertLessEqual(len(lines(found["right"] or "")), 1, mission.key)
                for text in shown:
                    if len(solution) > 1:
                        self.assertFalse(set(solution) <= set(lines(text)), mission.key)
                self.assertNotRegex(data["text"], r"\w\(", mission.key)   # dort steht nur die Aufgabe, kein Code


class HandbookTests(CodeCase):
    """Jedes Beispiel für Fortgeschrittene und jede Lösung im Handbuch muss wirklich laufen."""

    @staticmethod
    def code(text):
        return "\n".join(line[4:] for line in text.split("\n") if line.startswith("    ") or not line)

    def test_chapter_numbers(self):
        for name, title in (("START", "Erste Schritte"), ("TROUBLE", "Was tun, wenn …?"), ("FIRST", "1. Dein erstes Programm"),
                            ("PLANNING", "8. Ein Programm planen"), ("TEXT", "9. Mit Text arbeiten"), ("LISTS_2", "12. Mehr über Listen"),
                            ("MODULES", "14. Fehler abfangen, Dateien, Klassen"), ("OUTSIDE", "15. Wie geht es nach dem Spiel weiter?"),
                            ("CHEATSHEET", "Python-Spickzettel"), ("SIGNALS", "Funkrätsel lösen"), ("SONAR", "Sonar und Relikte"),
                            ("SHOPPING", "Upgrades per Code"), ("WORKSHOP", "Werkstatt")):
            self.assertEqual(docs.HANDBOOK[getattr(missions, name)][0], title)
        self.assertEqual(missions.EVENTS, len(docs.HANDBOOK) - 1)
        for book in (docs.HANDBOOK, docs_en.HANDBOOK):
            for title, text in book:
                headings = re.findall(r"^[#?] (.+)$", text, re.M)
                self.assertEqual(len(headings), len(set(headings)), title)   # die Suche springt zur Überschrift
        for german, english in zip(docs.HANDBOOK, docs_en.HANDBOOK):
            if german[0] != "Wörterbuch":   # dort fehlt im Englischen die Übersetzung der Befehle
                self.assertEqual(*(len(re.findall(r"^[#?] ", t[1], re.M)) for t in (german, english)), german[0])

    def test_search_hints_belong_to_headings(self):
        """Die Stichwörter der Suche hängen an Überschriften, die es gibt. Wie gut sie findet, misst tests/search.mjs."""
        from game import search
        for number, book in enumerate((docs.HANDBOOK, docs_en.HANDBOOK)):
            places = Counter()
            for title, text in book:
                places[title] += 1
                for heading in re.findall(r"^[#?] (.+)$", text, re.M):
                    places[heading] += 1
                    places[f"{title} > {heading}"] += 1
            for headings, words in search.HINTS:
                self.assertEqual(places[headings[number]], 1, headings[number])
                self.assertTrue(words[number])

    def test_advanced_examples(self):
        for pair in advanced.CHAPTERS:
            for title, text in pair:
                with self.subTest(title):
                    code = self.code(text)
                    shown = re.findall(r"^\s*print\(.*\)\s+# (.*)$", code, re.M)
                    code = re.sub(r"^(\s*)print\((.*)\)(\s+# .*)$", r'\1print("@", \2)', code, flags=re.M)
                    go = "def go(x, y):\n    pass"
                    session, out = self.run_code(code, fahren=go, travel=go, answers=["Ada", "12", "abc", "5"])
                    self.assertIsNone(session.error)
                    lines = "\n".join(out).split("\n")
                    self.assertTrue(shown or title.startswith("10"))
                    self.assertEqual([line[2:] for line in lines if line.startswith("@ ")], shown)

    def test_puzzle_solutions(self):
        import random
        rng = random.Random(5)
        for _, text in advanced.SIGNALS:
            for source in [self.code(text)] + [f"{code}\ndef solve_{task}(data):\n    return solve({task!r}, data)"
                                               for code in [walkthroughs.SOLVE] for level in puzzles.TASKS.values() for task in level]:
                names = {"receive": lambda: None, "send": None}
                exec(source, names)
                for level in puzzles.TASKS.values():
                    for task, make in level.items():
                        if f"solve_{task}" in names:
                            for _ in range(60):
                                data, answer = make(rng)
                                given = [list(part) for part in data] if task == "merge" else data
                                self.assertEqual(names[f"solve_{task}"](given), answer, (task, data))
                if "solve" not in names:
                    self.assertEqual(sum(name.startswith("solve_") for name in names), 12)

    def test_walkthroughs(self):
        gain = {"MOVING": "nodule", "DRILLS": "ore", "CRYSTALS": "crystal", "SONAR": "relic", "FLEET": "nodule",
                "MUSSELS": "pearl", "MARKET": "coin", "WORKSHOP": "module"}
        self.assertEqual(set(gain), set(walkthroughs.WALKTHROUGHS))
        for name, item in gain.items():
            with self.subTest(name):
                world = rich_world(fleet=3, speed=4)
                code = walkthroughs.WALKTHROUGHS[name][1]
                call = {"DRILLS": "mine()", "CRYSTALS": "grow()", "SONAR": "find_wreck()", "MUSSELS": "pearls()"}.get(name, "")
                session, _ = self.run_code("\n".join((solutions.GO[1], solutions.CLEAR[1], code, call)), world, max_time=200)
                self.assertIsNone(session.error)
                self.assertGreater(world.total[item], 0)


class BigSolutionsTest(CodeCase):
    def test_big_solutions_in_a_row(self):
        """Wer immer die Lösung nimmt, kommt bis zur Station. Danach hat die Hilfe nichts zu meckern."""
        world = World(seed=4)
        for mission in missions.MISSIONS:
            if mission.key not in solutions.SOLUTIONS or mission.trial:
                if mission.upgrade:
                    world.levels[mission.upgrade] = max(world.levels[mission.upgrade], mission.level)
                    if mission.upgrade == "size":
                        world._resize(B.SIZES[mission.level])
                continue
            if mission.proof:   # sonst hängt der Vorrat davon ab, wann genau die Aufgabe davor angehalten wurde
                world.items["crystal"] = max(world.items["crystal"], 5000)
            start = world.time
            code = {"main.py": mission.solution}
            self.assertEqual(coach.mistakes("main.py", mission.solution), [])
            paced = mission.rate or mission.record
            goals = mission.goals(world)
            session, _ = self.run_code(mission.solution, world, max_time=start + (900 if paced else 4 * 3600), timeout=200,
                                       until=None if paced else lambda: mission.done(world, missions.Code()))
            minutes = (world.time - start) / 60
            print(f"{mission.key}: {minutes:.0f} min")
            with self.subTest(mission.key, minutes=minutes):
                self.assertIsNone(session.error)
                if paced:
                    for item, _, need in goals:
                        self.assertGreaterEqual(best(world, mission, item, start), need)
                else:
                    self.assertTrue(mission.done(world, missions.Code()))
                self.assertIsNone(coach.explain_habits(coach.Situation(world, mission, code, ran=code, seconds=minutes * 60)))


class LanguageSettingTests(CodeCase):
    def tearDown(self):
        lang.use("de")

    def test_system_language(self):
        if sys.platform != "win32":
            self.skipTest("nur Windows")
        for code, expected in ((0x407, "de"), (0xC07, "de"), (0x807, "de"), (0x409, "en"),
                               (0x40C, "en")):
            with unittest.mock.patch("ctypes.windll.kernel32.GetUserDefaultUILanguage",
                                     return_value=code):
                lang.use("auto")
            self.assertEqual(lang.current, expected, hex(code))

    def test_both_languages_are_complete(self):
        self.assertEqual(list(docs.API), list(docs_en.API))
        self.assertEqual(len(docs.HANDBOOK), len(docs_en.HANDBOOK))
        for mission in missions.MISSIONS:
            self.assertIn(len(mission.hints), (1, 2, 3, 4))
            self.assertIn(mission.book, (None, *range(len(docs.HANDBOOK))))
        lang.use("en")
        english = [m.to_dict() for m in missions.MISSIONS] + [docs_en.HANDBOOK, docs_en.API]
        english += [lang.pick(text) for u in B.UPGRADES.values() for text in u[1:3]]
        self.assertNotRegex(json.dumps(english, ensure_ascii=False), "[äöüßÄÖÜ„]")

    def test_errors_are_translated(self):
        for language, text in (("de", "gesperrt"), ("en", "locked")):
            lang.use(language)
            self.assertIn(text, self.run_code("sonar()", World())[0].error["msg"])
        error = self.run_code("print(x)")[0].error
        self.assertIn("typo", error["hint"])
        self.assertIn("expects a number", self.run_code("wait('a')")[0].error["msg"])


class StoryTests(CodeCase):
    def test_every_section_has_an_entry(self):
        self.assertEqual(list(story.STORY), list(missions.SECTIONS))
        for key, texts in story.STORY.items():
            self.assertEqual(len(texts), 2, key)
            for text in texts:
                self.assertTrue(120 < len(text) < 330, (key, len(text)))
                # Nur erzählen: kein Code, nichts, was man zum Weiterspielen wissen müsste
                self.assertNotRegex(text, r"\w\(|\b(Item|Thing|Upgrade)\.|Mission|mission", key)
        self.assertEqual(len({text for texts in story.STORY.values() for text in texts}), 2 * len(story.STORY))

    def test_every_chapter_has_an_ending(self):
        purchases = {m.key for m in missions.MISSIONS if m.upgrade}
        for key, parts in story.ENDINGS.items():
            self.assertIn(key, purchases)
            self.assertTrue(all(len(part) == 2 and all(part) for part in parts), key)
        told = [m["key"] for m in missions.overview() if m["story"]]
        self.assertEqual(told, list(missions.SECTIONS))


class SightTests(CodeCase):
    def tearDown(self):
        lang.use("de")

    def test_everything_on_the_seabed_is_explained(self):
        order = list(missions.SECTIONS)
        for key, entries in sights.SIGHTS.items():
            starts = [order.index(start) for start, _, _ in entries]
            self.assertEqual(starts, sorted(set(starts)), key)
            for _, name, text in entries:
                self.assertTrue(len(name) == len(text) == 2 and max(map(len, name)) < 34, key)
                for part in text:
                    self.assertTrue(60 < len(part) < 185, (key, len(part)))
                    self.assertNotRegex(part, r"\w\(|Mission|mission", key)   # nur zum Stöbern, nie eine Aufgabe
        for lang_ in ("de", "en"):
            lang.use(lang_)
            told = sights.every(order)
            self.assertEqual(set(told), set(sights.SIGHTS))
            self.assertEqual(told["anchor"][0][1], {"de": "Der alte Anker", "en": "The old anchor"}[lang_])

    def test_nothing_is_told_too_early(self):
        """Wer wie heißt, weiß man erst, wenn es im Logbuch stand."""
        order = list(missions.SECTIONS)
        for word, first in (("Ada", "first_crystal"), ("Meridian", "ask"), ("Leitstelle", "first_signal"), ("Sonar", "ping"), ("Schiffe", "trade")):
            for key, entries in sights.SIGHTS.items():
                for start, name, text in entries:
                    if word in name[0] + text[0] and (key, word) != ("plans", "Meridian"):
                        self.assertGreaterEqual(order.index(start), order.index(first), (key, word))

    def test_the_story_mentions_every_landmark(self):
        with open(os.path.join(ROOT, "web", "js", "landmarks.js"), encoding="utf-8") as f:
            marks = re.findall(r"sight: '(\w+)', from: (\d+)(?:, to: (\d+))?", f.read())
        words = {"anchor": ("Anker", "anchor"), "arch": ("Felsbogen", "rock arch"), "relay": ("Funkschüssel", "radio dish"), "rig": ("Bohrturm", "drilling rig"), "plane": ("Wasserflugzeug", "seaplane"),
                 "bones": ("Walskelett", "whale skeleton"), "clam": ("Riesenmuschel", "giant clam"), "buoys": ("Bojenkette", "chain of buoys")}
        self.assertEqual([key for key, _, _ in marks], list(words))
        told = list(story.STORY.values())
        for key, start, end in marks:   # genau dann, wenn es auch dasteht
            for i, word in enumerate(words[key]):
                self.assertTrue(any(word in entry[i] for entry in told[int(start):int(end or 99)]), (key, word))
                self.assertFalse(any(word in entry[i] for entry in told[:int(start)]), (key, word))


class RiddleTests(CodeCase):
    @staticmethod
    def output(code):
        """Was echtes Python dabei ausgibt, None bei Fehlern und Endlosschleifen."""
        import contextlib
        import io
        steps, out = [0], io.StringIO()

        def watch(*_):
            steps[0] += 1
            if steps[0] > 2000:
                raise TimeoutError
            return watch
        old = sys.gettrace()
        try:
            program = compile(code, "riddle", "exec")
            with contextlib.redirect_stdout(out):
                sys.settrace(watch)
                exec(program, {})
        except Exception:
            return None
        finally:
            sys.settrace(old)
        return out.getvalue().rstrip("\n")

    def test_exactly_one_answer_is_right(self):
        import itertools
        from game import riddles
        order = [m.key for m in missions.MISSIONS]
        self.assertEqual(len(riddles.BY_KEY), len(riddles.RIDDLES))
        self.assertEqual([order.index(r.after) for r in riddles.RIDDLES], sorted(order.index(r.after) for r in riddles.RIDDLES))
        for riddle in riddles.RIDDLES:
            with self.subTest(riddle.key):
                cards = riddle.cards()
                self.assertEqual(cards, riddle.cards())   # bleibt beim nächsten Öffnen gleich
                self.assertEqual(len(set(cards)), len(cards))
                if riddle.kind == "print":
                    self.assertEqual(self.output(riddle.code), riddle.shows)
                    self.assertGreaterEqual(len(riddle.wrong), 2)
                elif riddle.kind == "order":
                    right = ["\n".join(lines) for lines in itertools.permutations(cards) if self.output("\n".join(lines)) == riddle.shows]
                    self.assertEqual(right, [riddle.code])
                    self.assertNotEqual(cards, riddle.solution)
                else:
                    right = [tiles for tiles in itertools.product(riddle.wrong, repeat=len(riddle.fills)) if self.output(riddle.filled(tiles)) == riddle.shows]
                    self.assertEqual(right, [riddle.fills])

    def test_solving(self):
        from game import riddles
        world, riddle = World(), riddles.BY_KEY["loop_end"]
        self.assertIsNone(riddles.solve(world, "loop_end", riddle.solution))   # noch nicht dran
        self.assertIsNone(riddles.solve(world, ["x"], []))
        world.mission = [m.key for m in missions.MISSIONS].index("repeat") + 1
        self.assertFalse(riddles.solve(world, "loop_end", ["Pong"])["right"])
        self.assertFalse(riddles.solve(world, "loop_end", {"a": 1})["right"])
        before = dict(world.items)
        first = riddles.solve(world, "loop_end", riddle.solution)
        self.assertTrue(first["right"] and first["reward"])
        self.assertEqual(world.items["nodule"], before["nodule"] + dict(first["reward"])["nodule"])
        self.assertEqual(riddles.solve(world, "loop_end", riddle.solution)["reward"], [])   # nur einmal
        data = json.loads(json.dumps(world.to_dict()))
        self.assertEqual(World.from_dict(data).riddles, {"loop_end"})
        for junk in (None, 5, "loop_end", [[], 3]):
            self.assertEqual(World.from_dict({**data, "riddles": junk}).riddles, set())
        shown = json.dumps(riddles.overview())
        self.assertNotIn("solution", shown)


class ProjectTests(CodeCase):
    """Projekte: Jeder Weg zum Ergebnis gilt, halbe Sachen nicht."""
    # Fast fertig, aber eine Forderung fehlt
    UNFINISHED = {
        "report_home": ["for i in range(5):\n    collect()\n    wait(4)\nprint(count(Item.NODULE))", "print('Hi')\nfor i in range(5):\n    collect()\nprint(count(Item.NODULE))",
                        "print('Hi')\nfor i in range(5):\n    collect()\n    wait(4)", "print('Hi')\nwhile True:\n    collect()\n    wait(4)"],
        "round_trip": ["for i in range(2):\n    move(North)\n    collect()\nfor i in range(2):\n    move(South)\n    collect()", "for i in range(3):\n    collect()\n    move(North)\n    collect()\n    move(East)"],
        "careful": ["for i in range(4):\n    collect()\n    move(North)\nprint(4)", "print(0)"],
        "shift": ["collect()\nbuild(Thing.DRILL)\nwait(12)\ncollect()\nprint(count(Item.ORE))"],
        "two_columns": ["while True:\n    collect()\n    build(Thing.DRILL)\n    wait(8)\n    collect()\n    move(East)\n    collect()\n    move(West)"],
        "mirror": ["for i in range(5):\n    collect()\n    build(Thing.DRILL)\n    move(North)", "print('Hi')"],
        "dive_log": ["print(45, 120, 3)", "dives = [12, 31, 8, 24, 45]\nprint(max(dives), sum(dives))"],
        "treasure": ["while move(North):\n    salvage()\nprint(get_x(), get_y())"],
        "inventory": ["print(25)", "for i in range(5):\n    print(look())\n    move(North)"],
        "teamwork": ["def work():\n    while True:\n        collect()\n        move(North)\n\nlaunch(work)\nwork()", "while True:\n    collect()\n    build(Thing.DRILL)\n    wait(10)"],
        "messenger": ["print('dive at dawn')", "text = 'dive at dawn'\nprint(text[::-1])"],
        "bars": ["for item in (Item.NODULE, Item.ORE, Item.CRYSTAL):\n    print('#' * (count(item) // 50))", "print('######')\nprint('####')\nprint('##')"],
        "quiz": ["for i in range(3):\n    input('?')\nprint(0)", "print(input('?'))"],
        "aquarium": ["class Fish:\n    def eat(self):\n        print('Yum')\n\nFish().eat()\nFish().eat()", "print('a')\nprint('b')\nprint('c')"],
    }
    # Ganz anders gelöst, auch richtig
    OTHER = {
        "round_trip": ["for way in [North, North, East, East, South, South, West, West]:\n    move(way)\n    collect()"],
        "careful": ["got = 0\nfor way in [North, East, South, West]:\n    if can_collect():\n        collect()\n        got = got + 1\n    move(way)\nprint(f'{got} new')"],
        "mirror": ["for y in range(5):\n    for x in range(5):\n        if x in (0, 4):\n            remove()\n            build(Thing.DRILL)\n        move(East)\n    while move(West):\n        pass\n    move(North)"],
        "dive_log": ["dives = [21, 7, 9, 30, 3, 50]\ndives.sort()\nprint(dives[-1])\ntotal = 0\nfor d in dives:\n    total += d\nprint(total)\nprint(len([d for d in dives if d > 20]))"],
        "messenger": ["message = 'treasure at noon'\nsecret = message[::-1]\nprint('Secret:', secret)\nprint('Message:', secret[::-1])"],
        "bars": ["rows = sorted([count(Item.NODULE), count(Item.ORE), count(Item.CRYSTAL)], reverse=True)\nfor n in rows:\n    print('=' * round(n / 25), n)"],
    }

    def judge(self, project, code):
        name = practice.file_name(project)
        return trials.attempt(project, {name: code}, name)

    def test_solutions_and_other_ways_count(self):
        from game import projects
        order = [projects.needs(p) for p in projects.PROJECTS]
        self.assertEqual(order, sorted(order))   # das Fenster nennt danach das nächste
        self.assertFalse(set(projects.BY_KEY) & {m.key for m in missions.MISSIONS})
        for project in projects.PROJECTS:
            for code in (project.solution, *self.OTHER.get(project.key, ())):
                with self.subTest(project.key, code=code):
                    self.assertIsNone(self.judge(project, code))

    def test_unfinished_work_does_not_count(self):
        from game import projects
        self.assertEqual(set(self.UNFINISHED), set(projects.BY_KEY))
        for project in projects.PROJECTS:
            for code in self.UNFINISHED[project.key]:
                with self.subTest(project.key, code=code):
                    verdict = self.judge(project, code)
                    self.assertTrue(verdict)
                    self.assertNotIn("error", verdict)

    def test_texts(self):
        from game import projects
        for language in ("de", "en"):
            with unittest.mock.patch.object(lang, "current", language):
                for project in projects.overview():
                    self.assertTrue(project["reward"], project["key"])
                    self.assertEqual(len(project["hints"]), 3)
                    self.assertLess(len(project["text"]), 300, project["key"])
                    self.assertNotRegex(project["text"], r"\w\(|Thing\.|Item\.")   # Aufgaben ohne Code

    def test_reward_only_once_and_saved(self):
        from game import projects
        world, project = World(), projects.BY_KEY["report_home"]
        projects.finish(world, project)
        have = dict(world.items)
        self.assertEqual(have["nodule"], projects.reward(project)["nodule"])
        projects.finish(world, project)
        self.assertEqual(world.items, have)
        data = json.loads(json.dumps(world.to_dict()))
        self.assertEqual(World.from_dict(data).projects, {"report_home"})
        self.assertEqual(World.from_dict({**data, "projects": 7}).projects, set())
        del data["projects"]
        self.assertEqual(World.from_dict(data).projects, set())   # alte Spielstände


class DeveloperTests(unittest.TestCase):
    """Entwicklermodus: Jeder Sprung und jeder Knopf ergibt einen Spielstand, mit dem das Spiel zurechtkommt, siehe developer.py."""

    def setUp(self):
        from game import developer
        self.dev = developer
        self.world = World()

    def sound(self, world):
        """Der Spielstand passt in sich zusammen und übersteht Speichern und Laden."""
        size = B.SIZES[world.levels["size"]] + B.OUTER_FIELD * world.levels["outer_field"]
        self.assertEqual((world.size, len(world.cells), {len(row) for row in world.cells}), (size, size, {size}))
        for drone in world.drones.values():
            self.assertTrue(0 <= drone.x < size and 0 <= drone.y < size)
        self.assertEqual((world.won_at is not None, world.station_at is not None, world.sea is not None),
                         tuple(bool(world.levels[key]) for key in ("surface", "station", "lookout")))
        self.assertEqual(json.loads(json.dumps(world.to_dict())), json.loads(json.dumps(World.from_dict(json.loads(json.dumps(world.to_dict()))).to_dict())))

    def test_jump_to_every_mission(self):
        self.world.riddles = {"some"}
        for i, mission in enumerate(missions.MISSIONS):
            with self.subTest(mission.key):
                there = self.dev.jump(self.world, mission.key)
                self.assertEqual((there.mission, there.riddles), (i, {"some"}))
                self.sound(there)
                missions.advance(there, "", False)
                self.assertEqual(there.mission, i, "Die Mission ist schon beim Hinspringen geschafft")
                answer = self.dev.solve(there)
                self.assertTrue(answer["text"].strip())
                if mission.upgrade:
                    self.assertTrue(there.unlock(mission.upgrade), "Für das Upgrade fehlt etwas im Lager")
        self.world.projects = {"other"}
        self.dev.puzzles(self.world)
        self.assertEqual((self.world.riddles, self.world.projects), (set(), set()))
        end = self.dev.jump(self.world, "end")
        self.assertEqual((end.mission, self.dev.solve(end)["text"]), (len(missions.MISSIONS), None))
        self.sound(end)
        with self.assertRaises(ValueError):
            self.dev.jump(self.world, "unknown")

    def test_solutions_run_after_the_jump(self):
        """Wohin man auch springt: Die Lösung, die dann in der Datei steht, läuft ohne Fehler."""
        from concurrent.futures import ThreadPoolExecutor
        from game import practice

        def run(mission):
            world = self.dev.jump(World(), mission.key)
            answer = self.dev.solve(world)
            with tempfile.TemporaryDirectory() as folder:
                for name, text in (("main.py", answer["text"]), *answer["files"]):
                    with open(os.path.join(folder, name), "w", encoding="utf-8") as file:
                        file.write(text)
                practice.supply(mission, folder)
                session = Session(world, folder, "main.py", realtime=False, max_time=world.time + 300, answers=[str(i) for i in range(1, 21)])
                session.thread.join(60)
                session.stop()
                return mission.key, session.error
        with ThreadPoolExecutor(4) as pool:
            self.assertEqual([(key, error) for key, error in pool.map(run, missions.MISSIONS) if error], [])

    def test_levels(self):
        for key, (_, _, _, costs, _) in B.UPGRADES.items():
            for level in [*range(len(costs) + 1), 0]:
                self.dev.level(self.world, key, level)
                self.assertEqual(self.world.levels[key], level)
                self.sound(self.world)
            for wrong in (-1, len(costs) + 1, "1", True, None):
                with self.assertRaises(ValueError):
                    self.dev.level(self.world, key, wrong)

    def test_events_and_clock(self):
        from game import sea
        for kind in sea.KINDS * 2:
            self.dev.event(self.world, kind)
            self.assertEqual(sea.now(self.world)["kind"], kind)
            self.sound(self.world)
        before = self.world.time
        self.dev.forward(self.world, 600)
        self.assertEqual(self.world.time, before + 600)

    def test_progress(self):
        from game import feats, projects, riddles
        self.dev.everything(self.world, True)
        self.assertEqual((len(self.world.riddles), len(self.world.projects), len(self.world.record.earned)), (len(riddles.RIDDLES), len(projects.PROJECTS), len(feats.FEATS)))
        self.dev.everything(self.world, True)
        self.assertEqual(len(self.world.record.earned), len(feats.FEATS))
        self.dev.everything(self.world, False)
        self.assertEqual((self.world.riddles, self.world.projects, self.world.record.earned), (set(), set(), []))
        from game import freeplay
        end, seen = self.dev.jump(self.world, "end"), []
        for _ in range(8):
            self.dev.daily(end)
            seen.append(end.free.task["kind"])
        self.assertEqual((set(seen[:4]), seen[4:]), (set(freeplay.ORDER), seen[:4]), "Jede Art kommt der Reihe nach einmal dran")


class SeaEventTests(CodeCase):
    """Ereignisse im Meer nach dem Kauf des Ausgucks, siehe sea.py."""

    def setUp(self):
        from game import sea
        self.sea = sea
        self.world = rich_world(lookout=0)

    def buy(self):
        self.assertTrue(self.world.unlock("lookout"))
        return self.world

    def test_the_sign_runs_during_a_long_wait(self):
        """Mitten in einem langen Befehl ist die gezeigte Zeit weiter als die Welt. Das Schild geht mit ihr."""
        world = self.buy()
        begins = world.sea["since"] + self.sea.FIRST
        lefts = [self.sea.view(world, begins + age) for age in (0.1, 20, 44.9, 45.1)]
        self.assertEqual([event and event["left"] for event in lefts], [44.9, 25.0, 0.1, None])
        self.assertIsNone(self.sea.now(world))   # für das Programm ist es noch nicht so weit

    def happen(self, kind):
        """Spult zum nächsten Ereignis dieser Art vor."""
        while (self.sea.now(self.world) or {}).get("kind") != kind:
            self.world.time += 1
        return self.sea.now(self.world)

    def test_quiet_without_the_lookout(self):
        world = self.world
        for world.time in range(0, 3000, 7):
            self.assertIsNone(self.sea.now(world))
        with self.assertRaises(GameError):
            world.act(world.drones[0], "get_event", ())
        world.levels["lookout"] = 1   # Probelauf und Übungsfelder übernehmen Stufen, aber keine Ereignisse
        self.assertIsNone(world.act(world.drones[0], "get_event", ())[0])

    def test_every_kind_comes_first_once(self):
        world, seen, there = self.buy(), [], 0
        start = world.time
        for second in range(3600):
            world.time = start + second
            event = self.sea.now(world)
            if event:
                there += 1
                self.assertTrue(0 < event["left"] <= self.sea.LASTS)
                self.assertTrue("item" in event or event["x"] in range(world.size) and event["y"] in range(world.size))
                if event["number"] not in [n for n, _ in seen]:
                    seen.append((event["number"], event["kind"]))
        self.assertEqual([kind for _, kind in seen[:3]], list(self.sea.KINDS))
        self.assertEqual(len(seen), 3600 / self.sea.CYCLE)
        self.assertTrue(0.3 < there / 3600 < 0.4)

    def test_chest(self):
        world = self.buy()
        drone, event = world.drones[0], self.happen("chest")
        world.relic = ((event["x"] + 1) % world.size, event["y"])
        self.assertEqual(world.act(drone, "get_event", ())[0], ["chest", [event["x"], event["y"]]])
        drone.x, drone.y = (event["x"] + 2) % world.size, event["y"]
        self.assertFalse(world.act(drone, "salvage", ())[0])
        drone.x = event["x"]
        before, best = world.items["relic"], world.rates()["relic"]
        self.assertTrue(world.act(drone, "salvage", ())[0])
        self.assertEqual(world.items["relic"], before + 5 * world.relics)
        self.assertEqual(world.rates()["relic"], best)                       # zählt nicht als Leistung der Farm
        self.assertIsNone(world.act(drone, "get_event", ())[0])              # nur einmal
        self.assertFalse(world.act(drone, "salvage", ())[0])

    def test_turtle_swims_along_its_row(self):
        world = self.buy()
        event, places = self.happen("turtle"), []
        while (now := self.sea.now(world)) and now["number"] == event["number"]:
            self.assertEqual(now["y"], event["y"])
            places.append(now["x"])
            world.time += 1
        self.assertTrue(all(abs(a - b) <= 1 for a, b in zip(places, places[1:])))
        self.assertEqual(set(places), set(range(world.size)))
        event = self.happen("turtle")
        drone, before = world.drones[0], world.items["data"]
        drone.x, drone.y = event["x"], event["y"]
        self.assertTrue(world.act(drone, "salvage", ())[0])
        self.assertEqual(world.items["data"], before + 8 * B.PUZZLE_REWARD[world.levels["beacons"]])

    def test_current_doubles_one_resource(self):
        world = self.buy()
        event, drone = self.happen("current"), world.drones[0]
        amount = 2 ** world.levels["nodules"]
        with unittest.mock.patch.object(self.sea, "now", lambda w: {**event, "item": "nodule"}):
            world.cells[0][0] = Cell("nodule", -100.0)
            before, gained = world.items["nodule"], sum(n for _, item, n in world.gains if item == "nodule")
            self.assertTrue(world.act(drone, "collect", ())[0])
        self.assertEqual(world.items["nodule"], before + 2 * amount)
        self.assertEqual(sum(n for _, item, n in world.gains if item == "nodule"), gained + amount)

    def test_saving(self):
        world = self.buy()
        self.happen("chest")
        again = World.from_dict(json.loads(json.dumps(world.to_dict())))
        self.assertEqual(self.sea.now(again), self.sea.now(world))
        data = world.to_dict()
        for wrong in (None, 5, {}, {"seed": "x", "since": 0, "taken": 0}, {"seed": 1, "since": float("nan"), "taken": 0},
                      {"seed": 1, "since": 1e300, "taken": 0}, {"seed": True, "since": 0, "taken": 0}, {"seed": 1, "since": -5, "taken": 1}):
            fixed = World.from_dict({**data, "sea": wrong})
            self.assertEqual(fixed.sea["taken"], -1)
        del data["sea"], data["levels"]["lookout"]                          # Spielstand aus einer älteren Version
        self.assertIsNone(World.from_dict(data).sea)

    def test_the_handbook_program_gets_the_chest(self):
        from game import docs, docs_en
        world = self.buy()
        event = self.happen("chest")
        world.relic = ((event["x"] + 1) % world.size, event["y"])
        for book in (docs.HANDBOOK, docs_en.HANDBOOK):
            page = book[missions.EVENTS][1]
            code = "\n".join(line[4:] for line in page.splitlines() if line.startswith("    "))
            before, world.sea["taken"] = world.items["relic"], -1
            _, out = self.run_code(code + "\nprint(get_event())", world)
            self.assertEqual(out[0], "None")
            self.assertEqual(world.items["relic"], before + 5 * world.relics)

    def test_a_program_reads_every_kind(self):
        world = self.buy()
        for kind, expected in (("chest", "tuple"), ("current", "Item"), ("turtle", "tuple")):
            self.happen(kind)
            _, out = self.run_code("kind, data = get_event()\nprint(kind, type(data).__name__)", world)
            self.assertEqual(out[0], f"{kind} {expected}")


class FreePlayTests(CodeCase):
    """Freies Spiel: Aufgabe des Tages, eigenes Ziel, Außenfeld."""

    def setUp(self):
        from game import freeplay
        self.free = freeplay
        self.day = 5 * 147000   # der erste Tag einer Runde aus fünf Arten
        clock = unittest.mock.patch.object(freeplay, "today", lambda: self.day)
        clock.start()
        self.addCleanup(clock.stop)
        self.world = rich_world()
        self.world.station_at = 0.0
        self.world.free.update(self.world)

    def test_nothing_before_the_station(self):
        world = World()
        world.free.update(world)
        self.assertIsNone(world.free.task)
        self.assertIsNone(self.free.view(world))
        self.assertFalse(world.free.aim(world, "total", "ore", 5))
        self.assertFalse(world.free.swap(world))
        self.assertFalse(world.unlock("outer_field"))

    def test_every_kind_of_task_can_be_finished(self):
        world, module = self.world, self.world.items["module"]
        for number, kind in enumerate(self.free.ORDER):
            with self.subTest(kind):
                world.time += 1
                task = world.free.task
                self.assertEqual((task["kind"], task["done"], task["day"]), (kind, False, self.day))
                for goal in task["goals"]:
                    self.assertEqual(world.free.counts[0], number)
                    if goal["kind"] == "signals":
                        world.solved += goal["need"]
                    else:
                        world._gain(goal["item"], goal["need"], 0, 0)
                    world.free.update(world)
                self.assertTrue(task["done"])
                self.assertTrue(all(have == need for _, have, need, _ in self.free.view(world)["goals"]))
                self.assertEqual((world.free.counts[0], world.items["module"]), (number + 1, module + number + 1))
                world.free.update(world)                                  # Belohnung nur einmal, die nächste erst morgen
                self.assertEqual((world.free.counts[0], world.free.task), (number + 1, task))
                self.day += 1
                world.time += 100
                world.free.update(world)
        world.record.look(world)
        self.assertIn("duty", world.record.earned)

    def test_stock_does_not_count_and_tasks_do_not_expire(self):
        world, task = self.world, self.world.free.task
        self.assertTrue(all(have == 0 for _, have, _, _ in self.free.view(world)["goals"]))   # das Lager ist voll
        self.day += 3
        world.free.update(world)
        self.assertIs(world.free.task, task)
        self.assertTrue(self.free.view(world)["old"])
        self.assertTrue(world.free.swap(world))
        self.assertEqual(world.free.task["day"], self.day)
        self.assertFalse(world.free.swap(world))                          # die von heute lässt sich nicht tauschen

    def test_amounts_follow_the_best_minute(self):
        self.world.record.best = dict.fromkeys(self.free.USUAL, 123456)
        self.day += 1
        self.world.free.swap(self.world)
        self.assertEqual([g["need"] for g in self.world.free.task["goals"]], [110000])

    def test_a_minute_is_a_minute(self):
        world = self.world
        world._gain("ore", 900, 0, 0)
        self.assertTrue(world.free.aim(world, "minute", "ore", 1000))
        world.time += 1
        world._gain("ore", 600, 0, 0)                                     # was vorher war, zählt nicht
        world.free.update(world)
        self.assertEqual(self.free.view(world)["own"]["goals"][0][1], 600)
        world.time += 61
        world._gain("ore", 500, 0, 0)
        world.free.update(world)
        self.assertFalse(world.free.own["done"])
        world.time += 30
        world._gain("ore", 500, 0, 0)
        world.free.update(world)
        self.assertEqual((world.free.own["done"], world.free.counts), (True, [0, 1]))

    def test_goals_are_checked(self):
        for kind, item, amount in (("total", "ore", 0), ("total", "ore", 1.5), ("total", "ore", True), ("total", "gold", 5), ("signals", "ore", 5), ("total", "ore", 10 ** 13), ([], "ore", 5), ("total", {}, 5)):
            with self.subTest(kind=kind, item=item, amount=amount):
                try:
                    self.assertFalse(self.world.free.aim(self.world, kind, item, amount))
                except TypeError:   # unhashbar, der Server macht daraus eine Fehlermeldung
                    pass
        self.assertIsNone(self.world.free.own)

    def test_saved_games(self):
        world = self.world
        world.free.aim(world, "minute", "pearl", 50)
        data = json.loads(json.dumps(world.to_dict()))
        again = World.from_dict(data)
        self.assertEqual(again.free.to_dict(), world.free.to_dict())
        for junk in (None, 7, [], {"task": 5, "own": {"goals": [], "done": False}, "counts": "x"}, {"task": {**world.free.task, "kind": "x"}, "own": {"goals": [{"kind": "total"}], "done": True}, "counts": [1, -2]}):
            loaded = World.from_dict({**data, "free": junk})
            self.assertEqual(loaded.free.to_dict(), {"task": None, "own": None, "counts": [0, 0]})
            loaded.free.update(loaded)
            self.assertIsNotNone(self.free.view(loaded))
        del data["free"], data["levels"]["outer_field"]                   # Spielstand aus einer älteren Version
        self.assertEqual(World.from_dict(data).levels["outer_field"], 0)

    def test_a_program_can_buy_the_outer_field(self):
        size = self.world.size
        session, out = self.run_code("print(unlock(Upgrade.OUTER_FIELD), get_level(Upgrade.OUTER_FIELD), get_size())", self.world)
        self.assertIsNone(session.error)
        self.assertEqual(out, [f"True 1 {size + 2}"])

    def test_outer_field(self):
        world = World(seed=1)
        world.items = dict.fromkeys(world.items, 10 ** 6)
        for key in B.UPGRADES:
            while key not in ("outer_field", "size") and world.unlock(key):
                pass
        for key in B.UPGRADES:                                            # manches braucht etwas, das weiter hinten steht
            while key not in ("outer_field", "size") and world.unlock(key):
                pass
        self.assertIsNotNone(world.station_at)
        world.unlock("size")
        world.cells[0][0] = Cell("drill", 0)
        sizes = []
        while world.unlock("outer_field"):
            sizes.append(world.size)
        self.assertEqual(sizes, [6, 8])                                   # geht auch, wenn der Scheinwerfer noch klein ist
        while world.unlock("size"):
            pass
        self.assertEqual((world.size, len(world.cells), {len(row) for row in world.cells}), (16, 16, {16}))
        self.assertEqual(world.cells[0][0].kind, "drill")
        again = World.from_dict(json.loads(json.dumps(world.to_dict())))
        self.assertEqual(again.size, 16)
        self.assertTrue(again.sound())


class CloserTests(CodeCase):
    """Die genaue Hilfe nennt die Zeile, an der es liegt. Behauptet wird nur, was ein Probelauf bestätigt."""

    def setUp(self):
        super().setUp()
        slow = unittest.mock.patch.object(repair, "PATIENCE", 90)   # Ein langsamer Rechner findet dasselbe, nur später
        slow.start()
        self.addCleanup(slow.stop)

    # Mission, falsches Programm, Zeile, ein Stück aus Titel oder Text, ein Stück der gezeigten Lösung
    WRONG = (
        ("tune_to", "build(Thing.CRYSTAL)\nwhile measure() == 1:\n    tune()", 2, "genau andersherum", "!= 1"),
        ("tune_to", "build(Thing.CRYSTAL)\nif measure() != 1:\n    tune()", 2, "nur ein einziges Mal", "while measure() != 1:"),
        ("wait_until", "build(Thing.DRILL)\nwhile measure() < 80:\n    wait(0.5)\n    collect()", 4, "nicht in die Schleife", "collect()"),
        ("first_signal", "build(Thing.BEACON)\nwait(2)\nprint(receive())", 2, "zu klein", "wait(7)"),
        ("first_signal", "wait(7)\nbuild(Thing.BEACON)\nprint(receive())", 1, "zu früh", "build(Thing.BEACON)\nwait(7)"),
        ("first_signal", "build(Thing.BEACON)\nwait(7)\nprint(receive)", 3, "Hinter receive fehlen die Klammern", "print(receive())"),
        ("larger", "def larger(eins, zwei):\n    if eins > zwei:\n        return eins\n    print(zwei)", 4, "zeigt die Antwort nur an", "return zwei"),
        ("larger", "def larger(eins, zwei):\n    if eins > zwei:\n        return eins\n", 3, "Bis Zeile 3 stimmt alles", None),
        ("go", "def go(sp, ze):\n    while get_x() < sp:\n        move(East)\n    while get_x() > sp:\n        move(East)\n    while get_y() < ze:\n        move(North)\n    while get_y() > ze:\n"
               "        move(South)\n\ngo(2, 1)", 5, "in eine andere Richtung", "move(West)"),
        ("go", "def go(sp, ze):\n    while get_x() < sp:\n        move(East)\n    while get_x() > sp:\n        move(West)\n    while get_y() < ze:\n        move(North)\n    while get_y() > ze:\n"
               "        move(South)", 1, "go() wird nie benutzt", "go(2, 1)"),
        ("glue", "faden = \"\"\nfor runde in range(2):\n    faden = faden + \"ha\"\nprint(faden)", 2, "zu klein", "range(3)"),
    )

    def closer(self, key, source, **rest):
        mission = next(m for m in missions.MISSIONS if m.key == key)
        name = practice.file_name(mission) if mission.bench is not None else "main.py"
        return mission, name, closer.sharpen(mission, {**dict(mission.files), name: source}, name, **rest)

    def test_names_the_line(self):
        for language in ("de", "en"):
            for key, source, line, said, right in self.WRONG:
                with self.subTest(key=key, source=source, language=language):
                    lang.current = language
                    mission, name, found = self.closer(key, source)
                    self.assertIsNotNone(found)
                    self.assertTrue(closer.passes(mission, {**dict(mission.files), name: found.whole}, name), "Was die Hilfe rät, muss auch klappen")
                    told = closer.explain(mission, found, name)
                    self.assertEqual(told["line"], line, told["title"])
                    if right:
                        self.assertIn(right, told["more"]["right"])
                        self.assertNotIn(told["more"]["right"].strip().split("\n")[0], told["text"], "Die fertige Zeile steht erst hinter dem Knopf")
                    if language == "de":
                        self.assertIn(said, told["title"] + " " + told["text"])
                    else:
                        self.assertNotRegex(told["title"] + told["text"], r"Zeile|Schleife|stimmt")

    def test_never_blames_what_is_right(self):
        """Auch ein anderer Weg als die Lösung ist richtig."""
        lang.current = "de"
        for key, source in (("tune_to", "build(Thing.CRYSTAL)\nwhile not measure() == 1:\n    tune()\n    wait(0.1)"),
                            ("larger", "def larger(a, b):\n    return max(a, b)"), ("larger", "def larger(a, b):\n    if b > a:\n        return b\n    else:\n        return a"),
                            ("first_signal", "collect()\nbuild(Thing.BEACON)\nfor i in range(9):\n    wait(1)\nprint(receive())")):
            with self.subTest(source=source):
                self.assertIsNone(self.closer(key, source)[2])
        self.assertIsNone(self.closer("larger", "def larger(a, b):\n    for i in range(3):\n        x = i\n    y = 4\n    print(x)\n    return 7")[2], "Zu weit weg: Dann wird nichts behauptet")

    def test_two_mistakes(self):
        lang.current = "de"
        mission, name, found = self.closer("go", "def go(a, b):\n    if get_x() < a:\n        move(East)\n    while get_x() > a:\n        move(West)\n    while get_y() < b:\n        move(North)\n"
                                                 "    while get_y() > b:\n        move(North)\n\ngo(2, 1)")
        self.assertEqual({e.line for e in found.edits}, {2, 9})
        self.assertIn("noch eine zweite Stelle", closer.explain(mission, found, name)["text"])

    def test_program_and_units(self):
        """Zerlegen und wieder zusammensetzen ändert an keinem Programm etwas."""
        for source in (*(m.solution for m in missions.MISSIONS if m.solution), "try:\n    a = 1\nexcept ValueError as e:\n    a = 2\nelse:\n    a = 3\nfinally:\n    b = 1",
                       "while x:\n    y()\nelse:\n    z()", "if a:\n    b()\nelif c:\n    d()\nelse:\n    if e:\n        f()", "with open(a) as b:\n    c()", "x = [\n    1,\n    2,\n]"):
            again = repair.written([(u.depth, u.text) for u in repair.units(source)])
            self.assertEqual(ast.dump(ast.parse(again)), ast.dump(ast.parse(source)))

    def test_seeker(self):
        """Gesucht wird im Hintergrund, einmal je Fassung, und eine neue Fassung bricht die alte Suche ab."""
        lang.current = "de"
        mission, seeker = next(m for m in missions.MISSIONS if m.key == "tune_to"), closer.Seeker()
        wrong = {"main.py": self.WRONG[0][1]}
        found, looking = seeker.look(mission, wrong, "main.py", patience=60)
        self.assertFalse(looking)
        self.assertEqual(found.edits[0].line, 2)
        with unittest.mock.patch.object(closer, "sharpen", side_effect=AssertionError("Das war schon bekannt")):
            self.assertIs(seeker.look(mission, wrong, "main.py")[0], found)
        with unittest.mock.patch.object(closer, "sharpen", side_effect=lambda m, s, n, cancelled: [time.sleep(0.01) for _ in range(3000) if not cancelled()] and None):
            self.assertEqual(seeker.look(mission, {"main.py": "collect()"}, "main.py", patience=0), (None, True))
            old = seeker.thread
            seeker.look(mission, {"main.py": "wait(1)"}, "main.py", patience=0)
            old.join(5)
            self.assertFalse(old.is_alive())
            seeker.forget()

    def test_story(self):
        """Ist nichts Genaues zu beweisen, erzählt die Hilfe wenigstens, was das Programm getan hat."""
        lang.current = "de"
        mission, runs = next(m for m in missions.MISSIONS if m.key == "first_signal"), []
        trials.attempt(mission, {"main.py": "collect()\nmove(South)\nwait(2)\nwait(2)\nprint(\"Hallo\")"}, "main.py", runs=runs)
        told = trials.story(runs)
        for part in ("nach unten", "2-mal 2 Sekunden gewartet", "„Hallo“ angezeigt"):
            self.assertIn(part, told)


class HeadStartTests(CodeCase):
    """Weiter vorn einsteigen: Die Fragen stimmen, der Vorschlag passt, und nie geht etwas verloren."""

    def setUp(self):
        super().setUp()
        from game import headstart, placement
        self.headstart, self.placement = headstart, placement

    def output(self, code):
        """Führt ein kurzes Programm aus und bricht Endlosschleifen ab."""
        lines, steps = [], [0]

        def watch(frame, event, arg):
            steps[0] += 1
            if steps[0] > 5000:
                raise RuntimeError("endless")
            return watch
        before = sys.gettrace()
        sys.settrace(watch)
        try:
            exec(compile(code, "question", "exec"), {"print": lambda *a: lines.append(" ".join(map(str, a)))})
        except (Exception, SystemExit) as e:
            return f"{type(e).__name__} {lines}"
        finally:
            sys.settrace(before)
        return "\n".join(lines)

    def test_every_question_has_exactly_one_answer(self):
        import itertools
        questions = self.placement.QUESTIONS
        self.assertEqual(len({q.key for q in questions}), len(questions))
        for q in questions:
            with self.subTest(q.key):
                if q.kind == "print":
                    self.assertEqual(self.output(q.before + q.code), q.shows)
                    self.assertEqual(len({q.shows, *q.cards}), len(q.cards) + 1)
                elif q.kind == "gap":
                    gaps = q.code.count("‹")
                    fits = [tiles for tiles in itertools.product(q.cards, repeat=gaps) if self.output(q.filled(tiles)) == q.shows]
                    self.assertEqual(fits, [q.answer])
                else:
                    self.assertTrue(q.task)
                    for old, new, shows in (("", "", q.shows), *q.others):
                        before, code = (part.replace(old, new) if old else part for part in (q.before, q.code))
                        self.assertEqual(self.output(before + code.replace(self.placement.LINE, q.answer[0]) + q.after), shows)
                public = json.dumps(q.public())
                if q.kind == "line":   # verrät nichts
                    self.assertNotIn(q.answer[0], public.replace("def ping()", ""))
                self.assertNotIn("why", public)

    def test_every_topic_has_all_kinds(self):
        for topic in range(1, len(self.placement.TOPICS) + 1):
            kinds = [q.kind for q in self.placement.QUESTIONS if q.topic == topic]
            self.assertEqual((len(kinds), set(kinds)), (4, {"print", "gap", "line"}))

    def test_a_written_line_may_look_different(self):
        right = self.placement.right
        for key, good, bad in (("four_times", ("for n in range(0, 4):", " for _ in 'abcd':"), ("for i in range(5):", "for i in range(4)", 'print("Ping")', "")),
                               ("double_it", ("coins *= 2", "coins += coins"), ("coins = 14", "coins * 2")),
                               ("wait_until", ("while not measure() >= 50:",), ("while measure() < 60:", "if measure() < 50:", "for i in range(30):")),
                               ("use_it", ("x = ping()",), ("ping", 'print("Ping"); print("Pong")')),
                               ("collect_odd", ("found += [n]",), ("found = n",))):
            for line in good:
                self.assertTrue(right(key, [line]), line)
            for line in bad:
                self.assertFalse(right(key, [line]), line)

    def test_junk_answers(self):
        for junk in (None, [], {}, "x", [None], ["a", "b", "c", "d"], [["x"]]):
            for key in ("after_loop", "make_loop", "four_times", "gibt_es_nicht", None, 3):
                self.assertFalse(self.placement.right(key, junk))
        world = World()
        for junk in (None, {}, "x", [None], [[]], [["after_loop"]], [["gibt_es_nicht", ["x"]]], [["after_loop", "text"]]):
            self.assertIn("next", self.headstart.ask(world, junk, "x"))

    def play(self, known, slip=(), world=None, mix=0.4):
        """Beantwortet den Test wie jemand, der so viele Themen kann. slip: Nummern der Fragen, bei denen es umgekehrt ausgeht."""
        answers, world = [], world or World()
        while True:
            step = self.headstart.ask(world, answers, mix)
            if "result" in step:
                return step["result"], [self.placement.BY_KEY[key].topic for key, _ in answers]
            q = self.placement.BY_KEY[step["next"]["key"]]
            good = (q.topic <= known) != (len(answers) in slip)
            answers.append([q.key, q.solution if good else None if len(answers) % 2 else ["falsch"]])

    def test_the_suggestion_fits(self):
        needed = {key: topics for key, topics, _ in self.headstart.STATIONS}
        for known in range(10):
            for mix in (0.1, 0.5, 0.9):
                result, topics = self.play(known, mix=mix)
                self.assertEqual(needed.get(result["station"], 0), known)
                self.assertEqual([t["state"] for t in result["topics"]].count("new"), 9 - known)
                self.assertTrue(self.placement.LEAST <= len(topics) <= self.placement.MOST, topics)
                self.assertTrue(result["why"])
                self.assertLessEqual(topics[0], 3)   # niemand beginnt mit etwas Schwerem
                self.assertEqual(len(result["answers"]), len(topics))

    def test_one_slip_or_lucky_guess_decides_nothing(self):
        needed = {key: topics for key, topics, _ in self.headstart.STATIONS}
        for known in range(1, 10):
            for slip in range(4):
                result, _ = self.play(known, (slip,))
                self.assertLessEqual(abs(needed.get(result["station"], 0) - known), 1, (known, slip))

    def test_questions_get_harder_and_easier(self):
        up, down = self.play(9)[1], self.play(0)[1]
        self.assertEqual(max(up), 9)
        self.assertGreater(up[-1], up[0])
        self.assertLessEqual(max(down), 2)

    def test_only_what_lies_ahead_is_asked(self):
        world = World()
        self.assertTrue(self.headstart.begin(world, "first_crystal"))
        result, topics = self.play(4, world=world)
        self.assertGreater(min(topics), 4)
        self.assertIsNone(result["station"])
        self.assertEqual(self.play(6, world=world)[0]["station"], "ping")

    def test_stations(self):
        places = [s["index"] for s in self.headstart.overview()]
        self.assertEqual(places, sorted(places))
        self.assertLess(max(b - a for a, b in zip([0, *places], places)), 22)   # keine zu großen Lücken
        self.assertLess(places[-1], next(i for i, m in enumerate(missions.MISSIONS) if m.key == "surface"))   # aufgetaucht wird selbst
        self.assertEqual({topics for _, topics, _ in self.headstart.STATIONS}, set(range(1, len(self.placement.TOPICS) + 1)))
        for key, *_ in self.headstart.STATIONS:
            self.assertIn(key, missions.SECTIONS)

    def test_every_station_can_be_played(self):
        begin = self.headstart.begin
        for key in self.headstart.TOPICS:
            with self.subTest(key):
                world, mission = World(), practice.by_key(key)
                self.assertTrue(begin(world, key))
                there = practice.field(mission)
                self.assertEqual((world.levels, world.size, dict(world.items)), (there.levels, there.size, dict(there.items)))
                self.assertIs(missions.MISSIONS[world.mission], mission)
                self.assertEqual(world.skipped, {m.key for m in missions.MISSIONS[:world.mission] if not m.upgrade})
                again = World.from_dict(json.loads(json.dumps(world.to_dict())))
                self.assertEqual((again.mission, again.skipped, again.levels, again.jump), (world.mission, world.skipped, world.levels, world.jump))
                self.assertFalse(begin(world, key))            # schon da
                skilled = World()
                self.assertTrue(begin(skilled, key, True))     # ohne Übungen: gleich bei der ersten Aufgabe zum Mitdenken oder Kaufen
                self.assertFalse(missions.MISSIONS[skilled.mission].practice)
                self.assertEqual(skilled.jump["at"], missions.MISSIONS[skilled.mission].key)

    def test_nothing_is_lost(self):
        begin, world = self.headstart.begin, World()
        world.mission, world.levels["speed"], world.items["nodule"] = 20, 3, 5000
        world.cells[0][0] = Cell("drill", 0)
        self.assertTrue(begin(world, "edge"))
        self.assertEqual((world.levels["speed"], world.items["nodule"], world.cells[0][0].kind), (3, 5000, "drill"))
        self.assertNotIn("first_run", world.skipped)                    # was geschafft war, bleibt geschafft
        for key in ("ask", "station", None):                            # nie zurück
            self.assertFalse(begin(world, key))

    def test_an_earlier_start_is_offered_when_it_goes_badly(self):
        head, world = self.headstart, World()
        self.assertFalse(head.too_far(world))
        world.mission = 12
        head.begin(world, "first_signal")
        mission = missions.MISSIONS[world.mission]
        for _ in range(head.RUNS - 1):
            head.started(world, mission)
        self.assertFalse(head.too_far(world))
        head.started(world, mission)
        self.assertTrue(head.too_far(world))
        world.mission += head.NEAR      # wer schon so weit gekommen ist, ist hier richtig
        self.assertFalse(head.too_far(world))
        world.mission -= head.NEAR
        world.jump["runs"] = {}
        for key in ("first_signal", "unpack"):
            self.assertFalse(head.too_far(world))
            head.peeked(world, key)
        self.assertTrue(head.too_far(world))
        self.assertEqual([p["key"] for p in head.earlier(world)], ["counting", "first_crystal", "edge", "first_drill", "ask", "move"])

    def test_going_back_keeps_everything(self):
        head, world = self.headstart, World()
        world.mission = 12
        head.begin(world, "first_signal")
        world.practised["first_signal"] = (1, 0)
        world.mission += 1   # eine Mission dort ist geschafft
        levels, items = dict(world.levels), dict(world.items)
        self.assertFalse(head.back(world, "ping"))
        self.assertFalse(head.back(world, None))
        self.assertTrue(head.back(world, "edge"))
        self.assertEqual(missions.MISSIONS[world.mission].key, "edge")
        self.assertEqual((world.levels, world.items), (levels, items))
        self.assertIn("ask", world.skipped)
        self.assertNotIn("edge", world.skipped)
        world = World.from_dict(json.loads(json.dumps(world.to_dict())))
        self.assertEqual((world.ahead, world.jump["from"], missions.MISSIONS[world.mission].key), ({"first_signal"}, "move", "edge"))
        # Vorn angekommen zählt, was schon geschafft war
        world.mission = [m.key for m in missions.MISSIONS].index("first_signal")
        missions.advance(world, missions.analyse({"main.py": ""}))
        self.assertEqual((missions.MISSIONS[world.mission].key, world.ahead), ("unpack", set()))
        self.assertTrue(head.back(world, "move"))   # ganz zurück an die alte Stelle
        self.assertEqual((missions.MISSIONS[world.mission].key, world.jump), ("move", None))
        self.assertTrue(head.begin(world, "edge"))   # und wieder nach vorn

    def test_broken_jump_in_a_saved_game(self):
        for junk in (None, 3, {}, {"from": "x", "to": "edge", "at": "edge"}, {"from": "move", "to": "x", "at": "edge"}, {"from": [], "to": "edge", "at": "edge"}):
            self.assertIsNone(self.headstart.load(junk))
        self.assertEqual(self.headstart.load({"from": "move", "to": "edge", "at": "edge", "runs": 3, "peeks": [7, "edge"]})["peeks"], ["edge"])


class ToolboxTests(CodeCase):
    """„Deine Befehle“ nach dem Sprung: vollständig, nichts von später, und jedes Beispiel läuft."""

    def test_only_what_came_before(self):
        import ast
        from game import docs, toolbox
        self.assertEqual({name for *_, names_, _, _ in toolbox.GROUPS for name in names_}, {name for name in docs.API if name in toolbox.TAUGHT})
        for mission in range(len(missions.MISSIONS) + 1):
            for group in toolbox.groups(mission):
                self.assertTrue(all(toolbox.TAUGHT[name] < mission for name, *_ in group["commands"]))
                used = {n.id for n in ast.walk(ast.parse(group["code"])) if isinstance(n, ast.Name)} & set(toolbox.TAUGHT)
                self.assertTrue(all(toolbox.TAUGHT[name] < mission for name in used), (mission, group["key"], used))

    def test_every_example_runs(self):
        from game import toolbox, trials
        from game.engine import Session
        keys = [m.key for m in missions.MISSIONS]
        for key, _, _, _, examples, _ in toolbox.GROUPS:
            for since, code in examples:
                for text in set(code):
                    with self.subTest(key, since=since):
                        world, folder = practice.field(missions.MISSIONS[keys.index(since) + 1]), tempfile.mkdtemp()
                        self.addCleanup(shutil.rmtree, folder, ignore_errors=True)
                        with open(os.path.join(folder, "x.py"), "w", encoding="utf-8") as f:
                            f.write(text)
                        session = Session(world, folder, "x.py", realtime=False, max_time=120, trace=[])
                        trials.follow(session, lambda: False)
                        session.stop()
                        run = trials.Run(session, world, folder)
                        self.assertEqual((run.error, run.ended), (None, True))
                        if key not in ("shop", "move"):
                            self.assertTrue(run.lines or key == "fleet", text)


class TakeawayTests(CodeCase):
    """Programme mitnehmen: Die Datei läuft wirklich mit einem normalen Python, und der Code des Spielers bleibt, wie er ist."""

    def setUp(self):
        super().setUp()
        from game import takeaway
        self.takeaway, self.folder = takeaway, tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.folder, ignore_errors=True)

    def start(self, scripts, name, answers=""):
        """Packt, legt alles in einen leeren Ordner und startet es dort ohne das Spiel."""
        file, data = self.takeaway.pack(scripts, name, self.folder)
        target = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, target, ignore_errors=True)
        path = os.path.join(target, file)
        if file.endswith(".zip"):
            with zipfile.ZipFile(io.BytesIO(data)) as packed:
                packed.extractall(target)
            path = os.path.join(target, file[:-4], name)
        else:
            with open(path, "wb") as f:
                f.write(data)
        env = {k: v for k, v in os.environ.items() if k != "PYTHONPATH"}
        return file, subprocess.run([sys.executable, path], input=answers, capture_output=True, text=True, encoding="utf-8",
                                    cwd=os.path.dirname(path), timeout=60, env={**env, "PYTHONUTF8": "1"})

    def test_runs_without_the_game(self):
        code = 'name = input("Wer? ")\nwait(0.1)\nprint("Größe", name)'
        file, done = self.start({"hallo.py": code}, "hallo.py", "Ada\n\n")
        self.assertEqual((file, done.returncode, done.stderr), ("hallo.py", 0, ""))
        self.assertIn("Größe Ada", done.stdout)
        self.assertTrue(self.takeaway.ready(code, True).endswith(code + "\n"))

    def test_window_stays_open_after_an_error(self):
        _, done = self.start({"a.py": "print(1 / 0)"}, "a.py", "\n")
        self.assertIn("ZeroDivisionError", done.stderr)
        self.assertRegex(done.stdout, "Enter")

    def test_imports_and_files_come_along(self):
        with open(os.path.join(self.folder, "wort.txt"), "w", encoding="utf-8") as f:
            f.write("Tang")
        scripts = {"spiel.py": "import helfer\nhelfer.los()", "helfer.py": 'def los():\n    wait(0)\n    print(open("wort.txt").read())', "main.py": "collect()"}
        file, done = self.start(scripts, "spiel.py", "\n")
        self.assertEqual((file, done.stderr), ("spiel.zip", ""))
        self.assertIn("Tang", done.stdout)

    def test_own_scores_stay_here(self):
        from game import practice, projects
        with open(os.path.join(self.folder, "best.txt"), "w") as f:
            f.write("99")
        quiz = next(p for p in projects.PROJECTS if p.key == "quiz")
        file, done = self.start({practice.file_name(quiz): quiz.solution}, practice.file_name(quiz), "42\n8\n5\n\n")
        self.assertEqual((file, done.stderr), ("Dein eigenes Quiz.py", ""))
        self.assertIn("3 right, best score 3", done.stdout)
        with open(os.path.join(self.folder, "names.txt"), "w") as f:
            f.write("Ada")
        for code in ('name = "names.txt"\nopen(name, "w")', 'open("names.txt", mode="a")'):
            self.assertTrue(self.takeaway.pack({"a.py": code}, "a.py", self.folder)[0].endswith(".py"), code)

    def test_first_lines_stay_first(self):
        code = '"""Mein\nSpiel"""\nfrom __future__ import annotations\nprint(__doc__)'
        _, done = self.start({"a.py": code}, "a.py", "\n")
        self.assertEqual(done.stderr, "")
        self.assertIn("Mein\nSpiel", done.stdout)

    def test_what_stays_in_the_game(self):
        scripts = {"main.py": "while True:\n    collect()\n    move(North)", "a.py": "import main", "eigen.py": "def move(x):\n    print(x)\nmove(1)",
                   "kaputt.py": "print(1)\nprint(", "leer.py": " \n# nur ein Gedanke\n", "practice_first_run.py": "print(1)", "practice_report_home.py": "print(1)"}
        found = {p["name"]: p for p in self.takeaway.overview(scripts)}
        self.assertEqual(set(found), {"main.py", "a.py", "eigen.py", "kaputt.py", "practice_report_home.py"})
        self.assertEqual(found["main.py"]["commands"], ["collect", "move", "North"])
        self.assertEqual(found["a.py"]["commands"], ["collect", "move", "North"])
        self.assertEqual((found["eigen.py"]["commands"], found["eigen.py"]["broken"]), ([], None))
        self.assertEqual(found["kaputt.py"]["broken"], ("kaputt.py", 2))
        self.assertEqual(found["practice_report_home.py"]["title"], "Der erste Bericht")

    def test_some_projects_can_be_taken(self):
        from game import projects
        free = [p.key for p in projects.PROJECTS if not self.takeaway.commands(p.solution)]
        self.assertGreaterEqual(len(free), 2, free)


class CrashTests(CodeCase):
    """Absturzberichte: nichts Privates, nichts ohne Ja, und das Aufschreiben selbst geht nie schief."""

    def setUp(self):
        super().setUp()
        from game import crash
        self.crash, self.folder = crash, tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.folder, ignore_errors=True)
        hooks = sys.excepthook, threading.excepthook
        crash.watch(self.folder)

        def restore():
            sys.excepthook, threading.excepthook = hooks
            crash._path = None
        self.addCleanup(restore)

    def test_errors_in_threads_are_kept_once(self):
        def fail():
            raise RuntimeError("Tiefe")
        with unittest.mock.patch("sys.stderr", io.StringIO()):
            for _ in range(2):
                thread = threading.Thread(target=fail)
                thread.start()
                thread.join()
        report = self.crash.pending()
        self.assertEqual(report.count("RuntimeError: Tiefe"), 1)
        self.assertIn("in fail", report)
        from game import desktop
        self.assertIn(desktop.VERSION, report)
        self.crash.forget()
        self.assertIsNone(self.crash.pending())
        self.crash.forget()   # auch ein zweites Mal

    def test_nothing_private(self):
        import getpass
        home, user = os.path.expanduser("~"), getpass.getuser()
        self.crash.note("Python", f"File {home}\\x.py, {home.replace(os.sep, '/').upper()}/y, {home!r}, von {user}, http://127.0.0.1:47613/#abcDEF123_-xyz /events?token=abcDEF123_-xyz")
        text = self.crash.pending()
        for private in (home, home.replace(os.sep, "/"), user, "abcDEF123"):
            self.assertNotIn(private.lower(), text.lower())

    def test_long_many_and_broken(self):
        for i in range(9):
            self.crash.note("Oberfläche", f"Fehler {i} " + "x" * 90000)
        self.assertLess(len(self.crash.pending()), 12000)
        for junk in ("", "{", "7", "[1, {}]", '[{"where": 1}]'):
            with open(os.path.join(self.folder, "crash.json"), "w", encoding="utf-8") as f:
                f.write(junk)
            self.assertIsNone(self.crash.pending(), junk)
        self.crash._path = os.path.join(self.folder, "gibt", "es", "nicht")
        self.crash.note("Python", "x")   # nicht zu schreiben: kein Fehler
        self.crash._path = None
        self.crash.note("Python", "x")
        self.assertIsNone(self.crash.pending())


class NewsTests(CodeCase):
    def test_only_new_features_since_the_old_version(self):
        from game import news
        with unittest.mock.patch.dict(news.NEWS, {"8.0.0": [("Alt", "Old")], "8.1.0": [("Mitte", "Middle")], "9.0.0": [("Neu", "New")],
                                                  "9.1.0": [("Später", "Later")]}, clear=True):
            with unittest.mock.patch.object(lang, "current", "de"):
                self.assertEqual(news.since("8.0.0", "9.0.0"), [["9.0.0", ["Neu"]], ["8.1.0", ["Mitte"]]])   # neueste zuerst, nichts aus der Zukunft
                self.assertEqual(news.since("8.1.0", "9.0.0"), [["9.0.0", ["Neu"]]])
                self.assertEqual(news.since("9.0.0", "9.0.0"), [])                                  # gleiche Version: nichts
                self.assertEqual(news.since("9.5.0", "9.0.0"), [])                                  # ältere Version installiert
                self.assertEqual(news.since("kaputt", "9.0.0"), [["9.0.0", ["Neu"]]])               # unbekannt: nur die jetzige
            with unittest.mock.patch.object(lang, "current", "en"):
                self.assertEqual(news.since("8.1.0", "9.0.0"), [["9.0.0", ["New"]]])
            self.assertEqual(news.since("9.0.0", "9.0.1"), [])      # nur Fehlerbehebungen: kein Fenster

    def test_topics_only_name_what_was_taught(self):
        """Auf der Urkunde stehen Dateien und Klassen erst, wenn sie dran waren. Fehler abfangen kommt schon vor dem Auftauchen."""
        parts = {m.key: missions._part(m) for m in missions.MISSIONS}
        with open(advanced.__file__, encoding="utf-8") as f:   # Sie wird geteilt, also müssen es in beiden Sprachen drei bleiben
            titles = re.findall(r"\(\"14\. ([^\"]+)\"", f.read())
        self.assertEqual([len(title.split(", ")) for title in titles], [3, 3])
        order = [m.key for m in missions.MISSIONS]
        self.assertEqual({parts[key] for key in order[:order.index("surface") + 1]}, {None, 0})
        self.assertEqual({parts[key] for key in order}, {None, 0, 1, 2})

    def test_examples_speak_the_language_of_the_game(self):
        """Im deutschen Spiel sind die Texte in Lösungen deutsch, und die Fassung besteht ihre Probe genauso."""
        from game import better, projects
        with unittest.mock.patch.object(lang, "current", "en"):
            self.assertIn("I have", better.entry("sentence")[0])
        with unittest.mock.patch.object(lang, "current", "de"):
            self.assertIn("Ich habe", better.entry("sentence")[0])
            for m in (*missions.MISSIONS, *projects.PROJECTS):
                code = solutions.spoken(m.key, m.solution)
                for text in re.findall(r"\"([^\"\n]{4,})\"", code):
                    self.assertNotRegex(text, r"\b(I|the|your|you|have|What|How|Too|Right|still|below)\b", m.key)
                for line, *_ in m.to_dict()["notes"]:
                    self.assertIn(line, "\n".join([code, *(text for _, text in m.files)]), m.key)
                if code != m.solution and m.key in ("sentence", "either", "guess", "quiz", "aquarium"):
                    self.assertIsNone(trials.attempt(m, {"main.py": code}, "main.py"), m.key)

    def test_the_first_nodule_is_back_for_mission_two(self):
        world = World(seed=1)
        drone = world.drones[0]
        self.assertTrue(world.do_collect(drone))
        self.assertFalse(world.do_can_collect(drone))
        world.learned("first_run")
        self.assertTrue(world.do_can_collect(drone))

    def test_entries_are_written_for_players(self):
        from game import news
        versions = list(news.NEWS)
        self.assertEqual(versions, sorted(versions, key=news.number))
        for version, texts in news.NEWS.items():
            self.assertEqual(len(news.number(version)), 3, version)
            for german, english in texts:
                self.assertTrue(german and english and german != english, version)
                self.assertLess(len(german), 220, german)   # kurz, es ist ein Fenster und kein Handbuch


class PlaceTests(unittest.TestCase):
    """Wo das Fenster beim nächsten Start aufgeht. Mit echten Fenstern prüft das tests/clicks/window.py."""
    MAIN = {"id": "laptop", "screen": [0, 0, 2880, 1920], "work": [0, 0, 2880, 1836], "dpi": 192, "main": True}
    LEFT = {"id": "links", "screen": [-1920, 200, 1920, 1200], "work": [-1920, 200, 1920, 1152], "dpi": 96, "main": False}

    def saved(self, screen, box, **more):
        return {"id": screen["id"], "screen": screen["screen"], "dpi": screen["dpi"], "box": box, "big": False, "full": False, **more}

    def inside(self, box, screen):
        (x, y, w, h), (left, top, wide, high) = screen["work"], box
        edge = screen["dpi"] // 12
        self.assertTrue(x - edge <= left and top >= y and left + wide <= x + w + edge and top + high <= y + h + edge, (box, screen))

    def test_first_start_is_maximized_on_the_main_screen(self):
        for screens in ([self.MAIN, self.LEFT], [self.LEFT, self.MAIN]):
            box, big, full = place.fit({}, screens)
            self.assertEqual((big, full), (True, False))
            self.inside(box, self.MAIN)
        self.inside(place.fit({}, [{**self.MAIN, "screen": [0, 0, 1024, 600], "work": [0, 0, 1024, 560], "dpi": 96}])[0], {**self.MAIN, "work": [0, 0, 1024, 560]})

    def test_same_screen_same_spot(self):
        for state in ({}, {"big": True}, {"full": True}, {"big": True, "full": True}):
            result = place.fit(self.saved(self.LEFT, [101, 77, 1003, 701], **state), [self.MAIN, self.LEFT])
            self.assertEqual(result, ((-1819, 277, 1003, 701), state.get("big", False), state.get("full", False)))
        # Halb auf dem Nachbarschirm ist Absicht, solange man die Titelleiste noch greifen kann
        self.assertEqual(place.fit(self.saved(self.MAIN, [-500, 300, 1400, 900]), [self.MAIN, self.LEFT])[0], (-500, 300, 1400, 900))

    def test_missing_screen(self):
        for box in ([101, 77, 1003, 701], [0, 0, 1920, 1152], [1500, 900, 1900, 1100]):
            spot, big, full = place.fit(self.saved(self.LEFT, box, full=True), [self.MAIN])
            self.inside(spot, self.MAIN)
            self.assertTrue(full and not big)
            self.assertEqual(spot[2], min(box[2] * 2, 2880 + 32))   # dort ist alles doppelt so groß eingestellt
        # Ein anderer Bildschirm an genau derselben Stelle zählt als derselbe
        self.assertEqual(place.fit(self.saved(self.LEFT, [10, 20, 1000, 700]), [self.MAIN, {**self.LEFT, "id": "neu"}])[0], (-1910, 220, 1000, 700))

    def test_changed_screen(self):
        moved = {**self.LEFT, "screen": [2880, 0, 1920, 1200], "work": [2880, 0, 1920, 1152]}
        self.assertEqual(place.fit(self.saved(self.LEFT, [100, 50, 1000, 700]), [self.MAIN, moved])[0], (2980, 50, 1000, 700))
        finer = {**self.LEFT, "dpi": 144}
        self.assertEqual(place.fit(self.saved(self.LEFT, [100, 50, 1000, 700]), [self.MAIN, finer])[0], (-1770, 275, 1500, 1050))
        smaller = {**self.LEFT, "screen": [-1280, 0, 1280, 720], "work": [-1280, 0, 1280, 680]}
        self.inside(place.fit(self.saved(self.LEFT, [800, 400, 1100, 750]), [self.MAIN, smaller])[0], smaller)

    def test_title_bar_stays_in_reach(self):
        for box in ([0, -400, 1000, 700], [0, 1150, 1000, 700], [-1950, 100, 1000, 700], [9000, 9000, 1000, 700]):
            self.inside(place.fit(self.saved(self.LEFT, box), [self.LEFT, self.MAIN])[0], self.LEFT)

    def test_damaged_file(self):
        good = self.saved(self.LEFT, [100, 50, 1000, 700], full=True)
        first = place.fit({}, [self.MAIN, self.LEFT])
        for key, values in {"box": (None, [], [1, 2, 3], ["1", 2, 3, 4], [0, 0, 0, 0], [0, 0, -5, 700], [1e9, 0, 900, 700], [True, 0, 900, 700], [10 ** 7, 0, 900, 700]),
                            "screen": (None, "x", [1]), "dpi": (None, 0, -96, "96", 10 ** 6)}.items():
            for value in values:
                self.assertEqual(place.fit({**good, key: value}, [self.MAIN, self.LEFT]), first, (key, value))
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "window.json")
            self.assertEqual(place.read(path), {})
            for text in ("", "{", "[]", "5", "null", '{"box": [1,', "\udcff\x00"):
                with open(path, "w", encoding="utf-8", errors="surrogateescape") as f:
                    f.write(text)
                self.assertEqual(place.read(path), {}, text)
            place.write(path, good)
            self.assertEqual(place.read(path), good)
            self.assertEqual(os.listdir(folder), ["window.json"])

    def test_smallest_size(self):
        self.assertEqual(place.least(96, self.LEFT["work"]), place.LEAST)
        self.assertEqual(place.least(192, self.MAIN["work"]), tuple(2 * size for size in place.LEAST))
        for dpi, work in ((192, [0, 0, 1366, 728]), (240, [0, 0, 1920, 1040])):   # nie größer als der Bildschirm
            self.assertTrue(all(size <= room for size, room in zip(place.least(dpi, work), work[2:])))

    def test_not_part_of_a_save(self):
        """Der Platz gehört zum Computer: Ein mitgenommener Spielstand bringt ihn nicht auf einen anderen."""
        for name in ("parcel.py", "server.py"):
            with open(os.path.join(ROOT, "game", name), encoding="utf-8") as f:
                self.assertNotIn("window.json", f.read(), name)


class PageTests(CodeCase):
    """READMEs, Lehrerseite und Webseite stimmen mit dem Spiel überein."""
    PAGES = {"README.md": 1, "docs/teachers.md": 1, "docs/index.html": 1, "README.de.md": 0, "docs/teachers.de.md": 0, "docs/de.html": 0}

    def test_every_achievement_has_a_badge(self):
        from game import feats
        with open(os.path.join(ROOT, "web", "js", "badges.js"), encoding="utf-8") as f:
            signs = f.read().split("const SIGNS = {")[1].split("\n};")[0]
        self.assertEqual(set(re.findall(r"^  (\w+): \['(?:copper|steel|brass)', 'M", signs, re.M)), {key for key, *_ in feats.FEATS})

    def read(self, page):
        with open(os.path.join(ROOT, page), encoding="utf-8") as file:
            return file.read()

    def test_numbers(self):
        from game import projects, riddles
        for page, english in self.PAGES.items():
            self.assertIn(f"{len(missions.MISSIONS)} {('kleine Missionen', 'small missions')[english]}", self.read(page), page)
        for page, english in (("docs/teachers.md", 1), ("docs/teachers.de.md", 0)):
            text = self.read(page)
            self.assertIn(f"{len(riddles.RIDDLES)} {('Rätsel', 'puzzles')[english]}", text)
            self.assertIn(f"{len(projects.PROJECTS)} {('kleine Projekte', 'small projects')[english]}", text)
            self.assertIn(f"{len(missions.SECTIONS)} {('Abschnitten', 'sections')[english]}", text)

    def test_teachers_see_every_section(self):
        amount, section = Counter(), None
        for mission in missions.MISSIONS:
            section = missions.SECTIONS.get(mission.key, section)
            amount[section] += 1
        for page, english in (("docs/teachers.md", 1), ("docs/teachers.de.md", 0)):
            rows = re.findall(r"(?m)^\| ([^|*]+) \| (\d+) \| [^|]+ \|\r?$", self.read(page))
            self.assertEqual([(name, int(number)) for name, number in rows],
                             [(names[english], number) for names, number in amount.items()])

    def test_links_and_pictures_exist(self):
        for page in self.PAGES:
            text, folder = self.read(page), os.path.dirname(os.path.join(ROOT, page))
            for link in re.findall(r"\]\(([^)]+)\)", text) + re.findall(r'(?:href|src|srcset|data-film|data-first)="([^"]+)"', text):
                blob = "https://github.com/lLemmyl/while-submerged/blob/main/"
                if link.startswith(blob):
                    path = os.path.join(ROOT, link.removeprefix(blob))
                elif re.match("https?:", link):
                    continue
                else:
                    path = os.path.join(folder, link.split("#")[0])
                self.assertTrue(os.path.exists(path), f"{page}: {link}")
        for name in re.findall(r"url\(([^)]+)\)", self.read("docs/site.css")):
            self.assertTrue(os.path.exists(os.path.join(ROOT, "docs", name)), name)


CARGO = practice.by_key("cargo").solution


class TrialTests(CodeCase):
    """Der unsichtbare Probelauf: Eine Mission ist erst geschafft, wenn das Programm wirklich tut, was verlangt ist."""
    # Alles Verlangte steht schon im Code, fertig ist es trotzdem nicht
    UNFINISHED = {
        "pause": ["collect()\nwait", "collect()\nwait()", "collect()\nwait(3)", "wait(4)\ncollect()", "collect\nwait(4)"],
        "sequence": ["collect()\ncollect()\nwait(4)", "collect()\nwait(1)\ncollect()"],
        "say": ["print('')", "x = 'Hallo'\nprint"],
        "stock": ["print(count)\nItem.NODULE", "count(Item.NODULE)\nprint('Knollen')"],
        "echo": ["for i in range(1):\n    print('Hi')", "for i in range(3):\n    print"],
        "repeat": ["for i in range(2):\n    collect()\n    wait(4)", "for i in range(3):\n    collect()\n    wait(1)"],
        "loop": ["while True:\n    collect"],
        "first_move": ["move(South)\ncollect()", "move(North)", "move(North)\nmove(North)\ncollect()"],
        "path": ["move(North)\nmove(North)\nmove(East)\ncollect()"],
        "otherwise": ["if can_collect():\n    collect()\nelse:\n    pass"],
        "keep_asking": ["while True:\n    if can_collect():\n        collect()\n    else:\n        wait(5)"],
        "calculate": ["print(count(Item.NODULE) - 60)"],
        "first_drill": ["build(Thing.DRILL)\nwait(1)\ncollect()"],
        "compare": ["if count(Item.NODULE) > 5:\n    print('a')\nelse:\n    print('b')"],
        "edge": ["while move(North):\n    break\ncollect()"],
        "counting": ["for i in range(3):\n    print(i)"],
        "go": ["def go(x, y):\n    while get_x() < x:\n        move(East)\n    get_y()\ngo(2, 1)"],
        "backwards": ["'Wort'[::-1]\nprint('Hallo')"],
        "return": ["def f(n):\n    return n + 4\nprint(f(4))"],
        "sorting": ["sonar()\nmove(East)\nprint(sorted([3, 1, 2]))", "a = sonar()\nb = sonar()\nc = sonar()\nmove(East)\nprint(sorted([a, b, c]))",
                    "a = sonar()\nmove(East)\nb = sonar()\nmove(East)\nc = sonar()\nsorted([a, b, c])\nprint([a, b, c])"],
        "entry": ["m = {}\nfor x in range(3):\n    m[x] = look()\nmove(East)\nprint(m)", "m = {}\nfor x in range(3):\n    m[1] = look()\n    move(East)\nprint(m)"],
        "each_letter": ["for b in 'nnee':\n    move(North)", "for b in 'nnee':\n    if b == 'e':\n        move(North)\n    else:\n        move(East)"],
        "split": ["r = 'north,east,north'\nfor w in r.split(','):\n    if w == 'n':\n        move(North)\n    else:\n        move(East)"],
        "coordinates": ["x, y = '3,2'.split(',')\nfor i in range(int(x)):\n    move(East)\nfor i in range(int(y)):\n    move(North)"],
        "gather": ["f = []\nfor i in range(5):\n    f.append(sonar())\nmove(East)\nprint(f)", "f = []\nfor i in range(5):\n    f.append(i)\n    move(East)\n    sonar()\nprint(f)"],
        "places": ["d = [0, 0, 0]\nfor i in range(3):\n    d[0] = sonar()\n    move(East)\nprint(d[-1])"],
        "numbered": ["for n, r in enumerate([North, East, South, West]):\n    move(North)\n    print(n)"],
        "kinds": ["t = []\nfor x in range(get_size()):\n    t.append(look())\n    move(East)\nset(t)\nprint(len(t))", "t = []\nfor x in range(3):\n    t.append(look())\n    move(East)\nprint(len(set(t)))"],
        "write_file": ["with open('log.txt', 'w') as f:\n    look()\n    f.write(f'Tag {1}')"],
        "cargo": [CARGO.replace("if collect():", "if True:"), CARGO.replace("Tank(5)", "Tank(9)"), CARGO.replace("print(tank.level)", "print('voll')")],
        "swap": ["build(Thing.MUSSEL)\nmove(East)\nswap(West)"],
        "ask_number": ["n = int(input('?'))\nfor i in range(3):\n    move(East)", "n = int(input('?'))\nfor i in range(n + 1):\n    move(East)"],
        "start_count": ["try:\n    with open('a.txt') as f:\n        n = int(f.read())\nexcept FileNotFoundError:\n    n = 0\n"
                        "with open('a.txt', 'w') as f:\n    f.write('1')\nprint(n + 1)"],
    }
    # Andere richtige Wege als die Lösung aus der Hilfe
    FINISHED = {
        "pause": ["collect()\nwait(1)\nwait(3)", "collect()\nwait(2 * 2)"],
        "say": ["print('Hallo, ich bin die Drohne')", "name = 'Ada'\nprint(f'Moin {name}')"],
        "stock": ["print('Knollen:', count(Item.NODULE))", "n = count(Item.NODULE)\nprint(f'Du hast {n}.')",
                  "collect()\nwait(4)\ncollect()\nprint(count(Item.NODULE))"],
        "repeat": ["for x in range(1, 4):\n    collect()\n    wait(4)"],
        "ask": ["print('Ja' if can_collect() else 'Nein')"],
        "both": ["wait(5)\nif can_collect() and count(Item.NODULE) < 500:\n    collect()"],
        "thermometer": ["collect()\nbuild(Thing.DRILL)\nfor i in range(5):\n    print(measure())\n    wait(2)\ncollect()"],
        "wait_until": ["collect()\nbuild(Thing.DRILL)\nwhile measure() < 80:\n    wait(1)\ncollect()"],
        "decide": ["wait(5)\nif can_collect():\n    collect()", "if can_collect() == True:\n    collect()\nprint('Ende')"],
        "ore": ["while True:\n    collect()\n    build(Thing.DRILL)\n    if look() == Thing.DRILL:\n        while measure() < 70:\n            wait(1)\n        collect()"],
        "edge": ["collect()\nwhile move(North):\n    collect()\nprint('oben')"],
        "counting": ["for i in range(5):\n    print('Runde', i + 1)"],
        # Wer vor der Ausgabe noch einsammelt, hat mehr Knollen und zeigt trotzdem das Richtige (Meldung vom 21.12.2026)
        "sentence": ["collect()\nprint('Ich habe', count(Item.NODULE), 'Knollen.')"],
        "calculate": ["collect()\nprint(60 - count(Item.NODULE))"],
        "ask_number": ["for i in range(int(input('Wie weit? '))):\n    move(East)\nprint('Da!')", "n = int(input())\nwhile n > 0:\n    move(East)\n    n -= 1"],
        "sorting": ["liste = []\nfor i in range(3):\n    liste.append(sonar())\n    move(East)\nliste = [*liste]\nprint('Entfernungen:', sorted(liste))"],
        "entry": ["karte = {}\nkarte[0] = look()\nmove(East)\nkarte[1] = look()\nmove(East)\nkarte['dort'] = look()\nprint('Karte:', karte)"],
        "each_letter": ["for r in 'nnee':\n    if r == 'e':\n        move(East)\n    if r == 'n':\n        move(North)\n    collect()"],
        "split": ["wege = {'north': North, 'east': East}\nfor w in 'north,east,north'.split(','):\n    if w in wege:\n        move(wege[w])"],
        "places": ["d = [0, 0, 0]\nfor i in range(3):\n    d[i] = sonar()\n    if i < 2:\n        move(East)\nprint(f'Zuletzt {d[2]}')"],
        "numbered": ["for n, r in enumerate([North, East, South, West], start=1):\n    print('Fahrt', n)\n    move(r)"],
        "kinds": ["m = set()\nfor x in range(get_size()):\n    m.add(look())\n    move(East)\nprint(f'{len(m)} Sorten')"],
        "cargo": [CARGO.replace("move(North)", "if not move(East):\n        move(North)")],
    }

    def test_ticked_only_after_a_whole_run(self):
        """Erst zusehen, dann abhaken: Sonst kommt die nächste Erklärung, während das Programm noch arbeitet."""
        def watched(seconds, ends, running=True, passes=0, stopped=False, paused=None, error=None, pace=1):
            session = SimpleNamespace(paused=paused, passes=passes, stopped=stopped, error=error, pace=pace)
            return trials.watched(SimpleNamespace(session=session, running=running, started=100.0, failed=None), 100.0 + seconds, ends)
        self.assertFalse(watched(9, True))                                   # dauert 10 Sekunden und ist noch nicht fertig
        self.assertTrue(watched(10, True, running=False))
        self.assertTrue(watched(0.5, True, running=False))
        self.assertTrue(watched(121, True))                                  # auf der Farm dauert es viel länger als im Probelauf
        self.assertFalse(watched(5, False, passes=1))                        # eine Runde dauert 6 Sekunden
        self.assertTrue(watched(6, False, passes=2))
        self.assertFalse(watched(1, False, passes=2))                        # sehr kurze Runden
        self.assertFalse(watched(29, False))
        self.assertTrue(watched(30, False))
        self.assertFalse(watched(11, False, passes=2, pace=4))                # im Zeitraffer sind das keine 3 Sekunden zum Zusehen
        self.assertTrue(watched(12, False, passes=2, pace=4))
        for ends in (True, False):
            self.assertTrue(watched(3, ends, running=False, stopped=True))   # von Hand gestoppt
            self.assertFalse(watched(2, ends, running=False, stopped=True))
            self.assertFalse(watched(200, ends, passes=2, paused={}))
            self.assertFalse(watched(9, ends, running=False, error={"type": "NameError"}))

    def test_calculated_the_other_way_round(self):
        for key, code in (("calculate", "n = count(Item.NODULE)\nprint(n - 60)"),
                          ("remember", "a = count(Item.NODULE)\ncollect()\nb = count(Item.NODULE)\nprint(a - b)")):
            mission = next(m for m in missions.MISSIONS if m.key == key)
            self.assertIn("andersherum", self.examine(mission, code), key)

    def examine(self, mission, code):
        return trials.attempt(mission, {"main.py": code, **dict(mission.files)}, "main.py")

    def test_broken_programs_are_really_broken(self):
        for mission in missions.MISSIONS:
            if mission.starter and mission.trial:
                with self.subTest(mission.key):
                    broken = missions.analyse({"main.py": mission.starter})
                    self.assertTrue(broken.broken or mission.missing(broken) or self.examine(mission, mission.starter))

    def test_a_program_asleep_at_the_start_gets_a_second_chance(self):
        """Ein Virenscanner hält das Programm schon beim Start fest: neu starten, statt minutenlang stumm zu warten."""
        starts, command = [], trials.desktop.runner_command

        def sleepy():
            starts.append(1)
            return [sys.executable, "-S", "-c", "import time; time.sleep(60)"] if len(starts) == 1 else command()

        mission = next(m for m in missions.MISSIONS if m.key == "way_back")
        with unittest.mock.patch.object(trials.desktop, "runner_command", sleepy), unittest.mock.patch.object(trials, "NAP", 1.5):
            begin = time.monotonic()
            self.assertIsNone(trials.attempt(mission, {"main.py": mission.solution}, "main.py"))
        self.assertGreater(len(starts), len(trials.CHECKS["way_back"].scenes))
        self.assertLess(time.monotonic() - begin, 30)

    def test_a_slow_computer_is_not_a_stuck_program(self):
        """Bekommt das Programm keine Rechenzeit, hängt es nicht fest. Eine Schleife, die nur rechnet, schon."""
        self.assertIsNone(self.examine(practice.by_key("crystal_column"), practice.by_key("crystal_column").solution))
        session = SimpleNamespace(trace=[1], _job=None, asking=None, thread=threading.Thread(target=time.sleep, args=(1.5,)))
        for effort, okay in ((lambda job: 5.0, True), (lambda job: time.monotonic(), False), (lambda job: None, False)):
            session.thread = threading.Thread(target=time.sleep, args=(1.0,), daemon=True)
            session.thread.start()
            with self.subTest(okay), unittest.mock.patch.multiple(trials, SILENT=0.3, START=30.0), unittest.mock.patch.object(trials.desktop, "effort", effort):
                self.assertEqual(trials.follow(session, lambda: False), okay)
        with unittest.mock.patch.object(trials, "SILENT", 2.0):
            begin = time.monotonic()
            self.assertIn("Schleife hängen", self.examine(practice.by_key("crystal_column"), "collect()\nwhile True:\n    pass"))
            self.assertLess(time.monotonic() - begin, 20)

    def test_nobody_waits_for_an_answer_that_never_comes(self):
        """Fragt ein Programm öfter, als die Probe Antworten hat, wartete die Hilfe zwei Minuten je Testfeld."""
        mission = next(m for m in missions.MISSIONS if m.key == "guess")
        begin = time.monotonic()
        self.assertIn("hört nicht von selbst auf", self.examine(mission, "while True:\n    if int(input()) > 100:\n        break"))
        self.assertLess(time.monotonic() - begin, 30)

    def test_the_other_way_works_too(self):
        """„Geht auch so“ darf nichts Falsches zeigen."""
        from game import better
        for key, (code, *texts) in better.BETTER.items():
            mission = practice.by_key(key)
            with self.subTest(key):
                self.assertNotEqual(code, mission.solution)
                self.assertTrue(all(all(pair) for pair in texts))
                if key == "glue":   # die Mission übt die Schleife, der zweite Weg kommt gerade ohne sie aus
                    same = [self.run_code(text, World(seed=1))[0] for text in (code, mission.solution)]
                    self.assertEqual(*[(s.error, [line for line in s.output]) for s in same])
                elif mission.trial:
                    self.assertIsNone(self.examine(mission, code))
                else:
                    session, _ = self.run_code(code, World(seed=1), bench=(mission.key, mission.bench))
                    self.assertIsNone(session.error)
                    self.assertTrue(session.tested and all(right for *_, right in session.tested), session.tested)

    def test_every_mission_has_a_check(self):
        from game import projects
        self.assertEqual(set(trials.CHECKS), {m.key for m in (*missions.MISSIONS, *projects.PROJECTS) if m.trial})

    def test_no_name_is_used_twice(self):
        """Eine zweite Funktion mit demselben Namen verdrängt die erste, ohne dass Python etwas sagt."""
        import ast
        folder = os.path.dirname(os.path.abspath(trials.__file__))
        for file in sorted(os.listdir(folder)):
            if file.endswith(".py"):
                with open(os.path.join(folder, file), encoding="utf-8") as f:
                    found = [node.name for node in ast.parse(f.read()).body if isinstance(node, (ast.FunctionDef, ast.ClassDef))]
                self.assertEqual([name for name, times in Counter(found).items() if times > 1], [], file)

    def test_solutions_pass(self):
        for mission in missions.MISSIONS:
            if mission.trial:
                with self.subTest(mission.key):
                    self.assertIsNone(self.examine(mission, mission.solution))

    def test_unfinished_programs_do_not_count(self):
        for key, codes in self.UNFINISHED.items():
            mission = practice.by_key(key)
            for code in codes:
                with self.subTest(key, code=code):
                    self.assertTrue(mission.missing(missions.analyse({"main.py": code})) or self.examine(mission, code))

    def test_other_ways_count(self):
        for key, codes in self.FINISHED.items():
            for code in codes:
                with self.subTest(key, code=code):
                    self.assertIsNone(self.examine(practice.by_key(key), code))

    def test_parts_of_the_big_programs(self):
        """Zwischenschritte (steps.py): halb fertig zählt nicht, ein bisschen anders gelöst schon."""
        for key, change, okay in (
                ("part_nodules", ("range(1, get_size())", "range(1, 3)"), False), ("part_nodules", ("range(1, get_size())", "range(get_size())"), True),
                ("part_nodules", ("clear()\n\nnodules", "collect()\n\nnodules"), False),
                ("part_ore", ("mine()\nmine()", "mine()"), False), ("part_ore", ("mine()\nmine()", "nodules()\nfor i in range(3):\n    mine()"), True),
                ("part_ore", ("range(1, 5)", "range(1, 3)"), False),
                ("part_crystals", ("    wait(5)\n", ""), False), ("part_crystals", ("!= 1:", "!= 2:"), True),
                ("part_get", ("            mine()", "            wait(1)"), False), ("part_get", ("count(Item.CRYSTAL) + 300", "300"), True),
                ("part_cipher", ("abc.index(letter) - shift", "abc.index(letter) + shift"), False),
                ("part_answers", ('return text == ""', "return True"), None),        # zufällig richtig: darf beides sein, nur nicht abstürzen
                ("part_relics", ("+ 20", "+ 5"), False), ("part_pearls", ("if measure() < biggest", "if measure() < 0"), None),
                ("part_make", ("make(item)\n\n", "wait(1)\n\n"), False)):
            mission = practice.by_key(key)
            old, new = change
            code = mission.solution.replace(old, new)
            with self.subTest(key, new=new):
                self.assertNotEqual(code, mission.solution)
                verdict = self.examine(mission, code)
                if okay is not None:
                    self.assertEqual(verdict is None, okay, verdict)

    def test_files_of_the_player_stay_untouched(self):
        """Der Probelauf arbeitet in einer Kopie."""
        before = os.getcwd(), sorted(os.listdir())
        self.examine(practice.by_key("write_file"), practice.by_key("write_file").solution)
        self.assertEqual((os.getcwd(), sorted(os.listdir())), before)


def server_folder(run):
    from game import server
    return server.run_folder(run)


class ServerTests(unittest.TestCase):
    """Startet den Webserver mit einem leeren Testordner."""

    @classmethod
    def setUpClass(cls):
        from game import server
        cls.folder = tempfile.TemporaryDirectory()
        server.DATA = cls.folder.name
        os.environ["SUBMERGED_DATA"] = server.DATA
        cls.server, url = server.start_server()
        lang.use("de")
        cls.base, cls.token = url.split("#")
        cls.game = server.Handler.game

    @classmethod
    def tearDownClass(cls):
        cls.game.cmd_stop()
        cls.server.shutdown()
        cls.server.server_close()
        cls.folder.cleanup()

    def request(self, path, body=None, token=None, host=None):
        request = urllib.request.Request(self.base + path, headers={"X-Token": token or ""})
        if host:
            request.add_header("Host", host)
        if body is not None:
            request.data = json.dumps(body).encode()
        try:
            with urllib.request.urlopen(request, timeout=5) as reply:
                return reply.status, reply.read()
        except urllib.error.HTTPError as e:
            return e.code, e.read()

    def call(self, command, **body):
        status, data = self.request("api/" + command, body, self.token)
        return status, json.loads(data)

    def test_developer(self):
        """Der Entwicklermodus hat einen eigenen Spielstand, und das eigene Spiel bleibt auf den Punkt gleich."""
        self.assertEqual(self.call("dev", action="stock", value=5)[0], 400)      # nur im Entwicklermodus
        own = self.game.run
        self.call("save_script", name="main.py", content="# meins")
        self.assertEqual(self.call("developer", on=True)[0], 200)
        self.assertNotEqual(self.game.run, own)
        with open(os.path.join(server_folder(own), "save.json"), "rb") as file:
            before = file.read()
        first = self.game.run
        for body in ({"action": "jump", "key": "size"}, {"action": "level", "key": "size", "value": 2}, {"action": "levels", "value": True}, {"action": "levels", "value": False},
                     {"action": "stock", "value": 7}, {"action": "event", "key": "turtle"}, {"action": "forward", "value": 60}, {"action": "refresher"}, {"action": "daily"},
                     {"action": "rush", "value": True}, {"action": "done", "value": True}, {"action": "done", "value": False}, {"action": "jump", "key": "end"}):
            self.assertEqual(self.call("dev", **body)[0], 200, body)
        self.assertEqual(self.game._pace(), 20)
        self.assertTrue(self.call("dev", action="news")[1]["news"])
        for body in ({"action": "nothing"}, {"action": "jump", "key": "unknown"}, {"action": "level", "key": "size", "value": 99}, {"action": "event", "key": "nothing"}, {"action": "stock", "value": -1}):
            self.assertEqual(self.call("dev", **body)[0], 400, body)
        self.assertTrue(self.call("init")[1]["developer"])
        self.game.save()
        self.game._open(first)                                    # wie nach einem Neustart
        self.assertTrue(self.game.developer)
        self.assertEqual(self.call("developer", on=False)[0], 200)
        self.assertEqual((self.game.run, self.game.developer, self.game._pace()), (own, False, 1))
        self.assertIn("# meins", self.game.scripts()["main.py"] if isinstance(self.game.scripts(), dict) else str(self.game.scripts()))
        with open(os.path.join(server_folder(own), "save.json"), "rb") as file:
            mine, was = json.loads(file.read()), json.loads(before)
        self.assertEqual({k: v for k, v in mine.items() if k not in ("time", "cells")}, {k: v for k, v in was.items() if k not in ("time", "cells")})
        self.call("developer", on=True)
        self.assertEqual(self.game.run, first)                    # derselbe Spielstand wie vorher, kein zweiter
        self.call("developer", on=False)
        self.game.cmd_delete_game(first)

    def test_every_feat_can_be_reached(self):
        """Und keiner zu früh: einen Schritt davor fehlt er noch."""
        from game import feats, projects, puzzles, riddles
        smart = [m.key for m in missions.MISSIONS if m.challenge]
        self.assertEqual(len(smart), 29)

        def missions_left(world, n):   # n Köpfchen-Missionen geschafft, alle anderen übersprungen
            world.mission = len(missions.MISSIONS)
            world.skipped = {m.key for m in missions.MISSIONS} - set(smart[:n])
        kinds = [str(i) for i in range(sum(map(len, puzzles.TASKS.values())))]
        counts = {"starts": "starts", "fixed": "fixed", "fixer": "fixed", "stops": "stops", "lines": "lines", "crew": "crew"}
        steps = {**{feat: (lambda w, n, name=name: w.record.counts.update({name: n})) for feat, name in counts.items()},
                 "files": lambda w, n: w.record.most("files", n + 1), "steady": lambda w, n: w.record.most("longest", n * 60),
                 "minute": lambda w, n: w.record.gain(5, "ore", n), "built": lambda w, n: w.levels.update(speed=len(B.UPGRADES["speed"][3]) - 1 + n),
                 "own": lambda w, n: w.record.stars.update({str(i): "o" for i in range(n)}), "short": lambda w, n: w.record.stars.update({str(i): "s" for i in range(n)}),
                 "again": lambda w, n: w.practised.update({str(i): (1, 1) for i in range(n)}), "smart": missions_left,
                 "riddles": lambda w, n: w.riddles.update(r.key for r in riddles.RIDDLES[:n]), "projects": lambda w, n: w.projects.update(p.key for p in projects.PROJECTS[:n]),
                 "signals": lambda w, n: w.kinds.update(kinds[:n]), "surface": lambda w, n: setattr(w, "won_at", 1.0 if n else None),
                 "station": lambda w, n: setattr(w, "station_at", 1.0 if n else None), "duty": lambda w, n: w.free.counts.__setitem__(0, n)}
        self.assertEqual(set(steps), {feat[0] for feat in feats.FEATS})
        for key, _, _, need, have in feats.FEATS:
            for amount in (need - 1, need):
                with self.subTest(key, amount=amount):
                    world = World(seed=1)
                    steps[key](world, amount)
                    world.record.look(world)
                    self.assertEqual(key in world.record.earned, amount == need, have(world, world.record))
        missions_left(world := World(seed=1), 5)   # ein Spielstand von früher, in dem sie schon gelöst waren
        again = World.from_dict(json.loads(json.dumps(world.to_dict())))
        again.record.look(again)
        self.assertIn("smart", again.record.earned)

    def test_feats(self):
        """Statistik, Erfolge und Sterne: Sie zählen richtig, überleben einen Neustart, und die Lösung kostet den Stern."""
        from game import feats
        from game.world import World
        record, world = self.game.world.record, self.game.world
        def run(code, wait=True):
            self.call("save_script", name="main.py", content=code)
            self.call("run", name="main.py")
            end = time.time() + 20
            while wait and self.game.farm.running and time.time() < end:
                time.sleep(0.02)
            self.game.snapshot()
            self.call("progress")
        before = dict(record.counts)
        run("print(x)")
        self.assertEqual(record.counts["fixed"], before["fixed"])
        run("x = 1\nprint(x)")
        run("x = 1\nprint(x)")
        self.assertEqual((record.counts["starts"], record.counts["fixed"]), (before["starts"] + 3, before["fixed"] + 1))
        self.assertIn("fixed", record.earned)
        self.assertIn("fixed", World.from_dict(json.loads(json.dumps(world.to_dict()))).record.earned)
        by = {m.key: m for m in missions.MISSIONS}
        fresh = feats.Record()
        fresh.peeked.add("loop")
        self.assertEqual(fresh.star(by["loop"], {"main.py": by["loop"].solution}), "s")
        fresh.peeked.clear()
        self.assertEqual(fresh.star(by["loop"], {"main.py": by["loop"].solution + "\nprint(1)\nprint(2)"}), "o")
        self.assertEqual(fresh.star(by["loop"], {"main.py": by["loop"].solution}), "")
        self.assertEqual(fresh.star(by["drive"], {}), "")   # Käufe haben keine Sterne
        for minute, amount in ((0, 5), (0, 6), (3, 7), (90, 2)):
            fresh.gain(minute * 60 + 1, "ore", amount)
        self.assertEqual((list(fresh.minutes), fresh.best), ([[0, {"ore": 11}], [3, {"ore": 7}], [90, {"ore": 2}]], {"ore": 11}))
        self.assertEqual(feats.Record.from_dict(json.loads(json.dumps(fresh.to_dict()))).to_dict(), fresh.to_dict())
        for junk in (None, [], "x", {"counts": 5, "best": {"ore": "x"}, "minutes": [1, [1], ["a", {}]], "stars": {"loop": 3}, "peeked": [[]], "earned": [{}, "nix"]}):
            self.assertEqual(feats.Record.from_dict(junk).to_dict(), feats.Record().to_dict())

    def test_desk(self):
        """Reihenfolge, weggeräumte Skripte und Haltepunkte bleiben erhalten, Unsinn und Gelöschtes nicht."""
        for name in ("eins", "zwei"):
            self.call("create_script", name=name)
        self.call("desk", order=["zwei.py", "main.py", "zwei.py", 5, "weg.py"], away=["eins.py", "main.py"],
                  stops={"zwei.py": [3, 1, 3, 0, -2, "x", True], "weg.py": [1], "main.py": "x"})
        wanted = {"order": ["zwei.py", "main.py"], "away": ["eins.py"], "stops": {"zwei.py": [1, 3]}, "look": {}, "seen": []}
        self.assertEqual(self.call("init")[1]["desk"], wanted)
        self.assertEqual(self.game._load_desk(self.game.run), wanted)   # auch nach einem Neustart
        self.call("desk", away=[])
        self.assertEqual(self.call("init")[1]["desk"], {**wanted, "away": []})
        for name in ("eins.py", "zwei.py"):
            self.call("delete_script", name=name)
        self.assertEqual(self.call("init")[1]["desk"], {"order": ["main.py"], "away": [], "stops": {}, "look": {}, "seen": []})
        self.call("desk", look={"paint": "blue", "lamp": 5, "sticker": "<b>", "x": "y"})
        self.assertEqual(self.call("init")[1]["desk"]["look"], {"paint": "blue"})

    def test_stops_while_running(self):
        """Haltepunkte wirken sofort, aber nicht mehr, wenn das Skript inzwischen anders aussieht."""
        def paused(seconds=6):
            end = time.time() + seconds
            while self.game.farm.session.paused is None and time.time() < end:
                time.sleep(0.02)
            return self.game.farm.session.paused is not None and self.game.farm.session.line[1]
        self.call("save_script", name="main.py", content="while True:\n    a = 1\n    wait(0.1)\n")
        self.call("run", name="main.py")
        self.call("desk", stops={"main.py": [2]})
        self.assertEqual(paused(), 2)
        self.call("save_script", name="main.py", content="# neu\nwhile True:\n    a = 1\n    wait(0.1)\n")
        self.call("desk", stops={"main.py": [3]})
        self.call("run", name="main.py")
        self.assertEqual(paused(), 2)
        self.call("stop")
        self.call("run", name="main.py")
        self.assertEqual(paused(), 3)
        self.call("stop")
        self.call("desk", stops={})

    def test_game_as_file(self):
        """Ein Spielstand lässt sich als Datei mitnehmen. Fremde Dateien können nichts überschreiben oder woandershin schreiben."""
        import base64
        import io
        import zipfile
        from game import parcel, server
        self.call("save_script", name="main.py", content="print('größer')")
        self.call("create_script", name="helfer")
        self.call("desk", stops={"main.py": [1]}, order=["helfer.py", "main.py"])
        with self.game.lock:
            self.game.world.items["nodule"] = 77
        status, packed = self.call("export_game", run=self.game.run)
        self.assertEqual(status, 200)
        before = {r["id"] for r in self.call("runs")[1]["runs"]}
        status, made = self.call("import_game", data=packed["data"])
        self.assertEqual(status, 200)
        self.assertNotEqual(made["name"], packed["name"])   # sonst wären beide in der Liste nicht zu unterscheiden
        folder = server.run_folder(made["run"])
        self.assertNotIn(made["run"], before)
        self.assertEqual(sorted(os.listdir(os.path.join(folder, "scripts"))), ["helfer.py", "main.py"])
        self.assertEqual(server.read_file(os.path.join(folder, "scripts", "main.py")), "print('größer')")
        self.assertEqual(json.loads(server.read_file(os.path.join(folder, "save.json")))["items"]["nodule"], 77)
        self.assertEqual(self.game._load_desk(made["run"])["stops"], {"main.py": [1]})

        def file(save, **more):
            buffer = io.BytesIO()
            with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as z:
                z.writestr("save.json", save if isinstance(save, str) else json.dumps(save))
                for name, text in more.get("files", {}).items():
                    z.writestr(name, text)
            return base64.b64encode(buffer.getvalue()).decode()
        save = json.loads(server.read_file(os.path.join(folder, "save.json")))
        number = len(self.call("runs")[1]["runs"])
        for wrong in ("", "abc", base64.b64encode(b"PK nichts").decode(), file("{"), file([]), file({}), file({**save, "version": 99}),
                      file({**save, "items": {"nodule": "viel"}}), file({**save, "items": {"<b>": 1}}), file({**save, "drone": [99, 0]}),
                      file(save, files={"scripts/a.py": "x" * (parcel.LARGEST + 1)}), file(save, files={f"scripts/a{i}.py": "" for i in range(parcel.MOST)})):
            status, answer = self.call("import_game", data=wrong)
            self.assertEqual((status, "error" in answer), (400, True), wrong[:40])
        self.assertEqual(len(self.call("runs")[1]["runs"]), number)
        status, made = self.call("import_game", data=file({**save, "name": "../../x"}, files={
            "../boese.py": "1", "scripts/../../boese.py": "1", "scripts/..\\boese.py": "1", "/scripts/boese.py": "1", "scripts/tief/boese.py": "1",
            "scripts/C:boese.py": "1", "scripts/con.py": "1", "scripts/gut.py": "1", "scripts/start.bat": "1", "settings.json": "{}"}))
        self.assertEqual(status, 200)
        self.assertEqual(sorted(os.listdir(os.path.join(server.run_folder(made["run"]), "scripts"))), ["gut.py", "main.py"])
        self.assertFalse([n for _, _, names in os.walk(self.folder.name) for n in names if "boese" in n or n.endswith(".bat")])
        for run in {r["id"] for r in self.call("runs")[1]["runs"]} - before:
            self.call("delete_game", run=run)
        self.call("delete_script", name="helfer.py")
        self.call("desk", stops={}, order=[])

    def test_what_was_shown_belongs_to_the_game(self):
        """Hinweise und Erklärungen kommen in jedem Spiel einmal. Wer schon weit ist, bekommt die für den Anfang nicht noch einmal."""
        from game import desk, projects, riddles, server
        seen = lambda: self.call("init")[1]["desk"]["seen"]  # noqa: E731
        file = lambda run: os.path.join(server.run_folder(run), "desk.json")  # noqa: E731
        first, before, keys = self.game.run, {r["id"] for r in self.call("runs")[1]["runs"]}, [m.key for m in missions.MISSIONS]
        try:
            self.call("desk", seen=["tour", "tip:help", "tip:help", "news:loop", 5, "<b>", "aside:riddle:two_loops", "x" * 99])
            self.assertEqual(seen(), ["tour", "tip:help", "news:loop", "aside:riddle:two_loops"])
            self.call("desk", order=["main.py"])
            self.assertEqual(len(seen()), 4, "Skripte ordnen vergisst nichts")
            self.call("new_game", name="Kind")
            self.assertEqual(seen(), [], "Ein neues Spiel zeigt alles noch einmal")
            self.call("load_game", run=first)
            self.assertEqual(len(seen()), 4)
            self.call("reset_game", run=first)
            self.call("load_game", run=first)
            self.assertEqual(seen(), [], "Zurückgesetzt beginnt alles von vorn")

            # Spielstände bis 1.1.12 haben es noch nicht vermerkt
            def old(mission, pace=1):
                with self.game.lock:
                    world = self.game.world
                    world.mission, world.levels["fast_forward"] = mission, pace - 1
                    self.game.desk["seen"] = None
                    return self.game._seen_before()
            self.assertEqual(old(0), [])
            early = old(keys.index("first_move"))
            self.assertIn("tour", early)
            self.assertFalse([name for name in early if name.startswith("tip:")], early)
            late = old(keys.index("sort"), 3)
            self.assertLessEqual({"tour", "tip:help", "tip:book", "tip:step", "tip:fast", "pace:3", "news:sort"}, set(late))
            for kind, items in (("riddle", riddles.RIDDLES), ("project", projects.PROJECTS)):
                aside, = [name.split(":")[2] for name in late if name.startswith(f"aside:{kind}")]
                opened = [item.key for item in items if keys.index(item.after) < keys.index("sort")]
                self.assertEqual(aside, opened[-2], "Nur das neueste steht noch auf der Karte")
            old(len(keys), 3)   # alles geschafft
            for name in (*late, *(f"{kind}:{key}" for key in keys for kind in ("news", "log")), *(f"tip:{n}" for n in ("help", "book", "step", "fast")),
                         *(f"aside:{kind}:{item.key}" for kind, items in (("riddle", riddles.RIDDLES), ("project", projects.PROJECTS)) for item in items)):
                self.assertTrue(desk.SEEN.fullmatch(name), name)
            self.assertLess(2 * len(keys) + 30, 800, "Alles auf einmal passt in die Liste")
        finally:
            with self.game.lock:
                self.game.world.mission, self.game.world.levels["fast_forward"] = 0, 0
            self.call("load_game", run=first)
            for run in {r["id"] for r in self.call("runs")[1]["runs"]} - before:
                self.call("delete_game", run=run)

    def test_help_belongs_to_the_game(self):
        """„Ich kann schon programmieren“ und die Erklärungen gelten nur für den Spielstand, in dem man sie einstellt."""
        from game import server
        habits = lambda: tuple(self.call("init")[1][key] for key in ("experienced", "explain", "tips"))  # noqa: E731
        first, before = self.game.run, {r["id"] for r in self.call("runs")[1]["runs"]}
        file = lambda run: os.path.join(server.run_folder(run), "save.json")  # noqa: E731
        try:
            self.call("set_experienced", on=True)
            self.call("set_explain", on=False)
            self.call("set_tips", on=False)
            self.assertEqual(habits(), (True, False, False))
            self.assertEqual(self.call("new_game", name="Kind")[0], 200)
            self.assertEqual(habits(), (False, True, True), "Ein neues Spiel beginnt mit aller Hilfe")
            child = self.game.run
            self.call("load_game", run=first)
            self.assertEqual(habits(), (True, False, False), "Beim Laden gilt sofort die Einstellung dieses Spiels")
            status, packed = self.call("export_game", run=first)
            made = self.call("import_game", data=packed["data"])[1]["run"]
            self.call("load_game", run=made)
            self.assertEqual(habits(), (True, False, False), "Eine Datei nimmt sie mit")
            self.call("reset_game", run=first)
            self.call("load_game", run=first)
            self.assertEqual(habits(), (True, False, False), "Zurückgesetzt wird nur der Fortschritt")
            # Spielstände bis 1.1.12 kennen sie noch nicht. Für sie gilt, was damals für alle eingestellt war
            old = json.loads(server.read_file(file(child)))
            for key in server.HABITS:
                del old[key]
            server.write_file(file(child), json.dumps(old))
            server.store_setting(experienced=True, explain=True)
            self.call("load_game", run=child)
            self.assertEqual(habits(), (True, True, True))
            self.assertEqual(self.call("export_game", run=child)[0], 200)
            self.call("developer", on=True)
            self.assertEqual(habits(), (False, True, True))
            self.call("developer", on=False)
            self.assertEqual(habits(), (True, True, True))
        finally:
            server.store_setting(experienced=False, explain=True)
            self.call("load_game", run=first)
            self.call("set_experienced", on=False)
            self.call("set_explain", on=True)
            self.call("set_tips", on=True)
            for run in {r["id"] for r in self.call("runs")[1]["runs"]} - before:
                self.call("delete_game", run=run)

    def test_every_game_has_its_own_name(self):
        """Zwei gleiche Namen könnte man beim Laden nicht unterscheiden."""
        first, before = self.game.run, {r["id"] for r in self.call("runs")[1]["runs"]}
        try:
            free = self.call("free_name")[1]["name"]
            self.assertEqual(self.call("new_game", name="  Ada  ")[0], 200)
            self.assertEqual(self.call("init")[1]["run"], "Ada")
            for same in ("Ada", "ada", " ADA "):
                status, answer = self.call("new_game", name=same)
                self.assertEqual((status, "anderen Namen" in answer["error"]), (400, True), same)
            self.assertEqual(self.call("free_name")[1]["name"], free, "Ein eigener Name verbraucht keine Nummer")
            for _ in range(2):   # ohne Namen: der graue Vorschlag, jedes Mal ein anderer
                free = self.call("free_name")[1]["name"]
                self.assertEqual(self.call("new_game", name="   ")[0], 200)
                self.assertEqual(self.call("init")[1]["run"], free)
            names = [r["name"].casefold() for r in self.call("runs")[1]["runs"]]
            self.assertEqual(len(names), len(set(names)))
        finally:
            self.call("load_game", run=first)
            for run in {r["id"] for r in self.call("runs")[1]["runs"]} - before:
                self.call("delete_game", run=run)

    def test_deleted_scripts_come_back(self):
        """Ein gelöschtes Skript kommt mit seinen früheren Fassungen zurück, auch wenn es mehrmals gelöscht wurde."""
        self.game.write_script("weg.py", "print(1)\n")
        self.game.versions.keep("weg.py", "print(0)\n")
        for text in ("print(1)\n", "print(2)\n"):
            self.game.write_script("weg.py", text)
            self.assertEqual(self.call("delete_script", name="weg.py"), (200, {}))
            self.assertNotIn("weg.py", self.call("scripts")[1]["scripts"])
            self.assertEqual(self.call("restore_script", name="weg.py"), (200, {"content": text}))
            self.assertEqual([v["text"] for v in self.call("versions", name="weg.py")[1]["versions"]], ["print(0)\n"])
        self.assertEqual(self.call("restore_script", name="weg.py")[0], 400)   # nichts mehr im Papierkorb
        self.call("delete_script", name="weg.py")
        self.game.write_script("weg.py", "neu = 1\n")
        self.assertEqual(self.call("restore_script", name="weg.py")[0], 400)   # überschreibt nichts Neues
        self.assertEqual(self.call("scripts")[1]["scripts"]["weg.py"], "neu = 1\n")
        self.call("delete_script", name="weg.py")
        self.assertEqual(self.call("restore_script", name="../save.py")[0], 400)

    def test_versions_in_the_same_moment(self):
        """Zwei Fassungen in derselben Millisekunde überschreiben sich nicht."""
        from game import versions
        with tempfile.TemporaryDirectory() as folder, unittest.mock.patch.object(versions.time, "time", return_value=1_800_000_000.5):
            kept = versions.Versions(folder, lambda path, text: open(path, "w", encoding="utf-8").write(text), lambda path: open(path, encoding="utf-8").read())
            for number in range(15):
                kept.keep("main.py", f"print({number})")
            self.assertEqual([v["text"] for v in kept.list("main.py")], [f"print({n})" for n in range(14, 4, -1)])
            versions.time.time.return_value -= 3600   # Uhr zurückgestellt, etwa auf Winterzeit
            kept.keep("main.py", "print('neu')")
            self.assertEqual(kept.list("main.py")[0]["text"], "print('neu')")

    def test_versions_that_worked(self):
        """Fehlerfreie Fassungen werden aufgehoben, kaputte nicht, und vor dem Zurückholen kommt der jetzige Stand dazu."""
        def play(code, seconds=10):
            self.call("save_script", name="main.py", content=code)
            self.call("run", name="main.py")
            end = time.time() + seconds
            while self.game.farm.running and time.time() < end:
                time.sleep(0.02)
            return texts()

        def texts():
            return [v["text"] for v in self.call("versions", name="main.py")[1]["versions"]]

        self.game.versions.drop("main.py", "nichts.py")
        first = texts()
        self.assertEqual(play("print(1)"), ["print(1)", *first])
        self.assertEqual(play("print(2)\n1 / 0"), ["print(1)", *first])
        self.assertEqual(play("print(3)"), ["print(3)", "print(1)", *first])
        self.assertEqual(play("print(1)"), ["print(1)", "print(3)", *first])   # rückt nach vorn, steht nicht doppelt da
        self.assertEqual(play("# nur eine Notiz"), ["print(1)", "print(3)", *first])
        self.call("put_aside", name="main.py", content="print(4")
        found = self.call("versions", name="main.py")[1]["versions"]
        self.assertEqual((found[0]["text"], found[0]["open"], found[1]["open"]), ("print(4", True, False))
        self.assertLess(abs(found[0]["at"] - time.time()), 5)
        for number in range(12):
            self.game.versions.keep("main.py", f"print({number + 100})")
        self.assertEqual(len(texts()), 10)
        self.assertEqual(self.call("versions", name="../save.py")[0], 400)
        # Endlos: gilt nach 20 Sekunden Spielzeit als erprobt. Bricht es danach noch ab, fliegt diese Fassung wieder heraus
        self.call("save_script", name="main.py", content="while True:\n    wait(1)")
        self.call("run", name="main.py")
        self.assertNotIn("while True:\n    wait(1)", texts())
        slot = self.game.farm
        slot.started -= 30
        self.assertIn("while True:\n    wait(1)", texts())
        slot.failed = {"type": "Test"}
        self.assertNotIn("while True:\n    wait(1)", texts())
        self.call("stop")

    def test_a_busy_computer_refuses_nobody(self):
        """Beim Laden fragt die Seite viele Dateien auf einmal an. Auch wenn gerade niemand annimmt, darf keine abgelehnt werden."""
        from game import server
        waiting, callers = server.Server(("127.0.0.1", 0), server.Handler), []
        try:
            for _ in range(30):
                callers.append(socket.create_connection(waiting.server_address, timeout=5))
        finally:
            for caller in callers:
                caller.close()
            waiting.server_close()

    def test_only_the_game_window_has_access(self):
        self.assertEqual(self.request("api/init", {})[0], 403)
        self.assertEqual(self.request("events")[0], 403)
        self.assertEqual(self.request("api/init", {}, self.token, host="evil.example")[0], 403)
        for path in ("../main.py", "..%2fmain.py", "..%5cmain.py", "C:/Windows/win.ini"):
            self.assertEqual(self.request(path)[0], 404, path)
        self.assertEqual(self.request("")[0], 200)

    def test_scripts(self):
        self.assertEqual(self.call("create_script", name="helfer")[1], {"name": "helfer.py"})
        self.assertEqual(self.call("save_script", name="helfer.py", content="x = 'ü'\n")[0], 200)
        self.assertEqual(self.call("scripts")[1]["scripts"]["helfer.py"], "x = 'ü'\n")
        for name in ("helfer", "random", "../boese", "a b", "", "1a"):
            self.assertEqual(self.call("create_script", name=name)[0], 400, name)
        self.assertEqual(self.call("save_script", name="../x.py", content="")[0], 400)
        self.assertEqual(self.call("delete_script", name="main.py")[0], 400)
        self.assertEqual(self.call("delete_script", name="helfer.py")[0], 200)

    def test_copied_solutions_run(self):
        """„Lösung kopieren“ liefert je Datei genau ihren Inhalt, nie mehrere in einem. Im deutschen Spiel mit deutschen Texten."""
        for mission in missions.MISSIONS:
            copies = mission.to_dict()["copies"]
            self.assertEqual([code for _, code in copies], [*(code for _, code in mission.files), solutions.spoken(mission.key, mission.solution)])
            self.assertEqual(all(name for name, _ in copies), len(copies) > 1, mission.key)

    def test_locked_files_are_not_lost(self):
        """Ein Virenscanner sperrt Dateien manchmal kurz. Das darf nie so wirken, als wären sie gelöscht oder kaputt."""
        from game import server
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder, unittest.mock.patch.object(server, "DATA", folder), \
                unittest.mock.patch.object(server.time, "sleep"):
            game, locked = server.Game(), {}

            def fake(path, *args, **kwargs):
                name = os.path.basename(str(path))
                if locked.get(name, 0) > 0:
                    locked[name] -= 1
                    raise PermissionError(13, "gesperrt", path)
                return open(path, *args, **kwargs)

            with unittest.mock.patch.object(server, "open", fake, create=True):
                game.world.mission = 0
                game.write_script("main.py", "collect()")
                locked["main.py"] = 1
                game._code_checked = 0
                game.snapshot()
                game._code_checked = 0
                game.snapshot()
                self.assertIn("collect", game.code.names, "Nach einer Sperre muss das Spiel noch einmal nachsehen")
                locked["main.py"] = 10**6
                reply = game.cmd_scripts()
                self.assertEqual((reply["scripts"], reply["locked"]), ({}, ["main.py"]))
                locked["main.py"] = 0
                game.world.mission = 7
                game.save()
                locked["save.json"] = 3
                self.assertEqual(server.Game().world.mission, 7)
                locked["save.json"] = 10**6
                with self.assertRaises(SystemExit):
                    server.Game()
                locked["save.json"] = 0
                self.assertEqual(server.Game().world.mission, 7)
                self.assertFalse([n for n in os.listdir(folder) if "defekt" in n])

    def test_unusual_files_in_the_script_folder(self):
        from game import server
        folder = self.game.script_folder
        os.makedirs(os.path.join(folder, "ordner.py"))
        with open(os.path.join(folder, "mein-test.py"), "w", encoding="utf-8") as f:
            f.write("x = 1")
        try:
            self.assertEqual(self.game.scripts()["mein-test.py"], "x = 1")
            self.assertNotIn("ordner.py", self.game.scripts())
            self.game.cmd_save_script("mein-test.py", "x = 2")
            self.assertEqual(self.game.scripts()["mein-test.py"], "x = 2")
            for name in ("nul", "class", "../x", "neu-er", "a:b"):
                with self.subTest(name), self.assertRaises(server.UserError):
                    self.game.cmd_create_script(name)
        finally:
            os.rmdir(os.path.join(folder, "ordner.py"))
            os.remove(os.path.join(folder, "mein-test.py"))

    def test_damaged_saves_start_a_new_game(self):
        from game import server
        self.game.save()
        with open(os.path.join(server.DATA, "save.json"), encoding="utf-8") as f:
            good = f.read()
        for text in ("{kaputt", "[]", "\0" * 50, '{"time": 1}', good.replace('"glut": {}', '"glut": []')):
            with self.subTest(text[:20]):
                with open(os.path.join(server.DATA, "save.json"), "w", encoding="utf-8") as f:
                    f.write(text)
                game = server.Game()
                self.assertEqual(game.world.mission, 0)
                self.assertIn("defekt", game.notice)
        self.game.save()

    def test_new_version_backs_up_first(self):
        from game import desktop, server
        with tempfile.TemporaryDirectory() as folder, unittest.mock.patch.multiple(
                server, DATA=folder):
            backups = os.path.join(folder, "backups")
            game = server.Game()
            game.write_script("main.py", "print('mein')")
            game.world.items["nodule"] = 5
            game.save()
            self.assertFalse(server.Game().updated)
            self.assertFalse(os.path.exists(backups))
            os.makedirs(os.path.join(backups, "eigener Ordner"))
            for day in range(1, 8):
                os.makedirs(os.path.join(backups, f"2020-01-0{day}_00-00-00"))
            before = desktop.VERSION
            with unittest.mock.patch.object(desktop, "VERSION", "9.0.0"):
                game = server.Game()
                self.assertEqual(game.updated, before)                  # welche Version vorher spielte
                self.assertEqual(game.world.items["nodule"], 5)
                self.assertFalse(server.Game().updated)
            names = sorted(os.listdir(backups))
            self.assertEqual(len(names), 6)   # die letzten fünf, Fremdes bleibt
            self.assertIn("eigener Ordner", names)
            with open(os.path.join(backups, names[-2], "scripts", "main.py"), encoding="utf-8") as f:
                self.assertEqual(f.read(), "print('mein')")
            with open(os.path.join(server.DATA, "save.json"), encoding="utf-8") as f:
                newer = json.dumps({**json.load(f), "version": 99})
            with open(os.path.join(server.DATA, "save.json"), "w", encoding="utf-8") as f:
                f.write(newer)
            with self.assertRaises(SystemExit):   # nicht als beschädigt behandeln
                server.Game()
            with open(os.path.join(server.DATA, "save.json"), encoding="utf-8") as f:
                self.assertEqual(f.read(), newer)

    def until(self, condition):
        """Der erste Zustand, für den die Bedingung gilt. Der Probelauf braucht einen Moment."""
        end = time.time() + 20
        while not condition(state := self.game.snapshot()):
            world = self.game.world
            self.assertLess(time.time(), end, (state["mission"], state["almost"], state["missing"], world.proven, world.shown, self.game.examiner.verdict))
            time.sleep(0.05)
        return state

    def test_mission_is_ticked_after_running(self):
        self.call("reset_game")
        self.game.world.total["nodule"] = 1
        self.call("save_script", name="main.py", content="collect()\n")
        time.sleep(0.3)
        self.assertEqual(self.game.snapshot()["mission"], 1)
        self.call("save_script", name="main.py", content="collect()\nwait()")   # noch nicht fertig
        self.assertEqual(self.until(lambda s: s["almost"])["mission"], 1)
        self.assertIn("4 Sekunden", self.game.snapshot()["almost"])
        self.assertIn("4 Sekunden", self.call("help", name="main.py")[1]["finding"]["text"])
        for index, mission in enumerate(("pause", "sequence", "say", "stock", "echo", "repeat", "fix_loop", "loop"), 2):
            code = next(m.solution for m in missions.MISSIONS if m.key == mission)
            self.call("save_script", name="main.py", content=code)
            self.until(lambda s: mission in self.game.world.proven)    # richtig getippt ...
            time.sleep(0.3)
            self.assertEqual(self.game.snapshot()["mission"], index - 1, mission)   # ... aber noch nicht gestartet
            self.call("run", name="main.py")
            state = self.until(lambda s: s["mission"] == index)
            self.assertIsNone(state["almost"])
            self.assertEqual(missions.MISSIONS[state["mission"] - 1].key, mission)
            self.call("stop")
        self.assertEqual((state["mission"], [(item, need) for item, _, need in state["goals"]]), (9, [("nodule", 8)]))
        self.call("save_script", name="main.py", content="")   # bleibt abgehakt
        time.sleep(0.3)
        self.assertEqual(self.game.snapshot()["mission"], 9)
        self.call("reset_game")

    def test_help(self):
        self.call("reset_game")
        self.call("save_script", name="main.py", content="print(1 / 0)")
        self.call("run", name="main.py")
        self.game.session.thread.join(10)
        for shown in (False, True):   # die Anzeige verbraucht den Fehler, die Hilfe braucht ihn weiter
            found = self.call("help", name="main.py")[1]["finding"]
            self.assertEqual((found["title"], found["line"]), ("Durch 0 kann man nicht teilen", 1), shown)
            self.game.snapshot(), self.game.snapshot()
        self.call("save_script", name="main.py", content="while True:\n    wait(1)")
        self.call("run", name="main.py")
        status, help = self.call("help", name="main.py")
        self.assertEqual((status, help["finding"]["title"]), (200, "Es fehlt der Befehl collect()"))
        self.assertTrue(help["steps"])
        self.call("reset_game")
        self.assertIsNone(self.game.ran)
        self.assertEqual(self.call("help", name="weg.py")[0], 200)   # Datei gerade gelöscht

    def test_help_only_looks_at_the_open_program(self):
        self.at("both")
        self.call("save_script", name="a.py", content="if can_collect() and count(Item.NODULE) < 500:\n    collect()")
        self.call("save_script", name="main.py", content="print(1)")
        self.look_again()

        def ticked(name):
            return [done for _, done in self.call("help", name=name)[1]["steps"][1:]]
        self.assertFalse(any(ticked("main.py")))
        self.assertTrue(all(ticked("a.py")[:4]))
        self.call("save_script", name="main.py", content="import a")   # jetzt gehört a.py zu diesem Programm
        self.look_again()
        self.assertTrue(all(ticked("main.py")[:4]))
        self.call("save_script", name="a.py", content="def f():\n    collect()")   # die Hilfsdatei allein ist nur ein Teil davon
        self.call("save_script", name="main.py", content="import a\nif can_collect() and count(Item.NODULE) < 500:\n    a.f()")
        self.look_again()
        self.assertTrue(all(ticked("a.py")[:4]))

    def test_a_zero_is_explained(self):
        """„Merk dir etwas“ ist richtig gelöst, aber es war gerade nichts reif."""
        code = "before = count(Item.NODULE)\ncollect()\nprint(count(Item.NODULE) - before)"
        for ripe in (False, True):
            self.at("remember")
            for row in self.game.world.cells:
                for cell in row:
                    cell.t0 = -100.0 if ripe else self.game.world.time
            self.call("save_script", name="main.py", content=code)
            self.call("run", name="main.py")
            said = ""
            for _ in range(60):
                said += "".join(text for _, text in self.look_again()["log"])
                if self.current_key() != "remember":
                    break
            said += "".join(text for _, text in self.look_again()["log"])
            self.assertNotEqual(self.current_key(), "remember")
            self.assertEqual("wait(5)" in said, not ripe, said)

    def test_nothing_happened_is_explained(self):
        """„Zwei Dinge müssen stimmen“ gleich nach der Ernte. Mit der Einstellung lässt sich das abschalten."""
        code = "if can_collect() and count(Item.NODULE) < 500:\n    collect()"
        for on in (True, False):
            self.at("drive")   # bei „both“ wäre damit die Mission geschafft
            self.game.world.items["nodule"] = 50
            for row in self.game.world.cells:
                for cell in row:
                    cell.t0 = self.game.world.time
            self.assertEqual(self.call("set_explain", on=on)[0], 200)
            self.assertEqual(self.call("init")[1]["explain"], on)
            self.call("save_script", name="main.py", content=code)
            self.call("run", name="main.py")
            self.game.session.thread.join(10)
            time.sleep(0.6)   # erst muss klar sein, dass die Mission damit nicht geschafft ist
            state = self.until(lambda s: not self.game.examiner.busy("main.py"))
            state = {**state, "log": state["log"] + self.game.snapshot()["log"]}
            said = [text for kind, text in state["log"] if kind == "why"]
            self.assertEqual(len(said), on, state["log"])
            self.assertEqual([entry[:4] for entry in state["asked"]], [["main.py", 1, False, "can_collect() war Nein"]] if on else [])
            self.assertFalse(self.game.snapshot()["log"])   # nur einmal
        self.call("set_explain", on=True)

    def test_an_error_is_not_called_nothing(self):
        """Nach einem Fehler steht dort nur der Fehler, nicht auch noch „Dein Programm ist fertig, hat aber nichts getan“."""
        for code in ("collect(", "collct()", "print(1/0)"):
            self.call("save_script", name="main.py", content=code)
            self.call("run", name="main.py")
            log = []

            def broken(state):
                log.extend(state["log"])
                return state["error"]
            self.until(broken)
            for _ in range(8):   # so lange, bis die Erklärung sonst käme
                time.sleep(0.2)
                log += self.game.snapshot()["log"]
            self.assertFalse([text for kind, text in log if kind == "why"], code)

    def test_a_solved_mission_is_not_called_nothing(self):
        """Die Lösung stimmt, aber gerade war nichts reif: Dann darf danach nicht „Es ist nichts passiert“ dastehen."""
        for key in ("pause", "go_east", "clear"):
            self.equipped(key)
            mission = self.game.current
            for row in self.game.world.cells:
                for cell in row:
                    cell.t0 = self.game.world.time + 1000
            self.call("save_script", name="main.py", content=mission.solution)
            self.call("run", name="main.py")
            log = []

            def solved(state):
                log.extend(state["log"])
                return self.game.current is not mission
            self.until(solved)
            self.call("stop")
            time.sleep(0.6)
            log += self.game.snapshot()["log"]
            self.assertFalse([text for kind, text in log if kind == "why"], key)

    def test_the_radio_buoy_has_to_stand(self):
        """„Empfang ein Signal“: Steht noch ein Kristall auf dem Feld, baut build() nichts, und die Mission bleibt offen."""
        self.equipped("first_signal")
        world = self.game.world
        world.items.update(ore=1000, crystal=1000)
        drone, code = world.drones[0], self.game.current.solution
        cell = world.cells[drone.y][drone.x]
        self.call("save_script", name="main.py", content=code)
        for kind in ("crystal", "nodule"):
            cell.kind, cell.t0 = kind, world.time
            self.call("run", name="main.py")
            self.game.session.thread.join(20)
            if kind == "crystal":
                self.until(lambda s: "first_signal" in world.shown)
                self.assertEqual(self.current_key(), "first_signal")
                self.assertIn("besetzt", self.call("help", name="main.py")[1]["finding"]["title"])
        self.until(lambda s: self.current_key() != "first_signal")

    def test_help_waits_for_the_trial(self):
        """Gleich nach dem Tippen auf Hilfe: nicht „sieht gut aus“, wenn 3 statt 4 Sekunden dastehen."""
        self.at("pause")
        self.call("save_script", name="main.py", content="collect()\nwait(3)")
        self.assertIn("4 Sekunden", self.call("help", name="main.py")[1]["finding"]["text"])

    def test_the_story_can_be_switched_off(self):
        self.assertTrue(self.call("init")[1]["story"])
        for on in (False, True):
            self.assertEqual(self.call("set_story", on=on)[0], 200)
            self.assertEqual(self.call("init")[1]["story"], on)

    def test_a_running_program_is_not_interrupted(self):
        """Dauert das Programm 5 Sekunden, ist die Mission erst danach abgehakt."""
        self.at("sequence")
        self.call("save_script", name="main.py", content="collect()\nwait(4)\ncollect()")
        self.until(lambda s: "sequence" in self.game.world.proven)
        self.call("run", name="main.py")
        seen = False
        while self.game.running:
            state, key = self.game.snapshot(), self.current_key()
            if self.game.running:   # erst danach fragen: Es kann genau dazwischen fertig werden
                seen |= self.game.world.time - self.game.farm.started > trials.SHOW + 0.5
                self.assertEqual(key, "sequence")
                self.assertEqual(state["asked"], [])
            time.sleep(0.05)
        self.assertTrue(seen)
        self.until(lambda s: self.current_key() != "sequence")

    def test_experienced_players_skip_the_exercises(self):
        keys = [m.key for m in missions.MISSIONS]
        self.call("reset_game")
        game = self.game
        game.world.total["nodule"] = 1
        game.code = missions.Code()
        game.snapshot()
        self.assertEqual(keys[game.world.mission], "pause")
        try:
            self.assertEqual(self.call("set_experienced", on=True)[0], 200)
            game.snapshot()
            self.assertEqual(keys[game.world.mission], "drive")
            self.assertTrue(self.call("init")[1]["experienced"])
        finally:
            self.call("set_experienced", on=False)

    def finish(self, name):
        """Startet dieses Skript und wartet, bis das Spiel das Ergebnis kennt."""
        self.call("run", name=name)
        self.game._slot(name).session.thread.join(10)
        self.look_again()

    def look_again(self):
        time.sleep(0.3)
        return self.game.snapshot()

    def at(self, key):
        """Beginnt ein Spiel bei dieser Mission."""
        self.call("reset_game", scripts=True)
        self.game.world.mission = [m.key for m in missions.MISSIONS].index(key)
        return self.look_again()

    def equipped(self, key):
        """Beginnt ein Spiel bei dieser Mission, mit allen Upgrades und dem Feld, die man bis dahin hat."""
        self.at(key)
        there, world = practice.field(self.game.current), self.game.world
        with self.game.lock:
            world.levels.update(there.levels)
            world.items.update(there.items)
            world._resize(there.size)
        return self.look_again()

    def current_key(self):
        return missions.MISSIONS[self.game.snapshot()["mission"]].key

    def test_exercises_run_beside_the_farm(self):
        self.call("reset_game", scripts=True)
        self.assertEqual(self.call("practice")[0], 400)   # diese Mission hat keine Übung
        self.assertIsNone(self.at("pause")["practice"])
        state = self.at("repair_1")
        try:
            self.assertEqual(state["practice"], "practice_repair_1.py")
            self.assertEqual(self.call("help", name="main.py")[1]["finding"]["title"][:6], "Öffne ")
            self.call("save_script", name="main.py", content="while True:\n    collect()")
            self.call("run", name="main.py")
            farm, name = self.game.session, self.call("practice")[1]["name"]
            self.assertIn("def middle", self.game.scripts()[name])
            fixed = "def middle(a, b):\n    return (a + b) / 2"
            self.call("save_script", name=name, content=fixed)
            self.assertEqual(self.call("practice")[1]["content"], fixed)   # überschreibt nie, was schon da ist
            self.look_again()
            self.assertEqual(self.current_key(), "repair_1")
            before = self.game.world.time
            self.finish(name)
            self.assertEqual(self.current_key(), "default")
            self.assertIn("repair_1", self.game.world.practised)
            self.assertIs(self.game.session, farm)
            self.assertTrue(farm.running)                                 # die Farm hat nichts gemerkt
            self.until(lambda s: self.game.world.time > before)           # ihr nächster Schritt kann noch einen Moment dauern
            # Eine eigene Frage der Übung landet nicht auf der Farm
            self.call("save_script", name=name, content="print(input('Na? '))")
            self.call("run", name=name)
            CodeCase.wait(self, lambda: self.game.lab.session.asking)
            state = self.game.snapshot()
            self.assertEqual((state["lab"]["ask"], state["ask"], state["running"]), ("Na? ", None, True))
            self.call("answer", text="ja", name=name)
            self.game.lab.session.thread.join(10)
            self.assertIn(("out", "ja"), self.game.snapshot()["lab"]["log"])
            self.call("save_script", name=name, content="while True:\n    pass")
            self.call("run", name=name)
            lab = self.game.lab.session
            self.call("stop", name=name)
            self.assertEqual((lab.running, farm.running), (False, True))
            self.call("run", name=name)
            lab = self.game.lab.session
            self.call("reset_game")                                       # hält beides an
            self.assertEqual((lab.running, farm.running), (False, False))
        finally:
            self.call("reset_game", scripts=True)

    def test_an_exercise_may_be_solved_in_any_file(self):
        self.at("tested")
        self.call("save_script", name="main.py", content="def double(n):\n    return n * 2")
        self.finish("main.py")
        self.assertNotEqual(self.current_key(), "tested")
        self.call("reset_game", scripts=True)

    def test_exercises_do_not_count_for_the_farm(self):
        self.at("pause")
        solution = practice.by_key("pause").solution
        self.call("save_script", name="practice_say.py", content=solution)
        self.look_again()
        self.assertEqual(self.current_key(), "pause")
        self.call("save_script", name="main.py", content=solution)
        before = self.game.snapshot()["mission"]
        self.call("run", name="main.py")
        self.until(lambda s: s["mission"] > before)
        self.call("reset_game", scripts=True)

    def test_missions_can_be_repeated(self):
        self.at("lookup")
        world = self.game.world
        keys = [m.key for m in missions.MISSIONS]
        upgrade = next(m.key for m in missions.MISSIONS if m.upgrade)
        for key in ("lookup", keys[-1], upgrade, "quatsch", 5):           # aktuell, später, Kauf, unbekannt
            self.assertEqual(self.call("practice", key=key)[0], 400, key)
        try:
            world.items["nodule"] = 5
            world.skipped.add("loop")
            self.assertIn(keys.index("loop"), self.game.snapshot()["skipped"])
            name = self.call("practice", key="loop")[1]["name"]
            state = self.look_again()
            self.assertEqual(state["training"], {"index": keys.index("loop"), "done": False, "field": True})
            self.assertEqual(state["items"]["nodule"], 0)                  # zu sehen ist das Übungsfeld
            self.assertEqual(state["mission"], keys.index("lookup"))
            self.assertEqual(self.call("help", name="main.py")[1]["finding"]["kind"], "todo")
            self.assertEqual(self.call("help", name=name)[1]["mission"], keys.index("loop"))
            self.call("save_script", name=name, content="x = 1")
            self.call("end_practice")
            self.assertIsNone(self.look_again()["training"])
            self.assertEqual(self.call("practice", key="loop")[1]["content"], "x = 1")   # angefangen bleibt erhalten
            self.call("save_script", name=name, content=practice.by_key("loop").solution)
            self.call("run", name=name)
            self.until(lambda s: s["training"]["done"])
            self.call("stop", name=name)
            self.assertNotIn("loop", world.skipped)
            self.call("end_practice")
            prize = missions.REWARDS["loop"]["nodule"]     # nachgeholt: Dafür gibt es die Belohnung noch
            self.assertEqual((world.items["nodule"], self.game.snapshot()["items"]["nodule"]), (5 + prize, 5 + prize))
            self.assertEqual(self.call("practice", key="loop")[1]["content"], "")       # geschafft: wieder von vorn
            from game import server
            folder = os.path.join(server.DATA, "practice_backup")
            with open(os.path.join(folder, sorted(os.listdir(folder))[-1]), encoding="utf-8") as f:
                self.assertEqual(f.read(), practice.by_key("loop").solution)
            # Auch mit Prüfstand, und ohne die aktuelle Mission zu berühren
            name = self.call("practice", key="tested")[1]["name"]
            self.call("save_script", name=name, content=practice.by_key("tested").solution)
            self.assertFalse(self.look_again()["training"]["done"])
            self.finish(name)
            state = self.game.snapshot()
            self.assertEqual((state["training"]["done"], state["training"]["field"], self.current_key()), (True, False, "lookup"))
            world.mission = len(keys)                                      # nach dem Ende geht es auch noch
            self.assertEqual(self.call("practice", key="loop")[0], 200)
            self.assertIsNone(self.look_again()["mission"])
        finally:
            self.call("reset_game", scripts=True)

    def test_refreshers_come_back_after_some_days(self):
        from game.practice import DAYS, refresh
        world = World()
        self.assertIsNone(refresh(world, 1000))
        world.mission = [m.key for m in missions.MISSIONS].index("lookup")
        for m in missions.MISSIONS[:world.mission]:
            world.practised[m.key] = (1000, 0)
        self.assertIsNone(refresh(world, 1000))
        first = refresh(world, 1000 + DAYS[0])
        self.assertTrue(practice.refreshable(first))
        world.practised[first.key] = (1001, 1)
        second = refresh(world, 1001)
        self.assertNotEqual(second, first)
        world.skipped.add(second.key)                                      # wer es nie konnte, holt es nach
        self.assertNotEqual(refresh(world, 1001), second)
        world.refreshed = 1001                                             # höchstens eine am Tag
        self.assertIsNone(refresh(world, 1001))
        self.assertIsNotNone(refresh(world, 1002))
        again = World.from_dict(json.loads(json.dumps(world.to_dict())))
        self.assertEqual((again.practised, again.refreshed, again.skipped), (world.practised, 1001, world.skipped))
        # Im Spiel: angeboten, geschafft, für heute vorbei
        self.at("lookup")
        index = self.game.snapshot()["refresh"]
        key = missions.MISSIONS[index].key
        name = self.call("practice", key=key)[1]["name"]
        self.call("save_script", name=name, content=practice.by_key(key).solution)
        self.look_again()
        if practice.by_key(key).bench is not None:
            self.finish(name)
        else:
            self.call("run", name=name)
        self.until(lambda s: s["training"]["done"])
        self.call("stop", name=name)
        self.call("end_practice")
        self.assertIsNone(self.game.snapshot()["refresh"])
        self.game.world.refreshed = 0
        self.assertNotIn(self.game.snapshot()["refresh"], (None, index))
        self.call("skip_refresh")
        self.assertIsNone(self.game.snapshot()["refresh"])
        self.call("reset_game", scripts=True)

    def test_old_saves_know_what_was_skipped(self):
        world = World()
        world.mission = [m.key for m in missions.MISSIONS].index("lookup")
        data = world.to_dict()
        for key in ("skipped", "practised", "refreshed", "attempts"):
            del data[key]
        data["missions"].remove("say")
        again = World.from_dict(data)
        self.assertEqual(again.mission, world.mission)
        self.assertIn("say", again.skipped)
        self.assertFalse(any(practice.by_key(key).upgrade for key in again.skipped))

    def test_reset_keeps_a_backup(self):
        from game import server
        self.game.world.items["nodule"] = 77
        self.call("save_script", name="main.py", content="print('alt')")
        self.call("create_script", name="extra")
        self.call("reset_game")
        self.assertEqual(self.game.world.items["nodule"], 0)
        self.assertIn("extra.py", self.game.scripts())
        with open(os.path.join(server.DATA, "save.json") + ".backup", encoding="utf-8") as f:
            self.assertEqual(json.load(f)["items"]["nodule"], 77)
        self.call("reset_game", scripts=True)
        self.assertEqual(self.game.scripts(), {"main.py": docs.FIRST_SCRIPT})
        backup = os.path.join(server.DATA, "scripts_backup")
        folder = max((os.path.join(backup, n) for n in os.listdir(backup)), key=os.path.getctime)
        self.assertEqual(sorted(n for n in os.listdir(folder) if n.endswith(".py")), ["extra.py", "main.py"])
        with open(os.path.join(folder, "main.py"), encoding="utf-8") as f:
            self.assertEqual(f.read(), "print('alt')")

    def test_reminds_of_changes_while_running(self):
        self.call("reset_game")
        loop = "import helfer\nwhile True:\n    wait(1)\n"
        self.call("create_script", name="helfer")
        self.call("create_script", name="anderes")
        self.call("save_script", name="main.py", content=loop)

        def edited(name, content):
            self.call("save_script", name=name, content=content)
            for _ in range(400):   # auf langsamen Rechnern dauert es etwas, bis der neue Stand verglichen ist
                time.sleep(0.3)
                if self.game.snapshot()["edited"] == wanted.get((name, content), []):
                    break
            return self.game.snapshot()["edited"]
        wanted = {("main.py", loop + "    collect("): ["main.py"], ("helfer.py", "x = 1"): ["helfer.py"], ("anderes.py", "x = 1"): ["anderes.py", "helfer.py"], ("leer.py", "# leer"): ["anderes.py", "helfer.py"]}
        try:
            self.game.counted -= 20                                  # vor zwanzig Sekunden zuletzt gemeldet
            self.assertAlmostEqual(self.call("played", seconds=15)[1]["seconds"], 15, delta=0.5)
            self.assertAlmostEqual(self.call("played", seconds=15)[1]["seconds"], 15, delta=1.5, msg="Zwei Fenster zählen nicht doppelt")
            self.call("run", name="main.py")
            self.assertEqual(self.game.snapshot()["used"], ["main.py", "helfer.py"])
            self.assertEqual(edited("main.py", loop + "# nur eine Notiz\n\n"), [])
            self.assertEqual(edited("main.py", loop + "    collect("), ["main.py"])
            self.assertEqual(edited("main.py", loop), [])            # zurückgenommen
            self.assertEqual(edited("helfer.py", "x = 1"), ["helfer.py"])
            self.assertEqual(edited("anderes.py", "x = 1"), ["anderes.py", "helfer.py"])
            self.assertNotIn("leer.py", edited("leer.py", "# leer"))
            self.call("delete_script", name="leer.py")
            first = self.game.session
            self.call("run", name="main.py")                         # allein ändert das nichts
            self.assertIs(self.game.session, first)
            self.call("run", name="main.py", restart=True)
            self.assertIsNot(self.game.session, first)
            self.assertFalse(first.running)
            time.sleep(0.3)
            state = self.game.snapshot()
            self.assertEqual((state["running"], state["edited"]), (True, []))
            self.call("stop")
            self.assertEqual(self.game.snapshot()["used"], [])
        finally:
            self.call("stop")
            for name in ("helfer.py", "anderes.py"):
                self.call("delete_script", name=name)

    def test_several_games(self):
        from game import desktop, server
        with tempfile.TemporaryDirectory() as folder, unittest.mock.patch.multiple(server, DATA=folder):
            game = server.Game()
            runs = lambda: {r["name"]: r for r in game.cmd_runs()["runs"]}  # noqa: E731
            game.write_script("main.py", "print('eins')")
            game.world.items["nodule"], game.world.mission = 5, 3
            game.cmd_new_game("  Zweites \n Spiel ")
            second = game.run
            self.assertEqual((game.world.items["nodule"], game.world.mission), (0, 0))
            self.assertEqual(game.scripts(), {"main.py": docs.FIRST_SCRIPT})
            self.assertEqual({n: (r["mission"], r["active"]) for n, r in runs().items()},
                             {"Spiel 1": (3, False), "Zweites Spiel": (0, True)})
            game.world.items["nodule"] = 9
            game.save()
            game.cmd_create_script("extra")
            self.assertEqual(server.Game().run, second)          # beim nächsten Start geht es dort weiter
            # Was im alten Spiel steht, darf im neuen keine Mission abhaken
            game.cmd_load_game("main")
            self.assertEqual((game.world.items["nodule"], game.scripts()), (5, {"main.py": "print('eins')"}))
            game.cmd_run("main.py")
            game.session.thread.join(10)
            self.assertIn(("out", "eins"), game.snapshot()["log"])
            # Zurücksetzen: nur der gewählte, mit Sicherung
            game.cmd_reset_game(second)
            self.assertEqual((game.run, game.world.items["nodule"]), ("main", 5))
            with open(os.path.join(server.run_folder(second), "save.json.backup"), encoding="utf-8") as f:
                self.assertEqual(json.load(f)["items"]["nodule"], 9)
            self.assertIn("Zweites Spiel", runs())
            game.cmd_load_game(second)
            self.assertEqual((game.world.items["nodule"], sorted(game.scripts())), (0, ["extra.py", "main.py"]))
            game.cmd_load_game("main")
            game.cmd_reset_game(second, scripts=True)
            self.assertEqual(os.listdir(os.path.join(server.run_folder(second), "scripts")), ["main.py"])
            for wrong in ("..", "../x", "", None, "2020-01-01_00-00-00", "runs"):
                for command in (game.cmd_load_game, game.cmd_delete_game):
                    with self.subTest(wrong), self.assertRaises(server.UserError):
                        command(wrong)
            # Ein anderes Programm hält etwas offen: nichts geht verloren
            real = os.rename

            def busy(source, target):
                if source.endswith("scripts"):
                    raise PermissionError
                real(source, target)
            with unittest.mock.patch("os.rename", busy), self.assertRaises(server.UserError):
                game.cmd_delete_game("main")
            self.assertEqual((game.run, game.scripts()["main.py"]), ("main", "print('eins')"))
            self.assertTrue(os.path.exists(game.save_file))
            # Beschädigte und neuere Spielstände
            game.cmd_new_game()
            third = game.run
            self.assertEqual(game.name, "Spiel 2")
            game.cmd_load_game("main")
            path = os.path.join(server.run_folder(third), "save.json")
            with open(path, encoding="utf-8") as f:
                good = json.load(f)
            with open(path, "w", encoding="utf-8") as f:
                json.dump({**good, "version": 99}, f)
            self.assertEqual(runs()["Spiel 2"]["state"], "newer")
            with self.assertRaises(server.UserError):
                game.cmd_load_game(third)
            self.assertEqual((game.run, game.world.items["nodule"]), ("main", 5))
            with open(path, "w", encoding="utf-8") as f:
                f.write("{kaputt")
            self.assertIn("damaged", [r["state"] for r in runs().values()])
            game.cmd_delete_game(third)
            # Eine neue Version sichert jeden Spielstand, sobald sie ihn öffnet
            with unittest.mock.patch.object(desktop, "VERSION", "9.0.0"):
                game = server.Game()
                game.cmd_load_game(second)
                self.assertEqual(len(os.listdir(os.path.join(server.run_folder(second), "backups"))), 1)
            # Löschen: der laufende, dann der letzte
            game.write_script("main.py", "while True:\n    wait(1)")
            game.cmd_run("main.py")
            game.cmd_delete_game(second)
            self.assertFalse(os.path.exists(server.run_folder(second)))
            self.assertEqual((game.run, game.world.items["nodule"], game.running), ("main", 5, False))
            game.cmd_delete_game("main")
            self.assertEqual(list(runs()), ["Spiel 1"])
            self.assertEqual((game.world.items["nodule"], game.scripts()), (0, {"main.py": docs.FIRST_SCRIPT}))
            self.assertEqual(server.Game().run, game.run)
            self.assertEqual([n for n in os.listdir(os.path.join(folder, "runs"))], [game.run])

    def test_resources_appear_when_needed(self):
        from game import server
        world, game = World(), server.Game
        known = lambda: game._known(SimpleNamespace(world=world), World())  # noqa: E731
        self.assertEqual(known(), ["nodule"])
        world.levels["drills"] = 1
        self.assertEqual(known(), ["nodule", "ore"])
        world.total["relic"] = 1   # schon einmal gehabt, etwa als Belohnung
        self.assertEqual(known(), ["nodule", "ore", "relic"])
        # Was einmal da ist, verschwindet im ganzen Spiel nie wieder, auch nicht bei 0. Am Ende sind es alle zwölf
        from game import developer
        before = set()
        for mission in missions.MISSIONS:
            world = developer.jump(World(), mission.key)
            world.items = dict.fromkeys(world.items, 0)
            now = set(known())
            self.assertLessEqual(before, now, mission.key)
            before = now
        self.assertEqual(before, set(World().items))

    def test_feedback(self):
        from game import desktop, server
        details = self.call("feedback", kind="idea", text="", preview=True, graphics="high:1")[1]["details"]
        self.assertIn(desktop.VERSION, details)
        for private in (os.path.expanduser("~"), os.path.basename(os.path.expanduser("~"))):
            self.assertNotIn(private.lower(), details.lower())
        self.assertEqual(self.call("feedback", kind="idea", text="  ")[0], 400)
        ours, sent = urllib.request.urlopen, []

        def answer(result):   # nur das Formular nachstellen, nicht die Verbindung zum Spiel
            def urlopen(request, data=None, **options):
                if request != desktop.FEEDBACK:
                    return ours(request, data, **options)
                if isinstance(result, Exception):
                    raise result
                sent.append(urllib.parse.parse_qs(data.decode()))
                reply = unittest.mock.MagicMock()
                reply.__enter__.return_value.url, reply.__enter__.return_value.read.return_value = result
                return reply
            return unittest.mock.patch("urllib.request.urlopen", urlopen)
        page, closed = b"... FB_PUBLIC_LOAD_DATA_ = ...", desktop.FEEDBACK.replace("formResponse", "closedform")
        for result, expected in ((OSError(), False), (urllib.error.HTTPError("x", 400, "", None, None), False), ((closed, page), False),
                                 ((desktop.FEEDBACK, b"Seite gibt es nicht"), False), ((desktop.FEEDBACK, page), True)):
            with answer(result):
                reply = self.call("feedback", kind="bug", text="Größe & ü?\n" + "ä" * 3900)[1]
            self.assertEqual(reply["sent"], expected, result)
        kind, text, extra = (sent[-1][desktop.FEEDBACK_FIELDS[name]][0] for name in ("kind", "text", "details"))
        self.assertEqual((kind, text), ("Fehler", "Größe & ü?\n" + "ä" * 3900))
        self.assertIn(desktop.VERSION, extra)
        with answer((desktop.FEEDBACK, page)):
            self.call("feedback", kind="idea", text="ohne Angaben", extra=False)
        self.assertNotIn(desktop.FEEDBACK_FIELDS["details"], sent[-1])
        # Das Programm geht nur auf Wunsch mit, und die Vorschau zeigt genau, was gesendet wird
        self.call("save_script", name="main.py", content="print('mein Programm')\n")
        self.assertNotIn("mein Programm", details)
        preview = self.call("feedback", kind="bug", text="", preview=True, extra=False, script="main.py")[1]["details"]
        self.assertIn("mein Programm", preview)
        self.assertNotIn(desktop.VERSION, preview)
        with answer((desktop.FEEDBACK, page)):
            self.call("feedback", kind="bug", text="mit Programm", extra=False, script="main.py")
        self.assertEqual(sent[-1][desktop.FEEDBACK_FIELDS["details"]][0], preview)
        self.assertEqual(self.call("feedback", kind="bug", text="x", preview=True, script="../save.json")[0], 400)
        with open(os.path.join(server.DATA, "feedback", sorted(os.listdir(os.path.join(server.DATA, "feedback")))[0]),
                  encoding="utf-8") as f:
            self.assertIn("ä" * 3900, f.read())

    def test_crash_report_needs_a_yes(self):
        from game import crash, desktop, server
        crash._path = os.path.join(server.DATA, "crash.json")
        self.addCleanup(setattr, crash, "_path", None)
        self.call("page_error", text="TypeError: x is undefined")
        game, sent = server.Handler.game, []
        send = lambda sort, text, details: sent.append((sort, text, details)) or len(sent) > 1   # noqa: E731  das erste Mal ohne Internet
        self.assertIsNone(self.call("init")[1]["crashed"])   # gefragt wird erst beim nächsten Start
        with unittest.mock.patch.object(server.Game, "_send", staticmethod(send)):
            game.crashed = crash.pending()
            shown = self.call("init")[1]["crashed"]
            self.assertIn("x is undefined", shown)
            self.assertFalse(self.call("crash_report", send=True, text="Beim Kaufen")[1]["sent"])
            self.assertIsNotNone(crash.pending())            # nicht angekommen: später noch einmal
            self.assertTrue(self.call("crash_report", send=True, text="Beim Kaufen")[1]["sent"])
            self.assertEqual(sent[-1][2], shown)             # gesendet wird genau das Gezeigte
            self.assertIn("Beim Kaufen", sent[-1][1])
            self.assertIsNone(crash.pending())
            self.assertFalse(self.call("crash_report", send=True)[1]["sent"])   # nichts mehr da
            crash.note("Python", "noch einer")
            game.crashed = crash.pending()
            self.assertFalse(self.call("crash_report", send=False, text="x")[1]["sent"])
            self.assertIsNone(crash.pending())
            self.assertEqual(len(sent), 2)

    def test_language_can_be_changed(self):
        from game import server
        self.assertEqual(self.call("set_language", language="en")[0], 200)
        data = self.call("init")[1]
        self.assertEqual((data["lang"], data["language"]), ("en", "en"))
        self.assertEqual(data["items"][0]["name"], "Nodules")
        self.assertEqual(server.load_settings()["language"], "en")
        self.assertEqual(self.call("set_language", language="xx")[0], 400)
        self.call("set_language", language="de")
        self.assertEqual(self.call("init")[1]["items"][0]["name"], "Knollen")

    def test_run_and_snapshot(self):
        self.call("save_script", name="main.py", content="collect()\nprint('hi')\n1 / 0")
        self.assertEqual(self.call("run", name="main.py")[0], 200)
        self.game.session.thread.join(10)
        state = self.game.snapshot()
        self.assertEqual(state["log"], [("out", "hi")])
        self.assertEqual(state["items"]["nodule"], 1 + missions.REWARDS["first_run"]["nodule"])
        error = self.game.snapshot()["error"]
        self.assertEqual((error["type"], error["line"]), ("ZeroDivisionError", 3))
        json.dumps(state)
        self.assertEqual(self.call("unlock", key="drive")[1], {"done": False})
        self.call("reset_game")
        self.assertEqual(self.game.snapshot()["items"]["nodule"], 0)

    def test_snapshot_knows_the_yard(self):
        """Rund ums Feld steht, was man gekauft und gesammelt hat (web/js/traces.js). Was noch bei null ist, wird nicht mitgeschickt."""
        world = self.game.world
        self.assertEqual(self.game.snapshot()["yard"], {"levels": dict(world.levels), "total": {}})
        world.total["ore"] = 12.4
        yard = self.game.snapshot()["yard"]
        self.assertEqual(yard["total"], {"ore": 12})
        json.dumps(yard)



class UpdateTests(unittest.TestCase):
    """Nachgestellter Update-Server mit eigenem, kleinem Schlüssel."""
    P, Q = 2 ** 521 - 1, 2 ** 607 - 1   # bekannte Primzahlen, nur zum Testen

    def check(self, version="9.0.0", setup=b"MZ neues Setup", signed=None, served=None, installed=True):
        from game import desktop, update
        key = self.P * self.Q
        size, digest = len(setup), hashlib.sha256(setup).hexdigest()
        data = update.message(signed or version, size, digest)
        length = (key.bit_length() + 7) // 8
        ending = update.SHA256_PREFIX + hashlib.sha256(data).digest()
        block = b"\0\1" + b"\xff" * (length - len(ending) - 3) + b"\0" + ending
        private = pow(update.EXPONENT, -1, (self.P - 1) * (self.Q - 1))
        signature = pow(int.from_bytes(block, "big"), private, key).to_bytes(length, "big").hex()
        files = {"/update.json": json.dumps({"version": version, "file": "Neu-Setup.exe", "size": size,
                                             "sha256": digest, "signature": signature}).encode(),
                 "/Neu-Setup.exe": setup if served is None else served}

        class Files(http.server.BaseHTTPRequestHandler):
            def do_GET(self):
                self.send_response(200)
                self.end_headers()
                self.wfile.write(files[self.path])

            def log_message(self, *args):
                pass
        web = http.server.HTTPServer(("127.0.0.1", 0), Files)
        threading.Thread(target=web.serve_forever, daemon=True).start()
        try:
            with (tempfile.TemporaryDirectory() as folder, unittest.mock.patch.object(update, "KEY", key),
                  unittest.mock.patch.object(desktop, "FROZEN", True),
                  unittest.mock.patch.object(desktop, "installed", lambda: installed),
                  unittest.mock.patch.dict(os.environ, WHILE_SUBMERGED_UPDATES=f"http://127.0.0.1:{web.server_port}"),
                  unittest.mock.patch.object(desktop, "start_setup") as start):
                updater = update.Updater(folder)
                updater.start()
                updater._thread.join(10)
                found = updater.found
                updater.install()
                if found:
                    updater.stop()
                    updater.install()
                return found, start.call_count
        finally:
            web.shutdown()
            web.server_close()

    def test_update_is_installed(self):
        self.assertEqual(self.check(), ({"version": "9.0.0", "auto": True}, 1))

    def test_zip_only_shows_a_note(self):
        self.assertEqual(self.check(installed=False), ({"version": "9.0.0", "auto": False}, 0))

    def test_everything_else_is_refused(self):
        self.assertEqual(self.check(version="0.9.0"), (None, 0))
        self.assertEqual(self.check(signed="0.9.0"), (None, 0))            # altes Setup als neu ausgegeben
        self.assertEqual(self.check(served=b"MZ boeses Setup"), (None, 0))
        self.assertEqual(self.check(served=b"MZ"), (None, 0))              # abgebrochen
        self.assertEqual(self.check(served=b"x" * 10 ** 6), (None, 0))


class GraphicsTest(unittest.TestCase):
    def test_quality_settles_and_time_is_counted(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("braucht Node.js")
        for name in ("governor.mjs", "played.mjs"):
            result = subprocess.run([node, os.path.join(ROOT, "tests", name)], capture_output=True, text=True, timeout=60)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)


class MasterFarmTest(CodeCase):
    def test_farm_runs_on_a_maximised_save(self):
        sys.path.insert(0, os.path.join(ROOT, "extras"))
        from maximieren import maximise
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
            os.mkdir(os.path.join(folder, "scripts"))
            with open(os.path.join(folder, "scripts", "main.py"), "w", encoding="utf-8") as f:
                f.write("collect()")
            with open(os.path.join(folder, "save.json"), "w", encoding="utf-8") as f:
                json.dump(World(seed=1).to_dict(), f)
            backup = maximise(folder)
            self.assertTrue(os.path.exists(os.path.join(backup, "scripts", "main.py")))
            with open(os.path.join(folder, "scripts", "mein_code.py"), encoding="utf-8") as f:
                self.assertEqual(f.read(), "collect()")
            with open(os.path.join(folder, "save.json"), encoding="utf-8") as f:
                world = World.from_dict(json.load(f))
            with open(os.path.join(folder, "scripts", "main.py"), encoding="utf-8") as f:
                farm = f.read()
        self.assertTrue(all(world.upgrade_cost(key) is None for key in B.UPGRADES if key != "outer_field"))
        self.assertEqual(world.mission, len(missions.MISSIONS))
        before = dict(world.total)
        session, _ = self.run_code(farm, world, max_time=world.time + 150, timeout=120)
        self.assertIsNone(session.error)
        for item in ("nodule", "ore", "crystal", "coin", "module"):
            self.assertGreater(world.total[item], before[item], item)


class PlaythroughTest(CodeCase):
    def test_bot_finishes_the_game(self):
        with open(os.path.join(ROOT, "tests", "solution_bot.py"), encoding="utf-8") as f:
            bot = f.read()
        world = World(seed=3)
        session, out = self.run_code(bot, world, max_time=24 * 3600, timeout=600)
        print("\n" + "\n".join(out))
        print({k: round(v) for k, v in world.total.items()}, world.items)
        self.assertIsNone(session.error)
        self.assertIsNotNone(world.station_at, "Spiel nicht geschafft")
        # Kapitel 2 darf das erste Kapitel nicht in die Länge ziehen
        self.assertLess(world.won_at / 60, 58)
        self.assertEqual([m.key for m in missions.MISSIONS if m.upgrade and not m.done(world, None)], [])

class OrderTests(CodeCase):
    """Jede Upgrade-Stufe ist an einer festen Stelle dran (#317)."""

    def world(self, key, **levels):
        world = World(1)
        world.ordered, world.mission = True, [m.key for m in missions.MISSIONS].index(key)
        world.levels.update(levels)
        world.items.update(dict.fromkeys(world.items, 10 ** 6))
        return world

    def test_every_level_is_asked_for_once_and_in_order(self):
        for key, (_, _, _, costs, needs) in B.UPGRADES.items():
            if key in orders.LATE:
                continue
            places = [orders.OPENS[key, level + 1] for level in range(len(costs))]
            self.assertEqual(places, sorted(places), key)
            for need in needs:
                self.assertLessEqual(orders.OPENS[need, 1], places[0], key)
        self.assertEqual(len([step for steps in orders.HERE.values() for step in steps]), len({step for steps in orders.HERE.values() for step in steps}))
        self.assertFalse([key for key in orders.HERE if key not in {m.key for m in missions.MISSIONS}])

    def test_solutions_never_buy_what_is_still_locked(self):
        codes = {u[0]: key for key, u in B.UPGRADES.items()}
        for number, mission in enumerate(missions.MISSIONS):
            bought = re.findall(r"get_level\(Upgrade\.(\w+)\) < (\d+)", mission.solution)
            if "for upgrade, level in PLAN" in mission.solution:
                bought += re.findall(r"^    \(Upgrade\.(\w+), (\d+)\)", mission.solution, re.M)
            for name, level in bought:
                self.assertLessEqual(orders.OPENS[codes[name], int(level)], number, (mission.key, name, level))

    def test_levels_open_with_their_mission(self):
        world = self.world("column", drive=1, drills=1, speed=1, size=2, nodules=1)
        self.assertFalse(world.unlock("speed"))
        self.assertIn(f"Mission {orders.OPENS['speed', 2] + 1}", orders.later(world, "speed"))
        self.assertEqual(orders.waiting(world), [])
        world = self.world("limit", drive=1, drills=1, speed=1, size=2)
        self.assertEqual(orders.waiting(world), [["nodules", 1], ["speed", 2]])
        self.assertTrue(world.unlock("speed") and world.unlock("speed"))
        self.assertFalse(world.unlock("speed"))
        self.assertEqual(world.levels["speed"], 3)

    def test_everything_is_open_at_the_end_and_old_levels_stay(self):
        world = self.world("limit", drive=1, speed=7)
        self.assertEqual(world.levels["speed"], 7)
        self.assertFalse(world.unlock("speed"))
        world.mission = len(missions.MISSIONS)
        self.assertEqual(orders.waiting(world), [])
        self.assertTrue(world.unlock("speed"))
        world = self.world("first_run")
        world.ordered = False   # wer schon programmieren kann
        self.assertTrue(world.unlock("drive"))


class WayTests(CodeCase):
    """Jeder richtige Weg zählt (#312), und feste Wege gehen von überall (#313)."""
    COLUMN = "    collect()\n    while move(North):\n        collect()\n    while move(South):\n        collect()\n"

    def examine(self, key, code):
        mission = practice.by_key(key)
        self.assertEqual(mission.missing(missions.analyse({"main.py": code})), [], code)
        return trials.attempt(mission, {"main.py": code}, "main.py")

    def test_every_path_through_the_whole_area_counts(self):
        up, down = "def up():\n    while move(North):\n        collect()\n", "def down():\n    while move(South):\n        collect()\n"
        for code in (
                "while True:\n    while move(North):\n        collect()\n    move(East)\n    while move(South):\n        collect()\n    if not move(East):\n        while move(West):\n            collect()",
                up + down + "while True:\n    up()\n    move(East)\n    down()\n    if not move(East):\n        while move(West):\n            pass",
                "side = East\nwhile True:\n" + self.COLUMN + "    if not move(side):\n        if side == East:\n            side = West\n        else:\n            side = East\n        move(side)",
                "while True:\n    collect()\n    while move(East):\n        collect()\n    while move(West):\n        collect()\n    if not move(North):\n        while move(South):\n            pass"):
            self.assertIsNone(self.examine("tour", code), code)

    def test_it_says_what_is_missing_in_the_area(self):
        self.assertIn("bleibt sie am Rand hängen", self.examine("tour", "while True:\n" + self.COLUMN + "    move(East)"))
        self.assertIn("in Spalte 2", self.examine("tour", "while True:\n" + self.COLUMN))

    def test_a_loop_is_fine_for_a_short_path(self):
        self.assertIsNone(self.examine("path", "for i in range(2):\n    move(North)\n    collect()\nmove(East)\ncollect()"))

    def test_fixed_paths_start_at_their_place(self):
        for key, place in orders.missions.PLACES.items():
            mission, world = practice.by_key(key), World(1)
            world.drones[0].x, world.drones[0].y = 1, world.size - 1
            mission.begin(world)
            self.assertEqual((world.drones[0].x, world.drones[0].y), tuple(n % world.size for n in place), key)
            self.assertIn("startet dabei immer", mission.to_dict()["text"])
        world.drones[0].x = 2
        practice.by_key("at_edge").begin(world)
        self.assertEqual(world.drones[0].x, 2)


class OtherWaysTests(CodeCase):
    """Pflicht ist ein Baustein nur dort, wo er neu ist. Danach zählt jeder richtige Weg, und nur der."""
    # Alle richtig, aber ohne mindestens einen Baustein der Lösung
    RIGHT = {
        "otherwise": "if can_collect():\n    collect()\nelse:\n    print('nix')",
        "keep_asking": 'while True:\n    while not can_collect():\n        wait(1)\n    collect()',
        "fix_name": 'print(count(Item.NODULE) + 5)',
        "check_build": "ok = build(Thing.DRILL)\nif ok:\n    print('ja')\nif not ok:\n    print('nein')",
        "compare": "n = count(Item.NODULE)\nif n > 20:\n    print('reicht')\nif n <= 20:\n    print('zu wenig')",
        "both": 'while can_collect() and count(Item.NODULE) < 500:\n    collect()',
        "either": "n = count(Item.NODULE)\no = count(Item.ORE)\nif not (n >= 20) or not (o >= 20):\n    print('Alarm')",
        "wait_until": 'collect()\nbuild(Thing.DRILL)\nwhile not measure() > 80:\n    wait(0.5)\ncollect()',
        "column": 'def spalte():\n    for i in range(get_size() - 1):\n        collect()\n        move(North)\n    for i in range(get_size() - 1):\n        collect()\n        move(South)\nspalte()',
        "at_edge": 'if not move(East):\n    for i in range(get_size()):\n        move(West)',
        "limit": 'while not get_level(Upgrade.SPEED) >= 3:\n    unlock(Upgrade.SPEED)',
        "stop_when": "for i in range(100000):\n    collect()\n    if count(Item.NODULE) > 100:\n        break\nprint('Fertig')",
        "look": "if look() == Thing.DRILL:\n    print('Bohrer')\nif not look() == Thing.DRILL:\n    print('nichts')",
        "crystal_column": 'for i in range(get_size()):\n    collect()\n    build(Thing.CRYSTAL)\n    while measure() != 1:\n        tune()\n    if i < get_size() - 1:\n        move(North)\nwait(8)\ncollect()',
        "way_back": 'for i in range(get_size()):\n    if move(South):\n        pass',
        "count_from": 'n = 0\nfor i in range(1, 6):\n    n = n + 1\n    print(n)',
        "fix_range": 'for number in range(2, 21, 2):\n    print(number)',
        "tally_up": 'n = 0\nfor i in range(10):\n    while can_collect():\n        collect()\n        n += 1\n        break\n    wait(1)\nprint(n)',
        "go_east": 'for i in range(2 - get_x()):\n    move(East)',
        "all_tiles": 'while move(South):\n    pass\nwhile move(West):\n    pass\nfor x in range(get_size()):\n    for y in range(get_size()):\n        collect()\n        move(North)\n    while move(South):\n        collect()\n    move(East)',
        "every_second": 'for i in range(5):\n    print(i * 2 + i % 1)',
        "skip": 'n = -1\nwhile n < 9:\n    n = n + 1\n    if n in (0, 3, 6, 9):\n        continue\n    print(n)',
        "clear": 'def frei():\n    if collect():\n        return\n    remove()\nfrei()',
        "choose": "n = count(Item.NODULE)\nif n < 100:\n    print('Knollen')\nelif count(Item.ORE) < 100:\n    print('Erz')\nif n >= 100 and count(Item.ORE) >= 100:\n    print('Kristalle')",
        "numbers": 'print(sum([3, 4, 5]), max([3, 4, 5]))',
        "puzzle": "s = receive()\nanswers = {'sum': sum, 'max': max, 'reverse': lambda d: d[::-1]}\nsend(answers[s[0]](s[1]))",
        "warmer": "a = sonar()\nmove(North)\nif a - sonar() > 0:\n    print('warm')\nelse:\n    print('kalt')",
        "cost": 'kosten = get_cost(Upgrade.FLEET)\nprint(list(kosten.items()))\nfor item in kosten:\n    print(item, kosten[item])',
        "supply": 'def hole(item, menge):\n    for i in range(100000):\n        if count(item) >= menge:\n            return\n        collect()\nhole(Item.NODULE, 30)',
        "countdown": 'def runter(n):\n    print(n)\n    if n == 0:\n        return\n    runter(n - 1)\nrunter(5)',
        "outside": 'n = 0\ndef ernte():\n    global n\n    collect()\n    n = n + 1\nernte()\nernte()\nernte()\nprint(n)',
        "sorting": 'a = sonar()\nmove(East)\nb = sonar()\nmove(East)\nc = sonar()\nprint(sorted((a, b, c)))',
        "each_letter": "kurs = {'n': North, 'e': East}\nfor b in 'nnee':\n    move(kurs[b])",
        "split": "kurs = {'north': North, 'east': East}\nfor wort in 'north,east,north'.split(','):\n    move(kurs[wort])",
        "is_prime": 'def is_prime(n):\n    for i in range(2, n):\n        if n // i * i == n:\n            return False\n    return True\nprint(is_prime(7))',
        "sell": 'while True:\n    while not get_price(Item.ORE) > 0.01:\n        wait(1)\n    sell(Item.ORE, 1000)\n    wait(1)',
        "ask_name": "print('Hallo', input('Name? '))",
        "guess": "import random\nz = random.randint(1, 20)\nwhile True:\n    n = int(input('? '))\n    if n == z:\n        print('Treffer')\n        break\n    print('zu klein' if n < z else 'zu gross')",
        "write_file": "with open('log.txt', 'w') as f:\n    f.write('Tag 1: ' + str(look()))",
        "read_file": "f = open('log.txt')\nprint(f.read())\nf.close()",
        "recipe": 'r = get_recipe(Item.ENGINE)\nfor item in r:\n    print(item, r[item])\nfor item, n in r.items():\n    pass',
    }
    # So hatten es die Bausteine früher allein verhindert, jetzt muss es der Probelauf merken
    WRONG = {
        "keep_asking": ['while True:\n    if can_collect():\n        collect()\n        wait(1)', 'while True:\n    if can_collect():\n        collect()\n    wait(1)'],
        "check_build": ["if build(Thing.DRILL):\n    print('OK')\nprint('Nope')"],
        "compare": ["if count(Item.NODULE) > 20:\n    print('OK')\nprint('Nope')"],
        "choose": ["if count(Item.NODULE) < 100:\n    print('Knollen')\nelif count(Item.ORE) < 100:\n    print('Erz')\nprint('Kristalle')"],
        "stop_early": ['def suche(hin, her):\n    vorher = sonar()\n    while move(hin):\n        move(her)\n        return\n        vorher = sonar()\n\nsuche(North, South)'],
        "move": ['for i in range(20):\n    collect()\n    move(North)\n    collect()\n    move(North)\n    collect()\n    move(South)\n    collect()\n    move(South)'],
        "outside": ['n = 0\n\ndef ernte():\n    global n\n    collect()\n    n = n + 2\n\nfor i in range(3):\n    ernte()\nprint(n)'],
        "countdown": ['def runter(n):\n    if n == 0:\n        return\n    print(n)\n    runter(n - 1)\n\nrunter(5)'],
        "sell": ['while True:\n    while get_price(Item.ORE) > 0.01:\n        wait(1)\n    sell(Item.ORE, 1000)\n    wait(1)'],
    }
    PARTS = ("part_get", "part_cipher", "part_answers", "part_relics", "part_pearls", "part_coins", "part_make")

    @staticmethod
    def judge(key, code):
        mission = next(m for m in missions.MISSIONS if m.key == key)
        files = {"main.py": code, **dict(mission.files)}
        return mission, missions.analyse(files), mission.missing(missions.analyse(files)) or trials.attempt(mission, files, "main.py")

    def test_every_right_way_counts(self):
        for key, code in self.RIGHT.items():
            with self.subTest(key):
                self.assertFalse(self.judge(key, code)[2])

    def test_wrong_programs_are_still_refused(self):
        for key, codes in self.WRONG.items():
            for code in codes:
                with self.subTest(key, code=code):
                    self.assertTrue(self.judge(key, code)[2])

    def test_big_programs_without_elif(self):
        for key in self.PARTS:
            solution = next(m for m in missions.MISSIONS if m.key == key).solution
            with self.subTest(key):
                mission, code, verdict = self.judge(key, solution.replace("elif ", "if "))
                self.assertNotIn("elif", code.forms)
                self.assertFalse(verdict)
                self.assertIn("elif", missions.shorter(mission, code))
                self.assertIsNone(missions.shorter(mission, missions.analyse({"main.py": solution})))

    def test_each_block_is_asked_for_where_it_is_new(self):
        known = set()
        for mission in missions.MISSIONS:
            with self.subTest(mission.key):
                self.assertLessEqual(set(mission.forms) - known - missions.LOOSE, set(mission.insist))
                self.assertLessEqual(set(mission.insist), set(mission.forms))
            known |= set(mission.forms)
        by_key = {m.key: m for m in missions.MISSIONS}
        self.assertIn("add", by_key["tally_up"].insist)
        self.assertIn("elif", by_key["choose"].insist)
        self.assertNotIn("add", by_key["outside"].insist)
        for key in missions.ASKED:
            self.assertLessEqual(set(missions.ASKED[key]), set(by_key[key].forms))

    def test_the_card_names_what_the_mission_is_about(self):
        mission = next(m for m in missions.MISSIONS if m.key == "skip")
        code = "for n in range(10):\n    if n % 3 != 0:\n        print(n)"
        self.assertIn("continue", coach.only_lacks(mission, missions.analyse({"main.py": code})))
        self.assertIsNone(coach.only_lacks(mission, missions.analyse({"main.py": mission.solution})))
        self.assertIsNone(coach.only_lacks(mission, missions.analyse({"main.py": "x = 1"})))   # da fehlt noch viel mehr


class SceneryPack(unittest.TestCase):
    """Das Bildpaket für „Tiefsee“ lädt sich nur auf Wunsch, und nur genau das richtige wird ausgepackt."""

    def load(self, change=lambda data: data, files=(("models.json", b"{}"), ("0-color.webp", b"bild")), free=None, server=True):
        import tarfile
        from game import scenery
        raw = io.BytesIO()
        with tarfile.open(fileobj=raw, mode="w:xz") as pack:
            for name, body in files:
                entry = tarfile.TarInfo(name)
                entry.size = len(body)
                pack.addfile(entry, io.BytesIO(body))
        data = raw.getvalue()

        class Files(http.server.BaseHTTPRequestHandler):
            def do_GET(self):
                self.send_response(200)
                self.end_headers()
                self.wfile.write(change(data))

            def log_message(self, *args):
                pass
        web = http.server.HTTPServer(("127.0.0.1", 0), Files)
        threading.Thread(target=web.serve_forever, daemon=True).start()
        with tempfile.TemporaryDirectory() as folder, contextlib.ExitStack() as patches:
            for name, value in {"NAME": "pack.tar.xz", "SIZE": len(data), "SHA256": hashlib.sha256(data).hexdigest()}.items():
                patches.enter_context(unittest.mock.patch.object(scenery, name, value))
            if free is not None:
                patches.enter_context(unittest.mock.patch.object(scenery.shutil, "disk_usage", lambda path: SimpleNamespace(free=free)))
            patches.enter_context(unittest.mock.patch.dict(os.environ, WHILE_SUBMERGED_SCENERY=f"http://127.0.0.1:{web.server_port}"))
            if not server:
                web.shutdown()
                web.server_close()
            pack = scenery.Scenery(folder)
            pack.built = os.path.join(folder, "none")   # auf dem Rechner des Entwicklers liegt das Paket schon im Projekt
            pack.ready = pack.stored = False
            os.makedirs(os.path.join(pack.root, "old"))
            pack.start()
            pack._thread.join(20)
            found = pack.find("0-color.webp")
            body = None
            if found:
                with open(found, "rb") as f:
                    body = f.read()
            result = pack.state(), body, sorted(os.listdir(folder)), sorted(os.listdir(pack.root)), pack.find("../secret"), pack.find("missing.bin")
            if pack.ready:
                self.assertTrue(scenery.Scenery(folder).ready)   # auch beim nächsten Start
                pack.remove()
                self.assertFalse(pack.ready or os.path.exists(pack.root))
            if server:
                web.shutdown()
                web.server_close()
            return result

    def test_download(self):
        state, body, _, inside, outside, missing = self.load()
        self.assertEqual((state["ready"], state["stored"], state["share"], state["problem"], body, outside, missing), (True, True, None, "", b"bild", None, None))
        self.assertEqual(len(inside), 1)   # das alte Paket ist weg

    def test_wrong_pack_is_refused(self):
        for change in (lambda d: d[:-1] + b"x", lambda d: d + b"x", lambda d: d[:50]):
            state, body, *_ = self.load(change)
            self.assertEqual((state["ready"], state["problem"], body), (False, "broken", None))

    def test_no_file_leaves_the_folder(self):
        state, _, outside, inside, *_ = self.load(files=(("models.json", b"{}"), ("../evil.txt", b"x"), ("sub/evil.txt", b"x")))
        self.assertTrue(state["ready"])
        self.assertEqual((outside, len(inside)), (["ultra"], 1))

    def test_no_room_and_no_internet(self):
        self.assertEqual(self.load(free=10)[0]["problem"], "space")
        self.assertEqual(self.load(server=False)[0]["problem"], "offline")


if __name__ == "__main__":
    # Hängt ein Test, steht nach TESTS_LIMIT Sekunden im Protokoll, wo, statt dass der Lauf still weiterwartet
    if os.environ.get("TESTS_LIMIT"):
        import faulthandler
        faulthandler.dump_traceback_later(int(os.environ["TESTS_LIMIT"]), exit=True)
    unittest.main(verbosity=2 if os.environ.get("TESTS_LIMIT") else 1)
