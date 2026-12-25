"""Hilfsprogramm der Klick-Tests.

server.py save ORDNER SPRACHE [NUMMER]   legt einen Spielstand an, der vor dieser Mission steht (0 = erste)
server.py run TEMPO                      startet das Spiel ohne Fenster, die Zeit darin läuft TEMPO-mal so schnell
"""
import json
import os
import sys
import threading
import time

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path[:0] = [ROOT, os.path.join(ROOT, "tests")]
sys.dont_write_bytecode = True


def save(folder, lang, number=None):
    from game import desktop
    with open(os.path.join(folder, "settings.json"), "w", encoding="utf-8") as f:
        json.dump({"language": lang, "updates": False}, f)
    if number is None:
        return
    import test_game
    from game import missions
    if not number.isdigit():   # Schlüssel einer Mission
        number = [m.key for m in missions.MISSIONS].index(number)
    world = [w for _, w in test_game.MissionTests().worlds()][int(number)]
    world.mission = int(number)
    os.makedirs(os.path.join(folder, "scripts"), exist_ok=True)
    with open(os.path.join(folder, "save.json"), "w", encoding="utf-8") as f:
        # SAVED_BY: als hätte eine ältere Version zuletzt gespielt, dann zeigt das Spiel „Das ist neu“
        json.dump({"app": os.environ.get("SAVED_BY", desktop.VERSION), "name": "Test", **world.to_dict()}, f)
    with open(os.path.join(folder, "scripts", "main.py"), "w", encoding="utf-8") as f:
        f.write("# leer\n")


def run(speed):
    from game import engine, missions, server, solutions
    speed = float(speed)

    pace = [speed, 0.0, 0.0]   # Tempo, seit wann es gilt, und wie spät es da im Spiel war

    def clock():
        return pace[2] + (time.perf_counter() - pace[1]) * pace[0]

    class Time:
        perf_counter = staticmethod(clock)

        def __getattr__(self, name):
            return getattr(time, name)

    class FastEvent(threading.Event):
        def wait(self, timeout=None):
            return super().wait(None if timeout is None else timeout / pace[0])

    class Threads:
        Event = FastEvent

        def __getattr__(self, name):
            return getattr(threading, name)

    def grant(game, keys):
        """Schenkt Rohstoffe, damit niemand stundenlang für ein Upgrade sammeln muss."""
        with game.lock:
            for key in keys:
                game.world.items[key] = game.world.total[key] = 5 * 10**6

    def change(game, value):
        """Ändert das Tempo mittendrin, die Uhr springt dabei nicht. Für Filme in Zeitlupe, siehe stage.mjs."""
        with game.lock:
            pace[:] = float(value), time.perf_counter(), clock()

    def peek(game):
        """Verrät dem Test, wo das Spiel steht und wie die Lösung lautet."""
        world = game.world
        m = missions.MISSIONS[world.mission] if world.mission < len(missions.MISSIONS) else None
        return {"mission": world.mission, "count": len(missions.MISSIONS), "key": m and m.key, "time": world.time, "start": game.farm.session.number if game.farm.session else 0, "upgrade": m and m.upgrade,
                "practice": bool(m and m.bench is not None), "solution": m and solutions.spoken(m.key, m.solution), "files": m and m.files,
                "goals": m.goals(world) if m else [], "running": game.running}

    # Für all_missions.mjs: was eine Mission wirklich ins Lager legt, und ein Abdruck der Farm
    paid, learned = [], server.World.learned

    def learn(world, key):
        before = dict(world.items)
        learned(world, key)
        paid.append([key, {k: v - before[k] for k, v in world.items.items() if v != before[k]}])

    def farm(game, starter=None):
        world = game.world
        with game.lock:
            return {"items": dict(world.items), "levels": dict(world.levels), "mission": world.mission, "time": world.time, "paid": list(paid),
                    "cells": [[c.to_list() for c in row] for row in world.cells], "drone": [world.drones[0].x, world.drones[0].y],
                    "starter": missions.MISSIONS[starter].starter if starter is not None else None, "scripts": {k: v for k, v in game.scripts().items() if not k.startswith("practice_")}}

    def answers(game):
        from game import projects, riddles
        return {"riddles": {r.key: [r.kind, r.solution] for r in riddles.RIDDLES}, "projects": {p.key: solutions.spoken(p.key, p.solution) for p in projects.PROJECTS}}

    def poke(game, code):
        """Stellt für self/feats.mjs den Spielstand kurz vor einen Erfolg. code: Python mit world, out ist die Antwort."""
        import datetime
        from game import balance, feats, freeplay
        with game.lock:
            scope = {"game": game, "world": game.world, "missions": missions, "B": balance, "feats": feats, "freeplay": freeplay, "today": datetime.date.today().toordinal()}
            exec(code, scope)
            return {"out": scope.get("out")}

    server.Game.cmd_poke = poke
    server.Game.cmd_answers = answers
    server.World.learned = learn
    server.Game.cmd_farm = farm
    engine.time, engine.threading = Time(), Threads()
    server.Game.cmd_grant, server.Game.cmd_peek, server.Game.cmd_pace = grant, peek, change
    server.main(window=False)


if __name__ == "__main__":
    command, *args = sys.argv[1:]
    del sys.argv[1:]
    {"save": save, "run": run}[command](*args)
