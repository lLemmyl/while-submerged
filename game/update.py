"""Sucht beim Start nach einer neuen Version, lädt sie und installiert sie beim Beenden.

Im Internet liegen update.json und das Setup nebeneinander, beide macht packaging/build.py.
Angenommen wird nur, was mit dem privaten Schlüssel des Entwicklers unterschrieben ist. Wer den
Speicherort kapert, kann dem Spiel also trotzdem nichts unterschieben. Ohne Internet passiert nichts.
"""
import hashlib
import json
import os
import re
import shutil
import threading
import urllib.parse
import urllib.request

from . import desktop

# Öffentlicher RSA-Schlüssel, der private liegt nur beim Entwickler (siehe packaging/sign.py)
KEY = int(
    "d929202dc46ae2748d2675b6e7f2f747d899e9e36ddcafe90e2e08fd4a3980d721999a924282a14004f05e47"
    "8007e03733a48d809cb1f086890eb96178b3df33b0d4632ea62b792ef3d1a584281b7eb1af3e0ed75ef1c589"
    "f841be151690df91cd8a6b8e30297a97d25ab652e4a2680aafa37698a6f83b137ff140f04687b6eaa7dcf951"
    "d0705f1747e7975dba4771b77ebb8552568cae5d3381921dc3243c692e1004fce99c6aad7e3c245b16e3f7d6"
    "8446982b2e81c12d2d84f288897e84482a4045c3139928920ab8d0e6e66e6f338e06bfbddc874425c3bfc591"
    "869190c3258d2fd60f554524a02ed37827ffb660027bfd667002e908eab6d4599a2a5040d94c0f03b0652d51"
    "5d33f759d55bfdc939d457eff1033accbf2eccdef4d33ed8e5514edb158a84b005a214d3044dc6257039819e"
    "ed01c977b8aba4a97e4aa0d8d339ccb8d331e007c3f5c85f85f2ddf5b68bff697ac0eb486ff1f8ed71f9e66b"
    "4470f186428dd9fb0e9546e9f2739075bddc6f31a9a8bd9e883766d7818f088f", 16)
EXPONENT = 65537
SHA256_PREFIX = bytes.fromhex("3031300d060960864801650304020105000420")


def message(version, size, digest):
    """Was unterschrieben wird. Die Version gehört dazu, sonst ginge ein altes Setup als neu durch."""
    return f"{desktop.NAME}\n{version}\n{size}\n{digest}\n".encode()


def verify(data, signature, key=None):
    """RSA mit SHA-256 (PKCS #1 v1.5), ohne Zusatzpakete."""
    key = key or KEY
    length = (key.bit_length() + 7) // 8
    if not key or len(signature) != length:
        return False
    ending = SHA256_PREFIX + hashlib.sha256(data).digest()
    expected = b"\0\1" + b"\xff" * (length - len(ending) - 3) + b"\0" + ending
    return pow(int.from_bytes(signature, "big"), EXPONENT, key).to_bytes(length, "big") == expected


def number(version):
    return tuple(int(n) for n in version.split("."))


def source():
    """Adresse des Ordners mit update.json, leer ohne Updates."""
    url = os.environ.get("WHILE_SUBMERGED_UPDATES", desktop.UPDATES)   # eigene Adresse zum Testen
    if not desktop.FROZEN or not url.startswith(("https://", "http://127.0.0.1:")):
        return ""
    return url.rstrip("/") + "/"


class Updater:
    def __init__(self, data):
        self.folder = os.path.join(data, "update")
        self.found = None      # {"version", "auto"}, sobald es etwas zu melden gibt
        self.setup = None      # geprüftes Setup, bereit zum Installieren
        self.stopped = False
        self._thread = None

    def start(self):
        self.stopped = False
        if source() and not self.found and not (self._thread and self._thread.is_alive()):
            self._thread = threading.Thread(target=self._run, daemon=True)
            self._thread.start()

    def stop(self):
        """Ausgeschaltet: auch ein schon geladenes Update nicht mehr installieren."""
        self.stopped, self.found, self.setup = True, None, None

    def _run(self):
        try:
            self.check()
        except Exception:   # offline, Server weg, Platte voll: beim nächsten Start wieder
            pass

    def check(self):
        with urllib.request.urlopen(source() + "update.json", timeout=15) as answer:
            info = json.loads(answer.read(20_000))
        version, size, digest, name = info["version"], info["size"], info["sha256"], info["file"]
        if not (re.fullmatch(r"\d+\.\d+\.\d+", version) and re.fullmatch(r"[\w.-]+\.exe", name)
                and verify(message(version, size, digest), bytes.fromhex(info["signature"]))):
            return
        if number(version) <= number(desktop.VERSION):
            shutil.rmtree(self.folder, ignore_errors=True)   # schon installiert
            return
        if not desktop.installed():
            self._report(version, None)
            return
        path = os.path.join(self.folder, "Setup.exe")
        if not self._complete(path, size, digest):
            self._download(source() + urllib.parse.quote(name), path, size)
            if not self._complete(path, size, digest):
                os.remove(path)
                return
        self._report(version, path)

    def _report(self, version, setup):
        if not self.stopped:
            self.setup = setup
            self.found = {"version": version, "auto": setup is not None}

    @staticmethod
    def _complete(path, size, digest):
        if not os.path.isfile(path) or os.path.getsize(path) != size:
            return False
        with open(path, "rb") as f:
            return hashlib.file_digest(f, "sha256").hexdigest() == digest

    def _download(self, url, path, size):
        os.makedirs(self.folder, exist_ok=True)
        with urllib.request.urlopen(url, timeout=30) as answer, open(path + ".part", "wb") as f:
            while not self.stopped and f.tell() <= size and (block := answer.read(1 << 16)):
                f.write(block)
        os.replace(path + ".part", path)

    def install(self):
        """Erst aufrufen, wenn alles gespeichert ist: Das Setup wartet auf das Ende des Spiels."""
        if self.setup:
            desktop.start_setup(self.setup)
