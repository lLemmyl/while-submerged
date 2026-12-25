"""Baut Setup und App und prüft sie wie ein Spieler: installieren, starten, aktualisieren, entfernen.

Gebaut wird eine Kopie des Projekts mit einem Wegwerf-Schlüssel, einmal als jetzige Version und einmal als 99.0.0.
So lässt sich ein echtes, unterschriebenes Update einspielen, ohne dass der richtige Schlüssel hier sein muss.
Die Setups aus diesem Test sind deshalb nicht zum Weitergeben.
"""
import ctypes
import contextlib
import functools
import http.server
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import winreg

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, ROOT)
from game.desktop import NAME, VERSION  # noqa: E402

RESULTS = os.path.join(ROOT, "tests", "results", "app")
ENTRY = r"Software\Microsoft\Windows\CurrentVersion\Uninstall\WhileSubmerged"
PORT, NEXT = 9571, "99.0.0"
NEWS_TEXT = "Testneuheit aus dem Update"
problems = []


def check(name, okay, info=""):
    print("ok    " if okay else "FEHLER", name, "" if okay else info, flush=True)
    if not okay:
        problems.append(name)


def wait(condition, seconds):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        try:
            if condition():
                return True
        except OSError:
            pass
        time.sleep(0.1)
    return False


def installed():
    """Version, die Windows als installiert führt, sonst None."""
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, ENTRY) as key:
            return winreg.QueryValueEx(key, "DisplayVersion")[0]
    except OSError:
        return None


@contextlib.contextmanager
def arguments(text):
    """Zusätzliche Einstellungen für das App-Fenster (WebView2), etwa der Port zum Fernsteuern.

    Normal reicht eine Umgebungsvariable. Läuft der Test mit Administratorrechten wie auf GitHub, beachtet WebView2
    die aus Sicherheitsgründen nicht, dann nur eine Richtlinie für den ganzen Rechner. Die gibt es hier nur für die
    Dauer des Tests, und nur auf einem Testrechner (CI)."""
    env = {"WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS": text}
    if not ctypes.windll.shell32.IsUserAnAdmin():
        yield env
        return
    if not os.environ.get("CI"):
        raise SystemExit("Mit Administratorrechten läuft dieser Test nur auf einem Testrechner (CI).")
    path = r"Software\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments"
    with winreg.CreateKeyEx(winreg.HKEY_LOCAL_MACHINE, path, 0, winreg.KEY_SET_VALUE) as key:
        winreg.SetValueEx(key, NAME + ".exe", 0, winreg.REG_SZ, text)
    try:
        yield env
    finally:
        with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, path, 0, winreg.KEY_SET_VALUE) as key:
            winreg.DeleteValue(key, NAME + ".exe")


def change(path, pattern, text):
    with open(path, encoding="utf-8") as f:
        content, count = re.subn(pattern, text, f.read(), count=1)
    assert count == 1, path
    with open(path, "w", encoding="utf-8") as f:
        f.write(content)


