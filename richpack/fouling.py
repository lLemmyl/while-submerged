"""Bewuchs für die Stufe „Tiefsee“: Seepocken, Kalkröhrenwürmer, Muscheln, Algenbüschel, Moostierchen, Weichkorallen, Schwämme und Seenelken aus kleinen echten Formen.
grow(p, f, wie_dicht, …) verteilt sie auf einem fertigen Netz so, wie es im Meer aussieht: in Flecken, an Kanten, mit vielen kleinen und wenigen großen."""
import math

import numpy as np
from mathutils.kdtree import KDTree
from diver import TAU, curve, lathe, mix, net, paint, tri
from forms import Mesh, fbm, normals, smooth, tube

LIME, CHALK, SHELL, WEED, OLIVE, RUSTY, PINK, PALE = map(paint, ("#7d7260", "#a39a86", "#1f2227", "#454d2c", "#55532f", "#6b4426", "#7d5254", "#8f866f"))


def stamp(p, f, at, way, size, spin, color, tint=None):
    """Dieselbe kleine Form an viele Orte: way = wohin sie schaut (ihre y-Achse), size = Zahl oder drei Zahlen, color = Farbe je Stück, tint = Helligkeit je Ecke"""
    at, way = np.asarray(at, float), np.asarray(way, float); n, k = len(at), len(p)
    if not n: return np.zeros((0, 3)), np.zeros((0, 3), int), np.zeros((0, 3)), np.zeros((0, 3))
    size = np.asarray(size, float); size = np.repeat(size[:, None], 3, 1) if size.ndim == 1 else size; u = np.cross(way, np.where(np.abs(way[:, :1]) < 0.8, [[1.0, 0.13, 0.07]], [[0.1, 0.2, 1.0]])); u /= np.linalg.norm(u, axis=1, keepdims=True); v = np.cross(u, way)
    c, s = np.cos(spin)[:, None], np.sin(spin)[:, None]; u, v = u * c + v * s, v * c - u * s; q = np.asarray(p, float)[None] * size[:, None]
    out = at[:, None] + q[..., :1] * u[:, None] + q[..., 1:2] * way[:, None] + q[..., 2:3] * v[:, None]; shade = np.ones(k) if tint is None else np.asarray(tint, float); shade = np.repeat(shade[:, None], 3, 1) if shade.ndim == 1 else shade
    return out.reshape(-1, 3), (np.asarray(f, int)[None] + (np.arange(n) * k)[:, None, None]).reshape(-1, 3), (np.asarray(color, float)[:, None] * shade[None]).reshape(-1, 3), np.repeat(at, k, 0)


# ---- Vorlagen, alle etwa einen Meter groß, y zeigt vom Untergrund weg
def barnacle(sides, seed, tall=0.62, fine=True):
    g = np.random.default_rng(seed); a = np.arange(sides) * TAU / sides; seam = np.abs(np.sin(a * 3 + seed)) ** 6; wob = 1 + 0.10 * np.sin(a * 2 + seed) + 0.06 * np.sin(a * 5 + seed * 2)
    rows = [(1.05, -0.12, 0.5), (1.0, 0.02, 0.62), (0.80, 0.42, 0.95), (0.62, 0.78, 1.1), (0.50, 1.0, 1.25), (0.42, 0.94, 0.8), (0.33, 0.55, 0.28), (0.0, 0.50, 0.12)] if fine else [(1.05, -0.12, 0.55), (0.80, 0.45, 0.95), (0.50, 1.0, 1.2), (0.38, 0.62, 0.35), (0.0, 0.52, 0.12)]
    p, t = [], []
    for r, h, tone in rows: rr = r * wob * (1 - 0.13 * seam * (0.35 < r)); edge = 1 + (0.12 * np.sin(a * 3 + seed + 0.8) if h > 0.9 else 0); p.append(np.stack([np.cos(a) * rr, np.full(sides, h * tall) * edge, np.sin(a) * rr], 1)); t.append(np.full(sides, tone) * (1 - 0.35 * seam))
    f = [(i * sides + k, (i + 1) * sides + k, (i + 1) * sides + (k + 1) % sides, i * sides + (k + 1) % sides) for i in range(len(rows) - 1) for k in range(sides)]; m = tri(Mesh(np.concatenate(p) + g.normal(0, 0.012, (len(rows) * sides, 3)), f)); return m.p, m.f, np.concatenate(t)


