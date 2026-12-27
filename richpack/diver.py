"""Der Taucher für die Stufe „Tiefsee“: Jeder Körperteil aus web/js/diver.js bekommt eine echte Gestalt. Gerechnet wird mit Abständen (SDF), daraus wird ein Netz,
Gurte und Bänder legen sich an den Körper an, Flasche, Regler und Schläuche kommen als eigene Teile dazu.      blender -b -P richpack/diver.py -- FORMEN ZIEL [torso head …]"""
import math
import os
import sys

SOURCE, TARGET, *JOBS = sys.argv[sys.argv.index("--") + 1:]
sys.argv = [sys.argv[0], "--", TARGET, SOURCE]; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from forms import Mesh, cells, change, fbm, join, normals, shade, smooth, tube  # noqa: E402

TAU = math.tau
KEYS = {"torso": "2116_4084_-6_-2_-8_6_14_4", "head": "2644_5308_-4_-2_-4_4_6_3", "visor": "534_1064_-2_2_0_2_5_3", "arm": "1160_2352_-2_-6_-2_2_2_2", "hand": "2760_5608_-1_-9_-1_1_2_2",
        "thigh": "856_1744_-2_-9_-2_2_2_2", "thigh_knife": "946_1884_-2_-9_-2_3_2_2", "shin": "1160_2352_-2_-8_-2_2_2_2", "foot": "758_1496_-2_-2_-2_2_1_12"}


def paint(c): return np.array([((int(c[i:i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 if int(c[i:i + 2], 16) > 10 else int(c[i:i + 2], 16) / 255 / 12.92 for i in (1, 3, 5)])


SUIT, DEEP, COAL, HOOD, STEEL, BRASS, YELLOW, SKIN = map(paint, ("#ae5426", "#5a2a14", "#14181a", "#1b2428", "#8d9296", "#a98a4a", "#c9a22e", "#b98a70"))


# ---- Abstände
def cone(p, a, b, ra, rb, flat=(1, 1, 1)):
    a, b, flat = np.asarray(a, float), np.asarray(b, float), np.asarray(flat, float); d = b - a; t = np.clip(((p - a) @ d) / (d @ d), 0, 1); r = ra + (rb - ra) * t; v = (p - a - t[..., None] * d) / flat
    return (np.linalg.norm(v, axis=-1) - r) * flat.min()


def egg(p, at, r): r = np.asarray(r, float); q = (p - np.asarray(at, float)) / r; k = np.linalg.norm(q, axis=-1); k2 = np.linalg.norm(q / r, axis=-1); return k * (k - 1) / np.maximum(k2, 1e-9)
def slab(p, at, half, soft): q = np.abs(p - np.asarray(at, float)) - np.asarray(half, float) + soft; return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - soft
def mix(a, b, k): h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def both(a, b, k): return -mix(-a, -b, k)
def many(parts, k):
    out = parts[0]
    for q in parts[1:]: out = mix(out, q, k)
    return out


FINE = 0.52 if __name__ == "__main__" else 1.0   # so viel feiner als beim ersten Bau: Sonst fransen die Farbgrenzen des Anzugs aus


def net(field, low, high, step, triangles):
    """Aus einem Feld von Abständen ein glattes Netz: ein Punkt je Zelle, durch die die Oberfläche geht"""
    step *= FINE; triangles = int(triangles / FINE ** 2 * 1.1); low, high = np.asarray(low, float), np.asarray(high, float); n = np.ceil((high - low) / step).astype(int) + 1; axes = [low[k] + np.arange(n[k]) * step for k in range(3)]
    v = np.empty(tuple(n), np.float32)
    for i, x in enumerate(axes[0]): y, z = np.meshgrid(axes[1], axes[2], indexing="ij"); v[i] = field(np.stack([np.full_like(y, x), y, z], -1).reshape(-1, 3)).reshape(y.shape)
    s = v < 0; corner = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]; cut = lambda a, o: a[o[0]:a.shape[0] - 1 + o[0], o[1]:a.shape[1] - 1 + o[1], o[2]:a.shape[2] - 1 + o[2]]
    count = sum(cut(s, o).astype(np.int8) for o in corner); live = (count > 0) & (count < 8); at = np.argwhere(live); index = np.full(live.shape, -1); index[live] = np.arange(len(at)); total, weight = np.zeros((len(at), 3)), np.zeros(len(at))
    for a in corner:
        for axis in range(3):
            if a[axis]: continue
            b = list(a); b[axis] = 1; va, vb = v[tuple((at + a).T)], v[tuple((at + b).T)]; hit = (va < 0) != (vb < 0); t = np.where(hit, va / np.where(hit, va - vb, 1), 0); q = np.array(a, float) + t[:, None] * (np.array(b) - np.array(a)); total += q * hit[:, None]; weight += hit
    p = low + (at + total / weight[:, None]) * step; faces = []
    for axis in range(3):
        o = [0, 0, 0]; o[axis] = 1; first, second = s[:s.shape[0] - o[0], :s.shape[1] - o[1], :s.shape[2] - o[2]], s[o[0]:, o[1]:, o[2]:]; e = np.argwhere(first != second); u, w = [k for k in range(3) if k != axis]; e = e[(e[:, u] > 0) & (e[:, w] > 0) & (e[:, u] < live.shape[u]) & (e[:, w] < live.shape[w])]; inside = first[tuple(e.T)]
        def cell(du, dw): c = e.copy(); c[:, u] -= du; c[:, w] -= dw; return index[tuple(c.T)]
        q = np.stack([cell(1, 1), cell(0, 1), cell(0, 0), cell(1, 0)], 1); turn = inside ^ (axis == 1); q[~turn] = q[~turn][:, ::-1]; faces.append(q)
    f = np.concatenate(faces); f = f[(f >= 0).all(1)]; m = Mesh(p, [tuple(q) for q in f])
    return change(m, ("SMOOTH", {"factor": 0.4, "iterations": 2}), ("DECIMATE", {"ratio": min(1, triangles / (len(f) * 2))}), carry=False)


def solve(field, p, off=0.0, rounds=5):
    """Schiebt Punkte auf die Oberfläche (oder off darüber)"""
    e = 6e-4
    for _ in range(rounds):
        g = np.stack([field(p + np.eye(3)[k] * e) - field(p - np.eye(3)[k] * e) for k in range(3)], 1); g /= np.linalg.norm(g, axis=1, keepdims=True) + 1e-9; p = p - g * (field(p) - off)[:, None] * 0.9
    return p, g


def curve(points, n, closed=False):
    q = np.asarray(points, float); m = len(q); u = np.linspace(0, m if closed else m - 1, n, endpoint=not closed); i = np.floor(u).astype(int); i = i if closed else np.minimum(i, m - 2); t = (u - i)[:, None]; at = (lambda k: q[k % m]) if closed else (lambda k: q[np.clip(k, 0, m - 1)])
    a, b, c, d = at(i - 1), at(i), at(i + 1), at(i + 2); return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)


def tri(m): return Mesh(m.p, np.array([t for q in m.f for t in ([(q[0], q[k], q[k + 1]) for k in range(1, len(q) - 1)])]), m.tip)


def strap(field, points, wide, thick, off, n=90, closed=False, cols=6):
    """Ein Gurt, der auf dem Körper aufliegt: gewebt, mit dicken Kanten"""
    c = curve(points, n, closed); c, g = solve(field, c, off); way = np.roll(c, -1, 0) - np.roll(c, 1, 0) if closed else np.gradient(c, axis=0); way /= np.linalg.norm(way, axis=1, keepdims=True) + 1e-9; side = np.cross(way, g); side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9
    v = np.concatenate([np.linspace(-1, 1, cols + 1), np.linspace(1, -1, cols + 1)]); up = np.concatenate([np.ones(cols + 1), np.zeros(cols + 1)]); rows = []
    for a, b in zip(v, up):
        q, h = solve(field, c + side * a * wide, off, 3); rows.append(q + h * thick * b * (1.0 if abs(a) < 0.99 else 0.55))
    k = len(v); p = np.stack(rows, 1).reshape(-1, 3); f = [(i * k + j, i * k + (j + 1) % k, ((i + 1) % n) * k + (j + 1) % k, ((i + 1) % n) * k + j) for i in range(n if closed else n - 1) for j in range(k)]
    if not closed: f += [tuple(range(k))[::-1], tuple(range((n - 1) * k, n * k))]
    return tri(Mesh(p, f))


def lathe(rows, sides=40, at=(0, 0, 0), axis="y", wave=None):
    """rows: Halbmesser und Höhe"""
    a = np.arange(sides) * TAU / sides; p = []
    for i, (r, h) in enumerate(rows): rr = np.maximum(r, 1e-5) * (1 if wave is None else wave(a, h)); x, z = np.cos(a) * rr, np.sin(a) * rr; p.append(np.stack([x, np.full(sides, h), z], 1) if axis == "y" else np.stack([x, -z, np.full(sides, h)], 1) if axis == "z" else np.stack([np.full(sides, h), -x, z], 1))
    f = [(i * sides + k, (i + 1) * sides + k, (i + 1) * sides + (k + 1) % sides, i * sides + (k + 1) % sides) for i in range(len(rows) - 1) for k in range(sides)]; q = np.concatenate(p); c = q - q.mean(0); g = np.array(f); a_, b_, c_ = c[g[:, 0]], c[g[:, 1]], c[g[:, 2]]
    if (np.cross(b_ - a_, c_ - a_) * (a_ + c_)).sum() < 0: f = [t[::-1] for t in f]   # außen ist außen, egal wie herum die Zeilen stehen
    return tri(Mesh(q + np.asarray(at, float), f))


def block(at, half, soft=0.0015, turn=(0, 0, 0)):
    import bpy
    bpy.ops.mesh.primitive_cube_add(size=2); o = bpy.context.object; q = np.array([v.co[:] for v in o.data.vertices]) * half; f = [tuple(t.vertices) for t in o.data.polygons]; bpy.data.objects.remove(o); m = change(Mesh(q, f), ("BEVEL", {"width": soft, "segments": 3}), carry=False)
    a, b, c = turn; x = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]); y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]]); z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]]); m.p = m.p @ (z @ y @ x).T + np.asarray(at, float); return m


