"""Merkt sich, auf welchem Bildschirm das Fenster war, wie groß es war und ob es im Vollbild oder maximiert war.

Das gehört zum Computer und nicht zum Spielstand, deshalb steht es in einer eigenen Datei neben den Einstellungen.
Linux und macOS können das von Haus aus, dort hebt das Spiel nur auf, was ihm das System dafür gibt. Windows rechnet
Fenster auf Bildschirmen mit anderer Vergrößerung um, deshalb stehen dort echte Bildpunkte in der Datei.
"""
import contextlib
import ctypes
import json
import os
import sys

SIZE, LEAST = (1440, 860), (960, 600)   # erste und kleinste Größe bei 100 % Vergrößerung


def read(path):
    try:
        with open(path, encoding="utf-8") as f:
            saved = json.load(f)
        return saved if isinstance(saved, dict) else {}
    except (OSError, ValueError):
        return {}


def write(path, saved):
    with contextlib.suppress(OSError):   # dann geht das Fenster eben wieder dort auf, wo es vorher war
        with open(path + ".tmp", "w", encoding="utf-8") as f:
            json.dump(saved, f)
        os.replace(path + ".tmp", path)


# ------------------------------------------------------------------- Windows
def _sound(saved):
    """Sind die Werte aus der Datei brauchbar?"""
    def numbers(key, count):
        values = saved.get(key)
        return isinstance(values, list) and len(values) == count and all(type(v) is int and abs(v) < 100_000 for v in values)
    return (numbers("box", 4) and numbers("screen", 4) and min(saved["box"][2:]) >= 100
            and type(saved.get("dpi")) is int and 48 <= saved["dpi"] <= 960)


