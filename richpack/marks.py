"""Die Wahrzeichen der Abschnitte für die Stufe „Tiefsee“. Maße und Plätze wie in web/js/landmarks.js.
blender -b -P richpack/marks.py -- FORMEN ZIEL [plane bones clam clam_mantle rig anchor buoys]"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import diver as d
from diver import STEEL, TAU, block, curve, hose, lathe, paint, tri  # noqa: E402
from forms import Mesh, ball, cells, fbm, normals, smooth, tube  # noqa: E402
wanted, d.JOBS = d.JOBS, ["nothing"]
import workshop as w  # noqa: E402
from workshop import Yard, outward, split, turned  # noqa: E402

V = np.array
DARK, RUST, PALE, CREAM, RED, IRON, BRASS = map(paint, ("#2c3338", "#6a3a22", "#a3aaa4", "#b9a67c", "#a5301e", "#7d4a34", "#a98a4a"))
MOSS = paint("#4c5a34")


class Old(Yard):
    """Wie Yard, aber die Farbe darf von Ort und Richtung abhängen (tone), und Rost darf Löcher fressen (cut: True, wo etwas übrig bleibt)"""
    move = None

    def add(self, mesh, tone, cut=None, most=0.045, dent=0.0, rough=5.0, grain=0.0):
        m = tri(mesh) if not isinstance(mesh.f, np.ndarray) else mesh; p, _, f = split(np.asarray(m.p, float), np.zeros((len(m.p), 3)), np.asarray(m.f, int), most)
        n = normals(Mesh(p, f))
        if dent: p = p + n * (fbm(p * rough + 3.7, 3, 5)[:, None] * dent * 2)
        if cut is not None:
            f = f[cut(p[f].mean(1))]; used = np.unique(f); back = np.full(len(p), 0); back[used] = np.arange(len(used)); p, n, f = p[used], n[used], back[f]
            if not len(f): return
        c = tone(p, n) if callable(tone) else np.broadcast_to(np.asarray(tone, float), (len(p), 3)); q = p if self.move is None else self.move(p); self.done.append((q, np.clip(np.array(c), 0, 1), f, np.full(len(p), grain)))

    def rod(self, a, c, r, tone, sides=14, r1=None, **k):
        a, c = V(a, float), V(c, float); r1 = r if r1 is None else r1; self.turn(a, c, [(0, 0), (r, 0), (r + (r1 - r) * 0.5, 0.5), (r1, 1), (0, 1)], tone, sides, **k)

    def turn(self, a, c, rows, tone, sides=30, **k):
        """Gedrehtes Teil von a nach c. rows: [Radius, Weg von 0 bis 1]"""
        a, c = V(a, float), V(c, float); way = c - a; long = np.linalg.norm(way); way = way / long; u = np.cross(way, [0.2, 0.1, 1.0] if abs(way[2]) < 0.9 else [1.0, 0.1, 0]); u /= np.linalg.norm(u); v = np.cross(way, u); m = tri(lathe([(r, t * long) for r, t in rows], sides, (0, 0, 0), "y")); f = np.asarray(m.f)
        if np.dot(np.cross(u, way), v) < 0: f = f[:, ::-1]
        self.add(Mesh(a + m.p[:, :1] * u + m.p[:, 1:2] * way + m.p[:, 2:3] * v, f), tone, **k)

    def beam(self, a, c, wide, thick, tone, up=(0, 1, 0), **k):
        """Winkelprofil von a nach c: zwei Flansche"""
        a, c, up = V(a, float), V(c, float), V(up, float); way = c - a; long = np.linalg.norm(way); way /= long; s = np.cross(way, up); s /= np.linalg.norm(s); t = np.cross(s, way); shape = V([(0, 0), (wide, 0), (wide, thick), (thick, thick), (thick, wide), (0, wide)]); p = V([a + way * long * e + s * x + t * y for e in np.linspace(0, 1, max(2, int(long / 0.2))) for x, y in shape]); n = len(p) // 6
        f = [(i * 6 + j, i * 6 + (j + 1) % 6, i * 6 + 6 + (j + 1) % 6, i * 6 + 6 + j) for i in range(n - 1) for j in range(6)] + [(0, 1, 2, 3), (0, 3, 4, 5)] + [tuple((n - 1) * 6 + j for j in q) for q in ((3, 2, 1, 0), (5, 4, 3, 0))]; m = tri(Mesh(p, f)); g = np.asarray(m.f); e = m.p[g]; vol = np.einsum("ij,ij->", e[:, 0] - a, np.cross(e[:, 1] - a, e[:, 2] - a)); self.add(Mesh(m.p, g if vol > 0 else g[:, ::-1]), tone, **k)

    def end(self, name, most, reach=0.3):
        """Wie store(), unter dem Namen mark-…"""
        self.store(name, most, reach); os.replace(f"{d.TARGET}/yard-{name}.npz", f"{d.TARGET}/mark-{name}.npz")


def aged(color, moss=0.75, rust=0.8, size=1.0):
    """Jahrzehnte unter Wasser: Farbe blättert, Rost läuft herunter, oben wachsen Algen"""
    color = np.asarray(color, float)
    def tone(p, n):
        a, b, c = fbm(p * 1.7 * size, 4, 1), fbm(p * 5.1 * size + 7, 4, 2), fbm(p * [7, 1.2, 7] * size, 3, 3); base = color * (0.80 + 0.35 * b[:, None]); bare = smooth(b + 0.35 * a, 0.10, 0.17)[:, None] * rust; edge = np.exp(-((b + 0.35 * a - 0.10) / 0.03) ** 2)[:, None] * rust; out = base * (1 - bare) + (RUST * (0.75 + 0.9 * np.clip(c + 0.4, 0, 1))[:, None]) * bare; out = out * (1 - 0.45 * edge)
        run = smooth(c, 0.08, 0.30)[:, None] * 0.45 * rust; out = out * (1 - run) + RUST * 0.9 * run; g = (smooth(n[:, 1] + a * 0.9, 0.35, 1.0) * smooth(a + 0.4 * c, -0.05, 0.25))[:, None] * moss; return out * (1 - g) + MOSS * (0.8 + 0.8 * np.clip(b, 0, 1))[:, None] * g
    return tone


# ------------------------------------------------------------------------------------------------ Flugzeug
def make_plane():
    b = Old(); rows = V([[-3.1, 0.05, 0.12], [-2.6, 0.13, 0.24], [-1.6, 0.30, 0.40], [-0.6, 0.47, 0.55], [0.4, 0.55, 0.62], [1.2, 0.55, 0.58], [1.75, 0.52, 0.52], [1.86, 0.50, 0.50]]); line = curve(rows, 260); X = line[:, 0]
    wide = lambda x: np.interp(x, X, line[:, 1]); high = lambda x: np.interp(x, X, line[:, 2]); pw = lambda q: np.sign(q) * np.abs(q) ** 0.82
    at = lambda x, a, out=0.0: np.stack([x, pw(np.cos(a)) * (high(x) + out), pw(np.sin(a)) * (wide(x) + out)], -1)
    # Kippung am Ende wie im Spiel: Euler (0.10, 0, -0.13), 0.62 hoch
    cx, sx, cz, sz = math.cos(0.10), math.sin(0.10), math.cos(-0.13), math.sin(-0.13); T = V([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ V([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]); b.move = lambda p: p @ T.T + [0, 0.62, 0]
    hole = lambda p: fbm(p * 1.9 + 21, 3, 9) + 0.30 * fbm(p * 7 + 4, 2, 8); cockpit = lambda p: (np.abs(p[:, 0] - 0.36) < 0.60) & (p[:, 1] > 0.40) & (np.abs(p[:, 2]) < 0.335 - 0.10 * np.abs(p[:, 0] - 0.36))
    keep = lambda p: ~(((hole(p) > 0.235) & (p[:, 0] < 1.35) & (p[:, 0] > -2.6)) | cockpit(p))
    def skin(p, n):
        x, y = p[:, 0], p[:, 1]; red = (x > 1.45) | (np.abs(y - 0.02) < 0.085) | (x < -2.2); c = np.where(red[:, None], RED * 1.1, CREAM); c = aged(1.0)(p, n) * c
        return c * (1 - 0.65 * smooth(hole(p), 0.12, 0.235)[:, None]) + RUST * 0.5 * smooth(hole(p), 0.12, 0.235)[:, None]
    n, m = 560, 260; xs = np.linspace(-3.1, 1.86, n); A = np.arange(m) * TAU / m; ribs = np.arange(-2.8, 1.8, 0.36); G, H = np.meshgrid(xs, A, indexing="ij"); out = -0.0045 * sum(np.exp(-((G - r) / 0.007) ** 2) for r in ribs) - 0.004 * sum(np.exp(-(((H - q + math.pi) % TAU - math.pi) * 0.5 / 0.006) ** 2) for q in np.arange(8) * TAU / 8 + 0.39) + 0.010 * fbm(np.stack([G.ravel() * 2.2, np.cos(H).ravel() * 1.5, np.sin(H).ravel() * 1.5], 1), 3, 4).reshape(G.shape)
    f = V([(i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k) for i in range(n - 1) for k in range(m)]); f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); P = at(G, H, out).reshape(-1, 3); e = P[f]; f = f if np.einsum("ij,ij->", e.mean(1) * [0, 1, 1], np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0])) > 0 else f[:, ::-1]
    b.add(Mesh(P, f), skin, keep, 9); b.add(Mesh(at(G, H, out - 0.014).reshape(-1, 3), f[:, ::-1]), lambda p, n: aged(paint("#5b6a5c"), 0.3)(p, n) * 0.75, keep, 9)
    for r in ribs:   # Nieten außen, Spanten innen
        for o in (-0.022, 0.022):
            for q in np.arange(0, TAU, 0.075): s = at(V(r + o), V(q), 0.0); (keep(s[None])[0]) and b.add(lathe([(0, 0), (0.0062, 0), (0.0052, 0.0028), (0, 0.0044)], 7, (0, 0, 0), "y") if False else bump(s, V([0, math.cos(q), math.sin(q)]), 0.0062), skin, most=9)
        ring = at(np.full(90, r), np.linspace(0, TAU, 90), -0.040); b.add(tube(ring, np.full(90, 0.017), 8), aged(paint("#59645a"), 0.3), lambda p: ~cockpit(p) | (p[:, 1] < 0.42), 9)
    for q in np.arange(12) * TAU / 12 + 0.26: b.add(tube(at(np.linspace(-2.9, 1.7, 60), np.full(60, q), -0.030), np.full(60, 0.010), 7), aged(paint("#59645a"), 0.3), lambda p: ~cockpit(p), 9)
    # Tragfläche und Leitwerk: Rippen und Holme, darüber Haut mit Löchern
    def wing(span, chord, thick, place, color, torn, tail=False):
        S, U = 220, 56; s = np.linspace(-1, 1, S); u = (1 - np.cos(np.linspace(0, math.pi, U))) / 2; body = 5 * (0.2969 * np.sqrt(u) - 0.126 * u - 0.3516 * u ** 2 + 0.2843 * u ** 3 - 0.1015 * u ** 4); camber = 0.25 * u * (1 - u) * 4 * 0.5; e = (1 - 0.22 * np.abs(s)) * np.sqrt(np.clip(1 - np.abs(s) ** 14, 0.0006, 1)); rib = np.exp(-(((s[:, None] * 13) % 1 - 0.5) / 0.09) ** 2); parts = []
        for way in (1, -1):
            sag = 1 - 0.10 * (1 - rib) * np.sin(np.pi * u) ** 0.5; x = chord * e[:, None] * (1 - 2 * u[None]); y = thick * 2.0 * ((way * body[None] * 1.0 * sag) + camber[None] * (0 if tail else 1)) * e[:, None] ** 0.6 - (0.03 * thick) * np.exp(-((u[None] - 0.72) / 0.012) ** 2) * way * (np.abs(s[:, None]) > 0.45) * 10
            q = np.stack([x, y, np.repeat((s * span / 2)[:, None], U, 1)], 2).reshape(-1, 3); g = V([(i * U + k, i * U + k + 1, i * U + U + k + 1, i * U + U + k) for i in range(S - 1) for k in range(U - 1)]); g = np.concatenate([g[:, [0, 1, 2]], g[:, [0, 2, 3]]]); h = np.cross(q[g[:, 1]] - q[g[:, 0]], q[g[:, 2]] - q[g[:, 0]])[:, 1].sum(); parts.append((q, g if h * way > 0 else g[:, ::-1], way))
        gone = lambda p: ((hole(p * [1.0, 1, 0.8] + torn) > 0.20) | ((p[:, 2] > 0.44 * span + 0.12 * np.sin(p[:, 0] * 11) + 0.06 * np.sin(p[:, 0] * 37)) & (not tail)))
        tone = lambda p, n: aged(1.0)(p, n) * np.where(((np.abs(np.hypot(p[:, 0], np.abs(p[:, 2]) - 1.75) - 0.20) < 0.05) & (not tail))[:, None], CREAM * 1.1, color)
        for q, g, way in parts: local = q; e_ = local[g].mean(1); k = ~gone(e_); b.add(Mesh(place(local), g[k]), lambda p, n, inv=place: tone(p, n), None, 9); b.add(Mesh(place(local - [0, way * 0.006, 0]), g[k][:, ::-1]), aged(paint("#6b5a44"), 0.2), None, 9)
        for r in np.linspace(-0.94, 0.94, 19 if not tail else 9):
            if not tail and r > 0.90: continue
            k = 1 - 0.22 * abs(r); q = [(chord * k * (1 - 2 * t), thick * 2.0 * (o * 0.86 * np.interp(t, u, body) + (0 if tail else np.interp(t, u, camber))), r * span / 2) for t, o in [(t, 1) for t in np.linspace(0.01, 0.98, 22)] + [(t, -1) for t in np.linspace(0.98, 0.01, 22)]]; b.add(tube(place(V(q)), np.full(len(q), 0.0085), 6), aged(paint("#7a6748"), 0.3), None, 9)
        for t in (0.18, 0.60): b.add(tube(place(V([[chord * 0.95 * (1 - 2 * t), 0.012, z] for z in np.linspace(-span / 2 * 0.97, span / 2 * (0.97 if tail else 0.93), 30)])), np.full(30, 0.022 if not tail else 0.012), 10), aged(paint("#59645a"), 0.3), None, 9)
    c, s = math.cos(0.05), math.sin(0.05); wing(5.6, 0.46, 0.075, lambda p: np.asarray(p) @ V([[1, 0, 0], [0, c, -s], [0, s, c]]).T + [0.55, 1.12, 0.1], RED * 1.1, 0.0); wing(1.7, 0.30, 0.032, lambda p: np.asarray(p) + [-2.75, 0.22, 0], RED * 1.1, 5.0, True)
    wing(1.0, 0.31, 0.030, lambda p: np.stack([np.asarray(p)[:, 0] * (1 - 0.35 * (np.asarray(p)[:, 2] + 0.5)) - 2.78 - 0.10 * (np.asarray(p)[:, 2] + 0.5), np.asarray(p)[:, 2] + 0.62, np.asarray(p)[:, 1]], 1), RED * 1.1, 9.0, True)
    old, grey = aged(DARK * 1.3), aged(PALE * 0.8)
    for q in (-1, 1):   # Streben im Profil, dazu Spanndrähte
        for a, c in (((0.85, 0.30, q * 0.5), (0.75, 1.08, q * 1.7)), ((0.2, 0.30, q * 0.5), (0.3, 1.08, q * 1.7))): b.turn(a, c, [(0, 0), (0.022, 0), (0.034, 0.08), (0.040, 0.5), (0.034, 0.92), (0.022, 1), (0, 1)], old, 24, dent=0.002); [b.add(block(tuple(p), (0.045, 0.012, 0.045), 0.006), old) for p in (a, c)]
        b.rod((0.85, 0.32, q * 0.5), (0.3, 1.06, q * 1.7), 0.0055, old, 8); b.rod((0.2, 0.32, q * 0.5), (0.75, 1.06, q * 1.7), 0.0055, old, 8); b.rod((-0.1, 0.45, q * 0.1), (0.35, 1.10, q * 0.25), 0.022, old); b.rod((1.0, 0.50, q * 0.1), (0.75, 1.10, q * 0.25), 0.022, old)
    # Schwimmer: Bootsform mit Kiel und Stufe
    for q in (1, -1):
        L, K = 130, 48; t = np.linspace(0, 1, L); x = 1.25 - 2.5 * t; fat = np.sin(np.clip(t, 0.002, 0.998) ** 0.62 * math.pi) ** 0.42; stp = np.where(t > 0.55, 0.045 * np.clip((0.95 - t) / 0.4, 0, 1), 0); a = np.arange(K) * TAU / K; P = np.stack([np.repeat(x[:, None], K, 1), np.where(np.cos(a)[None] > 0, 0.165, 0.215) * np.cos(a)[None] * np.where(np.cos(a)[None] < 0, 0.72 + 0.55 * (1 - np.abs(np.sin(a)[None])), 1) * fat[:, None] + stp[:, None] * (np.cos(a)[None] < -0.2), 0.20 * np.sign(np.sin(a)[None]) * np.abs(np.sin(a)[None]) ** 0.85 * fat[:, None]], 2).reshape(-1, 3); f = [(i * K + k, i * K + (k + 1) % K, (i + 1) * K + (k + 1) % K, (i + 1) * K + k) for i in range(L - 1) for k in range(K)] + [tuple(range(K))[::-1], tuple((L - 1) * K + k for k in range(K))]; m = outward(Mesh(P, f)); extra = [(V([[x0, 0.18, 0]]), 0.03) for x0 in (0.5, -0.4)]
        if q > 0: c1, s1, c2, s2 = math.cos(0.5), math.sin(0.5), math.cos(0.1), math.sin(0.1); R = V([[c2, -s2, 0], [s2, c2, 0], [0, 0, 1]]) @ V([[c1, 0, s1], [0, 1, 0], [-s1, 0, c1]]); go = lambda p, R=R: p @ R.T + [0.4, -0.38, 2.0]
        else: go = lambda p: p + [0.3, -0.72, -0.75]
        rust_hole = lambda p, go=go: hole(p * 1.4 + 3) < 0.27; b.add(Mesh(go(m.p), m.f), aged(PALE * 0.75), rust_hole, 0.035, 0.006, 3.0); b.add(Mesh(go(m.p * 0.965), np.asarray(m.f)[:, ::-1]), RUST * 0.45, rust_hole, 0.035, 0.006, 3.0)
        for x0 in np.arange(-0.95, 1.05, 0.27): y = np.interp(x0, x[::-1], fat[::-1]); r = V([(x0, 0.167 * math.cos(z) * y, 0.202 * math.sin(z) * y) for z in np.linspace(-1.5, 1.5, 40)]); b.add(tube(go(r), np.full(40, 0.0065), 7), old, None, 9)
        for x0 in (0.5, -0.45): p = go(V([[x0, 0.16, 0.0]]))[0]; b.turn(p, p + ([0, 0.05, 0]), [(0, 0), (0.05, 0), (0.05, 0.4), (0.03, 0.6), (0.03, 1), (0, 1)], old, 20)
        if q < 0: [b.turn((0.3 + x0, -0.57, -0.75), (0.25 + x0 * 0.9, -0.35, -0.42), [(0, 0), (0.026, 0), (0.034, 0.5), (0.026, 1), (0, 1)], old, 20) for x0 in (0.5, -0.45)]
        else: [b.turn((0.3 + x0, -0.45, 0.45), (0.32 + x0, -0.62 - 0.06 * k, 0.85 + 0.2 * k), [(0, 0), (0.026, 0), (0.034, 0.5), (0.020, 0.98), (0, 1)], old, 20) for k, x0 in enumerate((0.5, -0.45))]
    # Kanzel: Rahmen, ein paar Reste Glas, Sitz, Knüppel und Instrumente
    b.add(block((0.36, 0.10, 0), (0.56, 0.02, 0.36), 0.01), old); b.add(block((0.10, 0.28, 0), (0.17, 0.03, 0.17), 0.03), aged(paint("#5a3f2a"), 0.6), dent=0.008); b.add(block((-0.06, 0.48, 0), (0.03, 0.22, 0.17), 0.03, (0, 0, 0.18)), aged(paint("#5a3f2a"), 0.6), dent=0.008); b.add(hose([(0.42, 0.12, 0), (0.43, 0.28, 0.01), (0.39, 0.42, 0.01)], 0.012, 30, 0, 12), old); b.add(lathe([(0, 0), (0.022, 0.005), (0.026, 0.05), (0.018, 0.08), (0, 0.085)], 18, (0.385, 0.40, 0.01), "y"), DARK * 0.6)
    b.add(block((0.86, 0.50, 0), (0.02, 0.12, 0.33), 0.01, (0, 0, -0.12)), aged(DARK, 0.4)); [b.turn((0.845, y, z), (0.815, y - 0.003, z), [(0, 0), (0.050, 0), (0.050, 0.9), (0.044, 1), (0.042, 0.7), (0, 0.7)], lambda p, n: np.where((p[:, :1] < 0.832), BRASS * 0.7, PALE * 0.5), 30) for y in (0.45, 0.56) for z in (-0.20, -0.07, 0.07, 0.20)]
    for x0, k in ((-0.24, 0.74), (0.02, 0.96), (0.30, 1.0), (0.58, 0.95), (0.86, 0.80)): r = V([(x0 + 0.02 * math.cos(z), 0.55 + 0.40 * k * math.cos(z) * 0.95, 0.355 * math.sin(z) * (0.85 + 0.15 * k)) for z in np.linspace(-1.62, 1.62, 50)]); b.add(tube(r, np.full(50, 0.015), 9), aged(CREAM), None, 9)
    for z in (-1.25, -0.55, 0.0, 0.55, 1.25): r = V([(x0, 0.55 + 0.40 * np.interp(x0, [-0.24, 0.02, 0.30, 0.58, 0.86], [0.74, 0.96, 1.0, 0.95, 0.80]) * math.cos(z) * 0.95, 0.355 * math.sin(z)) for x0 in np.linspace(-0.24, 0.86, 40)]); b.add(tube(r, np.full(40, 0.011), 8), aged(CREAM), None, 9)
    # Haube, Sternmotor mit neun Zylindern, Auspuff, Propeller
    ring = [(0.505, 1.74), (0.545, 1.80), (0.555, 1.92), (0.535, 2.05), (0.490, 2.115), (0.440, 2.12), (0.415, 2.09), (0.420, 2.03), (0.455, 1.95), (0.480, 1.80), (0.485, 1.74)]; b.add(lathe(ring, 140, (0, 0, 0), "x"), lambda p, n: aged(RED * 1.1)(p, n), lambda p: hole(p * 1.3 + 9) < 0.26, 0.03, 0.006, 3.0)
    b.add(lathe([(0, 1.80), (0.48, 1.80), (0.48, 1.79), (0, 1.79)][::-1], 80, (0, 0, 0), "x"), aged(DARK), None, 0.05); b.turn((1.80, 0, 0), (2.24, 0, 0), [(0, 0), (0.20, 0), (0.20, 0.45), (0.17, 0.52), (0.13, 0.62), (0.13, 0.78), (0.085, 0.86), (0.05, 0.90), (0.05, 1), (0, 1)], grey, 48)
    for i in range(9):
        a = i / 9 * TAU + 0.2; o = V([0, math.cos(a), math.sin(a)]); s = V([0, -math.sin(a), math.cos(a)]); fin = [(0, 0), (0.055, 0)]
        for k in range(11): fin += [(0.052, 0.10 + k * 0.066), (0.076 - 0.0008 * k, 0.108 + k * 0.066), (0.076 - 0.0008 * k, 0.128 + k * 0.066), (0.052, 0.136 + k * 0.066)]
        b.turn(o * 0.15 + [1.97, 0, 0], o * 0.42 + [1.97, 0, 0], fin + [(0.060, 0.86), (0.064, 0.90), (0.050, 1.0), (0, 1.0)], old, 26)
        for z in (-0.028, 0.028): b.rod(o * 0.14 + s * z + [2.06, 0, 0], o * 0.40 + s * z + [2.035, 0, 0], 0.0065, grey, 10)
        b.add(block(tuple(o * 0.405 + [2.01, 0, 0]), (0.045, 0.030, 0.030), 0.012, (a, 0, 0)), old); b.add(hose([tuple(o * 0.36 + [1.93, 0, 0]), tuple(o * 0.40 + s * 0.05 + [1.88, 0, 0]), tuple(o * 0.42 + s * 0.12 + [1.83, 0, 0])], 0.020, 24, 0, 12), aged(IRON))
    b.turn((2.20, 0, 0), (2.48, 0, 0), [(0, 0), (0.105, 0), (0.125, 0.08), (0.128, 0.22), (0.115, 0.45), (0.085, 0.70), (0.045, 0.90), (0, 1)], lambda p, n: aged(RED * 1.1)(p, n), 40, dent=0.004)
    for a, bend in ((0.5, 0.05), (0.5 + math.pi, 0.5)):
        S, U = 60, 26; r = np.linspace(0.06, 1.10, S); t = (r - 0.06) / 1.04; u = np.arange(U) * TAU / U; ch = 0.105 * (0.55 + 1.2 * t - 0.75 * t ** 2) * np.sqrt(np.clip(1 - np.clip((t - 0.86) / 0.14, 0, 1) ** 2, 0.002, 1)); th = 0.030 * (1 - t) + 0.007; tw = 0.95 - 0.62 * t; X_, Z_ = np.cos(u)[None] * ch[:, None], np.sin(u)[None] * th[:, None] * (1 - 0.25 * np.cos(u)[None]); q = np.stack([Z_ * np.cos(tw)[:, None] + X_ * np.sin(tw)[:, None] + (bend * np.clip(r - 0.35, 0, 9) ** 2 * 1.4)[:, None], np.repeat(r[:, None], U, 1), X_ * np.cos(tw)[:, None] - Z_ * np.sin(tw)[:, None]], 2).reshape(-1, 3); f = [(i * U + k, i * U + (k + 1) % U, (i + 1) * U + (k + 1) % U, (i + 1) * U + k) for i in range(S - 1) for k in range(U)] + [tuple(range(U))[::-1], tuple((S - 1) * U + k for k in range(U))]; m = outward_at(Mesh(q, f), V([0.2, 0.6, 0])); c, s = math.cos(a), math.sin(a); b.add(Mesh(m.p @ V([[1, 0, 0], [0, c, -s], [0, s, c]]).T + [2.27, 0, 0], m.f), aged(DARK * 1.4), None, 0.03, 0.002)
    b.end("plane", 330000, 0.35)


def bump(at, way, r):
    """Nietkopf"""
    m = tri(lathe([(0, -r * 0.2), (r, -r * 0.2), (r * 0.8, r * 0.45), (0, r * 0.7)], 7, (0, 0, 0), "y")); way = way / np.linalg.norm(way); u = np.cross(way, [1.0, 0.1, 0.2]); u /= np.linalg.norm(u); v = np.cross(way, u); f = np.asarray(m.f); return Mesh(at + m.p[:, :1] * u + m.p[:, 1:2] * way + m.p[:, 2:3] * v, f if np.dot(np.cross(u, way), v) > 0 else f[:, ::-1])


def outward_at(m, at): k = outward(Mesh(m.p - at, m.f)); return Mesh(k.p + at, k.f)


# ------------------------------------------------------------------------------------------------ Walknochen
def bone(p, n):
    """Ausgeblichen, in den Poren braun, oben ein Schleier aus Algen, unten dunkler vom Sand"""
    a, c, e = fbm(p * 2.3, 4, 1), fbm(p * 9, 4, 2), fbm(p * 34, 3, 3); base = paint("#cfc7ae") * (0.86 + 0.28 * c)[:, None]; stain = smooth(a + 0.3 * c, 0.02, 0.32)[:, None] * 0.55; out = base * (1 - stain) + paint("#8a744e") * stain; pore = smooth(e, 0.16, 0.34)[:, None] * 0.45; out = out * (1 - pore) + paint("#4d3f2a") * pore; g = (smooth(n[:, 1] + a, 0.40, 1.15) * smooth(c + a, -0.05, 0.30))[:, None] * 0.70; out = out * (1 - g) + paint("#5f7038") * (0.8 + 0.6 * np.clip(c, 0, 1))[:, None] * g; low = smooth(0.35 - p[:, 1], 0, 0.35)[:, None] * 0.35; return out * (1 - low) + paint("#6f6a4c") * low


def make_bones():
    b = Old(); spine = lambda t: V([-3.6 + t * 7.4, 0.14 + 0.16 * math.sin(t * 3.1), math.sin(t * 2.6) * 0.5]); rnd = np.random.default_rng(4)
    kw = dict(most=0.028, dent=0.0065, rough=8.0)
    def oval(points, wide, thick, tone=bone, sides=18, n=60, face=None):   # Knochenspange mit ovalem Querschnitt
        c = curve(points, n); s = np.linspace(0, 1, n); tan = np.gradient(c, axis=0); tan /= np.linalg.norm(tan, axis=1)[:, None]; ref = V(face if face is not None else (1, 0, 0), float); u = ref - tan * (tan @ ref)[:, None]; u /= np.linalg.norm(u, axis=1)[:, None]; v = np.cross(tan, u); a = np.arange(sides) * TAU / sides; W = np.interp(s, np.linspace(0, 1, len(wide)), wide); K = np.interp(s, np.linspace(0, 1, len(thick)), thick); cap = np.sqrt(np.clip(1 - np.clip(1 - np.minimum(s, 1 - s) * n / max(3.0, n * 0.045), 0, 1) ** 2, 0.02, 1)); W, K = W * cap, K * cap; P = (c[:, None] + u[:, None] * (np.cos(a)[None, :, None] * W[:, None, None]) + v[:, None] * (np.sin(a)[None, :, None] * K[:, None, None])).reshape(-1, 3); f = [(i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k) for i in range(n - 1) for k in range(sides)] + [tuple(range(sides))[::-1], tuple((n - 1) * sides + k for k in range(sides))]; m = tri(Mesh(P, f)); g = np.asarray(m.f); e = m.p[g]; mid = np.repeat(np.arange(n), sides); out = np.einsum("ij,ij->", np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]), e.mean(1) - c[mid[g[:, 0]]]); b.add(Mesh(m.p, g if out > 0 else g[:, ::-1]), tone, None, **kw)
    for i in range(26):
        t = i / 25; q = spine(t); k = 1 - 0.75 * abs(t - 0.35) ** 1.2; tilt = rnd.uniform(-0.10, 0.10, 3); q = q + rnd.uniform(-0.015, 0.015, 3); r, h = 0.185 * k, 0.118
        rows = [(0, -h), (r * 0.55, -h * 1.02), (r * 0.94, -h * 0.98), (r * 1.02, -h * 0.80), (r * 0.90, -h * 0.45), (r * 0.80, 0), (r * 0.90, h * 0.45), (r * 1.02, h * 0.80), (r * 0.94, h * 0.98), (r * 0.55, h * 0.93), (0, h * 0.90)]; m = tri(lathe(rows, 40, (0, 0, 0), "x")); R = turned(turned(Mesh(np.eye(3), [(0, 1, 2)]), tilt[1], "y"), tilt[2], "z").p; b.add(Mesh(m.p @ R + q, m.f), bone, None, **kw)
        for a in np.linspace(0.3, TAU - 0.3, 5): pass
        long = (0.46 if t < 0.75 else 0.30) * k; oval([tuple(q + [0.0, r * 0.7, 0]), tuple(q + [-0.05, r + long * 0.35, 0]), tuple(q + [-0.14, r + long * 0.75, 0]), tuple(q + [-0.20, r + long, 0])], [0.085 * k, 0.070 * k, 0.075 * k, 0.050 * k], [0.035, 0.024, 0.021, 0.013], n=26, sides=14)
        for s in (-1, 1): e = (0.34 if 0.12 < t < 0.8 else 0.20) * k; oval([tuple(q + [0, r * 0.25, s * r * 0.7]), tuple(q + [-0.02, r * 0.30, s * (r + e * 0.4)]), tuple(q + [-0.05, r * 0.10, s * (r + e)])], [0.080 * k, 0.070 * k, 0.055 * k], [0.030, 0.021, 0.012], n=22, sides=14); oval([tuple(q + [0.03, r * 0.8, s * 0.045]), tuple(q + [0.10, r * 1.25, s * 0.055]), tuple(q + [0.17, r * 1.30, s * 0.05])], [0.030 * k, 0.024 * k, 0.014 * k], [0.018, 0.015, 0.010], n=14, sides=10, face=(0, 1, 0))
    for i in range(10):
        t = 0.2 + i * 0.052; q = spine(t); k = math.sin((i + 1.6) / 12 * math.pi) ** 0.6; lean = (i - 4) * 0.05
        for s in (-1, 1):
            if i == 7 and s > 0: oval([tuple(q + [0.1, -0.12, 1.0]), tuple(q + [0.35, -0.10, 1.5]), tuple(q + [0.9, -0.12, 1.75]), tuple(q + [1.5, -0.14, 1.6])], [0.05, 0.075, 0.07, 0.035], [0.035, 0.04, 0.035, 0.02], face=(0, 0, 1)); continue   # die fehlende liegt daneben im Sand
            way = [q + [lean * j * 0.6, y * k, s * z * k] for j, (z, y) in enumerate([[0.10, 0.02], [0.42, 0.08], [0.78, 0.28], [1.10, 0.75], [1.22, 1.20], [1.16, 1.85], [0.92, 2.25], [0.65, 2.5]])]; cut = 6 if i == 3 and s > 0 else 8; p = [tuple(x) for x in way[:cut]]; oval(p, [0.060, 0.058, 0.070, 0.078, 0.080, 0.076, 0.066, 0.030][:cut], [0.055, 0.042, 0.040, 0.038, 0.035, 0.031, 0.026, 0.014][:cut], n=90)
            b.add(lathe([(0, -0.07), (0.055, -0.055), (0.075, 0), (0.055, 0.055), (0, 0.07)], 20, tuple(way[0] + [0, 0.02, 0]), "y"), bone, None, **kw)
    # Schädel eines Bartenwals: breites Hinterhaupt, langer gewölbter Oberkiefer, Augenhöhlen
    h = spine(0.0); hx, hz = h[0], h[2]
    def skull(p):
        x, y, z = p[:, 0] - hx, p[:, 1], np.abs(p[:, 2] - hz); q = np.stack([x, y, z], 1); body = d.many([d.egg(q, (-0.30, 0.42, 0), (0.42, 0.34, 0.50)), d.egg(q, (-0.62, 0.62, 0), (0.42, 0.22, 0.34)), d.cone(q, (-0.75, 0.66, 0.10), (-2.85, 0.34, 0.02), 0.155, 0.045, (1, 0.62, 1.5)), d.cone(q, (-0.70, 0.55, 0.30), (-2.30, 0.42, 0.20), 0.105, 0.040, (1, 0.42, 1.6)), d.cone(q, (-0.35, 0.42, 0.40), (-0.55, 0.46, 0.78), 0.14, 0.10, (1.3, 0.55, 1)), d.cone(q, (-0.55, 0.46, 0.78), (-1.05, 0.50, 0.55), 0.085, 0.055, (1, 0.6, 1)), d.egg(q, (0.03, 0.30, 0.10), (0.12, 0.12, 0.12))], 0.10)
        body = d.both(body, -d.egg(q, (-0.72, 0.40, 0.66), (0.19, 0.15, 0.20)), 0.05); body = d.both(body, -d.egg(q, (-1.10, 0.86, 0.0), (0.34, 0.14, 0.085)), 0.05); body = d.both(body, -d.egg(q, (0.12, 0.34, 0), (0.12, 0.085, 0.085)), 0.03); return d.both(body, -d.cone(q, (-1.0, 0.36, 0.16), (-2.6, 0.24, 0.12), 0.10, 0.05, (1, 0.8, 1)), 0.05) + 0.012 * fbm(p * 7, 3, 6)
    b.add(d.net(skull, (hx - 3.1, -0.05, hz - 1.0), (hx + 0.25, 1.05, hz + 1.0), 0.026, 60000), bone, None, most=0.05)
    for s in (-1, 1): oval([(hx - 0.25, 0.22, hz + s * 0.62), (hx - 0.75, 0.30, hz + s * 0.86), (hx - 1.4, 0.30, hz + s * 0.92), (hx - 2.1, 0.24, hz + s * 0.70), (hx - 2.7, 0.18, hz + s * 0.32), (hx - 2.98, 0.16, hz + s * 0.07)], [0.13, 0.17, 0.125, 0.110, 0.095, 0.050], [0.095, 0.080, 0.070, 0.062, 0.055, 0.035], n=110, face=(0, 1, 0), sides=26)
    # Kleine Knochen im Sand: Wirbelscheiben und Fingerglieder der Flosse
    for x, z, a in ((-1.4, 1.9, 0.3), (0.6, -1.7, 1.2), (2.2, 1.2, 2.2)): b.add(turned(tri(lathe([(0, -0.022), (0.10, -0.022), (0.118, -0.010), (0.118, 0.012), (0.10, 0.024), (0, 0.020)], 30, (0, 0, 0), "y")), 0.25, "x", (x, 0.03, z)), bone, None, **kw)
    for j, (dx, m) in enumerate(((-0.10, 5), (0.02, 6), (0.13, 5), (0.24, 4))):
        for k in range(m): x = -1.55 + dx * (1 + k * 0.35) * 1.4; z = 1.15 + k * 0.19; oval([(x, 0.02, z), (x + dx * 0.10, 0.035, z + 0.075), (x + dx * 0.2, 0.02, z + 0.15)], [0.034, 0.021, 0.030], [0.022, 0.015, 0.020], n=12, sides=12, face=(1, 0, 0))
    b.end("bones", 420000, 0.35)


# ------------------------------------------------------------------------------------------------ Riesenmuschel
def valve(open_, seed, deep, thick):
    n, rings = 420, 170; t = np.linspace(0.0, 1, rings) ** 0.85; a = (np.linspace(0, 1, n) - 0.5) * 2.9; T, A = np.meshgrid(t, a, indexing="ij"); fold = np.cos(A * 8.7 + 0.2); fold = np.sign(fold) * np.abs(fold) ** 0.75; wide = 1.75 * T * (1 + 0.13 * fold * T) * (1 - 0.18 * np.abs(A / 1.45) ** 3); y = 0.78 * np.sin(np.pi * T ** 0.8) ** 0.85 * (1 - 0.35 * np.abs(A / 1.45) ** 2) + 0.27 * deep * fold * T ** 2.4; P = np.stack([np.sin(A) * wide * 1.12, y, np.cos(A) * wide - 0.35], 2)
    return P, T, A, fold


def make_clam():
    b = Old(); chalk, porcelain, weed, stain = paint("#b5a98c"), paint("#e9e2cf"), paint("#5d6b46"), paint("#7a6248")
    for name in ("top", "low"):
        up = name == "top"; P, T, A, fold = valve(0, 3, 1 if up else 0.4, 0.05); r, n = T.shape; du, dv = np.gradient(P, axis=0), np.gradient(P, axis=1); N = np.cross(dv, du); N /= np.linalg.norm(N, axis=2)[:, :, None] + 1e-9; N = N if N[r // 2, n // 2, 1] > 0 else -N; q = P.reshape(-1, 3); layer = (T * 26 + 0.35 * fbm(q * 2.2, 3, 7).reshape(T.shape)) % 1; frill = np.where(layer < 0.80, layer / 0.80, 1 - (layer - 0.80) / 0.20) ** 2.2 * 0.050 * T ** 0.8 * (0.35 + 0.65 * np.clip(fold, 0, 1)); fine = 0.006 * np.sin(A * 120 + 3 * fbm(q * 3, 2, 3).reshape(T.shape)); lump = 0.030 * fbm(q * 5, 4, 8).reshape(T.shape); thick = 0.030 + 0.050 * np.sin(np.pi * np.clip(T, 0, 1)) ** 0.6 * (1 - 0.55 * T)
        out = P + N * (frill + fine + lump)[:, :, None]; inn = P - N * thick[:, :, None]; grid = V([(i * n + k, i * n + k + 1, (i + 1) * n + k + 1, (i + 1) * n + k) for i in range(r - 1) for k in range(n - 1)]); grid = np.concatenate([grid[:, [0, 1, 2]], grid[:, [0, 2, 3]]]); m = r * n; loop = [(r - 1) * n + k for k in range(n)]; side = [i * n for i in range(r)], [i * n + n - 1 for i in range(r)]; rim = [(e[i], e[i + 1], e[i + 1] + m, e[i] + m) for e in (loop, *side) for i in range(len(e) - 1)]; rim = V(rim); rim = np.concatenate([rim[:, [0, 1, 2]], rim[:, [0, 2, 3]]])
        flip = np.einsum("ij,ij->", np.cross(out.reshape(-1, 3)[grid[:, 1]] - out.reshape(-1, 3)[grid[:, 0]], out.reshape(-1, 3)[grid[:, 2]] - out.reshape(-1, 3)[grid[:, 0]]), N.reshape(-1, 3)[grid[:, 0]]) < 0; g = grid[:, ::-1] if flip else grid; both = np.concatenate([out.reshape(-1, 3), inn.reshape(-1, 3)]); F = np.concatenate([g, g[:, ::-1] + m, rim, rim[:, ::-1]])
        t2, f2 = np.concatenate([T.ravel()] * 2), np.concatenate([fold.ravel()] * 2); inside = np.concatenate([np.zeros(m), np.ones(m)])[:, None]; f_, s_ = fbm(both * 3, 4, 1), fbm(both * 11, 3, 2); shell = chalk * (0.70 + 0.45 * t2 + 0.25 * s_ + 0.25 * np.concatenate([frill.ravel()] * 2) / 0.05)[:, None]; k = smooth(f_, 0.0, 0.26)[:, None] * 0.75; shell = shell * (1 - k) + weed * (0.8 + s_)[:, None] * k; k = smooth(fbm(both * 4 + 9, 3, 4), 0.10, 0.28)[:, None] * 0.6; shell = shell * (1 - k) + paint("#9a5f62") * k; nacre = porcelain * (0.93 + 0.10 * s_)[:, None]; k = smooth(t2 + 0.10 * f_, 0.90, 1.0)[:, None] * 0.55; nacre = nacre * (1 - k) + stain * k; C = shell * (1 - inside) + nacre * inside
        if up: c, s = math.cos(-0.78), math.sin(-0.78); both = both @ V([[1, 0, 0], [0, c, -s], [0, s, c]]).T + [0, 0.62, -0.45]
        else: both = both * [1, -1, 1]; F = F[:, ::-1]; both = both + [0, 0.52, 0]
        b.done.append((both, np.clip(C, 0, 1), F, np.full(len(both), 0.0)))
    # Korallenbruch, Kiesel und Schalenreste, wie sie sich am Fuß einer alten Riesenmuschel sammeln: so liegt sie im Grund und steht nicht darauf
    foot = both[np.abs(both[:, 1] - 0.03) < 0.05]; g = np.random.default_rng(12); way = np.arctan2(foot[:, 0], foot[:, 2]); unit = ball(4); tones = [chalk * 0.9, paint("#8a7a66"), paint("#7d5a66"), paint("#6b6f58"), porcelain * 0.8, paint("#5a5148")]
    for i in range(190):
        a = g.uniform(-math.pi, math.pi); near = foot[np.abs((way - a + math.pi) % TAU - math.pi) < 0.12]
        if not len(near): continue
        edge = np.hypot(near[:, 0], near[:, 2]).max(); off = g.exponential(0.09) - 0.05; s = 0.105 * g.uniform(0.25, 1.0) ** 1.6 * (1.15 - min(off, 0.6)); p = unit.p; rough = 1 + 0.42 * fbm(p * 1.3 + i * 7.3, 3, i) + 0.16 * fbm(p * 5 + i, 3, i + 2); t = g.uniform(0, TAU); c, z = math.cos(t), math.sin(t)
        q = p * rough[:, None] * [s * g.uniform(0.9, 1.7), s * g.uniform(0.5, 0.85), s]; q = q @ V([[c, 0, z], [0, 1, 0], [-z, 0, c]]) + [math.sin(a) * (edge + off), 0.035 - 0.10 * s, math.cos(a) * (edge + off)]; tone = np.asarray(tones[g.integers(len(tones))], float); b.done.append((q, np.clip(tone * (0.72 + 0.5 * np.clip(fbm(q * 16, 3, 4) + 0.4, 0, 1))[:, None], 0, 1), unit.f, np.full(len(q), 0.0)))
    b.end("clam", 560000, 0.5)


def make_clam_mantle():
    """Der Mantel: fleischiges Polster mit krausem Saum, zwei Öffnungen, Muster aus Flecken und Linien"""
    b = Old(); n, r = 620, 150; a = np.arange(n) * TAU / n; q = np.linspace(0.0, 1.0, r) ** 0.8; Q, A = np.meshgrid(q, a, indexing="ij"); wave = 0.10 * np.cos(A * 8.7 + 0.2) + 0.035 * np.sin(A * 13); ruff = 0.020 * np.sin(A * 31 + 2.5 * np.sin(A * 5)) + 0.009 * np.sin(A * 73 + 1.0); x, z = np.sin(A) * Q * 1.5, np.cos(A) * Q * 1.22 + 0.22; s = np.clip((Q - 0.72) / 0.28, 0, 1); y = 0.70 + 0.20 * np.sqrt(np.clip(1 - Q ** 2, 0, 1)) + wave * Q ** 4 + 0.12 * Q ** 2 + ruff * s ** 1.6 - 0.055 * s ** 3
    for cx, cz, rad, deep in ((-0.62, 0.30, 0.17, 0.16), (0.70, 0.18, 0.13, 0.20)): e = np.hypot((x - cx) / 1.7, z - cz) / rad; y = y + 0.060 * np.exp(-((e - 1.05) / 0.35) ** 2) - deep * np.exp(-(e / 0.62) ** 4)
    p = np.stack([x, y, z], 2).reshape(-1, 3); p[:, 1] += 0.012 * fbm(p * 9, 3, 2); grid = V([(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(r - 1) for k in range(n)]); grid = np.concatenate([grid[:, [0, 1, 2]], grid[:, [0, 2, 3]]]); nn = np.cross(p[grid[:, 1]] - p[grid[:, 0]], p[grid[:, 2]] - p[grid[:, 0]])[:, 1].sum(); grid = grid if nn > 0 else grid[:, ::-1]; low = p - [0, 0.045, 0] * np.ones((len(p), 1)); low[:, 1] -= 0.16 * (1 - Q.ravel()); low[:, [0, 2]] = low[:, [0, 2]] * 0.985 + [0, 0.0033] ; k = len(p); rim = V([((r - 1) * n + i, (r - 1) * n + (i + 1) % n, (r - 1) * n + (i + 1) % n + k, (r - 1) * n + i + k) for i in range(n)]); rim = np.concatenate([rim[:, [0, 1, 2]], rim[:, [0, 2, 3]]])
    warp = p + 0.10 * np.stack([fbm(p * 4, 2, 5), fbm(p * 4, 2, 6), fbm(p * 4, 2, 7)], 1); one, two, mark = cells(warp * [15, 0.1, 15], 3); big, _, _ = cells(warp * [6, 0.1, 6], 8); e = Q.ravel(); base = paint("#4a3a26") * (1 - e[:, None] * 0.35) + paint("#23475a") * (0.55 * smooth(e, 0.45, 0.95))[:, None]; line = smooth(two - one, 0.16, 0.04)[:, None]; spot = smooth(one, 0.38, 0.20)[:, None] * (mark > 0.25)[:, None]; tint = paint("#2f8f8c") * (1 - smooth(e, 0.55, 0.95))[:, None] + paint("#2b6fb8") * smooth(e, 0.55, 0.95)[:, None]; c = base * (1 - 0.45 * line); c = c * (1 - 0.62 * spot) + tint * 0.62 * spot; hem = smooth(e, 0.955, 0.99)[:, None]; c = c * (1 - 0.6 * hem) + paint("#3f8f86") * 0.6 * hem; c = c * (0.85 + 0.3 * fbm(p * 20, 2, 9))[:, None]; glow = smooth(big, 0.18, 0.08)[:, None] * smooth(e, 0.5, 0.7)[:, None]; c = c * (1 - 0.5 * glow) + paint("#8fe0d0") * 0.5 * glow
    b.done.append((np.concatenate([p, low]), np.clip(np.concatenate([c, c * 0.5]), 0, 1), np.concatenate([grid, grid[:, ::-1] + k, rim, rim[:, ::-1]]), np.zeros(2 * k))); b.end("clam_mantle", 200000, 0.3)


# ------------------------------------------------------------------------------------------------ Anker
def make_anchor():
    b = Old(); old = aged(IRON * 0.8, 0.7, 1.0); crust = dict(most=0.03, dent=0.016, rough=6.0); wood = paint("#5f4a34")
    ca, sa, cb, sb, cc, sc = *[f(q) for q in (-0.34,) for f in (math.cos, math.sin)], *[f(q) for q in (0.25,) for f in (math.cos, math.sin)], *[f(q) for q in (0.42,) for f in (math.cos, math.sin)]
    R = V([[1, 0, 0], [0, ca, -sa], [0, sa, ca]]) @ V([[cb, 0, sb], [0, 1, 0], [-sb, 0, cb]]) @ V([[cc, -sc, 0], [sc, cc, 0], [0, 0, 1]]); b.move = lambda p: p @ R.T + [-0.2, 0.55, 0]
    def bar(points, wide, thick, n=90, soft=0.55, tone=old, face=(0, 0, 1)):   # geschmiedeter Stab mit fast eckigem Querschnitt
        c = curve(points, n); s = np.linspace(0, 1, n); tan = np.gradient(c, axis=0); tan /= np.linalg.norm(tan, axis=1)[:, None]; u = V(face, float) - tan * (tan @ V(face, float))[:, None]; u /= np.linalg.norm(u, axis=1)[:, None]; v = np.cross(tan, u); a = np.arange(28) * TAU / 28; sq = lambda q: np.sign(q) * np.abs(q) ** soft; W, K = (np.interp(s, np.linspace(0, 1, len(q)), q) for q in (wide, thick)); P = (c[:, None] + u[:, None] * (sq(np.cos(a))[None, :, None] * W[:, None, None]) + v[:, None] * (sq(np.sin(a))[None, :, None] * K[:, None, None])).reshape(-1, 3)
        f = [(i * 28 + k, i * 28 + (k + 1) % 28, (i + 1) * 28 + (k + 1) % 28, (i + 1) * 28 + k) for i in range(n - 1) for k in range(28)] + [tuple(range(28))[::-1], tuple((n - 1) * 28 + k for k in range(28))]; m = tri(Mesh(P, f)); g = np.asarray(m.f); e = m.p[g]; mid = np.repeat(np.arange(n), 28); o = np.einsum("ij,ij->", np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]), e.mean(1) - c[mid[g[:, 0]]]); b.add(Mesh(m.p, g if o > 0 else g[:, ::-1]), tone, None, **crust)
    bar([(0, -0.10, 0), (0, 1.4, 0), (0, 2.8, 0), (0, 4.25, 0)], [0.19, 0.165, 0.135, 0.12], [0.20, 0.175, 0.145, 0.13], 120); t = np.linspace(0, TAU, 120); q = 0.5; b.add(tube(np.stack([0.35 * np.cos(t) * math.cos(q), 4.44 + 0.35 * np.sin(t), -0.35 * np.cos(t) * math.sin(q)], 1), 0.058 + 0.006 * np.sin(t * 5), 18), old, None, **crust); b.turn((-0.24, 4.10, 0), (0.24, 4.10, 0), [(0, 0), (0.10, 0), (0.115, 0.12), (0.075, 0.18), (0.075, 0.82), (0.115, 0.88), (0.10, 1), (0, 1)], old, 26)
    for s in (-1, 1):
        bar([(0, -0.16, 0), (s * 0.62, -0.08, 0), (s * 1.18, 0.20, 0), (s * 1.55, 0.62, 0), (s * 1.80, 1.12, 0)], [0.21, 0.19, 0.15, 0.115, 0.055], [0.21, 0.18, 0.14, 0.10, 0.045], 100)
        # Schaufel: herzförmige Platte, in der Mitte dicker, sitzt innen am Arm
        U, W = 60, 90; r_ = np.linspace(0, 1, U); a = np.arange(W) * TAU / W; edge = np.interp(a, np.linspace(0, TAU, 13), [0.64, 0.50, 0.40, 0.37, 0.40, 0.44, 0.44, 0.44, 0.40, 0.37, 0.40, 0.50, 0.64]); y, z = np.outer(r_, edge * np.cos(a)), np.outer(r_, edge * np.sin(a)); P = []
        for way in (1, -1): P.append(np.stack([way * (0.018 + 0.060 * (1 - r_[:, None] ** 2) * np.ones_like(y)) + 0.05 * (z / 0.4) ** 2, y, z], 2).reshape(-1, 3))
        g = [(i * W + k, i * W + (k + 1) % W, (i + 1) * W + (k + 1) % W, (i + 1) * W + k) for i in range(U - 1) for k in range(W)]; k0 = U * W; f = g + [tuple(k0 + q for q in e[::-1]) for e in g] + [((U - 1) * W + k, (U - 1) * W + (k + 1) % W, k0 + (U - 1) * W + (k + 1) % W, k0 + (U - 1) * W + k) for k in range(W)]; p = np.concatenate(P); p[:, 0] *= -s; an = s * -0.60; c_, s_ = math.cos(an), math.sin(an); p = p @ V([[c_, -s_, 0], [s_, c_, 0], [0, 0, 1]]).T + [s * 1.50, 0.86, 0]; b.add(outward_at(Mesh(p, f), V([s * 1.50, 0.86, 0])), old, None, **crust)
    # Stock aus Eiche: zwei Balken, von Eisenbändern gehalten, vom Bohrwurm zerfressen
    worm = lambda p, n: (paint("#6a543c") * (0.65 + 0.5 * np.clip(fbm(p * [30, 30, 2.5], 3, 2) + 0.5, 0, 1))[:, None]) * (1 - 0.7 * smooth(fbm(p * 26, 2, 5), 0.22, 0.32))[:, None]
    for s in (-1, 1): bar([(s * 0.062, 3.62, -1.72), (s * 0.066, 3.62, -0.8), (s * 0.068, 3.62, 0), (s * 0.066, 3.62, 0.8), (s * 0.062, 3.62, 1.72)], [0.090, 0.125, 0.155, 0.125, 0.090], [0.052, 0.058, 0.062, 0.058, 0.052], 110, 0.35, worm, (0, 1, 0))
    for z, r_ in ((-1.25, 0.118), (-0.80, 0.132), (-0.32, 0.150), (0.32, 0.150), (0.80, 0.132), (1.25, 0.118)): bar([(0.128 * math.cos(t) if False else x, 3.62 + y, z) for x, y in [((0.142) * np.sign(math.cos(q)) * abs(math.cos(q)) ** 0.4, r_ * np.sign(math.sin(q)) * abs(math.sin(q)) ** 0.4) for q in np.linspace(0, TAU, 41)]], [0.036, 0.036], [0.012, 0.012], 120)
    hook = V([[0.35 * math.cos(w) * math.cos(q), 4.44 + 0.35 * math.sin(w), -0.35 * math.cos(w) * math.sin(q)] for w in (4.05, 4.10)]) @ R.T + [-0.2, 0.55, 0]; b.move = None; down = V([-0.10, -1.0, 0.04]); down /= np.linalg.norm(down)
    def link(c, e, side, half, wide, thick): t = np.linspace(0, TAU, 60); x, y = half * np.sign(np.cos(t)) * np.abs(np.cos(t)) ** 0.85, wide * np.sin(t); b.add(tube(c + e * x[:, None] + side * y[:, None], np.full(60, thick), 12), old, None, most=0.03, dent=0.007, rough=12.0)
    along = hook[1] - hook[0]; along /= np.linalg.norm(along); wide_ = np.cross(down, along); wide_ /= np.linalg.norm(wide_); first = hook[0] + down * 0.150; link(first, down, wide_, 0.262, 0.150, 0.042)   # großes Endglied: hängt im Ring des Ankers und trägt die Kette
    start = first + down * 0.236; path = curve([tuple(start), tuple(start + down * 0.7), (-2.42, 2.1, -0.70), (-2.62, 0.42, -0.25), (-1.9, 0.12, 0.9), (-0.3, 0.14, 1.35), (1.2, 0.10, 1.05), (2.3, 0.12, 1.5), (3.3, 0.06, 1.2)], 900); far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]); links = int(far[-1] / 0.235)
    last = np.cross(down, wide_)
    for i in range(links):   # Steg-Kette: jedes Glied ein Oval mit Quersteg, abwechselnd gedreht
        m = (i + 0.5) * far[-1] / links; c = V([np.interp(m, far, path[:, k]) for k in range(3)]); e = V([np.interp(m + 0.05, far, path[:, k]) for k in range(3)]) - c; e /= np.linalg.norm(e); u = last - e * (last @ e); u /= np.linalg.norm(u); v = np.cross(e, u); a = (0 if i % 2 == 0 else 1.45) + 0.14 * math.sin(i * 2.3); side = u * math.cos(a) + v * math.sin(a); last = u; link(c, e, side, 0.168, 0.098, 0.032); b.turn(c - side * 0.085, c + side * 0.085, [(0, 0), (0.030, 0), (0.020, 0.3), (0.018, 0.5), (0.020, 0.7), (0.030, 1), (0, 1)], old, 14)
    b.end("anchor", 330000, 0.35)


# ------------------------------------------------------------------------------------------------ Bohrturm
def make_rig():
    b = Old(); steel, dark, pale = aged(paint("#8a4a34") * 0.9, 0.55), aged(DARK * 1.25, 0.6), aged(PALE * 0.85, 0.6); H = 5.2
    def at(i, y): q = 1.15 - 0.8 * y / H; return V([[-1, 1, 1, -1][i % 4] * q, y, [-1, -1, 1, 1][i % 4] * q])
    inward = lambda i, y: -at(i, y) * [1, 0, 1]
    for i in range(4):
        b.beam(at(i, -0.6), at(i, H), 0.105, 0.016, steel, tuple(inward(i, 2.0)), most=0.09, dent=0.002); b.add(block(tuple(at(i, -0.02) * [1.0, 1, 1.0]), (0.17, 0.03, 0.17), 0.01), dark)
        for k in range(5):
            y = 1.1 + k * 0.82; face = np.cross(at(i + 1, y) - at(i, y), [0, 1, 0]); face /= np.linalg.norm(face); face = tuple(face); b.beam(at(i, y), at(i + 1, y), 0.062, 0.010, steel, face, most=0.09); b.beam(at(i, y), at(i + 1, y + 0.82), 0.045, 0.008, dark, face, most=0.09); b.beam(at(i + 1, y), at(i, y + 0.82), 0.045, 0.008, dark, face, most=0.09); mid = (at(i, y) + at(i + 1, y + 0.82)) / 2; fa = math.atan2(face[0], face[2])
            b.add(block(tuple(mid), (0.055, 0.055, 0.008), 0.003, (0, fa, 0)), steel); [b.add(block(tuple(at(j, y) * 0.955 + V([0, y * 0.045, 0]) + V([0, 0.04, 0])), (0.085, 0.10, 0.007), 0.003, (0, fa, 0)), steel) for j in (i, i + 1)]
            for j in (i, i + 1):
                for ox, oy in ((-0.045, -0.03), (0.045, -0.03), (0, 0.05), (0, 0.10)): c = at(j, y) * 0.955 + V([0, y * 0.045 + 0.04 + oy, 0]) + V([math.cos(fa), 0, -math.sin(fa)]) * ox; f_ = V(face); b.turn(c - f_ * 0.016, c + f_ * 0.016, [(0, 0), (0.011, 0), (0.011, 1), (0, 1)], dark, 6)
    # Bühne: Rahmen, Gitterrost mit Lücken, Geländer mit Knieleiste, Leiter
    for z in (-1.25, 0, 1.25): b.add(block((0, 1.035, z), (1.45, 0.055, 0.028), 0.004), steel, most=0.09, dent=0.003)
    for x in (-1.45, -0.48, 0.48, 1.45): b.add(block((x, 1.035, 0), (0.028, 0.055, 1.25), 0.004), steel, most=0.09, dent=0.003)
    miss = lambda p: fbm(p * [1.6, 0, 1.6] + 5, 2, 3) < 0.24
    for x in np.arange(-1.42, 1.43, 0.052): b.add(block((x, 1.098, 0), (0.0045, 0.014, 1.23), 0.001), dark, miss, most=0.10)
    for z in np.arange(-1.20, 1.21, 0.100): b.add(block((0, 1.106, z), (1.42, 0.005, 0.0045), 0.001), dark, miss, most=0.10)
    bent = lambda x, s: 0.10 * math.exp(-((x - 0.7) / 0.35) ** 2) * (s > 0)
    for s in (-1, 1):
        for x in np.linspace(-1.42, 1.42, 8): b.rod((x, 1.09, s * 1.22), (x, 1.56 - bent(x, s), s * (1.22 + bent(x, s))), 0.016, dark, 12)
        for y in (1.33, 1.56): b.add(hose([(x, y - bent(x, s) * (1 if y > 1.4 else 0.5), s * (1.22 + bent(x, s) * (1 if y > 1.4 else 0.5))) for x in np.linspace(-1.42, 1.42, 14)], 0.014 if y < 1.4 else 0.018, 80, 0, 12), dark)
        b.add(block((0, 1.15, s * 1.23), (1.44, 0.05, 0.004), 0.001), steel, lambda p: fbm(p * 2 + 9, 3, 4) < 0.2, most=0.06)
    for z in (0.30, 0.62): b.rod((-1.47, -0.3, z), (-1.47, 1.75, z), 0.016, dark, 12)
    for y in np.arange(-0.1, 1.72, 0.17): b.rod((-1.47, y, 0.30), (-1.47, y, 0.62), 0.011, dark, 10)
    # Steuerhaus: Wellblech, Fensterrahmen, Tür, Dachkante, Lüfter
    cx, cz = -1.0, 0.75; hx, hy, hz = 0.37, 0.34, 0.30; y0 = 1.46
    for s in (-1, 1):
        for axis in (0, 2):
            n, m = 150, 24; u = np.linspace(-1, 1, n); v = np.linspace(-1, 1, m); g = 0.010 * np.sin(u * (hx if axis == 2 else hz) * 105); P = []
            for i in range(n):
                for j in range(m): P.append((cx + (u[i] * hx if axis == 2 else s * (hx + g[i])), y0 + v[j] * hy, cz + (s * (hz + g[i]) if axis == 2 else u[i] * hz)))
            f = V([(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(n - 1) for j in range(m - 1)]); f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); window = lambda p, s=s, axis=axis: ~((axis == 2) & (s > 0) & (np.abs(p[:, 0] - cx) < 0.18) & (np.abs(p[:, 1] - 1.52) < 0.115)) & (fbm(p * 3.3 + 2, 3, 6) < 0.27); P = V(P); mid = P[f].mean(1) - [cx, y0, cz]; f = f if np.einsum('ij,ij->', mid * [1, 0, 1], np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]])) > 0 else f[:, ::-1]; b.add(Mesh(P, f), pale, window, 9); b.add(Mesh((P - [cx, y0, cz]) * 0.985 + [cx, y0, cz], f[:, ::-1]), RUST * 0.5, window, 9)
    for x in (-hx, hx): [b.add(block((cx + x, y0, cz + z), (0.018, hy, 0.018), 0.003), steel) for z in (-hz, hz)]
    b.add(block((cx, y0 + hy + 0.018, cz), (hx + 0.05, 0.016, hz + 0.05), 0.004, (0.03, 0, 0)), steel, None, 0.04, 0.004); b.add(block((cx, y0 - hy, cz), (hx + 0.01, 0.018, hz + 0.01), 0.004), steel)
    for a in (-1, 1): b.add(block((cx, 1.52 + a * 0.115, cz + hz + 0.012), (0.20, 0.014, 0.014), 0.003), dark); b.add(block((cx + a * 0.185, 1.52, cz + hz + 0.012), (0.014, 0.125, 0.014), 0.003), dark)
    b.add(block((cx, 1.52, cz + hz + 0.016), (0.006, 0.11, 0.006), 0.002), dark); b.add(block((cx + hx + 0.014, 1.42, cz), (0.012, 0.29, 0.13), 0.004), steel, dent=0.004); b.add(lathe([(0, 0), (0.05, 0), (0.05, 0.06), (0.085, 0.07), (0.085, 0.10), (0.03, 0.12), (0, 0.12)], 26, (cx - 0.18, y0 + hy + 0.03, cz - 0.1), "y"), dark)
    # Kronenblock mit Seilscheiben, Flaschenzug, Bohrgestänge
    b.add(block((0, H, 0), (0.47, 0.05, 0.47), 0.012), pale, None, 0.05, 0.004); [b.add(block((x, H + 0.17, 0), (0.016, 0.15, 0.10), 0.006), steel) for x in (-0.20, -0.07, 0.07, 0.20)]; b.rod((-0.24, H + 0.23, 0), (0.24, H + 0.23, 0), 0.028, dark, 18)
    groove = [(0.03, -0.034), (0.13, -0.034), (0.20, -0.030), (0.205, -0.020), (0.165, 0), (0.205, 0.020), (0.20, 0.030), (0.13, 0.034), (0.03, 0.034)]
    for x in (-0.135, 0.0, 0.135): b.add(lathe(groove, 60, (x, H + 0.23, 0), "x"), dark, None, 0.05)
    for x in (-0.06, 0.06): b.add(lathe([(q * 0.8, z * 0.9) for q, z in groove], 60, (x, 2.52, 0), "x"), dark, None, 0.05)
    for x in (-0.12, 0.0, 0.12): b.add(block((x, 2.45, 0), (0.012, 0.24, 0.13), 0.02), steel)
    for x0, x1, z in ((-0.135, -0.06, 0.165), (-0.135, -0.06, -0.165), (0.0, 0.06, 0.165), (0.0, 0.06, -0.165), (0.135, 0.06, 0.165)): b.rod((x0, H + 0.23, z), (x1, 2.52, z * 0.8), 0.0085, dark, 8)
    b.add(hose([(0.135, H + 0.23, -0.165), (0.5, 3.4, -0.7), (0.72, 1.6, -0.95), (0.70, 1.22, -0.92)], 0.0085, 60, 0, 8), dark)
    b.add(hose([(0, 2.24, 0), (0, 2.16, 0.01), (0.07, 2.05, 0.01), (0.05, 1.93, 0.01), (-0.04, 1.93, 0.01), (-0.06, 2.0, 0.01)], 0.026, 50, 0, 16), dark); b.turn((0, 1.92, 0), (0, -0.6, 0), [(0, 0), (0.075, 0), (0.085, 0.02), (0.085, 0.09), (0.052, 0.10), (0.052, 0.42), (0.070, 0.425), (0.070, 0.47), (0.052, 0.475), (0.052, 1), (0, 1)], pale, 30, most=0.05, dent=0.003)
    b.add(lathe([(0.10, -0.02), (0.40, -0.02), (0.42, 0.0), (0.42, 0.07), (0.38, 0.09), (0.16, 0.09), (0.13, 0.13), (0.09, 0.13), (0.09, 0.0)], 70, (0, 1.12, 0), "y"), dark, None, 0.05, 0.004)
    b.turn((0.45, 1.36, -0.92), (0.95, 1.36, -0.92), [(0, 0), (0.24, 0), (0.24, 0.06), (0.15, 0.08), (0.15, 0.92), (0.24, 0.94), (0.24, 1), (0, 1)], steel, 48, most=0.05); [b.add(tube(V([(0.50 + 0.40 * q / 260, 1.36 + 0.158 * math.cos(q * 0.62), -0.92 + 0.158 * math.sin(q * 0.62)) for q in range(261)]), np.full(261, 0.0088), 6), dark, None, 9)]
    # Tanks: gewölbte Böden, Nähte, Mannloch, Sättel, Rohr mit Flanschen
    for x, z, a in ((2.6, 0.7, 0.2), (2.75, -0.7, 0.1)):
        end = [(0.5 * math.sin(t), 0.75 + 0.42 * math.cos(t)) for t in np.linspace(0, math.pi / 2, 18)]; m = lathe([(r_, -q) for r_, q in end] + [(0.5, q) for q in np.linspace(-0.7, 0.7, 14)] + end[::-1], 110, (0, 0, 0), "x"); m = turned(tri(m), a, "y", (x, 0.35, z)); go = lambda p, a=a, x=x, z=z: turned(Mesh(np.asarray(p, float), [(0, 0, 0)]), a, "y", (x, 0.35, z)).p; hole = lambda p: fbm(p * 1.9 + 31, 3, 9) < 0.26; b.add(m, pale, hole, 0.04, 0.008, 3.0); inner = Mesh(m.p * 1.0, np.asarray(m.f)[:, ::-1]); inner.p = (inner.p - [x, 0.35, z]) * 0.975 + [x, 0.35, z]; b.add(inner, RUST * 0.4, hole, 0.04, 0.008, 3.0)
        for q in (-0.75, -0.25, 0.25, 0.75): t = np.linspace(0, TAU, 160); b.add(tube(go(np.stack([np.full(160, q), 0.503 * np.cos(t), 0.503 * np.sin(t)], 1)), 0.013 + 0.003 * np.sin(t * 40), 8), dark, None, 9)
        p = go([[0.3, 0.49, 0]])[0]; b.add(lathe([(0, -0.03), (0.13, -0.03), (0.13, 0.05), (0.17, 0.055), (0.17, 0.085), (0.05, 0.10), (0, 0.10)], 40, tuple(p), "y"), dark); [b.turn(p + [0.15 * math.cos(t), 0.08, 0.15 * math.sin(t)], p + [0.15 * math.cos(t), 0.105, 0.15 * math.sin(t)], [(0, 0), (0.013, 0), (0.013, 1), (0, 1)], steel, 6) for t in np.arange(10) * TAU / 10]
        for q in (-0.5, 0.5): c = go([[q, -0.42, 0]])[0]; b.add(block(tuple(c), (0.05, 0.12, 0.42), 0.01, (0, a, 0)), steel)
    b.add(hose([(1.4, 1.0, 0.5), (1.72, 0.98, 0.58), (1.92, 0.80, 0.66), (2.02, 0.45, 0.70), (2.2, 0.38, 0.72)], 0.062, 70, 0, 20), dark, None, 0.05, 0.004); [b.turn(p, q, [(0, 0), (0.105, 0), (0.105, 1), (0, 1)], steel, 30) for p, q in (((1.40, 1.0, 0.5), (1.43, 1.0, 0.507)), ((1.45, 1.0, 0.512), (1.48, 1.0, 0.519)))]
    for i in range(6): j = i % 3; y = 0.06 + (i > 2) * 0.115; b.turn((-3.2 + i * 0.05, y, 0.55 + j * 0.135 + (i > 2) * 0.06), (-1.55 + i * 0.08, y + 0.04, 1.45 + j * 0.125 + (i > 2) * 0.06), [(0.046, 0.0), (0.072, 0), (0.072, 0.05), (0.060, 0.055), (0.060, 0.94), (0.072, 0.945), (0.072, 1), (0.046, 1.0)], steel if i % 2 else dark, 26, most=0.05, dent=0.004)
    b.end("rig", 420000, 0.4)


# ------------------------------------------------------------------------------------------------ Bojen
def make_buoys():
    b = Old(); dark, orange, pale, rope_ = aged(DARK * 1.2, 0.8), aged(paint("#c8782a"), 0.45, 0.5), aged(paint("#b9c2c2"), 0.45, 0.5), paint("#6f7f74")
    for i in range(7):
        x, z, y, drift = -3 + i * 1.05, math.sin(i * 1.3) * 0.9, 1.5 + i * 1.05, 0.25 * math.sin(i * 2.1); X = x + drift
        b.add(lathe([(0, -0.10), (0.335, -0.10), (0.345, -0.06), (0.325, 0.02), (0.25, 0.235), (0.225, 0.255), (0.10, 0.262), (0, 0.262)], 60, (x, 0.0, z), "y"), dark, None, 0.035, 0.016, 5.0); t = np.linspace(0, TAU, 60); b.add(tube(np.stack([x + 0.088 * np.cos(t), 0.335 + 0.095 * np.sin(t), np.full(60, z)], 1), np.full(60, 0.021), 14), orange, None, 9)
        c = curve([(x, 0.40, z), (x + drift * 0.18, y * 0.25, z), (x + drift * 0.4, y * 0.5, z), (x + drift * 0.8, y * 0.78, z), (X, y - 0.26, z)], int(60 + 110 * y))
        for k in range(3): a = np.linspace(0, TAU * y * 9, len(c)) + k * TAU / 3; b.add(tube(c + np.stack([np.cos(a) * 0.0075, np.zeros(len(c)), np.sin(a) * 0.0075], 1), np.full(len(c), 0.0082), 5), lambda p, n: rope_ * (0.7 + 0.5 * np.clip(fbm(p * 6, 3, 4) + 0.5, 0, 1))[:, None], None, 9)
        b.add(lathe([(0, -0.235), (0.030, -0.235), (0.040, -0.215), (0.095, -0.205), (0.110, -0.190), (0.165, -0.085), (0.178, -0.055), (0.178, -0.040), (0.150, -0.036), (0, -0.036)], 70, (X, y, z), "y"), orange, None, 0.03, 0.002); b.add(lathe([(0, 0.139), (0.150, 0.139), (0.180, 0.143), (0.180, 0.158), (0.165, 0.170), (0.120, 0.215), (0.085, 0.242), (0.055, 0.255), (0.030, 0.258), (0.026, 0.275), (0, 0.275)], 70, (X, y, z), "y"), pale, None, 0.03, 0.002)
        for k in range(6): a = k * TAU / 6 + 0.3; o = V([math.cos(a), 0, math.sin(a)]); b.rod(V([X, y - 0.045, z]) + o * 0.163, V([X, y + 0.150, z]) + o * 0.163, 0.0068, dark, 10); b.turn(V([X, y + 0.156, z]) + o * 0.163, V([X, y + 0.172, z]) + o * 0.163, [(0, 0), (0.0135, 0), (0.0135, 1), (0, 1)], dark, 6)
        for h in (0.02, 0.085): t = np.linspace(0, TAU, 90); b.add(tube(np.stack([X + 0.163 * np.cos(t), np.full(90, y + h), z + 0.163 * np.sin(t)], 1), np.full(90, 0.0048), 8), dark, None, 9)
        t = np.linspace(0, math.pi, 30); b.add(tube(np.stack([X + 0.040 * np.cos(t), y + 0.268 + 0.050 * np.sin(t), np.full(30, z)], 1), np.full(30, 0.0085), 10), dark, None, 9); t = np.linspace(0, math.pi, 24); b.add(tube(np.stack([X + 0.030 * np.cos(t), y - 0.232 - 0.045 * np.sin(t), np.full(24, z)], 1), np.full(24, 0.0085), 10), dark, None, 9)
    b.end("buoys", 300000, 0.25)


# ------------------------------------------------------------------------------------------------ Kleines im Hof: Haken, Laterne, Strahler, Funkboje
def cage(b, o, way, r, iron, brass, seat=0.35):
    """Schiffslampe: Fassung mit Gewindering, drei gekreuzte Schutzbügel, ein Reif um den Bauch. o: Mitte der Glaskugel, way: wohin sie leuchtet, r: ihr Halbmesser"""
    o, way = V(o, float), V(way, float); u = np.cross(way, [0.3, 1.0, 0.2] if abs(way[1]) < 0.9 else [1.0, 0, 0]); u /= np.linalg.norm(u); v = np.cross(way, u); wire = r * 0.075; R = r * 1.22
    b.turn(o - way * r * 1.05, o - way * r * 0.05, [(0, 0), (r * 1.18, 0), (r * 1.18, 0.30), (r * 1.06, 0.36), (r * 1.10, 0.44), (r * 1.06, 0.52), (r * 1.10, 0.60), (r * 1.06, 0.68), (r * 1.14, 0.76), (r * 1.14, 1.0), (r * 1.00, 1.0), (r * 0.95, 0.5), (0, 0.5)], brass, 40)
    for k in range(3):
        a = k * TAU / 6 + 0.26; e = u * math.cos(a) + v * math.sin(a); t = np.linspace(-1, 1, 41); lean = np.sign(t) * np.minimum(np.abs(t) * 1.15, 1) ** 0.8 * math.pi / 2; b.add(tube(o + e[None] * (np.sin(lean) * R)[:, None] + way[None] * (np.cos(lean) * R * 0.98 - (np.abs(t) > 0.87) * (np.abs(t) - 0.87) * r * 2.2)[:, None], np.full(41, wire), 8), iron, None, 9)
        for s in (-1, 1): b.turn(o + e * s * R * 1.0 - way * r * 0.10, o + e * s * R * 1.0 - way * r * 0.34, [(0, 0), (wire * 2.0, 0), (wire * 2.0, 1), (0, 1)], iron, 6)
    a = np.linspace(0, TAU, 57); q = math.radians(48); b.add(tube(o + (u[None] * np.cos(a)[:, None] + v[None] * np.sin(a)[:, None]) * R * math.sin(q) + way * R * math.cos(q), np.full(57, wire * 0.9), 8, cap=False), iron, None, 9); b.turn(o + way * R * 0.93, o + way * R * 1.05, [(0, 0), (wire * 2.6, 0), (wire * 2.6, 0.7), (wire * 1.6, 1), (0, 1)], iron, 16)


def make_lampcage():
    b = Old(); cage(b, (0, 0, 0), (0, 1, 0), 0.050, aged(DARK * 1.6, 0.4, 0.7, 3.0), aged(BRASS, 0.5, 0.5, 3.0)); b.store("lampcage", 16000, 0.05)


def make_hoist():
    b = Old(); steel, orange, old = aged(PALE * 0.55, 0.15, 0.55), aged(paint("#c06a22"), 0.15, 0.5, 2.0), aged(DARK * 1.4, 0.15, 0.7)
    for x, z, sx in ((-2.25, 0.35, -0.9), (0, -0.45, 0.2), (2.3, 0.40, 1.0)):
        c = curve([(x, 1.98, z), (x + 0.02, 3.2, z - 0.03), (x + 0.05, 5, z - 0.1), (x + sx * 0.4, 13, z - 0.6)], 900)   # Drahtseil aus sechs Litzen
        for k in range(6): a = np.linspace(0, 11.0 * 12, len(c)) + k * TAU / 6; b.add(tube(c + np.stack([np.cos(a) * 0.0105, np.zeros(len(c)), np.sin(a) * 0.0105], 1), np.full(len(c), 0.0062), 5), steel, None, 9)
        o = V([x, 0, z]); b.turn(o + [0, 1.99, 0], o + [0, 1.80, 0], [(0, 0), (0.026, 0), (0.034, 0.10), (0.036, 0.75), (0.028, 1), (0, 1)], steel, 26)
        for s in (-1, 1): m = tri(block((0, 0, 0), (0.105, 0.155, 0.011), 0.010)); b.add(Mesh(m.p * V([1, 1, 1]) * np.stack([1 - 0.25 * np.clip(m.p[:, 1] / 0.155, 0, 1), np.ones(len(m.p)), np.ones(len(m.p))], 1) + o + [0, 1.66, s * 0.046], m.f), orange, None, 0.02, 0.002); b.turn(o + [0, 1.68, s * 0.055], o + [0, 1.68, s * 0.075], [(0, 0), (0.034, 0), (0.034, 0.5), (0.020, 0.6), (0.020, 1), (0, 1)], old, 6)
        b.add(lathe([(0.02, -0.030), (0.085, -0.030), (0.108, -0.026), (0.110, -0.018), (0.088, 0), (0.110, 0.018), (0.108, 0.026), (0.085, 0.030), (0.02, 0.030)], 64, tuple(o + [0, 1.68, 0]), "z"), steel, None, 0.02)
        for q in ((-0.07, 1.55), (0.07, 1.55), (0.05, 1.79), (-0.05, 1.79)): b.turn(o + [q[0], q[1], -0.062], o + [q[0], q[1], 0.062], [(0, 0), (0.010, 0), (0.010, 1), (0, 1)], old, 6)
        b.turn(o + [0, 1.52, 0], o + [0, 1.40, 0], [(0, 0), (0.045, 0), (0.052, 0.10), (0.052, 0.42), (0.030, 0.50), (0.027, 1), (0, 1)], old, 30)
        c = curve([(0, 1.42, 0), (0, 1.36, 0), (-0.012, 1.315, 0), (-0.072, 1.262, 0), (-0.084, 1.190, 0), (-0.040, 1.128, 0), (0.030, 1.118, 0), (0.086, 1.160, 0), (0.104, 1.222, 0), (0.112, 1.262, 0)], 90) + o; t = np.linspace(0, 1, 90); W = np.interp(t, [0, 0.12, 0.3, 0.55, 0.8, 0.97, 1], [0.024, 0.024, 0.034, 0.046, 0.034, 0.016, 0.006]); tan = np.gradient(c, axis=0); tan /= np.linalg.norm(tan, axis=1)[:, None]; u = np.cross(tan, [0, 0, 1]); a = np.arange(22) * TAU / 22; P = (c[:, None] + u[:, None] * (np.cos(a)[None, :, None] * W[:, None, None]) + V([0, 0, 1.0]) * (np.sin(a)[None, :, None] * W[:, None, None] * 0.62)).reshape(-1, 3); f = [(i * 22 + k, i * 22 + (k + 1) % 22, (i + 1) * 22 + (k + 1) % 22, (i + 1) * 22 + k) for i in range(89) for k in range(22)] + [tuple(range(22))[::-1], tuple(89 * 22 + k for k in range(22))]; m = tri(Mesh(P, f)); g = np.asarray(m.f); e = m.p[g]; mid = np.repeat(np.arange(90), 22); q = np.einsum("ij,ij->", np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]), e.mean(1) - c[mid[g[:, 0]]]); b.add(Mesh(m.p, g if q > 0 else g[:, ::-1]), orange, None, 0.012, 0.0015)
        b.rod(o + [0.006, 1.300, 0], o + [0.098, 1.236, 0], 0.0075, steel, 10); b.turn(o + [0.006, 1.300, -0.022], o + [0.006, 1.300, 0.022], [(0, 0), (0.013, 0), (0.013, 1), (0, 1)], old, 14)   # Sicherung
        cage(b, o + [0, 1.60, 0.0775], (0, 0, 1), 0.040, old, aged(BRASS, 0.5, 0.5, 3.0)); cage(b, o + [0, 1.60, -0.0775], (0, 0, -1), 0.040, old, aged(BRASS, 0.5, 0.5, 3.0))
    b.store("hoist", 190000, 0.2)


def make_lantern():
    b = Old(); iron, brass = aged(DARK * 1.35, 0.6, 0.8, 2.0), aged(BRASS, 0.5, 0.35, 2.0); b.add(lathe([(0, 0.0), (0.225, 0.0), (0.235, 0.012), (0.225, 0.035), (0.180, 0.055), (0.165, 0.085), (0.120, 0.105), (0.070, 0.118), (0.052, 0.150), (0.040, 0.165), (0, 0.165)], 72, (0, 0, 0), "y"), iron, None, 0.03, 0.004, 9.0); [b.turn((0.19 * math.cos(t), 0.040, 0.19 * math.sin(t)), (0.19 * math.cos(t), 0.060, 0.19 * math.sin(t)), [(0, 0), (0.016, 0), (0.016, 0.7), (0.012, 1), (0, 1)], iron, 6) for t in np.arange(6) * TAU / 6]
    b.add(hose([(0, 0.10, 0), (0, 0.45, 0), (0, 0.80, 0.0), (0.02, 1.10, 0.01), (0.10, 1.34, 0.03), (0.22, 1.43, 0.045), (0.31, 1.40, 0.05), (0.325, 1.355, 0.05)], 0.0225, 110, 0, 20), iron, None, 0.03, 0.002, 12.0)
    for y in (0.20, 0.62, 0.86): b.add(lathe([(0.018, -0.022), (0.032, -0.016), (0.035, 0), (0.032, 0.016), (0.018, 0.022)], 30, (0, y, 0), "y"), iron, None, 0.02)
    t = np.linspace(0, 1, 120); b.add(tube(np.stack([0.014 + (0.13 - 0.105 * t) * np.cos(4.2 - t * 9.0) * (1 - t * 0.55) + 0.10, 1.13 + (0.13 - 0.105 * t) * np.sin(4.2 - t * 9.0) * (1 - t * 0.55), np.full(120, 0.02)], 1), 0.0095 - 0.003 * t, 10), iron, None, 9)
    o = V([0.32, 0, 0.05]); L = lambda rows, tone, n=64: b.add(lathe(rows, n, (0.32, 0, 0.05), "y"), tone, None, 0.02, 0.0012, 14.0)
    L([(0, 1.030), (0.030, 1.022), (0.062, 1.030), (0.086, 1.046), (0.092, 1.058), (0.092, 1.070), (0.074, 1.074), (0, 1.074)], brass); L([(0, 1.232), (0.076, 1.232), (0.104, 1.226), (0.112, 1.232), (0.108, 1.242), (0.074, 1.268), (0.050, 1.280), (0.046, 1.300), (0.054, 1.306), (0.050, 1.318), (0.022, 1.332), (0.012, 1.345), (0, 1.345)], brass)
    for k in range(6): t = k * TAU / 6; p = o + V([math.cos(t) * 0.080, 0, math.sin(t) * 0.080]); b.add(hose([tuple(p + [0, 1.066, 0]), tuple(p + V([math.cos(t), 0, math.sin(t)]) * 0.007 + [0, 1.15, 0]), tuple(p + [0, 1.236, 0])], 0.0052, 22, 0, 10), brass, None, 9)
    for y in (1.115, 1.185): t = np.linspace(0, TAU, 80); b.add(tube(np.stack([0.32 + 0.0855 * np.cos(t), np.full(80, y), 0.05 + 0.0855 * np.sin(t)], 1), np.full(80, 0.0040), 8), brass, None, 9)
    t = np.linspace(0, TAU, 40); b.add(tube(np.stack([0.32 + 0.014 * np.cos(t), 1.350 + 0.014 * np.sin(t), np.full(40, 0.05)], 1), np.full(40, 0.0045), 8), iron, None, 9); b.store("lantern", 70000, 0.15)


def plankish(b, a, c, wide, thick, tone, side, grain, soft=0.004):
    """Holzleiste von a nach c, side: wohin die breite Seite zeigt"""
    a, c, side = V(a, float), V(c, float), V(side, float); way = c - a; long = np.linalg.norm(way); way /= long; side = side - way * (side @ way); side /= np.linalg.norm(side); up = np.cross(way, side); m = block((0, 0, 0), (long / 2, wide / 2, thick / 2), soft); b.add(Mesh(m.p @ np.stack([way, side, up]) + (a + c) / 2, m.f), tone, None, 0.02, 0.0012, 12.0, grain)


def make_nook():
    """Feierabend: Liegestuhl, runder Tisch mit Kanne, Bechern, Buch und Laterne, daneben der Platz der Drohne. Orte wie in nook() in web/js/meridian.js"""
    b = Old(); oak = lambda p, n: paint("#7a5632") * (0.75 + 0.5 * np.clip(fbm(p * [30, 9, 9], 3, 3) + 0.4, 0, 1))[:, None]; iron, brass, bare = aged(DARK * 1.4, 0.5, 0.7, 2.5), aged(BRASS, 0.5, 0.3, 3.0), aged(PALE * 0.75, 0.4, 0.5, 3.0); Z = 0.75
    for s in (-1, 1):
        plankish(b, (s * 0.275, 0.004, 0.44), (s * 0.275, 0.745, -0.366), 0.046, 0.022, oak, (0, 1, 1), 0.75); plankish(b, (s * 0.245, 0.004, -0.38), (s * 0.245, 0.480, 0.360), 0.044, 0.020, oak, (0, 1, -1), 0.75); plankish(b, (s * 0.300, 0.330, 0.30), (s * 0.300, 0.400, -0.12), 0.050, 0.018, oak, (1, 0, 0), 0.75)   # Armlehne
        b.turn((s * 0.225, 0.264, 0.046), (s * 0.300, 0.264, 0.046), [(0, 0), (0.0135, 0), (0.0135, 0.10), (0.0060, 0.12), (0.0060, 0.88), (0.0135, 0.90), (0.0135, 1), (0, 1)], brass, 20)
        for z in (0.24, -0.06): b.turn((s * 0.300, 0.350 + (0.24 - z) * 0.17, z), (s * 0.300, 0.362 + (0.24 - z) * 0.17, z), [(0, 0), (0.0075, 0), (0.006, 1), (0, 1)], brass, 12)
    for y, z, x in ((0.725, -0.345, 0.285), (0.462, 0.345, 0.260), (0.060, 0.385, 0.270), (0.055, -0.325, 0.240)): b.rod((-x, y, z), (x, y, z), 0.0165, oak, 24, grain=0.25)
    # Tisch: Platte aus sechs Brettern, umlaufender Eisenreif, Säule und Fuß
    o = V([0.72, 0, 0.05])
    for i in range(6):
        x0, x1 = -0.27 + i * 0.09, -0.27 + (i + 1) * 0.09 - 0.0025; xs = np.linspace(x0, x1, 12); edge = np.sqrt(np.maximum(0.27 ** 2 - xs ** 2, 1e-6)); ring = [(x, z) for x, z in zip(xs, edge)] + [(x, -z) for x, z in zip(xs[::-1], edge[::-1])]; n = len(ring); P = V([(x, y, z) for y in (0.387, 0.4145) for x, z in ring]); f = [tuple(range(n))] + [tuple(range(2 * n - 1, n - 1, -1))] + [(k, k + n, (k + 1) % n + n, (k + 1) % n) for k in range(n)]; m = tri(Mesh(P + o, f)); g = np.asarray(m.f); e = m.p[g]; vol = np.einsum("ij,ij->", e[:, 0] - m.p.mean(0), np.cross(e[:, 1] - m.p.mean(0), e[:, 2] - m.p.mean(0))); b.add(Mesh(m.p, g if vol > 0 else g[:, ::-1]), oak, None, 0.03, 0.0010, 12.0, Z)
    b.add(lathe([(0.268, 0.386), (0.2745, 0.386), (0.2755, 0.389), (0.2755, 0.412), (0.2745, 0.415), (0.268, 0.415)], 120, tuple(o), "y"), iron, None, 0.02); b.add(lathe([(0, 0.002), (0.195, 0.002), (0.200, 0.008), (0.196, 0.018), (0.120, 0.032), (0.060, 0.046), (0.036, 0.075), (0.026, 0.120), (0.032, 0.180), (0.024, 0.230), (0.024, 0.330), (0.040, 0.360), (0.110, 0.380), (0.112, 0.387), (0, 0.387)], 72, tuple(o), "y"), iron, None, 0.02, 0.001)
    # Emaillekanne mit abgeplatztem Rand
    e0 = V([0.66, 0.4145, 0.10]); chip = lambda c: (lambda p, n: np.where((fbm(p * 26, 3, 4) > 0.235)[:, None], V([0.012, 0.012, 0.014]), np.broadcast_to(paint(c), (len(p), 3)) * (0.9 + 0.2 * np.clip(fbm(p * 60, 2, 6) + 0.5, 0, 1))[:, None])); blue = chip("#356e88"); white = chip("#cfc6ae")
    b.add(lathe([(0, 0), (0.050, 0), (0.054, 0.004), (0.070, 0.030), (0.076, 0.056), (0.070, 0.086), (0.050, 0.112), (0.044, 0.120), (0.047, 0.124), (0.046, 0.128), (0.036, 0.137), (0.016, 0.144), (0.008, 0.147), (0, 0.147)], 90, tuple(e0), "y"), blue, None, 9); b.turn(e0 + [0, 0.146, 0], e0 + [0, 0.168, 0], [(0, 0), (0.005, 0), (0.005, 0.25), (0.011, 0.45), (0.011, 0.8), (0.006, 1), (0, 1)], brass, 20)
    b.add(tube(V([e0 + q for q in ([0.060, 0.045, 0.020], [0.088, 0.058, 0.030], [0.106, 0.085, 0.036], [0.120, 0.112, 0.041], [0.132, 0.122, 0.045])]), V([0.0160, 0.0130, 0.0105, 0.0090, 0.0085]), 20), blue, None, 9); b.add(hose([tuple(e0 + q) for q in ([-0.050, 0.108, -0.020], [-0.092, 0.112, -0.034], [-0.112, 0.082, -0.042], [-0.098, 0.044, -0.037], [-0.068, 0.030, -0.026])], 0.0070, 40, 0, 12), blue, None, 9)
    for x, z in ((0.83, 0.16), (0.86, -0.02)):   # Becher mit Tee auf Untertassen
        q = (x, 0.4145, z); b.add(lathe([(0, 0.002), (0.024, 0), (0.028, 0.002), (0.050, 0.011), (0.053, 0.014), (0.050, 0.015), (0.026, 0.006), (0, 0.006)], 60, q, "y"), white, None, 9); b.add(lathe([(0, 0.006), (0.020, 0.006), (0.024, 0.010), (0.031, 0.030), (0.0335, 0.054), (0.0345, 0.056), (0.0315, 0.056), (0.0290, 0.034), (0.0285, 0.046), (0, 0.046)], 60, q, "y"), lambda p, n, y0=0.4145 + 0.0455: np.where(((n[:, 1] > 0.8) & (np.abs(p[:, 1] - y0) < 0.0012))[:, None], paint("#4a2410"), white(p, n)), None, 0.006); t = np.linspace(-0.6, math.pi + 0.6, 26); b.add(tube(np.stack([x + 0.030 + 0.016 * np.sin(t), 0.4145 + 0.034 - 0.015 * np.cos(t), np.full(26, z + 0.010)], 1), np.full(26, 0.0036), 9), white, None, 9)
    c, s = math.cos(0.4), math.sin(0.4); R = V([[c, 0, s], [0, 1, 0], [-s, 0, c]]); lay = lambda m, tone, **k: b.add(Mesh(m.p @ R.T + [0.68, 0.4145, -0.11], m.f), tone, None, 9, **k)   # aufgeschlagenes Buch, die Seiten wellen sich vom Salzwasser
    lay(block((0, 0.003, 0), (0.092, 0.0030, 0.064), 0.0015), paint("#5e2a1e"))
    for q in (-1, 1):
        n, m = 40, 8; U, W = np.meshgrid(np.linspace(0, 1, n), np.linspace(-1, 1, m), indexing="ij"); high = 0.006 + 0.017 * np.sin(np.pi * np.clip(U * 0.92 + 0.08, 0, 1)) ** 0.6 * (1 - 0.35 * U) + 0.0018 * np.sin(U * 17 + W * 2 + q); top = np.stack([q * 0.086 * U, high, W * 0.059], -1).reshape(-1, 3); low = top * [1, 0, 1] + [0, 0.006, 0]; f = V([(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(n - 1) for j in range(m - 1)]); f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); f = f if q > 0 else f[:, ::-1]; rim = [(i * m, (i + 1) * m) for i in range(n - 1)] + [((n - 1) * m + j, (n - 1) * m + j + 1) for j in range(m - 1)] + [((i + 1) * m + m - 1, i * m + m - 1) for i in range(n - 1)]; N = n * m; side = V([v for x, y in rim for v in ((x, y, x + N), (y, y + N, x + N))]); side = side if q > 0 else side[:, ::-1]; F = np.concatenate([f, side]); p2 = np.concatenate([top, low])
        def text(p, n_, q=q): loc = (p - [0.68, 0.4145, -0.11]) @ R; x, z = np.abs(loc[:, 0]), loc[:, 2]; line = (np.sin(z * 900) > 0.35) & (x > 0.010) & (x < 0.074 - 0.02 * (np.sin(z * 41) > 0.7)) & (np.abs(z) < 0.048) & (n_[:, 1] > 0.4) & (np.sin(x * 1900 + np.sin(z * 377) * 9) > -0.55); return np.where(line[:, None], paint("#3a3026"), paint("#c4b48c") * (0.75 + 0.4 * np.clip(fbm(p * 30, 3, 3) + 0.5, 0, 1))[:, None])
        k_ = Mesh(p2, F); b.add(Mesh(k_.p @ R.T + [0.68, 0.4145, -0.11], k_.f), text, None, 0.0035)
    l = V([0.90, 0.4145, 0.06]); b.add(lathe([(0, 0), (0.054, 0), (0.058, 0.004), (0.054, 0.012), (0.042, 0.018), (0.040, 0.021), (0, 0.021)], 60, tuple(l), "y"), brass, None, 9); b.add(lathe([(0.030, 0.118), (0.040, 0.118), (0.056, 0.123), (0.055, 0.128), (0.036, 0.140), (0.028, 0.144), (0.026, 0.152), (0.030, 0.155), (0.020, 0.163), (0, 0.166)], 60, tuple(l), "y"), brass, None, 9); [b.rod(l + [0.043 * math.cos(t), 0.014, 0.043 * math.sin(t)], l + [0.043 * math.cos(t), 0.126, 0.043 * math.sin(t)], 0.0026, brass, 9) for t in np.arange(4) * TAU / 4 + 0.4]; [b.add(tube(l + V([[0.043 * math.cos(t), y, 0.043 * math.sin(t)] for t in np.linspace(0, TAU, 50)]), np.full(50, 0.0020), 7, cap=False), brass, None, 9) for y in (0.050, 0.088)]; t = np.linspace(0, math.pi, 30); b.add(tube(l + np.stack([0.048 * np.cos(t), 0.126 + 0.075 * np.sin(t), 0 * t], 1), np.full(30, 0.0022), 7), bare, None, 9)
    # der Platz der Drohne: Riffelplatte mit Messingring, Namensschild auf Holz
    q = V([1.45, 0, 0.15]); b.add(lathe([(0, 0.018), (0.330, 0.018), (0.342, 0.026), (0.338, 0.052), (0.312, 0.078), (0.300, 0.080), (0, 0.080)], 110, tuple(q), "y"), iron, None, 0.02, 0.0012); b.add(tube(q + V([[0.300 * math.cos(t), 0.084, 0.300 * math.sin(t)] for t in np.linspace(0, TAU, 110)]), np.full(110, 0.0130), 12, cap=False), brass, None, 9); [b.turn(q + [0.265 * math.cos(t), 0.079, 0.265 * math.sin(t)], q + [0.265 * math.cos(t), 0.087, 0.265 * math.sin(t)], [(0, 0), (0.0095, 0), (0.0095, 1), (0, 1)], bare, 6) for t in np.arange(8) * TAU / 8]
    for i in range(-5, 6):
        for j in range(-5, 6):
            x, z = i * 0.034, j * 0.034
            if math.hypot(x, z) < 0.185: a = 0.785 if (i + j) % 2 else -0.785; m = block((0, 0.0805, 0), (0.0125, 0.0022, 0.0036), 0.0015, (0, a, 0)); b.add(Mesh(m.p + q + [x, 0, z], m.f), bare, None, 9)
    m = block((0, 0, 0), (0.172, 0.047, 0.0075), 0.003, (-0.35, 0, 0)); b.add(Mesh(m.p + [1.45, 0.17, 0.498], m.f), oak, None, 0.02, 0.0010, 12.0, 0.25); m = block((0, 0.003, 0.0095), (0.138, 0.0165, 0.0020), 0.0012, (-0.35, 0, 0)); b.add(Mesh(m.p + [1.45, 0.17, 0.498], m.f), brass, None, 0.02)
    for x in (-0.13, 0.13): plankish(b, (1.45 + x, 0.02, 0.455), (1.45 + x, 0.175, 0.482), 0.020, 0.014, oak, (1, 0, 0), 0.5); m = block((0, 0.034, 0.010), (0.0040, 0.0040, 0.0020), 0.001, (-0.35, 0, 0)); b.add(Mesh(m.p + [1.45 + x * 1.18, 0.17, 0.498], m.f), bare, None, 9)
    b.store("nook", 120000, 0.15)
    # Das Tuch: gestreift, um beide Stangen genäht, sackt in der Mitte durch
    b = Old(); n, m = 150, 99; cuts = np.array([(i + 0.5 + s * e) / 3.5 - 1 for i in range(7) for s in (-1, 1) for e in (0.2496, 0.2504, 0.2996, 0.3004)]); cols = np.sort(np.concatenate([np.linspace(-1, 1, m), cuts])); m = len(cols); T, A = np.meshgrid(np.linspace(0, 1, n), cols, indexing="ij"); wrap = 0.045
    y = 0.462 + (0.725 - 0.462) * T - 0.205 * np.sin(np.pi * T) ** 0.85 - 0.018 * np.sin(np.pi * T) * (1 - A ** 2) + 0.019; z = 0.345 - 0.690 * T; x = A * (0.236 - 0.012 * np.sin(np.pi * T)); fold = 0.0028 * fbm(np.stack([x.ravel() * 9, T.ravel() * 3, 0 * x.ravel()], 1), 3, 4).reshape(n, m) * 3 + 0.0022 * np.sin(A * 26 + 3 * T) * (np.exp(-T / 0.07) + np.exp(-(1 - T) / 0.07)); P = np.stack([x, y + fold, z], -1); f = V([(i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1) for i in range(n - 1) for j in range(m - 1)]); f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); e = P.reshape(-1, 3)[f]; f = f if np.cross(e[0, 1] - e[0, 0], e[0, 2] - e[0, 0])[1] > 0 else f[:, ::-1]
    def stripes(p, n_): t_ = np.clip((0.345 - p[:, 2]) / 0.690, 0, 1); k = (p[:, 0] / (0.236 - 0.012 * np.sin(np.pi * t_)) + 1) * 3.5; band = np.abs((k % 1) - 0.5) < 0.25; thin_ = np.abs((k % 1) - 0.5) < 0.30; c = np.where(band[:, None], paint("#8c2f20"), np.where(thin_[:, None], paint("#3a3226"), paint("#a3946f"))); return c * (0.8 + 0.35 * np.clip(fbm(p * 12, 4, 3) + 0.4, 0, 1))[:, None]
    q = P.reshape(-1, 3); nn = normals(Mesh(q, f)); N = len(q); rim = [(i * m, (i + 1) * m) for i in range(n - 1)] + [((i + 1) * m + m - 1, i * m + m - 1) for i in range(n - 1)]; side = V([v for a_, c_ in rim for v in ((a_, c_, a_ + N), (c_, c_ + N, a_ + N))]); ok = np.concatenate([q + nn * 0.0012, q - nn * 0.0012]); E = ok[side]; g = np.einsum("ij,ij->i", np.cross(E[:, 1] - E[:, 0], E[:, 2] - E[:, 0]), E.mean(1) * [1, 0, 0]) < 0; side[g] = side[g][:, ::-1]; b.add(Mesh(ok, np.concatenate([f, f[:, ::-1] + N, side])), stripes, None, 9)
    for yy, zz in ((0.725, -0.345), (0.462, 0.345)):   # Saum um die Stange
        t = np.linspace(0, TAU, 28); X = np.linspace(-0.235, 0.235, 90); A_, X_ = np.meshgrid(t, X, indexing="ij"); r = 0.0205 + 0.0008 * np.sin(X_ * 150); p = np.stack([X_, yy + r * np.sin(A_), zz + r * np.cos(A_)], -1).reshape(-1, 3); f = V([(i * 90 + j, i * 90 + j + 1, (i + 1) * 90 + j + 1, (i + 1) * 90 + j) for i in range(27) for j in range(89)]); f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); e = p[f]; g = np.einsum("ij,ij->", np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]), e.mean(1) * [0, 1, 1] - [0, yy, zz]); b.add(Mesh(p, f if g > 0 else f[:, ::-1]), stripes, None, 9)
    b.store("nook_cloth", 130000, 0.15)


def woody(c, k=9): return lambda p, n, c=c, o=np.random.default_rng(k + 100).uniform(0, 40): np.asarray(c, float) * (0.70 + 0.55 * np.clip(fbm((p + o) * 14, 3, 3) + 0.4, 0, 1))[:, None]


def nailed(b, at, half, tone, grain, turn=(0, 0, 0)): b.add(block(at, half, 0.004, turn), tone, None, 0.03, 0.0014, 12.0, grain)


def crate_(b, tone, open_, place=lambda m: m):
    """Lattenkiste 0,6 x 0,42 x 0,4 mit Nägeln und Seilgriffen, siehe crate() in web/js/meridian.js"""
    g = np.random.default_rng(5); put = lambda m, *a, **k: b.add(place(m), *a, **k); nail = lambda x, y, z, s, axis: put(lathe([(0, 0), (0.0055, 0), (0.0045, s * 0.002), (0, s * 0.0028)], 9, (x, y, z), axis), DARK * 1.3, None, 9)
    for s in (-1, 1):
        for i in range(3):
            y = 0.085 + i * 0.137 + g.uniform(-0.003, 0.003); put(block((g.uniform(-0.004, 0.004), y, s * 0.200), (0.304, 0.0605, 0.0095), 0.003, (0, 0, g.uniform(-0.008, 0.008))), woody(tone * g.uniform(0.85, 1.15), i + 3 * s), None, 0.03, 0.0014, 12.0, 0.25); put(block((s * 0.292, y, 0), (0.0095, 0.0605, 0.188), 0.003, (g.uniform(-0.008, 0.008), 0, 0)), woody(tone * g.uniform(0.85, 1.15), i + 7 * s), None, 0.03, 0.0014, 12.0, 0.75)
            for x in (-0.262, 0.262): [nail(x + g.uniform(-0.004, 0.004), y + e, s * 0.2095, s, "z") for e in (-0.034, 0.034)]
        for x in (-1, 1): put(block((x * 0.262, 0.215, s * 0.178), (0.020, 0.205, 0.013), 0.004), woody(tone * 0.8, 20), None, 0.03, 0.0014, 12.0, 0.5)
        put(hose([(s * 0.300, 0.285, -0.07), (s * 0.325, 0.272, -0.06), (s * 0.336, 0.225, -0.02), (s * 0.336, 0.225, 0.02), (s * 0.325, 0.272, 0.06), (s * 0.300, 0.285, 0.07)], 0.0085, 60, 26, 10), aged(paint("#7d6a48"), 0.3, 0, 5.0), None, 9)
    for i in range(4): put(block((-0.219 + i * 0.146, 0.022, 0), (0.0705, 0.0095, 0.190), 0.003), woody(tone * 0.7, i), None, 0.03, 0.0014, 12.0, 0.75)
    for i in range(3):   # Deckel, offen lehnt er hinten
        m = block((0, 0, -0.137 + i * 0.137), (0.310, 0.0095, 0.0665), 0.003); a = -1.28 if open_ else 0; c, s = math.cos(a), math.sin(a); R = V([[1, 0, 0], [0, c, -s], [0, s, c]]); at = V([0, 0.196, -0.284]) if open_ else V([0, 0.436, 0]); put(Mesh(m.p @ R.T + at, m.f), woody(tone * (0.9 + 0.1 * i), i + 30), None, 0.03, 0.0014, 12.0, 0.25)
        if i < 2:
            m = block((-0.2 + i * 0.4, 0.0165, 0), (0.024, 0.0075, 0.195), 0.003); put(Mesh(m.p @ R.T + at, m.f), woody(tone * 0.8, i + 40), None, 0.03, 0.0014, 12.0, 0.75)


def roll_(b, a, c, r, tone, seed):
    """Aufgerolltes Papier: Spirale an den Enden, lose Kante, Schnur in der Mitte"""
    a, c = V(a, float), V(c, float); way = c - a; long = np.linalg.norm(way); way /= long; u = np.cross(way, [0.3, 0.1, 1.0]); u /= np.linalg.norm(u); v = np.cross(way, u); n = 210; t = np.linspace(0, 1, n) * TAU * 3.6 + seed; R = r * (0.40 + 0.60 * np.linspace(0, 1, n) ** 0.9); P = []
    for e in np.linspace(0, 1, 26): wob = 1 + 0.02 * math.sin(e * 9 + seed); P.append(a + way * long * e + (u * (R * np.cos(t) * wob)[:, None] + v * (R * np.sin(t))[:, None]) + way * (0.004 * np.sin(t * 0.7 + seed))[:, None] * (1 if e > 0.5 else -1))
    P = np.concatenate(P); f = V([(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(25) for j in range(n - 1)]); f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); nn = normals(Mesh(P, f)); q = np.concatenate([P + nn * 0.0006, P - nn * 0.0006]); F = np.concatenate([f, f[:, ::-1] + len(P)]); stain = lambda p, n_: np.asarray(tone, float) * (0.62 + 0.6 * np.clip(fbm(p * 14 + seed, 4, 3) + 0.4, 0, 1))[:, None]; b.add(Mesh(q, F), stain, None, 9)
    m = (a + c) / 2; q = V([m + way * 0.004 * math.sin(x * 3) + (u * math.cos(x) + v * math.sin(x)) * (r + 0.002) for x in np.linspace(0, TAU * 2, 90)]); b.add(tube(q, np.full(90, 0.0020), 6), paint("#8a2f22"), None, 9)


def make_plans():
    """Offene Kiste mit gerollten Bauplänen, einer liegt aufgeschlagen im Sand"""
    b = Old(); crate_(b, paint("#7a5632"), True, lambda m: Mesh(m.p - [0, 0.058, 0], m.f)); b.store("plans", 90000, 0.12); b = Old(); spots = [(-0.18, 0.02, 0.30, -0.22), (-0.09, -0.06, 0.18, -0.10), (0.0, 0.04, -0.05, 0.02), (0.085, -0.03, -0.16, 0.13), (0.17, 0.05, -0.28, 0.24)]
    for i, (x, z, lx, lz) in enumerate(spots): roll_(b, (x, -0.013, z), (x + lz * 0.5, 0.54 + 0.05 * (i % 3), z + lx * 0.28), 0.036 + 0.004 * (i % 2), paint(["#d8c9a4", "#33608c", "#e6dabb", "#cdbb92", "#2c557f"][i]), i * 1.7)
    n, m = 300, 200; U, W = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, m), indexing="ij"); x, z = U * 0.27, W * 0.18; curl = 0.055 * np.clip(np.abs(U) - 0.82, 0, 1) ** 1.5 * 12; y = 0.029 + curl + 0.006 * fbm(np.stack([U.ravel() * 2, 0 * U.ravel(), W.ravel() * 2], 1), 3, 4).reshape(n, m) * 3; c, s = math.cos(0.5), math.sin(0.5); P = np.stack([x * c + z * s + 0.62, y, -x * s + z * c + 0.30], -1).reshape(-1, 3); f = V([(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(n - 1) for j in range(m - 1)]); f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])
    line = np.zeros((n, m)); draw = lambda k, w_=0.0016: np.maximum(line, np.clip(1.4 - np.abs(k) / w_, 0, 1))   # der Rumpf im Längsschnitt mit Spanten, dazu Maßlinien und Schriftfeld
    hull = np.hypot(x / 0.185, (z + 0.015) / 0.062); line = draw((hull - 1) * 0.06); line = draw((hull - 0.90) * 0.06, 0.0009); inside = hull < 0.9
    for q in np.linspace(-0.15, 0.15, 9): line = np.maximum(line, np.clip(1.4 - np.abs(x - q) / 0.0009, 0, 1) * inside)
    line = np.maximum(line, np.clip(1.4 - np.abs(z + 0.02) / 0.0009, 0, 1) * inside); tower = (np.abs(np.abs(x + 0.01) - 0.032) < 0.0012) & (z < -0.074) & (z > -0.120) | (np.abs(z + 0.120) < 0.0012) & (np.abs(x + 0.01) < 0.032); line = np.maximum(line, tower); line = np.maximum(line, ((np.abs(z - 0.085) < 0.0009) & (np.abs(x) < 0.19)) | ((np.abs(np.abs(x) - 0.19) < 0.0009) & (np.abs(z - 0.085) < 0.008))); bx = (np.abs(x - 0.18) < 0.065) & (np.abs(z - 0.135) < 0.024); rim = bx & ((np.abs(np.abs(x - 0.18) - 0.064) < 0.0012) | (np.abs(np.abs(z - 0.135) - 0.023) < 0.0012) | (np.abs(z - 0.135) < 0.0009)); line = np.maximum(line, rim); text = (np.abs(x + 0.13) < 0.08) & (np.abs(z - 0.13) < 0.03) & (np.sin(z * 700) > 0.6) & (np.sin(x * 1500 + np.sin(z * 377) * 9) > -0.5); line = np.maximum(line, text * 0.8)
    L = line.ravel(); q = np.concatenate([P, P - [0, 0.0014, 0]]); ink = np.concatenate([L, L * 0]); b.add(Mesh(q, np.concatenate([f, f[:, ::-1] + len(P)])), lambda p, n_: (paint("#204a72") * (0.55 + 0.7 * np.clip(fbm(p * 11, 4, 3) + 0.4, 0, 1))[:, None]) * (1 - ink[:, None]) + paint("#c9d8dc") * ink[:, None] * 0.8, None, 9)
    b.store("plans_paper", 170000, 0.12)


def make_debris():
    """Was von den Innereien des kleinen Boots übrig ist: aufgerissener Sitz mit Federn, verbogene Welle, geknickte Rohre, abgerissene Kabel, ein zerbrochenes Messgerät"""
    b = Old(); g = np.random.default_rng(8); iron, rust, pale, brass = aged(DARK * 1.4, 0.4, 0.9, 3.0), aged(paint("#8a4a28"), 0.4, 0.9, 3.0), aged(PALE * 0.8, 0.4, 0.8, 3.0), aged(BRASS, 0.5, 0.5, 3.0)
    a, c, e = 0.10, 0.35, 1.28; X = V([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]); Y = V([[math.cos(c), 0, math.sin(c)], [0, 1, 0], [-math.sin(c), 0, math.cos(c)]]); Z = V([[math.cos(e), -math.sin(e), 0], [math.sin(e), math.cos(e), 0], [0, 0, 1]]); R = X @ Y @ Z; b.move = lambda p: np.asarray(p) @ R.T + [0.075, 0.150, 0.045]
    # Polster: x ist die Dicke, gesteppt in vier Wülsten, oben quer aufgerissen
    n, m = 150, 120; U, W = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, m), indexing="ij"); tear = np.exp(-((U - 0.35 - 0.12 * np.sin(W * 7)) / 0.10) ** 2) * smooth(np.abs(W - 0.1), 0.62, 0.35)
    for s in (-1, 1):
        puff = 0.030 * np.abs(np.sin((U + 1) * 2 * math.pi)) ** 0.5 * (1 - W ** 8) + 0.016 * (1 - np.abs(U) ** 10) * (1 - np.abs(W) ** 10); wrinkle = 0.0035 * fbm(np.stack([U.ravel() * 6, W.ravel() * 9, 0 * U.ravel() + s], 1), 4, 3).reshape(n, m) * 3; h = (puff + wrinkle) - (0.040 * tear if s > 0 else 0); P = np.stack([s * h, U * 0.172, W * 0.142], -1).reshape(-1, 3); f = V([(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(n - 1) for j in range(m - 1)]); f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); q = P[f]; f = f if np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])[:, 0].sum() * s > 0 else f[:, ::-1]; torn = tear.ravel() * (s > 0); b.add(Mesh(P, f), lambda p, n_, torn=torn: (paint("#6a2f1e") * (0.55 + 0.7 * np.clip(fbm(p * 24, 4, 3) + 0.4, 0, 1))[:, None]) * (1 - smooth(torn, 0.35, 0.5))[:, None] + paint("#a98c52") * (0.5 + 0.8 * np.clip(fbm(p * 90, 3, 5) + 0.4, 0, 1))[:, None] * smooth(torn, 0.35, 0.5)[:, None], None, 9)
    for k in range(4): t = np.linspace(0, TAU * 5, 120); y, z = 0.058 + g.uniform(-0.02, 0.02), -0.06 + k * 0.045; b.add(tube(np.stack([0.004 + t * 0.0019 * (1 + 0.5 * (k == 2)), y + 0.0115 * np.cos(t) + 0.0006 * t, z + 0.0115 * np.sin(t)], 1), np.full(120, 0.0018), 7), pale, None, 9)
    for s in (-1, 1): b.add(hose([(-0.034, -0.21, s * 0.150), (-0.030, -0.10, s * 0.152), (-0.032, 0.10, s * 0.152), (-0.030, 0.178, s * 0.146), (-0.028, 0.186, s * 0.100), (-0.028, 0.186, 0)], 0.0085, 50, 0, 12), iron, None, 9)
    b.move = None
    bent = lambda pts, r, tone, n=60: b.add(hose(pts, r, n, 0, 18), tone, None, 0.03, 0.0012, 12.0)
    bent([(-0.52, 0.300, -0.16), (-0.25, 0.395, -0.085), (0.0, 0.462, 0.0), (0.20, 0.545, 0.10), (0.46, 0.620, 0.22)], 0.0250, iron); [b.turn(V([-0.52, 0.30, -0.16]) + V([0.98, 0.32, 0.38]) * t, V([-0.52, 0.30, -0.16]) + V([0.98, 0.32, 0.38]) * (t + 0.03), [(0, 0), (0.040, 0), (0.043, 0.1), (0.043, 0.9), (0.040, 1), (0, 1)], rust, 34) for t in (0.0, 0.12, 0.94)]
    bent([(0.27, 0.085, -0.300), (0.10, 0.078, -0.262), (-0.14, 0.135, -0.215), (-0.34, 0.255, -0.200), (-0.52, 0.352, -0.215)], 0.0125, rust); bent([(-0.86, 0.013, 0.34), (-0.70, 0.012, 0.50), (-0.42, 0.013, 0.60), (-0.12, 0.012, 0.61), (0.10, 0.013, 0.66)], 0.0115, pale)
    for k, col in enumerate(("#15181b", "#7a2a1e", "#15181b", "#23506e", "#8a7a3a")): z = 0.10 + k * 0.032; bent([(0.452, 0.475 - 0.02 * k, z), (0.418, 0.330, z + 0.01), (0.372, 0.200, z + 0.02 * math.sin(k * 2)), (0.300 - 0.01 * k, 0.082, z + 0.03), (0.235 - 0.02 * k, 0.034, z + 0.07), (0.14 - 0.05 * (k % 3), 0.012, z + 0.11 + 0.02 * k), (0.02 - 0.05 * (k % 2), 0.009, z + 0.14)], 0.0048, paint(col) * 0.8, 90)
    o = V([-0.17, 0.050, 0.33]); b.turn(o, o + V([-0.018, 0.045, 0.018]), [(0, 0), (0.046, 0), (0.052, 0.08), (0.052, 0.70), (0.058, 0.76), (0.058, 0.95), (0.052, 1.0), (0.047, 0.92), (0.046, 0.76), (0, 0.76)], brass, 52); nn = V([-0.018, 0.045, 0.018]); nn = nn / np.linalg.norm(nn); q = o + nn * 0.041; b.turn(q, q + nn * 0.0015, [(0, 0), (0.0455, 0), (0.0455, 1), (0, 1)], paint("#c4b88f") * 0.8, 40)
    for _ in range(34): t, r = g.uniform(0, TAU), g.uniform(0.15, 0.62); p = V([r * math.cos(t), 0.012, r * math.sin(t) * 0.8 + 0.05]); k = g.integers(0, 3); (b.turn(p, p + [0.004, 0.010, 0.002], [(0, 0), (0.0085, 0), (0.0085, 0.6), (0.006, 1), (0, 1)], pale, 6) if k == 0 else b.rod(p, p + [g.uniform(-0.04, 0.04), 0.004, g.uniform(-0.04, 0.04)], 0.0035, rust, 8) if k == 1 else b.add(block(tuple(p), (g.uniform(0.01, 0.03), 0.002, g.uniform(0.01, 0.025)), 0.0008, (g.uniform(-0.3, 0.3), t, g.uniform(-0.3, 0.3))), rust, None, 9))
    b.store("debris", 90000, 0.12)


def sweep(path, out, wide, high):
    """Flacheisen entlang eines Wegs. out: Richtung nach außen an jedem Punkt"""
    q, o = np.asarray(path, float), np.asarray(out, float); w = np.gradient(q, axis=0); w /= np.linalg.norm(w, axis=1, keepdims=True); o = o - (o * w).sum(1)[:, None] * w; o /= np.linalg.norm(o, axis=1, keepdims=True); t = np.cross(w, o); n = len(q)
    p = np.stack([q + t * x * wide / 2 + o * y * high / 2 for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 1).reshape(-1, 3); f = [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(n - 1) for j in range(4)] + [(3, 2, 1, 0), tuple((n - 1) * 4 + j for j in range(4))]; m = tri(Mesh(p, f)); g = np.asarray(m.f); c = p.reshape(n, 4, 3).mean(1); mid = p[g].mean(1)
    near = c[np.minimum(g[:, 0] // 4, n - 1)]; turn = (np.cross(p[g[:, 1]] - p[g[:, 0]], p[g[:, 2]] - p[g[:, 0]]) * (mid - near)).sum(1); return Mesh(p, g[:, ::-1] if turn.sum() < 0 else g)


def sheeting(at, n, m, thick):
    """Ein Blech mit zwei Seiten und Kanten. at(u, v, tiefe) -> Orte, u und v von 0 bis 1"""
    U, W = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m), indexing="ij"); u, w_ = U.ravel(), W.ravel(); top, low = at(u, w_, 0.0), at(u, w_, thick); k = n * m; f = np.array([(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(n - 1) for j in range(m - 1)])
    rim = [j for j in range(m)] + [i * m + m - 1 for i in range(1, n)] + [(n - 1) * m + j for j in range(m - 2, -1, -1)] + [i * m for i in range(n - 2, 0, -1)]; edge = np.array([(a, b, b + k, a + k) for a, b in zip(rim, rim[1:] + rim[:1])]); split_ = lambda q: np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
    if (np.cross(top[f[:, 1]] - top[f[:, 0]], top[f[:, 2]] - top[f[:, 0]]) * (top - low)[f[:, 0]]).sum() < 0: f, edge = f[:, ::-1], edge[:, ::-1]   # die Oberseite zeigt immer vom Blech weg
    p = np.concatenate([top, low]); return Mesh(p, np.concatenate([split_(f), split_(f[:, ::-1]) + k, split_(edge[:, ::-1])])), np.concatenate([u, u]), np.concatenate([w_, w_])


def make_hulk():
    """Der aufgerissene halbe Rumpf und eine abgerissene Düse. Das Rohr aus make_debris liegt auf seinen Rändern"""
    b = Old(); g = np.random.default_rng(12); R, UP = 0.477, 0.42; rip = lambda x, k, s: 1 - 5.0 * np.abs(fbm(np.stack([x * s, 0 * x + k * 3.7, 0 * x + 1.3], 1), 2, 7)); wave = lambda x, k: 0.95 * rip(x, k, 5.0) + 0.40 * rip(x, k + 5, 17.0) + 0.14 * rip(x, k + 9, 60.0) - 0.5   # gerissenes Blech: spitze Zacken, dazwischen runde Buchten
    def hull(u, v, deep):   # u: um den Bauch herum, v: der Länge nach
        z0 = (v * 2 - 1) * 0.43; left, right = -1.30 + 0.05 * wave(z0, 1), 1.93 + 0.10 * wave(z0, 4) - 0.35 * smooth(z0, 0.12, 0.40); a = left + (right - left) * u; z = z0 * (1 + 0.075 * wave(a * 0.5, 2.0 + 3 * (z0 > 0)) * np.abs(v * 2 - 1) ** 3)
        torn = np.maximum(smooth(u, 0.10, 0.0), smooth(u, 0.90, 1.0)); ends = smooth(np.abs(v * 2 - 1), 0.80, 1.0); q = np.stack([a * 5, z * 9, 0 * a], 1); curl = 0.020 * torn * fbm(q * 0.8 + 3, 2, 4) * 2 + 0.050 * ends * fbm(q * 0.6 + 9, 2, 8) * 2; dent = -0.030 * np.exp(-(((a - 0.95) / 0.22) ** 2 + ((z + 0.06) / 0.10) ** 2)) + 0.0045 * fbm(q * 0.9, 3, 2); r = R + curl + dent - deep
        return np.stack([r * np.sin(a), UP - r * np.cos(a), z], 1)
    m, u, v = sheeting(hull, 330, 170, 0.0065); half = len(m.p) // 2; inside = np.arange(len(m.p)) >= half; z0 = (v * 2 - 1) * 0.43; near = np.minimum(np.minimum(u, 1 - u) * 1.55, np.minimum(v, 1 - v) * 0.86)
    q = m.p; coat = fbm(q * 6, 4, 3); fine = fbm(q * 34, 3, 9); chip = smooth(coat + 0.35 * fine + 0.22 * np.exp(-near / 0.03), 0.15, 0.19)[:, None]; outside = np.where((np.abs(z0) < 0.10)[:, None], paint("#1f6472") * 0.9, paint("#c3c2b0") * 0.80); inner = paint("#56624f") * 0.75; c = np.where(inside[:, None], inner, outside) * (0.80 + 0.45 * coat[:, None] + 0.18 * fine[:, None])
    drip = smooth(fbm(np.stack([u * 60, u * 3, z0 * 14], 1), 3, 6), 0.05, 0.30)[:, None] * 0.45; c = c * (1 - drip) + RUST * 0.8 * drip; seam = np.exp(-(np.abs(np.abs(z0) - 0.215) / 0.0016) ** 2)[:, None] * 0.6; c = c * (1 - seam) + V([0.02, 0.02, 0.018]) * seam; bare = RUST * (0.65 + 1.3 * np.clip(fine[:, None] + 0.35, 0, 1)); c = c * (1 - chip) + bare * chip; low = smooth(q[:, 1], 0.14, 0.0)[:, None] * 0.55; c = c * (1 - low) + MOSS * 0.8 * low; b.done.append((m.p, np.clip(c, 0, 1), np.asarray(m.f, int), np.zeros(len(m.p))))
    spots = [(uu, vv) for vv in (0.045, 0.232, 0.268, 0.500 - 0.128, 0.500 + 0.128, 0.732, 0.768, 0.955) for uu in np.arange(0.03, 0.98, 0.0165)] + [(uu, vv) for uu in (0.33, 0.70) for vv in np.arange(0.06, 0.95, 0.030)]; spots = V([t for t in spots if g.random() > 0.04]); e = 1e-3
    P = hull(spots[:, 0], spots[:, 1], 0.0); N = np.cross(hull(spots[:, 0], spots[:, 1] + e, 0) - P, hull(spots[:, 0] + e, spots[:, 1], 0) - P); N /= np.linalg.norm(N, axis=1, keepdims=True); mid = P - [0, UP, 0]; mid[:, 2] = 0; N *= np.sign((N * mid).sum(1))[:, None]
    iron, rust, primer, brass = aged(DARK * 1.4, 0.4, 0.9, 3.0), aged(paint("#8a4a28"), 0.4, 0.9, 3.0), aged(paint("#6b7462"), 0.4, 0.95, 3.0), aged(BRASS, 0.5, 0.5, 3.0)
    head = tri(lathe([(0.0046, 0.0), (0.0046, 0.0008), (0.0036, 0.0021), (0.0016, 0.0028), (0, 0.0029)], 9)); A = np.cross(N, [0.1, 0.2, 1.0]); A /= np.linalg.norm(A, axis=1, keepdims=True); B = np.cross(N, A); hp = np.asarray(head.p); hf = np.asarray(head.f); k = len(hp)
    for s in (1, -1): base = P - (0 if s > 0 else 0.0068) * N; q = (base[:, None] + hp[None, :, :1] * A[:, None] * s + hp[None, :, 1:2] * N[:, None] * s + hp[None, :, 2:] * B[:, None]).reshape(-1, 3); f = (hf[None] + np.arange(len(P))[:, None, None] * k).reshape(-1, 3); t = q[f[:len(hf)]]; f = f if (np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]) * (t.mean(1) - P[0])).sum() > 0 else f[:, ::-1]; tone = np.where(g.random(len(P)) < 0.4, 1, 0)[:, None]; col = np.repeat(tone * RUST * 0.9 + (1 - tone) * (paint("#a8a794") * 0.55 if s > 0 else primer(P, N) * 0.8), k, 0); b.done.append((q, col, f, np.zeros(len(q))))
    # Spanten: Winkelprofile mit Erleichterungslöchern, einer ist abgerissen und verbogen
    for z, u0, u1, bend in ((-0.300, 0.030, 0.955, 0.0), (0.0, 0.035, 0.620, 0.10), (0.300, 0.050, 0.900, 0.0)):
        t = np.linspace(u0, u1, 150); vv = np.full(150, (z / 0.43 + 1) / 2); on = hull(t, vv, 0.0065); up_ = hull(t, vv, 0.05) - on; up_ /= np.linalg.norm(up_, axis=1, keepdims=True); off = bend * smooth(t, u1 - 0.20, u1)[:, None] ** 1.6; lift = up_ * off + V([0, 0, 0.5]) * off
        b.add(sweep(on + up_ * 0.0025 + lift, up_, 0.034, 0.005), primer, None, 9); b.add(sweep(on + up_ * 0.0220 + V([0, 0, 0.0155]) + lift, up_, 0.0045, 0.040), primer, None, 9)
        for i in range(6, 146, 7): c0 = on[i] + up_[i] * 0.024 + V([0, 0, 0.0155]) + lift[i]; [b.turn(c0 + V([0, 0, s * 0.0023]), c0 + V([0, 0, s * 0.0029]), [(0, 0), (0.0095, 0), (0.0095, 1), (0, 1)], V([0.010, 0.011, 0.010]), 16) for s in (-1, 1)]
    for uu, v0, v1 in ((0.20, 0.06, 0.94), (0.50, 0.05, 0.70), (0.72, 0.10, 0.95)): t = np.linspace(v0, v1, 60); on = hull(np.full(60, uu), t, 0.0065); up_ = hull(np.full(60, uu), t, 0.05) - on; up_ /= np.linalg.norm(up_, axis=1, keepdims=True); b.add(sweep(on + up_ * 0.0085, up_, 0.0045, 0.017), primer, None, 9)
    # Die Düse: abgerissen, liegt daneben im Sand
    a, c_, e_ = 0.15, -1.05, 0.30; X = V([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]); Y = V([[math.cos(c_), 0, math.sin(c_)], [0, 1, 0], [-math.sin(c_), 0, math.cos(c_)]]); Z = V([[math.cos(e_), -math.sin(e_), 0], [math.sin(e_), math.cos(e_), 0], [0, 0, 1]]); T_ = X @ Y @ Z; b.move = lambda p: np.asarray(p) @ T_.T + [0.90, 0.170, 0.40]
    duct = aged(paint("#c07a24") * 0.85, 0.45, 0.85, 3.2); rim = lambda an, h: 1 + 0.030 * np.exp(-(((an - 2.2 + math.pi) % TAU - math.pi) / 0.35) ** 2) * -1.6 + 0.004 * np.sin(an * 3 + 1); b.add(lathe([(0.176, -0.088), (0.181, -0.092), (0.187, -0.086), (0.198, -0.060), (0.211, -0.010), (0.217, 0.040), (0.214, 0.066), (0.206, 0.079), (0.199, 0.081), (0.194, 0.070), (0.186, 0.030), (0.179, -0.020), (0.175, -0.070), (0.176, -0.088)], 220, (0, 0, 0), "x", rim), duct, None, 0.02, 0.0016, 9.0)
    b.turn((0.046, 0, 0), (0.165, 0, 0), [(0, 0), (0.040, 0), (0.047, 0.08), (0.046, 0.50), (0.036, 0.80), (0.018, 0.97), (0, 1)], iron, 60); [b.turn((x, 0, 0), (x + 0.006, 0, 0), [(0.044, 0), (0.0495, 0.2), (0.0495, 0.8), (0.044, 1)], pale_, 48) for x, pale_ in ((0.060, brass), (0.112, rust))]
    for k_ in range(3):   # Leitbleche
        t = k_ * TAU / 3 + 0.5; r_ = np.linspace(0.040, 0.190, 12); d_ = V([0, math.cos(t), math.sin(t)]); b.add(sweep(np.stack([np.full(12, 0.064), r_ * d_[1], r_ * d_[2]], 1), np.tile([1.0, 0, 0], (12, 1)), 0.0060, 0.075), iron, None, 9)
    b.turn((-0.052, 0, 0), (0.046, 0, 0), [(0, 0), (0.012, 0.0), (0.026, 0.16), (0.034, 0.40), (0.036, 0.62), (0.036, 0.96), (0.030, 1), (0, 1)], brass, 52)
    for k_, (long, curl) in enumerate(((0.130, 0.0), (0.128, 0.045), (0.050, 0.0), (0.131, 0.012))):   # vier Flügel: einer abgebrochen, einer verbogen
        t0 = k_ * TAU / 4 + 0.3; c0, s0 = math.cos(t0), math.sin(t0)
        def wing_(uu, vv, deep, long=long, curl=curl, c0=c0, s0=s0):
            r_ = 0.030 + long * uu; k1 = r_ / 0.166; chord = (0.050 + 0.062 * np.sin(np.pi * np.minimum(1, k1 * 0.86 + 0.08))) * (1 - 0.55 * uu ** 7 * (long > 0.1)); pitch = np.arctan2(0.075, r_ * 1.1); w_ = (vv - 0.5) * chord; x = w_ * np.sin(pitch) - deep - curl * uu ** 2.5; y = w_ * np.cos(pitch) - 0.030 * uu ** 2; return np.stack([x - 0.004, r_ * c0 - y * s0, r_ * s0 + y * c0], 1)
        m, _, _ = sheeting(wing_, 40, 26, 0.0050); f = np.asarray(m.f); b.add(Mesh(m.p, f), brass, None, 9)
    b.move = None; b.store("hulk", 210000, 0.14)


# ------------------------------------------------------------------------------------------------ Der neue Tauchtank: erst das Gerippe, dann halb verkleidet
def tankwork(done):
    b = Old(); UP, R, HALF = 0.86, 0.494, 1.15; g = np.random.default_rng(31); prime, iron, bare, timber, brass = aged(paint("#8f3f2a") * 0.85, 0.25, 0.35, 3.0), aged(DARK * 1.45, 0.35, 0.6, 3.0), aged(PALE * 0.75, 0.25, 0.45, 3.0), aged(paint("#7b5a36") * 0.75, 0.5, 0.0, 3.0), aged(BRASS, 0.5, 0.3, 3.0)
    def at(x, a, r=R): e = np.maximum(0, np.abs(x) - HALF) / 0.36; q = r * np.sqrt(np.maximum(0.0, 1 - e * e)); return np.stack([x + 0 * q, UP - np.cos(a) * q, np.sin(a) * q], -1)   # a = 0 ist unten
    def ring_(x, r0, r1, wide, tone, sides=180, **k): b.add(lathe([(r0, -wide / 2), (r1, -wide / 2), (r1, wide / 2), (r0, wide / 2), (r0, -wide / 2)], sides, (x, UP, 0), "x"), tone, None, 0.05, **k)
    # Böcke aus Kanthölzern mit Keilen, Bolzen und Querhölzern
    for x in (-0.72, 0.72):
        for s in (-1, 1):
            p, q = V([x, -0.10, s * 0.585]), V([x, 0.300, s * 0.340]); b.add(sweep(np.linspace(p, q, 12), np.tile([1.0, 0, 0], (12, 1)), 0.075, 0.085), timber, None, 0.03, 0.0015, 14.0, 0.5); b.add(block((x, 0.010, s * 0.535), (0.115, 0.014, 0.105), 0.004), timber, None, 0.03, 0.0015, 14.0, 0.25)
            b.add(sweep(V([[x, 0.3165, s * 0.150], [x, 0.344, s * 0.210], [x, 0.382, s * 0.275], [x, 0.430, s * 0.340]]) + V([0, -0.012, 0]), np.tile([0, 1.0, -s * 0.6], (4, 1)), 0.080, 0.050), timber, None, 0.03, 0.0012, 14.0, 0.75); [b.turn((x - 0.052, y, z), (x + 0.052, y, z), [(0, 0), (0.0115, 0), (0.0115, 0.06), (0.018, 0.07), (0.018, 0.10), (0.006, 0.10), (0.006, 0.90), (0.018, 0.90), (0.018, 0.93), (0.0115, 0.94), (0.0115, 1), (0, 1)], iron, 6) for y, z in ((0.262, s * 0.363), (0.272, s * 0.300))]
        b.add(block((x + 0.001, 0.268, 0), (0.0390, 0.0420, 0.420), 0.004), timber, None, 0.03, 0.0014, 14.0, 0.75); b.add(block((x + 0.076, 0.110, 0), (0.0140, 0.036, 0.480), 0.003), timber, None, 0.03, 0.0014, 14.0, 0.75)
    b.add(block((0, 0.110, 0.0), (0.66, 0.034, 0.014), 0.003), timber, None, 0.03, 0.0014, 14.0, 0.25)
    # Spantringe: Steg und Gurt, dazu Längsstringer, an jeder Kreuzung verschweißt
    xs = (-1.15, -0.767, -0.383, 0.0, 0.383, 0.767, 1.15)
    for x in xs: ring_(x, 0.448, R, 0.0055, prime); ring_(x, 0.444, 0.4495, 0.030, prime)
    for i in range(12):
        a = (i + 0.5) * TAU / 12; x = np.concatenate([np.linspace(-1.496, -1.15, 26), np.linspace(-1.10, 1.10, 45), np.linspace(1.15, 1.496, 26)]); on = at(x, np.full(len(x), a), 0.485); up_ = np.stack([np.sign(x) * smooth(np.abs(x), 1.15, 1.5) * 0.8, -np.cos(a) + 0 * x, np.sin(a) + 0 * x], 1); b.add(sweep(on, up_, 0.0050, 0.0180), prime, None, 9); b.add(sweep(on - up_ / np.linalg.norm(up_, axis=1, keepdims=True) * 0.0090 + V([0, math.sin(a), math.cos(a)]) * 0.0085, up_, 0.0180, 0.0042), prime, None, 9)
        for xr in xs: q = at(V([xr]), V([a]), 0.482)[0]; [b.add(hose([tuple(q + V([s * 0.0045, 0, 0]) + V([0, math.sin(a), math.cos(a)]) * t) for t in (-0.012, 0, 0.012)], 0.0030, 9, 3, 8), V([0.10, 0.095, 0.088]), None, 9) for s in (-1, 1)]
    for s in (-1, 1):   # Endplatten mit Flansch und Schrauben
        b.turn((s * 1.470, UP, 0), (s * 1.545, UP, 0), [(0, 0), (0.118, 0), (0.122, 0.05), (0.122, 0.20), (0.150, 0.24), (0.150, 0.52), (0.096, 0.56), (0.092, 0.80), (0.060, 0.84), (0.060, 1), (0, 1)], iron, 80); [b.turn(V([s * 1.508, UP + 0.136 * math.cos(t), 0.136 * math.sin(t)]), V([s * 1.523, UP + 0.136 * math.cos(t), 0.136 * math.sin(t)]), [(0, 0), (0.0105, 0), (0.0105, 0.75), (0.008, 1), (0, 1)], bare, 6) for t in np.arange(10) * TAU / 10]
    if done: plates(b, at, g)
    for x in (-0.575, 0.575):   # Spannbänder, sie halten alles auf den Böcken
        ring_(x, 0.5045, 0.5085, 0.052, iron); [b.add(block((x, UP + 0.530, s * 0.020), (0.026, 0.026, 0.0045), 0.0015), iron, None, 9) for s in (-1, 1)]; b.turn((x, UP + 0.533, -0.048), (x, UP + 0.533, 0.048), [(0, 0), (0.012, 0), (0.012, 0.16), (0.0062, 0.17), (0.0062, 0.83), (0.012, 0.84), (0.012, 1), (0, 1)], bare, 6)
    # Gasflasche mit Schlauch, zwei Leuchten, Werkzeug auf dem Boden
    blue = aged(paint("#2f6a8a") * 0.8, 0.35, 0.7, 4.0); b.add(lathe([(0, -0.02), (0.082, -0.02), (0.088, -0.012), (0.088, 0.400), (0.082, 0.432), (0.064, 0.462), (0.040, 0.480), (0.030, 0.486), (0.030, 0.506), (0.022, 0.508), (0, 0.508)], 96, (-1.72, 0, 0.55), "y"), blue, None, 0.03, 0.0010, 9.0); ring2 = lambda y: b.add(lathe([(0.0885, y - 0.012), (0.0900, y - 0.012), (0.0900, y + 0.012), (0.0885, y + 0.012)], 90, (-1.72, 0, 0.55), "y"), paint("#c7b06a") * 0.6, None, 0.03); ring2(0.350)
    b.turn((-1.72, 0.500, 0.55), (-1.72, 0.560, 0.55), [(0, 0), (0.014, 0), (0.014, 0.55), (0.009, 0.6), (0.009, 1), (0, 1)], brass, 24); b.turn((-1.72, 0.556, 0.55), (-1.72, 0.574, 0.55), [(0, 0), (0.030, 0.1), (0.034, 0.5), (0.030, 0.9), (0, 1)], aged(RED * 0.8, 0.3, 0.5, 4.0), 30); b.turn((-1.72, 0.525, 0.55), (-1.772, 0.530, 0.535), [(0, 0), (0.008, 0), (0.008, 0.6), (0.011, 0.65), (0.011, 1), (0, 1)], brass, 16)
    b.add(hose([(-1.772, 0.530, 0.535), (-1.86, 0.47, 0.50), (-1.95, 0.22, 0.42), (-1.98, 0.035, 0.26), (-1.90, 0.018, 0.06), (-1.80, 0.10, -0.02), (-1.70, 0.52, -0.02), (-1.62, 0.80, 0.0), (-1.545, UP, 0)], 0.0125, 160, 0, 14), V([0.016, 0.017, 0.019]), None, 0.03)
    b.turn((1.75, -0.03, -0.35), (1.75, 0.030, -0.35), [(0, 0), (0.165, 0), (0.170, 0.5), (0.150, 0.8), (0.030, 1), (0, 1)], iron, 60); b.add(hose([(1.75, 0.0, -0.35), (1.75, 0.70, -0.352), (1.748, 1.40, -0.35), (1.735, 1.66, -0.345), (1.62, 1.745, -0.290), (1.42, 1.735, -0.185), (1.27, 1.700, -0.105), (1.22, 1.665, -0.080)], 0.0155, 160, 0, 18), iron, None, 0.03, 0.0008, 9.0); b.turn((1.75, 0.72, -0.352), (1.75, 0.78, -0.352), [(0.012, 0), (0.026, 0.1), (0.026, 0.9), (0.012, 1)], brass, 28)
    b.add(lathe([(0, 0.128), (0.020, 0.128), (0.024, 0.100), (0.036, 0.088), (0.060, 0.066), (0.108, 0.010), (0.112, 0.004), (0.109, 0.001), (0.103, 0.008), (0.054, 0.060), (0.020, 0.074), (0, 0.074)], 72, (1.22, 1.545, -0.08), "y"), aged(paint("#4a5a4e"), 0.4, 0.6, 4.0), None, 0.03); [b.add(hose([(1.22 + 0.104 * math.cos(t), 1.548, -0.08 + 0.104 * math.sin(t)), (1.22 + 0.060 * math.cos(t), 1.522, -0.08 + 0.060 * math.sin(t)), (1.22, 1.512, -0.08)], 0.0024, 14, 0, 7), bare, None, 9) for t in np.arange(6) * TAU / 6]
    b.store("tankhalf" if done else "tankframe", 330000 if done else 240000, 0.16)


def plates(b, at, g):
    """Gewalzte Bleche, Stoß an Stoß auf den Spanten, dazwischen Schweißraupen mit Anlauffarben. Zwei lehnen noch daneben"""
    step, xs = TAU / 8, (-1.15, -0.3833, 0.3833, 1.15); laid = [(row, k) for row in range(8) for k in range(3) if (row + k * 0.34) / 8 <= 0.55]; place = lambda row: ((row + 1) // 2) * (1 if row % 2 else -1) * step; have = {(round(place(r) / step), k) for r, k in laid}
    for row, k in laid:
        a0, x0, x1 = place(row) - step / 2, xs[k], xs[k + 1]; seed = row * 7 + k * 3; kind = (row * 3 + k * 5) % 7 < 2; base = paint("#7f8b88") * 0.62 if kind else paint("#b9b7a2") * 0.72; edge = lambda i, j: (i, j) in have; i_ = round(place(row) / step)
        def shell(u, v, deep, a0=a0, x0=x0, x1=x1, seed=seed): a = a0 + 0.0022 + (step - 0.0044) * u; x = x0 + 0.0014 + (x1 - x0 - 0.0028) * v; q = np.stack([a * 4 + seed, x * 5, 0 * a], 1); lay = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)); r = 0.5015 - deep + 0.0022 * fbm(q, 2, seed) * smooth(lay, 0, 0.12); return at(x, a, 1.0) * [0, 0, 0] + np.stack([x, 0.86 - np.cos(a) * r, np.sin(a) * r], 1)
        m, u, v = sheeting(shell, 74, 120, 0.0065); inner = np.arange(len(m.p)) >= len(m.p) // 2; f = np.asarray(m.f); t = m.p[f[:40]]; out = (np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]) * (t.mean(1) - [0, 0.86, 0]) * [0, 1, 1]).sum(); f = f if out > 0 else f[:, ::-1]
        n1, n2, n3 = fbm(m.p * 4 + seed, 4, 2), fbm(m.p * 21, 3, 5), fbm(m.p * [2, 30, 30] + seed, 3, 7); near = np.minimum(np.minimum(u, 1 - u) * 0.394, np.minimum(v, 1 - v) * 0.767); mill = paint("#59605f") * 0.60; c = np.where(inner[:, None], mill, base) * (0.84 + 0.35 * n1[:, None] + 0.14 * n2[:, None] + 0.10 * n3[:, None])
        heat = np.exp(-((near - 0.016) / 0.006) ** 2)[:, None] * 0.55; c = c * (1 - heat) + paint("#7a5230") * 0.6 * heat; blue = np.exp(-((near - 0.008) / 0.005) ** 2)[:, None] * 0.6; c = c * (1 - blue) + paint("#3c4a66") * 0.5 * blue; bare = smooth(n1 + 0.4 * n2, 0.20, 0.24)[:, None] * 0.85; c = c * (1 - bare) + RUST * (0.7 + 1.0 * np.clip(n2 + 0.3, 0, 1))[:, None] * bare; run = smooth(fbm(np.stack([m.p[:, 0] * 22, m.p[:, 1] * 2, 0 * u + seed], 1), 3, 3), 0.10, 0.34)[:, None] * 0.35; c = c * (1 - run) + RUST * 0.7 * run
        b.done.append((m.p, np.clip(c, 0, 1), f, np.zeros(len(m.p))))
        bead = lambda pts: b.add(hose([tuple(q) for q in pts], 0.0046, len(pts) * 5, len(pts) * 2, 8), lambda p, n_: V([0.105, 0.100, 0.094]) * (0.7 + 0.8 * np.clip(fbm(p * 90, 2, 3) + 0.4, 0, 1))[:, None], None, 9)
        rim_ = lambda a, x: np.stack([x, 0.86 - np.cos(a) * 0.5015, np.sin(a) * 0.5015], -1)
        if edge(i_ + 1, k) or i_ + 1 > 3 and edge(-4, k): bead(rim_(np.full(26, a0 + step), np.linspace(x0, x1, 26)))
        if k < 2 and edge(i_, k + 1): bead(rim_(np.linspace(a0, a0 + step, 16), np.full(16, x1)))
        if not edge(i_ - 1, k): [bead(rim_(np.full(4, a0), np.linspace(q, q + 0.035, 4))) for q in np.linspace(x0 + 0.06, x1 - 0.10, 5)]   # nur geheftet
    for x, tone, slip, twist in ((0.02, paint("#b9b7a2") * 0.70, 0.0, 0.0), (0.13, paint("#7f8b88") * 0.60, 0.018, 0.05)):
        low, high = V([0.010, 0.76 + slip * 1.5]), V([0.655, 0.480 + slip]); way = (high - low) / np.linalg.norm(high - low); nn = V([way[1] * -1, way[0]]) * 1.0
        def lean(u, v, deep, x=x, low=low, way=way, twist=twist): h = u * 0.74; w_ = (v - 0.5) * 0.62; bow = 0.030 * (1 - (2 * u - 1) ** 2); q = np.stack([h * 5 + x * 30, w_ * 5, 0 * h], 1); off = bow - deep + 0.003 * fbm(q, 2, 4); return np.stack([x + w_ + twist * h, low[0] + way[0] * h - way[1] * off * 1.0 * -1, low[1] + way[1] * h + way[0] * off], 1)
        m, u, v = sheeting(lean, 70, 70, 0.0065); f = np.asarray(m.f); t = m.p[f[:40]]; f = f if np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])[:, 2].sum() > 0 else f[:, ::-1]; n1, n2 = fbm(m.p * 4 + 3, 4, 2), fbm(m.p * 21, 3, 5); c = tone * (0.84 + 0.35 * n1[:, None] + 0.16 * n2[:, None]); bare = smooth(n1 + 0.4 * n2, 0.17, 0.21)[:, None] * 0.85; c = c * (1 - bare) + RUST * (0.7 + 1.0 * np.clip(n2 + 0.3, 0, 1))[:, None] * bare; b.done.append((m.p, np.clip(c, 0, 1), f, np.zeros(len(m.p))))


def make_tankframe(): tankwork(False)
def make_tankhalf(): tankwork(True)


def make_goods():
    """Was neben den Frachtcontainern steht: Kiste, blaues Fass, Lampenstange"""
    b = Old(); c, s = math.cos(0.5) * 0.72, math.sin(0.5) * 0.72; R = V([[c, 0, s], [0, 0.72, 0], [-s, 0, c]]); crate_(b, paint("#7a5632"), False, lambda m: Mesh(tri(m).p @ R.T + [-0.86, 0, 0.30], tri(m).f)); blue = aged(paint("#3d7690"), 0.35, 0.75, 4.0); rows = [(0, 0.006), (0.128, 0.006), (0.134, 0.0), (0.141, 0.004), (0.139, 0.014), (0.136, 0.020)]
    for k in range(3): y = 0.02 + k * 0.105; rows += [(0.136, y + 0.090), (0.1425, y + 0.097), (0.1425, y + 0.103), (0.136, y + 0.110)] if k < 2 else [(0.136, y + 0.095)]
    b.add(lathe(rows + [(0.139, 0.332), (0.141, 0.340), (0.134, 0.344), (0.128, 0.336), (0, 0.334)], 110, (-0.78, 0, -0.22), "y"), blue, None, 0.02, 0.0022, 7.0); [b.turn((-0.78 + x, 0.333, -0.22 + z), (-0.78 + x, 0.345, -0.22 + z), [(0, 0), (r, 0), (r, 0.7), (r * 0.8, 1), (0, 1)], aged(BRASS, 0.4, 0.4, 3.0), 8) for x, z, r in ((0.075, 0.03, 0.022), (-0.07, -0.05, 0.013))]
    iron = aged(DARK * 1.4, 0.4, 0.6, 3.0); b.turn((0.12, 0.965, 0), (0.12, 0.990, 0), [(0, 0), (0.045, 0), (0.045, 0.4), (0.018, 0.6), (0.018, 1), (0, 1)], iron, 30); b.rod((0.12, 0.97, 0), (0.12, 1.20, 0), 0.0105, iron, 18); b.turn((0.12, 1.185, 0), (0.12, 1.212, 0), [(0, 0), (0.016, 0), (0.034, 0.6), (0.036, 1), (0, 1)], aged(BRASS, 0.4, 0.3, 3.0), 28); b.store("goods", 90000, 0.12)


def make_arm():
    """Schweißarm neben der Werkbank: gedrehte Säule, Kugelgelenke, zwei Hydraulikzylinder, Schläuche und die Düse"""
    b = Old(); orange, iron, bare, brass = aged(paint("#c98a2c"), 0.45, 0.65, 2.5), aged(DARK * 1.45, 0.4, 0.6, 3.0), aged(PALE * 0.85, 0.3, 0.35, 3.0), aged(BRASS, 0.5, 0.3, 3.0); black = V([0.014, 0.015, 0.017]); A, B, C = V([1.35, 1.20, 0.10]), V([0.62, 1.32, 0.20]), V([0.30, 0.98, 0.18])
    b.add(lathe([(0, -0.02), (0.205, -0.02), (0.212, -0.012), (0.210, 0.022), (0.198, 0.034), (0.100, 0.044), (0.096, 0.060), (0.074, 0.066), (0, 0.066)], 90, (1.35, 0, 0.1), "y"), iron, None, 0.02, 0.0012); [b.turn((1.35 + 0.160 * math.cos(t), 0.036, 0.1 + 0.160 * math.sin(t)), (1.35 + 0.160 * math.cos(t), 0.052, 0.1 + 0.160 * math.sin(t)), [(0, 0), (0.017, 0), (0.017, 0.8), (0.013, 1), (0, 1)], bare, 6) for t in np.arange(8) * TAU / 8]
    b.add(lathe([(0, 0.060), (0.070, 0.060), (0.070, 0.095), (0.053, 0.105), (0.051, 0.300), (0.060, 0.306), (0.060, 0.350), (0.051, 0.356), (0.049, 0.820), (0.058, 0.828), (0.058, 0.880), (0.049, 0.888), (0.047, 1.090), (0.062, 1.105), (0.066, 1.125), (0, 1.125)], 72, (1.35, 0, 0.1), "y"), orange, None, 0.02, 0.0010); [b.turn((1.35 + 0.060 * math.cos(t), y, 0.1 + 0.060 * math.sin(t)), (1.35 + 0.068 * math.cos(t), y, 0.1 + 0.068 * math.sin(t)), [(0, 0), (0.0085, 0), (0.0085, 1), (0, 1)], bare, 6) for y in (0.328, 0.854) for t in np.arange(6) * TAU / 6]
    b.add(block((1.35, 0.62, 0.160), (0.052, 0.085, 0.022), 0.006), iron, None, 0.02); [b.turn((1.35 + x, 0.62 + y, 0.182), (1.35 + x, 0.62 + y, 0.190), [(0, 0), (r, 0), (r, 0.7), (r * 0.8, 1), (0, 1)], V(col) if isinstance(col, tuple) else col, 18) for x, y, r, col in ((-0.022, 0.045, 0.011, (0.35, 0.03, 0.02)), (0.022, 0.045, 0.011, (0.03, 0.20, 0.06)), (0.0, -0.015, 0.018, brass))]
    side = np.cross(B - A, [0, 1, 0]); side /= np.linalg.norm(side)
    for q, r in ((A, 0.062), (B, 0.050), (C, 0.028)): b.turn(q - side * r * 1.15, q + side * r * 1.15, [(0, 0), (r * 0.45, 0), (r * 0.5, 0.04), (r * 0.5, 0.14), (r, 0.18), (r * 1.03, 0.24), (r * 1.03, 0.76), (r, 0.82), (r * 0.5, 0.86), (r * 0.5, 0.96), (r * 0.45, 1), (0, 1)], iron, 48)
    way = (B - A) / np.linalg.norm(B - A); up = np.cross(side, way); up = up if up[1] > 0 else -up
    for s in (-1, 1): plankish(b, A + way * 0.03 + side * s * 0.026, B - way * 0.02 + side * s * 0.026, 0.062, 0.0085, orange, up, 0)   # Ausleger aus zwei Blechen mit Streben
    for t in np.linspace(0.12, 0.88, 6): q = A * (1 - t) + B * t; b.turn(q - side * 0.034, q + side * 0.034, [(0, 0), (0.0095, 0), (0.0095, 0.08), (0.006, 0.1), (0.006, 0.9), (0.0095, 0.92), (0.0095, 1), (0, 1)], bare, 12)
    b.turn(B, C, [(0, 0), (0.022, 0.0), (0.026, 0.12), (0.026, 0.58), (0.019, 0.62), (0.017, 1), (0, 1)], bare, 36)
    for p, q, r in ((A - [0, 0.20, 0] - way * -0.045, A * 0.55 + B * 0.45 - up * 0.020, 0.0165), (A * 0.32 + B * 0.68 + up * 0.030, B * 0.42 + C * 0.58 + up * 0.02 - way * -0.03, 0.0125)): b.turn(p, q, [(0, 0), (r * 0.8, 0), (r, 0.04), (r, 0.56), (r * 1.12, 0.57), (r * 1.12, 0.61), (r * 0.5, 0.62), (r * 0.5, 1), (0, 1)], orange, 28); [b.turn(e - side * 0.018, e + side * 0.018, [(0, 0), (0.012, 0), (0.012, 1), (0, 1)], brass, 18) for e in (p, q)]
    for o, sag in ((0.020, 0.10), (-0.016, 0.13)): e = side * o; b.add(hose([tuple(V([1.35, 0.70, 0.18]) + e), tuple(V([1.33, 0.95, 0.20]) + e), tuple(A + up * 0.10 + e), tuple(A * 0.6 + B * 0.4 + up * 0.075 + e), tuple(B + up * 0.095 + e), tuple(B * 0.4 + C * 0.6 - way * -0.075 + e), tuple(C + V([0.035, 0.03, 0]) + e)], 0.0085, 90, 0, 12), black, None, 9)
    b.turn(C - [0.0, 0.004, 0], V([0.272, 0.872, 0.18]), [(0, 0), (0.020, 0), (0.030, 0.12), (0.034, 0.35), (0.026, 0.62), (0.016, 0.72), (0.013, 1.0), (0.007, 1.0), (0.005, 0.9), (0, 0.9)], brass, 40); b.add(hose([tuple(C + [0.02, 0.0, 0.02]), (0.345, 0.93, 0.21), (0.330, 0.885, 0.205), (0.292, 0.868, 0.190)], 0.0036, 30, 0, 8), bare, None, 9)
    b.store("arm", 90000, 0.14)


def make_poles():
    """Die vier Stangen des Sonnensegels: verzinktes Rohr, Schellen, Ringösen, Fußplatten und Spannseile mit Heringen"""
    b = Old(); pipe, bare, rope_ = aged(PALE * 0.72, 0.45, 0.65, 2.2), aged(PALE * 0.95, 0.3, 0.3, 3.0), aged(paint("#8a7650"), 0.3, 0, 5.0)
    for x in (-0.95, 0.95):
        for z, top, k in ((-0.45, 1.755, -1), (0.62, 1.505, 1)):
            b.rod((x, -0.12, z), (x, top - 0.02, z), 0.0265, pipe, 36); b.turn((x, top - 0.030, z), (x, top + 0.018, z), [(0, 0), (0.030, 0), (0.030, 0.55), (0.020, 0.9), (0, 1)], bare, 30); b.add(tube(V([[x + 0.018 * math.cos(t), top + 0.030 + 0.018 * math.sin(t), z] for t in np.linspace(0, TAU, 30)]), np.full(30, 0.0042), 8, cap=False), bare, None, 9)
            for y in (0.62, top - 0.26): b.turn((x, y, z), (x, y + 0.055, z), [(0, 0), (0.0310, 0), (0.0325, 0.06), (0.0325, 0.94), (0.0310, 1), (0, 1)], bare, 36); [b.turn((x + 0.030 * np.sign(x), y + e, z - 0.016), (x + 0.030 * np.sign(x), y + e, z + 0.016), [(0, 0), (0.0062, 0), (0.0062, 1), (0, 1)], bare, 6) for e in (0.014, 0.041)]
            b.add(block((x, 0.008, z), (0.075, 0.005, 0.075), 0.003), pipe, None, 0.02); [b.turn((x + e * 0.055, 0.012, z + f * 0.055), (x + e * 0.055, 0.022, z + f * 0.055), [(0, 0), (0.0095, 0), (0.0095, 1), (0, 1)], bare, 6) for e in (-1, 1) for f in (-1, 1)]
            foot = V([x + np.sign(x) * 0.34, 0.03, z + k * 0.40]); head = V([x, top - 0.05, z]); q = V([head * (1 - t) + foot * t - [0, 0.035 * math.sin(math.pi * t), 0] for t in np.linspace(0, 1, 60)]); b.add(tube(q, 0.0042 * (1 + 0.10 * np.sin(np.linspace(0, 1, 60) * 900)), 8), rope_, None, 9); m = head * 0.35 + foot * 0.65 - [0, 0.032, 0]; w_ = (foot - head) / np.linalg.norm(foot - head); b.turn(m - w_ * 0.035, m + w_ * 0.035, [(0, 0), (0.011, 0), (0.013, 0.1), (0.013, 0.9), (0.011, 1), (0, 1)], woody(paint("#7a5632")), 14, grain=0.5); b.rod(foot + [0, 0.045, 0] - w_ * 0.01, foot + [w_[0] * -0.06, -0.14, w_[2] * -0.06], 0.0068, pipe, 10); b.rod(foot + [0, 0.040, 0], foot + [np.sign(x) * 0.028, 0.030, 0], 0.0055, pipe, 9)
    b.store("poles", 60000, 0.14)


def mast(name, x, z, top, low):
    b = Old(); tone = woody(paint("#6b4c2e"), 3); iron, brass = aged(DARK * 1.4, 0.45, 0.7, 2.5), aged(BRASS, 0.5, 0.3, 3.0); t = np.linspace(0, 1, 60); q = np.stack([x + 0.006 * np.sin(t * 5), low - 0.12 + (top + 0.06 - low + 0.12) * t, z + 0.005 * np.cos(t * 4)], 1); b.add(tube(q, 0.034 - 0.009 * t, 28), tone, None, 0.03, 0.0022, 9.0, 0.5)
    b.add(lathe([(0, low - 0.03), (0.150, low - 0.03), (0.156, low - 0.02), (0.150, low + 0.028), (0.120, low + 0.052), (0.060, low + 0.070), (0.050, low + 0.090), (0.050, low + 0.150), (0.044, low + 0.158), (0, low + 0.158)], 64, (x, 0, z), "y"), iron, None, 0.02, 0.0020, 7.0); [b.turn((x + 0.105 * math.cos(a), low + 0.055, z + 0.105 * math.sin(a)), (x + 0.105 * math.cos(a), low + 0.072, z + 0.105 * math.sin(a)), [(0, 0), (0.013, 0), (0.013, 0.8), (0.010, 1), (0, 1)], iron, 6) for a in np.arange(6) * TAU / 6]
    for y in (top - 0.55, top - 0.03): b.turn((x, y, z), (x, y + 0.040, z), [(0, 0), (0.0300, 0), (0.0315, 0.1), (0.0315, 0.9), (0.0300, 1), (0, 1)], iron, 30)
    b.add(tube(V([[x + 0.040 + 0.012 * math.cos(a), top + 0.004 + 0.012 * math.sin(a), z] for a in np.linspace(0, TAU, 26)]), np.full(26, 0.0036), 7, cap=False), iron, None, 9); b.add(lathe([(0, top + 0.045), (0.030, top + 0.045), (0.034, top + 0.052), (0.026, top + 0.060), (0.036, top + 0.075), (0.042, top + 0.092), (0.036, top + 0.110), (0.018, top + 0.122), (0.006, top + 0.134), (0, top + 0.138)], 44, (x, 0, z), "y"), brass, None, 9)
    wind = np.linspace(0, TAU * 7, 220); b.add(tube(np.stack([x + 0.036 * np.cos(wind), top - 0.42 + 0.0011 * wind * 1.6, z + 0.036 * np.sin(wind)], 1), np.full(220, 0.0048), 8), aged(paint("#8a7650"), 0.3, 0, 5.0), None, 9); b.store(name, 32000, 0.14)


def make_mast0(): mast("mast0", -0.42, -8.50, 1.75, -0.42)
def make_mast1(): mast("mast1", 3.42, -7.02, 1.32, -0.47)


def make_scaffold():
    """Das Gerüst um die Funkboje: Rohre mit Drehkupplungen, Laufkatze mit Haken, daneben ein Stapel Bleche"""
    b = Old(); pipe, bare, iron = aged(paint("#9a8250"), 0.45, 0.6, 2.5), aged(PALE * 0.9, 0.35, 0.4, 3.0), aged(DARK * 1.4, 0.4, 0.7, 3.0); at = lambda x, z, y: V([x * (0.5 - 0.04 * (y + 0.1) / 1.4), y, z * (0.42 - 0.0336 * (y + 0.1) / 1.4)])
    def clamp(q, axis): a = V(axis, float); b.turn(q - a * 0.024, q + a * 0.024, [(0, 0), (0.029, 0), (0.031, 0.1), (0.031, 0.9), (0.029, 1), (0, 1)], bare, 26); [b.turn(q + V([0.030, 0, 0.030]) * e, q + V([0.044, 0, 0.044]) * e, [(0, 0), (0.0085, 0), (0.0085, 1), (0, 1)], iron, 6) for e in (-1, 1)]
    for x in (-1, 1):
        for z in (-1, 1): b.rod(at(x, z, -0.12), at(x, z, 1.37), 0.0215, pipe, 26); b.turn(at(x, z, 1.36), at(x, z, 1.385), [(0, 0), (0.024, 0), (0.024, 0.7), (0.018, 1), (0, 1)], iron, 24); b.add(lathe([(0, 0.0), (0.070, 0.0), (0.072, 0.004), (0.070, 0.010), (0.034, 0.016), (0.030, 0.040), (0, 0.040)], 36, tuple(at(x, z, 0.0)), "y"), iron, None, 0.02)
    for y in (0.55, 1.28):
        for s in (-1, 1): e = 0.055; b.rod(at(-1, s, y) - [e, 0, 0], at(1, s, y) + [e, 0, 0], 0.0165, pipe, 22); b.rod(at(s, -1, y + 0.036) - [0, 0, e], at(s, 1, y + 0.036) + [0, 0, e], 0.0165, pipe, 22); [clamp(at(x, s, y), (0, 1, 0)) for x in (-1, 1)]
    for s in (-1, 1): b.rod(at(-1, s, 0.10), at(1, s, 0.53), 0.0120, pipe, 16)
    b.add(block((0, 1.312, 0), (0.016, 0.026, 0.40), 0.003), iron, None, 0.03); [b.add(block((0, 1.312 + s * 0.024, 0), (0.030, 0.0045, 0.40), 0.002), iron, None, 0.03) for s in (-1, 1)]; b.add(block((0, 1.255, 0), (0.038, 0.026, 0.040), 0.006), aged(paint("#c98a2c"), 0.4, 0.5, 3.0), None, 0.02)
    for s in (-1, 1): b.turn((s * 0.020, 1.300, -0.028), (s * 0.034, 1.300, -0.028), [(0, 0), (0.018, 0), (0.018, 1), (0, 1)], bare, 22); b.turn((s * 0.020, 1.300, 0.028), (s * 0.034, 1.300, 0.028), [(0, 0), (0.018, 0), (0.018, 1), (0, 1)], bare, 22)
    for i in range(9): t = np.linspace(0, TAU, 20); y = 1.222 - i * 0.0165; e = V([math.cos(i * math.pi / 2), 0, math.sin(i * math.pi / 2)]); b.add(tube(V([V([0, y, 0]) + e * 0.0068 * math.cos(a) + V([0, 0.0120 * math.sin(a), 0]) for a in t]), np.full(20, 0.0027), 6, cap=False), bare, None, 9)
    g = np.random.default_rng(3); tones = [paint("#8d989b"), paint("#a9b4b6"), paint("#7a868a")]
    for i in range(6):   # Bleche, leicht verzogen
        m = block((0, 0, 0), (0.31, 0.0055, 0.20), 0.002); p, _, f = split(np.asarray(tri(m).p, float), np.zeros((len(tri(m).p), 3)), np.asarray(tri(m).f, int), 0.03); p[:, 1] += 0.006 * np.sin(p[:, 0] * 6 + i) * np.cos(p[:, 2] * 7 + i * 2) + 0.018 * i; a = g.uniform(-0.12, 0.20); c, s = math.cos(a), math.sin(a); b.add(Mesh(p @ V([[c, 0, s], [0, 1, 0], [-s, 0, c]]).T + [1.05, 0.045, 0.12 + g.uniform(-0.03, 0.03)], f), aged(tones[i % 3], 0.35, 0.8, 2.5), None, 9)
    for x in (0.85, 1.25): b.add(block((x, 0.018, 0.12), (0.026, 0.018, 0.21), 0.004), woody(paint("#7a5632")), None, 0.03, 0.0014, 12.0, 0.75)
    b.store("scaffold", 100000, 0.14)


def make_post():
    """Eckpfosten des Feldes: Fuß mit Knotenblechen und Ankerschrauben, orange Manschette, Seelaterne im Gitterkorb"""
    b = Old(); iron, orange, brass, bare = aged(DARK * 1.45, 0.5, 0.8, 2.5), aged(paint("#d0762a"), 0.45, 0.55, 3.0), aged(BRASS, 0.5, 0.3, 3.0), aged(PALE * 0.75, 0.4, 0.6, 3.0); L = lambda rows, tone, n=60, **k: b.add(lathe(rows, n), tone, None, 0.02, 0.0014, 12.0, **k)
    b.add(block((0, -0.01, 0), (0.175, 0.045, 0.175), 0.018), lambda p, n: paint("#6d6a60") * (0.6 + 0.7 * np.clip(fbm(p * 22, 4, 3) + 0.4, 0, 1))[:, None], None, 0.012, 0.005, 16.0); L([(0, 0.032), (0.150, 0.032), (0.152, 0.036), (0.152, 0.046), (0.149, 0.050), (0.072, 0.050), (0.066, 0.058), (0.062, 0.090), (0.060, 0.400), (0, 0.400)], iron)
    for t in np.arange(4) * TAU / 4 + TAU / 8:   # Knotenbleche
        c, s = math.cos(t), math.sin(t); P = V([(0.056, 0.048), (0.140, 0.048), (0.140, 0.062), (0.072, 0.250), (0.056, 0.250)]); q = np.concatenate([np.stack([P[:, 0] * c - e * s, P[:, 1], P[:, 0] * s + e * c], 1) for e in (-0.004, 0.004)]); f = [(0, i, i + 1) for i in range(1, 4)]; f = f + [tuple(v + 5 for v in g[::-1]) for g in f] + [v for i in range(5) for v in ((i, i + 5, (i + 1) % 5), ((i + 1) % 5, i + 5, (i + 1) % 5 + 5))]; f = V(f); o = q.mean(0); E = q[f]; g = np.einsum("ij,ij->i", np.cross(E[:, 1] - E[:, 0], E[:, 2] - E[:, 0]), E.mean(1) - o) < 0; f[g] = f[g][:, ::-1]; b.add(Mesh(q, f), iron, None, 0.02)
        a = t + TAU / 8; x, z = 0.122 * math.cos(a), 0.122 * math.sin(a); b.add(lathe([(0, 0.050), (0.019, 0.050), (0.019, 0.053), (0, 0.053)], 24, (x, 0, z), "y"), bare, None, 9); b.add(lathe([(0, 0.053), (0.0135, 0.053), (0.0135, 0.065), (0.0110, 0.067), (0, 0.067)], 6, (x, 0, z), "y"), bare, None, 9); b.add(lathe([(0, 0.066), (0.0065, 0.066), (0.0065, 0.082), (0.0050, 0.084), (0, 0.084)], 14, (x, 0, z), "y"), bare, None, 9)
    L([(0.058, 0.285), (0.0665, 0.285), (0.0685, 0.289), (0.0685, 0.371), (0.0665, 0.375), (0.058, 0.375)], orange); [b.add(tube(V([[0.0690 * math.cos(t), y, 0.0690 * math.sin(t)] for t in np.linspace(0, TAU, 60)]), np.full(60, 0.0024), 6, cap=False), bare, None, 9) for y in (0.303, 0.357)]
    L([(0.0, 0.398), (0.100, 0.398), (0.104, 0.402), (0.104, 0.414), (0.100, 0.418), (0.0, 0.418)], iron); L([(0, 0.418), (0.100, 0.418), (0.104, 0.422), (0.104, 0.434), (0.100, 0.438), (0.056, 0.440), (0.050, 0.452), (0.047, 0.480), (0.045, 0.735), (0.052, 0.752), (0.0, 0.752)], iron)
    for t in np.arange(8) * TAU / 8: b.turn((0.084 * math.cos(t), 0.386, 0.084 * math.sin(t)), (0.084 * math.cos(t), 0.398, 0.084 * math.sin(t)), [(0, 0), (0.0095, 0), (0.0095, 1), (0, 1)], bare, 6); b.turn((0.084 * math.cos(t), 0.438, 0.084 * math.sin(t)), (0.084 * math.cos(t), 0.450, 0.084 * math.sin(t)), [(0, 0), (0.0095, 0), (0.0095, 0.75), (0.0060, 0.8), (0.0060, 1.3), (0, 1.3)], bare, 6)
    # Schaltkasten mit Deckel, Kabel läuft am Rohr hinab in den Sand
    b.add(block((0, 0.585, 0.068), (0.034, 0.048, 0.022), 0.006), iron, None, 0.02); b.add(block((0, 0.585, 0.0915), (0.036, 0.050, 0.0035), 0.003), orange, None, 0.02); [b.turn((x, y, 0.094), (x, y, 0.099), [(0, 0), (0.0048, 0), (0.0040, 1), (0, 1)], brass, 12) for x in (-0.028, 0.028) for y in (0.543, 0.627)]
    for y in (0.550, 0.620): b.add(tube(V([[0.0485 * math.cos(t), y, 0.0485 * math.sin(t)] for t in np.linspace(0, TAU, 50)]), np.full(50, 0.0042), 6, cap=False), bare, None, 9)
    b.turn((0, 0.540, 0.070), (0, 0.516, 0.070), [(0, 0), (0.0125, 0), (0.0125, 0.5), (0.0095, 1), (0, 1)], brass, 16); b.add(hose([(0, 0.520, 0.070), (0.004, 0.470, 0.078), (0.020, 0.430, 0.118), (0.030, 0.380, 0.124), (0.026, 0.250, 0.086), (0.030, 0.120, 0.092), (0.050, 0.075, 0.150), (0.080, 0.030, 0.195), (0.110, -0.05, 0.215)], 0.0075, 90, 0, 12), V([0.015, 0.017, 0.019]), None, 9)
    # Laterne: Teller, Korb, Haube mit Öse. Die Leuchte selbst (0,06 um 0,89) bleibt, wie sie ist
    L([(0, 0.748), (0.046, 0.748), (0.062, 0.756), (0.082, 0.776), (0.090, 0.790), (0.091, 0.806), (0.086, 0.812), (0.070, 0.812), (0.068, 0.822), (0.060, 0.828), (0.0, 0.828)], brass, 72); L([(0.030, 0.950), (0.066, 0.946), (0.088, 0.944), (0.093, 0.950), (0.091, 0.960), (0.070, 0.975), (0.046, 0.984), (0.040, 0.992), (0.020, 0.998), (0, 0.999)], brass, 72); L([(0.060, 0.944), (0.070, 0.938), (0.076, 0.946)], brass, 60)
    for k in range(6): t = k * TAU / 6 + 0.26; c, s = math.cos(t), math.sin(t); b.add(hose([(0.082 * c, 0.806, 0.082 * s), (0.086 * c, 0.845, 0.086 * s), (0.087 * c, 0.900, 0.087 * s), (0.083 * c, 0.952, 0.083 * s)], 0.0044, 18, 0, 9), brass, None, 9)
    b.add(tube(V([[0.0885 * math.cos(t), 0.880, 0.0885 * math.sin(t)] for t in np.linspace(0, TAU, 72)]), np.full(72, 0.0036), 7, cap=False), brass, None, 9); t = np.linspace(0, TAU, 30); b.add(tube(np.stack([0.016 * np.cos(t), 1.008 + 0.016 * np.sin(t), 0 * t], 1), np.full(30, 0.0042), 8, cap=False), bare, None, 9); b.store("post", 38000, 0.15)


def make_floodlight():
    b = Old(); iron, orange, bare = aged(DARK * 1.35, 0.5, 0.7, 2.0), aged(paint("#c87428"), 0.45, 0.5, 2.0), aged(PALE * 0.7, 0.4, 0.6, 2.0)
    for i in range(3):   # Dreibein aus Rohr mit Gelenken und Streben
        a = i * 2.094; o = V([math.cos(a), 0, math.sin(a)]); b.turn(o * 0.40 + [0, 0.0, 0], o * 0.05 + [0, 0.86, 0], [(0, 0), (0.0165, 0), (0.0165, 0.42), (0.0225, 0.43), (0.0225, 0.50), (0.0200, 0.505), (0.0200, 0.96), (0, 0.96)], bare, 22); b.add(lathe([(0, 0), (0.055, 0), (0.058, 0.010), (0.030, 0.022), (0.024, 0.040), (0, 0.040)], 30, tuple(o * 0.40 + [0, -0.004, 0]), "y"), iron); b.rod(o * 0.235 + [0, 0.40, 0], (0, 0.52, 0), 0.0085, iron, 12); b.turn(o * 0.07 + [0, 0.80, 0] - V([-o[2], 0, o[0]]) * 0.030, o * 0.07 + [0, 0.80, 0] + V([-o[2], 0, o[0]]) * 0.030, [(0, 0), (0.018, 0), (0.018, 1), (0, 1)], iron, 16)
    b.turn((0, 0.48, 0), (0, 1.40, 0), [(0, 0), (0.030, 0), (0.030, 0.06), (0.021, 0.07), (0.021, 0.30), (0.040, 0.31), (0.040, 0.42), (0.028, 0.43), (0.028, 0.60), (0.036, 0.61), (0.036, 0.66), (0.018, 0.67), (0.018, 1), (0, 1)], bare, 30); b.rod((0.03, 0.95, 0), (0.105, 0.95, 0), 0.0075, iron, 12); b.turn((0.100, 0.95, 0), (0.115, 0.95, 0), [(0, 0), (0.024, 0.1), (0.024, 0.9), (0, 1)], iron, 8); b.add(block((0, 1.392, 0), (0.33, 0.017, 0.022), 0.004), iron)
    way = V([0, math.cos(1.25), -math.sin(1.25)])
    for s in (-1, 1):
        c = V([s * 0.2, 1.447, -0.135]); b.turn(c - way * 0.235, c + way * 0.014, [(0, 0), (0.055, 0), (0.070, 0.05), (0.078, 0.12), (0.095, 0.30), (0.128, 0.62), (0.150, 0.86), (0.166, 0.90), (0.166, 0.985), (0.156, 1.0), (0.136, 1.0), (0.130, 0.90), (0, 0.90)], orange, 72, most=0.02, dent=0.0015, rough=12.0)
        for k in range(6): q = c - way * (0.205 - 0.018 * k); R_ = 0.092 + 0.0075 * k; b.turn(q, q + way * 0.004, [(0.05, 0), (R_, 0), (R_, 1), (0.05, 1)], iron, 50)
        for k in range(12): t = k * TAU / 12; u = V([1.0, 0, 0]) * math.cos(t) + np.cross(way, [1.0, 0, 0]) * math.sin(t); b.turn(c + u * 0.152 + way * 0.010, c + u * 0.152 + way * 0.020, [(0, 0), (0.0062, 0), (0.0062, 1), (0, 1)], iron, 6)
        for k in (-0.075, 0, 0.075):   # Schutzgitter
            for u, v in ((V([1.0, 0, 0]), np.cross(way, [1.0, 0, 0])), (np.cross(way, [1.0, 0, 0]), V([1.0, 0, 0]))): half = math.sqrt(0.152 ** 2 - k * k); b.add(hose([tuple(c + v * k + u * q * half + way * (0.014 + 0.030 * (1 - q * q))) for q in np.linspace(-1, 1, 9)], 0.0032, 40, 0, 8), iron, None, 9)
        b.add(hose([tuple(c - way * 0.09 + V([q, 0, 0]) * 0.150 + V([0, -0.055, 0]) * (1 - q * q) * 1.0 + V([0, -0.0, 0])) for q in (-1, -0.92, -0.6, 0, 0.6, 0.92, 1)], 0.0090, 60, 0, 12), iron, None, 9); [b.turn(c - way * 0.09 + V([q * 0.125, 0, 0]), c - way * 0.09 + V([q * 0.172, 0, 0]), [(0, 0), (0.016, 0), (0.016, 0.6), (0.024, 0.65), (0.024, 1), (0, 1)], iron, 18) for q in (-1, 1)]
        b.add(hose([tuple(c - way * 0.23), tuple(c - way * 0.28 + [0, -0.03, 0]), (s * 0.10, 1.30, 0.06), (s * 0.022, 1.16, 0.026), (0.026 * s, 0.85, 0.024), (0.03 * s, 0.55, 0.06), (0.10 * s, 0.10, 0.20), (0.22 * s, 0.012, 0.38)], 0.0085, 120, 0, 12), DARK * 0.8, None, 9)
    b.add(block((0, 0.62, 0.055), (0.060, 0.085, 0.035), 0.008), iron, None, 0.02); b.add(block((0, 0.62, 0.092), (0.045, 0.065, 0.004), 0.003), bare); b.store("floodlight", 110000, 0.15)


def buoy_body(b, y):
    """buoyBody(y) in meridian.js"""
    dark, orange, cream_, teal, bare = aged(DARK * 1.3, 0.6), aged(paint("#c8742a"), 0.45, 0.5), aged(CREAM * 1.1, 0.5, 0.5), aged(paint("#1f6472"), 0.5, 0.75), aged(PALE * 0.7, 0.3, 0.6); L = lambda rows, tone, n=84: b.add(lathe([(r_, y + h) for r_, h in rows], n, (0, 0, 0), "y"), tone, None, 0.025, 0.003, 6.0)
    L([(0, -0.010), (0.22, -0.010), (0.29, 0.004), (0.302, 0.020), (0.296, 0.100), (0.268, 0.120), (0, 0.120)], dark); L([(0, 0.118), (0.262, 0.118), (0.266, 0.130), (0.250, 0.235), (0.2415, 0.360), (0, 0.360)], orange); L([(0, 0.358), (0.246, 0.358), (0.252, 0.368), (0.248, 0.424), (0.236, 0.434), (0, 0.434)], cream_); L([(0, 0.43), (0.232, 0.43), (0.215, 0.462), (0.165, 0.500), (0.105, 0.528), (0.060, 0.536), (0, 0.536)], orange)
    for k in range(24): t = k * TAU / 24; o = V([math.cos(t), 0, math.sin(t)]); b.turn(o * 0.246 + [0, y + 0.396, 0], o * 0.258 + [0, y + 0.396, 0], [(0, 0), (0.0095, 0), (0.0095, 1), (0, 1)], bare, 6)
    for k in range(8): t = k * TAU / 8 + 0.2; o = V([math.cos(t), 0, math.sin(t)]); b.beam(o * 0.262 + [0, y + 0.13, 0], o * 0.243 + [0, y + 0.355, 0], 0.016, 0.004, dark, tuple(o))
    t = 1.2; o = V([math.cos(t), 0, math.sin(t)]); b.turn(o * 0.225 + [0, y + 0.245, 0], o * 0.268 + [0, y + 0.245, 0], [(0, 0), (0.072, 0), (0.072, 0.7), (0.062, 0.8), (0.062, 1), (0, 1)], dark, 40)
    for i in range(3):   # Gitterturm mit Bolzenfüßen und Ringen
        t = i * 2.094; o = V([math.cos(t), 0, math.sin(t)]); b.rod(o * 0.17 + [0, y + 0.485, 0], o * 0.05 + [0, y + 0.965, 0], 0.0125, bare, 16); b.turn(o * 0.172 + [0, y + 0.478, 0], o * 0.166 + [0, y + 0.503, 0], [(0, 0), (0.034, 0), (0.034, 0.4), (0.020, 0.6), (0.018, 1), (0, 1)], dark, 24)
        for h0, h1 in ((0.52, 0.66), (0.66, 0.80), (0.80, 0.93)): q = lambda h, a: V([math.cos(a), 0, math.sin(a)]) * np.interp(h, [0.485, 0.965], [0.17, 0.05]) + [0, y + h, 0]; b.rod(q(h0, t), q(h1, t + 2.094), 0.0058, bare, 10); b.rod(q(h1, t), q(h1, t + 2.094), 0.0058, bare, 10)
    b.add(lathe([(0, 0.935), (0.062, 0.935), (0.066, 0.950), (0.058, 0.962), (0, 0.962)], 40, (0, y, 0), "y"), dark); b.rod((0, y + 0.53, 0), (0, y + 0.94, 0), 0.010, dark, 14); b.add(lathe([(0, 0.60), (0.030, 0.60), (0.034, 0.61), (0.034, 0.72), (0.030, 0.73), (0, 0.73)], 30, (0, y, 0), "y"), cream_)
    for s in (-1, 1):   # die Tauchtanks des kleinen Boots tragen sie
        z = s * 0.35; end = [(0.112 * math.sin(t), 0.30 + 0.105 * math.cos(t)) for t in np.linspace(0, math.pi / 2, 14)]; b.add(lathe([(q, -x) for q, x in end] + [(0.112, x) for x in np.linspace(-0.28, 0.28, 12)] + end[::-1], 72, (0, y + 0.14, z), "x"), teal, None, 0.022, 0.004, 6.0)
        for x in (-0.22, 0.22):
            t = np.linspace(0, TAU, 100); b.add(lathe([(0.112, -0.016), (0.1185, -0.016), (0.1185, 0.016), (0.112, 0.016)], 80, (x, y + 0.14, z), "x"), dark, None, 0.03)
            b.turn((x, y + 0.205, s * 0.262), (x * 0.86, y + 0.330, s * 0.205), [(0, 0), (0.017, 0), (0.017, 1), (0, 1)], bare, 18); b.turn((x, y + 0.10, s * 0.255), (x * 0.9, y + 0.055, s * 0.225), [(0, 0), (0.017, 0), (0.017, 1), (0, 1)], bare, 18); b.add(block((x, y + 0.262, s * 0.348), (0.020, 0.012, 0.022), 0.004), dark)
        for x in (-0.29, 0.29): t = np.linspace(0, TAU, 110); b.add(tube(np.stack([np.full(110, x), y + 0.14 + 0.1125 * np.cos(t), z + 0.1125 * np.sin(t)], 1), 0.0035 + 0.0012 * np.sin(t * 34), 7), teal, None, 9)
        b.turn((0.385, y + 0.14, z), (0.44, y + 0.14, z), [(0, 0), (0.026, 0), (0.026, 0.4), (0.014, 0.5), (0.014, 0.8), (0.030, 0.82), (0.030, 1), (0, 1)], aged(BRASS, 0.3, 0.3), 20)
    return dark, bare


def make_buoybody(): b = Old(); buoy_body(b, 0.12); b.store("buoybody", 170000, 0.2)


def make_buoy():
    """radioBuoy(): Funkboje am Seil"""
    b = Old(); y = 1.9; dark, bare = buoy_body(b, y)
    c = curve([(0, 0.18, 0), (0.05, 0.45, 0.03), (0.08, 0.8, 0.05), (-0.05, 1.4, 0), (0, 1.84, 0)], 300); [b.add(tube(c + np.stack([np.cos(a) * 0.0085, np.zeros(300), np.sin(a) * 0.0085], 1), np.full(300, 0.0088), 6), lambda p, n: paint("#7c7a5c") * (0.7 + 0.5 * np.clip(fbm(p * 6, 3, 4) + 0.5, 0, 1))[:, None], None, 9) for a in (np.linspace(0, 95, 300) + k * TAU / 3 for k in range(3))]
    t = np.linspace(0, TAU, 50); b.add(tube(np.stack([0.045 * np.cos(t), y - 0.045 + 0.045 * np.sin(t), np.zeros(50)], 1), np.full(50, 0.012), 10), dark, None, 9); b.add(lathe([(0, -0.06), (0.275, -0.06), (0.285, -0.03), (0.262, 0.05), (0.205, 0.145), (0.185, 0.158), (0, 0.158)], 60, (0, 0, 0), "y"), dark, None, 0.03, 0.014, 5.0); b.add(tube(np.stack([0.068 * np.cos(t), 0.205 + 0.075 * np.sin(t), np.zeros(50)], 1), np.full(50, 0.018), 12), bare, None, 9)
    b.store("buoy", 200000, 0.2)


for job in [] if __name__ != "__main__" else wanted or [k[5:] for k in list(globals()) if k.startswith("make_")]: globals()[f"make_{job}"]()