def hose(points, r, n=60, ribs=0, sides=12): c = curve(points, n); t = np.linspace(0, 1, n); return tri(tube(c, r * (1 + (0.16 * np.sign(np.sin(t * ribs * TAU)) if ribs else 0 * t)), sides))


def tagged(make, kind):
    def out(*a, **k): m = make(*a, **k); m.kind = kind; return m
    return out


# Woraus etwas ist, steht in scaly: 0 Neopren, 0,15 Gurtband, 0,3 Gummi und Kunststoff, 0,45 Haut, 0,6 blankes Metall, 0,9 lackierter Stahl
strap, block, lathe, hose = tagged(strap, 0.15), tagged(block, 0.3), tagged(lathe, 0.3), tagged(hose, 0.3)
ridge = lambda v, wide=0.0011: np.exp(-(v / wide) ** 2)   # eine Naht: aufgeklebtes Band, das etwas dicker ist


class Build:
    def __init__(self): self.parts, self.colors, self.glow, self.kinds = [], [], [], []
    def add(self, mesh, color, kind=None):
        c = np.asarray(color, float); k = getattr(mesh, "kind", 0.0) if kind is None else kind; full = np.broadcast_to(c, (len(mesh.p), 3)) if c.ndim == 1 else c; light = full.mean(1); k = np.full(len(mesh.p), k, float)
        if kind is None and k[0] >= 0.3: k = np.where((light > 0.08) & (full[:, 0] < full[:, 2] * 1.5), 0.6, np.where((light > 0.15) & (full[:, 0] > full[:, 2] * 4), 0.9, k))
        self.kinds.append(k); self.parts.append(mesh); self.colors.append(np.broadcast_to(c, (len(mesh.p), 3)) if c.ndim == 1 else c); return mesh
    def store(self, name, reach=0.05):
        m = join([tri(q) if not isinstance(q.f, np.ndarray) else q for q in self.parts]); m.f = np.asarray(m.f, np.uint32); c = np.concatenate(self.colors); ao = shade(m, reach=reach, floor=False, samples=64); key = KEYS.get(name, f"yard-{name}")
        np.savez(f"{TARGET}/{key}.npz", p=m.p, n=normals(m), f=m.f, ao=ao.astype(np.float32), worn=np.zeros(len(m.p), np.float32), scaly=np.concatenate(self.kinds).astype(np.float32), a_color=np.clip(c, 0, None).astype(np.float32)); print("NEU", name, key, len(m.f), "Dreiecke", np.round(m.p.min(0), 3), np.round(m.p.max(0), 3), flush=True)


def folds(p, along, turns, deep, seed, where):
    """Falten im Neopren: Quer zum Arm oder Bein, gestaucht wo er sich beugt"""
    a = np.arctan2(p[..., 0], p[..., 2]); q = np.stack([np.sin(a) * 0.85, np.cos(a) * 0.85, p[..., 1] * along * 0.30], -1); n = fbm(q + seed, 2, seed); strong = smooth(fbm(q * 1.7 + seed * 3.1, 2, seed + 5), -0.20, 0.22)   # weiche Wülste mit engen Kehlen, jede läuft irgendwo aus
    bulge = np.sqrt(np.sin((p[..., 1] * turns * 0.80 + n * 0.95) * TAU) ** 2 + 0.012); return deep * 1.45 * where * (0.25 + 0.75 * strong) * (bulge - 0.62)


# ---- Körper
def trunk(p):
    x = np.abs(p[..., 0]); q = np.stack([x, p[..., 1], p[..., 2]], -1)
    d = many([egg(q, (0, 0.165, -0.002), (0.080, 0.088, 0.056)), egg(q, (0.030, 0.178, 0.022), (0.044, 0.040, 0.034)), egg(q, (0.036, 0.170, -0.026), (0.046, 0.060, 0.030)), egg(q, (0, 0.085, 0.002), (0.064, 0.080, 0.047)), egg(q, (0, 0.012, -0.002), (0.069, 0.052, 0.052)), egg(q, (0.030, -0.006, -0.022), (0.036, 0.040, 0.036)),
              cone(q, (0.020, 0.224, -0.004), (0.094, 0.213, 0.0), 0.036, 0.034), cone(q, (0, 0.215, -0.004), (0, 0.285, 0.002), 0.040, 0.033)], 0.022)
    return d


