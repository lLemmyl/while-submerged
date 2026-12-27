"""Dinge aus dem Stationsbau für die Stufe „Ultra Ultra“, gebaut mit den Werkzeugen aus diver.py.      blender -b -P richpack/things.py -- FORMEN ZIEL [bag …]"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import diver as d
from diver import COAL, STEEL, TAU, Build, block, curve, hose, lathe, paint, strap, tri  # noqa: E402
from forms import Mesh, fbm, smooth, tube  # noqa: E402

d.KEYS |= {"bag": "7296_2432_-11_-1_-11_11_36_11"}


def make_bag():
    """Hebesack: acht Bahnen aus beschichtetem Gewebe, prall von Luft, unten in Falten gerafft, Gurte über den Nähten"""
    rows = curve([(0.050, 0.098), (0.072, 0.13), (0.125, 0.22), (0.185, 0.34), (0.215, 0.45), (0.205, 0.56), (0.155, 0.65), (0.080, 0.70), (0.012, 0.7165)], 96); n, m = len(rows), 176; b = Build()
    def skin(a, k, out=0.0):
        r, y = np.interp(k, np.arange(n), rows[:, 0]), np.interp(k, np.arange(n), rows[:, 1]); s = a / TAU * 8; e = np.abs(s - np.round(s)); low, top = smooth(y, 0.30, 0.10), smooth(y, 0.60, 0.71)
        r = r * (1 - 0.085 * np.exp(-(e / 0.085) ** 2) * (1 - 0.4 * top) + 0.020 * np.cos(s * TAU) * -1) + (0.0075 * low + 0.0035 * top) * np.sin(a * 24 + 2.2 * fbm(np.stack([np.sin(a) * 2, np.cos(a) * 2, y * 5], -1), 2, 3) * TAU) * np.minimum(1, r / 0.06)
        tight = np.exp(-(e / 0.16) ** 2) * (1 - np.exp(-(e / 0.03) ** 2)); r = r + tight * 0.0034 * np.sin(y * 260 + 5 * np.sin(a * 3)) * smooth(y, 0.14, 0.25) + 0.0030 * (fbm(np.stack([np.sin(a) * 3.1, np.cos(a) * 3.1, y * 9], -1), 3, 8) - 0.5) + out; return np.stack([np.sin(a) * r, y, np.cos(a) * r], -1)
    a, k = np.meshgrid(np.arange(m) * TAU / m, np.arange(n)); a, k = a.ravel(), k.ravel(); p = skin(a, k); f = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n - 1) for j in range(m)] + [tuple(range((n - 1) * m, n * m))]
    y = p[:, 1]; old = fbm(p * 9, 3, 5); c = paint("#d79a22") * (0.80 + 0.40 * old)[:, None]; band = (smooth(y, 0.418, 0.421) * smooth(y, 0.462, 0.459))[:, None]; c = c * (1 - band) + paint("#8e2f1c") * (0.8 + 0.4 * old)[:, None] * band; wet = (smooth(y, 0.19, 0.11) * 0.45)[:, None]; b.add(tri(Mesh(p, f)), c * (1 - wet) + paint("#4a4a30") * wet)
    for s in range(8):   # Gurte auf den Nähten, unten laufen sie frei zum Schäkel
        k = np.linspace(0.5, n - 3, 60); at = s / 8 * TAU; mid = skin(np.full(60, at), k, 0.0006); side = np.array([math.cos(at), 0, -math.sin(at)]); out = np.array([math.sin(at), 0.0, math.cos(at)]); free = np.linspace(0, 1, 14)[:-1, None]; hook = np.array([0.006 * math.sin(at), 0.020, 0.006 * math.cos(at)]); line = np.concatenate([hook + (mid[0] - hook) * free, mid]); w = np.interp(np.arange(len(line)), [0, 13, 20], [0.0022, 0.0052, 0.0068]); rows_ = [line - side * w[:, None], line - side * w[:, None] + out * 0.0018, line + side * w[:, None] + out * 0.0018, line + side * w[:, None]]; q = np.stack(rows_, 1).reshape(-1, 3); L = len(line)
        b.add(tri(Mesh(q, [(i * 4 + j, i * 4 + (j + 1) % 4, (i + 1) * 4 + (j + 1) % 4, (i + 1) * 4 + j)[::-1] for i in range(L - 1) for j in range(4)])), COAL * 1.6)
    ring = np.array([(math.sin(t) * 0.0525, 0.099, math.cos(t) * 0.0525) for t in np.linspace(0, TAU, 60)]); b.add(tri(tube(ring, np.full(60, 0.0058), 10, cap=False)), COAL * 1.2)
    bow = np.array([(0.0125 * math.sin(t), 0.012 - 0.0135 * math.cos(t) * (1.35 if math.cos(t) > 0 else 0.8), 0) for t in np.linspace(-2.4, 2.4, 40)]); b.add(tri(tube(bow, np.full(40, 0.0036), 10)), STEEL * 0.8); b.add(lathe([(0, -0.0165), (0.0050, -0.0165), (0.0050, -0.0115), (0.0030, -0.0110), (0.0030, 0.0110), (0.0050, 0.0115), (0.0050, 0.0165), (0, 0.0165)], 14, (0, 0.0215, 0), "x"), STEEL * 0.7)
    top = skin(np.array([0.39]), np.array([80.0]))[0]; b.add(lathe([(0, 0), (0.0155, 0.0005), (0.0165, 0.004), (0.0120, 0.0065), (0.0085, 0.0070), (0.0080, 0.0130), (0, 0.0135)], 28, (0, 0, 0)), COAL); q = b.parts[-1]; out = np.array([math.sin(0.39) * 0.62, 0.78, math.cos(0.39) * 0.62]); out /= np.linalg.norm(out); u = np.cross(out, [0, 1, 0.1]); u /= np.linalg.norm(u); v = np.cross(u, out); q.p = top - out * 0.002 + q.p[:, :1] * u + q.p[:, 1:2] * out + q.p[:, 2:] * v   # Ablassventil, daran die Leine
    b.add(hose([top + out * 0.012, skin(np.array([0.42]), np.array([66.0]), 0.004)[0], skin(np.array([0.40]), np.array([40.0]), 0.003)[0], skin(np.array([0.36]), np.array([12.0]), 0.004)[0], (0.03, 0.05, 0.075)], 0.0014, 70, 0, 6), paint("#8e2f1c"))
    for at in (1.18, 1.18 + math.pi): a, k = np.meshgrid(np.linspace(at - 0.15, at + 0.15, 12), np.linspace(38, 47, 9)); q = skin(a.ravel(), k.ravel(), 0.0012); b.add(tri(Mesh(q, [(i * 12 + j, i * 12 + j + 1, (i + 1) * 12 + j + 1, (i + 1) * 12 + j) for i in range(8) for j in range(11)])), paint("#cfc9b4") * np.where((np.abs(k.ravel() - 42.5) < 1.2) & (np.abs(a.ravel() - at) < 0.10), 0.12, 0.85)[:, None])   # Schild mit Tragkraft
    b.store("bag", 0.08)


for job in d.JOBS or ["bag"]: globals()[f"make_{job}"]()
