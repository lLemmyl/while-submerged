"""Das große Bildpaket für die Grafikstufe „Ultra Ultra“: Fotos, Scans und fein ausgearbeitete Formen.

Es ist mehrmals so groß wie das ganze Spiel. Deshalb liegt es nicht im Setup, sondern wird erst geladen,
wenn jemand die Stufe wählt. Wie groß es ist und sein Fingerabdruck stehen hier im Programm (die drei Zeilen
schreibt packaging/scenery.py). Ein anderes Paket nimmt das Spiel also nicht an.
"""
import hashlib
import io
import os
import re
import shutil
import tarfile
import threading
import urllib.request

from . import desktop

NAME = "While-Submerged-Ultra-Ultra-c605331d6d99.tar.xz"
SIZE = 153852076
SHA256 = "c605331d6d99a47b0091c464612be8bca0a36cfc705f7391cc99cb5f3400772c"
SOURCE = "https://github.com/lLemmyl/while-submerged/releases/download/ultra-ultra"
ROOM = 3   # so viel mehr Platz braucht es ausgepackt, das Paket selbst eingerechnet


class Scenery:
    def __init__(self, data):
        self.root = os.path.join(data, "ultra")
        self.folder = os.path.join(self.root, SHA256[:12] or "none")
        self.built = os.path.join(desktop.ROOT, "web", "rich")   # beim Entwickeln liegt alles schon da
        if "WHILE_SUBMERGED_SCENERY" in os.environ:   # eigene Adresse zum Testen: Dann zählt nur, was geladen wurde
            self.built = os.path.join(self.root, "none")
        self.share = None      # geladener Anteil von 0 bis 1, None: es lädt nichts
        self.problem = ""      # "space", "offline" oder "broken"
        self.ready = any(os.path.isfile(os.path.join(f, "models.json")) for f in (self.built, self.folder))
        self.stored = self.ready and not os.path.isfile(os.path.join(self.built, "models.json"))
        self._stop = threading.Event()
        self._thread = None

    def state(self):
        return {"ready": self.ready, "mb": round(SIZE / 1e6), "share": None if self.share is None else round(self.share, 2), "problem": self.problem, "stored": self.stored}

    def find(self, name):
        """Die Datei auf der Platte oder None. Verschachtelte Ordner gibt es im Paket nicht."""
        if not re.fullmatch(r"\w[\w.-]*", name):
            return None
        paths = (os.path.join(folder, name) for folder in (self.built, self.folder))
        return next((path for path in paths if os.path.isfile(path)), None)

    def start(self):
        if self.ready or not SIZE or self._thread and self._thread.is_alive():
            return
        self.share, self.problem = 0.0, ""
        self._stop.clear()
        self._thread = threading.Thread(target=self._run, daemon=True)
        self._thread.start()

    def stop(self):
        self._stop.set()

    def remove(self):
        """Gibt den Platz wieder frei."""
        self.stop()
        if self._thread:
            self._thread.join(5)
        shutil.rmtree(self.root, ignore_errors=True)
        self.stored, self.ready = False, os.path.isfile(os.path.join(self.built, "models.json"))

    def _run(self):
        try:
            os.makedirs(self.root, exist_ok=True)
            if shutil.disk_usage(self.root).free < SIZE * ROOM:
                self.problem = "space"
                return
            data = self._download()
            if data is None:
                return
            if len(data) != SIZE or hashlib.sha256(data).hexdigest() != SHA256:
                self.problem = "broken"
                return
            self._unpack(data)
            self.ready = self.stored = True
        except Exception:   # kein Internet, Server weg, Platte voll
            self.problem = self.problem or "offline"
        finally:
            self.share = None

    def _download(self):
        base = os.environ.get("WHILE_SUBMERGED_SCENERY", SOURCE)
        if not base.startswith(("https://", "http://127.0.0.1:")):
            raise OSError(base)
        data = bytearray()
        with urllib.request.urlopen(f"{base.rstrip('/')}/{NAME}", timeout=30) as answer:
            while len(data) <= SIZE and (block := answer.read(1 << 18)):
                if self._stop.is_set():
                    return None
                data += block
                self.share = 0.95 * min(1.0, len(data) / SIZE)
        return bytes(data)

    def _unpack(self, data):
        """Erst daneben auspacken, dann umbenennen: So ist der Ordner immer ganz oder gar nicht da."""
        for old in os.listdir(self.root):
            shutil.rmtree(os.path.join(self.root, old), ignore_errors=True)   # Reste und ältere Pakete
        fresh = self.folder + ".part"
        os.makedirs(fresh)
        with tarfile.open(fileobj=io.BytesIO(data), mode="r:xz") as pack:
            for entry in pack:
                if entry.isfile() and re.fullmatch(r"\w[\w.-]*", entry.name):
                    with pack.extractfile(entry) as source, open(os.path.join(fresh, entry.name), "wb") as target:
                        shutil.copyfileobj(source, target, 1 << 20)
        os.rename(fresh, self.folder)
