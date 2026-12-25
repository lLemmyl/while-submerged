"""Schließt das echte Fenster mitten im Spiel und startet neu. Nur auf GitHub, denn es zeigt ein Fenster.

python tests/clicks/self/restart.py
"""
import json
import os
import subprocess
import sys
import tempfile
import threading
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
sys.path[:0] = [ROOT, os.path.join(ROOT, "tests")]
RESULTS = os.path.join(ROOT, "tests", "results", "self_restart")
EVENING = 0.60
CODE = "while True:\n    collect()\n    move(East)\n# Tiefse"
bad = []


def look(ev):
    """Was der Spieler sieht"""
    return ev("""({mission: document.querySelector('#mission h2').textContent, day: Number(localStorage.getItem('day')),
        nodule: Number(document.querySelector('[data-item=nodule], #items')?.innerText.replace(/\\D/g, '') || -1),
        code: [...document.querySelectorAll('.cm-content .cm-line')].map((n) => n.textContent).join('\\n')})""")


def drive(desktop, game, turn, data):
    from game import server
    out = {}
    try:
        while desktop.window is None:
            time.sleep(0.1)
        desktop.window.events.loaded.wait(90)
        ev = desktop.window.evaluate_js

        def until(code, seconds=60):
            end = time.monotonic() + seconds
            while time.monotonic() < end:
                if ev(code):
                    return True
                time.sleep(0.3)
            bad.append(code)
            return False
        until("document.querySelector('#play').disabled === false", 120)
        if turn == 1:   # Abend einstellen: Seite neu laden, bevor das Spiel die alte Zeit wieder merkt
            ev(f"localStorage.setItem('tour','1'); localStorage.setItem('quality','low'); localStorage.setItem('asked','end'); localStorage.setItem('day','{EVENING}'); window.old = 1; location.reload(); 1")
            time.sleep(2)
            until("!window.old && document.querySelector('#play')?.disabled === false", 120)
        out["start"] = ev("Number(localStorage.getItem('day'))")
        ev("document.querySelector('#play').click(); 1")
        time.sleep(4)
        ev("for (const d of document.querySelectorAll('dialog[open]')) d.close(); 1")
        time.sleep(1)
        if turn == 1:
            ev("document.querySelector('.cm-content').focus(); document.execCommand('selectAll'); 1")
            ev(f"document.execCommand('insertText', false, {json.dumps(CODE)}); 1")
            time.sleep(1.5)
            ev("document.querySelector('#run').click(); 1")
            until("document.querySelector('#stop').disabled === false", 30)
            time.sleep(12)
            out["running"] = game().running
            ev("document.querySelector('.cm-content').focus(); getSelection().modify('move', 'forward', 'documentboundary'); document.execCommand('insertText', false, 'e'); 1")
        else:
            time.sleep(3)
        out["seen"] = look(ev)
        out["world"] = {"mission": game().world.mission, "nodule": game().world.items["nodule"], "total": game().world.total["nodule"]}
        with open(os.path.join(data, f"turn{turn}.json"), "w", encoding="utf-8") as f:
            json.dump(out, f)
    except Exception as error:
        bad.append(repr(error))
    finally:
        desktop.window.destroy()   # sofort nach dem letzten Buchstaben, wie ein schneller Klick auf das X


def play(turn, data):
    os.environ["SUBMERGED_DATA"] = data
    from game import desktop, server
    send = server.Handler.send_header   # Fernsteuern geht nur mit eval()
    server.Handler.send_header = lambda self, key, value: None if key == "Content-Security-Policy" else send(self, key, value)
    threading.Thread(target=drive, args=(desktop, lambda: server.Handler.game, turn, data), daemon=True).start()
    server.main()
    print(turn, bad, flush=True)
    return len(bad)


def main():
    if len(sys.argv) > 1:
        turn, data = int(sys.argv[1]), sys.argv[2]
        sys.argv[1:] = []
        return play(turn, data)
    os.makedirs(RESULTS, exist_ok=True)
    with open(os.path.join(HERE, "points.json"), encoding="utf-8") as f:
        points = json.load(f)
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as data:
        subprocess.run([sys.executable, os.path.join(ROOT, "tests", "clicks", "server.py"), "save", data, "de", "5"], check=True)
        got = {}
        for turn in (1, 2):
            code = subprocess.run([sys.executable, os.path.abspath(__file__), str(turn), data], timeout=400).returncode
            with open(os.path.join(data, f"turn{turn}.json"), encoding="utf-8") as f:
                got[turn] = {**json.load(f), "code": code}
            with open(os.path.join(data, "save.json"), encoding="utf-8") as f:
                saved = json.load(f)
            with open(os.path.join(data, "scripts", "main.py"), encoding="utf-8") as f:
                got[turn]["file"] = f.read()
            got[turn]["saved"] = {"mission": len(saved["missions"]), "nodule": saved["items"]["nodule"], "total": saved["total"]["nodule"]}
    one, two = got[1], got[2]
    same = one["running"] and one["file"].rstrip("\n") == CODE + "e" and two["seen"]["code"].rstrip("\n") == CODE + "e" and two["seen"]["mission"] == one["seen"]["mission"] \
        and two["world"]["mission"] == one["world"]["mission"] and two["world"]["nodule"] >= one["world"]["nodule"] > 0
    evening = EVENING - 0.01 <= two["start"] <= 0.70 and abs(two["start"] - one["seen"]["day"]) < 0.02
    problems = 0
    with open(os.path.join(RESULTS, "punkte.jsonl"), "w", encoding="utf-8") as f:
        for where, okay in (("Start › Starten › Schließen mitten im Spiel", same), ("Bedienung › Neu › 199: Tageszeit geht weiter", evening)):
            f.write(json.dumps({"k": points[where], "wo": where, "ok": bool(okay), "nachweis": json.dumps(got, ensure_ascii=False)}, ensure_ascii=False) + "\n")
            print("ok" if okay else "FEHLER", where, "" if okay else json.dumps(got, ensure_ascii=False), flush=True)
            problems += not okay
    return problems


if __name__ == "__main__":
    result = main()
    sys.stdout.flush()
    os._exit(min(result, 1))
