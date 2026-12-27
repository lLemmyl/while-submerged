"""Was nur ein echter Spielerrechner prüfen kann: python tests/laptop.py   (ein paar Minuten, eins nach dem anderen)

Die Rechner von GitHub haben keine Grafikkarte, keine Soundkarte und laufen mit Administratorrechten. Alles andere
testet GitHub bei jedem Pull Request. Hier deshalb nur:
  1. Einstellungen, Grafik und Fotomodus mit echter Grafikkarte und echtem Ton
     Start und Wechsel der Grafikstufe ohne Hänger, Neustart nach einem Absturz der Grafik
  2. Die ersten Missionen mit echter Grafikkarte, also mit allen 3D-Bildern
  3. Logbuch, die Szene über Wasser und die Urkunde
  4. Die Langzeitbelichtung in „Ultra Ultra“, wenn das Bildpaket hier liegt
  5. Die gebaute App (dist/) als normaler Benutzer: Fenster und Grafikkarte
Die Installation auf diesem Rechner und der Spielstand werden nicht angefasst.
"""
import ctypes
import json
import os
import subprocess
import sys
import shutil
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CLICKS = os.path.join(HERE, "clicks")
RESULTS = os.path.join(HERE, "results", "laptop")
sys.path.insert(0, ROOT)
from game.desktop import NAME, VERSION  # noqa: E402

PORT = 9572
GPU = """(() => { const gl = document.createElement('canvas').getContext('webgl2');
  return gl && gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER); })()"""
problems = []


def check(name, okay, info=""):
    print("ok    " if okay else "FEHLER", name, "" if okay else info, flush=True)
    if not okay:
        problems.append(name)


def node(*command):
    env = {k: v for k, v in os.environ.items() if k != "NO_GPU"}
    env["PYTHON"] = sys.executable
    done = subprocess.run(["node", *command], env=env, capture_output=True, text=True, encoding="utf-8")
    lines = done.stdout.splitlines()
    gpu = next((line for line in lines if line.startswith("Grafik:")), "")
    return done.returncode == 0, gpu, "\n".join(line for line in lines if line.startswith("FEHLER"))[-800:]


def real(gpu):
    return bool(gpu) and not any(word in gpu for word in ("SwiftShader", "Basic Render", "WARP", "null"))


def app():
    """Die gebaute App ohne Installation starten, mit eigenem leeren Spielstand."""
    exe = os.path.join(ROOT, "dist", NAME, NAME + ".exe")
    if not os.path.exists(exe):
        check("App gebaut (python packaging/build.py)", False, exe)
        return
    data = tempfile.mkdtemp(prefix="submerged-laptop-")
    env = dict(os.environ, SUBMERGED_DATA=data, WHILE_SUBMERGED_UPDATES="http://127.0.0.1:9",   # keine echte Update-Suche
               WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=f"--remote-debugging-port={PORT}")
    process = subprocess.Popen([exe], env=env, cwd=os.path.dirname(exe))
    try:
        look = subprocess.run(["node", os.path.join(CLICKS, "look.mjs"), str(PORT), os.path.join(RESULTS, "app.jpg"),
                               f"({{version: document.querySelector('#version').textContent, gpu: {GPU}}})"],
                              capture_output=True, text=True, encoding="utf-8", timeout=180)
        shown = json.loads(look.stdout) if look.returncode == 0 else {}
        check("App startet", VERSION in shown.get("version", ""), look.stderr[-400:] or shown)
        check("App nutzt die Grafikkarte", real(shown.get("gpu")), shown.get("gpu"))
    finally:
        subprocess.run(["taskkill", "/F", "/T", "/PID", str(process.pid)], capture_output=True)
        shutil.rmtree(data, ignore_errors=True)


def main():
    if ctypes.windll.shell32.IsUserAnAdmin():
        raise SystemExit("Bitte als normaler Benutzer starten, so wie Spieler das Spiel starten.")
    shutil.rmtree(RESULTS, ignore_errors=True)
    os.makedirs(RESULTS)
    okay, gpu, errors = node(os.path.join(CLICKS, "features.mjs"), "de", "1")
    check("Einstellungen, Grafik, Fotomodus", okay, errors)
    check("Browser nutzt die Grafikkarte", real(gpu), gpu)
    okay, gpu, errors = node(os.path.join(CLICKS, "slowpc.mjs"))
    check("Start und Wechsel der Grafikstufe ohne Hänger", okay, errors)
    okay, gpu, errors = node(os.path.join(CLICKS, "missions.mjs"), "de", "0", "6")
    check("Missionen 1 bis 6 mit 3D", okay, errors)
    okay, gpu, errors = node(os.path.join(CLICKS, "story.mjs"), "de", "1")
    check("Logbuch, Auftauchen und Urkunde mit 3D", okay, errors)
    if os.path.isfile(os.path.join(ROOT, "web", "rich", "models.json")):   # das große Bildpaket liegt nur auf dem Rechner, der es baut
        for mission in ("first_run", "part_make"):   # ganz am Anfang hat die Drohne noch kein einziges Upgrade, am Ende alle
            okay, gpu, errors = node(os.path.join(CLICKS, "exposure.mjs"), "de", "1100x700", mission)
            check(f"Langzeitbelichtung in Ultra Ultra, {mission}", okay, errors)
    app()
    print(f"\n{len(problems)} FEHLER (Bilder und Protokolle in tests/results/)" if problems else "\nALLES OK")
    sys.exit(bool(problems))


if __name__ == "__main__":
    main()
