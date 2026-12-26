"""Alles, was vom Betriebssystem abhängt: Speicherort, Fenster, Ordner öffnen, Start des Spielercodes.

Der Rest des Spiels kennt keine Plattform. Für ein neues System wird nur diese Datei ergänzt.
"""
import ctypes
import os
import signal
import subprocess
import sys
import webbrowser

from . import place
from .lang import tr

NAME = "While Submerged"
VERSION = "1.1.12"
COPYRIGHT = "© 2026 lLemmyl. All rights reserved."   # derselbe Hinweis: LICENSE, READMEs, web/js/main.js und ending.js
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Ordner mit update.json. Nie ändern: Schon installierte Spiele suchen nur hier.
UPDATES = "https://github.com/lLemmyl/while-submerged/releases/latest/download"
# Google-Formular, dessen Antworten nur der Entwickler lesen kann, und die Nummern seiner drei Felder
FEEDBACK = "https://docs.google.com/forms/d/e/1FAIpQLSe_tBpChVfOZH0ECrvpHUlObDG1X1aBjjk1TKTrdWJq2Ov_DQ/formResponse"
FEEDBACK_FIELDS = {"kind": "entry.888217499", "text": "entry.894797843", "details": "entry.1958922588"}
FROZEN = getattr(sys, "frozen", False)   # als fertige App gepackt?
RUNNER_FLAG = "--runner"
CHILD = "WHILE_SUBMERGED_CHILD"          # gesetzt für alles, was der Spielercode selbst startet
window = None   # Fenster der App, sonst None (Edge-Fenster oder Browser)
keeper = None   # merkt sich, wo es war, siehe place.py


def data_dir():
    """Spielstand und Skripte. Die App darf in ihren eigenen Programmordner nicht schreiben."""
    if "SUBMERGED_DATA" in os.environ:   # eigener Ordner zum Testen
        return os.environ["SUBMERGED_DATA"]
    if not FROZEN:
        return ROOT
    home = os.path.expanduser("~")
    if sys.platform == "win32":
        base = os.environ.get("LOCALAPPDATA", os.path.join(home, "AppData", "Local"))
    elif sys.platform == "darwin":
        base = os.path.join(home, "Library", "Application Support")
    else:
        base = os.environ.get("XDG_DATA_HOME", os.path.join(home, ".local", "share"))
    return os.path.join(base, NAME)


def runner_command():
    """Startet runner.py als eigenen Prozess. Die App bringt ihr Python selbst mit."""
    if FROZEN:
        return [sys.executable, RUNNER_FLAG]
    return [sys.executable, "-B", "-X", "utf8", os.path.join(ROOT, "game", "runner.py")]


def contain(process):
    """Was der Spielercode selbst startet, endet mit ihm, auch wenn das Spiel abstürzt. Der
    Rückgabewert muss so lange aufgehoben und danach an release() gegeben werden."""
    if sys.platform != "win32":
        return process.pid   # zugleich die Nummer seiner Prozessgruppe, siehe engine.py
    kernel = ctypes.windll.kernel32
    kernel.CreateJobObjectW.restype = ctypes.c_void_p
    job = ctypes.c_void_p(kernel.CreateJobObjectW(None, None))
    # JOBOBJECT_EXTENDED_LIMIT_INFORMATION, nur LimitFlags (Byte 16) gesetzt: KILL_ON_JOB_CLOSE
    limits = ctypes.create_string_buffer(144 if sys.maxsize > 2 ** 32 else 112)
    ctypes.c_uint32.from_buffer(limits, 16).value = 0x2000
    kernel.SetInformationJobObject(job, 9, limits, len(limits))
    kernel.AssignProcessToJobObject(job, ctypes.c_void_p(int(process._handle)))
    return job


