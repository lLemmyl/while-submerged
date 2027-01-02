"""Alle Tests auf einmal, für einen kräftigen Rechner: python tests/all.py [GLEICHZEITIG]

Ohne Zahl richtet sich die Menge nach dem Prozessor. Protokolle und Bilder liegen danach in tests/results/.
Der Test von Setup und Update ist dabei, wenn das Spiel auf diesem Rechner nicht installiert ist.
"""
import os
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.dirname(HERE), os.path.join(HERE, "clicks")]
RESULTS = os.path.join(HERE, "results")


def tasks():
    import unittest

    import test_game
    from game import missions
    python, clicks = [sys.executable, "-B", "-X", "utf8"], os.path.join(HERE, "clicks")
    names = {type(test).__name__ for suite in unittest.defaultTestLoader.loadTestsFromModule(test_game) for test in suite}
    for name in sorted(names):
        yield name, [*python, os.path.join(HERE, "test_game.py"), name]
    yield "governor", ["node", os.path.join(HERE, "governor.mjs")]
    yield "played", ["node", os.path.join(HERE, "played.mjs")]
    yield "shrink", ["node", os.path.join(HERE, "shrink.mjs")]
    yield "score", ["node", os.path.join(HERE, "score.mjs")]
    yield "indent", ["node", os.path.join(HERE, "indent.mjs")]
    yield "steer", ["node", os.path.join(HERE, "steer.mjs")]
    yield "say", ["node", os.path.join(HERE, "say.mjs")]
    for lang, size in (("de", "1400x850"), ("en", "960x600")):
        for first in range(0, len(missions.MISSIONS), 29):
            yield f"missions_{lang}_{first}", ["node", os.path.join(clicks, "missions.mjs"), lang, str(first), "29", size]
        for part in "1234":
            yield f"features_{lang}_{part}", ["node", os.path.join(clicks, "features.mjs"), lang, part]
        for part in "1234":
            yield f"hints_{lang}_{part}", ["node", os.path.join(clicks, "hints.mjs"), lang, part]
        for part in "12":
            yield f"layout_{lang}_{part}", ["node", os.path.join(clicks, "layout.mjs"), lang, part]
            yield f"learn_{lang}_{part}", ["node", os.path.join(clicks, "learn.mjs"), lang, part, size]
        yield f"progress_{lang}", ["node", os.path.join(clicks, "progress.mjs"), lang, size]
        yield f"riddles_{lang}", ["node", os.path.join(clicks, "riddles.mjs"), lang, size]
        yield f"projects_{lang}", ["node", os.path.join(clicks, "projects.mjs"), lang, size]
        yield f"scenery_{lang}", ["node", os.path.join(clicks, "scenery.mjs"), lang, size]
        yield f"crash_{lang}", ["node", os.path.join(clicks, "crash.mjs"), lang, size]
        yield f"topbar_{lang}", ["node", os.path.join(clicks, "topbar.mjs"), lang]
        yield f"moving_{lang}", ["node", os.path.join(clicks, "moving.mjs"), lang, size]
        yield f"board_{lang}", ["node", os.path.join(clicks, "board.mjs"), lang, size]
        yield f"leaf_{lang}", ["node", os.path.join(clicks, "leaf.mjs"), lang, size]
        yield f"lens_{lang}", ["node", os.path.join(clicks, "lens.mjs"), lang, size]
        yield f"voice_{lang}", ["node", os.path.join(clicks, "voice.mjs"), lang, size]
        yield f"sound_{lang}", ["node", os.path.join(clicks, "sound.mjs"), lang, size]
        yield f"reader_{lang}", ["node", os.path.join(clicks, "reader.mjs"), lang, size]
        yield f"drone_{lang}", ["node", os.path.join(clicks, "drone.mjs"), lang, size]
        yield f"freeplay_{lang}", ["node", os.path.join(clicks, "freeplay.mjs"), lang, size]
        yield f"surroundings_{lang}", ["node", os.path.join(clicks, "surroundings.mjs"), lang, size]
        yield f"sights_{lang}", ["node", os.path.join(clicks, "sights.mjs"), lang, size]
        yield f"apart_{lang}", ["node", os.path.join(clicks, "apart.mjs"), lang, size]
        yield f"events_{lang}", ["node", os.path.join(clicks, "events.mjs"), lang, size]
        yield f"moments_{lang}", ["node", os.path.join(clicks, "moments.mjs"), lang, size]
        yield f"moments_{lang}_early", ["node", os.path.join(clicks, "moments.mjs"), lang, "700x560", "early"]
        for part in ("jump", "buttons"):
            yield f"developer_{lang}_{part}", ["node", os.path.join(clicks, "developer.mjs"), lang, size, part]
        yield f"takeaway_{lang}", ["node", os.path.join(clicks, "takeaway.mjs"), lang, size]
        yield f"headstart_{lang}", ["node", os.path.join(clicks, "headstart.mjs"), lang, size]
        yield f"desk_{lang}", ["node", os.path.join(clicks, "desk.mjs"), lang, size]
        yield f"comfort_{lang}", ["node", os.path.join(clicks, "comfort.mjs"), lang, size]
        yield f"typing_{lang}", ["node", os.path.join(clicks, "typing.mjs"), lang, size]
        yield f"wanted_{lang}", ["node", os.path.join(clicks, "wanted.mjs"), lang, size]
        yield f"signals_{lang}", ["node", os.path.join(clicks, "signals.mjs"), lang, size]
        yield f"windows_{lang}", ["node", os.path.join(clicks, "windows.mjs"), lang, size]
        yield f"safety_{lang}", ["node", os.path.join(clicks, "safety.mjs"), lang, size]
        for calm in ([], ["calm"]):
            yield f"opening_{lang}{'_calm' if calm else ''}", ["node", os.path.join(clicks, "opening.mjs"), lang, "700x560" if calm else size, *calm]
        for part, *rest in (("1", size), ("2", "960x600"), ("1", "700x560", "calm")):
            yield f"story_{lang}_{part}{'_calm' if len(rest) > 1 else ''}", ["node", os.path.join(clicks, "story.mjs"), lang, part, *rest]
    import app
    if app.installed():
        print("Setup und Update: ausgelassen, das Spiel ist hier installiert")
    else:
        yield "app", [*python, os.path.join(clicks, "app.py")]


def run(name, command):
    start = time.monotonic()
    path = os.path.join(RESULTS, f"{name}.txt")
    with open(path, "wb") as out:
        code = subprocess.run(command, stdout=out, stderr=subprocess.STDOUT, env={**os.environ, "PYTHON": sys.executable}).returncode
    return name, code, time.monotonic() - start, path


def main():
    os.makedirs(RESULTS, exist_ok=True)
    workers = int(sys.argv[1]) if len(sys.argv) > 1 else max(1, (os.cpu_count() or 2) // 2)
    failed = []
    with ThreadPoolExecutor(workers) as pool:
        for job in as_completed([pool.submit(run, *task) for task in tasks()]):
            name, code, seconds, path = job.result()
            print(f"{'FEHLER' if code else 'ok':7}{name}  ({seconds:.0f} s){'  -> ' + path if code else ''}", flush=True)
            if code:
                failed.append(name)
    print("\nNicht bestanden: " + ", ".join(failed) if failed else "\nAlles bestanden")
    sys.exit(bool(failed))


if __name__ == "__main__":
    main()
