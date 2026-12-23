"""Frühere Fassungen der Skripte: Was einmal ohne Fehler gelaufen ist, lässt sich zurückholen.

Je Skript ein Ordner in versions/ neben scripts/. Der Dateiname ist der Zeitpunkt, ein angehängtes „-open“ heißt:
noch nicht erprobt, sondern beim Zurückholen beiseitegelegt.
"""
import os
import re
import time

KEEP = 10          # so viele Fassungen je Skript
PROVEN = 20.0      # Sekunden Spielzeit, nach denen ein Programm ohne Ende als funktionierend gilt
FILE = re.compile(r"(\d{8}-\d{6}-\d{3})(-open)?\.py")


class Versions:
    def __init__(self, folder, write, read):
        self.folder, self.write, self.read = folder, write, read

    def _files(self, name):
        """Dateinamen, der neueste zuerst."""
        try:
            return sorted((f for f in os.listdir(os.path.join(self.folder, name)) if FILE.fullmatch(f)), reverse=True)
        except OSError:
            return []

    def _text(self, name, file):
        try:
            return self.read(os.path.join(self.folder, name, file))
        except OSError:
            return None

    def list(self, name):
        """[{id, at, open, text}], die neueste zuerst. at: Sekunden seit 1970"""
        result = []
        for file in self._files(name):
            text = self._text(name, file)
            if text is not None:
                result.append({"id": file, "at": self._at(file), "open": file.endswith("-open.py"), "text": text})
        return result

    @staticmethod
    def _at(file):
        return time.mktime(time.strptime(file[:15], "%Y%m%d-%H%M%S")) + int(file[16:19]) / 1000

    @staticmethod
    def _stamp(now):
        return f"{time.strftime('%Y%m%d-%H%M%S', time.localtime(now))}-{int(now % 1 * 1000):03}"

    def keep(self, name, text, still_open=False):
        """Hebt eine Fassung auf und gibt ihren Dateinamen zurück, wenn sie neu ist. Gibt es genau diese schon, rückt sie nach vorn."""
        if not any(line.strip() and not line.strip().startswith("#") for line in text.split("\n")):
            return None   # leer oder nur Notizen
        files = self._files(name)
        same = [file for file in files if self._text(name, file) == text]
        if still_open and same:
            return None   # schon erprobt oder schon beiseitegelegt
        if same and same[0] == files[0] and not same[0].endswith("-open.py"):
            return None
        now = time.time()
        if files and self._stamp(now) <= files[0][:19]:   # gleiche Millisekunde oder Uhr zurückgestellt: trotzdem die neueste
            now = self._at(files[0]) + 0.0015
        file = f"{self._stamp(now)}{'-open' if still_open else ''}.py"
        os.makedirs(os.path.join(self.folder, name), exist_ok=True)
        self.write(os.path.join(self.folder, name, file), text)
        for old in [*same, *[f for f in files if f not in same][KEEP - 1:]]:
            self.drop(name, old)
        return None if same else file

    def drop(self, name, file):
        try:
            os.remove(os.path.join(self.folder, name, file))
        except OSError:
            pass
