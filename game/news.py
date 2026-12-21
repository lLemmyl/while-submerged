"""Was neu ist: Nach einem Update zeigt das Spiel einmal die neuen Funktionen seit der Version, die vorher installiert war.

Bei jeder Version, die etwas wirklich Neues bringt, hier einen Eintrag ergänzen. Kurz, in einfachen Worten, für Spieler
geschrieben. Fehlerbehebungen gehören nicht hierher, dafür reicht die kurze Einblendung „Jetzt Version …“.
Bringt eine Version nur Fehlerbehebungen, bekommt sie keinen Eintrag, und es erscheint kein Fenster.
"""
from . import desktop
from .lang import pick

# Version -> neue Funktionen als (Deutsch, Englisch), die älteste Version zuerst
NEWS = {
    "1.0.1": [
        ("Feedback aus dem Spielmenü ist jetzt privat und wird direkt aus dem Spiel verschickt, ohne GitHub-Konto.",
         "Feedback from the game menu is now private and is sent straight from the game, no GitHub account needed."),
    ],
    "1.0.2": [
        ("Eine Mission wird erst abgehakt, wenn du dein Programm gestartet und arbeiten gesehen hast. Ist dein Code richtig, "
         "leuchtet „Start“ auf.",
         "A mission is only ticked off once you have started your program and watched it work. If your code is right, "
         "“Start” lights up."),
        ("Fehlt noch etwas, sagt dir die Mission genau, was, zum Beispiel „Die Drohne soll 4 Sekunden warten“.",
         "If something is still missing, the mission tells you exactly what, for example “The drone should wait for 4 seconds”."),
    ],
    "1.0.3": [
        ("Nach einem Update siehst du hier, was neu ist.", "After an update you see here what is new."),
    ],
}


def number(version):
    try:
        return tuple(int(part) for part in str(version).split("."))
    except ValueError:
        return ()


def since(before, now=None):
    """Neue Funktionen nach Version before bis zur jetzigen, als [[Version, [Text, ...]], ...], die neueste zuerst.

    Ist before unbekannt (sehr alter Spielstand), nur die der jetzigen Version."""
    now = number(now or desktop.VERSION)
    old = number(before) if before else ()
    found = [[version, [pick(text) for text in texts]] for version, texts in NEWS.items()
             if number(version) <= now and (number(version) > old if old else number(version) == now)]
    return sorted(found, key=lambda entry: number(entry[0]), reverse=True)