def effort(job):
    """Wie viele Sekunden der Prozessor schon für dieses Programm gerechnet hat. None: nicht herauszufinden."""
    if sys.platform == "win32":
        times = (ctypes.c_int64 * 6)()   # JOBOBJECT_BASIC_ACCOUNTING_INFORMATION, vorn die Zeiten in 100 Nanosekunden
        okay = job is not None and ctypes.windll.kernel32.QueryInformationJobObject(job, 1, times, ctypes.sizeof(times), None)
        return (times[0] + times[1]) / 1e7 if okay else None
    try:
        with open(f"/proc/{job}/stat", encoding="utf-8", errors="replace") as f:   # nur Linux
            fields = f.read().rpartition(")")[2].split()
        return (int(fields[11]) + int(fields[12])) / os.sysconf("SC_CLK_TCK")
    except (OSError, ValueError, IndexError):
        return None


def release(job):
    if job is None:
        return
    if sys.platform != "win32":
        try:
            os.killpg(job, signal.SIGKILL)
        except (ProcessLookupError, PermissionError):
            pass   # schon alles beendet
    else:
        ctypes.windll.kernel32.CloseHandle(job)


def installed():
    """Über das Setup installiert? Nur dann kann sich das Spiel selbst aktualisieren."""
    return (FROZEN and sys.platform == "win32"
            and os.path.exists(os.path.join(os.path.dirname(sys.executable), "Uninstall.exe")))


def start_setup(path):
    """Das Setup wartet, bis dieses Spiel beendet ist, und installiert dann ohne Fenster."""
    # Sonst sucht das Setup seine DLLs im Ordner des Spiels und sperrt, was es ersetzen soll
    ctypes.windll.kernel32.SetDllDirectoryW(None)
    try:
        subprocess.Popen([path, "/S", f"/wait:{os.getpid()}"], cwd=os.path.dirname(path))
    except OSError:
        pass   # z. B. vom Virenscanner gesperrt, beim nächsten Mal wieder


def open_folder(path):
    if sys.platform == "win32":
        os.startfile(path)
    else:
        subprocess.Popen(["open" if sys.platform == "darwin" else "xdg-open", path])


def open_voices():
    """Die Seite der Windows-Einstellungen, auf der man Stimmen hinzufügt."""
    if sys.platform == "win32":
        os.startfile("ms-settings:speech")


def open_page(url):
    return webbrowser.open(url)


def message(text):
    if sys.platform == "win32":
        ctypes.windll.user32.MessageBoxW(0, text, NAME, 0x40)
    else:
        print(text)


def show_running():
    """Holt das Fenster des schon laufenden Spiels nach vorn. False, wenn keins zu finden ist."""
    if sys.platform != "win32":
        return False
    user32, found = ctypes.windll.user32, []

    @ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.c_void_p, ctypes.c_void_p)
    def look(handle, _):
        title, kind = ctypes.create_unicode_buffer(64), ctypes.create_unicode_buffer(64)
        user32.GetWindowTextW(ctypes.c_void_p(handle), title, 64)
        user32.GetClassNameW(ctypes.c_void_p(handle), kind, 64)
        # Auch ein Explorer-Fenster kann so heißen, deshalb zählt die Art des Fensters mit
        if title.value == NAME and kind.value.startswith("WindowsForms"):
            found.append(ctypes.c_void_p(handle))
        return True
    user32.EnumWindows(look, None)
    if not found:
        return False
    if user32.IsIconic(found[0]):
        user32.ShowWindow(found[0], 9)   # SW_RESTORE
    user32.SetForegroundWindow(found[0])
    return True


def toggle_fullscreen():
    (keeper or window).toggle_fullscreen()


def _webview():
    """pywebview, falls es da ist und eine moderne Browser-Engine findet."""
    try:
        import webview
        if sys.platform == "win32":
            from webview.platforms import winforms
            if winforms.renderer != "edgechromium":
                return None
        return webview
    except Exception:   # fehlt oder passt nicht zu diesem System: dann eben das Browserfenster
        return None