def worm(seed):
    """Kalkröhre: kriecht in Schlaufen über den Grund, das Ende hebt sich"""
    g = np.random.default_rng(seed); n = 20; way = g.uniform(0, TAU); q = [np.zeros(3)]
    for k in range(n): way += g.normal(0, 0.42) + 0.12 * math.sin(k * 0.6 + seed); q.append(q[-1] + np.array([math.cos(way), 0, math.sin(way)]) * 0.075)
    q = np.array(q); q -= q.mean(0) * [1, 0, 1]; t = np.linspace(0, 1, n + 1); q[:, 1] = 0.022 + 0.16 * smooth(t, 0.78, 1.0) ** 1.4; r = 0.017 + 0.020 * t; r = r * (1 + 0.10 * np.sin(np.arange(n + 1) * 2.1)); m = tri(tube(q, r, 6, cap=False)); return m.p, m.f, np.repeat(0.75 + 0.35 * t, 6)


def mussel(seed):
    g = np.random.default_rng(seed); u = np.linspace(0, 1, 9); a = np.arange(10) * TAU / 10; p = []
    for t in u: w = 0.30 * math.sin(math.pi * min(1, t ** 0.62)) ** 0.75 + 0.01; p.append(np.stack([np.cos(a) * w * 0.62, np.full(10, t), np.sin(a) * w + 0.10 * math.sin(t * 2.4)], 1))
    p = np.concatenate(p); f = [(i * 10 + k, (i + 1) * 10 + k, (i + 1) * 10 + (k + 1) % 10, i * 10 + (k + 1) % 10) for i in range(8) for k in range(10)]; m = tri(Mesh(p, f)); return m.p, m.f, np.repeat(0.7 + 0.6 * np.abs(np.sin(u * 17)) * u, 10)


def blades(seed, count, wide, lean=0.5, rows=5):
    """Büschel aus dünnen Bändern"""
    g = np.random.default_rng(seed); P, F, T, n = [], [], [], 0
    for _ in range(count):
        a, h, out, turn = g.uniform(0, TAU), g.uniform(0.45, 1.0), g.uniform(0.1, 1.0) * lean, g.uniform(0, TAU); t = np.linspace(0, 1, rows); root = np.array([math.cos(a), 0, math.sin(a)]) * g.uniform(0, 0.12); mid = root + np.stack([math.cos(a) * out * t ** 1.6 + 0.05 * np.sin(t * 5 + a * 3), h * (t - 0.18 * out * t * t), math.sin(a) * out * t ** 1.6 + 0.05 * np.cos(t * 4 + a * 5)], 1)
        side = np.array([math.cos(turn), 0.1, math.sin(turn)]); w = wide * (0.55 + 0.6 * np.sin(np.pi * np.minimum(1, t * 0.8 + 0.15))) * (1 - 0.7 * t ** 4); P.append(np.stack([mid - side * w[:, None], mid + side * w[:, None]], 1).reshape(-1, 3)); T.append(np.repeat(0.45 + 0.75 * t, 2))
        for k in range(rows - 1): b = n + k * 2; F += [(b, b + 1, b + 2), (b + 1, b + 3, b + 2)]
        n += rows * 2
    return np.concatenate(P), np.array(F), np.concatenate(T)


