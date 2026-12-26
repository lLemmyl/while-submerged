"""Von Hand neu gebaute Formen für die Stufe „Ultra Ultra“: was auf dem Feld liegt und was darüber schwimmt. Jede ersetzt genau eine Form aus dem Spiel und trägt ihren Schlüssel.
blender -b -P richpack/finds.py -- FORMEN ZIEL name=SCHLÜSSEL [name=SCHLÜSSEL …]"""
import json
import math
import os
import random
import sys

SOURCE, TARGET, *JOBS = sys.argv[sys.argv.index("--") + 1:]
sys.argv = [sys.argv[0], "--", TARGET, SOURCE]; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils.kdtree import KDTree
from forms import Dice, Mesh, ball, cells, change, fbm, join, melt, noise, normals, push, shade, slim, smooth, tube  # noqa: E402

TAU = math.tau


def old(key):
    """Die Form, wie sie heute im Spiel ist: Werte je Ecke"""
    note = json.load(open(f"{SOURCE}/{key}.json", encoding="utf-8")); raw = open(f"{SOURCE}/{key}.bin", "rb").read(); count = int(key.split("_")[0]); at, data = 0, {}
    for name, wide in note["attr"]: data[name] = np.frombuffer(raw, "<f4", count * wide, at).reshape(-1, wide).astype(float); at += count * wide * 4
    return data


def store(key, mesh, color, ao=None, reach=0.1, floor=False, skip=()):
    """color: je Ecke. Alles andere, was die alte Form je Ecke wusste (wie sie sich bewegt), kommt vom nächsten alten Punkt"""
    data, out = old(key), {}; tree = KDTree(len(data["position"]))
    for i, q in enumerate(data["position"]): tree.insert(q, i)
    tree.balance(); extra = [n for n in data if n not in ("position", "normal", "uv", "color", *skip)]
    if extra:
        found = [tree.find_n(q, 4) for q in mesh.p]
        for n in extra: out[f"a_{n}"] = np.array([sum(data[n][i] / (d + 1e-5) for _, i, d in f) / sum(1 / (d + 1e-5) for _, _, d in f) for f in found], np.float32)
    if "color" in data: out["a_color"] = np.clip(color, 0, None).astype(np.float32)
    f = np.asarray(mesh.f, np.uint32); ao = shade(mesh, reach=reach, floor=floor) if ao is None else ao
    np.savez(f"{TARGET}/{key}.npz", p=mesh.p, n=normals(mesh), f=f, ao=np.asarray(ao, np.float32), worn=np.zeros(len(mesh.p), np.float32), **out); print("NEU", key, len(f), "Dreiecke", np.round(mesh.p.min(0), 3), np.round(mesh.p.max(0), 3), flush=True)


def make_nodule(key):
    m = ball(5); m.f = np.asarray(m.f); m.p = m.p * (0.98 + 0.30 * fbm(m.p * 1.0 + 3, 3, 4))[:, None] * [1.06, 0.94, 1.0]
    big, _, r = cells(m.p * 2.7, 3, 0.9); push(m, 0.13 * np.sqrt(np.clip(1 - (big / 0.80) ** 2, 0, 1)) - 0.05); small, _, r2 = cells(m.p * 6.8, 9, 0.9); push(m, 0.050 * np.sqrt(np.clip(1 - (small / 0.75) ** 2, 0, 1)) * (0.5 + r2) - 0.02); push(m, 0.02 * fbm(m.p * 13, 2, 3))
    m = slim(m, 4200); store(key, m, None, reach=0.35)


def make_crystal(key):
    """Bergkristalle: sechs ungleich breite Seiten, eine Spitze aus sechs ungleichen Flächen, viele kleine um die großen"""
    rnd = random.Random(12); points, faces = [], []
    def spike(x, z, r, h, lean, way):
        n = len(points); angles = [k * TAU / 6 + rnd.uniform(-0.16, 0.16) + way for k in range(6)]; wide = [r * rnd.uniform(0.86, 1.12) for _ in range(6)]; tip = np.array([rnd.uniform(-0.25, 0.25) * r, h, rnd.uniform(-0.25, 0.25) * r]); c, s = math.cos(lean), math.sin(lean)
        def put(p):
            a, b, d = p; a, b = a * c + b * s, -a * s + b * c; points.append([x + a * math.cos(way) - d * math.sin(way), b - 0.02, z + a * math.sin(way) + d * math.cos(way)])
        for level, grow in ((0, 0.82), (0.45, 0.97), (1, 1.0)):
            for a, w in zip(angles, wide): put((math.cos(a) * w * grow, (h - r * 1.15 * (1 + 0.55 * math.cos(a * 3 + way * 5))) * level if level == 1 else h * 0.5 * level, math.sin(a) * w * grow))
        put(tip)
        for level in range(2): faces.extend((n + level * 6 + k, n + level * 6 + 6 + k, n + level * 6 + 6 + (k + 1) % 6, n + level * 6 + (k + 1) % 6) for k in range(6))
        faces.extend((n + 12 + k, n + 18, n + 12 + (k + 1) % 6) for k in range(6))
    spike(0, 0, 0.115, 0.62, 0.05, 0.3); spike(0.10, 0.05, 0.078, 0.41, 0.42, 0.4); spike(-0.10, 0.07, 0.072, 0.37, 0.45, 2.5); spike(-0.05, -0.12, 0.066, 0.33, 0.42, 4.3); spike(0.09, -0.09, 0.052, 0.26, 0.55, 5.6); spike(0.02, 0.13, 0.05, 0.27, 0.40, 1.5)
    for k in range(20): a = k * 2.399; d = rnd.uniform(0.11, 0.24); spike(math.cos(a) * d, math.sin(a) * d, rnd.uniform(0.016, 0.034), rnd.uniform(0.07, 0.17), rnd.uniform(0.25, 0.85), a)
    m = Mesh(np.array(points), faces); m = change(m, ("BEVEL", {"width": 0.0022, "segments": 1, "limit_method": "ANGLE"}), ("TRIANGULATE", {}), carry=False); store(key, m, np.repeat((0.55 + 0.45 * smooth(m.p[:, 1], 0.0, 0.25))[:, None], 3, 1), reach=0.12, floor=True)


for job in JOBS: name, key = job.split("=", 1); globals()[f"make_{name}"](key)
