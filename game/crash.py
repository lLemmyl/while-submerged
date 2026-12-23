"""Absturzberichte: schreibt auf, wenn im Spiel selbst etwas schiefgeht, und fragt beim nächsten Start, ob man es melden möchte.

Von allein wird nie etwas verschickt. Der Spieler sieht vorher genau den Text, der gesendet würde. Fehler im Programm des
Spielers gehören nicht hierher, die zeigt die Ausgabe. Nichts in dieser Datei darf selbst einen Fehler auslösen.
"""
import getpass
import json
import os
import platform
import re
import sys
import threading
import time
import traceback

from . import desktop

KEEP, LONGEST = 3, 3000   # so viele Fehler, und so viele Zeichen von jedem
_lock = threading.Lock()
_path = None              # Datei mit den Berichten. None: nichts aufschreiben (Tests, Hilfsprogramme)


def watch(folder):
    """Ab jetzt aufschreiben, was schiefgeht."""
    global _path
    _path = os.path.join(folder, "crash.json")
    sys.excepthook = _uncaught(sys.excepthook)
    before = threading.excepthook

    def thread(args):
        if args.exc_type is not SystemExit:
            error(args.exc_value)
        before(args)
    threading.excepthook = thread


def _uncaught(before):
    def hook(kind, value, trace):
        if not issubclass(kind, KeyboardInterrupt):
            error(value)
        before(kind, value, trace)
    return hook


def error(e):
    """Ein Fehler im Python-Teil des Spiels."""
    try:
        note("Python", "".join(traceback.format_exception(e)))
    except Exception:
        pass


def note(where, text):
    """where: "Python", "Oberfläche" oder "Anzeige". Derselbe Fehler zählt nur einmal."""
    if _path is None:
        return
    try:
        text = private(str(text)).strip()
        text = text if len(text) <= LONGEST else text[:LONGEST // 3] + "\n[...]\n" + text[-LONGEST * 2 // 3:]
        with _lock:
            found = _read()
            if text and len(found) < KEEP and all(entry["text"] != text for entry in found):
                found.append({"where": where, "text": text, "version": desktop.VERSION, "time": time.strftime("%Y-%m-%d %H:%M")})
                with open(_path + ".tmp", "w", encoding="utf-8") as f:
                    json.dump(found, f)
                os.replace(_path + ".tmp", _path)
    except Exception:   # Platte voll, Datei gesperrt: dann eben ohne Bericht
        pass


def private(text):
    """Nimmt heraus, was verrät, wer da spielt: den eigenen Ordner, den Benutzernamen und den Schlüssel dieses Spiels."""
    home = os.path.expanduser("~")
    for path in {home, home.replace("\\", "/"), home.replace("\\", "\\\\")}:
        if len(path) > 3:
            text = re.sub(re.escape(path), "~", text, flags=re.IGNORECASE)
    try:
        user = getpass.getuser()
    except Exception:
        user = ""
    for name in {user, os.path.basename(home)}:
        if len(name) > 2:
            text = re.sub(rf"(?<!\w){re.escape(name)}(?!\w)", "[...]", text, flags=re.IGNORECASE)
    return re.sub(r"(token=|/#)[\w-]{8,}", r"\1[...]", text)


def _read():
    try:
        with open(_path, encoding="utf-8") as f:
            data = json.load(f)
        return [e for e in data if isinstance(e, dict) and all(isinstance(e.get(k), str) for k in ("where", "text", "version", "time"))][:KEEP]
    except (OSError, ValueError, TypeError):
        return []


def pending():
    """Der Bericht über alles, was seit der letzten Antwort schiefging, oder None."""
    if _path is None:
        return None
    with _lock:
        found = _read()
    if not found:
        return None
    parts = [f"{e['time']}, Version {e['version']}, {e['where']}\n{e['text']}" for e in found]
    return "\n\n".join([f"System: {platform.system()} {platform.version()}", *parts])


def forget():
    """Gesendet oder abgelehnt: Dieselbe Frage kommt nicht noch einmal."""
    with _lock:
        try:
            os.remove(_path or "")
        except OSError:
            pass