def make_torso():
    b = Build(); y = lambda p: p[..., 1]
    body = lambda p: trunk(p) - folds(p, 22, 16, 0.0016, 3, smooth(y(p), 0.12, 0.06) * smooth(y(p), 0.0, 0.05)) - 0.0012 * fbm(p * 34, 3, 7) - 0.0009 * ridge(np.abs(p[..., 0]) + 0.10 * np.maximum(0, 0.08 - y(p)) - 0.0515, 0.0016) * (y(p) < 0.205)
    m = net(body, (-0.14, -0.06, -0.09), (0.14, 0.30, 0.09), 0.0026, 26000); x, h, z = np.abs(m.p[:, 0]), m.p[:, 1], m.p[:, 2]
    side = smooth(x + 0.10 * np.maximum(0, 0.08 - h), 0.050, 0.053) * smooth(h, 0.205, 0.200); c = SUIT * (1 - side[:, None]) + COAL * side[:, None]; low = smooth(h, -0.012, -0.016)[:, None]; c = c * (1 - low) + COAL * low; seam = (np.exp(-((x + 0.10 * np.maximum(0, 0.08 - h) - 0.0515) / 0.0012) ** 2) * (h < 0.205))[:, None]; c = c * (1 - seam) + DEEP * seam; b.add(m, c)
    # Weste: liegt dick auf, vorn offen, Taschen an den Seiten
    def vest(p):
        x, h, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; d = trunk(p); puff = 0.0095 + 0.0065 * smooth(x, 0.02, 0.055) * smooth(h, 0.17, 0.10) * smooth(h, 0.045, 0.07) + 0.004 * smooth(z, 0.0, -0.03); quilt = 0.0014 * np.abs(np.sin(h * 95)) * smooth(z, 0.02, -0.02); shell = both(d - puff - quilt, -(d - 0.0005), 0.003)
        opening = np.where(z > 0, 0.016 + 0.13 * np.maximum(0, h - 0.165) ** 1.05 + 0.10 * np.maximum(0, 0.075 - h), -1); cut = np.maximum.reduce([0.040 - h, h - 0.236 + 0.35 * np.maximum(0, x - 0.060), np.where(z > 0, opening - x, -1), 0.049 - np.hypot(np.maximum(0, 0.108 - x) * 1.05 + 1e-4, (h - 0.196) * 0.95) - 0.9 * np.maximum(0, 0.098 - x)])
        return both(shell, cut, 0.005)
    v = net(vest, (-0.12, 0.03, -0.10), (0.12, 0.25, 0.10), 0.0021, 24000); hx, hh, hz = np.abs(v.p[:, 0]), v.p[:, 1], v.p[:, 2]; pocket = smooth(hx, 0.030, 0.032) * smooth(hh, 0.112, 0.110) * smooth(hh, 0.052, 0.054) * (hz > -0.005); b.add(v, COAL * (0.9 + 0.5 * pocket[:, None]), 0.15)
    on = lambda p: np.minimum(trunk(p), vest(p))
    for s in (-1, 1):
        b.add(strap(on, [(s * 0.050, 0.236, -0.030), (s * 0.052, 0.252, 0.002), (s * 0.050, 0.225, 0.045), (s * 0.046, 0.180, 0.060), (s * 0.047, 0.130, 0.060)], 0.0085, 0.0018, 0.0006), COAL * 1.7); b.add(block((s * 0.047, 0.158, 0.0705), (0.0105, 0.0065, 0.0028), 0.0015, (-0.05, s * 0.45, 0)), COAL * 0.7)
        ring = tri(tube(curve([(s * 0.052 + 0.006 * math.cos(k), 0.112 + 0.006 * math.sin(k), 0.0705) for k in np.linspace(0, TAU, 10)], 40), np.full(40, 0.0010), 8)); b.add(ring, STEEL); b.add(strap(on, [(s * 0.086, 0.060, 0.012), (s * 0.075, 0.062, 0.045), (s * 0.052, 0.066, 0.062)], 0.0030, 0.0012, 0.0004, 40), YELLOW * 0.8)   # D-Ring, Zug der Tasche
    b.add(strap(on, [(-0.050, 0.150, 0.06), (0, 0.150, 0.07), (0.050, 0.150, 0.06)], 0.0060, 0.0016, 0.0012, 60), COAL * 1.5); b.add(block((0.004, 0.150, 0.0665), (0.0110, 0.0080, 0.0035), 0.0020), COAL * 0.6)
    b.add(strap(on, [(math.sin(a) * 0.075, 0.052, math.cos(a) * 0.056) for a in np.linspace(0, TAU, 17)[:-1]], 0.0095, 0.0022, 0.0010, 120, True), COAL * 1.6); b.add(block((0, 0.052, 0.0575), (0.0150, 0.0115, 0.0032), 0.0020), STEEL)
    for s in (-1, 1):   # Bleitaschen am Gurt
        m = net(lambda p: slab(p, (s * 0.062, 0.046, 0.036), (0.013, 0.017, 0.010), 0.006), (s * 0.062 - 0.02, 0.022, 0.018), (s * 0.062 + 0.02, 0.07, 0.054), 0.002, 1500); b.add(m, COAL * 1.2, 0.15)
    zip_ = solve(trunk, curve([(0, 0.075, 0.05), (0, 0.15, 0.06), (0, 0.232, 0.045), (0, 0.262, 0.040)], 110), 0.0008)[0]; b.add(tri(tube(zip_, np.full(110, 0.0022) * (1 + 0.22 * np.sign(np.sin(np.arange(110) * 1.9))), 8)), COAL * 0.8); b.add(block((0, 0.236, 0.0480), (0.0026, 0.0070, 0.0010), 0.0008, (-0.5, 0, 0)), STEEL)
    b.add(strap(trunk, [(math.sin(a) * 0.036, 0.266, math.cos(a) * 0.036) for a in np.linspace(0, TAU, 13)[:-1]], 0.0060, 0.0030, 0.0005, 80, True), HOOD)
    # Flasche mit Fuß, Netz aus Kratzern, Ventil und erster Stufe
    z = -0.1120; b.add(lathe([(0.0, -0.022), (0.036, -0.0215), (0.0435, -0.018), (0.0445, -0.010), (0.0445, 0.020), (0.0430, 0.022)], 56, (0, 0.028, z)), COAL * 1.3); b.add(lathe([(0.0425, 0.0), (0.0428, 0.060), (0.0428, 0.158), (0.0415, 0.170), (0.0375, 0.181), (0.0305, 0.190), (0.0220, 0.196), (0.0150, 0.199), (0.0135, 0.203), (0.0135, 0.207), (0, 0.207)], 64, (0, 0.028, z)), YELLOW)
    for h in (0.092, 0.168):
        b.add(lathe([(0.0430, -0.010), (0.0448, -0.0095), (0.0448, 0.0095), (0.0430, 0.010)], 64, (0, h, z)), COAL * 1.5); b.add(block((0.022, h, z - 0.0395), (0.0090, 0.0100, 0.0030), 0.0015, (0, math.pi - 0.52, 0)), STEEL * 0.9)
    top = 0.235; b.add(lathe([(0.0, 0), (0.0100, 0), (0.0104, 0.004), (0.0088, 0.008), (0.0088, 0.026), (0.0070, 0.029), (0, 0.029)], 28, (0, top, z)), STEEL); b.add(lathe([(0, -0.034), (0.0085, -0.034), (0.0092, -0.030), (0.0092, -0.019), (0.0050, -0.017), (0.0050, 0.012), (0, 0.012)], 28, (0, top + 0.016, z), "x", lambda a, h: 1 + (0.07 * np.cos(a * 9) if h < -0.018 else 0)), STEEL * 0.55)
    b.add(lathe([(0, 0.006), (0.0105, 0.006), (0.0118, 0.010), (0.0118, 0.022), (0.0090, 0.026), (0.0090, 0.034), (0, 0.035)], 32, (0, top + 0.016, z), "z"), STEEL)
    jet = (0.0, top + 0.016, z + 0.022)
    b.add(hose([(0.010, jet[1], jet[2]), (0.034, 0.268, -0.085), (0.066, 0.282, -0.040), (0.078, 0.268, 0.020), (0.060, 0.262, 0.066), (0.024, 0.2855, 0.081)], 0.0037, 90), COAL * 0.9); b.add(hose([(-0.010, jet[1] - 0.004, jet[2]), (-0.030, 0.262, -0.086), (-0.052, 0.268, -0.040), (-0.060, 0.254, 0.020), (-0.062, 0.215, 0.058), (-0.056, 0.165, 0.076)], 0.0064, 200, 46, 14), COAL * 0.9)
    b.add(block((-0.055, 0.148, 0.0775), (0.0062, 0.0175, 0.0060), 0.0025, (0.05, 0.2, 0.08)), COAL * 0.7); b.add(lathe([(0.0, 0.004), (0.0032, 0.0035), (0.0034, 0)], 16, (-0.0545, 0.156, 0.0832), "z"), paint("#a83226"))
    b.add(hose([(0.010, jet[1] - 0.008, jet[2] - 0.004), (0.050, 0.235, -0.100), (0.085, 0.170, -0.070), (0.092, 0.110, -0.010), (0.070, 0.098, 0.060), (0.034, 0.112, 0.0765)], 0.0033, 110), YELLOW * 0.9)
    b.add(lathe([(0, 0.013), (0.0100, 0.0125), (0.0128, 0.0095), (0.0140, 0.004), (0.0140, -0.003), (0.0105, -0.007), (0, -0.007)], 36, (0.026, 0.118, 0.0780), "z", lambda a, h: 1 + (0.025 * np.cos(a * 14) if h > 0.009 else 0)), YELLOW)   # der zweite Regler für den Notfall
    b.add(hose([(-0.010, jet[1] - 0.009, jet[2] - 0.004), (-0.050, 0.225, -0.100), (-0.088, 0.150, -0.070), (-0.090, 0.085, -0.010), (-0.070, 0.050, 0.055), (-0.046, 0.030, 0.0640)], 0.0032, 110), COAL * 0.9)
    b.add(block((-0.043, 0.014, 0.0660), (0.0125, 0.0215, 0.0062), 0.0045, (0.10, -0.2, 0.15)), COAL * 0.8); b.add(lathe([(0.0092, 0), (0.0092, 0.002), (0.0080, 0.0022), (0.0078, 0.0010), (0, 0.0010)], 32, (-0.0445, 0.021, 0.0725), "z"), np.concatenate([np.repeat([STEEL], 96, 0), np.repeat([paint("#d9dccf")], 64, 0)]))
    b.store("torso")


