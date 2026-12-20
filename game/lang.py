"""Sprache des Spiels: Deutsch, wenn das System deutsch ist, sonst Englisch."""
import ctypes
import locale
import os
import sys

LANGUAGES = ("de", "en")
current = "en"


def detect():
    """Sprache der Windows-Oberfläche, sonst die Spracheinstellung des Systems."""
    if sys.platform == "win32":
        # Die unteren 10 Bit sind die Hauptsprache, 7 steht für Deutsch (auch AT und CH)
        german = ctypes.windll.kernel32.GetUserDefaultUILanguage() & 0x3FF == 7
    else:
        name = (os.environ.get("LC_ALL") or os.environ.get("LC_MESSAGES")
                or os.environ.get("LANG") or locale.getlocale()[0] or "")
        german = name.lower().startswith("de")
    return "de" if german else "en"


def use(setting):
    """setting: "de", "en" oder "auto"."""
    global current
    current = setting if setting in LANGUAGES else detect()


def tr(german, english):
    return german if current == "de" else english


def pick(text):
    """Wählt aus einem Paar (deutsch, englisch). Einfacher Text bleibt, wie er ist."""
    return tr(*text) if isinstance(text, tuple) else text
