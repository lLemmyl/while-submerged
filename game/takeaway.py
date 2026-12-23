"""Eigene Programme mitnehmen: macht aus einem Skript eine Datei, die mit jedem normalen Python läuft.

Der Code des Spielers bleibt Zeile für Zeile, wie er ist. Dazu kommen nur ein paar Zeilen am Anfang: Das Fenster soll
nach einem Doppelklick nicht sofort zugehen, und wait() soll es auch ohne das Spiel geben.
"""
import ast
import io
import os
import re
import warnings
import zipfile

from . import checks, practice, projects
from .lang import pick, tr
from .runner import API

LARGEST = 1_000_000   # so groß darf eine Datei sein, die das Programm liest und die deshalb mitkommt


def _tree(source):
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        return ast.parse(source)


def commands(source):
    """Die Spielbefehle in einem Skript. Was der Spieler selbst so genannt hat, zählt nicht."""
    used, own = [], set()
    for node in ast.walk(_tree(source)):
        if isinstance(node, ast.Name):
            used.append(node.id) if isinstance(node.ctx, ast.Load) else own.add(node.id)
        elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            own.add(node.name)
        elif isinstance(node, ast.arg):
            own.add(node.arg)
        elif isinstance(node, ast.alias):
            own.add((node.asname or node.name).split(".")[0])
    return [name for name in dict.fromkeys(used) if name in API and name not in own]


def title(name):
    """Projekte heißen wie im Spiel, alles andere wie die Datei."""
    mission = practice.mission_of(name)
    return pick(mission.title) if mission else name[:-3]


def look(scripts, name):
    """Kann dieses Skript mit? files: was dazugehört, commands: was es nur im Spiel gibt, broken: (Datei, Zeile) mit einem Tippfehler"""
    files = [name, *sorted(checks.used_files(scripts, name) - {name})]
    found, broken = {}, None
    for file in files:
        try:
            for command in commands(scripts[file]):
                if command != "wait":
                    found[command] = True
        except (SyntaxError, ValueError, RecursionError) as error:
            broken = broken or (file, getattr(error, "lineno", None) or 1)
    return {"name": name, "title": title(name), "files": files, "commands": list(found), "broken": broken}


def overview(scripts):
    """Alle eigenen Programme. Übungen und Skripte ohne Code sind nicht dabei, Projekte schon."""
    own = [n for n, text in scripts.items() if any(line.strip() and not line.strip().startswith("#") for line in text.splitlines()) and practice.mission_of(n) in (None, *projects.PROJECTS)]
    return [look(scripts, name) for name in own]


def ready(source, start):
    """start: Dieses Skript wird angeklickt, die anderen holt es sich mit import."""
    added = []
    if start:
        added += [tr("# Geschrieben in While Submerged. Läuft mit jedem normalen Python.", "# Written in While Submerged. Runs with any normal Python."),
                  "import atexit",
                  'atexit.register(input, "\\n' + tr("Mit Enter schließen.", "Press Enter to close.") + ' ")' + tr("   # sonst geht das Fenster am Ende sofort zu", "   # otherwise the window closes right at the end")]
    if "wait" in commands(source):
        added.append("from time import sleep as wait" + tr("   # wait() gibt es nur im Spiel, sleep() überall", "   # wait() only exists in the game, sleep() everywhere"))
    if not added:
        return source
    # Eine Beschreibung ganz oben und „from __future__“ müssen vor allem anderen stehen
    after = 0
    for index, node in enumerate(_tree(source).body):
        if isinstance(node, ast.ImportFrom) and node.module == "__future__" or (
                index == 0 and isinstance(node, ast.Expr) and isinstance(node.value, ast.Constant) and isinstance(node.value.value, str)):
            after = node.end_lineno
        else:
            break
    lines = source.replace("\r\n", "\n").split("\n")
    return "\n".join([*lines[:after], *added, "", *lines[after:]]).rstrip("\n") + "\n"


def _writes(sources):
    """Namen der Dateien, die das Programm selbst schreibt. None darin: Der Name steht nicht direkt dabei."""
    for source in sources:
        for node in ast.walk(_tree(source)):
            if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id == "open" and node.args:
                mode = [*node.args[1:2], *(k.value for k in node.keywords if k.arg == "mode")]
                if mode and not str(getattr(mode[0], "value", "w")).startswith("r"):
                    yield getattr(node.args[0], "value", None)


def _read_by(sources, folder):
    """Dateien neben den Skripten, deren Name im Code steht, zum Beispiel eine Wortliste. Was das Programm selbst
    schreibt, etwa der eigene Bestwert, bleibt hier und entsteht dort neu."""
    written = set(_writes(sources))
    if None in written:
        return
    for source in sources:
        for node in ast.walk(_tree(source)):
            if isinstance(node, ast.Constant) and isinstance(node.value, str) and node.value not in written and re.fullmatch(r"[\w\- ]+\.\w{1,5}", node.value) and not node.value.endswith(".py"):
                path = os.path.join(folder, node.value)
                if os.path.isfile(path) and os.path.getsize(path) <= LARGEST:
                    yield node.value, path


def pack(scripts, name, folder):
    """(Dateiname, Inhalt). Eine einzelne .py-Datei, oder ein ZIP, wenn das Programm noch andere Dateien braucht."""
    files = look(scripts, name)["files"]
    label = re.sub(r'[\\/:*?"<>|]', "", title(name)).strip(" .") or "program"
    sources = {file: ready(scripts[file], file == name) for file in files}
    extra = dict(_read_by([scripts[file] for file in files], folder))
    if len(files) == 1 and not extra:
        return f"{label}.py", sources[name].encode("utf-8")
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as target:
        for file, text in sources.items():
            target.writestr(f"{label}/{file}", text.encode("utf-8"))
        for file, path in extra.items():
            with open(path, "rb") as source:
                target.writestr(f"{label}/{file}", source.read())
    return f"{label}.zip", buffer.getvalue()