HK = 0.86   # der Kopf war für einen echten Menschen zu groß


def skull(p):
    x = np.abs(p[..., 0]); q = np.stack([x, p[..., 1], p[..., 2]], -1); return many([egg(q, (0, 0.066, -0.006), (0.0500, 0.0560, 0.0590)), egg(q, (0, 0.036, 0.014), (0.0390, 0.0420, 0.0430)), cone(q, (0, 0.030, -0.006), (0, -0.040, -0.002), 0.0370, 0.0400)], 0.018)


def lerp3(a, b, t): t = np.asarray(t)[:, None]; return np.asarray(a) * (1 - t) + np.asarray(b) * t


def skinned(h, want, level):
    """Haut eines Menschen aus humans.py als Zahlen: Ecken, Dreiecke, Richtungen und Ort auf dem Hautfoto"""
    import bpy
    from humans import solid
    p, faces, uv = h.part(want); o = solid("haut", p, faces, uv, bpy.data.materials.new("haut"), level); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); m.calc_loop_triangles(); n = len(m.vertices); q = np.empty(n * 3, np.float32); m.vertices.foreach_get("co", q); r = np.empty(n * 3, np.float32); m.vertices.foreach_get("normal", r)
    f = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get("vertices", f); on = np.empty(len(m.loops), np.int32); m.loops.foreach_get("vertex_index", on); at = np.empty(len(m.loops) * 2, np.float32); m.uv_layers[0].data.foreach_get("uv", at); spot = np.zeros((n, 2)); spot[on] = at.reshape(-1, 2); e.to_mesh_clear(); bpy.data.objects.remove(o)
    turn = lambda q: np.stack([q[:, 0], q[:, 2], -q[:, 1]], 1).astype(float); return turn(q.reshape(-1, 3)), f.reshape(-1, 3), turn(r.reshape(-1, 3)), spot


def photo_(path, uv):
    """Farbe des Fotos an jedem Ort, linear"""
    import bpy
    i = bpy.data.images.load(path); w, h = i.size; a = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(a); a = a.reshape(h, w, 4)[..., :3]; x, y = np.clip(uv[:, 0] * w - 0.5, 0, w - 1.001), np.clip(uv[:, 1] * h - 0.5, 0, h - 1.001); j, k = x.astype(int), y.astype(int); u, v = (x - j)[:, None], (y - k)[:, None]
    c = (a[k, j] * (1 - u) + a[k, j + 1] * u) * (1 - v) + (a[k + 1, j] * (1 - u) + a[k + 1, j + 1] * u) * v; return np.where(c > 0.04, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)


