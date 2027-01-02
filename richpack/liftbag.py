"""Hebeballon für den Bau der Station, Stufe „Tiefsee“: schwerer Kunststoffstoff aus acht Bahnen, vernähte Gurte, Falten, Ablassventil. Der Nullpunkt ist der Haken.
blender -b -P richpack/liftbag.py -- FORMEN ZIEL"""
import math
import os
import sys

sys.argv = sys.argv[:sys.argv.index("--") + 3]; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from seaturtle import TAU, Body, bell, fbm, lerp, noise, paint, quads, smooth  # noqa: E402

V = np.array; GORES = 8
CLOTH, RED, STRAP, THREAD, RUBBER, STEEL = map(paint, ("#d59a1e", "#8f2a1c", "#1d2226", "#c9c2a8", "#15191b", "#7d868a"))


def spin(rows, around=40, at=(0, 0, 0)):
    r, y = V(rows, float).T; a = np.arange(around) * TAU / around; p = np.stack([np.outer(r, np.sin(a)), np.repeat(y[:, None], around, 1), np.outer(r, np.cos(a))], -1).reshape(-1, 3) + at; return p, quads(len(r), around)


def rod(points, radius, around=12, flat=1.0, side=None):
    """Rundes oder flaches Band entlang einer Linie"""
    c = V(points, float); t = np.gradient(c, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; u = np.cross(t, V([0, 1, 0.01]) if side is None else side); u /= np.linalg.norm(u, axis=1)[:, None]; w = np.cross(u, t); a = np.arange(around) * TAU / around
    return (c[:, None] + (u[:, None] * np.cos(a)[None, :, None] + w[:, None] * np.sin(a)[None, :, None] * flat) * radius).reshape(-1, 3), quads(len(c), around)


def make():
    b = Body(); N, M = 420, 720; line = V([[0.056, 0.098], [0.074, 0.130], [0.100, 0.172], [0.128, 0.222], [0.160, 0.282], [0.187, 0.345], [0.206, 0.405], [0.215, 0.462], [0.211, 0.520], [0.196, 0.572], [0.168, 0.620], [0.128, 0.659], [0.080, 0.687], [0.034, 0.700], [0.0, 0.7015]]); k = np.linspace(0, 1, len(line)); from_ = np.linspace(0, 1, N); 
    def curve(j):   # weiche Linie durch die Punkte
        m = np.gradient(line[:, j], k); i = np.clip((from_ * (len(k) - 1)).astype(int), 0, len(k) - 2); u = from_ * (len(k) - 1) - i; h = k[1]; return (2 * u ** 3 - 3 * u ** 2 + 1) * line[i, j] + (u ** 3 - 2 * u ** 2 + u) * h * m[i] + (3 * u ** 2 - 2 * u ** 3) * line[i + 1, j] + (u ** 3 - u ** 2) * h * m[i + 1]
    r, y = np.maximum(curve(0), 0), curve(1); a = np.arange(M) * TAU / M; R, A = np.meshgrid(r, a, indexing="ij"); Y = np.repeat(y[:, None], M, 1); T_ = np.repeat(from_[:, None], M, 1); g = (A / TAU * GORES) % 1; off = np.minimum(g, 1 - g); arc = off / GORES * TAU * R; C, S = np.cos(A), np.sin(A); Q = np.stack([S * R, Y, C * R], -1).reshape(-1, 3)
    belt = smooth(arc, 0.0098, 0.0082) * smooth(T_, 0.985, 0.95); pull = np.exp(-(arc / 0.030) ** 2); low, high = smooth(T_, 0.36, 0.02), smooth(T_, 0.70, 0.98)
    fold = noise(np.stack([A * 9, T_ * 3.0, 0 * A], -1).reshape(-1, 3), 4).reshape(N, M); fold2 = noise(np.stack([A * 23, T_ * 5.0, 0 * A + 3], -1).reshape(-1, 3), 7).reshape(N, M); puck = np.sin(T_ * 260 + 3 * noise(Q * 20, 2).reshape(N, M)) * np.exp(-((arc - 0.013) / 0.007) ** 2); dent = fbm(Q * 5, 3, 9).reshape(N, M)
    d = -0.020 * pull * smooth(T_, 0.02, 0.2) * smooth(T_, 1.0, 0.85) + (0.012 * fold + 0.005 * fold2) * low + (0.0060 * fold + 0.0035 * fold2) * high * smooth(T_, 1.0, 0.93) + 0.0011 * puck + 0.0045 * dent + 0.0034 * belt; band = smooth(np.abs(Y - 0.445), 0.0145, 0.0125); d = d + 0.0022 * band * (1 - belt)
    cross = noise(np.stack([A * 6 + T_ * 14, T_ * 22 - A * 2, 0 * A], -1).reshape(-1, 3), 12).reshape(N, M); d = d + 0.0022 * smooth(np.abs(cross), 0.05, 0.0) * (1 - belt)   # Knitterlinien
    P = np.stack([S * np.maximum(R + d * smooth(R, 0, 0.05), 0), Y + d * high * 0.6, C * np.maximum(R + d * smooth(R, 0, 0.05), 0)], -1).reshape(-1, 3)
    c = CLOTH * (0.80 + 0.45 * fbm(Q * 9, 4, 3))[:, None]; c = lerp(c, RED * (0.8 + 0.5 * fbm(Q * 16, 3, 5))[:, None], band.ravel()); c = lerp(c, CLOTH * 0.42, 0.55 * smooth(fbm(Q * 4 + 3, 4, 6), 0.05, 0.28)); c = lerp(c, paint("#6b6a45"), 0.65 * smooth(Q[:, 1] + 0.09 * fbm(Q * 9, 3, 2), 0.27, 0.10)); worn = smooth(fbm(Q * 26, 4, 8), 0.20, 0.30) * smooth(np.abs(cross).ravel(), 0.16, 0.02); c = lerp(c, paint("#e4d6a4"), worn * 0.6)
    weave = 0.85 + 0.25 * np.sin(T_ * 900).ravel() * np.sin(arc * 5200).ravel(); c = lerp(c, STRAP * weave[:, None] * (0.8 + 0.8 * fbm(Q * 30, 3, 4))[:, None], belt.ravel()); stitch = belt * smooth(np.abs(arc - 0.0066), 0.0011, 0.0004) * (np.sin(T_ * 420) > -0.35); c = lerp(c, THREAD * 0.8, stitch.ravel() * 0.9); hem = smooth(T_, 0.030, 0.022); c = lerp(c, STRAP * 1.6, hem.ravel() * 0.85)
    b.add(P, quads(N, M), c, 0.0, 21000)
    for i in range(GORES):   # Gurte vom Saum zum Schäkel, unter Zug gerade, jeder ein wenig anders
        t = i * TAU / GORES; o = V([math.sin(t), 0, math.cos(t)]); u = np.linspace(0, 1, 18)[:, None]; way = (o * 0.0575 + [0, 0.135, 0]) * (1 - u) + (o * 0.0105 + [0, 0.022, 0]) * u + o * 0.004 * np.sin(u * math.pi) * (0.3 + 0.7 * math.sin(i * 2.7)); p, f = rod(way, 0.0072, 8, 0.22, V([math.sin(t), 0.0, math.cos(t)])); b.add(p, f, STRAP * (0.9 + 0.5 * fbm(p * 60, 2, i))[:, None], 0.0, 260)
    t = np.linspace(0, TAU * 1.0, 40); p, f = rod(np.stack([0.0165 * np.sin(t), 0.018 + 0.0165 * np.cos(t), 0 * t], 1), 0.0040, 10); b.add(p, f, STEEL * (0.7 + 0.8 * fbm(p * 90, 3, 1))[:, None], 0.6, 700)
    p, f = spin([(0.0, 0.7010), (0.030, 0.7010), (0.0315, 0.7045), (0.0300, 0.7085), (0.0200, 0.7100), (0.0190, 0.7165), (0.0130, 0.7200), (0.0, 0.7205)], 36); b.add(p, f, RUBBER * 1.5, 0.0, 500)   # Ablassventil
    q = np.linspace(0, 1, 160); pr, py = curve(0)[::-1], curve(1)[::-1]; keep = (pr > 0.012) & (py > 0.13); pr, py = pr[keep], py[keep]; run = np.linspace(0, 1, len(pr)); tt = 0.41 + 0.05 * np.sin(run * 5.0) * run   # Reißleine: liegt auf der Bahn, hängt unten frei
    away = pr + 0.0045 + 0.006 * run; on = np.stack([np.sin(tt) * away, py + 0.006 * (1 - run), np.cos(tt) * away], 1); e, back = on[-1], on[-1] - on[-6]; back /= np.linalg.norm(back); w = np.linspace(0, 1, 60)[1:, None]; hang = e + back * 0.10 * w * (1 - 0.55 * w) + V([0, -0.17, 0]) * w ** 1.6 + V([0.004, 0, -0.006]) * np.sin(w * 7)
    way = np.concatenate([[[0.010, 0.7150, 0.012]], on[::3], hang]); p, f = rod(way, 0.0021, 8); twist = np.repeat(np.arange(len(way)), 8) * 1.9 + np.tile(np.arange(8), len(way)) * TAU / 8; b.add(p, f, RED * (1.0 + 0.5 * np.sin(twist))[:, None], 0.0, 1700)
    o = way[-1]; p, f = rod([o + [-0.026, -0.002, 0], o + [-0.012, 0, 0], o + [0.012, 0, 0], o + [0.026, -0.002, 0]], 0.0058, 12, 1.0, V([0, 1, 0.01])); b.add(p, f, RUBBER * 1.8, 0.0, 120)   # Griffholz
    b.store("liftbag", 0.12)


make()
