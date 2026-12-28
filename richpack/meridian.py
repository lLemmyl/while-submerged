"""Die Meridian für die Stufe „Tiefsee“: genietete Platten, die übereinandergreifen, Beulen zwischen den Spanten, Rostfahnen unter den Nieten, eine Reling, die dem Rumpf folgt, Sehrohr, Gräting und Bewuchs aus Tausenden kleinen Tieren.
blender -b -P richpack/meridian.py -- FORMEN ZIEL [hull rail growth]     Maße wie submarine() in web/js/nature.js: Bug nach +x, oben y"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import diver as d
JOBS_, d.JOBS = d.JOBS, ["nothing"]
from diver import STEEL, TAU, block, curve, hose, lathe, paint, tri  # noqa: E402
from forms import Mesh, fbm, normals, shade, smooth, tube  # noqa: E402
import fouling  # noqa: E402
from fouling import stamp  # noqa: E402

HULL, DARK, PALE, BRASS, RUST = map(paint, ("#7a3f2e", "#2b2f33", "#9aa39c", "#b08a48", "#6d3a20"))
V = lambda *q: np.array(q, float)
rnd = np.random.default_rng(3)

# ------------------------------------------------------------------------------------------------ Der Umriss
_raw = [(-3.30, 0.0), (-3.20, 0.16), (-2.70, 0.30), (-1.70, 0.62), (-0.60, 0.80), (0.80, 0.82), (1.90, 0.80), (2.60, 0.68), (3.05, 0.42), (3.20, 0.0)]
_line = curve([(x, r, 0) for x, r in [(-3.20, -0.16)] + _raw + [(3.05, -0.42)]], 6000)[:, :2]; _line = _line[(_line[:, 1] >= 0)]
_s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(_line, axis=0), axis=1))]); LONG = _s[-1]
at_s = lambda s: (np.interp(s, _s, _line[:, 0]), np.interp(s, _s, _line[:, 1]))
s_of = lambda x: np.interp(x, _line[:, 0], _s)
radius = lambda x: np.interp(x, _line[:, 0], _line[:, 1])
FRAMES = [-2.95, -2.68, -2.42, -2.16, -1.90, -1.65, -1.40, -1.21, -0.64, -0.02, 0.60, 1.22, 1.80, 2.05, 2.30, 2.55, 2.80, 3.00]
SEAMS = [0.30, 0.61, 1.52, 1.93, 2.36, 2.78]   # Winkel, an denen ein Plattengang endet, auf jeder Seite
RAISED = [1, 0, 1, 0, 1, 0, 1]                 # welche Gänge außen liegen: oben, …, Kiel
BUTTS = [[-2.30, -1.05, 1.42, 2.62], [-1.80, 0.60, 2.30], [-2.05, -1.30, 1.92, 2.72], [-2.45, -0.64, 0.94, 2.42], [-1.55, 0.28, 1.62, 2.80], [-2.20, -0.95, 0.60, 2.05], [-1.70, 0.00, 1.40, 2.55]]
PLATE = 0.0085
PORTS = [(-0.95 + 0.62 * i, 0.3, 0.775) for i in range(5)]


def ports(x, a):   # Abstand zur Mitte des nächsten Bullauges, auf dem Rumpf gemessen
    return np.min([np.hypot(x - q[0], (np.abs(a) - 1.2) * 0.82) for q in PORTS], 0)


def lift(x, a):
    """Wie weit das Blech hier außen oder innen liegt"""
    b = np.abs(a); row = np.searchsorted(SEAMS, b); up = np.array(RAISED, float)[row] * PLATE; r = np.maximum(radius(x), 0.05)
    out = up - 0.0
    for k, xs in enumerate(BUTTS):   # Stöße der Platten: eine feine Fuge
        for q in xs: out = out - 0.0045 * np.exp(-((x - q) / 0.0022) ** 2) * (row == k)
    near = np.array(FRAMES); i = np.clip(np.searchsorted(near, x), 1, len(near) - 1); a0, a1 = near[i - 1], near[i]; t = np.clip((x - a0) / (a1 - a0), 0, 1); wide = a1 - a0
    lane = np.sin(np.pi * np.clip((b - np.concatenate([[0], SEAMS])[row]) / (np.concatenate([SEAMS, [math.pi]])[row] - np.concatenate([[0], SEAMS])[row]), 0, 1)) ** 0.7; lane = np.where(row == 0, 1.0, lane)
    q = np.stack([x * 1.3, np.cos(a) * r * 1.3, np.sin(a) * r * 1.3], 1); many = 0.35 + 1.3 * np.clip(fbm(q + 3, 2, 21) + 0.45, 0, 1); calm = smooth(ports(x, a), 0.17, 0.32)
    out -= 0.0125 * np.sin(np.pi * t) ** 1.2 * lane * many * np.minimum(1, wide / 0.3) * smooth(r, 0.12, 0.35) * calm   # zwischen den Spanten ist das Blech eingedrückt
    out += (0.0050 * fbm(q * 2.4 + 9, 3, 22) + 0.0018 * fbm(q * 9 + 2, 2, 23)) * (0.3 + 0.7 * calm)
    for (hx, ha, hr, deep) in ((2.62, 1.35, 0.17, 0.030), (-1.75, -1.0, 0.16, 0.022), (1.15, 2.15, 0.20, 0.020), (-0.35, 0.44, 0.10, 0.013), (0.25, -2.0, 0.22, 0.022), (2.15, -0.75, 0.13, 0.018)): out -= deep * np.exp(-((((x - hx) ** 2 + ((a - ha) * r) ** 2) / hr ** 2) ** 1.3)) * calm   # hier hat sie sich gestoßen
    return out


def skin(x, a, out=0.0, plain=False):
    """Punkt auf dem Rumpf und wohin er schaut. a: 0 = oben, 90 Grad = zur Kamera"""
    x, a = np.broadcast_arrays(np.asarray(x, float), np.asarray(a, float)); shape = x.shape; x, a = x.ravel(), a.ravel(); r = radius(x); e = 0.004; slope = (radius(x + e) - radius(x - e)) / (2 * e); n = np.stack([-slope, np.cos(a), np.sin(a)], 1); n /= np.linalg.norm(n, axis=1, keepdims=True)
    p = np.stack([x, np.cos(a) * r, np.sin(a) * r], 1) + n * (np.asarray(out) + (0 if plain else lift(x, a)))[..., None]; return p.reshape(shape + (3,)), n.reshape(shape + (3,))


TOWER = lambda y: 0.44 - 0.08 * (y - 0.605) / 0.95
def wall(a, y, out=0.0):
    a, y = np.broadcast_arrays(np.asarray(a, float), np.asarray(y, float)); r = TOWER(y); p = np.stack([0.45 + 1.7 * r * np.cos(a), y, 0.85 * r * np.sin(a)], -1); n = np.stack([np.cos(a) / 1.7, np.full(a.shape, 0.084), np.sin(a) / 0.85], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); return p + n * np.asarray(out)[..., None], n
def foot(a):
    y = 0.7
    for _ in range(14): y = math.sqrt(max(0.0, 0.82 ** 2 - wall(a, y)[0][2] ** 2))
    return y


class Ship:
    """Sammelt Teile. run = Rostfahne je Ecke"""
    def __init__(self): self.done = []
    def put(self, m, color, dent=0.0, run=0.0, most=None):
        f = np.asarray(m.f if isinstance(m.f, np.ndarray) else tri(m).f, int); p = np.asarray(m.p, float)
        if most: from workshop import split; p, _, f = split(p, np.zeros((len(p), 3)), f, most)
        if dent: p = p + normals(Mesh(p, f)) * (fbm(p * 7 + 1.3, 3, 5) * dent * 2)[:, None]
        self.raw(p, f, np.broadcast_to(np.asarray(color, float), (len(p), 3)), run); return p
    def raw(self, p, f, c, run=0.0): self.done.append((p, np.asarray(f, int), np.array(c, float), np.broadcast_to(np.asarray(run, float), (len(p),)).copy()))
    def many(self, form, at, way, size, spin, color, run=0.0): q = stamp(*form[:2], at, way, size, spin, color, form[2] if len(form) > 2 else None); self.raw(q[0], q[1], q[2], run)
    def all(self):
        n, F = 0, []
        for p, f, *_ in self.done: F.append(f + n); n += len(p)
        return np.concatenate([q[0] for q in self.done]), np.concatenate(F), np.concatenate([q[2] for q in self.done]), np.concatenate([q[3] for q in self.done])
    def store(self, name, reach=0.12, samples=48):
        p, f, c, run = self.all(); m = Mesh(p, f.astype(np.uint32)); ao = shade(m, reach=reach, floor=False, samples=samples); np.savez(f"{d.TARGET}/yard-{name}.npz", p=p, n=normals(m), f=m.f, ao=ao.astype(np.float32), worn=np.zeros(len(p), np.float32), scaly=np.clip(run, 0, 1).astype(np.float32), a_color=np.clip(c, 0, None).astype(np.float32)); print("NEU", name, len(f), "Dreiecke", np.round(p.min(0), 3), np.round(p.max(0), 3), flush=True)


def rivet(sides=14): m = lathe([(1.04, -0.12), (0.90, 0.30), (0.50, 0.53)], sides); return np.concatenate([m.p, [[0, 0.58, 0]]]), np.concatenate([np.asarray(m.f), cap(m, sides)])
def cap(m, k): n = len(m.p); f = np.array([(n - k + i, n, n - k + (i + 1) % k) for i in range(k)]); q = np.concatenate([m.p, [[0, 0.58, 0]]])[f[0]]; return f if np.cross(q[1] - q[0], q[2] - q[0])[1] > 0 else f[:, ::-1]
def hexbolt(): a = lathe([(1.5, -0.1), (1.5, 0.22), (1.38, 0.30), (0.9, 0.30)], 16); b = lathe([(1.0, 0.2), (1.0, 0.95), (0.84, 1.12), (0, 1.12)], 6); return np.concatenate([a.p, b.p]), np.concatenate([a.f, np.asarray(b.f) + len(a.p)])


# ------------------------------------------------------------------------------------------------ Rumpf
def rivets():
    """Alle Nieten auf dem Rumpf: [x, a]"""
    out = []
    for k, seam in enumerate(SEAMS):
        side = -1 if RAISED[k] else 1   # sie sitzen in der Platte, die außen liegt
        for line in (0.020, 0.052):
            s = np.arange(0.10, LONG - 0.08, 0.052) + (0.026 if line > 0.03 else 0); x, r = at_s(s); ok = r > 0.20; out.append(np.stack([x[ok], seam + side * line / r[ok]], 1))
    edge = [0.0] + SEAMS + [math.pi]
    for k, xs in enumerate(BUTTS):
        for q in xs:
            r = radius(q); a = np.arange(edge[k] + 0.045 / r, edge[k + 1] - 0.04 / r, 0.054 / r)
            for w in (-0.046, -0.020, 0.020, 0.046): out.append(np.stack([np.full(len(a), q + w), a], 1))
    for q in FRAMES:
        r = radius(q); a = np.arange(0.03, math.pi, 0.078 / r); out.append(np.stack([np.full(len(a), q), a], 1))
    q = np.concatenate(out); q = np.concatenate([q, q * [1, -1]]); x, a = q.T; ok = (ports(x, a) > 0.225) & ~((np.abs(a) > 0.63) & (np.abs(a) < 1.0) & (np.abs(x) < 1.36) & (np.min(np.abs(x[:, None] - np.array([-0.64, -0.02, 0.60, 1.22])), 1) < 0.01))
    inside = ((x - 0.45) / (1.7 * 0.425)) ** 2 + ((radius(x) * np.sin(a)) / (0.85 * 0.425)) ** 2 < 1.12; ok &= ~(inside & (np.cos(a) > 0)); ok &= rnd.uniform(0, 1, len(q)) > 0.012; q = q[ok]
    _, first = np.unique(np.round(np.stack([q[:, 0] / 0.018, q[:, 1] * 0.8 / 0.018], 1)).astype(int), axis=0, return_index=True); q = q[first]
    # Wo zwei Reihen sich treffen, bleibt nur ein Niet stehen
    p = np.stack([q[:, 0], radius(q[:, 0]) * np.sin(q[:, 1]), radius(q[:, 0]) * np.cos(q[:, 1])], 1); cells = {}; stay = []
    for i, c in enumerate(np.floor(p / 0.026).astype(int)):
        c = tuple(c); near_ = [j for a in (-1, 0, 1) for d in (-1, 0, 1) for e in (-1, 0, 1) for j in cells.get((c[0] + a, c[1] + d, c[2] + e), ())]
        if near_ and np.linalg.norm(p[near_] - p[i], axis=1).min() < 0.0235: continue
        cells.setdefault(c, []).append(i); stay.append(i)
    return q[stay]


def stains(spots):
    """Rost läuft aus Nieten und Fugen nach unten. Ein Bild über Länge und Winkel, das jede Ecke abliest"""
    W, H = 1500, 900; x = np.linspace(-3.3, 3.2, W); a = np.linspace(0, math.pi, H); keep = []
    for side in (1, -1):
        src = np.zeros((H, W)); s = spots[(spots[:, 1] * side) > 0]; i, j = np.clip(np.round((s[:, 0] + 3.3) / 6.5 * (W - 1)).astype(int), 0, W - 1), np.clip(np.round(np.abs(s[:, 1]) / math.pi * (H - 1)).astype(int), 0, H - 1); g = np.random.default_rng(8 + side); src[j, i] = g.beta(0.55, 2.6, len(s)) * 1.7
        for k, seam in enumerate(SEAMS): row = int(seam / math.pi * (H - 1)); src[row] = np.maximum(src[row], np.clip(fbm(np.stack([x * 6, np.full(W, k * 3.1), np.zeros(W)], 1), 4, 31) * 2.4 - 0.10, 0, 1))
        for q in PORTS: s = np.abs(x - q[0]) < 0.19; src[int((1.2 + 0.19) / math.pi * (H - 1)), s] = np.clip(g.normal(0.25, 0.35, s.sum()), 0, 1)
        out = np.zeros((H, W)); fast, slow = np.zeros(W), np.zeros(W); wob = fbm(np.stack([np.repeat(np.arange(H) * 0.02, 1), np.zeros(H), np.zeros(H)], 1), 2, 5)
        for row in range(H):
            hang = math.sin(a[row]) if a[row] < 2.2 else 0.3; go = src[row]; split_ = go > 0.35; fast = np.maximum(fast * 0.955, go); slow = np.maximum(slow * (0.991 if hang > 0.4 else 0.94), go * split_ * 0.9)
            if row % 9 == 0: shift = 1 if wob[row] > 0.12 else -1 if wob[row] < -0.12 else 0; fast, slow = np.roll(fast, shift), np.roll(slow, shift)
            fast = fast * 0.94 + 0.03 * (np.roll(fast, 1) + np.roll(fast, -1)); slow = slow * 0.90 + 0.05 * (np.roll(slow, 1) + np.roll(slow, -1)); out[row] = np.maximum(fast, slow)
        keep.append(out)
    def read(px, pa): u = np.clip((px + 3.3) / 6.5 * (W - 1), 0, W - 1.001); v = np.clip(np.abs(pa) / math.pi * (H - 1), 0, H - 1.001); i, j = u.astype(int), v.astype(int); fu, fv = u - i, v - j; g = lambda q: (q[j, i] * (1 - fu) + q[j, i + 1] * fu) * (1 - fv) + (q[j + 1, i] * (1 - fu) + q[j + 1, i + 1] * fu) * fv; return np.where(pa >= 0, g(keep[0]), g(keep[1]))
    return read


def shell(b, spots):
    fine = np.arange(0.012, LONG - 0.010, 0.0135); cuts = [s_of(q) + w for xs in BUTTS for q in xs for w in (-0.0045, -0.0018, 0.0, 0.0018, 0.0045)]; s = np.unique(np.round(np.concatenate([[0.0, 0.004], fine, cuts, [LONG - 0.004, LONG]]), 5)); s = s[np.concatenate([[True], np.diff(s) > 0.0009])]
    a = np.linspace(0, math.pi, 215)[:-1]; e = 0.0012; a = np.sort(np.concatenate([a, *[(q - 3 * e, q - e, q + e, q + 3 * e) for q in SEAMS]])); a = np.concatenate([a, [math.pi], TAU - a[1:][::-1]]); a = np.where(a > math.pi, a - TAU, a); n, m = len(s), len(a)
    x, r = at_s(s); X, A = np.repeat(x, m), np.tile(a, n); p, way = skin(X, A); p[:m] = [_line[0, 0], 0, 0]; p[-m:] = [_line[-1, 0], 0, 0]; i = np.arange(n - 1)[:, None] * m; k = np.arange(m)[None]; k1 = (k + 1) % m; q0, q1, q2, q3 = (i + k).ravel(), (i + k1).ravel(), (i + m + k1).ravel(), (i + m + k).ravel(); f = np.concatenate([np.stack([q0, q1, q2], 1), np.stack([q0, q2, q3], 1)])
    e_ = p[f]; way_ = np.cross(e_[:, 1] - e_[:, 0], e_[:, 2] - e_[:, 0]); f = f if (way_ * (e_.mean(1) * [0, 1, 1])).sum() > 0 else f[:, ::-1]; f = f[np.linalg.norm(way_, axis=1) > 1e-12]
    row = np.searchsorted(SEAMS, np.abs(A)); part = np.zeros(len(X), int)
    for k_, xs in enumerate(BUTTS): part = np.where(row == k_, np.searchsorted(xs, X), part)
    tone = np.random.default_rng(4).uniform(0.84, 1.10, (2, 7, 8)); c = HULL * tone[(A < 0).astype(int), row, part][:, None]; from workshop import thin; q, f = thin(np.concatenate([p, c, stains(spots)(X, A)[:, None]], 1), f, 270000); b.raw(q[:, :3], f, q[:, 3:6], q[:, 6])


def bezel(b, q, s):
    """Fassung eines Bullauges: Flansch auf dem Blech, dicker Ring, zwölf Schrauben, außen ein Scharnier"""
    x, y, z = q; tilt = 0.35; out = V(0, math.sin(tilt), math.cos(tilt) * s); up = V(0, math.cos(tilt), -math.sin(tilt) * s); mid = V(x, y, z * s); P = lambda m: Mesh(mid + m.p[:, :1] * V(1, 0, 0) * s + m.p[:, 1:2] * up + m.p[:, 2:3] * out, m.f)
    b.put(P(lathe([(0.232, -0.10), (0.232, 0.004), (0.226, 0.012), (0.203, 0.014), (0.199, 0.030), (0.192, 0.038), (0.172, 0.041), (0.164, 0.037), (0.159, 0.026), (0.156, 0.012), (0.156, -0.03)], 96, (0, 0, 0), "z")), PALE * 0.9, 0.0010, 0.25)
    t = np.arange(12) * TAU / 12 + 0.13; at = mid + np.cos(t)[:, None] * 0.2155 * V(1, 0, 0) + np.sin(t)[:, None] * 0.2155 * up + out * 0.0135; b.many(hexbolt(), at, np.repeat(out[None], 12, 0), np.full(12, 0.0088), rnd.uniform(0, TAU, 12), np.tile(DARK * 1.2, (12, 1)))
    b.put(P(lathe([(0.1575 + 0.0055 * math.cos(w), 0.024 + 0.0055 * math.sin(w)) for w in np.linspace(-0.6, math.pi + 0.6, 11)], 96, (0, 0, 0), "z")), DARK * 0.55)


def tower(b):
    lines = np.concatenate([np.linspace(0.50, 0.985, 32), [0.9865, 0.9880, 0.9895], np.linspace(1.0, 1.4455, 30), [1.447, 1.4485, 1.450], np.linspace(1.46, 1.548, 7)]); a = np.sort(np.concatenate([np.linspace(0, TAU, 241)[:-1], *[(q - 0.004, q, q + 0.004) for q in (0.62, 2.05, 3.75, 5.25)]])); n, m = len(lines), len(a); A, Y = np.tile(a, n), np.repeat(lines, m)
    out = np.where(Y < 0.988, PLATE * 0.9, 0) + np.where(Y > 1.4485, PLATE, 0); q = wall(A, Y)[0]; bays = np.abs(np.sin((A - 0.62) * 2.2)) ** 0.8; out = out - 0.011 * bays * np.sin(np.pi * np.clip((Y - 0.99) / 0.455, 0, 1)) * (0.4 + 1.2 * np.clip(fbm(q * 2.2, 2, 6) + 0.4, 0, 1)) - 0.007 * bays * np.sin(np.pi * np.clip((Y - 0.55) / 0.43, 0, 1)) + 0.004 * fbm(q * 3.3, 3, 7) + 0.0012 * fbm(q * 12, 2, 8)
    for v in (0.62, 2.05, 3.75, 5.25): out = out - 0.0045 * (np.abs(A - v) < 0.002)
    p, way = wall(A, Y, out); i = np.arange(n - 1)[:, None] * m; k = np.arange(m)[None]; k1 = (k + 1) % m; q0, q1, q2, q3 = (i + k).ravel(), (i + k1).ravel(), (i + m + k1).ravel(), (i + m + k).ravel(); f = np.concatenate([np.stack([q0, q2, q1], 1), np.stack([q0, q3, q2], 1)]); e = p[f]
    if (np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]) * way[f[:, 0]]).sum() < 0: f = f[:, ::-1]
    g = np.random.default_rng(12); columns = 360; src = np.clip(g.beta(0.5, 2.4, columns) * 1.5, 0, 1); src2 = np.clip(g.beta(0.5, 3.0, columns) * 1.4, 0, 1); u = (A / TAU * columns).astype(int) % columns; far = np.clip((1.50 - Y) / 0.55, 0, 1); far2 = np.clip((0.985 - Y) / 0.35, 0, 1); run = np.maximum(src[u] * (Y < 1.505) * np.exp(-far * 3.2 * (1.2 - src[u])), src2[u] * (Y < 0.985) * np.exp(-far2 * 2.2)); tone = np.random.default_rng(5).uniform(0.86, 1.08, 15)[np.searchsorted([0.62, 2.05, 3.75, 5.25], A) + 5 * np.searchsorted([0.988, 1.4485], Y)]; b.raw(p, f, HULL * tone[:, None], run)
    # Wulst am oberen Rand, dahinter eine Wanne mit Gräting
    t = np.linspace(0, TAU, 200); ring = lambda r, y: np.stack([0.45 + 1.7 * r * np.cos(t), np.full(200, y), 0.85 * r * np.sin(t)], 1); rows = [(0.361, 1.548), (0.371, 1.556), (0.374, 1.568), (0.369, 1.580), (0.358, 1.583), (0.349, 1.577), (0.346, 1.566), (0.345, 1.532)]; P = np.concatenate([ring(r, y) for r, y in rows]); k = np.arange(199); F = np.concatenate([np.stack([i * 200 + k, (i + 1) * 200 + k, (i + 1) * 200 + k + 1], 1) for i in range(7)] + [np.stack([i * 200 + k, (i + 1) * 200 + k + 1, i * 200 + k + 1], 1) for i in range(7)]); e = P[F]; mid = e.mean(1) - [0.45, 1.565, 0]
    want = np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]); cen = np.stack([1.7 * 0.360 * np.cos(np.arctan2(mid[:, 2] / 0.85, mid[:, 0] / 1.7)), np.zeros(len(mid)), 0.85 * 0.360 * np.sin(np.arctan2(mid[:, 2] / 0.85, mid[:, 0] / 1.7))], 1); F = F if (want * (mid - cen)).sum() > 0 else F[:, ::-1]; b.raw(P, F, np.repeat((PALE * 0.85)[None], len(P), 0), 0.15)
    r = np.linspace(0, 0.345, 9); P = np.concatenate([np.stack([(0.50 + 0.206 * np.cos(t)) * (1 - w) + (0.45 + 1.7 * 0.345 * np.cos(t)) * w, np.full(200, 1.540), 0.206 * np.sin(t) * (1 - w) + 0.85 * 0.345 * np.sin(t) * w], 1) for w in np.linspace(0, 1, 9)]);   # in der Mitte bleibt der Schacht der Luke frei
    F = np.concatenate([np.stack([i * 200 + k, (i + 1) * 200 + k + 1, (i + 1) * 200 + k], 1) for i in range(8)] + [np.stack([i * 200 + k, i * 200 + k + 1, (i + 1) * 200 + k + 1], 1) for i in range(8)]); e = P[F]; F = F if np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0])[:, 1].sum() > 0 else F[:, ::-1]; b.raw(P, F, np.repeat((DARK * 0.8)[None], len(P), 0))
    for z in np.arange(-0.27, 0.28, 0.030):   # Gräting: Latten längs, darunter Querhölzer
        long = 1.7 * math.sqrt(max(0, 0.338 ** 2 - (z / 0.85) ** 2)); hole = math.sqrt(max(0, 0.262 ** 2 - z ** 2)); mast = math.sqrt(max(0, 0.075 ** 2 - z ** 2)); runs = [(0.45 - long, 0.50 - hole), (0.50 + hole, 0.45 + long)] if hole else [(0.45 - long, 0.45 + long)]
        for x0, x1 in runs:
            if x1 - x0 > 0.05: b.put(block(((x0 + x1) / 2, 1.5555 + rnd.uniform(-0.001, 0.001), z), ((x1 - x0) / 2, 0.0065, 0.0105), 0.002), DARK * rnd.uniform(1.3, 1.9))
    # Winkelring, mit dem der Turm auf dem Rumpf sitzt
    t = np.linspace(0, TAU, 220); low = np.array([foot(v) for v in t]); inner = wall(t, low + 0.030, 0.0125)[0]; corner = wall(t, low + 0.006, 0.0150)[0]; o = wall(t, low, 0.062)[0]; fa = np.arctan2(o[:, 2], np.maximum(o[:, 1], 0.05)); fp = skin(o[:, 0], np.arcsin(np.clip(o[:, 2] / radius(o[:, 0]), -1, 1)), 0.0085)[0]; fq = skin(o[:, 0], np.arcsin(np.clip(o[:, 2] / radius(o[:, 0]), -1, 1)), -0.01)[0]; top = wall(t, low + 0.034, 0.004)[0]
    rows = [top, inner, corner, fp, fq]; P = np.concatenate(rows); k = np.arange(219); F = np.concatenate([np.stack([i * 220 + k, (i + 1) * 220 + k + 1, (i + 1) * 220 + k], 1) for i in range(4)] + [np.stack([i * 220 + k, i * 220 + k + 1, (i + 1) * 220 + k + 1], 1) for i in range(4)]); e = P[F]; F = F if np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0])[:, 1].sum() > 0 else F[:, ::-1]; b.raw(P, F, np.repeat((HULL * 0.9)[None], len(P), 0), 0.35)
    line = curve((corner + fp) / 2, 4000); gap = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]); u = np.arange(0, gap[-1], 0.056); pts = np.stack([np.interp(u, gap, line[:, k]) for k in range(3)], 1); aa = np.arcsin(np.clip(pts[:, 2] / radius(pts[:, 0]), -1, 1)); q, n_ = skin(pts[:, 0], aa, 0.0088); b.many(rivet(10), q, n_, np.full(len(q), 0.0092), rnd.uniform(0, 6, len(q)), np.repeat((HULL)[None], len(q), 0), 0.3)
    for y, r_ in ((0.955, 0.0078), (1.470, 0.0078)):   # Nietreihen an den Kanten der Bleche
        v = np.linspace(0, TAU, 400); path = wall(v, np.full(400, y))[0]; gap = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]); v = np.interp(np.arange(0, gap[-1], 0.050), gap, v); q, n_ = wall(v, np.full(len(v), y), np.full(len(v), PLATE)); b.many(rivet(), q, n_, np.full(len(q), r_), rnd.uniform(0, 6, len(q)), np.repeat(HULL[None], len(q), 0), 0.25)


def periscope(b):
    """Sehrohr mit Kopf und Glas, daneben der Schnorchel. Beide stehen in einer Stopfbuchse"""
    x = 0.86; b.put(lathe([(0.095, 1.535), (0.095, 1.566), (0.078, 1.574), (0.066, 1.580), (0.064, 1.640), (0.072, 1.646), (0.072, 1.668), (0.060, 1.676), (0.044, 1.678)], 40, (x, 0, 0)), DARK * 1.4, 0, 0.2); t = np.arange(8) * TAU / 8; b.many(hexbolt(), np.stack([x + 0.083 * np.cos(t), np.full(8, 1.571), 0.083 * np.sin(t)], 1), np.repeat(V(0, 1, 0)[None], 8, 0), np.full(8, 0.0062), t, np.repeat((STEEL * 0.4)[None], 8, 0))
    b.put(lathe([(0.0405, 1.60), (0.0405, 2.02), (0.0375, 2.03), (0.0375, 2.26), (0.0330, 2.275), (0.0330, 2.40), (0.0400, 2.412), (0.0440, 2.44), (0.0440, 2.545), (0.0400, 2.575), (0.0270, 2.595), (0, 2.600)], 36, (x, 0, 0)), PALE * 0.55, 0.0004, 0.2, 0.05)
    b.put(block((x + 0.036, 2.492, 0), (0.016, 0.040, 0.026), 0.006), DARK * 0.8); b.put(block((x + 0.0525, 2.492, 0), (0.0015, 0.029, 0.018), 0.001), paint("#0b2a33") * 0.6); b.put(block((x + 0.052, 2.538, 0), (0.014, 0.004, 0.026), 0.002), DARK); [b.put(lathe([(0.043, h), (0.047, h + 0.003), (0.047, h + 0.012), (0.043, h + 0.015)], 30, (x, 0, 0)), PALE * 0.45) for h in (2.02, 2.27)]
    x, z = 0.17, 0.06; b.put(lathe([(0.066, 1.535), (0.066, 1.560), (0.050, 1.566), (0.044, 1.600), (0.030, 1.604)], 32, (x, 0, z)), DARK * 1.4); b.put(hose([(x, 1.55, z), (x, 1.80, z), (x, 2.05, z), (x + 0.004, 2.20, z), (x + 0.035, 2.275, z), (x + 0.085, 2.27, z), (x + 0.105, 2.215, z)], 0.0275, 60, 0, 20), PALE * 0.6, 0.0006, 0.2); b.put(lathe([(0.038, 2.150), (0.043, 2.156), (0.043, 2.205), (0.034, 2.222), (0.027, 2.224)], 28, (x + 0.106, 0, z)), DARK * 1.3)
    for k in range(5): b.put(block((x + 0.106 + (k - 2) * 0.014, 2.152, z), (0.0016, 0.004, 0.036), 0.0008), DARK)
    b.put(lathe([(0.0290, 1.86), (0.0345, 1.863), (0.0345, 1.883), (0.0290, 1.886)], 24, (x, 0, z)), PALE * 0.45)


def deckwork(b):
    """Gräting auf dem Deck, Poller, Lukendeckel am Bug, Schlepphaken, Flutschlitze, Zinkplatten"""
    for x0, x1 in ((-1.88, -1.04), (-0.54, -0.33), (1.24, 2.16)):
        for z in np.arange(-0.150, 0.151, 0.050):
            t = np.linspace(x0, x1, max(6, int((x1 - x0) / 0.05))); y = np.sqrt(radius(t) ** 2 - z ** 2) + 0.034 + 0.0015 * np.sin(t * 9 + z * 40); wide, high = 0.0195, 0.0085; long = [(t, y + s * high, np.full(len(t), z + w * wide)) for w, s in ((-1, -1), (-1, 0.8), (-0.85, 1), (0.85, 1), (1, 0.8), (1, -1))]; P = np.stack([np.stack(q, 1) for q in long], 1).reshape(-1, 3); n = len(t)
            F = [(i * 6 + j, i * 6 + (j + 1) % 6, i * 6 + 6 + (j + 1) % 6, i * 6 + 6 + j) for i in range(n - 1) for j in range(6)] + [(0, 5, 4, 3, 2, 1), tuple((n - 1) * 6 + j for j in range(6))]; m = tri(Mesh(P, F)); e = m.p[m.f]; m.f = m.f if np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0])[np.abs(e.mean(1)[:, 1] - e[:, :, 1].max()) < 9, 1] @ (e.mean(1)[:, 1] - m.p[:, 1].mean() - (e.mean(1)[:, 0] - m.p[:, 0].mean()) * 0) > 0 else m.f[:, ::-1]; b.put(m, paint("#4a3a2a") * rnd.uniform(0.75, 1.25), 0.0010, 0.0, 0.05)
            for q in np.arange(x0 + 0.05, x1, 0.21): b.many(rivet(10), [[q, math.sqrt(radius(q) ** 2 - z ** 2) + 0.0425, z]], [[0, 1, 0]], np.array([0.0055]), np.zeros(1), [DARK * 1.3])
        for q in np.arange(x0 + 0.05, x1, 0.21): b.put(hose([tuple(skin(q, w, 0.012)[0]) for w in np.linspace(-0.27, 0.27, 9)], 0.0125, 24, 0, 8), DARK * 1.1, 0, 0.2)
    for x, z in ((2.28, 0.20), (2.28, -0.20), (-2.02, 0.17), (-2.02, -0.17)):   # Poller
        y = math.sqrt(radius(x) ** 2 - z ** 2); b.put(block((x, y + 0.004, z), (0.085, 0.012, 0.034), 0.005, (z / radius(x) * 1.0, 0, 0)), DARK * 1.2, 0, 0.3); [b.put(lathe([(0.024, 0), (0.020, 0.012), (0.017, 0.055), (0.021, 0.062), (0.026, 0.070), (0.025, 0.080), (0.012, 0.086), (0, 0.087)], 24, (x + w, y + 0.010, z)), DARK * 1.5) for w in (-0.045, 0.045)]
    x = 2.52; m = lathe([(0.165, -0.03), (0.165, 0.012), (0.158, 0.018), (0.150, 0.018), (0.148, 0.030), (0.135, 0.038), (0.05, 0.047), (0, 0.048)], 60); tilt = 0.30; c, s = math.cos(-tilt), math.sin(-tilt); y = radius(x) + 0.004; b.put(Mesh(np.stack([x + m.p[:, 0] * c - m.p[:, 1] * s, y + m.p[:, 0] * s + m.p[:, 1] * c, m.p[:, 2]], 1), m.f), HULL * 0.95, 0.0008, 0.25, 0.04)
    t = np.arange(14) * TAU / 14; b.many(hexbolt(), np.stack([x + 0.128 * np.cos(t) * c - 0.040 * s, y + 0.128 * np.cos(t) * s + 0.040 * c, 0.128 * np.sin(t)], 1), np.repeat(V(-s, c, 0)[None], 14, 0), np.full(14, 0.0085), t, np.repeat((DARK * 1.3)[None], 14, 0))
    b.put(hose([(x - 0.06 * c, y + 0.030 + 0.018, 0), (x - 0.055, y + 0.085, 0), (x + 0.02, y + 0.075, 0), (x + 0.05, y + 0.025, 0)], 0.009, 30, 0, 12), DARK * 1.6)
    b.put(lathe([(0, 3.12), (0.10, 3.12), (0.10, 3.185), (0.085, 3.205), (0.045, 3.210), (0.040, 3.225), (0, 3.225)], 48, (0, 0, 0), "x"), HULL * 0.9, 0, 0.4); ring = np.linspace(0, TAU, 60); b.put(tri(tube(np.stack([3.245 + 0.052 * np.cos(ring), 0.052 * np.sin(ring) - 0.045, 0.004 * np.sin(ring)], 1), np.full(60, 0.0135), 12)), DARK * 1.4)
    t = np.arange(10) * TAU / 10; b.many(hexbolt(), np.stack([np.full(10, 3.196), 0.074 * np.cos(t), 0.074 * np.sin(t)], 1), np.repeat(V(1, 0, 0)[None], 10, 0), np.full(10, 0.0072), t, np.repeat((DARK * 1.3)[None], 10, 0))
    for s in (-1, 1):
        for x in np.concatenate([np.arange(-1.75, -1.2, 0.13), np.arange(1.95, 2.4, 0.13)]):   # Flutschlitze: dunkle Löcher mit Wulst
            q, n = skin(x, s * 1.72, 0.0005); e = 0.012; ax = (skin(x + e, s * 1.72)[0] - skin(x - e, s * 1.72)[0]); ax /= np.linalg.norm(ax); ay = np.cross(n, ax); t = np.linspace(0, TAU, 41); ring = np.stack([0.038 * np.cos(t) + 0.0 * t, 0.015 * np.sin(t)], 1); ring[:, 0] += 0.012 * np.sign(np.cos(t)); P = q + ring[:, :1] * ax + ring[:, 1:] * ay; b.put(tri(tube(P, np.full(41, 0.0042), 6, cap=False)), HULL * 0.9, 0, 0.5)
            disc = np.concatenate([[q + n * 0.0014], P + n * 0.0014]); F = np.array([(0, i, i + 1) for i in range(1, 41)]); e = disc[F]; F = F if (np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]) @ n).sum() > 0 else F[:, ::-1]; b.raw(disc, F, np.repeat((DARK * 0.05)[None], len(disc), 0))
        for x in (-0.64, 0.60, 2.18):   # Zinkplatten gegen den Rost
            q, n = skin(x, s * 2.14, 0.014); m = block((0, 0, 0), (0.090, 0.012, 0.036), 0.005); u = V(1, 0, 0); v = np.cross(u, n); b.put(Mesh(q + m.p[:, :1] * u + m.p[:, 1:2] * n + m.p[:, 2:] * v, m.f), PALE * 0.9, 0.003, 0.0, 0.015); [b.many(hexbolt(), [q + u * w + n * 0.012], [n], np.array([0.0085]), np.zeros(1), [DARK]) for w in (-0.060, 0.060)]
        # Kieltanks: genietetes Rohr mit Kappen, das auf Sätteln sitzt
        y, z, r = -0.72, 0.50, 0.12; rows = [(0.02, -1.92), (0.055, -1.90), (0.090, -1.86), (0.112, -1.79), (r, -1.70)] + [(r, x) for x in np.linspace(-1.62, 1.42, 40)] + [(r, 1.50), (0.112, 1.59), (0.090, 1.66), (0.055, 1.70), (0.02, 1.72), (0, 1.722)]; b.put(lathe(rows, 44, (0, y, s * z), "x"), DARK * 1.25, 0.0030, 0.12, 0.05)
        for x in (-1.70, -0.90, -0.10, 0.70, 1.50): t = np.linspace(0, TAU, 60); b.put(tri(tube(np.stack([x + 0.0008 * np.sin(t * 13), y + (r + 0.001) * np.cos(t), s * z + (r + 0.001) * np.sin(t)], 1), np.full(60, 0.0052), 7)), DARK * 1.0, 0, 0.2)
        for x in (-1.30, -0.50, 0.30, 1.10):
            t = np.linspace(-0.4, math.pi + 0.9, 40) if s > 0 else np.linspace(0.4, -math.pi - 0.9, 40)
            for w in (-0.020, 0.020): b.put(hose([(x + w, y + (r + 0.006) * math.cos(v), s * z + (r + 0.006) * math.sin(v)) for v in np.linspace(-0.6, math.pi + 0.4, 14) * s], 0.0085, 50, 0, 8), DARK * 1.5, 0, 0.2)
            b.put(block((x, -0.645, s * 0.475), (0.032, 0.085, 0.020), 0.005, (s * 0.62, 0, 0)), HULL * 0.9, 0, 0.4)


CREAM_, RUBBER, WARN = map(paint, ("#b9b299", "#15181a", "#9c3a26"))
HATCH_X = 0.50


def make_coaming():
    """Die Luke: Flansch mit Schrauben, Süll mit Dichtkante, innen ein weiß gestrichener Schacht mit Leiter bis hinunter ins Boot"""
    b = Ship(); at = (HATCH_X, 0, 0); g = np.random.default_rng(21)
    b.put(lathe([(0.206, 1.5480), (0.262, 1.5480), (0.2640, 1.5500), (0.2640, 1.5600), (0.2620, 1.5625), (0.2360, 1.5630), (0.2290, 1.5665), (0.2255, 1.5740), (0.2240, 1.5900), (0.2240, 1.6120), (0.2275, 1.6160), (0.2290, 1.6210), (0.2275, 1.6260), (0.2220, 1.6290), (0.2160, 1.6300), (0.2120, 1.6320), (0.2105, 1.6400)], 220, at), DARK * 1.7, 0.0015, 0.30)
    rim = lathe([(0.2105, 1.6390), (0.2098, 1.6450), (0.2070, 1.6475), (0.2010, 1.6478), (0.1975, 1.6455), (0.1960, 1.6400), (0.1955, 1.6300)], 220, at); rim.f = np.asarray(rim.f)[:, ::-1]; b.put(rim, STEEL * 0.34, 0.0006, 0.10)   # blanke Dichtkante, vom Gummi des Deckels poliert
    for low, high, tone in ((1.18, 1.6305, 1.0), (0.86, 1.1815, 0.92)):
        ys = np.linspace(high, low, 40); wear = lambda a, h: 1 + 0.002 * np.sin(a * 7 + h * 9); m = lathe([(0.1955, y) for y in ys], 180, at, wave=wear); m.f = np.asarray(m.f)[:, ::-1]; p = m.p; n = fbm(p * 9, 4, 9); flake = smooth(n + 0.25 * smooth(p[:, 1], 1.45, 0.86), 0.20, 0.26)[:, None]; c = CREAM_ * tone * (0.86 + 0.3 * fbm(p * 4, 3, 2))[:, None] * (1 - flake) + RUST * 0.8 * flake; b.raw(p, m.f, c, np.clip(0.15 + 0.5 * flake[:, 0], 0, 1))
    for y in (1.605, 1.1815): b.put(lathe([(0.1955, y + 0.012), (0.1905, y + 0.010), (0.1905, y - 0.010), (0.1955, y - 0.012)], 180, at), CREAM_ * 0.8, 0, 0.35)
    for y in (1.585, 1.205, 1.158):   # Nieten innen
        a = np.arange(0, TAU, TAU / 34); n = -np.stack([np.cos(a), 0 * a, np.sin(a)], 1); b.many(rivet(10), np.stack([HATCH_X + 0.1950 * np.cos(a), np.full(len(a), y), 0.1950 * np.sin(a)], 1), n, np.full(len(a), 0.0065), g.uniform(0, 6, len(a)), np.repeat((CREAM_ * 0.85)[None], len(a), 0), 0.3)
    a = np.arange(0, TAU, TAU / 24) + 0.13; b.many(hexbolt(), np.stack([HATCH_X + 0.2500 * np.cos(a), np.full(24, 1.5615), 0.2500 * np.sin(a)], 1), np.tile([0.0, 1, 0], (24, 1)), np.full(24, 0.0078), g.uniform(0, 6, 24), np.repeat((STEEL * 0.42)[None], 24, 0), 0.35)
    # Leiter an der Seite des Scharniers: runde Sprossen zwischen zwei Holmen, die Tritte sind blank gelaufen
    for s in (-1, 1):
        b.put(hose([(HATCH_X + s * 0.088, 1.560, -0.172), (HATCH_X + s * 0.088, 1.545, -0.150), (HATCH_X + s * 0.088, 1.50, -0.143), (HATCH_X + s * 0.088, 1.20, -0.143), (HATCH_X + s * 0.088, 1.00, -0.143), (HATCH_X + s * 0.088, 0.86, -0.143)], 0.0085, 90, sides=16), STEEL * 0.5, 0.0004, 0.25)
        for y in (1.42, 1.17, 0.93): b.put(block((HATCH_X + s * 0.088, y, -0.158), (0.0065, 0.011, 0.018), 0.002), STEEL * 0.45, 0, 0.4)
    for y in np.arange(0.92, 1.52, 0.118):
        x = np.linspace(-0.088, 0.088, 60); m = tri(tube(np.stack([HATCH_X + x, np.full(60, y), np.full(60, -0.143)], 1), 0.0072 * (1 + 0.05 * np.sign(np.sin(x * 900)) * (np.abs(x) < 0.07)), 14)); worn = np.exp(-(((m.p[:, 0] - HATCH_X) / 0.05) ** 2))[:, None] * smooth(m.p[:, 1], y - 0.002, y + 0.005)[:, None]; b.raw(m.p, m.f, STEEL * (0.45 + 0.75 * worn), 0.2 * (1 - worn[:, 0]))
    # Unten: Boden aus Holzrosten und ein Handlauf, der ins Boot führt
    b.put(lathe([(0, 0.852), (0.198, 0.852)], 60, at), DARK * 0.6)
    for x in np.arange(-0.17, 0.18, 0.034): long = math.sqrt(0.190 ** 2 - x * x); b.put(block((HATCH_X + x, 0.868, 0), (0.013, 0.008, long), 0.002), paint("#5b4630") * g.uniform(0.8, 1.2))
    # Außen: zwei Handgriffe, Lagerböcke des Scharniers, Anschlag, Schmiernippel
    for s in (-1, 1):
        c = HATCH_X + s * 0.250; b.put(hose([(c, 1.563, -0.070), (c + s * 0.004, 1.590, -0.068), (c + s * 0.012, 1.606, -0.050), (c + s * 0.016, 1.610, 0.0), (c + s * 0.012, 1.606, 0.050), (c + s * 0.004, 1.590, 0.068), (c, 1.563, 0.070)], 0.0070, 80, sides=16), STEEL * 0.7, 0.0003, 0.2)
        b.put(block((HATCH_X + s * 0.066, 1.6060, -0.246), (0.011, 0.045, 0.024), 0.005), DARK * 1.6, 0.0005, 0.35); b.put(lathe([(0, 0.0), (0.0105, 0.0), (0.0110, 0.0015), (0.0110, 0.0060), (0.0095, 0.0075), (0, 0.0075)], 6, (HATCH_X + s * 0.0775, 1.645, -0.225), "x") if s > 0 else lathe([(0, 0.0), (0.0105, 0.0), (0.0110, -0.0015), (0.0110, -0.0060), (0.0095, -0.0075), (0, -0.0075)], 6, (HATCH_X - 0.0775, 1.645, -0.225), "x"), STEEL * 0.7, 0, 0.3)
    b.put(block((HATCH_X, 1.5700, -0.268), (0.085, 0.009, 0.034), 0.003), DARK * 1.5, 0.0005, 0.4)
    b.store("coaming", 0.22)


def make_lid():
    """Der Deckel, Nullpunkt ist sein Scharnier: gewölbter Stahl, unten Dichtung, Rippen, Riegel mit Gestänge und das Handrad"""
    b = Ship(); at = (0, 0, 0.225); g = np.random.default_rng(22)
    b.put(lathe([(0.2155, -0.0080), (0.2165, -0.0095), (0.2185, -0.0095), (0.2195, -0.0080), (0.2195, 0.0160), (0.2170, 0.0215), (0.2110, 0.0235), (0.1960, 0.0245), (0.1880, 0.0275), (0.1700, 0.0370), (0.1450, 0.0465), (0.1150, 0.0540), (0.0800, 0.0590), (0.0400, 0.0615), (0, 0.0620)], 200, at), DARK * 1.75, 0.0016, 0.28)
    inner = lathe([(0.2155, -0.0080), (0.2150, 0.0060), (0.2090, 0.0065), (0.2085, 0.0110), (0.1950, 0.0110), (0.1945, 0.0070), (0.1860, 0.0070), (0.1800, 0.0110), (0.1600, 0.0240), (0.1300, 0.0350), (0.0900, 0.0425), (0.0450, 0.0460), (0, 0.0465)], 200, at); n = fbm(inner.p * 11, 4, 4); flake = smooth(n, 0.21, 0.25)[:, None]; b.raw(inner.p, np.asarray(inner.f)[:, ::-1], CREAM_ * (0.88 + 0.3 * fbm(inner.p * 5, 3, 1))[:, None] * (1 - flake) + RUST * 0.7 * flake, 0.12 + 0.5 * flake[:, 0])
    b.put(lathe([(0.2075, 0.0110), (0.2070, 0.0030), (0.2040, 0.0012), (0.2000, 0.0012), (0.1965, 0.0030), (0.1960, 0.0110)], 200, at), RUBBER * 1.2)
    a = np.arange(0, TAU, TAU / 28) + 0.1; b.many(rivet(10), np.stack([0.2040 * np.cos(a), np.full(28, 0.0236), 0.225 + 0.2040 * np.sin(a)], 1), np.tile([0.0, 1, 0], (28, 1)), np.full(28, 0.0070), g.uniform(0, 6, 28), np.repeat((DARK * 1.7)[None], 28, 0), 0.3)
    turn = lambda m, a, y=0.0: (setattr(m, "p", np.stack([m.p[:, 0] * math.cos(a) - m.p[:, 2] * math.sin(a), m.p[:, 1] + y, m.p[:, 0] * math.sin(a) + m.p[:, 2] * math.cos(a) + 0.225], 1)), m)[1]
    for i in range(6):
        a = i * TAU / 6 + 0.26
        b.put(turn(block((0.112, 0.0250, 0), (0.062, 0.0110, 0.0035), 0.0015), a + TAU / 12), CREAM_ * 0.85, 0.0004, 0.35)   # Rippe
        b.put(turn(block((0.166, 0.0045, 0), (0.0235, 0.0060, 0.0115), 0.003), a), STEEL * 0.62, 0.0003, 0.12); b.put(turn(block((0.146, 0.0120, 0), (0.0100, 0.0100, 0.0150), 0.003), a), CREAM_ * 0.7, 0.0003, 0.4)   # Riegel in seiner Führung
        b.put(turn(hose([(0.030, 0.0030, 0.012), (0.090, 0.0040, 0.006), (0.145, 0.0045, 0.0)], 0.0046, 30, sides=12), a), STEEL * 0.72, 0, 0.15)
        b.put(turn(lathe([(0, -0.0030), (0.0060, -0.0030), (0.0062, -0.0050), (0.0050, -0.0075), (0, -0.0078)], 14, (0.034, 0.0030, 0.012)), a), BRASS * 0.8, 0, 0)
    b.put(lathe([(0, -0.0060), (0.0400, -0.0060), (0.0420, -0.0040), (0.0420, 0.0060), (0.0400, 0.0085), (0.0300, 0.0100), (0.0260, 0.0460)], 60, at), STEEL * 0.58, 0.0003, 0.15)
    def wheel(r, y, thick, spokes, color, below):
        t = np.linspace(0, TAU, 161); c = np.stack([r * np.cos(t), np.full(161, y), 0.225 + r * np.sin(t)], 1); m = tri(tube(c, np.full(161, thick), 18, cap=False)); chip = smooth(fbm(m.p * 26, 3, 7), 0.16, 0.20)[:, None]; b.raw(m.p, m.f, color * (1 - chip) + STEEL * 0.55 * chip, 0.1)
        for i in range(spokes): k = i * TAU / spokes + 0.4; b.put(turn(hose([(0.010, y + below * 0.010, 0), (r * 0.5, y + below * 0.006, 0), (r, y, 0)], thick * 0.72, 24, sides=12), k), color * 0.95, 0.0002, 0.1)
        b.put(lathe([(0, y - 0.010 - max(0, -below) * 0.004), (0.0150, y - 0.009), (0.0165, y), (0.0150, y + 0.011), (0, y + 0.012)], 32, at), STEEL * 0.6, 0, 0.1); b.put(lathe([(0.0085, min(y, 0.0)), (0.0085, max(y, 0.0))] if y < 0 else [(0.0095, 0.055), (0.0095, y)], 24, at), STEEL * 0.8)
    wheel(0.080, -0.052, 0.0080, 5, WARN, 1.0)
    # Scharnier: zwei Arme über den Deckel, Bolzen, Griff vorn, Anschlagpuffer
    for s in (-1, 1): m = hose([(s * 0.042, 0.0, 0.0), (s * 0.042, 0.022, 0.006), (s * 0.044, 0.036, 0.028), (s * 0.048, 0.042, 0.070), (s * 0.050, 0.0555, 0.130)], 0.0125, 50, sides=16); b.put(m, DARK * 1.65, 0.0004, 0.3); b.put(lathe([(0.0085, s * 0.030), (0.0190, s * 0.030), (0.0200, s * 0.032), (0.0200, s * 0.053), (0.0190, s * 0.055), (0.0085, s * 0.055)], 30, (0, 0, 0), "x"), DARK * 1.5, 0.0002, 0.35)
    b.put(lathe([(0, -0.079), (0.0082, -0.079), (0.0085, -0.078), (0.0085, 0.078), (0.0082, 0.079), (0, 0.079)], 24, (0, 0, 0), "x"), STEEL * 0.8, 0, 0.1)
    spring = np.linspace(0, TAU * 7, 420); b.put(tri(tube(np.stack([-0.024 + 0.048 * spring / spring[-1], 0.0135 * np.cos(spring), 0.0135 * np.sin(spring)], 1), np.full(420, 0.0024), 8)), STEEL * 0.4, 0, 0.3)
    b.put(hose([(-0.045, 0.0240, 0.418), (-0.043, 0.0420, 0.420), (-0.030, 0.0500, 0.421), (0.030, 0.0500, 0.421), (0.043, 0.0420, 0.420), (0.045, 0.0240, 0.418)], 0.0060, 60, sides=14), STEEL * 0.7, 0.0002, 0.2)
    b.store("lid", 0.08)


def make_lidwheel():
    """Das Rad außen, dreht sich beim Öffnen mit. Nullpunkt ist seine Achse auf dem Deckel"""
    b = Ship(); y = 0.028; t = np.linspace(0, TAU, 141); r = 0.066; m = tri(tube(np.stack([r * np.cos(t), np.full(141, y), r * np.sin(t)], 1), np.full(141, 0.0072), 18, cap=False)); chip = smooth(fbm(m.p * 30, 3, 5), 0.12, 0.17)[:, None]; b.raw(m.p, m.f, WARN * (1 - chip) + STEEL * 0.5 * chip, 0.15)
    for i in range(4): k = i * TAU / 4; b.put(hose([(0.010 * math.cos(k), y - 0.004, 0.010 * math.sin(k)), (0.035 * math.cos(k), y - 0.006, 0.035 * math.sin(k)), (r * math.cos(k), y, r * math.sin(k))], 0.0052, 24, sides=12), WARN * 0.95, 0.0002, 0.1)
    b.put(lathe([(0.030, -0.006), (0.030, 0.000), (0.026, 0.004), (0.0145, 0.006), (0.0145, y + 0.006), (0.0120, y + 0.009), (0, y + 0.0095)], 40), STEEL * 0.55, 0.0002, 0.3); b.store("lidwheel", 0.05)


def make_hull():
    b = Ship(); spots = rivets(); shell(b, spots); p, n = skin(spots[:, 0], spots[:, 1]); size = 0.0084 * rnd.uniform(0.92, 1.08, len(p)); read = stains(spots); b.many(rivet(), p, n, size, rnd.uniform(0, 6, len(p)), HULL * rnd.uniform(0.85, 1.12, (len(p), 1)), np.repeat(0.25 + 0.6 * read(spots[:, 0], spots[:, 1]), len(rivet()[0])))
    [bezel(b, q, s) for q in PORTS for s in (1, -1)]; tower(b); periscope(b); deckwork(b); b.store("hull", 0.14)


# ------------------------------------------------------------------------------------------------ Reling
RAIL = 0.265
def rail_y(x): t = np.asarray(x, float); return np.sqrt(np.maximum(0.01, radius(t) ** 2 - RAIL ** 2)) + 0.30


def make_rail():
    """Reling aus gebogenem Rohr: Sie folgt dem Deck, jede Stütze steht auf einem Fuß mit Schrauben"""
    b = Ship(); g = np.random.default_rng(6)
    for s in (-1, 1):
        for x0, x1, tie in ((-1.86, 0.075, 1), (2.16, 0.825, -1)):
            way = 1 if x1 > x0 else -1; t = np.linspace(x0 + way * 0.07, x1, 26); z = np.full(26, s * RAIL) ; z[-4:] = s * np.linspace(RAIL, 0.275, 4); path = np.stack([t, rail_y(t) + 0.004 * fbm(np.stack([t * 2, z, z], 1), 2, 3), z + 0.004 * fbm(np.stack([t * 2.3, z + 4, z], 1), 2, 4)], 1); path[-1, 1] = 1.09; path[-2, 1] = path[-2, 1] * 0.5 + 0.545
            low = skin(x0, s * math.asin(RAIL / radius(x0)), -0.004)[0]; path = np.concatenate([[low, low + [0, 0.10, 0], [x0 + way * 0.004, path[0, 1] - 0.075, s * RAIL], [x0 + way * 0.022, path[0, 1] - 0.018, s * RAIL]], path]); b.put(hose(path, 0.0135, 260, 0, 14), PALE * 0.75, 0, 0.1)
            for q in np.arange(x0 + way * 0.38, x1 - way * 0.16, way * 0.37):
                a = s * math.asin(RAIL / radius(q)); p, n = skin(q, a, 0.002); lean = g.uniform(-0.007, 0.007); top = V(q + lean, float(rail_y(q)), s * RAIL); b.put(hose([p - n * 0.01, p * 0.6 + top * 0.4 + [0, 0, s * 0.002], top], 0.0100, 24, 0, 12), PALE * 0.7, 0, 0.1); m = lathe([(0, 0), (0.034, 0), (0.034, 0.007), (0.018, 0.012), (0.0125, 0.034), (0.010, 0.036)], 26); u = V(1, 0, 0); v = np.cross(u, n); b.put(Mesh(p + m.p[:, :1] * u + m.p[:, 1:2] * n + m.p[:, 2:] * v, m.f), PALE * 0.6, 0, 0.4)
                w = np.arange(3) * TAU / 3 + 0.5; b.many(hexbolt(), p + np.cos(w)[:, None] * 0.0255 * u + np.sin(w)[:, None] * 0.0255 * v + n * 0.007, np.repeat(n[None], 3, 0), np.full(3, 0.0048), w, np.repeat((DARK * 1.3)[None], 3, 0)); b.put(lathe([(0, -0.019), (0.016, -0.014), (0.0195, 0), (0.016, 0.014), (0, 0.019)], 18, top), PALE * 0.72)
            for h in (0.10, 0.20):   # zwei durchhängende Drahtseile
                stops = np.concatenate([[x0], np.arange(x0 + way * 0.38, x1 - way * 0.16, way * 0.37), [x1]]); line = []
                for q0, q1 in zip(stops[:-1], stops[1:]): u = np.linspace(0, 1, 9)[:-1]; x = q0 + (q1 - q0) * u; line.append(np.stack([x, rail_y(x) - 0.30 + h + 0.004 - 0.014 * np.sin(np.pi * u), np.full(8, s * RAIL)], 1))
                line = np.concatenate(line); inside = ((line[:, 0] - 0.45) / (1.7 * TOWER(line[:, 1]))) ** 2 + (line[:, 2] / (0.85 * TOWER(line[:, 1]))) ** 2 < 0.97; line = line[~inside]; b.put(tri(tube(line, np.full(len(line), 0.0034), 6)), DARK * 1.5, 0, 0.2)
    b.store("rail", 0.06)


# ------------------------------------------------------------------------------------------------ Sonarschüssel
def make_dish():
    """Drehende Schüssel: gelochtes Blech aus acht Segmenten, hinten ein Fachwerk aus Rippen, die am Rand und an der Nabe verschraubt sind, vorn der Empfänger auf drei Beinen mit Füßen"""
    b = Ship(); R, deep = 0.285, 0.085; T_ = 1.32; mid = V(0, 0.30, 0.075); c, s = math.cos(T_), math.sin(T_); turn = lambda p: np.stack([p[:, 0], p[:, 1] * c - p[:, 2] * s, p[:, 1] * s + p[:, 2] * c], 1) + mid
    bowl = lambda r: deep * (np.asarray(r) / R) ** 2; put = lambda m, color, **k: b.put(Mesh(turn(np.asarray(m.p)), m.f), color, **k); at = lambda r, a, up=0.0: V(r * math.cos(a), float(bowl(r)) + up, r * math.sin(a))
    r = np.linspace(0.0, R, 26); rows = [(q, float(bowl(q)) + 0.0012) for q in r] + [(q, float(bowl(q)) - 0.0022) for q in r[::-1]]; m = lathe(rows, 192); a = np.arctan2(m.p[:, 2], m.p[:, 0]); rr = np.hypot(m.p[:, 0], m.p[:, 2]); m.p[:, 1] += 0.0011 * np.cos(a * 8) * smooth(rr, 0.05, 0.2) + 0.0016 * fbm(m.p * 14, 2, 3) - 0.0016 * np.exp(-((np.abs(((a + math.pi / 8) % (math.pi / 4)) - math.pi / 8) * rr) / 0.0016) ** 2) * (rr > 0.05); put(m, paint("#a9a48f"), run=0.0)
    hole = lathe([(0, 0.0), (0.0036, 0.0)], 8); pts = [(q, k * TAU / n + (j % 2) * math.pi / n) for j, q in enumerate(np.arange(0.070, 0.262, 0.0115)) for n in [int(q * TAU / 0.0125)] for k in range(n)]; pts = [(q, v) for q, v in pts if abs(((v + math.pi / 8) % (math.pi / 4)) - math.pi / 8) * q > 0.007]; P = np.array([at(q, v, 0.0016) for q, v in pts]); N = np.array([V(-2 * deep * q / R ** 2 * math.cos(v), 1, -2 * deep * q / R ** 2 * math.sin(v)) for q, v in pts]); N /= np.linalg.norm(N, axis=1, keepdims=True); f = np.asarray(hole.f); e = hole.p[f]; f = f if np.cross(e[0, 1] - e[0, 0], e[0, 2] - e[0, 0])[1] > 0 or np.cross(e[-1, 1] - e[-1, 0], e[-1, 2] - e[-1, 0])[1] > 0 else f[:, ::-1]
    q = stamp(hole.p, f, P, N, np.ones(len(P)), np.zeros(len(P)), np.repeat((DARK * 0.12)[None], len(P), 0)); b.raw(turn(q[0]), q[1], q[2]); P2 = P - N * 0.0045; q = stamp(hole.p, f, P2, -N, np.ones(len(P)), np.zeros(len(P)), np.repeat((DARK * 0.12)[None], len(P), 0)); b.raw(turn(q[0]), q[1], q[2])
    t = np.linspace(0, TAU, 161); put(tri(tube(np.stack([(R + 0.001) * np.cos(t), np.full(161, deep - 0.001), (R + 0.001) * np.sin(t)], 1), np.full(161, 0.0068), 10)), DARK * 1.7, dent=0.0004)
    for h, q0 in ((-0.030, 0.165), (-0.020, 0.238)): put(tri(tube(np.stack([q0 * np.cos(t), np.full(161, float(bowl(q0)) + h), q0 * np.sin(t)], 1), np.full(161, 0.0042), 8)), DARK * 1.6)
    for k in range(8):   # Rippen: außen dünn am Rand, innen hoch an der Nabe, dazwischen Diagonalen
        v = k * TAU / 8; low = [at(0.050, v, -0.050), at(0.110, v, -0.043), at(0.165, v, -0.034), at(0.238, v, -0.024), at(0.279, v, -0.006)]; put(hose(low, 0.0048, 60, 0, 10), DARK * 1.6); rib = [at(q, v, -0.0045) for q in np.linspace(0.05, 0.275, 10)]; put(hose(rib, 0.0032, 40, 0, 8), DARK * 1.6)
        for q0, q1 in ((0.075, 0.105), (0.135, 0.108), (0.140, 0.165), (0.195, 0.168), (0.200, 0.236)): put(hose([at(q0, v, -0.005), (at(q0, v, -0.005) + at(q1, v, -0.043 + (q1 - 0.1) * 0.15)) / 2, at(q1, v, -0.043 + (q1 - 0.1) * 0.15)], 0.0026, 6, 0, 7), DARK * 1.5)
        put(block(at(0.268, v, -0.006), (0.010, 0.0022, 0.007), 0.001, (0, -v, 0.6)), DARK * 1.4); w = at(0.262, v, 0.0014); q = stamp(*hexbolt(), turn(w[None]), [V(0, c, s)], np.array([0.0046]), np.zeros(1), [STEEL * 0.4]); b.raw(*q[:3])
    put(lathe([(0, -0.070), (0.044, -0.070), (0.060, -0.062), (0.062, -0.034), (0.052, -0.026), (0.050, -0.004), (0, -0.004)], 48), DARK * 1.2); put(lathe([(0, 0.0015), (0.034, 0.0015), (0.034, 0.006), (0.024, 0.010), (0, 0.011)], 40), DARK * 1.3)
    for k in range(3):   # drei Beine, jedes mit Fußplatte
        v = k * TAU / 3 + 0.52; leg = at(0.232, v, 0.002); tip = V(math.cos(v) * 0.021, 0.232, math.sin(v) * 0.021); put(hose([leg, leg * 0.5 + tip * 0.5 + [0, 0.004, 0], tip], 0.0044, 30, 0, 12), DARK * 1.7); put(block(at(0.232, v, 0.004), (0.014, 0.0022, 0.010), 0.001, (0, -v, 0.55)), DARK * 1.5); [b.raw(*stamp(*hexbolt(), turn(at(0.232 + w, v, 0.006)[None]), [V(0, c, s)], np.array([0.0032]), np.zeros(1), [STEEL * 0.4])[:3]) for w in (-0.009, 0.009)]
    put(lathe([(0, 0.300), (0.014, 0.299), (0.022, 0.292), (0.023, 0.262), (0.0265, 0.260), (0.0265, 0.252), (0.022, 0.250), (0.022, 0.228), (0.030, 0.206), (0.033, 0.200), (0.030, 0.200), (0.019, 0.226), (0, 0.228)], 48), paint("#8f5a26"), dent=0.0003); v = 0.52
    put(hose([(0.006, 0.300, 0), (0.030, 0.312, 0.010), (math.cos(v) * 0.075, 0.215, math.sin(v) * 0.075), *[at(q, v, 0.006 + (0.232 - q) * 1.0) for q in (0.12, 0.17, 0.215)], at(0.236, v, 0.004)], 0.0030, 80, 0, 8), DARK * 0.6)
    # Drehteller, Gabel, Getriebekasten, Kabel
    b.put(lathe([(0, -0.010), (0.094, -0.010), (0.096, -0.004), (0.096, 0.012), (0.090, 0.018), (0.072, 0.020), (0.070, 0.030), (0, 0.030)], 64), DARK * 1.5); u = np.arange(10) * TAU / 10; b.many(hexbolt(), np.stack([0.082 * np.cos(u), np.full(10, 0.0185), 0.082 * np.sin(u)], 1), np.repeat(V(0, 1, 0)[None], 10, 0), np.full(10, 0.0050), u, np.repeat((STEEL * 0.4)[None], 10, 0))
    axis = turn(V(0, -0.050, 0)[None])[0]
    for w in (-1, 1):
        b.put(hose([(w * 0.070, 0.022, -0.012), (w * 0.072, 0.10, -0.020), (w * 0.072, 0.20, -0.012), tuple(axis + [w * 0.072, 0, 0])], 0.0125, 40, 0, 18), DARK * 1.4); b.put(block((w * 0.070, 0.036, -0.012), (0.012, 0.014, 0.026), 0.003), DARK * 1.3); m = lathe([(0, 0), (0.021, 0), (0.021, 0.013), (0.013, 0.016), (0.013, 0.022), (0, 0.022)], 30, (0, 0, 0), "x"); m.p[:, 0] = m.p[:, 0] * w; m.f = np.asarray(m.f) if w > 0 else np.asarray(m.f)[:, ::-1]; b.put(Mesh(m.p + axis + [w * 0.064, 0, 0], m.f), BRASS * 0.7)
    b.put(hose([tuple(axis + [-0.074, 0, 0]), tuple(axis), tuple(axis + [0.074, 0, 0])], 0.0100, 6, 0, 16), STEEL * 0.5); b.put(block((0, 0.066, -0.052), (0.046, 0.032, 0.030), 0.006), DARK * 1.7, 0.0006, 0, 0.02); [b.put(block((0, 0.050 + k * 0.011, -0.083), (0.038, 0.0022, 0.003), 0.001), DARK * 1.5) for k in range(4)]
    b.put(hose([(0.024, 0.090, -0.070), (0.034, 0.140, -0.100), (0.026, 0.215, -0.080), (0.010, 0.262, -0.030), tuple(axis + [0.012, -0.004, -0.010])], 0.0058, 60, 0, 10), DARK * 0.5); b.put(hose([(-0.030, 0.050, -0.080), (-0.050, 0.030, -0.098), (-0.066, 0.014, -0.074)], 0.0050, 24, 0, 10), DARK * 0.5)
    b.store("dish", 0.10)


# ------------------------------------------------------------------------------------------------ Bewuchs
def make_growth():
    """Was in den Jahren auf dem Wrack gewachsen ist. Als Wurzel und Zahl steht bei jeder Ecke, wo das Tier sitzt und wann es weggeputzt ist"""
    P, F, n = [], [], 0
    for name in ("hull", "rail", "planes", "tower"):
        m = np.load(f"{d.TARGET}/yard-{name}.npz"); P.append(m["p"]); F.append(m["f"].astype(int) + n); n += len(m["p"])
    p, f = np.concatenate(P), np.concatenate(F)
    def free(q):   # Name, Scheiben, Luke und Schraube bleiben frei
        x, y, z = q.T; a = np.arctan2(z, y); r = np.hypot(y, z); body = r < 0.93; name = body & (z > 0) & (a > 0.55) & (a < 1.03) & (np.abs(x) < 1.40); glass = np.minimum.reduce([np.linalg.norm(q * [1, 1, 1] - [u, v, w * s], axis=1) for u, v, w in PORTS for s in (1, -1)]) < 0.205; hatch = (np.hypot(x - 0.5, z) < 0.30) & (y > 1.5); lens = (y > 2.40); screw = (x < -3.22) & (r < 0.50); return ~(name | glass | hatch | lens | screw)
    def crust(q, m): under = smooth(-m[:, 1], -0.35, 0.6); return free(q) * (0.25 + 0.9 * under + 0.5 * smooth(np.abs(m[:, 2]), 0.6, 1.0)) * (1 - 0.65 * smooth(m[:, 1], 0.55, 0.9)) * np.where(q[:, 1] > 1.6, 0.35, 1)
    def lit(q, m): return free(q) * (smooth(m[:, 1], -0.25, 0.7) + 0.15) * np.where(q[:, 1] > 1.7, 0.6, 1)
    def edge(q, m): return free(q) * (0.15 + smooth(np.abs(q[:, 1] - 0.95), 0.25, 0.0) * 0.6 + smooth(-m[:, 1], 0.0, 0.7) * 0.8 + 0.8 * (q[:, 1] > 1.35))
    A = fouling.grow(p, f, {"barnacles": 2600, "specks": 5200, "worms": 520, "mussels": 420}, crust, 3); B = fouling.grow(p, f, {"tufts": 1050, "weeds": 210, "ferns": 260}, lit, 5); C = fouling.grow(p, f, {"fingers": 60, "lumps": 95, "plumes": 34, "ferns": 200}, edge, 9)
    out = []; n = 0
    for q in (A, B, C): out.append((q[0], q[1] + n, *q[2:])); n += len(q[0])
    p, f, c, root, age = (np.concatenate([o[k] for o in out]) for k in range(5)); m = Mesh(p, f.astype(np.uint32)); ao = 0.55 + 0.45 * smooth(np.linalg.norm(p - root, axis=1), 0.0, 0.03); most = np.load(f"{d.TARGET}/yard-hull.npz")
    np.savez(f"{d.TARGET}/yard-growth.npz", p=p, n=normals(m), f=m.f, ao=ao.astype(np.float32), worn=np.zeros(len(p), np.float32), a_color=np.clip(c, 0, 1).astype(np.float32), a_aGrow=np.concatenate([root, age[:, None]], 1).astype(np.float32)); print("NEU growth", len(f), "Dreiecke", len(p), flush=True)


if __name__ == "__main__":
    for job in JOBS_ or ["hull", "rail", "dish", "growth"]: globals()[f"make_{job}"]()