def make_head():
    b = Build(); face = lambda p: np.hypot(p[..., 0] / 0.0335, (p[..., 1] - 0.0455) / 0.0400) - 1
    # Ein echtes Gesicht aus den Daten von MakeHuman (siehe humans.py). Q: Meter eines Menschen im Maß des Tauchers
    from humans import Human, distance, ROOT
    Q = 0.56; to = lambda q: q * Q + [0, 0.0660, 0.0010]; M = "macrodetails/"
    h = Human([(M + "caucasian-female-young", 0.55), (M + "caucasian-male-young", 0.45), (M + "universal-female-young-averagemuscle-averageweight", 0.55), (M + "universal-male-young-averagemuscle-averageweight", 0.45)])
    hp, hf, _, _ = skinned(h, lambda q: (q[:, 1] > -0.200) & (np.abs(q[:, 0]) < 0.115), 1); real_ = distance(hp, hf, (-0.115, -0.190, -0.150), (0.115, 0.150, 0.130)); real = lambda p: real_((p.reshape(-1, 3) - [0, 0.0660, 0.0010]) / Q).reshape(p.shape[:-1]) * Q
    bare = lambda p: mix(skull(p), real(p) - 0.0008, 0.006)
    hood = lambda p: bare(p) - 0.0030 - 0.0007 * fbm(p * 45, 3, 3) - folds(p, 30, 26, 0.0011, 5, smooth(p[..., 1], 0.012, -0.010)) + 0.030 * smooth(face(p), 0.03, -0.05) * (p[..., 2] > 0)
    m = net(hood, (-0.07, -0.045, -0.08), (0.07, 0.135, 0.075), 0.0018, 24000); b.add(m, HOOD)
    fp, ff, fn, fuv = skinned(h, lambda q: (q[:, 1] > -0.150) & (np.abs(q[:, 0]) < 0.095) & (q[:, 2] > 0.005), 2); tone = photo_(f"{ROOT}/skins/onlytheghosts_middle_aged_eurasian_female/middleage_eurasian_female_diffuse.png", fuv)
    brow = lambda q: np.exp(-(np.abs(q[:, 1] - 0.0205 - 0.05 * np.abs(q[:, 0]) + 44 * np.clip(np.abs(q[:, 0]) - 0.030, 0, 1) ** 2) / 0.0030) ** 2) * (np.abs(q[:, 0]) > 0.011) * (np.abs(q[:, 0]) < 0.047) * (q[:, 2] > 0.045)
    tone = tone * (1 - 0.62 * brow(fp))[:, None]; lid = 0.62 * np.exp(-(np.hypot((np.abs(fp[:, 0]) - h.gap) / 0.024, fp[:, 1] / 0.017)) ** 4)[:, None]; tone = tone * (1 - lid) + np.median(tone, axis=0) * (tone.mean(1, keepdims=True) / np.median(tone.mean(1))) ** 0.8 * lid; pores = 1 + 0.10 * fbm(fp * 420, 3, 2); b.add(Mesh(to(fp), ff), tone * pores[:, None], 0.45)
    g = np.random.default_rng(3); w = brow(fp); at = g.choice(len(fp), 1000, p=w / w.sum())
    for i in at:
        q = fp[i] + g.normal(0, 0.0004, 3); d = fn[i] * 0.35 + [np.sign(q[0]) * 1.0, 0.30 - 14 * max(abs(q[0]) - 0.028, 0), -0.25]; d /= np.linalg.norm(d); long = g.uniform(0.005, 0.0085); c = np.array([q + d * long * t + fn[i] * 0.0011 * math.sin(t * 2.4) for t in (0, 0.35, 0.7, 1)]); b.add(tri(tube(to(c), np.array([1.0, 0.95, 0.7, 0.15]) * 0.00011, 3)), paint("#33241a") * g.uniform(0.7, 1.4), 0.45)
    for s in (-1, 1):   # Augen: Lederhaut mit Äderchen, dunkler Rand der Iris, strahlige Fasern, Hornhaut leicht gewölbt
        at = np.array([s * h.gap, 0.0005, 0.0705]); rows, side = 70, 96; rim_ = np.linspace(0, 1, rows) ** 1.15 * 2.0; tt = np.arange(side) * TAU / side; R, A = np.meshgrid(rim_, tt, indexing="ij"); far = np.sin(np.minimum(R, math.pi / 2)) * 0.0121; bump = 0.0009 * np.exp(-(far / 0.0052) ** 4)
        q = np.stack([np.sin(R) * np.cos(A), np.sin(R) * np.sin(A), np.cos(R)], -1) * (0.0121 + bump)[..., None]; q = q.reshape(-1, 3); far = np.where(R > math.pi / 2, 0.02, far).ravel(); ang = A.ravel(); fibre = fbm(np.stack([np.cos(ang) * 7, np.sin(ang) * 7, far * 260], 1), 4, 5); vein = np.clip(fbm(q * 900 + 5, 3, 6), 0, 1) * smooth(far, 0.0075, 0.012)
        iris = lerp3(paint("#5d6f5c"), paint("#8a7446"), np.exp(-((far - 0.0030) / 0.0011) ** 2)) * (0.75 + 0.9 * fibre)[:, None] * (1 - 0.75 * smooth(far, 0.0050, 0.0060))[:, None]; white = lerp3(paint("#cfc6bb"), paint("#b2645a"), np.clip(vein * 0.8, 0, 0.6)); k = smooth(far, 0.0057, 0.0063)[:, None]; tint = (np.clip(iris, 0.004, 1) * (1 - k) + white * k) * (0.02 + 0.98 * smooth(far, 0.0019, 0.0022))[:, None]
        f = [(i * side + j, (i + 1) * side + j, (i + 1) * side + (j + 1) % side, i * side + (j + 1) % side) for i in range(rows - 1) for j in range(side)]; b.add(tri(Mesh(to(q + at), f)), tint, 0.5)
    edge = solve(hood, curve([(math.cos(a) * 0.0345, 0.0455 + math.sin(a) * 0.0388, 0.045) for a in np.linspace(0, TAU, 17)[:-1]], 90, True), 0.0002)[0]; edge = np.concatenate([edge, edge[:1]]); b.add(tri(tube(edge, np.full(len(edge), 0.0024), 10, cap=False)), COAL)
    top = curve([(0, 0.004 + 0.0, -0.05), (0, 0.10, -0.055), (0, 0.13, -0.01), (0, 0.105, 0.045)], 70); top = solve(hood, top, 0.0002)[0]; b.add(tri(tube(top, np.full(70, 0.0011), 6)), COAL * 1.8)
    # Maske: Dichtrand am Gesicht, Rahmen, Nasenerker, Band rund um den Kopf
    rim = lambda p: slab(p, (0, 0.0660, 0.0600), (0.0430, 0.0245, 0.0125), 0.0170)
    def mask(p): outer = rim(p); inner = slab(p, (0, 0.0660, 0.0600), (0.0385, 0.0200, 0.0500), 0.0140); nose = cone(p, (0, 0.058, 0.0610), (0, 0.0435, 0.0640), 0.0075, 0.0125); hollow = both(outer, -inner, 0.002); return mix(hollow, both(nose, -(nose + 0.0022), 0.001), 0.003)
    b.add(net(mask, (-0.05, 0.03, 0.04), (0.05, 0.10, 0.085), 0.0013, 9000), COAL * 0.75, 0.3)
    # Dichtlippe aus Silikon: reicht vom Rahmen bis an die Haut
    lip = lambda p: both(both(slab(p, (0, 0.0660, 0.0350), (0.0400, 0.0218, 0.0300), 0.0150), -slab(p, (0, 0.0660, 0.0350), (0.0382, 0.0200, 0.0500), 0.0138), 0.0006), -(np.minimum(real(p), hood(p)) + 0.0004), 0.0008); b.add(net(lip, (-0.05, 0.03, 0.0), (0.05, 0.10, 0.07), 0.0011, 9000), COAL * 0.9, 0.3)
    line = np.array([(0.0418 * np.sign(math.cos(a)) * abs(math.cos(a)) ** 0.55, 0.0660 + 0.0233 * np.sign(math.sin(a)) * abs(math.sin(a)) ** 0.62, 0.0722) for a in np.linspace(0, TAU, 97)]); line[:, 2] -= 0.006 * (np.abs(line[:, 0]) / 0.042) ** 2.2; b.add(tri(tube(line, np.full(97, 0.0023), 10, cap=False)), YELLOW * 0.9)
    ring = lambda p: hood(p); b.add(strap(ring, [(math.sin(a) * 0.056, 0.067 + 0.006 * (1 - math.cos(a)), -0.006 + math.cos(a) * 0.060) for a in np.linspace(0.85, TAU - 0.85, 15)], 0.0062, 0.0024, 0.0006, 110), COAL * 1.1)
    for s in (-1, 1): b.add(block((s * 0.0460, 0.0665, 0.0480), (0.0030, 0.0072, 0.0082), 0.0018, (0, s * 0.35, 0)), COAL * 1.5)
    # Atemregler im Mund
    at = (0, 0.0190, 0.0660); b.add(lathe([(0, 0.0214), (0.0040, 0.0214), (0.0050, 0.0208), (0.0054, 0.0194), (0.0062, 0.0194), (0.0066, 0.0204), (0.0094, 0.0200), (0.0098, 0.0189), (0.0106, 0.0189), (0.0110, 0.0197), (0.0136, 0.0188), (0.0150, 0.0176), (0.0154, 0.0164), (0.0168, 0.0150), (0.0180, 0.0110), (0.0180, 0.0040), (0.0150, 0.0, ), (0.0095, -0.0030), (0.0080, -0.0120), (0, -0.0120)], 96, at, "z", lambda a, h: 1 + (0.02 * np.cos(a * 24) if 0.0145 < h < 0.0180 else 0)), COAL * 1.1)
    b.add(lathe([(0.0183, 0.0095), (0.0192, 0.0090), (0.0192, 0.0066), (0.0183, 0.0060)], 48, at, "z"), STEEL); b.add(net(lambda p: mix(slab(p, (0, 0.0040, 0.0700), (0.0240, 0.0050, 0.0060), 0.0045), cone(p, (0, 0.012, 0.072), (0, 0.004, 0.070), 0.009, 0.008), 0.006), (-0.03, -0.006, 0.055), (0.03, 0.022, 0.085), 0.0016, 2200), COAL * 0.9, 0.3)
    b.add(lathe([(0, 0.030), (0.0045, 0.030), (0.0052, 0.027), (0.0052, 0.017), (0, 0.017)], 20, (0, 0.0190, 0.0725), "x"), STEEL)
    b.add(net(lambda p: slab(p, (0, 0.0215, 0.0520), (0.0095, 0.0042, 0.0085), 0.0035), (-0.013, 0.014, 0.040), (0.013, 0.029, 0.064), 0.0011, 1200), COAL * 1.4, 0.3)   # Mundstück zwischen den Lippen
    for m in b.parts: m.p = m.p * HK + [0, 0.004, 0]
    b.store("head", 0.035)


