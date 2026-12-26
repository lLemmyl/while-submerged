"""Packt die Formen aus forms.py in eine Datei für das Spiel. py -3.11 richpack/pack.py ORDNER"""
import glob
import json
import os
import sys

import numpy as np

target = os.path.join(os.path.dirname(__file__), "..", "web", "rich")
index, blob = {}, bytearray()


def add(data):
    while len(blob) % 4: blob.append(0)
    start = len(blob); blob.extend(data.tobytes()); return start


for path in sorted(glob.glob(f"{sys.argv[1]}/*.npz")):
    m = np.load(path); p, low = m["p"], m["p"].min(0); size = m["p"].max(0) - low
    order = np.argsort(m["f"].min(1), kind="stable")   # Nachbarn hintereinander, das spart der Grafikkarte Arbeit
    index[os.path.basename(path)[:-4]] = {"n": len(p), "low": [round(float(v), 5) for v in low], "size": [round(float(v), 5) for v in size],
        "p": add(np.round((p - low) / np.maximum(size, 1e-9) * 65535).astype("<u2")), "normal": add(np.round(m["n"] * 127).astype("i1")),
        "c": add(np.round(np.sqrt(m["c"]) * 255).astype("u1")), "f": add(m["f"][order].astype("<u4")), "i": int(m["f"].size)}
with open(f"{target}/forms.bin", "wb") as f: f.write(blob)
with open(f"{target}/forms.json", "w") as f: json.dump(index, f, separators=(",", ":"))
print(len(index), "Formen", round(len(blob) / 1e6, 1), "MB")
