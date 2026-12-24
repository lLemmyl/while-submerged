"""Startet das Spiel in seinem echten Fenster und bedient es: für Linux und macOS, wo es kein Edge gibt.

python tests/clicks/window.py          prüft den Quelltext (braucht pywebview)
python tests/clicks/window.py app      prüft die fertige App in dist/, gebaut mit packaging/build.py
"""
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
        ev("""(async () => { window.diag = []; const say = (...a) => diag.push(a.join(' '));
          try {
            const { Scene } = await import(location.origin + '/js/scene.js'), { Storm } = await import(location.origin + '/js/storm.js'), { Horizon } = await import(location.origin + '/js/horizon.js');
            let S; Scene.prototype.frame = function () { S = this; };
            while (!S) await new Promise((r) => setTimeout(r, 50));
            await new Promise((r) => setTimeout(r, 12000));
            const r = S.renderer, gl = r.getContext(), px = new Uint8Array(4), nap = () => new Promise((r) => setTimeout(r, 30));
            const draw = (scene, camera) => { const t = performance.now(); r.setRenderTarget(null); r.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return Math.round(performance.now() - t); };
            say('Stufe', S.level, S.governor.ratio);
            for (const [name, Kind, age] of [['Horizon', Horizon, 1.5], ['Storm', Storm, 5.2]]) {
              const w = new Kind(r); w.moor(S.environment.meridian); w.update(age, age, 1.6);
              const all = []; w.scene.traverse((o) => { if (o.isMesh || o.isPoints) { all.push(o); o.was = o.visible; } });
              say(name, all.length, 'Teile');
              for (const o of all) { for (const x of all) x.visible = x === o; say('  beginnt', name, o.type, o.material.type ?? '', o.geometry.attributes.position?.count, o.geometry.instanceCount ?? ''); await nap(); await nap(); say('    ', draw(w.scene, w.camera), 'ms, dann', draw(w.scene, w.camera), 'ms'); await nap(); }
            }
            say('ENDE');
          } catch (e) { say('KAPUTT', e.stack); say('ENDE'); } })(); 1""")
        seen, end = 0, time.monotonic() + 300
        while time.monotonic() < end:
            lines = json.loads(ev("JSON.stringify(window.diag)") or "[]")
            for line in lines[seen:]:
                print("DIAG", line, flush=True)
            seen = len(lines)
            if lines and lines[-1] == "ENDE":
                break
            time.sleep(0.2)
    except Exception as error:
        check("Bedienung", False, repr(error))
    finally:
        if desktop.window is not None:
            desktop.window.destroy()


def main():
    if sys.argv[1:] == ["app"]:
        return app()
    if PACKED:
        del os.environ["WHILE_SUBMERGED_CHILD"]
        sys.frozen = True
    else:
        sys.path.insert(0, ROOT)
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as data:
        os.environ["SUBMERGED_DATA"] = data
        with open(os.path.join(data, "settings.json"), "w", encoding="utf-8") as f:
            json.dump({"language": "de", "updates": False}, f)
        from game import desktop, server
        check("Geprüft wird " + ("die fertige App" if PACKED else "der Quelltext"), desktop.ROOT.startswith(ROOT) and desktop.FROZEN == PACKED, desktop.ROOT)
        # Fernsteuern geht nur mit eval(), das die Seite sonst aus gutem Grund verbietet
        send = server.Handler.send_header
        server.Handler.send_header = lambda self, key, value: None if key == "Content-Security-Policy" else send(self, key, value)
        driver = threading.Thread(target=drive, args=(desktop, lambda: server.Handler.game), daemon=True)
        driver.start()
        desktop.open_browser = lambda *_: check("Eigenes Fenster statt Browser", False)
        server.main()
        with open(os.path.join(data, "save.json"), encoding="utf-8") as f:
            saved = json.load(f)
            check("Gespeichert", saved["total"]["nodule"] > 0, saved["total"])
    print(f"{len(problems)} FEHLER" if problems else "ALLES OK", flush=True)
    return len(problems)


if __name__ == "__main__":
    code = main()
    sys.stdout.flush()
    os._exit(min(code, 1))   # nicht auf Reste der Browser-Engine warten