def make_visor():
    n, m = 24, 48; b = Build(); p = [(0, 0.0660, 0.0712)]
    for i in range(1, n + 1):
        for k in range(m): a = k / m * TAU; q = i / n; x = 0.0412 * np.sign(math.cos(a)) * abs(math.cos(a)) ** 0.55 * q; y = 0.0228 * np.sign(math.sin(a)) * abs(math.sin(a)) ** 0.62 * q; p.append((x, 0.0660 + y, 0.0712 - 0.0058 * (abs(x) / 0.042) ** 2.2))
    f = [(0, 1 + k, 1 + (k + 1) % m) for k in range(m)] + [(1 + (i - 1) * m + k, 1 + i * m + k, 1 + i * m + (k + 1) % m, 1 + (i - 1) * m + (k + 1) % m) for i in range(1, n) for k in range(m)]
    mesh = tri(Mesh(np.array(p) * HK + [0, 0.004, 0], f)); b.add(mesh, np.ones(3)); b.store("visor", 0.001)


def upper(p): return many([cone(p, (0, 0.0, 0), (0, -0.050, 0.001), 0.0350, 0.0300), cone(p, (0, -0.045, 0.006), (0, -0.075, 0.005), 0.0245, 0.0215), cone(p, (0, -0.030, -0.007), (0, -0.080, -0.004), 0.0250, 0.0210), cone(p, (0, -0.05, 0), (0, -0.118, 0), 0.0280, 0.0245)], 0.016)


def make_arm():
    b = Build(); y = lambda p: p[..., 1]; field = lambda p: upper(p) - folds(p, 26, 30, 0.0022, 11, smooth(y(p), -0.055, -0.092) + 0.45 * smooth(y(p), -0.032, -0.005)) - 0.0010 * fbm(p * 40, 3, 4) - 0.0008 * ridge(np.abs(p[..., 0]) - 0.35 * np.abs(p[..., 2]) - 0.0138)
    m = net(field, (-0.045, -0.15, -0.045), (0.045, 0.045, 0.045), 0.0017, 11000); h = m.p[:, 1]; outer = smooth(np.abs(m.p[:, 0]) - 0.35 * np.abs(m.p[:, 2]), 0.013, 0.0145)[:, None]; b.add(m, SUIT * (1 - outer) + COAL * outer)
    b.store("arm")


def make_boot():
    """Füßling mit Profilsohle, wenn die Flossen aus sind"""
    b = Build(); boot = lambda p: many([cone(p, (0, 0.0, 0), (0, -0.010, -0.002), 0.0238, 0.0238), cone(p, (0, -0.012, -0.010), (0, -0.016, 0.055), 0.0215, 0.0185, (1.05, 0.88, 1)), cone(p, (0, -0.018, 0.045), (0, -0.021, 0.074), 0.0195, 0.0150, (1.15, 0.78, 1))], 0.012) - 0.0008 * fbm(p * 45, 3, 3) - folds(p, 30, 38, 0.0009, 61, smooth(p[..., 1], -0.030, -0.020) * smooth(p[..., 1], -0.002, -0.010))
    b.add(net(lambda p: both(boot(p), -0.0330 - p[..., 1], 0.003), (-0.04, -0.045, -0.045), (0.04, 0.060, 0.10), 0.0018, 7000), COAL * 1.15)
    sole = lambda p: both(both(boot(p) - 0.0022, p[..., 1] + 0.0225, 0.001), -0.0370 - p[..., 1] + 0.0022 * (np.sin(p[..., 2] * 620) > 0.2) * (p[..., 1] < -0.030), 0.0006); b.add(net(sole, (-0.045, -0.045, -0.05), (0.045, -0.015, 0.10), 0.0014, 9000), COAL * 0.8, 0.3)
    b.add(strap(boot, [(-0.022, -0.012, 0.020), (0, 0.006, 0.030), (0.022, -0.012, 0.020)], 0.0050, 0.0018, 0.0003, 50), COAL * 1.6); b.store("boot")


