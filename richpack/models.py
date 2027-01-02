"""Packt die verfeinerten Formen aus polish.py in eine Datei für das Spiel. py -3.11 richpack/models.py ORDNER [ORDNER …]     Was in einem späteren Ordner liegt, ersetzt das aus den früheren."""
import glob
import json
import os
import sys

import numpy as np

target = os.path.join(os.path.dirname(__file__), "..", "web", "rich")
index, blob = {}, bytearray()


def add(kind, data):
    while len(blob) % 4: blob.append(0)
    start = len(blob); blob.extend(data.astype("<" + kind).tobytes()); return [kind, start]


def order(f, count):
    """Nachbarn hintereinander, und die Ecken in der Reihenfolge, in der sie gebraucht werden. Das spart der Grafikkarte Arbeit"""
    f = f[np.argsort(f.min(1), kind="stable")]; first = np.full(count, count * 9); flat = f.ravel(); np.minimum.at(first, flat, np.arange(len(flat))); rank = np.argsort(first, kind="stable"); place = np.empty(count, int); place[rank] = np.arange(count); return place[f], rank[:int((first < count * 9).sum())]


def packed(v, most, kind):
    low, size = v.min(0), np.ptp(v, axis=0); return {"wide": v.shape[1], "low": [round(float(x), 5) for x in low], "size": [round(float(x), 5) for x in size], "at": add(kind, np.round((v - low) / np.maximum(size, 1e-9) * most))}


def rims(p, f, n):
    """1, wo eine Kante so scharf ist, dass dort der Lack abplatzt (etwa 5 mm Rundung), 0 auf Flächen und an dicken Rohren"""
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); d = p[e[:, 1]] - p[e[:, 0]]; far = (d * d).sum(1) + 1e-12; bend = -(d * n[e[:, 0]]).sum(1) * 2 / far; w = np.sqrt(far); s, c = np.zeros(len(p)), np.zeros(len(p))
    np.add.at(s, e[:, 0], np.clip(bend, -900, 900) * w); np.add.at(c, e[:, 0], w); return np.clip(s / np.maximum(c, 1e-12) * 0.0075 - 0.30, 0, 1)


found = {os.path.basename(path)[:-4]: path for folder in sys.argv[1:] for path in glob.glob(f"{folder}/*.npz")}
for key, path in sorted(found.items()):
    m = dict(np.load(path)); m["worn"] = rims(m["p"], m["f"].astype(int), m["n"]); f, rank = order(m["f"].astype(int), len(m["p"])); pad = np.zeros((len(rank), 1)); a = {"position": packed(m["p"][rank], 65535, "u2")}
    for name in m:
        if name.startswith("a_"): v = np.maximum(m[name][rank], 0) if name == "a_color" else m[name][rank]; a[name[2:]] = {**packed(np.sqrt(v), 255, "u1"), "root": 1} if name == "a_color" else packed(v, 65535, "u2")
    n = len(rank); index[key] = {"n": n, "i": int(f.size), "a": a, "normal": add("i1", np.round(np.concatenate([m["n"][rank], pad], 1) * 127)),
        "wear": add("u1", np.round(np.concatenate([1 - m["ao"][rank, None], m["worn"][rank, None], m["scaly"][rank, None] if "scaly" in m else pad, pad], 1) * 255)), "f": add("u2" if n < 65536 else "u4", f)}
with open(f"{target}/models.bin", "wb") as f: f.write(blob)
with open(f"{target}/models.json", "w") as f: json.dump(index, f, separators=(",", ":"))
print(len(index), "Formen", round(sum(e["i"] for e in index.values()) / 3e6, 2), "Mio Dreiecke", round(len(blob) / 1e6, 1), "MB")