def fern(seed, twigs=7):
    """Moostierchen und Hydroiden: feine Fiedern an dünnen Stielen, wie kleine Farne"""
    g = np.random.default_rng(seed); P, F, T, n = [], [], [], 0
    def strip(q, w0, w1, side, t0, t1):
        nonlocal n
        k = len(q); w = np.linspace(w0, w1, k)[:, None]; P.append(np.stack([q - side * w, q + side * w], 1).reshape(-1, 3)); T.append(np.repeat(np.linspace(t0, t1, k), 2)); F.extend([t for i in range(k - 1) for t in ((n + i * 2, n + i * 2 + 1, n + i * 2 + 2), (n + i * 2 + 1, n + i * 2 + 3, n + i * 2 + 2))]); n += k * 2
    for _ in range(twigs):
        a, h, out = g.uniform(0, TAU), g.uniform(0.6, 1.0), g.uniform(0.12, 0.62); t = np.linspace(0, 1, 6); d = np.array([math.cos(a), 0, math.sin(a)]); q = d * (out * t ** 1.4)[:, None] + np.array([0, 1, 0]) * (h * t)[:, None] + g.normal(0, 0.012, (6, 3)); q[0] = d * 0.03; side = np.array([-d[2], 0, d[0]]); strip(q, 0.012, 0.005, side, 0.5, 0.9); strip(q, 0.012, 0.005, d, 0.5, 0.9)
        for k in range(9):
            s = 0.22 + 0.76 * k / 9; b = np.array([np.interp(s, t, q[:, j]) for j in range(3)]); long = 0.20 * (1 - 0.75 * s) + 0.03
            for w in (-1, 1): e = b + (side * w * 0.85 + [0, 0.62, 0] + d * 0.15) * long * g.uniform(0.7, 1.15); strip(np.stack([b, e]), 0.012, 0.006, np.array([0, 0.75, 0]) + d * 0.5, 0.75, 1.25)
    return np.concatenate(P), np.array(F), np.concatenate(T)


def fingers(seed):
    """Tote Mannshand: plumpe Finger, übersät mit feinen Polypen"""
    from diver import cone
    g = np.random.default_rng(seed); parts = [((0, -0.05, 0), (0, 0.22, 0), 0.24, 0.20)] + [((0, 0.10, 0), (math.cos(a) * r, h, math.sin(a) * r), 0.13, w) for a, r, h, w in ((k * 1.7 + g.uniform(0, 1), g.uniform(0.12, 0.42), g.uniform(0.55, 1.0), g.uniform(0.075, 0.12)) for k in range(5))]
    m = net(lambda p: np.minimum.reduce([mix(cone(p, *parts[0]), cone(p, *q), 0.08) for q in parts[1:]]) - 0.012 * fbm(p * 14, 2, seed), (-0.7, -0.15, -0.7), (0.7, 1.2, 0.7), 0.055, 900); m.f = np.asarray(tri(m).f if not isinstance(m.f, np.ndarray) else m.f); return m.p, m.f, 0.55 + 0.6 * smooth(m.p[:, 1], 0, 0.9) + 0.25 * fbm(m.p * 22, 2, seed)


def lump(seed):
    """Krustenschwamm: ein flacher, knubbeliger Kissenhaufen mit Ausströmlöchern"""
    from diver import egg
    g = np.random.default_rng(seed); eggs = [((g.uniform(-0.6, 0.6), 0.02, g.uniform(-0.6, 0.6)), (g.uniform(0.25, 0.5), g.uniform(0.16, 0.36), g.uniform(0.25, 0.5))) for _ in range(6)]; holes = [np.array([e[0][0], e[1][1], e[0][2]]) for e in eggs]
    def field(p):
        v = egg(p, *eggs[0])
        for e in eggs[1:]: v = mix(v, egg(p, *e), 0.12)
        for h in holes: v = np.maximum(v, 0.055 - np.linalg.norm((p - h) * [1, 0.5, 1], axis=1))
        return v - 0.02 * fbm(p * 9, 3, seed)
    m = net(field, (-1.2, -0.25, -1.2), (1.2, 0.6, 1.2), 0.06, 1300); m.f = np.asarray(tri(m).f if not isinstance(m.f, np.ndarray) else m.f); d = np.min([np.linalg.norm((m.p - h) * [1, 0.4, 1], axis=1) for h in holes], 0); return m.p, m.f, (0.25 + 0.75 * smooth(d, 0.03, 0.10)) * (0.85 + 0.4 * fbm(m.p * 8, 2, seed))


