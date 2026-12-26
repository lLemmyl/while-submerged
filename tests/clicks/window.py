"""Startet das Spiel in seinem echten Fenster und bedient es: für Linux und macOS, wo es kein Edge gibt.

python tests/clicks/window.py          prüft den Quelltext (braucht pywebview)
python tests/clicks/window.py app      prüft die fertige App in dist/, gebaut mit packaging/build.py
"""
import contextlib
import json
import os
import subprocess
import sys
import tempfile
import threading
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
PACKED = "WHILE_SUBMERGED_CHILD" in os.environ   # läuft gerade im Python der fertigen App, siehe packaging/app.py
problems = []


def check(name, okay, info=""):
    print("ok    " if okay else "FEHLER", name, "" if okay else info, flush=True)
    if not okay:
        problems.append(name)


def app():
    """Lässt die fertige App dieses Skript selbst ausführen, mit allem, was in ihr steckt."""
    parts = ["While Submerged.app", "Contents", "MacOS"] if sys.platform == "darwin" else ["While Submerged"]
    program = os.path.join(ROOT, "dist", *parts, "While Submerged" + (".exe" if os.name == "nt" else ""))
    return subprocess.run([program, os.path.abspath(__file__)], env=dict(os.environ, WHILE_SUBMERGED_CHILD="1"), timeout=300).returncode


def leave(window):
    """Schließt das Fenster wie ein Klick auf das X. Auf dem Mac überspringt destroy(), was dabei gespeichert wird."""
    if sys.platform != "darwin":
        return window.destroy()
    from PyObjCTools import AppHelper
    AppHelper.callAfter(window.native.performClose_, None)


def drive(desktop, game):
    """Läuft neben dem Fenster und bedient es."""
    def ev(code):
        start = time.monotonic()
        value = desktop.window.evaluate_js(code)
        if time.monotonic() - start > 5:   # sonst sieht man bei einem Abbruch nicht, worauf gewartet wurde
            print(f"       {time.monotonic() - start:.0f} s auf Antwort gewartet: {code[:60]}", flush=True)
        return value

    def until(code, seconds):
        end = time.monotonic() + seconds
        while time.monotonic() < end:
            value = ev(code)
            if value:
                return value
            time.sleep(0.3)
        return None

    try:
        end = time.monotonic() + 60
        while desktop.window is None and time.monotonic() < end:
            time.sleep(0.1)
        check("Fenster geht auf", desktop.window is not None and desktop.window.events.loaded.wait(60))
        ev("window.lost = []; addEventListener('error', (e) => lost.push(e.message)); addEventListener('unhandledrejection', (e) => lost.push(String(e.reason))); 1")
        state = until("document.querySelector('#lost')?.textContent || (document.querySelector('#play').disabled ? '' : 'bereit')", 120)
        if state != "bereit" and ev("document.createElement('canvas').getContext('webgl2')?.isContextLost() ?? true"):
            # Etwa die Intel-Macs von GitHub: Ohne Grafik geht nur die Meldung und alles, was nicht zeichnet
            print("       Dieser Rechner kann kein 3D, geprüft wird nur der Rest", flush=True)
            check("Verständliche Meldung statt 3D", "3D-Grafik" in (state or ""), state)
            game().cmd_run("main.py")
            end = time.monotonic() + 40
            while not game().world.total["nodule"] and time.monotonic() < end:
                time.sleep(0.3)
            check("Programm läuft, Drohne sammelt", game().world.total["nodule"] > 0)
            return
        check("Hauptmenü ist bereit", state == "bereit", state)
        print("       Grafik:", ev("(() => { const g = document.querySelector('#world').getContext('webgl2'), i = g.getExtension('WEBGL_debug_renderer_info');"
                                    " return g.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : g.RENDERER); })()"), flush=True)
        ev("document.querySelector('#play').click(); 1")
        # Der Film vom Untergang läuft zuerst, danach kommt die Einführung
        check("Film läuft an", until("document.querySelector('#prologue')?.hidden === false && !document.querySelector('#skip').disabled", 60))
        check("Film spielt", until("Number(document.querySelector('#prologue .veil').style.opacity) < 0.9", 90))
        ev("document.querySelector('#skip').click(); 1")
        check("Einführung erscheint", until("Boolean(document.querySelector('#tour:not([hidden]) button'))", 30))
        ev("document.querySelector('#tour button').click(); 1")
        time.sleep(1)
        ev("document.querySelector('#run').click(); 1")
        # collect() bringt Knollen, damit ist die erste Mission geschafft
        check("Programm läuft, Drohne sammelt", until("/2 (von|of)/.test(document.querySelector('#mission').textContent)", 40), ev("document.querySelector('#mission').textContent"))
        check("Bild wird gezeichnet", until("window.drawn = (window.drawn ?? 0) + 1, requestAnimationFrame(() => { window.frame = true; }), window.frame", 10))
        check("Keine Fehler auf der Seite", ev("lost.length") == 0, ev("lost.join(' | ')"))
    except Exception as error:
        check("Bedienung", False, repr(error))
    finally:
        if desktop.window is not None:
            desktop.window.restore()   # beim ersten Mal ist es maximiert
            time.sleep(1)
            desktop.window.resize(*SMALL)   # So soll es beim nächsten Start wieder aufgehen, siehe again()
            time.sleep(2)
            leave(desktop.window)


