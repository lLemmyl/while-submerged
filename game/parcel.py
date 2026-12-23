"""Ein Spielstand als einzelne Datei, zum Mitnehmen auf einen anderen Rechner.

Die Datei ist ein gewöhnliches ZIP mit save.json, desk.json und den Skripten. Sie kann von jedem kommen, deshalb zählt beim
Öffnen nur, was genau so heißt wie erwartet, und nichts davon wird entpackt, bevor alles geprüft ist.
"""
import io
import json
import re
import zipfile

SCRIPT = re.compile(r"scripts/([^/\\:*?\"<>|\x00-\x1f]{1,120}\.py)")
MOST, LARGEST = 500, 3_000_000   # Dateien darin, Bytes je Datei
TOTAL = 20_000_000


class Unreadable(Exception):
    pass


def pack(save, desk, scripts):
    """save, desk: dict. scripts: {Name: Inhalt}. Gibt die Datei als bytes zurück."""
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as file:
        file.writestr("save.json", json.dumps(save))
        file.writestr("desk.json", json.dumps(desk))
        for name, text in scripts.items():
            file.writestr(f"scripts/{name}", text)
    return buffer.getvalue()


def unpack(data):
    """Das Gegenstück: (save, desk, scripts). Unreadable, wenn es kein Spielstand ist."""
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as file:
            entries = file.infolist()
            # Die Angaben im ZIP könnten lügen, deshalb liest read() unten trotzdem nie mehr als erlaubt
            if len(entries) > MOST or sum(e.file_size for e in entries) > TOTAL:
                raise Unreadable

            def read(entry):
                with file.open(entry) as stream:
                    content = stream.read(LARGEST + 1)
                if len(content) > LARGEST:
                    raise Unreadable
                return content.decode("utf-8-sig", "replace")

            named = {e.filename: e for e in entries}
            save = json.loads(read(named["save.json"]))
            desk = json.loads(read(named["desk.json"])) if "desk.json" in named else {}
            scripts, seen = {}, set()
            for name, entry in named.items():
                match = SCRIPT.fullmatch(name)
                if match and match[1].lower() not in seen:   # Windows unterscheidet nicht zwischen groß und klein
                    seen.add(match[1].lower())
                    scripts[match[1]] = read(entry)
    except Unreadable:
        raise
    except Exception as e:   # beschädigte Dateien können überall scheitern
        raise Unreadable from e
    if not isinstance(save, dict) or not isinstance(desk, dict):
        raise Unreadable
    return save, desk, scripts