def run_window(url, data):
    """Zeigt das eigene App-Fenster, bis es geschlossen wird. False, wenn das hier nicht geht."""
    global window, keeper
    # Musik darf im Hauptmenü ohne Klick starten
    key = "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"
    os.environ[key] = f"{os.environ.get(key, '')} --autoplay-policy=no-user-gesture-required".strip()
    if sys.platform.startswith("linux"):
        os.environ.setdefault("QT_API", "pyside6")
        os.environ.setdefault("PYWEBVIEW_GUI", "qt")
        flags = "QTWEBENGINE_CHROMIUM_FLAGS"
        os.environ.setdefault("QTWEBENGINE_FORCE_USE_GBM", "0")   # sonst stürzt die Engine auf Rechnern ohne richtige Grafikkarte ab
        # Viele Linux-Treiber stehen auf der Sperrliste der Engine, dann gäbe es gar kein 3D. Zu langsame Grafik fängt governor.js ab
        os.environ[flags] = f"{os.environ.get(flags, '')} --autoplay-policy=no-user-gesture-required --ignore-gpu-blocklist".strip()
    webview = _webview()
    if webview is None:
        return False
    if sys.platform == "win32":
        ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID("WhileSubmerged.Game")
        place.sharp()
    webview.settings["ALLOW_DOWNLOADS"] = True   # Fotomodus
    window = webview.create_window(NAME, url, width=place.SIZE[0], height=place.SIZE[1], min_size=place.LEAST, maximized=True,
                                   background_color="#03141D", text_select=True, zoomable=True)
    keeper = place.remember(window, os.path.join(data, "window.json"))
    if sys.platform == "win32":
        _prepare_view()
    try:
        webview.start(private_mode=False, storage_path=os.path.join(data, "window"),
                      localization={"windows.fileFilter.allFiles": tr("Alle Dateien", "All files")})
    except webview.errors.WebViewException:   # Dem System fehlt etwas fürs eigene Fenster: dann im Browser weiter
        window = None
        return False
    return True


MENU = {"undo", "redo", "cut", "copy", "paste", "selectAll"}


def _prepare_view():
    """Rechtsklickmenü nur mit Bearbeiten-Befehlen, und Neustart der Anzeige nach einem Absturz."""
    from webview.platforms.edgechromium import EdgeChrome

    def menu(_, args):
        items = args.MenuItems
        for i in reversed(range(items.Count)):
            if items[i].Name not in MENU:
                items.RemoveAt(i)
        args.Handled = items.Count == 0

    def failed(core, args):
        # 0 = ganzer Browser, 1 = nur die Seite. Das Spiel selbst läuft in beiden Fällen weiter.
        kind = int(args.ProcessFailedKind)
        if kind in (0, 1):
            from . import crash
            crash.note("Anzeige", f"ProcessFailedKind {kind}, Reason {getattr(args, 'Reason', '?')}, ExitCode {getattr(args, 'ExitCode', '?')}")
        if kind == 1:
            core.Reload()
        elif kind == 0:
            message(tr("Die Anzeige ist abgestürzt. Dein Spielstand ist gesichert, starte das Spiel neu.",
                       "The display has crashed. Your progress is safe, please start the game again."))
            window.destroy()

    # Einstellungen gelten erst ab dem nächsten Laden, müssen also vor der Seite gesetzt sein.
    # Dafür hat pywebview kein eigenes Ereignis.
    original = EdgeChrome.on_webview_ready

    def ready(self, sender, args):
        original(self, sender, args)
        if args.IsSuccess:
            core = sender.CoreWebView2
            core.Settings.AreDefaultContextMenusEnabled = True
            core.ContextMenuRequested += menu
            core.ProcessFailed += failed
    EdgeChrome.on_webview_ready = ready


def open_browser(url, data):
    """Edge oder Chrome als Fenster ohne Adressleiste, sonst der Standardbrowser."""
    folders = [os.environ.get(v, "") for v in ("ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA")]
    for relative in (r"Microsoft\Edge\Application\msedge.exe",
                     r"Google\Chrome\Application\chrome.exe"):
        for folder in folders:
            path = os.path.join(folder, relative)
            if folder and os.path.exists(path):
                # Früherer Name des Spiels: So bleiben Grafikstufe und Fensteraufteilung erhalten
                profile = os.path.join(os.environ.get("LOCALAPPDATA", data), "Tiefenrausch")
                subprocess.Popen([path, f"--app={url}", f"--user-data-dir={profile}",
                                  "--no-first-run", "--no-default-browser-check", "--disable-sync",
                                  "--autoplay-policy=no-user-gesture-required", "--start-maximized"])
                return
    webbrowser.open(url)
