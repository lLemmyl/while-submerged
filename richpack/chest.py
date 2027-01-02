"""Die Schatztruhe des Besuchs für die Stufe „Tiefsee“: Eichenbohlen, Eisenbänder, hohler Deckel aus Dauben, bis oben voll Münzen. Maße wie chest() in web/js/visitors.js: 0,5 breit, 0,24 hoch, 0,34 tief, Deckel um -0,95 geöffnet
blender -b -P richpack/chest.py -- FORMEN ZIEL
scaly sagt den Stoff wie bei stores.py: 0 Eisen, 0,1/0,2/0,3 Holz (quer, längs, aufrecht), 0,6 Metall, 0,8 Stoff, 1 Perle"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import diver as d
from field import Kit
from diver import TAU, block, curve, lathe, paint, tri  # noqa: E402
from forms import Mesh, fbm, normals, smooth, tube  # noqa: E402
from workshop import split  # noqa: E402

V = lambda *q: np.array(q, float)
rnd = np.random.default_rng(12)
OAK, IRON, GOLD, SILVER, PEARL = map(paint, ("#6b5038", "#39423f", "#dba838", "#a9adab", "#dccfb8"))
ALONG, ACROSS, UP, METAL, CLOTH, SMOOTH = 0.2, 0.1, 0.3, 0.65, 0.8, 1.0   # 0,65 = Gold, setzt nichts an

q = lathe([(1.0, -0.2), (1.0, 0.12), (0.78, 0.42), (0.40, 0.56), (0, 0.60)], 9); NAIL = (np.asarray(q.p), np.asarray(tri(q).f))


class Chest(Kit):
    def oak(self, at, half, grain, turn=(0, 0, 0), tone=1.0):
        """Bohle: verzogen, an den Kanten bestoßen, an den Enden dunkler"""
        m = block(at, half, 0.0035, turn); f = np.asarray(tri(m).f, int); p, _, f = split(np.asarray(m.p, float), np.zeros((len(m.p), 3)), f, 0.022); n = normals(Mesh(p, f)); s = rnd.uniform(0, 40); k = [70, 70, 70]; axis = {ALONG: 0, ACROSS: 2, UP: 1}[grain]; k[axis] = 5
        fine = fbm((p + s) * k, 3, 3); p = p + n * (0.0016 * fbm(p * 9 + s, 2, 5) + 0.0011 * fine)[:, None]; end = np.abs((p - np.asarray(at))[:, axis]) / half[axis]; c = OAK * tone * rnd.uniform(0.78, 1.15) * (0.80 + 0.55 * np.clip(fine + 0.4, 0, 1))[:, None] * (1 - 0.35 * smooth(end, 0.93, 1.0))[:, None]; self.raw(p, f, c, grain)
    def lift(self, start, move):
        for q in self.done[start:]: q[0][:] = move(q[0])


def coin(n=26, face=0):
    """Münze mit Rand, Bild und Prägung, Radius 1, flach in y"""
    r = V(0, 0.22, 0.42, 0.60, 0.74, 0.82, 0.90, 0.97, 1.0, 1.0, 0.97); y = V(0.115, 0.112, 0.110, 0.095, 0.082, 0.080, 0.110, 0.112, 0.085, 0, 0); r = r[:10]; y = y[:10]; y[9] = 0.0
    a = np.arange(n) * TAU / n; P = []
    for s in (1, -1):
        for i in range(10):
            x, z = r[i] * np.cos(a), r[i] * np.sin(a); up = np.zeros(n) + y[i]
            if 0 < i < 5: up = up + 0.035 * np.exp(-((x + 0.05) / 0.33) ** 2 - ((z - 0.05 - 0.1 * face) / 0.42) ** 2) - 0.030 * (np.cos(a * 3 + face * 2 + i) > 0.55)
            if i == 5: up = up + 0.022 * (np.cos(a * n / 2) > 0)
            P.append(np.stack([x, s * up, z], 1))
    P = np.concatenate(P); F = []
    for k in range(2):
        for i in range(9):
            for j in range(n): q, w = k * 10 * n + i * n + j, k * 10 * n + i * n + (j + 1) % n; t = [(q, w, w + n), (q, w + n, q + n)]; F += t if k else [g[::-1] for g in t]
    F = np.array(F); e = P[F]; w = np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]); up = w[:, 1] * e[:, :, 1].mean(1); F = F if up.sum() > 0 else F[:, ::-1]; relief = np.clip((np.abs(P[:, 1]) - 0.078) / 0.05, 0, 1); return P, F, relief


def pour(b, count, X, Z, start, tones, radius, seed, crown, sides=22):
    """Münzen fallen eine nach der anderen auf den Haufen: Jede legt sich auf das, was schon da ist, und keine steckt in der anderen"""
    g = np.random.default_rng(seed); step = 0.0025; nx, nz = int(2 * X / step), int(2 * Z / step); gx, gz = (np.arange(nx) + 0.5) * step - X, (np.arange(nz) + 0.5) * step - Z; high = np.asarray(start(*np.meshgrid(gx, gz, indexing="ij")), float); forms = [coin(sides, k) for k in range(3)]; done = 0
    for _ in range(count * 6):
        if done >= count: break
        r = radius * g.uniform(0.86, 1.10); best = None
        for _ in range(5):   # sie rutscht dorthin, wo es tiefer liegt, gemessen an der gewünschten Kuppe
            x, z = g.uniform(-X + r * 0.9, X - r * 0.9), g.uniform(-Z + r * 0.9, Z - r * 0.9); i, j = int((x + X) / step), int((z + Z) / step); need = high[min(i, nx - 1), min(j, nz - 1)] - crown(x, z)
            if best is None or need < best[0]: best = (need, x, z)
        need, x, z = best
        if need > 0.004: continue
        i0, i1, j0, j1 = [int(np.clip(v, 0, m)) for v, m in (((x - r + X) / step, nx), ((x + r + X) / step + 1, nx), ((z - r + Z) / step, nz), ((z + r + Z) / step + 1, nz))]; U, W = np.meshgrid(gx[i0:i1] - x, gz[j0:j1] - z, indexing="ij"); inside = np.hypot(U, W) < r; h = high[i0:i1, j0:j1]
        if inside.sum() < 9: continue
        A = np.stack([U[inside], W[inside], np.ones(inside.sum())], 1); sx, sz, _ = np.linalg.lstsq(A, h[inside], rcond=None)[0]; sx, sz = np.clip([sx * 1.1 + g.normal(0, 0.10), sz * 1.1 + g.normal(0, 0.10)], -0.75, 0.75); base = np.percentile(h[inside] - sx * U[inside] - sz * W[inside], 93); way = V(-sx, 1, -sz); way /= np.linalg.norm(way); thick = r * 0.112
        at = V(x, base, z) + way * thick; high[i0:i1, j0:j1] = np.where(inside, np.maximum(h, base + sx * U + sz * W + 2 * thick), h); P, F, relief = forms[g.integers(3)]; u = np.cross(way, [0.3, 0.1, 1.0]); u /= np.linalg.norm(u); v = np.cross(way, u); a = g.uniform(0, TAU); u, v = u * math.cos(a) + v * math.sin(a), v * math.cos(a) - u * math.sin(a); q = P * r; odd = 1 + 0.03 * np.cos(np.arctan2(q[:, 2], q[:, 0]) * 2 + a)
        p = at + q[:, :1] * odd[:, None] * u + q[:, 1:2] * way + q[:, 2:3] * odd[:, None] * v; F = F if np.dot(np.cross(u, way), v) > 0 else F[:, ::-1]; F = F if np.dot(np.cross(u, way), v) < 0 else F
        e = p[F[:40]]; w = np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]); F = F if ((e.mean(1) - at) * w).sum() > 0 else F[:, ::-1]; tone = tones[0] if g.random() < 0.88 else tones[1]; b.raw(p, F, tone * g.uniform(0.72, 1.12) * (0.42 + 0.62 * relief)[:, None], METAL); done += 1
    print("Münzen", done, flush=True); return high


def case(b):
    """Kasten und offener Deckel, noch leer"""
    up, X, Z = V(0, 1, 0), 0.250, 0.170; nail = lambda at, way, s=0.0062: b.many(NAIL, np.atleast_2d(at), np.broadcast_to(way, (len(np.atleast_2d(at)), 3)), np.full(len(np.atleast_2d(at)), s), rnd.uniform(0, 6, len(np.atleast_2d(at))), IRON * rnd.uniform(0.7, 1.3, (len(np.atleast_2d(at)), 1)))
    # Kasten: je drei Bohlen, die Stirnseiten zwischen den langen, Füße aus Leisten
    for y, h in ((0.052, 0.0375), (0.129, 0.0375), (0.204, 0.0345)):
        for s in (-1, 1): b.oak((rnd.uniform(-0.002, 0.002), y, s * (Z - 0.010)), (X, h, 0.0100), ALONG, (0, 0, rnd.uniform(-0.004, 0.004))); b.oak((s * (X - 0.011), y, 0), (0.0100, h, Z - 0.0205), ACROSS)
    b.oak((0, 0.020, 0), (X - 0.02, 0.008, Z - 0.02), ALONG, tone=0.6); [b.oak((s * 0.185, 0.0075, 0), (0.022, 0.0085, Z + 0.006), ACROSS, tone=0.8) for s in (-1, 1)]
    for x in (-0.185, 0.0, 0.185):   # Eisenbänder vorn und hinten, mit Nägeln, vom Rost krumm
        for s in (-1, 1): y = np.linspace(0.012, 0.236, 16); b.bar(np.stack([x + 0.0012 * fbm(np.stack([y * 20, y * 0 + x, y * 0 + s], 1), 2, 3), y, s * (Z + 0.0022 + 0.0012 * fbm(np.stack([y * 26, y * 0 + s, y * 0 + x], 1), 2, 6))], 1), [0, 0, s], 0.036, 0.0040, IRON, 0); nail([(x + e, y_, s * (Z + 0.0040)) for y_ in (0.032, 0.090, 0.150, 0.212) for e in (-0.010, 0.010)], [0, 0, s])
    for s in (-1, 1):   # Eckwinkel, Kantenband oben, Griff an der Seite
        for y in (0.040, 0.222):
            b.bar(np.array([(s * (X + 0.0018), y, z) for z in np.linspace(-Z - 0.002, Z + 0.002, 9)]), [s, 0, 0], 0.026, 0.0036, IRON, 0); nail([(s * (X + 0.0034), y, z) for z in (-0.150, -0.075, 0, 0.075, 0.150)], [s, 0, 0], 0.0058)
            for t in (-1, 1): b.bar(np.array([(s * x_, y, t * (Z + 0.0020)) for x_ in np.linspace(X + 0.002, X - 0.060, 5)]), [0, 0, t], 0.026, 0.0036, IRON, 0); nail([(s * (X - 0.045), y, t * (Z + 0.0036)), (s * (X - 0.018), y, t * (Z + 0.0036))], [0, 0, t], 0.0058)
        for z in (-0.045, 0.045): b.turn((s * (X + 0.001), 0.138, z), (s * (X + 0.022), 0.138, z), [(0, 0), (0.016, 0), (0.016, 0.16), (0.0085, 0.24), (0.0085, 0.90), (0.006, 1), (0, 1)], IRON, 18, 0.0005)
        t = np.linspace(0, math.pi, 22); b.put(tri(tube(np.stack([s * (X + 0.013 + 0.008 * np.sin(t)), 0.138 - 0.043 * np.sin(t), 0.045 * np.cos(t)], 1), np.full(22, 0.0058), 10)), IRON, 0.0006, 0)
    # Schloss: Blech mit Schlüsselloch, Überfall am Deckel
    b.put(block((0, 0.196, Z + 0.0055), (0.031, 0.034, 0.0022), 0.0016), IRON * 1.25, 0.0006, 0); nail([(x, y, Z + 0.0075) for x in (-0.024, 0.024) for y in (0.169, 0.223)], [0, 0, 1], 0.0050); b.turn((0, 0.196, Z + 0.0072), (0, 0.196, Z + 0.0088), [(0, 0), (0.0125, 0), (0.0120, 1), (0.0066, 1), (0.0064, 0.2), (0, 0.2)], IRON * 1.5, 22); b.put(block((0, 0.184, Z + 0.0080), (0.0022, 0.010, 0.0005), 0.0002), IRON * 0.1, 0, 0)
    # Deckel: Dauben im Halbkreis, Stirnbretter, drei Bänder außen; innen glatt, nur der Holzrücken
    start = len(b.done); n, R = 9, Z; w = math.pi / n
    for i in range(n): a = w * (i + 0.5); r = R - 0.0070; b.oak((rnd.uniform(-0.002, 0.002), r * math.sin(a), -r * math.cos(a)), (X, r * math.tan(w / 2) * 0.985, 0.0068), ALONG, (a, 0, 0))
    for s in (-1, 1):   # Stirnbrett: zwei Bretter, rund ausgesägt
        for low, high in ((0.002, 0.0745), (0.0765, 0.153)):
            y = np.linspace(low, high, 12); half = np.sqrt(np.maximum((R - 0.0145) ** 2 - y ** 2, 0.0002)); k = np.linspace(-1, 1, 30); Y, K = np.repeat(y, 30), np.tile(k, 12); zz = K * np.repeat(half, 30); sides = []
            for e in (-0.0085, 0.0085): sides.append(np.stack([s * (X - 0.016) + e + 0.0010 * fbm(np.stack([Y * 70, zz * 5, Y * 0 + e], 1), 3, 4), Y, zz], 1))
            P = np.concatenate(sides); i, j = np.arange(11)[:, None] * 30, np.arange(29)[None]; f = np.concatenate([np.stack([(i + j).ravel(), (i + j + 1).ravel(), (i + 31 + j).ravel()], 1), np.stack([(i + j).ravel(), (i + 31 + j).ravel(), (i + 30 + j).ravel()], 1)]); rim = [i for i in range(30)] + [30 * i + 29 for i in range(1, 12)] + [330 + i for i in range(28, -1, -1)] + [30 * i for i in range(10, 0, -1)]; m = 360; side = [(rim[q], rim[(q + 1) % len(rim)], rim[(q + 1) % len(rim)] + m) for q in range(len(rim))] + [(rim[q], rim[(q + 1) % len(rim)] + m, rim[q] + m) for q in range(len(rim))]; F = np.concatenate([f, f[:, ::-1] + m, np.array(side)]); e = P[F]; ww = np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]); cen = P.mean(0)
            good = lambda q: q if ((P[q].mean(1) - cen) * np.cross(P[q[:, 1]] - P[q[:, 0]], P[q[:, 2]] - P[q[:, 0]])).sum() > 0 else q[:, ::-1]; F = np.concatenate([good(f), good(f + m), good(np.array(side))]); c = OAK * rnd.uniform(0.75, 1.0) * (0.75 + 0.6 * np.clip(fbm(P * [70, 70, 5] + low, 3, 3) + 0.4, 0, 1))[:, None]; b.raw(P, F, c, ACROSS)
    for x in (-0.185, 0.0, 0.185): t = np.linspace(-0.02, math.pi + 0.02, 40); r = R + 0.0024 + 0.0010 * fbm(np.stack([t * 4, t * 0 + x * 9, t * 0], 1), 2, 6); b.bar(np.stack([np.full(40, x), r * np.sin(t), -r * np.cos(t)], 1), np.stack([t * 0, np.sin(t), -np.cos(t)], 1), 0.036, 0.0040, IRON, 0); t = np.arange(9) * w + w / 2; nail(np.stack([np.concatenate([np.full(9, x - 0.010), np.full(9, x + 0.010)]), np.tile((R + 0.0044) * np.sin(t), 2), np.tile(-(R + 0.0044) * np.cos(t), 2)], 1), np.tile(np.stack([t * 0, np.sin(t), -np.cos(t)], 1), (2, 1)))
    for s in (-1, 1): b.bar(np.array([(x_, 0.010, s * (R + 0.0032)) for x_ in np.linspace(-X - 0.002, X + 0.002, 14)]), [0, 0, s], 0.022, 0.0034, IRON, 0)
    for s in (-1, 1): t = np.linspace(0.04, math.pi - 0.04, 30); b.bar(np.stack([np.full(30, s * (X + 0.0015)), (R - 0.011) * np.sin(t), -(R - 0.011) * np.cos(t)], 1), [s, 0, 0], 0.020, 0.0034, IRON, 0); t = np.linspace(0.2, math.pi - 0.2, 7); nail(np.stack([np.full(7, s * (X + 0.0030)), (R - 0.011) * np.sin(t), -(R - 0.011) * np.cos(t)], 1), [s, 0, 0], 0.0056)
    b.bar(np.array([(0, 0.030, R + 0.006), (0, 0.006, R + 0.007), (0, -0.028, R + 0.009), (0, -0.044, R + 0.012)]), [0, 0, 1], 0.024, 0.0040, IRON * 1.2, 0)
    c, s = math.cos(-0.95), math.sin(-0.95); turn = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); b.lift(start, lambda p: (p + [0, 0, Z]) @ turn.T + [0, 0.246, -Z - 0.004])
    for x in (-0.185, 0.185): b.rod((x - 0.022, 0.243, -Z - 0.007), (x + 0.022, 0.243, -Z - 0.007), 0.0078, IRON * 0.9, sides=14)


def bed(b, level, heap):
    """Der dunkle Kern unter den Münzen. Gibt Halbmaße, gewünschte Kuppe und Kern zurück"""
    X, Z = 0.250, 0.170
    # Inhalt: dunkler Kern weit unten, darauf die geschütteten Münzen, ein paar Perlen und ein Becher
    ix, iz = X - 0.0225, Z - 0.0215; crown = lambda x, z: level + heap * np.exp(-(x / 0.13) ** 2 - ((z + 0.02) / 0.095) ** 2) - 0.010 * np.clip(np.abs(x) / ix, 0, 1) ** 6; core = lambda x, z: crown(x, z) - 0.030
    n = 40; g1, g2 = np.linspace(-ix, ix, n), np.linspace(-iz, iz, n); A, B = np.meshgrid(g1, g2, indexing="ij"); P = np.stack([A.ravel(), core(A, B).ravel() - 0.004, B.ravel()], 1); i, k = np.arange(n - 1)[:, None] * n, np.arange(n - 1)[None]; b.raw(P, np.concatenate([np.stack([(i + k).ravel(), (i + k + 1).ravel(), (i + n + k + 1).ravel()], 1), np.stack([(i + k).ravel(), (i + n + k + 1).ravel(), (i + n + k).ravel()], 1)]), np.repeat(GOLD[None] * 0.12, n * n, 0), METAL)
    return ix, iz, crown, core


def make_chest():
    b = Chest(); case(b); ix, iz, crown, core = bed(b, 0.222, 0.066); up, X, Z = V(0, 1, 0), 0.250, 0.170; q = NAIL
    # Der Becher steckt schräg im Haufen
    first = len(b.done); b.put(lathe([(0, 0.002), (0.030, 0.002), (0.031, 0.006), (0.020, 0.012), (0.0075, 0.020), (0.0065, 0.030), (0.0110, 0.036), (0.0065, 0.042), (0.0070, 0.050), (0.020, 0.058), (0.030, 0.072), (0.034, 0.092), (0.0355, 0.108), (0.0370, 0.110), (0.0340, 0.109), (0.0325, 0.092), (0.028, 0.074), (0.016, 0.062), (0, 0.060)], 54), GOLD * 0.75, 0.0006, METAL); t = np.arange(6) * TAU / 6; b.many((q[0] * [1, 0.8, 1], q[1]), np.stack([np.cos(t) * 0.0335, t * 0 + 0.090, np.sin(t) * 0.0335], 1), np.stack([np.cos(t), t * 0, np.sin(t)], 1), np.full(6, 0.0075), t, np.stack([paint("#7a1420"), paint("#12604a"), paint("#1c3a7a")] * 2)); b.done[-1][3][:] = SMOOTH
    k1, k2 = 0.95, 0.5; T = np.array([[math.cos(k1), -math.sin(k1), 0], [math.sin(k1), math.cos(k1), 0], [0, 0, 1]]); Y = np.array([[math.cos(k2), 0, math.sin(k2)], [0, 1, 0], [-math.sin(k2), 0, math.cos(k2)]]); cup = V(0.135, 0.226, 0.045); b.lift(first, lambda p: p @ T.T @ Y.T + cup)
    high = pour(b, 430, ix, iz, core, (GOLD, SILVER), 0.0205, 3, crown); top = lambda x, z: high[int(np.clip((x + ix) / 0.0025, 0, high.shape[0] - 1)), int(np.clip((z + iz) / 0.0025, 0, high.shape[1] - 1))]
    # Perlenkette: liegt auf den Münzen und hängt vorn über den Rand
    line = curve([(-0.150, 0, -0.060), (-0.075, 0, 0.010), (-0.120, 0, 0.075), (-0.060, 0, 0.110), (-0.020, 0, 0.040), (0.030, 0, 0.060), (0.040, 0, 0.125), (0.042, 0, 0.158), (0.046, 0, 0.184), (0.050, 0, 0.187)], 400); long = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]); at = []
    s_ = 0.0
    while s_ < long[-1]:
        i = int(np.searchsorted(long, s_)); x, _, z = line[min(i, 399)]; y = max(top(x, z), 0.2435 * (z > 0.140)) + 0.0072; at.append((x, y, z)); s_ += 0.0146
    at = np.array(at); y = at[:, 1].copy(); inside = at[:, 2] < 0.150; y[inside] = np.maximum(y[inside], np.convolve(np.pad(y, 2, "edge"), np.ones(5) / 5, "valid")[inside]); at[:, 1] = y; drop = [(0.052, 0.236 - 0.0146 * k + 0.0008 * k, 0.1845) for k in range(6)]; at = np.concatenate([at[at[:, 2] < 0.184], np.array([(0.048, 0.250, 0.180)]), np.array(drop)]); a = np.linspace(0, math.pi, 13); ball_ = lathe([(math.sin(v), -math.cos(v)) for v in a], 18); size = rnd.uniform(0.0064, 0.0076, len(at)); b.many((np.asarray(ball_.p), np.asarray(tri(ball_).f)), at, np.repeat(up[None], len(at), 0), size, rnd.uniform(0, 6, len(at)), PEARL * rnd.uniform(0.82, 1.05, (len(at), 1))); b.done[-1][3][:] = SMOOTH
    # Ein paar Münzen sind danebengefallen
    pour(b, 9, 0.10, 0.035, lambda x, z: x * 0.0, (GOLD, SILVER), 0.0205, 8, lambda x, z: 0.004); b.lift(len(b.done) - 9, lambda p: p + [0.05, 0.002, Z + 0.050])
    b.store("chest", 0.10, 64)


if __name__ == "__main__": make_chest()