def lower(p): return many([cone(p, (0, 0.004, 0), (0, -0.028, -0.001), 0.0262, 0.0275), cone(p, (0, -0.028, -0.003), (0, -0.094, 0), 0.0262, 0.0165)], 0.012)


def make_hand():
    b = Build(); y = lambda p: p[..., 1]; field = lambda p: lower(p) - folds(p, 28, 32, 0.0022, 21, smooth(y(p), -0.038, -0.002) + 0.4 * smooth(y(p), -0.060, -0.070) * smooth(y(p), -0.079, -0.074)) - 0.0009 * fbm(p * 45, 3, 6) + 0.0035 * smooth(y(p), -0.0775, -0.0830)   # im Handschuh schmaler, sonst bricht der Ärmel durch
    m = net(field, (-0.035, -0.105, -0.035), (0.035, 0.035, 0.035), 0.0016, 9000); pad = smooth(m.p[:, 1], -0.024, -0.020)[:, None] * smooth(-m.p[:, 2], -0.004, 0.0)[:, None]; b.add(m, SUIT * (1 - pad) + COAL * pad)
    def glove(p):
        palm = many([slab(p, (0, -0.1130, 0), (0.0088, 0.0190, 0.0175), 0.0080), cone(p, (0, -0.070, 0), (0, -0.102, 0), 0.0222, 0.0158, (0.95, 1, 1.03))], 0.010); digits = []
        for i, (z, long, r) in enumerate([(0.0135, 0.0320, 0.00560), (0.0046, 0.0365, 0.00575), (-0.0044, 0.0340, 0.00555), (-0.0130, 0.0270, 0.00500)]):
            a = np.array([0.0, -0.1290, z]); c = a + [-0.0018, -long * 0.42, z * 0.05]; d = c + [-0.0060, -long * 0.34, z * 0.03]; e = d + [-0.0080, -long * 0.22, 0]; digits.append(many([cone(p, a, c, r * 1.05, r), cone(p, c, d, r, r * 0.94), cone(p, d, e, r * 0.94, r * 0.84)], 0.0022))
        thumb = many([cone(p, (0, -0.099, 0.0120), (-0.004, -0.113, 0.0265), 0.0085, 0.0068), cone(p, (-0.004, -0.113, 0.0265), (-0.007, -0.128, 0.0310), 0.0066, 0.0056)], 0.004); hand = digits[0]
        for d in digits[1:]: hand = np.minimum(hand, d)
        return mix(mix(palm, hand, 0.0050), thumb, 0.0070) - 0.0005 * fbm(p * 90, 2, 3) - folds(p, 40, 60, 0.0007, 31, smooth(y(p), -0.112, -0.098) * smooth(y(p), -0.082, -0.088)) - 0.0008 * np.exp(-((y(p) + 0.0800) / 0.0014) ** 2)
    g = net(lambda p: both(glove(p), y(p) + 0.0780, 0.0016), (-0.030, -0.175, -0.030), (0.030, -0.070, 0.042), 0.00125, 14000); w = Build(); inner = smooth(-g.p[:, 0], 0.0045, 0.0060)[:, None] * smooth(-g.p[:, 1], 0.103, 0.106)[:, None]; w.add(g, COAL * (1.0 + 0.9 * inner))
    w.add(strap(lambda p: glove(p), [(math.sin(a) * 0.019, -0.0930, math.cos(a) * 0.019) for a in np.linspace(0, TAU, 13)[:-1]], 0.0042, 0.0014, 0.0003, 60, True), COAL * 1.8); w.parts = [Mesh(q.p + [0, 0.093, 0], q.f) for q in w.parts]; w.store("glove", 0.03)   # sitzt am Handgelenk, das sich in Tiefsee beugt
    b.add(strap(field, [(math.sin(a) * 0.021, -0.0720, math.cos(a) * 0.021) for a in np.linspace(0, TAU, 13)[:-1]], 0.0052, 0.0014, 0.0003, 60, True), COAL * 1.4); b.add(lathe([(0.0125, 0.0), (0.0130, 0.003), (0.0125, 0.0068), (0.0112, 0.0075), (0.0108, 0.0062), (0, 0.0062)], 36, (0.0195, -0.0720, 0), "x"), np.concatenate([np.repeat([COAL * 1.3], 36 * 4, 0), np.repeat([paint("#5f7f78")], 72, 0)]))   # Tauchcomputer
    b.store("hand", 0.03)


def thigh_(p): return many([cone(p, (0, 0.0, 0), (0, -0.060, 0.002), 0.0470, 0.0440), cone(p, (0, -0.030, 0.010), (0, -0.120, 0.006), 0.0360, 0.0290), cone(p, (0, -0.030, -0.010), (0, -0.130, -0.005), 0.0360, 0.0270), cone(p, (0, -0.10, 0), (0, -0.168, 0.001), 0.0360, 0.0320)], 0.018)


def make_thigh(knife=False):
    b = Build(); y = lambda p: p[..., 1]; field = lambda p: thigh_(p) - folds(p, 20, 24, 0.0026, 41, smooth(y(p), -0.095, -0.145) + 0.7 * smooth(y(p), -0.040, 0.0)) - 0.0011 * fbm(p * 34, 3, 8) - 0.0009 * ridge(np.abs(p[..., 0]) - 0.30 * np.abs(p[..., 2]) - 0.0248)
    m = net(field, (-0.06, -0.21, -0.06), (0.06, 0.055, 0.06), 0.0020, 13000); x = np.abs(m.p[:, 0]); side = smooth(x - 0.30 * np.abs(m.p[:, 2]), 0.024, 0.0255)[:, None]; b.add(m, SUIT * (1 - side) + COAL * side)
    pocket = net(lambda p: both(both(field(p) - 0.0060, -(field(p) - 0.0002), 0.002), slab(p, (-0.045 if knife else 0.045, -0.082, 0), (0.030, 0.030, 0.026), 0.006), 0.003), (-0.06, -0.12, -0.04), (0.06, -0.04, 0.04), 0.0020, 4000); b.add(pocket, COAL * 1.2, 0.15)
    if knife:
        b.add(block((0.0490, -0.088, 0), (0.0045, 0.034, 0.0105), 0.0030), COAL * 0.8); b.add(block((0.0490, -0.038, 0), (0.0050, 0.017, 0.0080), 0.0032), YELLOW * 0.85); b.add(block((0.0490, -0.0545, 0), (0.0052, 0.0022, 0.0130), 0.0012), STEEL)
        for h in (-0.066, -0.108): b.add(strap(field, [(math.sin(a) * 0.042, h, math.cos(a) * 0.042) for a in np.linspace(0, TAU, 13)[:-1]], 0.0050, 0.0016, 0.0004, 80, True), COAL * 1.5)
    b.store("thigh_knife" if knife else "thigh")