def plume(seed):
    """Seenelke: glatte Säule, oben ein dichter Schopf feiner Fäden"""
    g = np.random.default_rng(seed); body = lathe([(0.30, -0.04), (0.29, 0.03), (0.17, 0.12), (0.14, 0.45), (0.17, 0.62), (0.27, 0.72), (0.25, 0.76), (0.06, 0.70), (0, 0.69)], 18, wave=lambda a, h: 1 + 0.06 * np.sin(a * 3 + h * 5 + seed)); P, F, T, n = [body.p + [0.10, 0, 0.04] * np.clip(body.p[:, 1:2], 0, 1) ** 2], [np.asarray(body.f)], [0.75 + 0.3 * body.p[:, 1]], len(body.p)
    for k in range(120):
        a, r = g.uniform(0, TAU), math.sqrt(g.uniform(0.1, 1)) * 0.27; d = np.array([math.cos(a), 0, math.sin(a)]); long = g.uniform(0.16, 0.30); base = d * r + [0.06, 0.72, 0.02]; t = np.linspace(0, 1, 4)[:, None]; q = base + (d * (0.35 + 1.6 * r) + [0, 1.0, 0] + g.normal(0, 0.25, 3)) * long * t - np.array([0, 1, 0]) * 0.16 * r * t ** 2; m = tri(tube(q, np.linspace(0.013, 0.006, 4), 3, cap=False)); P.append(m.p); F.append(np.asarray(m.f) + n); T.append(np.repeat(np.linspace(0.8, 1.3, 4), 3)); n += len(m.p)
    return np.concatenate(P), np.concatenate(F), np.concatenate(T)


STOCK = {}
def stock(kind):
    if kind not in STOCK: STOCK[kind] = {"big": lambda: [barnacle(14, k, 0.55 + 0.16 * k) for k in range(4)], "small": lambda: [barnacle(8, k + 9, 0.5 + 0.14 * k, False) for k in range(3)], "worm": lambda: [worm(k) for k in range(7)], "mussel": lambda: [mussel(k) for k in range(2)], "tuft": lambda: [blades(k, 16, 0.020, 0.7) for k in range(4)], "weed": lambda: [blades(k + 5, 12, 0.026, 0.75, 9) for k in range(3)], "fern": lambda: [fern(k) for k in range(4)], "fingers": lambda: [fingers(k) for k in range(3)], "lump": lambda: [lump(k) for k in range(4)], "plume": lambda: [plume(k) for k in range(2)]}[kind]()
    return STOCK[kind]


def scatter(p, f, count, weight, seed):
    """Zufällige Orte auf dem Netz, nach Fläche mal weight(p, n)"""
    g = np.random.default_rng(seed); a, b, c = (p[f[:, k]] for k in range(3)); n = np.cross(b - a, c - a); area = np.linalg.norm(n, axis=1); n = n / np.maximum(area, 1e-12)[:, None]; w = area * np.clip(weight((a + b + c) / 3, n), 0, None)
    if w.sum() <= 0: return np.zeros((0, 3)), np.zeros((0, 3))
    i = g.choice(len(f), count, p=w / w.sum()); u, v = g.uniform(0, 1, count), g.uniform(0, 1, count); u, v = np.where(u + v > 1, 1 - u, u), np.where(u + v > 1, 1 - v, v); return a[i] + (b[i] - a[i]) * u[:, None] + (c[i] - a[i]) * v[:, None], n[i]


def apart(at, r, tight=0.80):
    """Die Großen zuerst, dann passt dazwischen, was Platz hat"""
    order = np.argsort(-r); keep, tree_at, tree_r = [], [], []; cell = 2 * r.max() + 1e-9; grid = {}
    for i in order:
        c = tuple(np.floor(at[i] / cell).astype(int)); ok = True
        for x in (-1, 0, 1):
            for y in (-1, 0, 1):
                for z in (-1, 0, 1):
                    for j in grid.get((c[0] + x, c[1] + y, c[2] + z), ()):
                        if ((at[i] - at[j]) ** 2).sum() < ((r[i] + r[j]) * tight) ** 2: ok = False; break
                    if not ok: break
                if not ok: break
            if not ok: break
        if ok: keep.append(i); grid.setdefault(c, []).append(i)
    return np.array(keep, int)


