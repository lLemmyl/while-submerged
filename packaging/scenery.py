"""Packt web/rich zum Bildpaket für „Ultra Ultra“ und schreibt Name, Größe und Fingerabdruck in game/scenery.py.

Aufruf: python packaging/scenery.py. Das Paket liegt danach in dist/ und gehört in die Veröffentlichung „ultra-ultra“.
"""
import hashlib
import os
import re
import tarfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RICH, DIST = os.path.join(ROOT, "web", "rich"), os.path.join(ROOT, "dist")


def main():
    os.makedirs(DIST, exist_ok=True)
    rough = os.path.join(DIST, "scenery.part")

    def plain(entry):   # gleicher Inhalt, gleiches Paket: ohne Uhrzeit und Namen vom eigenen Rechner
        entry.uid = entry.gid = entry.mtime = 0
        entry.uname = entry.gname = ""
        entry.mode = 0o644
        return entry
    with tarfile.open(rough, "w:xz", preset=6) as pack:
        for name in sorted(os.listdir(RICH)):
            pack.add(os.path.join(RICH, name), name, filter=plain)
    with open(rough, "rb") as f:
        digest = hashlib.file_digest(f, "sha256").hexdigest()
    size, name = os.path.getsize(rough), f"While-Submerged-Ultra-Ultra-{digest[:12]}.tar.xz"
    os.replace(rough, os.path.join(DIST, name))
    path = os.path.join(ROOT, "game", "scenery.py")
    with open(path, encoding="utf-8", newline="") as f:
        text = f.read()
    for key, value in (("NAME", f'"{name}"'), ("SIZE", size), ("SHA256", f'"{digest}"')):
        text = re.sub(rf"(?m)^{key} = [^\r\n]*", f"{key} = {value}", text, count=1)
    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(text)
    print(name, round(size / 1e6, 1), "MB")


if __name__ == "__main__":
    main()