def calf(p): return many([cone(p, (0, 0.002, 0.001), (0, -0.030, 0.001), 0.0325, 0.0300), cone(p, (0, -0.028, -0.009), (0, -0.080, -0.006), 0.0275, 0.0235), cone(p, (0, -0.02, 0.004), (0, -0.165, 0.0), 0.0275, 0.0205)], 0.016)


def make_shin():
    b = Build(); y = lambda p: p[..., 1]; knee = lambda p: egg(p, (0, -0.004, 0.022), (0.0235, 0.0300, 0.0150))
    field = lambda p: mix(calf(p), knee(p), 0.008) - folds(p, 20, 26, 0.0022, 51, smooth(y(p), -0.120, -0.150) + 0.8 * smooth(y(p), -0.034, -0.004) * (p[..., 2] < 0.008)) - 0.0010 * fbm(p * 38, 3, 9) - 0.0008 * ridge(-p[..., 2] - 0.0138) * (np.abs(p[..., 0]) > 0.006)
    m = net(field, (-0.045, -0.175, -0.048), (0.045, 0.045, 0.048), 0.0018, 11000); pad = smooth(-knee(m.p), -0.0035, -0.0022) * (0.85 + 0.35 * (np.sin(m.p[:, 1] * 900) > 0)); pad = np.clip(pad, 0, 1)[:, None]; back = smooth(-m.p[:, 2], 0.013, 0.0145)[:, None]; c = SUIT * (1 - back) + COAL * back; b.add(m, c * (1 - pad) + COAL * pad)
    # Der Schaft des Füßlings gehört zum Unterschenkel und endet als Kugel um den Knöchel. Der Fuß trägt dieselbe Kugel: So passt es bei jedem Winkel
    shaft = lambda p: cone(p, (0, -0.126, 0.0004), (0, -0.165, 0), 0.0243, 0.0240) - 0.0004 * fbm(p * 45, 3, 3) - folds(p, 30, 38, 0.0007, 61, smooth(p[..., 1], -0.166, -0.156) * smooth(p[..., 1], -0.138, -0.146))
    b.add(net(lambda p: both(shaft(p) - 0.0011 * np.exp(-((p[..., 1] + 0.1315) / 0.0018) ** 2), p[..., 1] + 0.1290, 0.0024), (-0.032, -0.195, -0.032), (0.032, -0.120, 0.032), 0.0016, 6000), COAL * 1.15); b.store("shin")


def make_foot():
    b = Build(); boot = lambda p: many([cone(p, (0, 0.0, 0), (0, -0.010, -0.002), 0.0238, 0.0240), cone(p, (0, -0.012, -0.010), (0, -0.016, 0.055), 0.0215, 0.0185, (1.05, 0.88, 1)), cone(p, (0, -0.018, 0.045), (0, -0.021, 0.078), 0.0195, 0.0140, (1.15, 0.72, 1))], 0.012) - 0.0004 * fbm(p * 45, 3, 3)
    b.add(net(boot, (-0.04, -0.045, -0.045), (0.04, 0.045, 0.10), 0.0018, 9000), COAL * 1.15)
    # Flosse: Fußtasche, Blatt mit Rippen, drei Schlitze für das Wasser, hinten ausgeschnitten
    drop = lambda z: -0.0270 - 0.05 * np.maximum(0, z - 0.06) - 0.35 * np.maximum(0, z - 0.10) ** 2; wide = lambda z: 0.0300 + 0.020 * smooth(z, 0.05, 0.20) + 0.004 * np.sin(np.clip((z - 0.05) / 0.19, 0, 1) * math.pi)
    def blade(p):
        x, z = np.abs(p[..., 0]), p[..., 2]; h = p[..., 1] - drop(z); w = wide(z); end = 0.236 - 0.016 * np.exp(-(x / 0.018) ** 2) - 0.006 * (x / 0.05) ** 2; thick = 0.0021 - 0.0010 * smooth(z, 0.10, 0.23) + 0.0011 * np.exp(-((x - 0.019) / 0.0022) ** 2) * smooth(z, 0.235, 0.18) + 0.0008 * np.exp(-((x - 0.031) / 0.0018) ** 2) * smooth(z, 0.235, 0.17)
        plate = both(both(np.abs(h) - thick, x - w, 0.0012), both(z - end, 0.045 - z, 0.001), 0.0012); rail = cone(np.stack([x - w + 0.0010, h, z], -1), (0, 0, 0.045), (0, 0, 0.226), 0.0052, 0.0024, (0.62, 1.35, 1)); slits = np.minimum.reduce([slab(np.stack([x, h, z], -1), (c, 0, 0.100), (0.0040, 0.02, 0.0085), 0.0035) for c in (0.0, 0.0125, 0.0250)]); return mix(both(plate, -slits, 0.0012), rail, 0.0015)
    field = lambda p: both(np.abs(p[..., 0]) - wide(p[..., 2]) + 0.0072, 0.1140 - p[..., 2], 0.004)   # das gelbe Blatt sitzt als eigenes Teil im schwarzen Rahmen: So bleibt die Kante scharf
    b.add(net(lambda p: both(blade(p), -field(p) - 0.0010, 0.0003), (-0.062, -0.062, 0.040), (0.062, 0.0, 0.242), 0.00135, 13000), COAL * 1.1, 0.3); b.add(net(lambda p: both(blade(p) - 0.00025, field(p), 0.0004), (-0.062, -0.062, 0.105), (0.062, 0.0, 0.242), 0.00135, 12000), YELLOW * 0.95, 0.3)
    pocket = lambda p: both(both(boot(p) - 0.0040, -(boot(p) - 0.0002), 0.001), both(both(0.008 - p[..., 2], p[..., 1] + 0.0030 + 0.10 * np.maximum(0, 0.040 - p[..., 2]), 0.004), p[..., 2] - 0.082, 0.002), 0.002); b.add(net(pocket, (-0.045, -0.05, 0.0), (0.045, 0.012, 0.09), 0.0017, 6000), COAL * 0.9, 0.3)
    b.add(strap(boot, [(0.024, -0.016, 0.018), (0.024, -0.012, -0.010), (0.012, -0.008, -0.030), (-0.012, -0.008, -0.030), (-0.024, -0.012, -0.010), (-0.024, -0.016, 0.018)], 0.0045, 0.0022, 0.0004, 70), COAL * 1.6)
    for s in (-1, 1): b.add(block((s * 0.0265, -0.0160, 0.016), (0.0024, 0.0056, 0.0085), 0.0016), YELLOW * 0.8)
    b.store("foot")


if __name__ == "__main__":
    for job in JOBS or ["torso", "head", "visor", "arm", "hand", "thigh", "thigh_knife", "shin", "foot", "boot"]:
        globals()["make_thigh"](True) if job == "thigh_knife" else globals()[f"make_{job}"]()