def fit(saved, screens):
    """Wohin das Fenster gehört: (x, y, Breite, Höhe), maximiert?, Vollbild?

    screens: id, screen und work (der Teil ohne Taskleiste) als x, y, Breite, Höhe, dpi und main (Hauptbildschirm)."""
    main = next((s for s in screens if s["main"]), screens[0])
    if not _sound(saved):   # zum ersten Mal hier, oder die Datei ist beschädigt
        x, y, w, h = main["work"]
        wide, high = (max(min(size * main["dpi"] // 96, room * 85 // 100), min(least * main["dpi"] // 96, room))
                      for size, least, room in zip(SIZE, LEAST, (w, h)))
        return (x + (w - wide) // 2, y + (h - high) // 2, wide, high), True, False
    # Derselbe Bildschirm, sonst einer an derselben Stelle, sonst der Hauptbildschirm
    here = (next((s for s in screens if s["id"] == saved.get("id")), None)
            or next((s for s in screens if list(s["screen"]) == saved["screen"]), None))
    big, full = saved.get("big") is True, saved.get("full") is True
    target = here or main
    x, y, w, h = target["work"]
    left, top, wide, high = saved["box"]   # vom Rand der Arbeitsfläche aus
    if here and list(here["screen"]) == saved["screen"] and here["dpi"] == saved["dpi"] and _reachable((x + left, y + top, wide, high), screens):
        return (x + left, y + top, wide, high), big, full
    zoom, edge = target["dpi"] / saved["dpi"], target["dpi"] // 12   # edge: der unsichtbare Rand, an dem man das Fenster zieht
    wide, high = min(round(wide * zoom), w + 2 * edge), min(round(high * zoom), h + edge)
    if here:
        left, top = round(left * zoom), round(top * zoom)
        left, top = max(-edge, min(left, w + edge - wide)), max(0, min(top, h + edge - high))
    else:
        left, top = (w - wide) // 2, max(0, (h - high) // 2)
    return (x + left, y + top, wide, high), big, full


def _reachable(box, screens):
    """Liegt genug von der Titelleiste auf einem Bildschirm, um das Fenster daran zu ziehen?"""
    left, top, wide, _ = box
    for s in screens:
        x, y, w, h = s["work"]
        bar, edge = s["dpi"] // 3, s["dpi"] // 12
        if y - edge <= top <= y + h - bar and min(left + wide, x + w) - max(left, x) >= min(5 * bar, wide):
            return True
    return False


def sharp():
    """Sagt Windows, dass sich das Spiel selbst um jeden Bildschirm kümmert. Sonst zeichnet es überall so fein wie auf dem Hauptbildschirm,
    und Windows rechnet das fertige Bild danach um: auf dem einen Bildschirm vergeblich viele Bildpunkte, auf dem anderen ein unscharfes Bild.
    Muss vor dem ersten Fenster stehen. Vor Windows 10 (1703) bleibt es, wie es war."""
    with contextlib.suppress(AttributeError, OSError):
        set_context = ctypes.WinDLL("user32").SetProcessDpiAwarenessContext
        set_context.argtypes = [ctypes.c_void_p]
        return bool(set_context(ctypes.c_void_p(-4)))   # PER_MONITOR_AWARE_V2
    return False


def least(dpi, work):
    """Die kleinste Fenstergröße auf diesem Bildschirm in echten Bildpunkten, nie größer als er selbst"""
    return tuple(min(size * dpi // 96, room) for size, room in zip(LEAST, work[2:]))


class Windows:
    """Alles in echten Bildpunkten. Für ein Fenster auf einem Bildschirm mit anderer Vergrößerung rechnet Windows sonst um."""
    BORDER = 0x00CF0000   # WS_OVERLAPPEDWINDOW: Titelleiste, Rand und Knöpfe

    def __init__(self, window, path):
        from ctypes import wintypes

        class Placement(ctypes.Structure):   # WINDOWPLACEMENT
            _fields_ = [("length", wintypes.UINT), ("flags", wintypes.UINT), ("show", wintypes.UINT),
                        ("small", wintypes.POINT), ("large", wintypes.POINT), ("normal", wintypes.RECT)]
        self.Placement, self.types = Placement, wintypes
        self.user32 = ctypes.WinDLL("user32")   # eigene Kopie, pywebview ruft dieselben Funktionen mit anderen Angaben auf
        for name in ("GetWindowRect", "GetWindowPlacement", "SetWindowPlacement", "IsZoomed", "IsIconic", "MonitorFromWindow",
                     "GetWindowLongW", "SetWindowLongW", "SetWindowPos", "SetThreadDpiAwarenessContext", "SetWindowLongPtrW", "CallWindowProcW"):
            with contextlib.suppress(AttributeError):   # das letzte erst seit Windows 10
                pointer = name in ("MonitorFromWindow", "SetThreadDpiAwarenessContext", "SetWindowLongPtrW")
                getattr(self.user32, name).restype = ctypes.c_void_p if pointer else ctypes.c_ssize_t if name == "CallWindowProcW" else ctypes.c_long
        self.window, self.path = window, path
        self.saved = read(path)
        self.full = False
        self.form = self.handle = None

    @contextlib.contextmanager
    def _pixels(self):
        switch = getattr(self.user32, "SetThreadDpiAwarenessContext", lambda _: None)
        before = switch(ctypes.c_void_p(-4))   # PER_MONITOR_AWARE_V2
        try:
            yield
        finally:
            if before:
                switch(ctypes.c_void_p(before))

    def screens(self):
        wt, found = self.types, []

        class Info(ctypes.Structure):   # MONITORINFOEXW
            _fields_ = [("size", wt.DWORD), ("screen", wt.RECT), ("work", wt.RECT), ("flags", wt.DWORD), ("name", wt.WCHAR * 32)]

        class Device(ctypes.Structure):   # DISPLAY_DEVICEW
            _fields_ = [("size", wt.DWORD), ("name", wt.WCHAR * 32), ("text", wt.WCHAR * 128), ("flags", wt.DWORD), ("id", wt.WCHAR * 128), ("key", wt.WCHAR * 128)]

        @ctypes.WINFUNCTYPE(ctypes.c_int, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p)
        def look(monitor, *_):
            info, device, dpi = Info(size=ctypes.sizeof(Info)), Device(size=ctypes.sizeof(Device)), wt.UINT(96)
            if self.user32.GetMonitorInfoW(ctypes.c_void_p(monitor), ctypes.byref(info)):
                self.user32.EnumDisplayDevicesW(info.name, 0, ctypes.byref(device), 1)   # 1: Kennung, die nach dem Umstecken gleich bleibt
                with contextlib.suppress(OSError, AttributeError):
                    ctypes.WinDLL("shcore").GetDpiForMonitor(ctypes.c_void_p(monitor), 0, ctypes.byref(dpi), ctypes.byref(wt.UINT()))
                found.append({"handle": monitor, "id": device.id or info.name, "screen": _box(info.screen), "work": _box(info.work),
                              "dpi": dpi.value, "main": bool(info.flags & 1)})
            return 1
        self.user32.EnumDisplayMonitors(None, None, look, None)
        return found

    def _here(self, screens):
        monitor = self.user32.MonitorFromWindow(self.handle, 2)   # 2: sonst den nächsten
        return next((s for s in screens if s["handle"] == monitor), screens[0])

    def _placement(self):
        place = self.Placement(length=ctypes.sizeof(self.Placement))
        self.user32.GetWindowPlacement(self.handle, ctypes.byref(place))
        return place

    def restore(self):
        """Bevor das Fenster zum ersten Mal zu sehen ist, sonst sieht man es springen."""
        from System.Windows.Forms import FormStartPosition, FormWindowState
        self.form = self.window.native
        self.handle = ctypes.c_void_p(self.form.Handle.ToInt64())
        with self._pixels():
            screens = self.screens()
            box, big, full = fit(self.saved, screens)
            self._limit((self._around(box, screens) or screens[0])["dpi"])
            self.form.StartPosition = FormStartPosition.Manual
            self.form.WindowState = FormWindowState.Normal
            # Zweimal: Beim Wechsel auf einen Bildschirm mit anderer Vergrößerung kann Windows die Größe noch einmal anpassen
            for _ in range(2):
                self.user32.SetWindowPos(self.handle, None, *box, 0x14)   # Reihenfolge lassen, nicht nach vorn holen
            if full:
                self._enter()
            elif big:
                self.form.WindowState = FormWindowState.Maximized
        _careful(self._follow)()
        note = _careful(self.note)
        self.form.ResizeEnd += lambda *_: note()   # verschoben oder an einem Rand gezogen
        self.form.Deactivate += lambda *_: note()  # falls der Rechner später einfach ausgeht

    def _limit(self, dpi):
        """Wie klein man das Fenster ziehen kann, je nach Vergrößerung des Bildschirms"""
        from System.Drawing import Size
        self.form.MinimumSize = Size(*least(dpi, max((s["work"] for s in self.screens() if s["dpi"] == dpi), default=(0, 0, 99999, 99999), key=lambda work: work[2])))

    def _follow(self):
        """Kommt das Fenster auf einen Bildschirm mit anderer Vergrößerung, schickt Windows die passende neue Größe. Die Seite darin passt sich selbst an."""
        call, wt = self.user32.CallWindowProcW, self.types
        call.argtypes = [ctypes.c_void_p, ctypes.c_void_p, wt.UINT, ctypes.c_size_t, ctypes.c_ssize_t]
        self.user32.SetWindowLongPtrW.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_void_p]

        def moved(dpi, box):
            self._limit(dpi)
            self.user32.SetWindowPos(self.handle, None, *(self._here(self.screens())["screen"] if self.full else box), 0x14)

        @ctypes.WINFUNCTYPE(ctypes.c_ssize_t, ctypes.c_void_p, wt.UINT, ctypes.c_size_t, ctypes.c_ssize_t)
        def hear(handle, message, first, second):
            if message == 0x02E0:   # WM_DPICHANGED
                _careful(lambda: moved(first & 0xFFFF, _box(wt.RECT.from_address(second))))()
                return 0
            return call(before, handle, message, first, second) or 0
        self.hear = hear   # muss so lange leben wie das Fenster
        before = self.user32.SetWindowLongPtrW(self.handle, -4, ctypes.cast(hear, ctypes.c_void_p))   # GWLP_WNDPROC

    def toggle_fullscreen(self):
        from System import Func, Type
        self.form.Invoke(Func[Type](self._toggle))

    def _toggle(self):
        self.note()
        with self._pixels():
            if self.full:
                self._leave()
            else:
                self._enter()
        self.note()

    def _enter(self):
        self.full = True
        self._border(False)
        self.user32.SetWindowPos(self.handle, None, *self._here(self.screens())["screen"], 0x34)   # wie oben, dazu den Rahmen neu zeichnen

    def _leave(self):
        """Zurück zu dem, was vor dem Vollbild war, auch wenn das vor dem letzten Neustart war."""
        screens = self.screens()
        (x, y, wide, high), big, _ = fit(self.saved, screens)
        here = self._around((x, y, wide, high), screens) or self._here(screens)
        x, y = x - here["work"][0] + here["screen"][0], y - here["work"][1] + here["screen"][1]   # so zählt SetWindowPlacement
        place = self._placement()
        place.flags, place.show, place.normal = 0, 3 if big else 1, self.types.RECT(x, y, x + wide, y + high)   # maximiert oder normal
        self.full = False
        self._border(True)
        self.user32.SetWindowPlacement(self.handle, ctypes.byref(place))
        self.user32.SetWindowPos(self.handle, None, 0, 0, 0, 0, 0x37)   # nur den Rahmen neu zeichnen

    def _border(self, on):
        style = self.user32.GetWindowLongW(self.handle, -16)
        self.user32.SetWindowLongW(self.handle, -16, style | self.BORDER if on else style & ~self.BORDER)
        with contextlib.suppress(OSError):   # Windows 11: keine runden Ecken und keine Linie am Rand
            dwm = ctypes.WinDLL("dwmapi")
            for key, value in ((33, 0 if on else 1), (34, 0xFFFFFFFF if on else 0xFFFFFFFE)):
                dwm.DwmSetWindowAttribute(self.handle, key, ctypes.byref(ctypes.c_uint(value)), 4)

    def note(self):
        with self._pixels():
            saved = self._look()
        if saved != self.saved:
            self.saved = saved
            write(self.path, saved)

    def _look(self):
        screens, small, saved = self.screens(), bool(self.user32.IsIconic(self.handle)), self.saved
        here = self._here(screens)
        if self.full:
            if small:   # in der Taskleiste: Es gilt weiter, was vorher war
                return saved
            if (saved["id"], saved["screen"], saved["dpi"]) == (here["id"], here["screen"], here["dpi"]):
                return {**saved, "full": True}
            box, big, _ = fit({**saved, "id": here["id"]}, screens)   # auf einen anderen Bildschirm geschoben
            box = [box[0] - here["work"][0], box[1] - here["work"][1], *box[2:]]
        else:
            place = self._placement()
            big = place.show == 3 or small and bool(place.flags & 2)   # 2: aus der Taskleiste geht es zurück auf maximiert
            if big or small:   # die Größe darunter. Windows zählt sie vom Bildschirmrand, als gäbe es keine Taskleiste
                box = _box(place.normal)
                under = self._around(box, screens) or here
                if small:
                    here = under
                start, zoom = under["screen"], here["dpi"] / under["dpi"]
            else:
                rect = self.types.RECT()
                self.user32.GetWindowRect(self.handle, ctypes.byref(rect))
                box, start, zoom = _box(rect), here["work"], 1
            box = [round(n * zoom) for n in (box[0] - start[0], box[1] - start[1], *box[2:])]
            # Windows rundet beim Umrechnen. Ohne das wanderte das Fenster mit jedem Start um einen Bildpunkt
            if _sound(saved) and saved["screen"] == here["screen"] and saved["dpi"] == here["dpi"] and all(abs(a - b) <= 2 for a, b in zip(saved["box"], box)):
                box = saved["box"]
        return {"id": here["id"], "screen": here["screen"], "dpi": here["dpi"], "box": box, "big": big, "full": self.full}

    @staticmethod
    def _around(box, screens):
        """Der Bildschirm unter der Mitte des Fensters."""
        x, y = box[0] + box[2] // 2, box[1] + box[3] // 2
        return next((s for s in screens if 0 <= x - s["screen"][0] < s["screen"][2] and 0 <= y - s["screen"][1] < s["screen"][3]), None)


def _box(rect):
    return [rect.left, rect.top, rect.right - rect.left, rect.bottom - rect.top]


# ------------------------------------------------------------------- Linux und macOS
class Qt:
    def __init__(self, window, path):
        self.window, self.path, self.saved = window, path, read(path)
        from webview.platforms.qt import BrowserView
        BrowserView.on_fullscreen = self._toggle

    @staticmethod
    def _toggle(view):
        """pywebview verlässt das Vollbild immer als normales Fenster, auch wenn es vorher maximiert war."""
        from qtpy.QtCore import Qt as Flags
        view.setWindowState(view.windowState() ^ Flags.WindowFullScreen)
        view.is_fullscreen = view.isFullScreen()

    def restore(self):
        from qtpy.QtCore import QByteArray
        view = self.window.native
        self.window.maximized = not (isinstance(self.saved.get("qt"), str) and view.restoreGeometry(QByteArray.fromHex(self.saved["qt"].encode("ascii", "replace"))))
        view.is_fullscreen = view.isFullScreen()

    def note(self):
        write(self.path, {"qt": bytes(self.window.native.saveGeometry().toHex()).decode()})

    def toggle_fullscreen(self):
        self.window.toggle_fullscreen()


class Mac:
    FULL = 1 << 14   # NSWindowStyleMaskFullScreen

    def __init__(self, window, path):
        self.window, self.path, self.saved = window, path, read(path)
        self.frame = self.saved.get("mac") if isinstance(self.saved.get("mac"), str) else None
        window.maximized = self.frame is None
        window.events.resized += self._later
        window.events.moved += self._later

    def _later(self, *_):
        from PyObjCTools import AppHelper
        AppHelper.callAfter(self._keep)   # nur dort darf man das Fenster fragen

    def _keep(self):
        native = self.window.native
        if native is not None and not native.styleMask() & self.FULL:
            self.frame = str(native.stringWithSavedFrame())

    def restore(self):
        if self.frame:
            self.window.native.setFrameFromString_(self.frame)
        self.window.fullscreen = self.saved.get("full") is True

    def note(self):
        self._keep()
        write(self.path, {"mac": self.frame, "full": bool(self.window.native.styleMask() & self.FULL)})

    def toggle_fullscreen(self):
        self.window.toggle_fullscreen()


def _careful(what):
    """Lieber am falschen Platz als gar nicht: Ein Fehler hier darf das Spiel nicht aufhalten."""
    def run():
        try:
            return what()
        except Exception as error:
            from . import crash
            crash.note("Anzeige", f"Fensterplatz: {error!r}")
    return run


def remember(window, path):
    """Stellt das Fenster beim Öffnen wieder so hin, wie es war, und merkt sich beim Schließen den neuen Stand."""
    keeper = _careful(lambda: (Windows if sys.platform == "win32" else Mac if sys.platform == "darwin" else Qt)(window, path))()
    if keeper:
        window.events.before_show += _careful(keeper.restore)
        window.events.closing += _careful(keeper.note)
    return keeper