# Art: Vorlage, [kleinste, größte Größe], Farben, wie weit sie sich zum Licht aufrichtet
KINDS = {"barnacles": ("big", (0.010, 0.032), (LIME, CHALK, LIME * 0.8, PALE), 0), "specks": ("small", (0.0040, 0.0115), (CHALK, LIME, PALE), 0), "worms": ("worm", (0.05, 0.13), (CHALK, PALE), 0), "mussels": ("mussel", (0.022, 0.046), (SHELL, SHELL * 1.5), 0.2),
         "tufts": ("tuft", (0.030, 0.11), (WEED, OLIVE, RUSTY * 0.8), 0.5), "weeds": ("weed", (0.10, 0.34), (WEED * 1.1, OLIVE, WEED * 0.8), 0.7), "ferns": ("fern", (0.05, 0.16), (PALE * 0.8, RUSTY, OLIVE * 0.9), 0.35), "fingers": ("fingers", (0.06, 0.17), (paint("#a3957c"), paint("#8d6238")), 0.25), "lumps": ("lump", (0.04, 0.15), (paint("#8a5a2b"), paint("#7a6b42"), paint("#5c4650")), 0), "plumes": ("plume", (0.10, 0.23), (paint("#a89f8c"), paint("#8f5a30")), 0.3)}


def grow(p, f, wish, dense, seed=1, tame=None):
    """wish: {Art: Zahl}, dense(p, n) → 0 bis 1, tame: Farben mal so viel. Gibt Ecken, Dreiecke, Farbe, Wurzel und eine Zahl je Stück (0 = verschwindet zuletzt) zurück"""
    P, F, C, R, W, n = [], [], [], [], [], 0; g = np.random.default_rng(seed)
    for k, (kind, count) in enumerate(wish.items()):
        name, (low, high), colors, lift = KINDS[kind]; clump = {"barnacles": 3.1, "specks": 4.2, "worms": 2.3, "mussels": 1.7}.get(kind, 1.9)
        def weight(q, m, k=k): z = fbm(q * clump + k * 7.3, 3, seed + k); return dense(q, m) * smooth(z, -0.02, 0.34) ** 1.6 * (1 + 3 * smooth(fbm(q * 9 + k, 2, seed + 40), 0.1, 0.35))
        at, way = scatter(p, f, count * 2, weight, seed * 31 + k); size = low * (high / low) ** (g.beta(1.0, 2.1, len(at)))
        if not len(at): continue
        pick = apart(at, size * {"barnacles": 1.0, "specks": 1.0, "worms": 0.30, "mussels": 0.22, "tufts": 0.30, "weeds": 0.12, "ferns": 0.35, "fingers": 0.40, "lumps": 0.55, "plumes": 0.32}[kind])[:]; g.shuffle(pick); pick = pick[:count]; at, way, size = at[pick], way[pick], size[pick]
        up = way + np.array([0, 1, 0]) * lift + g.normal(0, 0.10 if lift == 0 else 0.22, way.shape); up /= np.linalg.norm(up, axis=1, keepdims=True); forms = stock(name); which = g.integers(0, len(forms), len(at)); age = g.uniform(0.03, 0.97, len(at)) ** 0.8
        for j, (q, t, tone) in enumerate(forms):
            s = which == j; c = np.array(colors)[g.integers(0, len(colors), s.sum())] * g.uniform(0.70, 1.20, (s.sum(), 1)); wide = size[s][:, None] * g.uniform(0.85, 1.15, (s.sum(), 3)); out = stamp(q, t, at[s] - way[s] * 0.0010, up[s], wide, g.uniform(0, TAU, s.sum()), c * (1 if tame is None else tame), tone); P.append(out[0]); F.append(out[1] + n); C.append(out[2]); R.append(out[3]); W.append(np.repeat(age[s], len(q))); n += len(out[0])
    return np.concatenate(P), np.concatenate(F), np.concatenate(C), np.concatenate(R), np.concatenate(W)
