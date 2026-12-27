"""Das Forschungsschiff für die Stufe „Ultra Ultra“. Maße wie in web/js/vessel.js: eine Einheit sind vier Meter, Bug nach +x, Wasserlinie bei 0.
blender -b -P richpack/ship.py -- FORMEN ZIEL"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import diver as d
d.JOBS = ["nothing"]
from diver import TAU, block, curve, hose, lathe, paint, tri  # noqa: E402
from forms import Mesh, fbm, smooth, tube  # noqa: E402
from marks import Old  # noqa: E402

V, LONG = np.array, 7.6
NAVY, WHITE, KEEL, DECK, COAL, ORANGE, GREY, CREAM, RUST = map(paint, ("#1a3346", "#bdbcb4", "#6e2a1f", "#46574f", "#1b2125", "#c0601f", "#7d8587", "#b9ad8c", "#7a3f20"))
rnd = np.random.default_rng(11)
breadth = lambda t: 1.42 * np.minimum(1, 0.86 + t * 0.6) * (1 - np.clip((t - 0.62) / 0.38, 0, 1) ** 2.3)
sheer = lambda t: 0.92 + 0.10 * (1 - t) ** 2 + 0.72 * smooth(np.clip((t - 0.60) / 0.10, 0, 1), 0, 1) * (0.70 + 0.55 * np.clip((t - 0.7) / 0.3, 0, 1) ** 2)
place = lambda t: -LONG + 2 * LONG * t * 0.985
back = lambda x: (x + LONG) / (2 * LONG * 0.985)


def sea(color, rust=0.30, dirt=0.35, size=1.0):
    """Gestrichener Stahl auf See: matte Flecken, Salz, Rostfahnen nach unten"""
    color = V(color, float)
    def tone(p, n):
        a, b, c = fbm(p * 2.1 * size, 4, 1), fbm(p * 8.0 * size + 7, 4, 2), fbm(p * V([13, 1.3, 13]) * size, 4, 3); side = 1 - np.abs(n[:, 1])
        out = color * (0.90 + 0.22 * a + 0.16 * b)[:, None]; run = (smooth(c, 0.10, 0.34) * side)[:, None]; out = out * (1 - run * dirt) + V([0.10, 0.085, 0.065]) * run * dirt
        spot = (smooth(b + 0.5 * c, 0.27, 0.36))[:, None] * rust; return out * (1 - spot) + RUST * (0.8 + 0.8 * np.clip(c + 0.3, 0, 1))[:, None] * spot
    return tone


def hull(b):
    """Bordwand aus geschweißten Platten, zwischen den Spanten leicht eingefallen"""
    def side(s, thick):
        N, M = 620, 84; t, v = np.meshgrid(np.linspace(0, 1, N), np.linspace(0, 1, M), indexing="ij"); t, v = t.ravel(), v.ravel(); y = -0.62 + (sheer(t) + 0.62) * v; full = np.clip((y + 0.62) / 0.75, 0, 1) ** 0.42; flare = np.clip((t - 0.6) / 0.4, 0, 1)
        z = np.maximum(breadth(t) * full * (1 - flare * 0.46 * (1 - v) ** 1.2), 0.012); x = place(t) + 0.95 * flare ** 2 * (y - 0.1) * 0.62; bay = (x * 6.4) % 1; row = ((y + 0.62) * 2.6) % 1
        z = z - 0.0065 * np.sin(math.pi * bay) ** 2 * np.sin(math.pi * row) ** 2 * (0.5 + fbm(np.stack([np.floor(x * 6.4), np.floor((y + 0.62) * 2.6), 0 * x + s], 1) * 0.73, 2, 4)) * 1.6 + 0.0022 * (np.exp(-((bay - 0.5) / 0.030) ** 2) * ((np.floor(x * 6.4) % 5) == 0) + np.exp(-((row - 0.5) / 0.035) ** 2)) - thick
        q = np.stack([x, y, s * np.maximum(z, 0.004)], 1); f = V([(i * M + j, i * M + j + 1, (i + 1) * M + j + 1, (i + 1) * M + j) for i in range(N - 1) for j in range(M - 1)]); f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); f = f[:, ::-1] if s > 0 else f
        n = np.cross(q[f[:, 1]] - q[f[:, 0]], q[f[:, 2]] - q[f[:, 0]])[:, 2].sum() * s; return q, (f if n > 0 else f[:, ::-1]), v
    scup = V([place(t) for t in np.linspace(0.05, 0.62, 13)])
    def skin(p, n):
        x, y = p[:, 0], p[:, 1]; a, bb, c = fbm(p * 2.3, 4, 1), fbm(p * 9 + 3, 4, 2), fbm(p * V([16, 1.1, 16]), 4, 3); top = sheer(np.clip(back(x), 0, 1)); w = 0.012 * a
        out = np.where((y < 0.10 + w)[:, None], KEEL, np.where((y < 0.165 + w)[:, None], WHITE * 0.85, np.where((y > top - 0.045)[:, None], WHITE, NAVY))) * (0.86 + 0.35 * a + 0.22 * bb)[:, None]
        fade = smooth(a + 0.4 * bb, 0.0, 0.5)[:, None] * 0.30; out = out * (1 - fade) + (out * 0.5 + V([0.10, 0.12, 0.13])) * fade   # ausgeblichen
        run = sum(np.exp(-((x - q + 0.012 * np.sin(y * 9 + q)) / (0.010 + 0.020 * np.clip(top - y, 0, 1))) ** 2) * np.exp(-np.clip(top - 0.12 - y, 0, 9) * (1.6 + 1.2 * math.sin(q * 7))) * (y < top - 0.10) for q in scup) + 0.9 * np.exp(-((x - 6.42) / 0.07) ** 2) * np.exp(-np.clip(1.12 - y, 0, 9) * 2.0) * (y < 1.14)
        run = np.clip(run * (0.6 + 1.2 * np.clip(c + 0.4, 0, 1)), 0, 0.85)[:, None]; out = out * (1 - run) + RUST * 0.75 * run; spot = (smooth(bb + 0.6 * c, 0.24, 0.34) * smooth(0.55 - y, -0.4, 0.5))[:, None] * 0.75; out = out * (1 - spot) + RUST * (0.6 + 0.8 * np.clip(bb + 0.4, 0, 1))[:, None] * spot
        scrape = (smooth(fbm(p * V([2.2, 26, 2.2]) + 5, 3, 6), 0.20, 0.30) * np.exp(-((y - 0.52) / 0.20) ** 2))[:, None] * 0.35; out = out * (1 - scrape) + GREY * 0.7 * scrape
        weed = smooth(0.13 - y + 0.05 * bb, 0.0, 0.10)[:, None] * 0.45; out = out * (1 - weed) + V([0.035, 0.05, 0.025]) * weed; wet = smooth(0.40 - y + 0.12 * c, 0.0, 0.18)[:, None]; return out * (1 - 0.38 * wet)
    for s in (-1, 1):
        q, f, v = side(s, 0.0); b.add(Mesh(q, f), skin, None, 9); q, f, v = side(s, 0.022); b.add(Mesh(q, f[:, ::-1]), sea(WHITE * 0.8, 0.4), lambda p: p[:, 1] > sheer(np.clip(back(p[:, 0]), 0, 1)) - 0.17, 9)
        t = np.linspace(0, 0.998, 240); b.add(tube(np.stack([place(t) + 0.95 * np.clip((t - 0.6) / 0.4, 0, 1) ** 2 * (sheer(t) - 0.1) * 0.62, sheer(t) + 0.004, s * np.maximum(breadth(t) - 0.010, 0.006)], 1), np.full(240, 0.020), 8), sea(GREY, 0.4), None, 9)
        t = np.linspace(0.01, 0.62, 160); b.add(tube(np.stack([place(t), 0.66 + 0 * t, s * (breadth(t) + 0.006)], 1), np.full(160, 0.030), 8), sea(COAL * 1.2, 0.5), None, 9)   # Scheuerleiste
    for i in range(24): b.add(block((place(0) - 0.004, 0.17 + 0.0, 0), (0.002, 0.002, 0.002), 0.0004), NAVY, None, 9) if i == 0 else None
    P = V([(place(0), y, z) for y in np.linspace(-0.62, sheer(0), 30) for z in np.linspace(-1, 1, 40) * float(breadth(V(0.0))) * np.clip((y + 0.62) / 0.75, 0, 1) ** 0.42]); f = V([(i * 40 + j, i * 40 + 40 + j, i * 40 + 41 + j, i * 40 + 1 + j) for i in range(29) for j in range(39)]); f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); g = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]])[:, 0].sum(); b.add(Mesh(P, f if g < 0 else f[:, ::-1]), skin, None, 9)
    t = np.linspace(0, 0.995, 200); u = np.linspace(-1, 1, 24); T, U = np.meshgrid(t, u, indexing="ij"); P = np.stack([place(T) + 0.35 * np.clip((T - 0.6) / 0.4, 0, 1) ** 2, sheer(T) - 0.14 + 0.02 * (1 - U ** 2), U * breadth(T) * 0.975], -1).reshape(-1, 3); f = V([(i * 24 + j, i * 24 + j + 1, i * 24 + 25 + j, i * 24 + 24 + j) for i in range(199) for j in range(23)]); f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); g = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]])[:, 1].sum(); b.add(Mesh(P, f if g > 0 else f[:, ::-1]), sea(DECK, 0.55, 0.4), None, 9)
    for s in (-1, 1):
        for i in range(12): t = 0.065 + i * 0.045; b.add(block((place(t), float(sheer(V(t))) - 0.105, s * (float(breadth(V(t))) + 0.001)), (0.075, 0.018, 0.004), 0.003), COAL * 0.6, None, 9)   # Speigatten
        for i in range(13):   # Bullaugen mit Rahmen
            x = -5.9 + i * 0.86; z = float(breadth(V(back(x)))); y = 0.44; b.add(lathe([(0.048, -0.01), (0.068, -0.01), (0.070, 0.010), (0.050, 0.014)], 24, (x, y, s * z), "z") if s > 0 else lathe([(0.048, 0.01), (0.068, 0.01), (0.070, -0.010), (0.050, -0.014)], 24, (x, y, s * z), "z"), sea(GREY, 0.6), None, 9); LIT[i % 5 == 1].add(lathe([(0, 0), (0.050, 0), (0.050, 0.006), (0, 0.006)], 20, (x, y, s * z - (0.003 if s < 0 else 0.003)), "z"), WARM if i % 5 == 1 else GLASS, None, 9)
        x, y, z = 6.42, 1.16, s * 0.70; b.add(lathe([(0.05, 0), (0.105, 0), (0.115, 0.02), (0.105, 0.045), (0.07, 0.05)], 26, (x, y, z - (0.05 if s > 0 else -0.05)), "z"), sea(NAVY * 0.7, 0.8), None, 9); b.rod((x, y + 0.03, z), (x + 0.02, y - 0.22, z + s * 0.045), 0.022, sea(COAL * 1.4, 0.8), 10); [b.rod((x + 0.02, y - 0.23, z + s * 0.045), (x + 0.02 + q * 0.13, y - 0.12, z + s * 0.085), 0.030, sea(COAL * 1.4, 0.8), 8, 0.012) for q in (-1, 1)]   # Anker in der Klüse
        for i in range(9): b.add(block((6.75 + 0.004 * i, 0.22 + i * 0.075, s * 0.31 * 0 + s * (float(breadth(V(back(6.60)))) * 0.62 + i * 0.012)), (0.010, 0.014, 0.004), 0.002), WHITE, None, 9)


def rail(b, path, high=0.27, gap=0.33, rows=3):
    q = curve(path, max(2, int(sum(np.linalg.norm(np.diff(V(path, float), axis=0), axis=1)) / 0.05))) if len(path) > 2 else np.linspace(V(path[0], float), V(path[1], float), max(2, int(np.linalg.norm(V(path[1]) - V(path[0])) / 0.05)))
    far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); tone = sea(WHITE * 0.95, 0.30)
    for r in range(rows): b.add(tube(q[:: max(1, len(q) // 60)] + [0, high * (r + 1) / rows, 0], np.full(len(q[:: max(1, len(q) // 60)]), 0.0080 if r == rows - 1 else 0.0050), 6), tone, None, 9)
    for s in np.arange(0, far[-1] + 0.01, gap): p = V([np.interp(s, far, q[:, a]) for a in range(3)]); b.rod(p, p + [0, high, 0], 0.0070, tone, 6)


def frame(b, c, u, v, wide, high, lit=False, thick=0.013, deep=0.016):
    """Fenster in einer Wand: c Mitte, u und v spannen es auf. Gummi, Rahmen, dahinter Glas"""
    c, u, v = V(c, float), V(u, float), V(v, float); n = np.cross(u, v); A = np.arange(28) * TAU / 28; pw = lambda q: np.sign(q) * np.abs(q) ** 0.30; ring = c + np.outer(pw(np.cos(A)) * wide / 2, u) + np.outer(pw(np.sin(A)) * high / 2, v)
    loop = np.concatenate([ring, ring[:2]]); b.add(tube(loop + n * deep * 0.4, np.full(30, thick), 6, cap=False), sea(GREY * 0.9, 0.45), None, 9); f = [(0, i + 1, (i + 1) % 28 + 1) for i in range(28)]; LIT[lit].add(Mesh(np.concatenate([[c + n * 0.004], ring + n * 0.004]), V(f)), WARM * (0.7 + 0.6 * rnd.random()) if lit else GLASS, None, 9)
    b.add(tube(np.linspace(ring[5] + n * 0.02 + v * 0.03, ring[9] + n * 0.02 + v * 0.03, 6), np.full(6, 0.008), 5), sea(GREY, 0.5), None, 9)


def door(b, c, u, v):
    c, u, v = V(c, float), V(u, float), V(v, float); n = np.cross(u, v); b.add(tube((lambda A: c + np.outer(np.sign(np.cos(A)) * np.abs(np.cos(A)) ** 0.3 * 0.095, u) + np.outer(np.sign(np.sin(A)) * np.abs(np.sin(A)) ** 0.3 * 0.235, v) + n * 0.008)(np.linspace(0, TAU, 42)), np.full(42, 0.011), 6), sea(GREY, 0.6), None, 9); [b.rod(c + u * 0.05 * s + v * t + n * 0.012, c + u * 0.085 * s + v * (t + 0.02) + n * 0.020, 0.008, sea(COAL * 1.6, 0.5), 6) for s in (-1, 1) for t in (-0.15, 0, 0.15)]


def house(b, x0, x1, y0, y1, w, rows, over=0.10, lit=(1, 4), seed=0, front=True):
    """Deckshaus: Wände mit Schweißnähten und Beulen, Fenster, Türen, darüber ein Deck, das übersteht"""
    m = block(((x0 + x1) / 2, (y0 + y1) / 2, 0), ((x1 - x0) / 2, (y1 - y0) / 2, w), 0.035); bay = lambda p, n: 0
    b.add(m, sea(WHITE, 0.32, 0.40), None, 0.055, 0.0030, 5.0); b.add(block(((x0 + x1) / 2, y1 + 0.012, 0), ((x1 - x0) / 2 + over, 0.020, w + over), 0.008), lambda p, n: np.where((n[:, 1] > 0.5)[:, None], sea(DECK, 0.4)(p, n), sea(WHITE * 0.9, 0.4)(p, n)), None, 0.08)
    for s in (-1, 1):
        for y, wide, high, step in rows:
            many = int((x1 - x0 - 0.3) / step); off = (x1 - x0 - (many - 1) * step) / 2
            for i in range(many):
                x = x0 + off + i * step; h = (i * 5 + seed + (s > 0) * 2) % 9
                if i in (1, many - 2) and y - y0 < 0.45: door(b, (x, y0 + 0.28, s * (w + 0.002)), (s, 0, 0), (0, 1, 0)); continue
                frame(b, (x, y, s * (w + 0.003)), (s, 0, 0), (0, 1, 0), wide, high, h in lit)
        for x in np.arange(x0 + 0.15, x1, 0.52): b.rod((x, y1 - 0.004, s * w), (x, y1 - 0.004, s * (w + over - 0.01)), 0.010, sea(WHITE * 0.8, 0.5), 5)
        b.rod((x0 + 0.05, y0, s * (w + 0.02)), (x0 + 0.05, y1, s * (w + 0.02)), 0.016, sea(WHITE * 0.85, 0.5), 8); b.add(hose([(x0 + 0.2, y1 - 0.06, s * (w + 0.014)), ((x0 + x1) / 2, y1 - 0.065, s * (w + 0.014)), (x1 - 0.1, y1 - 0.06, s * (w + 0.014))], 0.008, 30, 0, 6), sea(GREY, 0.4), None, 9)
    if front:
        for y, wide, high, step in rows: many = int((2 * w - 0.25) / step); [frame(b, (x1 + 0.003, y, (i - (many - 1) / 2) * step), (0, 0, -1), (0, 1, 0), wide, high, (i + seed) % 7 == 2) for i in range(many)]


def stairs(b, a, c, wide):
    a, c = V(a, float), V(c, float); n = max(3, int((c[1] - a[1]) / 0.058)); z = V([0, 0, wide / 2])
    for s in (-1, 1): b.add(tube(np.linspace(a, c, 12) + s * z, np.full(12, 0.013), 6), sea(GREY, 0.5), None, 9); b.add(tube(np.linspace(a, c, 12) + s * z + [0, 0.22, 0], np.full(12, 0.007), 6), sea(WHITE, 0.4), None, 9); [b.rod(a + (c - a) * t + s * z, a + (c - a) * t + s * z + [0, 0.22, 0], 0.006, sea(WHITE, 0.4), 5) for t in (0.05, 0.35, 0.65, 0.95)]
    for i in range(n): b.add(block(tuple(a + (c - a) * (i + 0.5) / n), (0.028, 0.004, wide / 2), 0.001), sea(GREY, 0.6), None, 9)


def cable(b, a, c, sag=0.0, r=0.0045, tone=COAL): t = np.linspace(0, 1, 40)[:, None]; b.add(tube(V(a) * (1 - t) + V(c) * t - V([0, 1, 0]) * (sag * 4 * t * (1 - t)), np.full(40, r), 5), tone, None, 9)


def lattice(b, a, c, wa, wc, tone, n=9, r=0.017):
    """Gittermast aus vier Rohren mit Diagonalen"""
    a, c = V(a, float), V(c, float); way = (c - a) / np.linalg.norm(c - a); u = np.cross(way, [0, 0, 1.0] if abs(way[2]) < 0.9 else [1.0, 0, 0]); u /= np.linalg.norm(u); v = np.cross(way, u); at = lambda t, i: a + (c - a) * t + (u * (1 if i in (0, 3) else -1) + v * (1 if i < 2 else -1)) * (wa + (wc - wa) * t)
    for i in range(4):
        b.rod(at(0, i), at(1, i), r, tone, 8)
        for j in range(n): p, q = at(j / n, i), at((j + 1) / n, (i + 1) % 4); b.rod(p, q, r * 0.45, tone, 5); b.rod(q, at((j + 1) / n, i), r * 0.45, tone, 5)


def slim(p):
    """Vorn wird der Rumpf schmal, das Deckshaus darf nicht darüber hinausstehen"""
    p = np.array(p); p[:, 2] *= np.where(p[:, 1] < 2.9, np.clip((breadth(np.clip(back(p[:, 0]), 0, 1)) - 0.12) / 1.14, 0.2, 1), 1); return p


def upper(b):
    for q in (b, *LIT.values()): q.move = slim
    house(b, 0.6, 5.0, 0.76, 2.02, 1.14, [(1.16, 0.15, 0.17, 0.30), (1.72, 0.16, 0.18, 0.34)], 0.14, (1, 6), 0); house(b, 0.95, 4.35, 2.05, 2.66, 1.00, [(2.40, 0.17, 0.19, 0.36)], 0.16, (2, 5), 1)
    # Brücke: schräg nach außen geneigte Scheiben zwischen Pfosten, davor Wischer, Nocken zu beiden Seiten
    b.add(block((3.25, 2.83, 0), (1.0, 0.13, 1.45), 0.02), sea(WHITE, 0.3), None, 0.06, 0.002); foot, top = 2.945, 3.285; P0 = [(2.30, -0.98), (4.02, -0.98), (4.20, -0.62), (4.20, 0.62), (4.02, 0.98), (2.30, 0.98)]; P1 = [(2.28, -1.03), (4.09, -1.03), (4.29, -0.65), (4.29, 0.65), (4.09, 1.03), (2.28, 1.03)]
    for i in range(6):
        a0, c0, a1, c1 = (V([q[0], y, q[1]]) for q, y in ((P0[i], foot), (P0[(i + 1) % 6], foot), (P1[i], top), (P1[(i + 1) % 6], top))); many = max(1, round(np.linalg.norm(c0 - a0) / 0.26)); mid = V([3.2, 3.1, 0])
        for j in range(many):
            q = [a0 + (c0 - a0) * j / many, a0 + (c0 - a0) * (j + 1) / many, a1 + (c1 - a1) * (j + 1) / many, a1 + (c1 - a1) * j / many]; f = V([(0, 1, 2), (0, 2, 3)]); n = np.cross(q[1] - q[0], q[2] - q[0]); f = f if np.dot(n, q[0] - mid) > 0 else f[:, ::-1]; LIT[False].add(Mesh(V(q), f), GLASS * 1.0, None, 9); b.rod(q[0], q[3], 0.016, sea(WHITE, 0.25), 6)
            if i in (1, 2, 3): e = (q[0] + q[1]) / 2; o = (e - mid) * [1, 0, 1]; o /= np.linalg.norm(o); b.rod((q[2] + q[3]) / 2 + o * 0.012, e * 0.6 + (q[2] + q[3]) / 2 * 0.4 + o * 0.018 + (q[1] - q[0]) * 0.25, 0.005, COAL, 5)
        b.rod(a0, c0, 0.017, sea(WHITE, 0.3), 6)
    b.add(block((3.22, 3.33, 0), (1.14, 0.045, 1.16), 0.02), sea(WHITE, 0.3), None, 0.06); LIT[True].add(block((3.0, 3.24, 0), (0.55, 0.012, 0.6), 0.004), WARM * 0.8, None, 9)
    for s in (-1, 1):
        rail(b, [(2.28, 2.96, s * 1.05), (2.28, 2.96, s * 1.42), (3.6, 2.96, s * 1.43)] if False else [(2.28, 2.96, s * 1.42), (4.22, 2.96, s * 1.42)], 0.26, 0.24); b.add(block((3.3, 3.06, s * 1.425), (0.92, 0.10, 0.006), 0.003), sea(WHITE, 0.35), None, 0.08, 0.002); b.add(lathe([(0, 0), (0.05, 0), (0.05, 0.06), (0.02, 0.08), (0.02, 0.20), (0, 0.20)], 16, (4.05, 2.96, s * 1.30), "y"), sea(GREY, 0.3), None, 9); b.turn((3.95, 3.24, s * 1.30), (4.16, 3.27, s * 1.30), [(0, 0), (0.05, 0), (0.075, 0.6), (0.078, 1), (0, 1)], sea(GREY, 0.3), 18)
        rail(b, [(0.52, 2.05, s * 1.25), (5.10, 2.05, s * 1.25)]); rail(b, [(0.82, 2.69, s * 1.13), (2.2, 2.69, s * 1.13)]); rail(b, [(2.15, 3.375, s * 1.12), (4.3, 3.375, s * 1.12)], 0.20, 0.3, 2)
        stairs(b, (0.25, 0.80, s * 0.55), (0.62, 2.04, s * 0.55), 0.22); stairs(b, (0.98, 2.05, s * 1.12), (1.70, 2.68, s * 1.12), 0.16)
        # Rettungsboot unter Davits: Schale, Verdeck, Fenster, Schutzleiste
        o = V([0.10 + 2.55, 2.34, s * 1.38]); L, R_ = 0.62, 0.20; n, m = 90, 48; X, A = np.meshgrid(np.linspace(-1, 1, n), np.arange(m) * TAU / m, indexing="ij"); e = np.clip(1 - np.abs(X) ** 3.2, 0.0004, 1) ** 0.5; up = np.sin(A); boat = np.stack([X * L, np.where(up > 0, up * 0.185, up * 0.20) * e, np.cos(A) * R_ * e], -1).reshape(-1, 3) + o; f = V([(i * m + j, i * m + (j + 1) % m, i * m + m + (j + 1) % m, i * m + m + j) for i in range(n - 1) for j in range(m)]); f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); g = np.einsum("ij,ij->", boat[f].mean(1) - o, np.cross(boat[f[:, 1]] - boat[f[:, 0]], boat[f[:, 2]] - boat[f[:, 0]])); b.add(Mesh(boat, f if g > 0 else f[:, ::-1]), lambda p, n, o=o: sea(ORANGE * 1.15, 0.1, 0.4)(p, n) * np.where(((np.abs(p[:, 0] - o[0] + 0.02) % 0.22 < 0.075) & (np.abs(p[:, 1] - o[1] - 0.085) < 0.026))[:, None], 0.12, 1), None, 9)
        t = np.linspace(0, TAU, 100); e = np.clip(1 - np.abs(np.cos(t)) ** 3.2, 0.0004, 1) ** 0.5; b.add(tube(o + np.stack([np.cos(t) * (L + 0.012), 0 * t, np.sign(np.sin(t)) * (R_ + 0.010) * e], 1), np.full(100, 0.013), 7, cap=False), COAL, None, 9)
        for x in (-0.42, 0.42): b.add(hose([tuple(o + [x, -0.30, -s * 0.24]), tuple(o + [x, 0.10, -s * 0.25]), tuple(o + [x, 0.34, -s * 0.17]), tuple(o + [x, 0.40, 0])], 0.026, 26, 0, 8), sea(WHITE, 0.4), None, 9); cable(b, o + [x, 0.40, 0], o + [x, 0.17, 0], 0, 0.006); b.add(block(tuple(o + [x, 0.20, 0]), (0.022, 0.035, 0.016), 0.005), sea(GREY, 0.4), None, 9)
        for i in range(3): x = 4.55 - i * 0.0 + 0; b.add(tri(lathe([(0, -0.15), (0.075, -0.15), (0.088, -0.13), (0.088, -0.006), (0.095, 0), (0.088, 0.006), (0.088, 0.13), (0.075, 0.15), (0, 0.15)], 24, (4.62, 2.14, s * (0.35 + i * 0.27)), "x")) if s > 0 or i else block((4.6, 2.1, -0.35), (0.12, 0.06, 0.08), 0.01), sea(WHITE, 0.1), None, 9)   # Rettungsinseln
        t = np.linspace(0, TAU, 36); b.add(tube(np.stack([1.75 + 0.055 * np.cos(t), 2.24 + 0.055 * np.sin(t), np.full(36, s * 1.275)], 1), np.full(36, 0.016), 8, cap=False), lambda p, n: np.where((np.floor(np.arctan2(p[:, 1] - 2.24, p[:, 0] - 1.75) / (TAU / 8)) % 2 == 0)[:, None], ORANGE, WHITE), None, 9)
        # Schornstein: Platten, Band, Lüftungsgitter, drei Auspuffrohre, Ruß
        tilt = lambda p: np.asarray(p) @ V([[1, 0, 0], [0, 1, 0], [0, 0, 1]]) + [1.30 - 0.10 * 0, 0, 0]; b.move = lambda p, s=s: np.stack([p[:, 0] * 1.35 - (p[:, 1] - 2.68) * 0.10 + 1.32, p[:, 1], p[:, 2] * 0.80 + s * 0.50], 1); soot = lambda p, n: sea(1.0, 0.3)(p, n) * np.where(((p[:, 1] > 3.20) & (p[:, 1] < 3.47))[:, None], WHITE, ORANGE * 0.95) * (1 - 0.80 * smooth(p[:, 1] + 0.10 * fbm(p * 6, 3, 2), 3.50, 3.72))[:, None]
        b.add(lathe([(0, 2.68), (0.31, 2.68), (0.31, 2.72), (0.292, 2.74), (0.262, 3.18), (0.268, 3.19), (0.264, 3.48), (0.256, 3.49), (0.243, 3.72), (0.250, 3.735), (0.236, 3.75), (0.225, 3.70), (0, 3.70)], 56, (0, 0, 0), "y"), soot, None, 0.03, 0.002); [b.rod((q, 3.68, z), (q - 0.03, 3.90 + 0.03 * i, z), 0.045, lambda p, n: np.broadcast_to(V([0.02, 0.018, 0.016]), (len(p), 3)), 14) for i, (q, z) in enumerate(((-0.10, 0), (0.05, 0.09), (0.05, -0.09)))]
        for i in range(9): q = 2.84 + i * 0.032; r = 0.292 - 0.03 * (q - 2.74) / 0.44; b.add(tube(np.stack([r * 1.01 * np.cos(np.linspace(0.9, 2.2, 14)), np.full(14, q), s * r * 1.01 * np.sin(np.linspace(0.9, 2.2, 14))], 1), np.full(14, 0.009), 5), COAL * 1.5, None, 9)
        b.move = slim
    rail(b, [(5.10, 2.05, -1.25), (5.10, 2.05, 1.25)]); rail(b, [(0.52, 2.05, -1.25), (0.52, 2.05, -0.70)]); rail(b, [(0.52, 2.05, 0.70), (0.52, 2.05, 1.25)]); rail(b, [(0.82, 2.69, -1.13), (0.82, 2.69, 1.13)])
    # Mast mit Rahen, Leitern, Antennen, Kuppeln
    white = sea(WHITE, 0.35); lattice(b, (2.72, 3.37, 0), (2.66, 4.75, 0), 0.16, 0.075, white, 8, 0.018); b.rod((2.66, 4.72, 0), (2.64, 5.62, 0), 0.034, white, 12, 0.020); b.rod((2.64, 5.6, 0), (2.64, 6.45, 0), 0.008, COAL, 6, 0.004)
    for y, w in ((4.45, 0.78), (4.98, 0.46)): b.rod((2.68, y, -w), (2.68, y, w), 0.016, white, 8); [cable(b, (2.68, y, s * w * 0.96), (2.45, 3.40, s * w * 1.15), 0.02, 0.0035) for s in (-1, 1)]; [cable(b, (2.68, y, s * w * 0.7), (2.35, 3.40, s * w * 1.25), 0.03, 0.0030) for s in (-1, 1)]
    for y, z, h in ((4.45, 0.70, 0.62), (4.45, -0.70, 0.55), (4.98, 0.40, 0.45), (4.98, -0.40, 0.70), (4.45, 0.30, 0.25)): b.rod((2.68, y, z), (2.68, y + h, z), 0.0065, WHITE, 5, 0.003); b.rod((2.68, y - 0.02, z), (2.68, y + 0.06, z), 0.014, COAL, 8)
    b.add(block((2.86, 4.05, 0), (0.17, 0.012, 0.14), 0.004), white, None, 9); b.turn((2.98, 3.37, 0), (2.98, 3.70, 0), [(0, 0), (0.07, 0), (0.05, 0.1), (0.045, 0.8), (0.07, 0.85), (0.07, 1), (0, 1)], white, 18); b.add(block((2.94, 4.12, 0), (0.03, 0.03, 0.42), 0.012), WHITE, None, 9)
    dome = lambda c, r: (b.add(lathe([(0, -r * 1.05), (r * 0.62, -r * 1.05), (r * 0.70, -r * 0.72)] + [(r * math.cos(t), r * math.sin(t)) for t in np.linspace(-0.65, math.pi / 2, 26)], 48, c, "y"), sea(WHITE * 1.05, 0.04, 0.25), None, 9), b.turn((c[0], c[1] - r * 1.7, c[2]), (c[0], c[1] - r * 1.0, c[2]), [(0, 0), (r * 0.4, 0), (r * 0.35, 1), (0, 1)], white, 16))
    dome((2.02, 3.78, 0), 0.24); dome((3.78, 3.60, 0.70), 0.135); dome((3.78, 3.55, -0.74), 0.09)
    for x, z in ((1.9, 0.0), (4.55, 0.85), (4.55, -0.85), (0.5, 0.0)):   # Pilzlüfter
        y = {1.9: 2.68, 0.5: 0.80}.get(x, 2.05); b.add(lathe([(0, 0), (0.05, 0), (0.05, 0.16), (0.10, 0.17), (0.105, 0.20), (0.07, 0.24), (0, 0.25)], 24, (x, y, z), "y"), sea(WHITE, 0.5), None, 9)

    for q in (b, *LIT.values()): q.move = None


def decks(b):
    steel, dark, orange = sea(GREY, 0.6), sea(COAL * 1.6, 0.7), sea(ORANGE, 0.45, 0.45)
    # Back: Winden mit Kette, Poller, Brecher, Flaggenstock, Reling
    b.add(block((5.95, 1.62, 0), (0.28, 0.05, 0.45), 0.02), steel, None, 0.05)
    for s in (-1, 1): b.add(lathe([(0, -0.10), (0.15, -0.10), (0.15, -0.08), (0.09, -0.07), (0.09, 0.07), (0.15, 0.08), (0.15, 0.10), (0, 0.10)], 34, (5.95, 1.80, s * 0.25), "z"), dark, None, 9); b.add(lathe([(0, -0.06), (0.07, -0.06), (0.05, 0), (0.07, 0.06), (0, 0.06)], 24, (5.95, 1.80, s * 0.46), "z"), steel, None, 9); [b.add(tube((lambda t: np.stack([6.05 + i * 0.030 + 0.018 * np.cos(t), np.full(16, 1.70), s * 0.25 + (0.010 * np.sin(t) if i % 2 else 0 * t) + 0 * t], 1) + np.stack([0 * t, 0.010 * np.sin(t) * (1 - i % 2), 0 * t], 1))(np.linspace(0, TAU, 16)), np.full(16, 0.005), 4, cap=False), dark, None, 9) for i in range(18)]
    for x, z, y in [(6.6, 0.38, 1.62), (6.6, -0.38, 1.62), (5.3, 0.85, 1.42), (5.3, -0.85, 1.42), (-3.3, 1.12, 0.84), (-3.3, -1.12, 0.84), (-6.9, 0.5, 0.9), (-6.9, -0.5, 0.9)]: b.add(block((x, y, z), (0.14, 0.012, 0.055), 0.005), dark, None, 9); [b.add(lathe([(0, 0), (0.035, 0), (0.035, 0.13), (0.048, 0.14), (0.048, 0.155), (0, 0.16)], 18, (x + q, y, z), "y"), dark, None, 9) for q in (-0.075, 0.075)]
    b.rod((7.10, 1.80, 0), (7.10, 2.88, 0), 0.018, sea(WHITE, 0.3), 8, 0.010)
    for s in (-1, 1):
        t = np.linspace(0.705, 0.975, 14); rail(b, [tuple(q) for q in np.stack([place(t) + 0.95 * np.clip((t - 0.6) / 0.4, 0, 1) ** 2 * (sheer(t) - 0.1) * 0.62, sheer(t), s * np.maximum(breadth(t) - 0.02, 0.02)], 1)], 0.24, 0.30); t = np.linspace(0.10, 0.50, 10); rail(b, [tuple(q) for q in np.stack([place(t), sheer(t), s * (breadth(t) - 0.02)], 1)], 0.16, 0.30, 2)
    # Achterdeck: Container aus Trapezblech, Kabeltrommeln, Tauchkugel im Schlitten, Kisten, Schläuche
    for x, z, color, w, y in [(-0.55, 0.62, "#2b6273", 0.76, 0.83), (-0.55, -0.62, "#9a3a28", 0.76, 0.83), (-2.3, -0.66, "#a59a7c", 0.76, 0.83)]:
        tone, c = sea(paint(color), 0.5, 0.45), V([x, y + 0.325, z]); u = np.linspace(-1, 1, 300); wave = 0.010 * np.clip(np.sin(u * 62) * 2.2, -1, 1)
        for s in (-1, 1):
            P = np.concatenate([np.stack([u * w, np.full(300, h), s * (0.300 + wave)], 1) for h in (-0.29, 0.29)]) + c; f = V([(i, i + 1, i + 301, i + 300) for i in range(299)]); f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); b.add(Mesh(P, f if s > 0 else f[:, ::-1]), tone, None, 0.05); e = 80; v = np.linspace(-1, 1, e); P = np.concatenate([np.stack([s * (w - 0.012 + 0.008 * np.clip(np.sin(v * 24) * 2.2, -1, 1)), np.full(e, h), v * 0.30], 1) for h in (-0.29, 0.29)]) + c; f = V([(i, i + 1, i + e + 1, i + e) for i in range(e - 1)]); f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); b.add(Mesh(P, f[:, ::-1] if s > 0 else f), tone, None, 0.05)
            for h in (-0.31, 0.31): b.add(block(tuple(c + [0, h, s * 0.295]), (w, 0.022, 0.018), 0.004), tone, None, 9); b.add(block(tuple(c + [s * (w - 0.015), h, 0]), (0.018, 0.022, 0.30), 0.004), tone, None, 9)
            for q in (-1, 1): b.add(block(tuple(c + [s * (w - 0.015), 0, q * 0.295]), (0.020, 0.33, 0.020), 0.004), tone, None, 9)
        b.add(block(tuple(c + [0, 0.298, 0]), (w - 0.02, 0.006, 0.29), 0.002), tone, None, 0.08); [b.rod(c + [w + 0.01, -0.27, q], c + [w + 0.01, 0.27, q], 0.008, steel, 6) for q in (-0.10, 0.10)]
    b.add(lathe([(0, -0.30), (0.34, -0.30), (0.34, -0.27), (0.20, -0.26), (0.20, 0.26), (0.34, 0.27), (0.34, 0.30), (0, 0.30)], 46, (-2.55, 1.20, 0.35), "z"), orange, None, 0.05); b.add(tube((lambda t: np.stack([-2.55 + (0.225 + 0.02 * np.floor(t / TAU / 17)) * np.cos(t), 1.20 + (0.225 + 0.02 * np.floor(t / TAU / 17)) * np.sin(t), 0.35 - 0.245 + 0.49 * np.abs(((t / TAU / 17) % 2) - 1)], 1))(np.linspace(0, TAU * 51, 2200)), np.full(2200, 0.0135), 5), COAL, None, 9); [b.rod((-2.55 + q * 0.33, 0.83, 0.35 + s * 0.36), (-2.55, 1.20, 0.35 + s * 0.36), 0.028, steel, 8) for q in (-1, 1) for s in (-1, 1)]
    c = V([-3.95, 1.24, 0.25]); b.add(lathe([(0.32 * math.cos(t), 0.32 * math.sin(t)) for t in np.linspace(-math.pi / 2, math.pi / 2, 40)], 60, tuple(c), "y"), sea(paint("#c39a2c"), 0.25, 0.4), None, 9)
    for t in (0.3, 1.5, 2.6, 4.0, 5.2): o = V([math.cos(t) * 0.95, 0.10, math.sin(t) * 0.95]); b.turn(c + o * 0.31, c + o * 0.375, [(0, 0), (0.085, 0), (0.085, 1), (0.055, 1.1), (0, 0.8)], dark, 22)
    b.add(lathe([(0.32, -0.03), (0.350, -0.03), (0.350, 0.03), (0.32, 0.03)], 60, tuple(c), "y"), dark, None, 9); b.add(lathe([(0, 0.30), (0.12, 0.30), (0.12, 0.40), (0.05, 0.42), (0, 0.42)], 24, tuple(c), "y"), dark, None, 9)
    for sx in (-1, 1):
        for sz in (-1, 1): b.rod(c + [sx * 0.36, -0.40, sz * 0.36], c + [sx * 0.24, 0.36, sz * 0.24], 0.020, steel, 8)
        b.rod(c + [sx * 0.36, -0.37, -0.36], c + [sx * 0.36, -0.37, 0.36], 0.026, steel, 8); b.rod(c + [sx * 0.24, 0.36, -0.24], c + [sx * 0.24, 0.36, 0.24], 0.018, steel, 8); b.rod(c + [-0.24, 0.36, sx * 0.24], c + [0.24, 0.36, sx * 0.24], 0.018, steel, 8)
    for i in range(16): x, z, h = -5.9 + rnd.random() * 1.7, (rnd.random() - 0.5) * 1.9, 0.04 + 0.07 * rnd.random(); b.add(block((x, 0.84 + h, z), (0.06 + 0.09 * rnd.random(), h, 0.05 + 0.07 * rnd.random()), 0.006, (0, rnd.random() * 0.6, 0)), sea([ORANGE, GREY, paint("#37536a"), paint("#7a6546"), WHITE][i % 5], 0.3), None, 9)
    # Kran: Säule, Drehkranz, Kabine, Gitterausleger, Zylinder, Seil und Haken
    o = V([-1.75, 0.82, 0.85]); b.turn(o, o + [0, 1.0, 0], [(0, 0), (0.30, 0), (0.30, 0.03), (0.235, 0.06), (0.215, 0.88), (0.29, 0.92), (0.29, 1.0), (0, 1.0)], orange, 40, most=0.05); b.add(block(tuple(o + [0.05, 1.16, 0]), (0.25, 0.15, 0.13), 0.02), orange, None, 0.05, 0.002); b.add(block(tuple(o + [-0.02, 1.22, 0.26]), (0.15, 0.20, 0.12), 0.02), sea(WHITE, 0.3), None, 0.05); frame(b, o + [-0.02, 1.27, 0.385], (1, 0, 0), (0, 1, 0), 0.22, 0.22); frame(b, o + [-0.175, 1.27, 0.26], (0, 0, 1), (0, 1, 0), 0.16, 0.22)
    a, e = o + [-0.10, 1.22, 0], V([-4.35, 3.20, 0.45]); lattice(b, a, e, 0.12, 0.05, orange, 18, 0.020); b.rod(o + [-0.15, 1.05, 0], a + (e - a) * 0.34, 0.045, orange, 12); b.rod(o + [-0.15, 1.05, 0] + (a + (e - a) * 0.34 - o - [-0.15, 1.05, 0]) * 0.55, a + (e - a) * 0.38, 0.026, sea(WHITE, 0.05), 12); b.rod(o + [0.18, 1.25, 0], o + [0.10, 1.85, 0], 0.030, orange, 8); cable(b, o + [0.10, 1.85, 0], a + (e - a) * 0.96, 0.02, 0.0065); cable(b, e, e - [0, 0.95, 0], 0, 0.006); b.add(block(tuple(e - [0, 0.98, 0]), (0.035, 0.06, 0.03), 0.01), orange, None, 9); b.add(tube(np.stack([e[0] + 0.040 * np.cos(np.linspace(1.5, 6.0, 16)), e[1] - 1.09 + 0.040 * np.sin(np.linspace(1.5, 6.0, 16)), np.full(16, e[2])], 1), np.full(16, 0.011), 6), dark, None, 9)
    # Heckgalgen: Kastenträger, Zylinder, Rollen, Leitern
    for s in (-1, 1):
        p, q = V([-6.55, 0.80, s * 1.00]), V([-7.35, 3.05, s * 0.80]); way = (q - p) / np.linalg.norm(q - p); m = block((0, 0, 0), (0.085, np.linalg.norm(q - p) / 2, 0.065), 0.012); lean = V([np.cross(way, [0, 0, 1.0]), way, np.cross(np.cross(way, [0, 0, 1.0]), way)]); b.add(Mesh(m.p @ lean + (p + q) / 2, m.f), orange, None, 0.06, 0.002); b.turn(p - [0, 0, 0.12], p + [0, 0, 0.12], [(0, 0), (0.11, 0), (0.11, 1), (0, 1)], dark, 24)
        a, e = V([-5.60, 0.84, s * 1.02]), V([-7.02, 2.20, s * 0.88]); b.rod(a, a + (e - a) * 0.58, 0.050, dark, 16); b.rod(a + (e - a) * 0.5, e, 0.030, sea(WHITE * 1.1, 0.0, 0.1), 14); [b.rod(p + (q - p) * t + [0.095, 0, -0.05], p + (q - p) * t + [0.095, 0, 0.05], 0.006, steel, 5) for t in np.linspace(0.1, 0.95, 26)]
    b.add(block((-7.35, 3.05, 0), (0.095, 0.085, 0.88), 0.012), orange, None, 0.06, 0.002)
    for z in (-0.4, 0, 0.4): b.rod((-7.35, 2.97, z), (-7.35, 2.86, z), 0.022, dark, 8); b.add(lathe([(0, -0.022), (0.085, -0.022), (0.065, 0), (0.085, 0.022), (0, 0.022)], 28, (-7.35, 2.80, z), "z"), steel, None, 9)
    cable(b, (-7.35, 2.72, 0), (-3.0, 1.35, 0.2), 0.03, 0.008); rail(b, [(-7.45, 1.0, -1.1), (-7.45, 1.0, -0.65)], 0.24, 0.2); rail(b, [(-7.45, 1.0, 0.65), (-7.45, 1.0, 1.1)], 0.24, 0.2)


GLASS, WARM = V([0.012, 0.016, 0.020]), V([1.0, 0.56, 0.22]); b, LIT = Old(), {False: Old(), True: Old()}
hull(b); upper(b); decks(b)
for part, name, most, reach in ((b, "ship", 620000, 0.45), (LIT[False], "ship_glass", 30000, 0.02), (LIT[True], "ship_lit", 20000, 0.02)):
    part.store(name, most, reach); path = f"{d.TARGET}/yard-{name}.npz"; m = dict(np.load(path)); m["a_color"] = (m["a_color"] * (m["ao"][:, None] ** 1.35 if name == "ship" else 1)).astype(np.float32); np.savez(path, **m)