def build(work):
    """Beide Versionen bauen. Rückgabe: Ordner mit den Setups."""
    copy = os.path.join(work, "project")
    shutil.copytree(ROOT, copy, ignore=lambda folder, names: [n for n in names if n in (
        ".git", "build", "dist", "scripts", "results", "__pycache__") or n.endswith(".json") and folder == ROOT])
    env = dict(os.environ, USERPROFILE=os.path.join(work, "home"))   # dort landet der Wegwerf-Schlüssel
    os.makedirs(env["USERPROFILE"])
    script = os.path.join(copy, "packaging", "build.py")
    python = subprocess.run([sys.executable, "-c", "import sys, os; sys.path.insert(0, sys.argv[1]); import build; "
                             "os.makedirs(build.BUILD); print(build.environment())", os.path.dirname(script)],
                            env=env, check=True, capture_output=True, text=True).stdout.splitlines()[-1]
    key = subprocess.run([python, os.path.join(copy, "packaging", "sign.py"), "new"], env=env, check=True,
                         capture_output=True, text=True).stdout.strip()
    change(os.path.join(copy, "game", "update.py"), r"KEY = int\([^)]*\)", key)
    subprocess.run([sys.executable, script], env=env, check=True)
    change(os.path.join(copy, "game", "desktop.py"), r'VERSION = "[^"]*"', f'VERSION = "{NEXT}"')
    # Die Testversion bringt eine eigene Neuigkeit mit, die nach dem Update im Fenster „Das ist neu“ stehen muss
    change(os.path.join(copy, "game", "news.py"), r"NEWS = \{", f'NEWS = {{\n    "{NEXT}": [("{NEWS_TEXT}", "{NEWS_TEXT}")],')
    subprocess.run([sys.executable, script], env=env, check=True)
    return os.path.join(copy, "dist")


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def play(work, dist):
    local = os.path.join(work, "Nutzer Täst")   # Leerzeichen und Umlaute sind Absicht
    programs, data = os.path.join(local, "Programs"), os.path.join(local, NAME)
    folder = os.path.join(programs, NAME)
    exe = os.path.join(folder, NAME + ".exe")
    os.makedirs(data)
    subprocess.run([sys.executable, "-B", os.path.join(HERE, "server.py"), "save", data, "de", "30"], check=True)
    with open(os.path.join(data, "settings.json"), "w", encoding="utf-8") as f:
        json.dump({"language": "de"}, f)
    with open(os.path.join(data, "save.json"), encoding="utf-8") as f:
        before = json.load(f)
    web = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=dist))
    threading.Thread(target=web.serve_forever, daemon=True).start()
    window = arguments(f"--remote-debugging-port={PORT} --autoplay-policy=no-user-gesture-required"
                       + (" --use-angle=swiftshader --enable-unsafe-swiftshader" if os.environ.get("NO_GPU") else ""))
    env = dict(os.environ, **window.__enter__(), LOCALAPPDATA=local, WHILE_SUBMERGED_UPDATES=f"http://127.0.0.1:{web.server_port}")
    env.pop("SUBMERGED_DATA", None)

    def start():
        return subprocess.Popen([exe], env=env, cwd=folder)

    def look(picture, expression):
        done = subprocess.run(["node", os.path.join(HERE, "look.mjs"), str(PORT), os.path.join(RESULTS, picture + ".jpg"), expression],
                              capture_output=True, text=True, encoding="utf-8", timeout=180)
        if done.returncode:
            check(f"Blick in die App ({picture})", False, done.stderr[-500:])
            print(subprocess.run(["powershell", "-Command", "Get-CimInstance Win32_Process | Where-Object { $_.Name -match 'Submerged|msedge' } | "
                                  "Select-Object -First 6 -ExpandProperty CommandLine"], capture_output=True, text=True).stdout, flush=True)
            return None
        return json.loads(done.stdout)

    def close(process):
        subprocess.run(["taskkill", "/PID", str(process.pid)], capture_output=True)   # wie ein Klick auf das X
        if wait(lambda: process.poll() is not None, 30):
            return True
        subprocess.run(["taskkill", "/F", "/T", "/PID", str(process.pid)], capture_output=True)
        return False

    version, saved = "document.querySelector('#version').textContent", os.path.join(data, "save.json")
    setup = os.path.join(dist, f"{NAME.replace(' ', '-')}-{VERSION}-Windows-Setup.exe")
    try:
        check("Setup installiert", subprocess.run([setup, "/S"], env=env, timeout=180).returncode == 0 and installed() == VERSION, installed())
        app = start()
        shown = look("1_gestartet", version)
        check("App startet", VERSION in (shown or ""), shown)
        result = look("2_programm", """(async () => {
            const call = (name, body = {}) => fetch('/api/' + name, {method: 'POST', body: JSON.stringify(body),
                headers: {'X-Token': sessionStorage.getItem('token'), 'Content-Type': 'application/json'}}).then(r => r.json());
            const before = (await call('init')).missions.length;
            await call('save_script', {name: 'main.py', content: 'import json, sqlite3\\nopen("beweis.txt", "w").write(str(6 * 7))'});
            await call('run', {name: 'main.py'});
            return before;
        })()""")
        check("Missionen da", bool(result), result)
        proof = wait(lambda: any("beweis.txt" in names for _, _, names in os.walk(data)), 30)
        check("Programm des Spielers läuft in der App", proof)
        check("Update geladen", wait(lambda: os.path.exists(os.path.join(data, "update", "Setup.exe")), 90))
        time.sleep(3)
        look("3_update", version)
        check("App schließt", close(app))
        # Vor dem Update war das Fenster maximiert, danach soll es klein an seiner Stelle stehen
        place = os.path.join(data, "window.json")
        with open(place, encoding="utf-8") as f:
            spot = json.load(f)
        check("Fensterplatz gemerkt", spot["big"] and not spot["full"], spot)
        spot.update(big=False, box=[20, 30, 1000, 660])
        with open(place, "w", encoding="utf-8") as f:
            json.dump(spot, f)
        check("Update installiert", wait(lambda: installed() == NEXT, 90), installed())
        time.sleep(2)
        check("Programmordner sauber", os.listdir(programs) == [NAME], os.listdir(programs))
        app = start()
        shown = look("4_neue_version", f"[{version}, document.querySelector('#news').open, document.querySelector('#news').innerText, innerWidth * devicePixelRatio]")
        check("Neue Version startet", bool(shown) and NEXT in shown[0], shown)
        check("Fenster „Das ist neu“ nach dem Update", bool(shown) and shown[1] and NEWS_TEXT in shown[2], shown)
        check("Fenster steht nach dem Update wieder dort", bool(shown) and 970 < shown[3] < 1000, shown and shown[3])
        check("App schließt wieder", close(app))
        with open(place, encoding="utf-8") as f:
            check("Fensterplatz bleibt gleich", json.load(f) == spot)
        with open(saved, encoding="utf-8") as f:
            after = json.load(f)
        check("Fortschritt ist noch da", after["items"] == before["items"] and after["levels"] == before["levels"]
              and after["app"] == NEXT, after["app"])
        with open(os.path.join(data, "scripts", "main.py"), encoding="utf-8") as f:
            check("Programm ist noch da", "beweis" in f.read())
        check("Kopie vom Spielstand vor dem Update", bool(os.listdir(os.path.join(data, "backups"))))
        subprocess.run([os.path.join(folder, "Uninstall.exe"), "/S"], env=env, timeout=120)
        check("Entfernt", wait(lambda: installed() is None and not os.path.exists(exe), 60))
        check("Spielstand bleibt beim Entfernen", os.path.exists(saved))
    finally:
        web.shutdown()
        window.__exit__(None, None, None)


def main():
    if installed():
        raise SystemExit("Das Spiel ist hier installiert. Dieser Test würde die Installation ersetzen, deshalb nur auf einem Testrechner.")
    shutil.rmtree(RESULTS, ignore_errors=True)
    os.makedirs(RESULTS)
    work = tempfile.mkdtemp(prefix="submerged-")
    try:
        play(work, build(work))
    finally:
        shutil.rmtree(work, ignore_errors=True)
    print(f"{len(problems)} FEHLER" if problems else "ALLES OK")
    sys.exit(bool(problems))


if __name__ == "__main__":
    main()
