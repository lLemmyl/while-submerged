"""Der Lagerplatz für die Stufe „Ultra Ultra“: alle zwölf Behälter aus web/js/traces.js mit ihrem Inhalt neu gebaut. Plätze, Reihenfolge und Drehpunkte wie dort.
blender -b -P richpack/stores.py -- FEINE_FORMEN ZIEL [nodule ore crystal …]     FEINE_FORMEN: Ordner mit dem ganzen Netz aus polish.py, daraus bleiben die Geräte"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import diver as d
ONLY, d.JOBS = d.JOBS, ["nothing"]
import marks as k  # noqa: E402
import workshop as w  # noqa: E402
from diver import TAU, block, curve, hose, lathe, many, net, egg, paint, tri  # noqa: E402
from forms import Mesh, cells, fbm, normals, shade, smooth, tube  # noqa: E402
from marks import Old, aged  # noqa: E402

V = np.array
STEEL, GLASS = "54153_73099_-262_-31_-396_300_32_198", "444_528_-50_-25_-229_266_-4_-37"
ITEMS = ["nodule", "ore", "crystal", "data", "relic", "pearl", "coin", "alloy", "glass", "circuit", "engine", "module"]
YAW = [-0.03833, -0.0286, 0.00081, 0.00283, 0.00228, -0.00179, 0.05031, 0.02695, -0.01716, 0.00004, 0.02154, 0.03701]; TURN = {"data": -0.35, "circuit": 0.5}
UPRIGHT, ACROSS, WOOD, STONE, METAL, CLAY, SMOOTH, SAND = 0.3, 0.1, 0.2, 0.4, 0.6, 0.8, 1.0, 0.5   # Stoff einer Stelle, siehe traces.js
IRON, DARK, ORANGE, BRASS, OAK, PINE, GOLD, BLUE, CREAM, YELLOW = map(paint, ("#8d999d", "#2a353b", "#b8601f", "#a5763a", "#6d5136", "#8a6c4a", "#d9a53a", "#2f6b82", "#cfc6b0", "#c39a2a"))
rnd = np.random.default_rng(4)
old = lambda c, rust=0.6, size=3.0: aged(c, 0.22, rust, size)
lerp = lambda a, b, t: np.asarray(a, float) + (np.asarray(b, float) - np.asarray(a, float)) * np.asarray(t)[..., None]


class Store(Old):
    """Teile mit Stoff (mat) und Reihenfolge: 0 steht immer da, ab 1 kommt es nach und nach dazu"""
    def __init__(self): super().__init__(); self.tags, self.order, self.mat, self.glow, self.sheet, self.most = [], 0, 0.0, 0.0, False, None

    def add(self, mesh, tone, cut=None, most=0.045, dent=0.0, rough=5.0, mat=None):
        n = len(self.done); super().add(mesh, tone, cut, most, dent, rough)
        if len(self.done) > n: self.tags.append((self.order, self.mat if mat is None else mat, self.glow, self.sheet, self.most))


def ico(n=40, m=28):
    """Kugel als Netz mit geschlossenen Polen"""
    t = np.linspace(0, math.pi, m); a = np.arange(n) * TAU / n; T, A = np.meshgrid(t[1:-1], a, indexing="ij"); p = np.concatenate([[[0, 1, 0]], np.stack([np.sin(T) * np.cos(A), np.cos(T), np.sin(T) * np.sin(A)], -1).reshape(-1, 3), [[0, -1, 0]]]); f = [(0, 1 + (j + 1) % n, 1 + j) for j in range(n)]
    for i in range(m - 3): f += [q for j in range(n) for q in ((1 + i * n + j, 1 + i * n + (j + 1) % n, 1 + (i + 1) * n + j), (1 + i * n + (j + 1) % n, 1 + (i + 1) * n + (j + 1) % n, 1 + (i + 1) * n + j))]
    e = len(p) - 1; f += [(e, 1 + (m - 3) * n + j, 1 + (m - 3) * n + (j + 1) % n) for j in range(n)]; return p, V(f)


def spun(seed):
    g = np.random.default_rng(seed); q, r = np.linalg.qr(g.normal(size=(3, 3))); return q * np.sign(np.linalg.det(q))


def lump(b, at, r, seed):
    """Manganknolle: traubig, dunkel, mit Goldflecken wie auf dem Feld"""
    u, f = ico(56, 38); s = u * 1.0 + seed * 3.1; big, _, m1 = cells(s * 2.7, 3, 0.9); small, _, m2 = cells(s * 6.8, 9, 0.9); h = 0.80 + 0.22 * fbm(s * 1.0, 3, 4) + 0.26 * np.sqrt(np.clip(1 - (big / 0.86) ** 2, 0, 1)) + 0.075 * np.sqrt(np.clip(1 - (small / 0.75) ** 2, 0, 1)) * (0.5 + m2); p = u * h[:, None] * [1.05, 0.90, 1.0]
    c = lerp(paint("#2f261f"), paint("#6b5a48"), smooth(fbm(s * 2.2, 4, 7), -0.15, 0.30)); c = lerp(c, paint("#94866c"), smooth(u[:, 1], 0.2, 1.0) * 0.45); c = c * (0.55 + 0.6 * smooth(big, 0.75, 0.2))[:, None] * 0.55; gold = smooth(fbm(s * 4.6, 3, 5), 0.20, 0.24) * smooth(small, 0.55, 0.35); c = lerp(c, paint("#c99a3c"), gold * 0.9)
    b.add(Mesh(p @ spun(seed).T * r * 0.94 + at, f if np.linalg.det(spun(seed)) > 0 else f[:, ::-1]), lambda q, n: c, None, 9, mat=STONE)


def rock(b, at, r, seed, tones):
    """Erzbrocken: gebrochene Flächen mit stumpfen Kanten, Adern"""
    g = np.random.default_rng(seed); u, f = ico(64, 42); n = g.normal(size=(22, 3)); n = np.concatenate([n / np.linalg.norm(n, axis=1)[:, None], spun(seed + 90), -spun(seed + 90)]); far = g.uniform(0.70, 1.0, 28); q = np.maximum(u @ n.T, 0.05) / far; h = np.minimum((q ** 26).sum(1) ** (-1 / 26), 1.12); p = u * h[:, None]; rough = fbm(p * 3.2 + seed, 4, 3); fine = fbm(p * 11 + seed, 3, 5); p = p * (1 + 0.12 * rough + 0.09 * fine)[:, None]
    c = lerp(tones[0], tones[1], smooth(rough, -0.15, 0.2)) * (0.75 + 0.7 * np.clip(fine + 0.35, 0, 1))[:, None]; vein = smooth(np.abs(fbm(p * 2.3 + 9 + seed, 3, 8)), 0.045, 0.015); c = lerp(c, paint("#b9b3a6"), vein * 0.75); c = lerp(c, paint("#8a7d66"), smooth((p @ spun(seed).T)[:, 1], 0.45, 0.9) * 0.35); b.add(Mesh(p @ spun(seed).T * r * 1.12 + at, f), lambda q, n: c, None, 9, mat=STONE)


def plank(b, at, half, tone, turn=(0, 0, 0), nails=(), soft=0.0035):
    b.add(block(at, half, soft, turn), lambda p, n, s=rnd.random() * 50: tone * (0.80 + 0.35 * rnd.random()) * (0.85 + 0.55 * np.clip(fbm((p + s) * [5, 70, 70] if half[0] >= half[2] else (p + s) * [70, 70, 5], 4, 2) + 0.4, 0, 1))[:, None], None, 0.03, 0.0012, 14.0, mat=WOOD if half[0] >= half[2] else ACROSS)
    for q in nails: b.add(lathe([(0, 0), (0.0060, 0), (0.0052, 0.0022), (0, 0.0030)], 10, q, "y"), old(DARK * 1.4), None, 9)


def base(b):
    """Bodenplatte aus Riffelblech mit abgenutztem gelbem Rand und Schrauben"""
    b.add(block((0, 0.020, 0), (0.362, 0.020, 0.362), 0.004), old(paint("#5a666b"), 0.75, 2.2), None, 0.03)
    for i in range(14):
        for j in range(14): x, z = (i - 6.5) * 0.046, (j - 6.5) * 0.046; s = 1 if (i + j) % 2 else -1; a = s * 0.785; c, q = math.cos(a), math.sin(a); m = V([[-0.016, 0, 0], [0, 0, -0.0052], [0.016, 0, 0], [0, 0, 0.0052], [-0.009, 0.0030, 0], [0.009, 0.0030, 0]]); m = m @ V([[c, 0, q], [0, 1, 0], [-q, 0, c]]).T + [x, 0.0400, z]; b.add(Mesh(m, V([(0, 3, 4), (3, 5, 4), (3, 2, 5), (2, 1, 5), (1, 4, 5), (1, 0, 4)])), old(paint("#7b878b"), 0.55, 2.2), None, 9)
    for s in (-1, 1):
        for q, h in (((0, 0.0225, s * 0.355), (0.374, 0.0245, 0.011)), ((s * 0.355, 0.0225, 0), (0.011, 0.0245, 0.374))): b.add(block(q, h, 0.003), lambda p, n: old(YELLOW * 0.8, 0.9, 3.0)(p, n) * np.where((((p[:, 0] + p[:, 2]) * 11) % 1 < 0.5)[:, None], 1.0, 0.13), None, 0.012)
        for q in (-1, 1): b.add(lathe([(0, 0.047), (0.022, 0.047), (0.022, 0.050), (0, 0.050)], 24, (s * 0.325, -0.004, q * 0.325), "y"), old(IRON), None, 9, mat=METAL); b.add(lathe([(0, 0.046), (0.0145, 0.046), (0.0145, 0.056), (0.0120, 0.0585), (0, 0.0585)], 6, (s * 0.325, -0.002, q * 0.325), "y"), old(IRON * 0.8), None, 9, mat=METAL)


def pallet(b):
    for x in (-0.25, 0, 0.25): plank(b, (x, 0.052, 0), (0.030, 0.008, 0.285), PINE * 0.75); [plank(b, (x, 0.076, z), (0.033, 0.018, 0.042), PINE * 0.6) for z in (-0.235, 0, 0.235)]
    for i in range(6): z = -0.245 + i * 0.098; plank(b, (rnd.uniform(-0.004, 0.004), 0.106 + 0.0015 * (i % 2), z), (0.300, 0.0095, 0.038), PINE * (0.9 + 0.2 * (i % 2)), (0, rnd.uniform(-0.012, 0.012), 0), [(x + q, 0.1155 + 0.0015 * (i % 2), z + 0.5 * q) for x in (-0.25, 0, 0.25) for q in (-0.012, 0.012)])


def edge(b, points, r, tone, **more): b.add(hose(points, r, max(24, len(points) * 9) if len(points) > 2 else 5, 0, 10), tone, None, 9, **more)


def make_nodule(b):
    h, x0 = 0.42, 0.270; rust = old(ORANGE, 0.8)
    for sx in (-1, 1):
        for sz in (-1, 1): b.rod((sx * x0, 0.042, sz * x0), (sx * x0, h, sz * x0), 0.0125, rust, 14); b.add(lathe([(0, 0), (0.030, 0), (0.030, 0.006), (0.018, 0.012), (0, 0.012)], 18, (sx * x0, 0.040, sz * x0), "y"), rust, None, 9); b.add(lathe([(0, 0), (0.0165, 0), (0.0165, 0.010), (0.010, 0.017), (0, 0.018)], 16, (sx * x0, h - 0.004, sz * x0), "y"), rust, None, 9)
    for s in (-1, 1):
        for y, r in ((h, 0.0120), (0.060, 0.0085)): b.rod((-x0, y, s * x0), (x0, y, s * x0), r, rust, 12); b.rod((s * x0, y, -x0), (s * x0, y, x0), r, rust, 12)
        for i in range(15):   # Drahtgeflecht, hier und da verbogen
            q = -x0 + (i + 1) * x0 * 2 / 16; g = lambda t, a: 0.004 * math.sin(a * 7 + t * 5) + 0.010 * math.exp(-((a - 0.08 * s) / 0.06) ** 2 - ((t - 0.25) / 0.09) ** 2); ys = np.linspace(0.060, h, 14); W = old(IRON, 0.75)
            b.add(tube(V([(q, y, s * (x0 + 0.0022 * (-1) ** (i + n) + g(y, q))) for n, y in enumerate(ys)]), np.full(14, 0.0026), 5), W, None, 9); b.add(tube(V([(s * (x0 + 0.0022 * (-1) ** (i + n) + g(y, q)), y, q) for n, y in enumerate(ys)]), np.full(14, 0.0026), 5), W, None, 9)
        for i in range(11): y = 0.060 + (i + 1) * (h - 0.060) / 12; q = np.linspace(-x0, x0, 17); b.add(tube(V([(a, y, s * (x0 + 0.0022 * (-1) ** (i + n + 1) + g(y, a))) for n, a in enumerate(q)]), np.full(17, 0.0026), 5), W, None, 9); b.add(tube(V([(s * (x0 + 0.0022 * (-1) ** (i + n + 1) + g(y, a)), y, a) for n, a in enumerate(q)]), np.full(17, 0.0026), 5), W, None, 9)
        edge(b, [(-0.075, h + 0.006, s * x0), (-0.070, h + 0.050, s * (x0 + 0.004)), (0, h + 0.066, s * (x0 + 0.006)), (0.070, h + 0.050, s * (x0 + 0.004)), (0.075, h + 0.006, s * x0)], 0.0085, old(DARK * 1.5))
    b.most = 2300
    for i in range(40): layer, j = divmod(i, 9); b.order = i + 1; x, z = ((j % 3 - 1) * 0.158, (j // 3 - 1) * 0.158) if layer < 4 else ((j % 2 - 0.5) * 0.16, (j // 2 - 0.5) * 0.16); lump(b, V([x + rnd.uniform(-0.014, 0.014), 0.122 + layer * 0.099, z + rnd.uniform(-0.014, 0.014)]), 0.080 + 0.010 * rnd.random(), i % 7 + 1)


def make_ore(b):
    """Lore: Kasten aus genieteten Blechen auf vier Spurkranzrädern"""
    rust, dark = old(paint("#5e6d73"), 0.9, 2.4), old(DARK * 1.5, 0.8); lo, hi, y0, y1 = 0.185, 0.290, 0.165, 0.470
    for q in range(4):
        c, s = [(1, 0), (0, 1), (-1, 0), (0, -1)][q]; turn = lambda p, c=c, s=s: V([[x * c - z * s, y, x * s + z * c] for x, y, z in p]); at = lambda t, a, out=0.0: (lambda half: (a * half, y0 + (y1 - y0) * t, half + out))(lo + (hi - lo) * t)
        for out, way in ((0.0, 1), (-0.007, -1)): T, A = np.meshgrid(np.linspace(0, 1, 26), np.linspace(-1, 1, 40), indexing="ij"); dent = 0.004 * fbm(np.stack([A.ravel() * 2, T.ravel() * 2, 0 * A.ravel() + q], 1), 3, 5) * 3 * (1 - np.abs(A.ravel()) ** 6); P = turn([at(t, a, out + e) for t, a, e in zip(T.ravel(), A.ravel(), dent)]); f = V([(i * 40 + j, i * 40 + j + 1, i * 40 + 41 + j, i * 40 + 40 + j) for i in range(25) for j in range(39)]); f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); g = np.cross(P[f[0, 1]] - P[f[0, 0]], P[f[0, 2]] - P[f[0, 0]]) @ turn([(0, 0, 1)])[0] * way; b.add(Mesh(P, f if g > 0 else f[:, ::-1]), rust if way > 0 else dark, None, 9)
        for a in (-0.42, 0.42): m = turn([at(0.02, a, 0.006), at(0.97, a, 0.006)]); b.beam(m[0], m[1], 0.022, 0.005, dark, tuple(turn([(0, 0, 1)])[0]))
        for t in (0.07, 0.93): [b.turn(turn([at(t, a, 0.0)])[0], turn([at(t, a, 0.006)])[0], [(0, 0), (0.0075, 0), (0.0062, 0.7), (0, 1)], rust, 9) for a in np.linspace(-0.92, 0.92, 13)]
        e = turn([at(1, -1), at(1, 1)]); b.rod(e[0], e[1], 0.0115, old(ORANGE, 0.85), 12); e = turn([at(0, -1, 0.002), at(1, -1, 0.002)]); b.rod(e[0], e[1], 0.0075, rust, 8)
    b.add(block((0, 0.166, 0), (0.19, 0.006, 0.19), 0.002), dark, None, 0.04)
    for x in (-0.12, 0.12): b.add(block((x, 0.145, 0), (0.016, 0.018, 0.225), 0.003), dark, None, 0.04)
    for z in (-0.17, 0.17):
        b.add(block((0, 0.049, z), (0.345, 0.004, 0.022), 0.002), old(IRON * 0.6, 0.9), None, 0.04); b.add(block((0, 0.056, z), (0.345, 0.006, 0.004), 0.001), old(IRON * 0.6, 0.9), None, 0.04); b.add(block((0, 0.065, z), (0.345, 0.0045, 0.011), 0.003), old(IRON, 0.4), None, 0.04, mat=METAL)
        for x in (-0.16, 0.16): s = 1 if z > 0 else -1; b.turn((x, 0.120, z - s * 0.020), (x, 0.120, z + s * 0.018), [(0, 0.25), (0.012, 0.25), (0.020, 0.30), (0.042, 0.40), (0.048, 0.10), (0.062, 0.0), (0.064, 0.24), (0.0515, 0.30), (0.0495, 0.98), (0.042, 1.0), (0.038, 0.62), (0.020, 0.55), (0.018, 1.10), (0, 1.12)], dark, 44); [b.turn((x + 0.030 * math.cos(t), 0.120 + 0.030 * math.sin(t), z + s * 0.0002), (x + 0.030 * math.cos(t), 0.120 + 0.030 * math.sin(t), z + s * 0.007), [(0, 0), (0.0045, 0), (0.0035, 1), (0, 1)], old(BRASS), 8) for t in np.arange(6) * TAU / 6]
    for x in (-0.16, 0.16): b.rod((x, 0.120, -0.19), (x, 0.120, 0.19), 0.010, dark, 12); [b.add(block((x, 0.128, s * 0.135), (0.020, 0.020, 0.014), 0.004), dark, None, 9) for s in (-1, 1)]
    for s in (-1, 1): edge(b, [(s * 0.225, 0.150, 0), (s * 0.268, 0.150, 0), (s * 0.292, 0.142, 0), (s * 0.292, 0.122, 0), (s * 0.272, 0.118, 0)], 0.0085, dark)
    tones = [(paint("#6b2f16"), paint("#a5562a")), (paint("#7a3f1c"), paint("#b87838")), (paint("#37322f"), paint("#6a5c52")), (paint("#4c3326"), paint("#8a5a3c"))]; b.most = 2600
    for i in range(34): layer, j = divmod(i, 9); half = 0.110 + 0.024 * layer; b.order = i + 1; x, z = ((j % 3 - 1) * half, (j // 3 - 1) * half) if layer < 3 else (0.14 * math.cos(j * 1.047) * (j > 0), 0.14 * math.sin(j * 1.047) * (j > 0)); rock(b, V([x + rnd.uniform(-0.012, 0.012), 0.225 + layer * 0.083 + (0.04 if layer == 3 and j == 0 else 0), z + rnd.uniform(-0.012, 0.012)]), 0.060 + 0.006 * layer + 0.010 * rnd.random(), i + 11, tones[i % 4])


def make_crystal(b):
    blue, trim = old(BLUE, 0.75, 2.4), old(ORANGE, 0.8)
    for s in (-1, 1):
        b.add(block((0, 0.135, s * 0.294), (0.300, 0.092, 0.006), 0.003), blue, None, 0.035, 0.0015); b.add(block((s * 0.294, 0.135, 0), (0.006, 0.092, 0.294), 0.003), blue, None, 0.035, 0.0015)
        for q in (-0.2, 0, 0.2): b.add(block((q, 0.135, s * 0.302), (0.012, 0.085, 0.004), 0.003), blue, None, 9); b.add(block((s * 0.302, 0.135, q), (0.004, 0.085, 0.012), 0.003), blue, None, 9)
        for y in (0.050, 0.226): b.add(block((0, y, s * 0.300), (0.312, 0.012, 0.012), 0.004), trim, None, 0.04); b.add(block((s * 0.300, y, 0), (0.012, 0.012, 0.300), 0.004), trim, None, 0.04)
        for q in (-1, 1): b.add(block((q * 0.302, 0.138, s * 0.302), (0.014, 0.098, 0.014), 0.005), old(IRON * 0.8), None, 0.05); [b.add(lathe([(0, 0), (0.0055, 0), (0.0045, 0.0025), (0, 0.003)], 9, (q * 0.302, y, s * 0.3155), "z") if s > 0 else lathe([(0, 0), (0.0055, 0), (0.0045, -0.0025), (0, -0.003)], 9, (q * 0.302, y, s * 0.3155), "z"), old(IRON), None, 9) for y in (0.065, 0.135, 0.205)]
        b.add(block((0, 0.165, s * 0.310), (0.050, 0.014, 0.004), 0.003), old(IRON), None, 9); t = np.linspace(math.pi, TAU, 22); b.add(tube(np.stack([0.042 * np.cos(t), 0.165 + 0.062 * np.sin(t), np.full(22, s * 0.320)], 1), np.full(22, 0.0065), 9), old(IRON), None, 9, mat=METAL)
    foam = lambda p, n: paint("#23282a") * (0.7 + 0.9 * np.clip(fbm(p * 90, 3, 2) + 0.4, 0, 1))[:, None]; b.add(block((0, 0.205, 0), (0.288, 0.020, 0.288), 0.006), foam, None, 0.02, 0.0025, 18.0, mat=CLAY); tones = [paint(c) for c in ("#3aa6d6", "#8350d8", "#5566dc", "#9a62d2")]; b.glow, b.most = 0.30, None
    for i in range(16):
        x, z = -0.195 + (i % 4) * 0.13, -0.195 + (i // 4) * 0.13; b.order, b.glow = 0, 0.0; b.add(lathe([(0.030, -0.004), (0.046, 0.0), (0.050, 0.006), (0.040, 0.010), (0.030, 0.004)], 24, (x, 0.224, z), "y"), foam, None, 9, mat=CLAY); b.order, b.glow = i + 1, 0.30
        for j in range(4):
            h, r = ((0.27 + 0.11 * rnd.random(), 0.036 + 0.008 * rnd.random()) if j == 0 else (0.08 + 0.10 * rnd.random(), 0.014 + 0.010 * rnd.random())); a0 = rnd.random() * TAU; lean = 0.10 * rnd.random() if j == 0 else 0.30 + 0.30 * rnd.random(); way = j * 2.1 + rnd.random(); wide = rnd.uniform(0.82, 1.15, 6); A = a0 + np.arange(6) * TAU / 6 + rnd.uniform(-0.12, 0.12, 6); cut = rnd.uniform(0.80, 1.35, 6) * r * 1.35; tip = V([rnd.uniform(-0.3, 0.3) * r, h, rnd.uniform(-0.3, 0.3) * r]); P = np.concatenate([np.stack([np.cos(A) * wide * r * g, np.full(6, 0.0) if q == 0 else (h - cut) * q, np.sin(A) * wide * r * g], 1) for q, g in ((0, 0.86), (0.33, 0.95), (0.66, 1.0), (1, 1.0))] + [[tip]])
            f = [(l * 6 + e, l * 6 + (e + 1) % 6, l * 6 + 6 + (e + 1) % 6, l * 6 + 6 + e) for l in range(3) for e in range(6)] + [(18 + e, 18 + (e + 1) % 6, 24) for e in range(6)]; c, s = math.cos(lean), math.sin(lean); P = P @ V([[c, s, 0], [-s, c, 0], [0, 0, 1]]); cw, sw = math.cos(way), math.sin(way); P = P @ V([[cw, 0, sw], [0, 1, 0], [-sw, 0, cw]]); P = P + [x + (0 if j == 0 else 0.036 * cw), 0.215, z + (0 if j == 0 else 0.036 * sw)]
            m = tri(Mesh(P, f)); g = np.asarray(m.f); e = m.p[g]; o = np.einsum("ij,ij->", e.mean(1) - m.p.mean(0), np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0])); g = g if o > 0 else g[:, ::-1]; flat = Mesh(m.p[g].reshape(-1, 3), np.arange(len(g) * 3).reshape(-1, 3)); b.add(flat, lambda p, n, t=tones[i % 4], h=h: t * (0.30 + 0.85 * np.clip((p[:, 1] - 0.215) / h, 0, 1))[:, None] + 0.10 * np.clip((p[:, 1] - 0.215) / h - 0.55, 0, 1)[:, None], None, 0.06)
    b.glow = 0.0


def make_data(b):
    shell, dark = old(paint("#4a5b63"), 0.55, 2.4), old(DARK * 1.2)
    b.add(block((0, 0.365, -0.202), (0.285, 0.325, 0.006), 0.002), shell, None, 0.05); b.add(block((0, 0.056, 0), (0.300, 0.018, 0.230), 0.004), dark, None, 0.05); b.add(block((0, 0.690, 0), (0.304, 0.018, 0.234), 0.006), shell, None, 0.05, 0.001); b.add(block((0, 0.690, 0.2345), (0.303, 0.010, 0.003), 0.002), old(ORANGE), None, 0.05)
    for s in (-1, 1):
        b.add(block((s * 0.283, 0.370, 0.0), (0.012, 0.310, 0.220), 0.003), shell, None, 0.04, 0.001); b.rod((s * 0.12, 0.706, 0), (s * 0.12, 0.742, 0), 0.0075, old(IRON), 10); b.add(block((s * 0.283, 0.370, 0.222), (0.016, 0.312, 0.006), 0.003), dark, None, 0.05)
        for r in range(9): b.add(block((s * 0.2965, 0.52 + r * 0.013, -0.02), (0.0022, 0.0032, 0.085), 0.0015), dark, None, 9)   # Lüftungsschlitze
        for y in (0.10, 0.36, 0.64):
            for z in (-0.17, 0.17): b.turn((s * 0.294, y, z), (s * 0.300, y, z), [(0, 0), (0.008, 0), (0.0068, 1), (0, 1)], old(IRON), 6)
        edge(b, [(s * 0.296, 0.44, 0.08), (s * 0.325, 0.44, 0.075), (s * 0.330, 0.44, 0.0), (s * 0.325, 0.44, -0.075), (s * 0.296, 0.44, -0.08)], 0.0075, old(DARK * 1.6))
    b.rod((-0.128, 0.742, 0), (0.128, 0.742, 0), 0.0085, old(IRON), 12)
    for r in range(6): b.add(block((0, 0.079 + r * 0.118, 0.0), (0.272, 0.004, 0.205), 0.001), old(IRON * 0.7), None, 0.06)
    for x in (-0.13, 0, 0.13): b.add(block((x, 0.374, 0.004), (0.0035, 0.292, 0.196), 0.001), dark, None, 0.08)
    for i in range(20):   # Kassetten: Griffmulde, Rand, Anzeige, Schild
        x, y = -0.195 + (i % 4) * 0.13, 0.140 + (i // 4) * 0.118; b.order = i + 1; tone = old((CREAM if i % 3 == 0 else paint("#7d8b91")) * 0.85, 0.35, 4.0); b.add(block((x, y - 0.004, 0.010), (0.0575, 0.0480, 0.172), 0.006), tone, None, 0.05); b.add(block((x, y - 0.004, 0.186), (0.0560, 0.0465, 0.006), 0.005), tone, None, 9); b.add(block((x, y + 0.018, 0.1905), (0.0370, 0.0095, 0.0022), 0.0015), DARK * 0.4, None, 9, mat=SMOOTH)
        b.add(block((x - 0.012, y - 0.012, 0.1925), (0.026, 0.0095, 0.0008), 0.0004), CREAM * 0.8, None, 9, mat=CLAY); [b.add(block((x - 0.012 + rnd.uniform(-0.003, 0.003), y - 0.0085 - q * 0.0052, 0.1935), (0.018 - 0.005 * q, 0.0009, 0.0003), 0.0001), DARK * 0.5, None, 9, mat=CLAY) for q in range(2)]; edge(b, [(x - 0.030, y - 0.034, 0.192), (x - 0.028, y - 0.034, 0.210), (x, y - 0.034, 0.214), (x + 0.028, y - 0.034, 0.210), (x + 0.030, y - 0.034, 0.192)], 0.0038, old(IRON), mat=METAL); b.add(lathe([(0, 0), (0.0045, 0), (0.0035, 0.002), (0, 0.002)], 10, (x + 0.038, y - 0.014, 0.1918), "z"), BRASS, None, 9, mat=METAL)


def jar(b, rows, at, tone, lean=None, sides=190, dent=0.0012):
    """Auf der Scheibe gedreht: feine Rillen, leicht unrund"""
    q = curve([(r, h, 0) for r, h in rows], 170); m = lathe([(max(r, 0) + 0.00022 * math.sin(h * 520), h) for r, h, _ in q], sides); p = m.p * [1.012, 1, 0.99]
    if lean is not None: p = p @ lean.T
    b.add(Mesh(p + at, m.f), tone, None, 9, dent, 14.0)


def make_relic(b):
    for s in (-1, 1):
        for y in (0.075, 0.130): plank(b, (0, y, s * 0.305), (0.318, 0.026, 0.0115), OAK); plank(b, (s * 0.305, y, 0), (0.0115, 0.026, 0.294), OAK)
        plank(b, (0, 0.166, s * 0.300), (0.330, 0.010, 0.026), OAK * 1.1, nails=[(x, 0.176, s * 0.300) for x in (-0.31, 0.31, -0.1, 0.1)]); plank(b, (s * 0.300, 0.1665, 0), (0.026, 0.010, 0.274), OAK * 1.1); [plank(b, (q * 0.283, 0.100, s * 0.283), (0.016, 0.055, 0.016), OAK * 0.8) for q in (-1, 1)]
    N = 110; X, Z = np.meshgrid(np.linspace(-0.292, 0.292, N), np.linspace(-0.292, 0.292, N), indexing="ij"); P = np.stack([X.ravel(), 0 * X.ravel(), Z.ravel()], 1); H = 0.156 + 0.022 * fbm(P * 5, 4, 3) + 0.0035 * np.sin(X.ravel() * 95 + 5 * fbm(P * 7, 2, 5)) + 0.003 * fbm(P * 90, 2, 6)
    for x, z in ((-0.16, -0.15), (0.13, -0.16), (0, 0.02), (0.19, 0.12), (-0.19, 0.15), (-0.02, 0.20)): H += 0.012 * np.exp(-((np.hypot(P[:, 0] - x, P[:, 2] - z) - 0.085) / 0.028) ** 2)
    P[:, 1] = H; f = V([(i * N + j, i * N + j + 1, (i + 1) * N + j + 1, (i + 1) * N + j) for i in range(N - 1) for j in range(N - 1)]); f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); sand = lambda p, n: lerp(paint("#77654a"), paint("#a08d6a"), np.clip(fbm(p * 60, 3, 4) + 0.5, 0, 1)) * (0.8 + 0.4 * np.clip(fbm(p * 200, 2, 6) + 0.5, 0, 1))[:, None]; b.add(Mesh(P, f), sand, None, 9, mat=SAND)
    dirt = lambda c, dust=0.5: (lambda p, n: lerp(lerp(np.asarray(c, float) * (0.75 + 0.6 * np.clip(fbm(p * 30, 4, 2) + 0.4, 0, 1))[:, None], paint("#b8a985"), smooth(n[:, 1] + fbm(p * 18, 3, 5), 0.45, 1.1) * dust), np.asarray(c, float) * 0.35, smooth(fbm(p * 45 + 5, 3, 9), 0.16, 0.24) * 0.55))
    # 1: Amphore mit gemalten Bändern
    b.order, b.mat = 1, CLAY; o = V([-0.16, 0.150, -0.15]); clay = dirt(paint("#a35a36"))
    def bands(p, n): h = p[:, 1] - o[1]; a = np.arctan2(p[:, 2] - o[2], p[:, 0] - o[0]); line = np.exp(-((h - 0.235) / 0.004) ** 2) + np.exp(-((h - 0.115) / 0.004) ** 2) + np.exp(-((h - 0.250) / 0.0025) ** 2); key = (np.abs(h - 0.175) < 0.030) * (np.abs(h - 0.175 - 0.018 * np.sign(np.sin(a * 11)) * np.minimum(1, np.abs(np.sin(a * 11)) * 3)) < 0.0055); return lerp(clay(p, n), paint("#2a1c16"), np.clip(line + key, 0, 1) * smooth(fbm(p * 40, 3, 3), 0.20, 0.05) * 0.85)
    jar(b, [(0.0, 0.0), (0.030, 0.002), (0.040, 0.016), (0.072, 0.080), (0.099, 0.155), (0.096, 0.215), (0.062, 0.262), (0.033, 0.292), (0.029, 0.335), (0.040, 0.362), (0.049, 0.372), (0.046, 0.379), (0.036, 0.372), (0.026, 0.340), (0.027, 0.300)], o, bands); [edge(b, [tuple(o + [s * 0.030, 0.350, 0]), tuple(o + [s * 0.070, 0.352, 0]), tuple(o + [s * 0.092, 0.318, 0]), tuple(o + [s * 0.094, 0.270, 0]), tuple(o + [s * 0.084, 0.228, 0])], 0.0085, clay) for s in (-1, 1)]
    # 2: Kelch aus Silber und Gold
    b.order, b.mat = 2, METAL; o = V([0.13, 0.155, -0.16]); gold = dirt(GOLD * 0.9, 0.3); jar(b, [(0.0, 0.0), (0.062, 0.001), (0.066, 0.008), (0.052, 0.018), (0.020, 0.036), (0.013, 0.060), (0.023, 0.078), (0.026, 0.086), (0.022, 0.094), (0.013, 0.112), (0.020, 0.134), (0.056, 0.160), (0.073, 0.200), (0.077, 0.246), (0.079, 0.250), (0.074, 0.249), (0.068, 0.205), (0.050, 0.168), (0.0, 0.156)], o, gold); [b.add(lathe([(0, 0), (0.0085, 0), (0.0085, 0.002), (0.0055, 0.006), (0, 0.007)], 16, (0, 0, 0), "z") and Mesh(lathe([(0, 0), (0.0085, 0), (0.0085, 0.002), (0.0055, 0.006), (0, 0.007)], 16, (0, 0, 0), "z").p @ V([[math.sin(t), 0, -math.cos(t)], [0, 1, 0], [math.cos(t), 0, math.sin(t)]]) + o + [0.0745 * math.cos(t), 0.215, 0.0745 * math.sin(t)], lathe([(0, 0), (0.0085, 0), (0.0085, 0.002), (0.0055, 0.006), (0, 0.007)], 16, (0, 0, 0), "z").f), paint(["#8a1c26", "#1f5a86", "#1f6b45"][i % 3]), None, 9, mat=SMOOTH) for i, t in enumerate(np.arange(8) * TAU / 8)]
    # 3: goldene Maske, halb im Sand
    b.order = 3; lean = 0.42; c, s = math.cos(lean), math.sin(lean); back = V([[1, 0, 0], [0, c, -s], [0, s, c]]); o = V([0.0, 0.232, 0.02])
    def face(p):
        q = p.copy(); x = np.abs(q[:, 0]); q[:, 0] = x; shape = egg(p, (0, 0, 0), (0.078, 0.104, 0.050)); parts = [shape, egg(q, (0, 0.004, 0.050), (0.0105, 0.030, 0.0155)), egg(q, (0.007, -0.020, 0.054), (0.0085, 0.0070, 0.0085)), egg(q, (0.031, 0.034, 0.039), (0.025, 0.0062, 0.0105)), egg(q, (0.034, -0.016, 0.036), (0.022, 0.024, 0.013)), egg(q, (0.0, -0.070, 0.034), (0.022, 0.016, 0.014)), egg(q, (0.0, -0.0415, 0.0445), (0.0205, 0.0045, 0.0075)), egg(q, (0.0, -0.0505, 0.0440), (0.0165, 0.0050, 0.0080)), egg(q, (0.080, 0.005, 0.0), (0.012, 0.026, 0.012))]
        v = many(parts, 0.008); eye = egg(q, (0.031, 0.016, 0.0475), (0.0175, 0.0072, 0.012)); v = -d.mix(-v, eye, 0.002); v = d.mix(v, egg(q, (0.031, 0.016, 0.0395), (0.0130, 0.0052, 0.0060)), 0.001); a = np.arctan2(p[:, 1], p[:, 0]); crown = np.hypot(p[:, 0] / 0.090, (p[:, 1] - 0.0) / 0.118); v = d.mix(v, np.maximum(np.abs(crown - 1.0) * 0.09 - 0.012 - 0.0025 * np.cos(a * 30), np.abs(p[:, 2]) - 0.009), 0.003); v = np.maximum(v, -(p[:, 2] + 0.012)); return v + 0.0009 * np.cos(p[:, 1] * 620) * (p[:, 1] > 0.052) * (np.abs(crown) < 0.88)
    m = net(face, (-0.115, -0.140, -0.02), (0.115, 0.140, 0.075), 0.0019, 26000); m.f = np.asarray(m.f, int); q0 = m.p.copy(); b.add(Mesh(m.p @ back.T + o, m.f), lambda p, n: lerp(gold(p, n), paint("#1f6b5a"), (np.hypot(q0[:, 0] / 0.090, q0[:, 1] / 0.118) > 0.93) * 0.8), None, 9)
    # 4: kleiner Obelisk mit eingemeißelten Zeichen
    b.order, b.mat = 4, STONE; o = V([0.19, 0.150, 0.12]); stone = dirt(paint("#7f8580"), 0.5); c, s = math.cos(0.6), math.sin(0.6); R = V([[c, 0, s], [0, 1, 0], [-s, 0, c]]); m = block((0, 0.016, 0), (0.052, 0.016, 0.052), 0.004); b.add(Mesh(m.p @ R.T + o, m.f), stone, None, 0.012, 0.0015, 20)
    n, h = 84, 130; T, U = np.meshgrid(np.linspace(0, 1, h), np.arange(n) / n * 4, indexing="ij"); side, u = np.floor(U).astype(int) % 4, (U % 1) * 2 - 1; half = 0.036 - 0.016 * T; glyph = np.zeros_like(T)
    for y in np.arange(0.10, 0.92, 0.095):
        for q in range(4): g = np.random.default_rng(int(y * 1000) + q * 7); a, e = g.uniform(-0.4, 0.4, 3), g.uniform(-0.028, 0.028, 3); glyph += (side == q) * (np.exp(-((np.hypot((u - a[0]) * 0.12, T - y - e[0]) - 0.020) / 0.005) ** 2) + (np.abs(T - y - e[1]) < 0.0045) * (np.abs(u - a[1]) < 0.28) + (np.abs(u - a[2]) < 0.06) * (np.abs(T - y - e[2]) < 0.026))
    out = half - 0.0016 * np.clip(glyph, 0, 1) * (np.abs(u) < 0.72) - 0.003 * np.abs(u) ** 12; nx, nz = V([0, 1, 0, -1])[side], V([1, 0, -1, 0])[side]; tx, tz = nz, -nx; P = np.stack([nx * out + tx * u * half, 0.030 + 0.265 * T, nz * out + tz * u * half], -1).reshape(-1, 3); f = V([(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(h - 1) for j in range(n)]); f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); e = P[f]; g = np.einsum("ij,ij->", (e.mean(1)) * [1, 0, 1], np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0])); dark = np.clip(glyph, 0, 1).ravel(); b.add(Mesh(P @ R.T + o, f if g > 0 else f[:, ::-1]), lambda p, n: stone(p, n) * (1 - 0.70 * dark[:, None]), None, 9, mat=CLAY)
    P = V([(-0.021, 0.294, -0.021), (0.021, 0.294, -0.021), (0.021, 0.294, 0.021), (-0.021, 0.294, 0.021), (0, 0.338, 0)]); b.add(Mesh(P @ R.T + o, V([(1, 0, 4), (2, 1, 4), (3, 2, 4), (0, 3, 4)])), gold, None, 0.006, 0.0005, mat=METAL)
    # 5: Jadekrug, umgekippt
    b.order, b.mat = 5, SMOOTH; c, s = math.cos(-1.32), math.sin(-1.32); R = V([[c, -s, 0], [s, c, 0], [0, 0, 1]]); jade = lambda p, n: lerp(paint("#2f6a4a"), paint("#7fae86"), smooth(fbm(p * 26, 4, 3), -0.2, 0.3)) * (1 - 0.5 * smooth(np.abs(fbm(p * 14 + 4, 3, 8)), 0.03, 0.0))[:, None]; jar(b, [(0.0, 0.0), (0.024, 0.001), (0.028, 0.008), (0.056, 0.052), (0.072, 0.100), (0.064, 0.142), (0.036, 0.170), (0.022, 0.188), (0.021, 0.208), (0.031, 0.224), (0.027, 0.226), (0.016, 0.206), (0.018, 0.186)], V([-0.255, 0.218, 0.15]), jade, R)
    # 6: Armreif mit Steinen
    b.order, b.mat = 6, METAL; o = V([-0.01, 0.188, 0.20]); t = np.linspace(0, TAU, 90); q = np.stack([0.050 * np.cos(t), 0.012 * np.sin(t + 0.6), 0.050 * np.sin(t)], 1) + o; b.add(tube(q, 0.0085 + 0.0016 * np.cos(t * 24), 12, cap=False), gold, None, 9)
    for i in range(7): a = i * TAU / 7; c = V([0.054 * math.cos(a), 0.012 * math.sin(a + 0.6) + 0.006, 0.054 * math.sin(a)]) + o; u, f = ico(16, 11); b.add(Mesh(u * [0.0095, 0.0085, 0.0095] + c, f), paint("#8a1622") * 1.2, None, 9, mat=SMOOTH)
    b.mat = 0.0


def make_pearl(b):
    bronze, dark = old(BRASS * 0.8, 0.35, 4.0), old(DARK * 1.4); b.add(lathe([(0, 0.040), (0.218, 0.040), (0.224, 0.046), (0.222, 0.058), (0.196, 0.068), (0.190, 0.082), (0.168, 0.088), (0, 0.088)], 96), dark, None, 0.03, 0.0015); rows = curve([(0.150, 0.084, 0), (0.118, 0.096, 0), (0.062, 0.128, 0), (0.044, 0.158, 0), (0.052, 0.170, 0), (0.054, 0.178, 0), (0.044, 0.188, 0), (0.046, 0.208, 0), (0.100, 0.244, 0), (0.132, 0.250, 0), (0.0, 0.246, 0)], 70); m = lathe([(max(r, 0), h) for r, h, _ in rows], 144); a = np.arctan2(m.p[:, 2], m.p[:, 0]); r = np.hypot(m.p[:, 0], m.p[:, 2]); flute = 1 - 0.045 * np.clip(np.cos(a * 18), 0, 1) ** 2 * smooth(m.p[:, 1], 0.094, 0.112) * smooth(m.p[:, 1], 0.160, 0.140); m.p = m.p * np.stack([flute, np.ones(len(a)), flute], 1); b.add(m, bronze, None, 9, mat=METAL); b.add(lathe([(0.252, 0.462), (0.264, 0.456), (0.276, 0.460), (0.280, 0.470), (0.274, 0.480), (0.262, 0.482), (0.252, 0.476)], 120), bronze, None, 9, mat=METAL)
    for t in np.arange(3) * TAU / 3 + 0.4: edge(b, [(0.115 * math.cos(t), 0.236, 0.115 * math.sin(t)), (0.205 * math.cos(t), 0.258, 0.205 * math.sin(t)), (0.262 * math.cos(t), 0.330, 0.262 * math.sin(t)), (0.275 * math.cos(t), 0.410, 0.275 * math.sin(t)), (0.274 * math.cos(t), 0.466, 0.274 * math.sin(t))], 0.0062, bronze, mat=METAL)
    tones = [paint(c) for c in ("#e2d5c8", "#e3d4b4", "#cdc6cf", "#d9d3c6", "#d9b8aa", "#8b8a92")]; b.most = 700
    for i in range(48): layer = 0 if i < 9 else 1 if i < 26 else 2; q = i - [0, 9, 26][layer]; n = [8, 11, 14][layer]; outer = q < n; m = n if outer else [1, 6, 8][layer]; far = [0.098, 0.163, 0.200][layer] if outer else [0, 0.080, 0.108][layer]; a = q / m * TAU + layer; u, f = ico(26, 18); r = 0.027 + 0.016 * rnd.random(); s = u * r * (1 + (0.05 + 0.10 * (i % 5 == 0)) * fbm(u * 1.3 + i, 2, 3))[:, None]; b.order = i + 1; b.add(Mesh(s + [far * math.cos(a), 0.288 + layer * 0.064, far * math.sin(a)], f), lambda p, n, t=tones[i * 7 % 6]: t * (0.94 + 0.12 * np.clip(fbm(p * 30, 2, 2) + 0.5, 0, 1))[:, None], None, 9, mat=SMOOTH)


def coin(b, at, turn, seed):
    """Handgeschlagene Goldmünze: Perlrand, Kopf im Profil, abgegriffen"""
    n, m = 60, 18; R0 = 0.0385; a = np.arange(n) * TAU / n; r = np.linspace(0, 1, m); A, Q = np.meshgrid(a, r); x, z = Q * np.cos(A), Q * np.sin(A); head = np.exp(-((np.hypot((x - 0.05) / 0.30, (z + 0.08) / 0.40)) ** 4)) + 0.7 * np.exp(-((np.hypot((x + 0.02) / 0.34, (z - 0.50) / 0.18)) ** 4)); rim = np.exp(-((Q - 0.93) / 0.05) ** 2) + 0.5 * np.exp(-((Q - 0.80) / 0.04) ** 2) * (np.cos(A * 22) > 0); high = 0.0048 + 0.0016 * rim + 0.0026 * head; P = []
    for s in (1, -1): P.append(np.stack([x * R0 * (1 + 0.02 * np.cos(A * 3 + seed)), s * high, z * R0], -1).reshape(-1, 3))
    f = V([(i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n) for i in range(m - 1) for j in range(n)]); top = np.concatenate([f[:, [0, 2, 1]], f[:, [0, 3, 2]]]); e = (m - 1) * n; o = m * n; rimf = V([q for j in range(n) for q in ((e + j, e + (j + 1) % n, o + e + j), (e + (j + 1) % n, o + e + (j + 1) % n, o + e + j))]); F = np.concatenate([top, top[:, ::-1] + o, rimf]); P = np.concatenate(P); E = P[F]; ok = np.cross(E[:, 1] - E[:, 0], E[:, 2] - E[:, 0]); c = E.mean(1); g = (ok * c * [1, 60, 1]).sum(1) < 0; F[g] = F[g][:, ::-1]; relief = np.concatenate([(high - 0.0048).ravel() / 0.0018] * 2); b.add(Mesh(P @ turn.T + at, F), lambda p, n: GOLD * (0.55 + 0.5 * np.clip(relief, 0, 1) + 0.25 * fbm(p * 60, 2, 3))[:, None], None, 9, mat=METAL)


def tilt(x, z): c, s, e, f = math.cos(x), math.sin(x), math.cos(z), math.sin(z); return V([[1, 0, 0], [0, c, -s], [0, s, c]]) @ V([[e, -f, 0], [f, e, 0], [0, 0, 1]])


def make_coin(b):
    iron = old(DARK * 1.7, 0.85, 3.0)
    for s in (-1, 1):
        for y in (0.082, 0.142, 0.206): plank(b, (0, y, s * 0.170), (0.254, 0.0290, 0.0110), OAK * 0.9); plank(b, (s * 0.252, y, 0), (0.0110, 0.0290, 0.160), OAK * 0.9)
        b.add(block((0, 0.240, s * 0.170), (0.266, 0.007, 0.0145), 0.003), iron, None, 0.03, 0.001)
        for x in (-0.20, 0, 0.20): b.add(block((x, 0.142, s * 0.1835), (0.017, 0.098, 0.0028), 0.0015), iron, None, 0.02, 0.0008); [b.turn((x, y, s * 0.185), (x, y, s * 0.1905), [(0, 0), (0.0062, 0), (0.0052, 0.6), (0, 1)], iron, 10) for y in (0.058, 0.112, 0.172, 0.228)]
        for y in (0.060, 0.226): b.add(block((s * 0.2655, y, 0), (0.0026, 0.014, 0.176), 0.0015), iron, None, 0.03); [b.turn((s * 0.267, y, z), (s * 0.2725, y, z), [(0, 0), (0.0062, 0), (0.0052, 0.6), (0, 1)], iron, 10) for z in (-0.14, -0.05, 0.05, 0.14)]
        t = np.linspace(0, TAU, 40); b.add(tube(np.stack([np.full(40, s * 0.279), 0.128 + 0.036 * np.sin(t), 0.040 * np.cos(t)], 1), np.full(40, 0.0062), 9, cap=False), iron, None, 9); b.add(block((s * 0.272, 0.166, 0), (0.006, 0.008, 0.016), 0.002), iron, None, 9)
    plank(b, (0, 0.054, 0), (0.262, 0.010, 0.178), OAK * 0.7); b.add(block((0, 0.200, 0.186), (0.034, 0.038, 0.0035), 0.003), iron, None, 9); b.add(lathe([(0, 0), (0.008, 0), (0.008, 0.002), (0, 0.002)], 16, (0, 0.200, 0.1885), "z"), V([0.004, 0.004, 0.004]), None, 9); b.add(block((0, 0.186, 0.1895), (0.0028, 0.012, 0.0008), 0.0003), V([0.004, 0.004, 0.004]), None, 9)
    # Deckel: gewölbt aus acht Dauben, steht offen, hängt an zwei Scharnieren
    c, s = math.cos(-1.02), math.sin(-1.02); hinge = V([0, 0.246, -0.182]); R = V([[1, 0, 0], [0, c, -s], [0, s, c]]); b.move = lambda p: (np.asarray(p) - hinge) @ R.T + hinge
    n = 9
    for i in range(n):
        a = math.pi * (i + 0.5) / n; b.add(block((0, 0.250 + 0.150 * math.sin(a), 0.172 * -math.cos(a)), (0.254, 0.0310, 0.0095), 0.003, (a, 0, 0)), lambda p, n_, k_=0.8 + 0.3 * rnd.random(), q=rnd.random() * 40: OAK * k_ * (0.7 + 0.8 * np.clip(fbm((p + q) * [5, 70, 70], 4, 2) + 0.4, 0, 1))[:, None], None, 0.03, 0.001, 14.0, mat=WOOD)
    for e in (-1, 1): t = np.linspace(0, math.pi, 34); q = np.concatenate([[[0, 0]], np.stack([-0.172 * np.cos(t), 0.150 * np.sin(t)], 1)]); P = np.concatenate([np.stack([np.full(35, e * x), 0.250 + q[:, 1], q[:, 0]], 1) for x in (0.234, 0.250)]); f = [(0, j, j + 1) for j in range(1, 34)]; F = V([g[::-1] for g in f] + [tuple(v + 35 for v in g) for g in f]); E = P[F]; g = np.cross(E[:, 1] - E[:, 0], E[:, 2] - E[:, 0])[:, 0] * (E.mean(1)[:, 0] - e * 0.242) < 0; F[g] = F[g][:, ::-1]; b.add(Mesh(P, F), lambda p, n_: OAK * 0.75 * (0.7 + 0.8 * np.clip(fbm(p * [70, 70, 5], 4, 2) + 0.4, 0, 1))[:, None], None, 0.02, mat=WOOD)
    for x in (-0.20, 0, 0.20):
        t = np.linspace(0, math.pi, 60); O, I = np.stack([-0.190 * np.cos(t), 0.250 + 0.168 * np.sin(t)], 1), np.stack([-0.184 * np.cos(t), 0.250 + 0.162 * np.sin(t)], 1); P = np.concatenate([np.stack([np.full(60, x + e), L[:, 1], L[:, 0]], 1) for e, L in ((-0.017, O), (0.017, O), (0.017, I), (-0.017, I))]); F = V([v for j in range(59) for g in range(4) for v in ((g * 60 + j, ((g + 1) % 4) * 60 + j, g * 60 + j + 1), (((g + 1) % 4) * 60 + j, ((g + 1) % 4) * 60 + j + 1, g * 60 + j + 1))]); E = P[F]; mid = np.stack([np.full(len(F), x), E.mean(1)[:, 1], E.mean(1)[:, 2]], 1); core = np.stack([np.full(len(F), x), 0.250 + (E.mean(1)[:, 1] - 0.250) * 0.982, E.mean(1)[:, 2] * 0.982], 1); g = np.einsum("ij,ij->i", np.cross(E[:, 1] - E[:, 0], E[:, 2] - E[:, 0]), E.mean(1) - core * [1, 0, 0] - [0, 0.250, 0]) ; w_ = np.abs(E[:, :, 0] - x).mean(1) > 0.0169; b.add(Mesh(P, F), iron, None, 0.02); b.add(Mesh(P, F[:, ::-1]), iron, None, 0.02)
        for a in np.linspace(0.25, math.pi - 0.25, 6): o = V([x, 0.250 + 0.167 * math.sin(a), -0.189 * math.cos(a)]); o2 = V([x, 0.250 + 0.173 * math.sin(a), -0.195 * math.cos(a)]); b.turn(o, o2, [(0, 0), (0.0062, 0), (0.0052, 0.6), (0, 1)], iron, 10)
    for s in (-1, 1): b.add(block((0, 0.252, s * 0.178), (0.262, 0.007, 0.009), 0.003), iron, None, 0.03); 
    b.add(block((0, 0.226, 0.194), (0.012, 0.030, 0.0025), 0.002), iron, None, 9); b.move = None
    for x in (-0.20, 0.20): b.rod((x - 0.022, 0.246, -0.186), (x + 0.022, 0.246, -0.186), 0.0085, iron, 12)
    X, Z = np.meshgrid(np.linspace(-0.240, 0.240, 50), np.linspace(-0.158, 0.158, 36), indexing="ij"); P = np.stack([X.ravel(), 0.196 + 0.03 * np.exp(-(X.ravel() / 0.15) ** 2 - (Z.ravel() / 0.10) ** 2) + 0.012 * fbm(np.stack([X.ravel(), 0 * X.ravel(), Z.ravel()], 1) * 30, 3, 3), Z.ravel()], 1); f = V([(i * 36 + j, i * 36 + j + 1, i * 36 + 37 + j, i * 36 + 36 + j) for i in range(49) for j in range(35)]); f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); b.add(Mesh(P, f), lambda p, n_: paint("#4a2a1c") * (0.5 + 0.7 * np.clip(fbm(p * 50, 3, 3) + 0.4, 0, 1))[:, None], None, 9, mat=CLAY); b.most = 1900
    for i in range(40): a, q = i * 2.4, 0.0245 * math.sqrt(i) * 1.15; b.order = i + 1; coin(b, V([math.cos(a) * q * 1.35, 0.232 + 0.070 * max(0, 1 - q / 0.15) + (i % 3) * 0.007, math.sin(a) * q * 0.86]), tilt(0.55 * math.sin(i * 3), 0.55 * math.cos(i * 5)), i)
    for g in range(2):
        for i in range(6): b.order = 41 + g * 6 + i; coin(b, V([0.318 + g * 0.012 + rnd.uniform(-0.004, 0.004), 0.050 + i * 0.0118, 0.205 - g * 0.40 + rnd.uniform(-0.004, 0.004)]), tilt(rnd.uniform(-0.03, 0.03), rnd.uniform(-0.03, 0.03)), i + g * 9)


def make_alloy(b):
    pallet(b); order = 0; b.most = 2600
    for layer in range(3):
        for q in range(4 - layer):
            for j in range(2):
                order += 1; b.order = order; o = V([(q - (3 - layer) / 2) * 0.128 + rnd.uniform(-0.003, 0.003), 0.117 + layer * 0.066, (j - 0.5) * 0.272 + rnd.uniform(-0.004, 0.004)]); N, M = 40, 24; u, v = np.meshgrid(np.linspace(-1, 1, N), np.linspace(-1, 1, M), indexing="ij"); wear = rnd.random() * 30; tone = paint(["#9aa3a6", "#a89a86", "#8b969c"][order % 3]); se = lambda q_: np.sign(q_) * (1 - (1 - np.abs(q_)) ** 1.0)
                m = block((0, 0.032, 0), (1, 0.032, 1), 0.02); p, _, f = w.split(np.asarray(tri(block((0, 0.032, 0), (0.058, 0.032, 0.126), 0.006)).p), np.zeros((len(tri(block((0, 0.032, 0), (0.058, 0.032, 0.126), 0.006)).p), 3)), np.asarray(tri(block((0, 0.032, 0), (0.058, 0.032, 0.126), 0.006)).f, int), 0.011); t = p[:, 1] / 0.064; p[:, 0] *= 1 - 0.24 * t; p[:, 2] *= 1 - 0.11 * t; top = p[:, 1] > 0.0625; bowl = top * smooth(np.maximum(np.abs(p[:, 0]) / 0.036, np.abs(p[:, 2]) / 0.100), 1.0, 0.86); p[:, 1] -= 0.0045 * bowl; stamp = top * (np.abs(p[:, 0]) < 0.018) * (np.abs(p[:, 2]) < 0.05) * (np.sin(p[:, 2] * 260 + np.sign(p[:, 0]) * 2) > 0.1); p[:, 1] -= 0.0014 * stamp; p[:, 1] += top * 0.0010 * fbm(p * 60 + wear, 3, 4)
                b.add(Mesh(p + o, f), lambda p_, n, s_=stamp, w_=wear, t_=tone: t_ * (0.55 + 0.45 * np.clip(fbm(p_ * 24 + w_, 4, 3) + 0.6, 0, 1.3) - 0.22 * s_)[:, None], None, 9, 0.0009, 26.0, mat=METAL)


def make_glass(b):
    rust, dark = old(ORANGE, 0.75), old(DARK * 1.4); b.add(block((0, 0.055, 0.03), (0.300, 0.014, 0.245), 0.005), dark, None, 0.04, 0.001)
    for s in (-1, 1):
        a, c, e = V([s * 0.268, 0.066, -0.205]), V([s * 0.268, 0.640, -0.150]), V([s * 0.268, 0.066, 0.235]); b.rod(a, c, 0.0130, rust, 14); b.rod(e, c - [0, 0.03, 0], 0.0110, rust, 14); b.rod(a * 0.55 + c * 0.45, e * 0.55 + (c - [0, 0.03, 0]) * 0.45, 0.0070, rust, 10); [b.add(block(tuple(q + [0, 0.004, 0]), (0.022, 0.006, 0.026), 0.003), rust, None, 9) for q in (a, e)]; [b.turn(q + [z, 0.008, 0], q + [z, 0.016, 0], [(0, 0), (0.0065, 0), (0.0065, 1), (0, 1)], old(IRON), 6) for q in (a, e) for z in (-0.012, 0.012)]
        b.add(block((s * 0.16, 0.078, 0.035), (0.022, 0.011, 0.215), 0.004), V([0.016, 0.017, 0.018]), None, 0.03, mat=CLAY); [b.add(block((s * 0.16, 0.090, -0.108 + i * 0.038 + 0.019), (0.022, 0.007, 0.0040), 0.002), V([0.016, 0.017, 0.018]), None, 9, mat=CLAY) for i in range(9)]
    b.rod((-0.275, 0.640, -0.150), (0.275, 0.640, -0.150), 0.0130, rust, 14); b.rod((-0.268, 0.36, -0.175), (0.268, 0.36, -0.175), 0.0095, rust, 12); [b.add(block((x, 0.36, -0.163), (0.018, 0.016, 0.006), 0.004), V([0.016, 0.017, 0.018]), None, 9, mat=CLAY) for x in (-0.17, 0.17)]
    b.sheet = True
    for i in range(8):   # die Scheiben kommen in das durchsichtige Netz
        tall = 0.42 - (i % 3) * 0.05; z = -0.108 + i * 0.038; b.order = i + 1; m = block((0, tall / 2, 0), (0.230, tall / 2, 0.0042), 0.0012); c, s = math.cos(-0.13), math.sin(-0.13); b.add(Mesh(m.p @ V([[1, 0, 0], [0, c, -s], [0, s, c]]).T + [0, 0.091, z], m.f), V([0.80, 1.0, 0.98]), None, 0.12, mat=lambda p, tall=tall: ((np.abs(p[:, 0]) > 0.2289) | (np.linalg.norm(p[:, 1:] - [0.091, z], axis=1) > tall - 0.0008)).astype(float))
    b.sheet = False


def make_circuit(b):
    grey = old(paint("#59656a"), 0.6); black = V([0.018, 0.019, 0.021])
    b.add(block((0, 0.062, 0), (0.290, 0.022, 0.215), 0.006), grey, None, 0.04, 0.001)
    for s in (-1, 1):
        b.add(block((0, 0.112, s * 0.165), (0.250, 0.030, 0.012), 0.003), old(DARK * 1.3), None, 0.04); b.add(block((s * 0.262, 0.200, 0), (0.007, 0.120, 0.185), 0.004), grey, None, 0.04, 0.001); edge(b, [(s * 0.262, 0.318, -0.07), (s * 0.262, 0.350, -0.062), (s * 0.262, 0.356, 0), (s * 0.262, 0.350, 0.062), (s * 0.262, 0.318, 0.07)], 0.0070, old(DARK * 1.6))
        for i in range(11): b.add(block((-0.2275 + i * 0.0455, 0.146, s * 0.165), (0.0045, 0.012, 0.012), 0.002), old(DARK * 1.3), None, 9)
    b.most = 7500
    for i in range(10):
        x = -0.205 + i * 0.0455; b.order = i + 1; g = np.random.default_rng(i % 4 + 3); f_ = x + 0.0032; Y, Z = lambda v: 0.165 + (v + 0.5) * 0.25, lambda u: u * 0.33
        b.add(block((x, 0.290, 0), (0.0022, 0.130, 0.170), 0.0008), lambda p, n: lerp(paint("#12382a"), paint("#1f5138"), np.clip(fbm(p * 20, 2, 3) + 0.4, 0, 1)), None, 0.05, mat=SMOOTH)
        for side in (1, -1):
            e = x + side * 0.0024
            for q in range(34):   # Leiterbahnen: laufen gerade, dann schräg, dann gerade
                y0, z0, a = Y(g.uniform(-0.46, 0.44)), Z(g.uniform(-0.47, 0.2)), g.uniform(0.02, 0.09); c = g.choice([-1, 1]) * g.uniform(0.008, 0.03); pts = V([(e, y0, z0), (e, y0, z0 + a), (e, y0 + c, z0 + a + abs(c)), (e, y0 + c, min(0.166, z0 + a * 2 + abs(c)))]); 
                for h0, h1 in zip(pts[:-1], pts[1:]):
                    if np.linalg.norm(h1 - h0) > 1e-4 and 0.165 < min(h0[1], h1[1]) and max(h0[1], h1[1]) < 0.415: v = (h1 - h0) / np.linalg.norm(h1 - h0); n_ = V([0, -v[2], v[1]]) * 0.0009; P = V([h0 - n_, h0 + n_, h1 + n_, h1 - n_]) + [side * 0.0003, 0, 0]; F = V([(0, 1, 2), (0, 2, 3)]); F = F if np.cross(P[1] - P[0], P[2] - P[0])[0] * side > 0 else F[:, ::-1]; b.add(Mesh(P, F), paint("#4f9a5a"), None, 9, mat=SMOOTH)
            for q in range(18): z = -0.150 + q * 0.0176; b.add(block((e, 0.171, z), (0.0004, 0.009, 0.0055), 0.0002), GOLD, None, 9, mat=METAL)
        def chip(y, z, hy, hz, high=0.0045, legs=9, tone=black):
            b.add(block((f_ + high / 2, y, z), (high / 2 + 0.0004, hy, hz), 0.0008), tone, None, 9, mat=SMOOTH); [b.add(block((f_ + 0.0010, y + s * (hy + 0.0024), z + (q - (legs - 1) / 2) * hz * 1.8 / legs), (0.0010, 0.0030, hz * 0.42 / legs * 1.5), 0.0002), IRON, None, 9, mat=METAL) for s in (-1, 1) for q in range(legs)]
        chip(0.300, 0.035, 0.030, 0.034, 0.006, 11); chip(0.365, -0.075, 0.011, 0.030); chip(0.250, -0.090, 0.011, 0.030); chip(0.365, 0.110, 0.012, 0.020, legs=6); chip(0.215, 0.095, 0.012, 0.026, legs=8)
        for q in range(7): b.turn((f_ - 0.001, 0.212 + 0.026 * (q % 4), -0.145 + 0.022 * (q // 4)), (f_ + 0.016, 0.212 + 0.026 * (q % 4), -0.145 + 0.022 * (q // 4)), [(0, 0), (0.0072, 0), (0.0072, 0.85), (0.0060, 1), (0, 0.97)], paint(["#24476b", "#1c1f22", "#6b4a24"][q % 3]), 16, mat=SMOOTH)
        for q in range(16): b.add(block((f_ + 0.001, Y(g.uniform(-0.35, 0.45)), Z(g.uniform(-0.45, 0.45))), (0.0018, 0.0020, 0.0040), 0.0004), paint(["#8a6a42", "#d8d2c0", "#1c1f22"][q % 3]), None, 9, mat=SMOOTH)
        b.add(block((x + 0.004, 0.414, 0), (0.0062, 0.0075, 0.140), 0.0015), CREAM * 0.8, None, 9, mat=CLAY); [b.add(block((x + 0.004, 0.422, -0.13 + q * 0.0163), (0.0026, 0.0012, 0.0045), 0.0003), GOLD, None, 9, mat=METAL) for q in range(17)]


def make_engine(b):
    pallet(b); b.most = 15000
    for i in range(4):
        x, z, y = (i % 2 - 0.5) * 0.285, (i // 2 - 0.5) * 0.285, 0.228; b.order = i + 1; red = old(paint("#a8432c"), 0.40, 4.0); dark = old(DARK * 1.5)
        fins = 36; a = np.arange(fins * 8) * TAU / (fins * 8); r = 0.0720 + 0.0120 * (np.cos(a * fins) > 0.35); X = np.linspace(-0.070, 0.055, 2); P = np.concatenate([np.stack([np.full(len(a), q), r * np.cos(a), r * np.sin(a)], 1) for q in X]) + [x, y, z]; n = len(a); f = V([v for j in range(n) for v in ((j, (j + 1) % n, n + j), ((j + 1) % n, n + (j + 1) % n, n + j))]); E = P[f]; g = np.einsum("ij,ij->", np.cross(E[:, 1] - E[:, 0], E[:, 2] - E[:, 0]), (E.mean(1) - [x, y, z]) * [0, 1, 1]); b.add(Mesh(P, f if g > 0 else f[:, ::-1]), red, None, 0.03)
        b.turn((x - 0.066, y, z), (x - 0.108, y, z), [(0.088, 0), (0.088, 0.30), (0.084, 0.38), (0.082, 0.85), (0.074, 1.0), (0.066, 1.0), (0.064, 0.90), (0, 0.90)], dark, 60); b.turn((x + 0.050, y, z), (x + 0.092, y, z), [(0, -0.05), (0.088, -0.05), (0.088, 0.25), (0.070, 0.45), (0.045, 0.60), (0.040, 1.0), (0.026, 1.05), (0.024, 0.95), (0, 0.95)], red, 60)
        for q in range(5): b.add(tube(V([[x - 0.1065, y + (0.012 + q * 0.0125) * math.cos(t), z + (0.012 + q * 0.0125) * math.sin(t)] for t in np.linspace(0, TAU, 40)]), np.full(40, 0.0022), 5, cap=False), old(IRON * 0.8), None, 9)
        for t in np.arange(6) * TAU / 6 + 0.26: b.turn((x + 0.058, y + 0.077 * math.cos(t), z + 0.077 * math.sin(t)), (x + 0.066, y + 0.077 * math.cos(t), z + 0.077 * math.sin(t)), [(0, 0), (0.0062, 0), (0.0062, 1), (0, 1)], old(IRON), 6, mat=METAL)
        b.turn((x + 0.085, y, z), (x + 0.140, y, z), [(0, 0), (0.0150, 0), (0.0150, 0.92), (0.0135, 1), (0, 1)], old(IRON * 1.2, 0.2), 28, mat=METAL); b.add(block((x + 0.118, y + 0.0150, z), (0.016, 0.0030, 0.0032), 0.0008), old(BRASS), None, 9, mat=METAL)
        for s in (-1, 1): b.add(block((x - 0.005, y - 0.090, z + s * 0.060), (0.055, 0.010, 0.022), 0.003), red, None, 9); [b.turn((x + e, y - 0.080, z + s * 0.068), (x + e, y - 0.072, z + s * 0.068), [(0, 0), (0.0068, 0), (0.0068, 1), (0, 1)], old(IRON), 6, mat=METAL) for e in (-0.045, 0.035)]
        b.add(block((x - 0.005, y - 0.106, z), (0.075, 0.006, 0.090), 0.003), dark, None, 9); b.add(block((x - 0.012, y + 0.098, z), (0.034, 0.020, 0.030), 0.005), dark, None, 9); b.add(block((x - 0.012, y + 0.1200, z), (0.036, 0.0030, 0.032), 0.002), dark, None, 9); [b.turn((x - 0.012 + e * 0.028, y + 0.1225, z + s * 0.024), (x - 0.012 + e * 0.028, y + 0.1255, z + s * 0.024), [(0, 0), (0.0040, 0), (0.0040, 1), (0, 1)], old(BRASS), 8, mat=METAL) for e in (-1, 1) for s in (-1, 1)]; edge(b, [(x - 0.012, y + 0.098, z + 0.028), (x - 0.012, y + 0.096, z + 0.050), (x - 0.030, y + 0.060, z + 0.092), (x - 0.045, y - 0.040, z + 0.100), (x - 0.050, y - 0.096, z + 0.112)], 0.0060, V([0.016, 0.017, 0.018]), mat=CLAY)
        t = np.linspace(0, TAU, 26); b.add(tube(np.stack([x + 0.040 + 0.012 * np.cos(t), y + 0.098 + 0.012 * np.sin(t), np.full(26, z)], 1), np.full(26, 0.0040), 8, cap=False), old(IRON), None, 9, mat=METAL); b.add(block((x - 0.02, y + 0.020, z + 0.0850), (0.026, 0.014, 0.0012), 0.0008), old(BRASS * 1.2, 0.2), None, 9, mat=METAL)


def make_module(b):
    pallet(b); b.most = 13000
    for i in range(4):
        x, z = (i % 2 - 0.5) * 0.30, (i // 2 - 0.5) * 0.30; b.order = i + 1; o = V([x, 0, z]); cream, roof, trim = old(CREAM * 0.85, 0.35, 4.0), old(paint("#5a726e"), 0.5, 4.0), old(ORANGE, 0.6, 4.0); n, m = 150, 26; a = np.arange(n) * TAU / n; Y = np.linspace(0.140, 0.312, m); seam = 0.0016 * np.exp(-((((a - 0.3) / TAU * 10) % 1 - 0.5) / 0.03) ** 2); A, H = np.meshgrid(a, Y); r = 0.1245 - np.broadcast_to(seam, A.shape) - 0.0013 * np.exp(-((H - 0.275) / 0.0025) ** 2) - 0.012 * np.clip(1.6 - np.min([np.hypot(((A - 0.3 - j * TAU / 5 + math.pi) % TAU - math.pi) * 0.1245, H - 0.230) for j in range(5)], 0) / 0.021, 0, 1); P = np.stack([r * np.cos(A), H, r * np.sin(A)], -1).reshape(-1, 3) + o; f = V([v for q in range(m - 1) for j in range(n) for v in ((q * n + j, (q + 1) * n + j, q * n + (j + 1) % n), (q * n + (j + 1) % n, (q + 1) * n + j, (q + 1) * n + (j + 1) % n))]); E = P[f]; g = np.einsum("ij,ij->", np.cross(E[:, 1] - E[:, 0], E[:, 2] - E[:, 0]), (E.mean(1) - o) * [1, 0, 1]); b.add(Mesh(P, f if g > 0 else f[:, ::-1]), cream, None, 9)
        dome = curve([(0.1285, 0.310, 0), (0.1210, 0.345, 0), (0.1000, 0.378, 0), (0.0640, 0.402, 0), (0.0260, 0.412, 0), (0.0, 0.413, 0)], 30); m_ = lathe([(max(q[0], 0), q[1]) for q in dome], 120); t = np.arctan2(m_.p[:, 2], m_.p[:, 0]); lift = 0.0026 * np.exp(-((((t / TAU * 8) % 1) - 0.5) / 0.025) ** 2) * smooth(np.hypot(m_.p[:, 0], m_.p[:, 2]), 0.035, 0.05); m_.p[:, 1] += lift; b.add(Mesh(m_.p + o, m_.f), roof, None, 9)
        b.add(lathe([(0.0, 0.408), (0.034, 0.408), (0.036, 0.414), (0.030, 0.421), (0, 0.422)], 40, tuple(o)), trim, None, 9); [b.add(lathe([(0.122, h - 0.009), (0.1345, h - 0.009), (0.1365, h - 0.005), (0.1365, h + 0.005), (0.1345, h + 0.009), (0.122, h + 0.009)], 90, tuple(o)), trim, None, 9) for h in (0.310, 0.1445)]
        for t in np.arange(20) * TAU / 20:
            for h in (0.310, 0.1445): c = V([math.cos(t), 0, math.sin(t)]); b.turn(o + c * 0.136 + [0, h, 0], o + c * 0.1395 + [0, h, 0], [(0, 0), (0.0040, 0), (0.0040, 1), (0, 1)], old(IRON), 6, mat=METAL)
        for j in range(5):
            t = 0.3 + j * TAU / 5; c = V([math.cos(t), 0, math.sin(t)]); q = o + [0, 0.230, 0]; b.turn(q + c * 0.118, q + c * 0.1385, [(0.0250, 0), (0.0400, 0), (0.0400, 0.55), (0.0360, 0.92), (0.0290, 1.0), (0.0262, 0.85), (0.0262, 0.5)], old(BRASS, 0.4, 4.0), 36, mat=METAL); u = V([-c[2], 0, c[0]])
            for e in np.arange(8) * TAU / 8: k_ = q + u * 0.0335 * math.cos(e) + V([0, 0.0335 * math.sin(e), 0]); b.turn(k_ + c * 0.135, k_ + c * 0.1395, [(0, 0), (0.0030, 0), (0.0026, 1), (0, 1)], old(IRON), 6, mat=METAL)
    b.order = 4; belt = lambda p, n: paint("#3d4a3a") * (0.7 + 0.5 * np.sign(np.sin(p[:, 0] * 900 + p[:, 1] * 900 + p[:, 2] * 900)) * 0.3 + 0.25)[:, None]
    for z in (-0.15, 0.15): edge(b, [(-0.300, 0.105, z), (-0.302, 0.200, z), (-0.285, 0.330, z), (-0.215, 0.408, z), (-0.150, 0.424, z), (0, 0.395, z), (0.150, 0.424, z), (0.215, 0.408, z), (0.285, 0.330, z), (0.302, 0.200, z), (0.300, 0.105, z)], 0.0065, belt, mat=CLAY)


def assemble(b, slot, yaw, where, root, push, order0, most0, out, sheets, fall, name):
    """Macht aus den gesammelten Teilen fertige Stücke: dreht sie, stellt sie an ihren Platz, rechnet den Schatten in den Ecken aus"""
    n, F = 0, []
    for p, _, f, _ in b.done: F.append(f + n); n += len(p)
    P = np.concatenate([q[0] for q in b.done]); solid = [i for i, t in enumerate(b.tags) if not t[3]]; ao = shade(Mesh(P, np.concatenate([F[i] for i in solid]).astype(np.uint32)), reach=0.12, floor=False, samples=48); at = 0; groups = {}
    for (p, c, f, _), (order, mat, glow, sheet, most) in zip(b.done, b.tags): groups.setdefault((order, glow if order0 is not None else 0.0, sheet), []).append((np.concatenate([p, c, ao[at:at + len(p), None], np.reshape(mat(p) if callable(mat) else np.full(len(p), mat), (-1, 1)), np.full((len(p), 1), glow)], 1), f, most)); at += len(p)
    c, s = math.cos(yaw), math.sin(yaw); R = V([[c, 0, s], [0, 1, 0], [-s, 0, c]]); total = 0
    for (order, _, sheet), parts in sorted(groups.items()):
        q = np.concatenate([a[0] for a in parts]); n = np.cumsum([0] + [len(a[0]) for a in parts]); f = np.concatenate([a[1] + n[i] for i, a in enumerate(parts)]); most = parts[-1][2] if order else None; most = most or (most0 if order == 0 else 10 ** 9); q, f = w.thin(q, f, most) if len(f) > most else (q, f); m = Mesh(q[:, :3], f.astype(np.uint32)); nn = normals(m); p = m.p @ R.T + where; k_ = len(p); total += len(f)
        have, foot = ([slot, order0, 0.0], root) if order0 is not None else ([slot, order, 0.5 if order else 0.0], root if order == 0 else (p.min(0) + p.max(0)) / 2); glow = np.round(q[:, 8], 2)
        (sheets if sheet else out).append(dict(p=p, n=nn @ R.T, f=f, ao=q[:, 6], scaly=np.round(q[:, 7] * 10) / 10, a_color=np.clip(q[:, 3:6], 0, 1), a_aHave=np.tile(have, (k_, 1)), a_aRoot=np.tile(foot, (k_, 1)), a_aPush=np.stack([np.full(k_, push[0]), glow, np.full(k_, push[2])], 1)))
    print("NEU", name, total, "Dreiecke", flush=True)


def finish(key, kept, new):
    n, F, all_ = 0, [], {}
    for part in [kept] + new:
        F.append(part["f"].astype(int) + n); n += len(part["p"])
        for name in ("p", "n", "ao", "scaly", "a_color", "a_aHave", "a_aRoot", "a_aPush"): all_.setdefault(name, []).append(part[name])
    f = np.concatenate(F).astype(np.uint32); np.savez(f"{d.TARGET}/{key}.npz", f=f, worn=np.zeros(n, np.float32), **{name: np.concatenate(v).astype(np.float32) for name, v in all_.items()}); print("NEU", key, len(f), "Dreiecke", flush=True)


def keep(m, _, which):
    """Der Teil eines Netzes, dessen Ecken which gefallen"""
    f = m["f"].astype(int); f = f[which(f[:, 0])]; used = np.unique(f); back = np.zeros(len(m["p"]), int); back[used] = np.arange(len(used)); r = {n: m[n][used] for n in ("p", "n", "ao", "a_color", "a_aHave", "a_aRoot", "a_aPush")}; r["f"], r["scaly"] = back[f], m["scaly"][used] if "scaly" in m else np.zeros(len(used)); return r


if __name__ == "__main__":
    out, sheets = [], []; whole, clear = dict(np.load(f"{d.SOURCE}/{STEEL}.npz")), dict(np.load(f"{d.SOURCE}/{GLASS}.npz"))
    for slot, name in enumerate(ITEMS):
        b = Store(); base(b); b.order = 0; globals()[f"make_{name}"](b); where = whole["a_aRoot"][(np.round(whole["a_aHave"][:, 0]) == slot) & (whole["a_aHave"][:, 1] < 0.5)][0]; assemble(b, slot, YAW[slot] + TURN.get(name, 0.0), where, where, (1, 0, 0), None, 32000, out, sheets, 0.5, name)
    finish(STEEL, keep(whole, None, lambda i: np.round(whole["a_aHave"][i, 0]) > 11), out); finish(GLASS, keep(clear, None, lambda i: np.round(clear["a_aHave"][i, 0]) > 11), sheets)