SMALL = (980, 640)   # passt auch auf die Macs von GitHub, die nur 1024 x 768 zeigen


def again(desktop, game, turn):
    """Zweiter Start: so groß wie zuletzt, dann ins Vollbild. Dritter Start: im Vollbild, und danach wieder so groß wie vorher."""
    def size():
        return [desktop.window.width, desktop.window.height, *desktop.window.evaluate_js("[innerWidth, innerHeight, screen.width, screen.height]")]

    def until(okay):
        end = time.monotonic() + 15
        while not okay(size()) and time.monotonic() < end:
            time.sleep(0.3)
        return okay(size())

    def small(now):
        return abs(now[0] - SMALL[0]) <= 2 and abs(now[1] - SMALL[1]) <= 2

    def full(now):
        return abs(now[2] - now[4]) <= 2 and abs(now[3] - now[5]) <= 40   # Macs mit Kamera im Bildschirm lassen oben einen Streifen frei
    try:
        end = time.monotonic() + 60
        while desktop.window is None and time.monotonic() < end:
            time.sleep(0.1)
        desktop.window.events.loaded.wait(60)
        if turn == "2":
            check("Zweiter Start: so groß wie zuletzt", until(small), size())
            game().cmd_fullscreen()
            check("Vollbild", until(full), size())
        else:
            check("Dritter Start: wieder im Vollbild", until(full), size())
            time.sleep(3)   # solange der Mac noch ins Vollbild gleitet, lässt er sich nicht zurückschicken
            game().cmd_fullscreen()
            check("Danach so groß wie vor dem Vollbild", until(small), size())
        time.sleep(1)   # auf dem Mac gleitet das Fenster noch
    except Exception as error:
        check("Neustart", False, repr(error))
    finally:
        if desktop.window is not None:
            leave(desktop.window)


def main():
    if sys.argv[1:] == ["app"]:
        return app()
    if PACKED:
        del os.environ["WHILE_SUBMERGED_CHILD"]
        sys.frozen = True
    else:
        sys.path.insert(0, ROOT)
    turn = os.environ.get("WINDOW_TURN", "1")
    with contextlib.nullcontext(os.environ["SUBMERGED_DATA"]) if turn > "1" else tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as data:
        os.environ["SUBMERGED_DATA"] = data
        if turn == "1":
            with open(os.path.join(data, "settings.json"), "w", encoding="utf-8") as f:
                json.dump({"language": "de", "updates": False}, f)
        from game import desktop, server
        check("Geprüft wird " + ("die fertige App" if PACKED else "der Quelltext"), desktop.ROOT.startswith(ROOT) and desktop.FROZEN == PACKED, desktop.ROOT)
        # Fernsteuern geht nur mit eval(), das die Seite sonst aus gutem Grund verbietet
        send = server.Handler.send_header
        server.Handler.send_header = lambda self, key, value: None if key == "Content-Security-Policy" else send(self, key, value)
        args = desktop, lambda: server.Handler.game
        driver = threading.Thread(target=drive, args=args, daemon=True) if turn == "1" else threading.Thread(target=again, args=(*args, turn), daemon=True)
        driver.start()
        desktop.open_browser = lambda *_: check("Eigenes Fenster statt Browser", False)
        server.main()
        if turn > "1":
            return len(problems)
        with open(os.path.join(data, "save.json"), encoding="utf-8") as f:
            saved = json.load(f)
            check("Gespeichert", saved["total"]["nodule"] > 0, saved["total"])
        for turn in "23":
            env = dict(os.environ, WINDOW_TURN=turn, PYTHONUTF8="1", **({"WHILE_SUBMERGED_CHILD": "1"} if PACKED else {}))
            check(f"Start {turn}", subprocess.run([sys.executable, os.path.abspath(__file__)], env=env, timeout=150).returncode == 0)
    print(f"{len(problems)} FEHLER" if problems else "ALLES OK", flush=True)
    return len(problems)


if __name__ == "__main__":
    code = main()
    sys.stdout.flush()
    os._exit(min(code, 1))   # nicht auf Reste der Browser-Engine warten
