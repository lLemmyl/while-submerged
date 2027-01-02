"""Die Tiefseestation für die Stufe „Tiefsee“. Maße und Stücke wie build() in web/js/station.js: Garten, Labor, Werft, Gänge, Beine, Kuppeln.
blender -b -P richpack/station.py -- FORMEN ZIEL       Jede Ecke kennt ihr Stück (aStep.x), y = 2 heißt Holz"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
import diver as d
from diver import STEEL, TAU, block, curve, hose, lathe, paint, tri  # noqa: E402
import meridian as mer  # noqa: E402
from meridian import Ship, hexbolt, rivet  # noqa: E402
from fouling import stamp  # noqa: E402
from forms import Mesh, fbm, normals, shade, smooth, tube  # noqa: E402

CREAM, ROOF, SHADE, DARK, GREY, BRASS, ORANGE, SOIL, WOOD, RED, TEAL, CLAY, WHITE = map(paint, ("#cfc4a6", "#55696a", "#8d958d", "#27343c", "#84929a", "#a8803c", "#c46a22", "#33261a", "#7d5c38", "#a63c2a", "#3a7387", "#a35c36", "#dcd6c4"))
NAMES = ["gardenLegs", "garden", "beds", "dome", "labLegs", "lab", "tower", "dish", "dockLegs", "dock", "dockDome", "west", "east", "power", "lines", "bolts", "guest"]
V = lambda *q: np.array(q, float)
rnd = np.random.default_rng(21)
FLOOR, WALL = 0.26, 0.80


class Room:
    def __init__(self, x, z, r, turn): self.x, self.z, self.r, self.turn = x, z, r, turn
    def at(self, a, r, y): a, r, y = np.broadcast_arrays(np.asarray(a, float), np.asarray(r, float), np.asarray(y, float)); return np.stack([self.x + np.sin(a) * r, y, self.z + np.cos(a) * r], -1)
GARDEN, LAB, DOCK = Room(0, 0, 1.32, 0.10), Room(-2.25, 0.72, 0.78, 0.34), Room(2.3, 0.78, 0.86, 0.46)
sm = lambda x, a, b: float(smooth(np.array([x]), a, b)[0])


def height(x, z):   # wie height() in web/js/environment.js
    r = math.hypot(x, z); out = sm(r, 7, 19); hills = math.sin(x * 0.23 + 1) * math.cos(z * 0.19) * 0.9 + math.sin(x * 0.07 - z * 0.09) * 1.6 + math.sin(x * 0.51 + z * 0.33) * math.sin(z * 0.47 - x * 0.2) * 0.45; small = math.sin(x * 0.9 + math.sin(z * 0.7)) * math.sin(z * 0.8) * 0.09 + math.sin(x * 1.9 - z * 1.3) * 0.025
    return -0.55 + hills * out + small * sm(r, 2, 8) + max(0, r - 16) * 0.06
SITE = (4.05, -9.75); BASE = height(*SITE) + 0.05
ground = lambda x, z: height(SITE[0] + x, SITE[1] + z) - BASE


def unbury(ao, f):
    """Ecken, die im Nachbarteil stecken, sind rabenschwarz und ziehen Schatten über die ganze Fläche: Sie bekommen den Wert ihrer sichtbaren Nachbarn"""
    ao = np.asarray(ao, float).copy(); e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]).astype(int); e = np.concatenate([e, e[:, ::-1]])
    for _ in range(2): low = ao < 0.16; seen = ~low[e[:, 1]] & low[e[:, 0]]; n = np.bincount(e[seen, 0], minlength=len(ao)); total = np.bincount(e[seen, 0], ao[e[seen, 1]], len(ao)); ao = np.where(low & (n > 0), 0.62 * total / np.maximum(n, 1), ao)
    return ao


class House(Ship):
    def __init__(self): super().__init__(); self.steps = []; self.now = 0
    def piece(self, name): self.now = NAMES.index(name); return self
    def raw(self, p, f, c, run=0.0, wood=0.0): super().raw(p, f, c, wood if wood else run); self.steps.append((self.now, 2.0 if wood else 0.0))
    def wood(self, m, color, grain, dent=0.0008, most=0.05):
        from workshop import split; f = np.asarray(m.f if isinstance(m.f, np.ndarray) else tri(m).f, int); p, _, f = split(np.asarray(m.p, float), np.zeros((len(m.p), 3)), f, most); p = p + normals(Mesh(p, f)) * (fbm(p * 9 + rnd.uniform(0, 9), 3, 5) * dent * 2)[:, None]; self.raw(p, f, np.repeat((np.asarray(color) * rnd.uniform(0.8, 1.2))[None], len(p), 0), wood=grain)
    def store(self, name, reach=0.12, samples=40):
        steps = np.concatenate([np.repeat([[s, w, 0.0]], len(q[0]), 0) for (s, w), q in zip(self.steps, self.done)]); p, f, c, run = self.all(); m = Mesh(p, f.astype(np.uint32)); ao = shade(m, reach=reach, floor=False, samples=samples); ao = unbury(ao, m.f)
        np.savez(f"{d.TARGET}/yard-{name}.npz", p=p, n=normals(m), f=m.f, ao=ao.astype(np.float32), worn=np.zeros(len(p), np.float32), scaly=np.clip(run, 0, 1).astype(np.float32), a_color=np.clip(c, 0, None).astype(np.float32), a_aStep=steps.astype(np.float32)); print("NEU", name, len(f), "Dreiecke", len(p), np.round(p.min(0), 3), np.round(p.max(0), 3), flush=True)

    # ---- Werkzeuge
    def rod(self, a, c, r, color, r1=None, sides=16, run=0.0): a, c = V(*a), V(*c); t = np.linspace(0, 1, 4)[:, None]; rr = r + ((r1 or r) - r) * t[:, 0]; self.put(tri(tube(a + (c - a) * t, rr, sides, cap=False)), color, 0, run)
    def turn(self, a, c, rows, color, sides=28, dent=0.0, run=0.0):
        """Drehteil von a nach c, rows = [Radius, Weg 0 bis 1]"""
        a, c = V(*a), V(*c); way = c - a; long = np.linalg.norm(way); way /= long; u = np.cross(way, [0.2, 0.1, 1.0] if abs(way[2]) < 0.9 else [1.0, 0.1, 0]); u /= np.linalg.norm(u); v = np.cross(way, u); m = lathe([(r, t * long) for r, t in rows], sides); f = np.asarray(m.f); f = f if np.dot(np.cross(u, way), v) > 0 else f[:, ::-1]; self.put(Mesh(a + m.p[:, :1] * u + m.p[:, 1:2] * way + m.p[:, 2:3] * v, f), color, dent, run)
    def spun(self, m, rows, color, sides=160, dent=0.0, run=0.0, most=None): self.put(lathe(rows, sides, (m.x, 0, m.z)), color, dent, run, most)
    def bolts(self, at, way, size, color=None, form=None): at = np.atleast_2d(at); n = len(at); way = np.broadcast_to(np.asarray(way, float), (n, 3)); self.many(form or hexbolt(), at, way, np.full(n, size), rnd.uniform(0, 6, n), np.repeat((DARK * 1.2 if color is None else color)[None], n, 0) * rnd.uniform(0.8, 1.2, (n, 1)))
    def bar(self, path, out, wide, high, color, run=0.0, soft=0.2, closed=False):
        """Flachstahl oder Kastenprofil entlang einer Linie. out: wohin die Oberseite zeigt"""
        q, up = np.asarray(path, float), np.asarray(out, float); way = np.roll(q, -1, 0) - np.roll(q, 1, 0) if closed else np.gradient(q, axis=0); way /= np.linalg.norm(way, axis=1, keepdims=True); up = np.broadcast_to(up, q.shape); side = np.cross(way, up); side /= np.linalg.norm(side, axis=1, keepdims=True); up = np.cross(side, way); s = soft * min(wide, high); w, h = wide / 2, high / 2; ring = [(-w, -h + s), (-w, h - s), (-w + s, h), (w - s, h), (w, h - s), (w, -h + s), (w - s, -h), (-w + s, -h)]
        P = np.stack([q + side * a + up * b for a, b in ring], 1).reshape(-1, 3); n = len(q); F = [(i * 8 + j, i * 8 + (j + 1) % 8, (i + 1) % n * 8 + (j + 1) % 8, (i + 1) % n * 8 + j) for i in range(n if closed else n - 1) for j in range(8)]
        if not closed: F += [tuple(range(8))[::-1], tuple((n - 1) * 8 + j for j in range(8))]
        m = tri(Mesh(P, F)); e = m.p[m.f] - P.mean(0); good = np.einsum("ij,ij->", e[:, 0], np.cross(e[:, 1], e[:, 2])) > 0; self.put(Mesh(m.p, m.f if good else m.f[:, ::-1]), color, 0, run)
    def ring(self, m, r, y, wide, high, color, run=0.0, sides=180, up=None): t = np.linspace(0, TAU, sides, endpoint=False); self.bar(m.at(t, r, y), m.at(t, 1, 0) - m.at(t, 0, 0) if up is None else up, wide, high, color, run, closed=True)
    def pipe(self, points, r, color, n=60, sides=14, run=0.0, clamps=()):
        c = curve(points, n); self.put(tri(tube(c, np.full(n, r), sides, cap=False)), color, 0, run)
        for t in clamps: i = min(n - 2, int(t * (n - 1))); way = c[i + 1] - c[i]; way /= np.linalg.norm(way); self.turn(c[i] - way * r * 0.6, c[i] + way * r * 0.6, [(r * 0.9, 0), (r * 1.22, 0), (r * 1.28, 0.15), (r * 1.28, 0.85), (r * 1.22, 1), (r * 0.9, 1)], GREY * 0.6, 20)


def window(b, m, R, a, y, r, tone=BRASS):
    """Runde Scheibe in schwerer Fassung, mit Schrauben, Dichtung und einem Regendach aus Blech, wie an alten Tauchglocken"""
    s, c = math.sin(a), math.cos(a); out, side, up = V(s, 0, c), V(c, 0, -s), V(0, 1, 0); mid = V(m.x + s * (R + 0.002), y, m.z + c * (R + 0.002)); P = lambda k: Mesh(mid + k.p[:, :1] * side + k.p[:, 1:2] * up + k.p[:, 2:3] * out, k.f); q = r / 0.118
    b.put(P(lathe([(1.36 * r, -0.05), (1.36 * r, 0.003), (1.32 * r, 0.008), (1.20 * r, 0.010), (1.18 * r, 0.018 * q), (1.13 * r, 0.024 * q), (1.04 * r, 0.025 * q), (1.00 * r, 0.021 * q), (0.985 * r, 0.013 * q), (0.98 * r, -0.03)], 80, (0, 0, 0), "z")), tone, 0.0006, 0.2)
    t = np.arange(12) * TAU / 12 + 0.13; b.bolts(mid + np.cos(t)[:, None] * 1.265 * r * side + np.sin(t)[:, None] * 1.265 * r * up + out * 0.0092, out, 0.0060 * q); t = np.linspace(0, TAU, 80, endpoint=False); b.put(tri(tube(mid + np.cos(np.append(t, 0))[:, None] * 0.985 * r * side + np.sin(np.append(t, 0))[:, None] * 0.985 * r * up + out * 0.0135 * q, np.full(81, 0.0042), 8, cap=False)), DARK * 0.4)


def drum(b, m, low, high, bays, windows, wy, wr, seed):
    """Wand aus gebogenen Blechen zwischen aufgeschraubten Spanten: Schweißnähte, leichte Beulen, Laufspuren unter Kante und Fenstern"""
    g = np.random.default_rng(seed); r = m.r; ribs = np.array(bays); ys = np.unique(np.concatenate([np.linspace(low + 0.02, high - 0.05, 44), [wy - wr * 1.75 + e for e in (-0.002, 0, 0.002)]])); a = np.linspace(0, TAU, 520, endpoint=False); A, Y = np.meshgrid(a, ys); A, Y = A.ravel(), Y.ravel(); near = np.min(np.abs((A[:, None] - ribs[None] + math.pi) % TAU - math.pi), 1); wide = TAU / len(ribs); lane = np.clip(near / (wide / 2), 0, 1)
    glass = np.min(np.hypot(((A[:, None] - np.array(windows)[None] + math.pi) % TAU - math.pi) * r, (Y - wy)[:, None]), 1); calm = smooth(glass, wr * 1.35, wr * 2.3); q = np.stack([np.sin(A) * r * 3, Y * 3, np.cos(A) * r * 3], 1) + seed; t = (Y - low) / (high - low)
    out = -0.0075 * np.sin(np.pi * np.clip(t, 0, 1)) * np.sin(lane * math.pi / 2) ** 0.8 * calm * (0.4 + 1.1 * np.clip(fbm(q, 2, 4) + 0.4, 0, 1)) + 0.0030 * fbm(q * 1.7, 3, 6) * calm + 0.0022 * np.exp(-((Y - (wy - wr * 1.75)) / 0.0045) ** 2) * (0.7 + 0.5 * np.sin(A * r * 420)); P = m.at(A, r + out, Y)
    w = len(a); i, k = np.arange(len(ys) - 1)[:, None] * w, np.arange(w)[None]; k1 = (k + 1) % w; F = np.concatenate([np.stack([(i + k).ravel(), (i + k1).ravel(), (i + w + k1).ravel()], 1), np.stack([(i + k).ravel(), (i + w + k1).ravel(), (i + w + k).ravel()], 1)])
    col = lambda f, s: np.clip(fbm(np.stack([A * r * f, Y * 0.8, np.full(len(A), s)], 1), 3, seed) * 2.2, 0, 1); run = col(26, 1) * np.exp(-(high - 0.05 - Y) * 5.5) * 0.9 + 0.7 * col(34, 5) * np.exp(-np.clip(wy - wr * 1.2 - Y, 0, 9) * 9) * (Y < wy - wr) * (np.min(np.abs((A[:, None] - np.array(windows)[None] + math.pi) % TAU - math.pi), 1) * r < wr * 1.2) + 0.5 * np.exp(-near * r / 0.02) * col(9, 7) + 0.6 * np.clip(1 - t * 4, 0, 1) * col(5, 9)
    tone = g.uniform(0.90, 1.06, len(ribs))[np.argmin(np.abs((A[:, None] - ribs[None] - wide / 2 + math.pi) % TAU - math.pi), 1)]; b.raw(P, F, CREAM * tone[:, None], np.clip(run, 0, 1))
    for v in ribs:   # Spant: aufgesetzter Flachstahl mit Schrauben
        y = np.linspace(low + 0.05, high - 0.055, 12); b.bar(m.at(np.full(12, v), r + 0.0045, y), m.at(v, 1, 0) - m.at(v, 0, 0), 0.034, 0.010, CREAM * 0.88, 0.25); y = np.arange(low + 0.075, high - 0.07, 0.058); b.bolts(m.at(np.full(len(y), v), r + 0.0092, y), m.at(v, 1, 0) - m.at(v, 0, 0), 0.0058, SHADE * 0.8, rivet(10))
    # Boden: gewölbtes Blech mit Trägern, unten ein Rammschutz, oben ein Kragen
    b.spun(m, [(0, low - 0.13), (r * 0.62, low - 0.13), (r * 0.78, low - 0.105), (r * 0.90, low - 0.07), (r * 0.965, low - 0.03), (r * 0.992, low), (r, low + 0.022)], CREAM * 0.62, 180, 0.004, 0.25, 0.06)
    for k in range(12): v = k / 12 * TAU + 0.13; b.bar(m.at(np.full(6, v), np.linspace(0.10, r * 0.93, 6), [low - 0.142, low - 0.142, low - 0.142, low - 0.140, low - 0.118, low - 0.072]), [0, 1, 0], 0.022, 0.036, DARK * 1.3, 0.3)
    t = np.linspace(0, TAU, 240, endpoint=False); b.put(tri(tube(m.at(np.append(t, 0), r + 0.016, low + 0.045 + 0.0015 * np.sin(np.append(t, 0) * 7)), np.full(241, 0.0215), 14, cap=False)), ORANGE, 0.0010, 0.15); n = len(ribs) * 2
    for v in np.arange(n) * TAU / n + ribs[0]: o = m.at(v, 1, 0) - m.at(v, 0, 0); w_ = np.linspace(-0.3, math.pi + 0.3, 13); b.bar(np.array([m.at(v, r + 0.016, low + 0.045) + (o * math.sin(e) + V(0, 1, 0) * math.cos(e)) * 0.0235 for e in w_]), np.array([o * math.sin(e) + V(0, 1, 0) * math.cos(e) for e in w_]), 0.018, 0.0035, GREY * 0.55, 0.3)
    b.spun(m, [(r - 0.004, high - 0.052), (r + 0.016, high - 0.050), (r + 0.018, high - 0.044), (r + 0.007, high - 0.040), (r + 0.007, high - 0.016), (r + 0.030, high - 0.012), (r + 0.031, high - 0.002), (r + 0.026, high), (r * 0.86, high)], CREAM * 0.8, 200, 0, 0.35)


def bumped(n, start=0.0): return start + np.arange(n) * TAU / n


def walkway(b, m, r, y, n):
    """Umlauf: Gitterrost auf Konsolen, Stützen mit Fußplatten, Handlauf und zwei Seile, oben auf jeder zweiten Stütze eine Lampe im Korb"""
    inner, outer = m.r - 0.045, r + 0.022
    for q, w in ((inner, 0.010), (outer, 0.010)): b.ring(m, q, y + 0.010, 0.020, w, GREY * 0.6, 0.2, 180)
    for q in np.linspace(inner + 0.02, outer - 0.02, 5)[:]: b.ring(m, q, y + 0.0135, 0.0035, 0.012, GREY * 0.62, 0, 160, [0, 1, 0])
    count = int(TAU * outer / 0.0155); t = np.arange(count) * TAU / count; k = block((0, 0, 0), (0.0016, 0.0062, (outer - inner) / 2), 0.0006); P = np.asarray(k.p); F = np.asarray(tri(k).f); mid = (inner + outer) / 2; c, s = np.cos(t), np.sin(t); Q = np.stack([m.x + s[:, None] * (mid + P[:, 2]) + c[:, None] * P[:, 0], np.broadcast_to(y + 0.0150 + P[:, 1], (count, len(P))), m.z + c[:, None] * (mid + P[:, 2]) - s[:, None] * P[:, 0]], 2).reshape(-1, 3); F = (F[None] + (np.arange(count) * len(P))[:, None, None]).reshape(-1, 3); b.raw(Q, F, np.repeat((GREY * 0.55)[None], len(Q), 0))
    for v in bumped(n): o = m.at(v, 1, 0) - m.at(v, 0, 0); b.bar(np.array([m.at(v, q, h) for q, h in ((m.r + 0.004, y - 0.075), (m.r + 0.03, y - 0.05), (outer - 0.01, y + 0.001))]), [0, 1, 0], 0.010, 0.012, DARK * 1.4, 0.2)
    b.ring(m, outer + 0.002, y + 0.026, 0.026, 0.0030, ORANGE * 0.9, 0.2)
    t = np.linspace(0, TAU, 201); b.put(tri(tube(m.at(t, r + 0.0015 * np.sin(t * n), y + 0.170 + 0.0010 * np.sin(t * n * 0.5)), np.full(201, 0.0078), 10, cap=False)), GREY * 0.85)
    for h in (0.070, 0.118): t = np.linspace(0, TAU, n * 6 + 1); b.put(tri(tube(m.at(t, r, y + h - 0.004 * np.sin(np.linspace(0, n * math.pi, n * 6 + 1)) ** 2), np.full(n * 6 + 1, 0.0018), 5, cap=False)), DARK * 1.5)
    for i, v in enumerate(bumped(n)):
        o = m.at(v, 1, 0) - m.at(v, 0, 0); p = m.at(v, r, y + 0.018); lean = o * rnd.uniform(-0.003, 0.003); b.rod(p, p + V(0, 0.152, 0) + lean, 0.0058, GREY * 0.8, sides=10); b.put(block(tuple(p + V(0, 0.003, 0)), (0.018, 0.0028, 0.018), 0.001, (0, v, 0)), GREY * 0.6, 0, 0.3); b.bolts([p + V(e * 0.012, 0.0055, f * 0.012) for e in (-1, 1) for f in (-1, 1)], [0, 1, 0], 0.0026); b.put(lathe([(0, -0.012), (0.0100, -0.009), (0.0118, 0), (0.0100, 0.009), (0, 0.012)], 14, p + V(0, 0.152, 0)), GREY * 0.8)
        if i % 2 == 0:
            q = m.at(v, r, y + 0.195); b.put(lathe([(0, -0.026), (0.012, -0.026), (0.016, -0.018), (0.016, -0.012), (0, -0.012)], 18, q), DARK * 1.2); b.put(lathe([(0, 0.026), (0.006, 0.0255), (0.013, 0.021), (0.0150, 0.017), (0.0135, 0.016), (0, 0.020)], 18, q), DARK * 1.2)
            for e in bumped(4, 0.4): b.pipe([q + V(math.cos(e) * 0.016, -0.014, math.sin(e) * 0.016), q + V(math.cos(e) * 0.0235, 0.002, math.sin(e) * 0.0235), q + V(math.cos(e) * 0.014, 0.019, math.sin(e) * 0.014)], 0.0013, DARK * 1.4, 8, 5)


def legs(b, m, n, start):
    """Beine: Rohr mit Muffe, blanker Kolben, Gelenk mit Bolzen, breiter Teller mit Rippen, halb im Sand. Dazwischen Zugstangen mit Spannschlössern"""
    r = m.r; feet = []
    # Tragrahmen: Kastenring mit Querträgern zur Mitte. Daran hängen die Beine, wenn sie am Seil herunterkommen, und darauf setzt der Raum auf
    b.ring(m, r * 0.975, FLOOR - 0.060, 0.026, 0.058, DARK * 1.45, 0.25); b.ring(m, r * 0.975 + 0.0145, FLOOR - 0.060, 0.040, 0.005, DARK * 1.2, 0.2); hub = V(m.x, FLOOR - 0.160, m.z)
    b.put(lathe([(0, -0.030), (0.075, -0.030), (0.080, -0.024), (0.082, 0.018), (0.150, 0.018), (0.154, 0.022), (0.154, 0.030), (0, 0.030)], 64, hub), DARK * 1.4, 0.0008, 0.2)
    for i in range(n):
        a = start + i / n * TAU; o = V(math.sin(a), 0, math.cos(a)); side = V(o[2], 0, -o[0]); mid = V(m.x, 0, m.z)
        way = np.array([mid + o * r * f + V(0, FLOOR + h, 0) for f, h in ((0.075 / r, -0.160), (0.30, -0.160), (0.60, -0.160), (0.88, -0.107), (0.965, -0.078))]); b.bar(way, V(0, 1, 0), 0.010, 0.040, DARK * 1.35, 0.25)
        for h in (-0.0205, 0.0205): b.bar(way + V(0, h, 0), V(0, 1, 0), 0.040, 0.005, DARK * 1.3, 0.2)
        for f in (0.22, 0.42): b.bar(np.array([mid + o * r * f + side * w * 0.020 + V(0, FLOOR - 0.160, 0) for w in (-1, 1)]), V(0, 1, 0), 0.005, 0.036, DARK * 1.3)
        b.bolts([hub + o * 0.115 + side * w * 0.030 + V(0, 0.031, 0) for w in (-1, 1)], [0, 1, 0], 0.0075); b.bolts([mid + (o * r * 0.975 + side * w * 0.050) + o * 0.018 + V(0, FLOOR + h, 0) for w in (-1, 1) for h in (-0.074, -0.046)], o, 0.0070)
    for i in range(n):
        a = start + i / n * TAU; o = V(math.sin(a), 0, math.cos(a)); side = V(o[2], 0, -o[0]); R = r * 1.30; x, z = m.x + o[0] * R, m.z + o[2] * R; low = ground(x, z); foot = V(x, low + 0.012, z); hip = V(m.x + o[0] * r * 0.965, FLOOR - 0.012, m.z + o[2] * r * 0.965); belly = V(m.x + o[0] * r * 0.60, FLOOR - 0.145, m.z + o[2] * r * 0.60); ankle = foot + V(0, 0.082, 0); feet.append((foot, hip, a)); way = hip - ankle; long = np.linalg.norm(way); u = way / long
        b.turn(ankle + u * 0.02, hip - u * 0.02, [(0.020, 0), (0.0255, 0.01), (0.0255, 0.42), (0.0, 0.42)], paint("#b9c0c2"), 24); b.turn(ankle + way * 0.40, hip - u * 0.015, [(0.0, 0), (0.043, 0), (0.046, 0.03), (0.046, 0.11), (0.041, 0.13), (0.041, 0.86), (0.047, 0.88), (0.047, 0.98), (0.034, 1.0), (0, 1.0)], DARK * 1.5, 32, 0.0008, 0.2)
        q = ankle + way * 0.44; t = np.arange(6) * TAU / 6; v1 = np.cross(u, side); b.bolts([q + (side * math.cos(e) + v1 * math.sin(e)) * 0.0455 for e in t], [side * math.cos(e) + v1 * math.sin(e) for e in t], 0.0055)
        for w in (-1, 1): b.put(block((0, 0, 0), (0.006, 0.050, 0.034), 0.003), DARK) if False else b.bar(np.array([hip + side * w * 0.040 + V(0, 0.055, 0) - o * 0.005, hip + side * w * 0.040, hip + side * w * 0.040 - u * 0.045]), o, 0.0, 0.0, DARK) if False else b.bar(np.array([hip + side * w * 0.041 + V(0, 0.050, 0) - o * 0.012, hip + side * w * 0.041 + V(0, 0.01, 0), hip + side * w * 0.041 - u * 0.050]), side, 0.062, 0.010, DARK * 1.3, 0.3)
        b.turn(hip - side * 0.056 - u * 0.020, hip + side * 0.056 - u * 0.020, [(0, 0), (0.016, 0), (0.016, 0.06), (0.011, 0.06), (0.011, 0.94), (0.016, 0.94), (0.016, 1), (0, 1)], GREY * 0.9, 20)
        # Teller
        b.put(lathe([(0.205, -0.030), (0.205, 0.004), (0.200, 0.011), (0.188, 0.011), (0.184, 0.005), (0.075, 0.016), (0.062, 0.022), (0.056, 0.046), (0.030, 0.055), (0, 0.056)], 64, foot), DARK * 1.35, 0.0014, 0.25, 0.05); b.put(lathe([(0, -0.030), (0.026, -0.020), (0.034, 0), (0.028, 0.018), (0, 0.030)], 28, ankle - V(0, 0.010, 0)), GREY * 0.8)
        for e in bumped(8, a): p = V(math.sin(e), 0, math.cos(e)); b.bar(np.array([foot + p * 0.060 + V(0, 0.030, 0), foot + p * 0.12 + V(0, 0.021, 0), foot + p * 0.182 + V(0, 0.010, 0)]), [0, 1, 0], 0.008, 0.022, DARK * 1.35, 0.3); b.bolts([foot + V(math.sin(e + 0.39), 0, math.cos(e + 0.39)) * 0.155 + V(0, 0.0095, 0)], [0, 1, 0], 0.0085)
        # Stützzylinder vom Bauch zum Bein
        end = ankle + way * 0.50; v = end - belly; w = v / np.linalg.norm(v); b.turn(belly + w * 0.02, belly + v * 0.60, [(0, 0), (0.030, 0), (0.034, 0.03), (0.034, 0.94), (0.038, 0.95), (0.038, 1.0), (0.018, 1.0)], ORANGE, 28, 0.0006, 0.15); b.rod(belly + v * 0.58, end - w * 0.03, 0.0150, paint("#c3c9ca"), sides=18); b.put(lathe([(0, -0.030), (0.022, -0.024), (0.026, 0), (0.022, 0.024), (0, 0.030)], 22, end), DARK * 1.3); b.turn(end - side * 0.046, end + side * 0.046, [(0, 0), (0.012, 0), (0.012, 1), (0, 1)], GREY * 0.8, 16); b.put(block(tuple(belly + V(0, 0.010, 0)), (0.045, 0.018, 0.045), 0.004, (0, a, 0)), DARK * 1.4, 0, 0.3); b.pipe([belly + v * 0.10 + V(0, -0.034, 0), belly + v * 0.12 + V(0, -0.080, 0), belly + v * 0.05 + V(0, -0.050, 0), belly + V(0, -0.004, 0) - o * 0.06], 0.0065, DARK * 0.6, 26, 10)
    for i in range(n):
        for j in ((i + 1) % n, (i - 1) % n):
            a0, h0, _ = feet[i]; _, h1, _ = feet[j]; s = a0 + V(0, 0.085, 0); e = (h0 + h1) / 2 * [1, 0, 1] + V(0, FLOOR - 0.045, 0); mid0 = V(m.x, 0, m.z); flat = e - mid0; flat[1] = 0; e = e * [0, 1, 0] + mid0 * [1, 0, 1] + flat / np.linalg.norm(flat) * r * 0.94; w = e - s; u = w / np.linalg.norm(w); b.rod(s, e, 0.0058, GREY * 0.6, sides=10); b.turn(s + w * 0.42, s + w * 0.56, [(0.006, 0), (0.0115, 0.04), (0.0115, 0.22), (0.0085, 0.26), (0.0085, 0.74), (0.0115, 0.78), (0.0115, 0.96), (0.006, 1)], GREY * 0.5, 14)


def dome(b, m, y, r, h, ribs, start):
    """Kuppel: T-Profile außen auf dem Acrylglas, Pressleisten mit Schrauben, gegossene Knoten, unten ein Flansch, oben eine Nabe"""
    arc = lambda t, o=0.0: ((math.cos(t * math.pi / 2)) * (r + o), y + math.sin(t * math.pi / 2) * (h + o)); top = 0.93; ts = np.linspace(0.0, top, 34)
    for a in start + np.arange(ribs) * TAU / ribs:
        o = V(math.sin(a), 0, math.cos(a)); P = np.array([m.at(a, *arc(t, 0.004)) for t in ts]); N = np.array([o * math.cos(t * math.pi / 2) / r + V(0, 1, 0) * math.sin(t * math.pi / 2) / h for t in ts]); N /= np.linalg.norm(N, axis=1, keepdims=True); side = V(o[2], 0, -o[0]); b.bar(P, N, 0.030, 0.007, SHADE * 0.85, 0.15); b.bar(P + N * 0.013, N, 0.009, 0.022, SHADE * 0.8, 0.1); b.bar(P - N * 0.016, N, 0.020, 0.010, SHADE * 0.6)
        gap = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); s = np.arange(0.05, gap[-1] - 0.03, 0.052); q = np.stack([np.interp(s, gap, P[:, k]) for k in range(3)], 1); nn = np.stack([np.interp(s, gap, N[:, k]) for k in range(3)], 1)
        for w in (-1, 1): b.bolts(q + side * w * 0.0100 + nn * 0.0035, nn, 0.0030)
        for t in (0.30, 0.60): q0 = m.at(a, *arc(t, 0.004)); nn0 = o * math.cos(t * math.pi / 2) / r + V(0, 1, 0) * math.sin(t * math.pi / 2) / h; nn0 /= np.linalg.norm(nn0); b.turn(q0 - nn0 * 0.004, q0 + nn0 * 0.030, [(0.034, 0), (0.034, 0.25), (0.030, 0.34), (0.022, 0.80), (0.018, 0.96), (0, 1.0)], BRASS * 0.8, 24, 0.0005); u1 = np.cross(nn0, side); b.bolts([q0 + (side * math.cos(e) + u1 * math.sin(e)) * 0.027 + nn0 * 0.006 for e in bumped(4, 0.78)], nn0, 0.0036)
    t = np.linspace(0, TAU, ribs * 14, endpoint=False)
    for k in (0.30, 0.60):
        rr, up = arc(k, 0.004); nn = (m.at(t, 1, 0) - m.at(t, 0, 0)) * math.cos(k * math.pi / 2) / r + np.array([0, 1, 0]) * math.sin(k * math.pi / 2) / h; nn /= np.linalg.norm(nn, axis=1, keepdims=True); b.bar(m.at(t, rr, up), nn, 0.024, 0.007, SHADE * 0.85, 0.15, closed=True); b.bar(m.at(t, rr, up) + nn * 0.010, nn, 0.007, 0.016, SHADE * 0.8, closed=True)
    b.spun(m, [(r - 0.030, y - 0.012), (r + 0.052, y - 0.012), (r + 0.055, y - 0.006), (r + 0.055, y + 0.010), (r + 0.050, y + 0.015), (r + 0.016, y + 0.016), (r + 0.013, y + 0.034), (r - 0.004, y + 0.036), (r - 0.012, y + 0.016), (r - 0.030, y + 0.014)], ORANGE * 0.95, 220, 0, 0.2); n = int(TAU * r / 0.075); b.bolts(m.at(bumped(n), r + 0.034, y + 0.0150), [0, 1, 0], 0.0068)
    q, up = arc(top); b.spun(m, [(q - 0.030, up - 0.030), (q + 0.034, up - 0.026), (q + 0.040, up - 0.014), (q + 0.040, up + 0.004), (q + 0.030, up + 0.014), (q * 0.86, up + 0.030), (q * 0.80, up + 0.046), (q * 0.55, up + 0.066), (q * 0.42, up + 0.074), (q * 0.40, up + 0.115), (q * 0.46, up + 0.120), (q * 0.46, up + 0.136), (q * 0.34, up + 0.146), (0, up + 0.150)], CREAM * 0.85, 72, 0.0006, 0.3)
    b.bolts(m.at(bumped(14), q + 0.018, up + 0.016), [0, 1, 0], 0.0062)
    for e in bumped(7, 0.2): b.bar(np.array([m.at(e, q * k, up + v) for k, v in ((0.84, 0.030), (0.66, 0.062), (0.44, 0.110))]), [0, 1, 0], 0.007, 0.018, CREAM * 0.75)
    b.ring(m, q + 0.042, up + 0.0, 0.012, 0.008, ORANGE * 0.9, 0, 70); return up + 0.15


def beacon(b, at, r=0.036):
    q = V(*at); b.put(lathe([(0, -r * 1.9), (r * 1.3, -r * 1.9), (r * 1.3, -r * 1.5), (r * 0.95, -r * 1.3), (r * 0.9, -r * 0.85), (0, -r * 0.8)], 24, q), DARK * 1.2); b.put(lathe([(0, r * 1.75), (r * 0.7, r * 1.6), (r * 1.15, r * 1.25), (r * 1.15, r * 1.1), (0, r * 1.15)], 24, q), DARK * 1.2)
    for e in bumped(6): b.pipe([q + V(math.cos(e) * r * 1.1, -r * 1.4, math.sin(e) * r * 1.1), q + V(math.cos(e) * r * 1.42, 0, math.sin(e) * r * 1.42), q + V(math.cos(e) * r * 1.05, r * 1.25, math.sin(e) * r * 1.05)], 0.0024, DARK * 1.5, 10, 6)


def tunnel(b, a, c):
    """Gang: gewelltes Druckrohr zwischen verschraubten Flanschen, oben Leitungen, unten eine Stütze mit Sattel"""
    y = 0.52; w = V(c.x - a.x, 0, c.z - a.z); long = np.linalg.norm(w); u = w / long; side = V(u[2], 0, -u[0]); up = V(0, 1, 0); at = lambda t, s=0.0, h=0.0: V(a.x, y, a.z) + u * t + side * s + up * h; f, t1 = a.r * 0.96, long - c.r * 0.96; mid = (f + t1) / 2; span = t1 - f; n = max(2, round(span / 0.105)); rows = []
    for t in np.linspace(0, 1, n * 12 + 1): e = min(t, 1 - t) * span; k = (0.5 + 0.5 * math.cos((t * n % 1) * TAU)) ** 3; rows.append((0.222 + 0.016 * k * min(1, e / 0.08), t))
    b.turn(at(f), at(t1), rows, CREAM * 0.9, 96, 0.0012, 0.2)
    for t, s in ((f + 0.05, 1), (t1 - 0.05, -1)):
        b.turn(at(t - 0.055 * s), at(t + 0.050 * s), [(0.21, 0), (0.262, 0), (0.266, 0.04), (0.266, 0.38), (0.286, 0.40), (0.290, 0.44), (0.290, 0.60), (0.286, 0.64), (0.262, 0.66), (0.258, 0.90), (0.240, 1.0), (0.21, 1.0)], ORANGE * 0.9, 96, 0.0005, 0.25)
        for e in bumped(12, 0.1): o = side * math.cos(e) + up * math.sin(e); b.bar(np.array([at(t + 0.022 * s) + o * 0.262, at(t + 0.05 * s) + o * 0.250, at(t + 0.085 * s) + o * 0.232]), o, 0.007, 0.020, ORANGE * 0.8, 0.2)
    foot = at(mid); low = ground(foot[0], foot[2]); p = V(foot[0], low + 0.01, foot[2]); b.turn(p + V(0, 0.05, 0), V(foot[0], y - 0.262, foot[2]), [(0.030, 0), (0.030, 0.5), (0.040, 0.5), (0.043, 0.53), (0.043, 0.95), (0.030, 1.0)], DARK * 1.4, 28, 0, 0.2); b.put(lathe([(0.150, -0.03), (0.150, 0.004), (0.144, 0.010), (0.060, 0.018), (0.048, 0.050), (0, 0.052)], 48, p), DARK * 1.3, 0.001, 0.3)
    e = np.linspace(math.pi * 1.16, math.pi * 1.84, 16); b.bar(np.array([foot + (side * math.cos(k) + up * math.sin(k)) * 0.246 for k in e]), np.array([side * math.cos(k) + up * math.sin(k) for k in e]), 0.075, 0.012, DARK * 1.4, 0.3)
    for s, r_ in ((0.045, 0.013), (0.010, 0.010), (-0.022, 0.010), (-0.052, 0.008)): b.pipe([at(f - 0.02, s, 0.20), at(f + 0.05, s, 0.300), at(f + 0.10, s, 0.268)] + [at(k, s, 0.262 + 0.002 * math.sin(k * 40)) for k in np.linspace(f + 0.15, t1 - 0.15, 5)] + [at(t1 - 0.10, s, 0.268), at(t1 - 0.05, s, 0.300), at(t1 + 0.02, s, 0.20)], r_, [DARK * 0.7, ORANGE * 0.6, DARK * 0.9, GREY * 0.7][int(abs(s) * 100) % 4], 70, 10)
    face = math.atan2(u[0], u[2]) - math.copysign(math.pi / 2, u[0])
    for t in ([(f + mid) / 2 + 0.04, (t1 + mid) / 2 - 0.04] if span > 0.5 else [mid]): q = at(t); window(b, Room(q[0], q[2], 0.225, 0), 0.225, face, y + 0.03, 0.075)


def lettering(b, m, R, y, word, tall, deep=0.010):
    """Gegossene Buchstaben auf einer verschraubten Tafel, um die Wand gebogen"""
    c = bpy.data.curves.new("t", "FONT"); c.body = word; c.size = tall * 1.42; c.extrude = deep / 2; c.bevel_depth = 0.0014; c.bevel_resolution = 2; c.space_character = 1.35; c.align_x = "CENTER"; o = bpy.data.objects.new("t", c); bpy.context.collection.objects.link(o); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); k = e.to_mesh(); k.calc_loop_triangles(); p = np.array([v.co[:] for v in k.vertices]); f = np.array([t.vertices[:] for t in k.loop_triangles]); e.to_mesh_clear(); bpy.data.objects.remove(o)
    from workshop import split; p, _, f = split(p, np.zeros((len(p), 3)), f, 0.02); p[:, 1] -= (p[:, 1].min() + p[:, 1].max()) / 2; p[:, 0] -= (p[:, 0].min() + p[:, 0].max()) / 2; wide = np.ptp(p[:, 0]) / 2 + 0.055; high = np.ptp(p[:, 1]) / 2 + 0.030; a = m.turn + p[:, 0] / R; b.raw(m.at(a, R + 0.013 + p[:, 2] + deep / 2, y + p[:, 1]), f, np.repeat((BRASS * 1.05)[None], len(p), 0))
    n = 40; A = m.turn + np.linspace(-wide, wide, n) / R; b.bar(m.at(A, R + 0.0070, y), m.at(A, 1, 0) - m.at(A, 0, 0), high * 2, 0.012, paint("#1d3b4d"), 0.1, 0.25); [b.bar(m.at(A, R + 0.0135, y + s * (high - 0.007)), m.at(A, 1, 0) - m.at(A, 0, 0), 0.006, 0.004, BRASS * 0.8) for s in (-1, 1)]; b.bolts([m.at(m.turn + s * (wide - 0.016) / R, R + 0.0128, y + t * (high - 0.020)) for s in (-1, 1) for t in (-1, 1)], m.at(m.turn, 1, 0) - m.at(m.turn, 0, 0), 0.0055, BRASS * 0.7)


def ladder(b, m, a, r, y0, y1, wide=0.055, hook=0.0):
    side = V(math.cos(a), 0, -math.sin(a)); o = V(math.sin(a), 0, math.cos(a)); top = [m.at(a, r, y1 - 0.03), m.at(a, r - 0.010, y1 + 0.02), m.at(a, r - 0.05, y1 + 0.045), m.at(a, r - 0.10, y1 + 0.02)] if hook else [m.at(a, r, y1)]
    for s in (-1, 1): b.pipe([m.at(a, r, y0) + side * s * wide, m.at(a, r, (y0 + y1) / 2) + side * s * wide] + [q + side * s * wide for q in top], 0.0075, GREY * 0.7, 60, 12)
    for y in np.arange(y0 + 0.05, y1 - 0.02, 0.062): b.rod(m.at(a, r, y) - side * wide, m.at(a, r, y) + side * wide, 0.0050, GREY * 0.75, sides=10)
    for y in np.linspace(max(y0 + 0.1, FLOOR + 0.06), y1 - 0.08, 3): [b.rod(m.at(a, r, y) + side * s * wide, m.at(a, r - 0.055, y) + side * s * wide, 0.0058, DARK * 1.4, sides=10) for s in (-1, 1)]


def box(b, m, R, a, y, w, h, deep, tone, lines=2):
    """Schaltkasten an der Wand: Deckel mit Dichtung, Schrauben, Kabelverschraubungen unten"""
    o = V(math.sin(a), 0, math.cos(a)); side = V(o[2], 0, -o[0]); mid = m.at(a, R + deep / 2 + 0.006, y); b.put(block(tuple(mid), (w, h, deep / 2), 0.004, (0, a, 0)), tone, 0.0005, 0.2, 0.03); b.put(block(tuple(mid + o * (deep / 2 + 0.0030)), (w * 0.94, h * 0.94, 0.0032), 0.0015, (0, a, 0)), tone * 1.08, 0.0004, 0.1, 0.03); b.bolts([mid + side * s * w * 0.82 + V(0, t * h * 0.82, 0) + o * (deep / 2 + 0.0062) for s in (-1, 1) for t in (-1, 1)], o, 0.0042)
    for k in range(lines): x = (k - (lines - 1) / 2) * w * 0.8; p = mid + side * x + V(0, -h, 0); b.turn(p, p - V(0, 0.020, 0), [(0.008, 0), (0.011, 0.05), (0.011, 0.5), (0.007, 0.6), (0.007, 1)], BRASS * 0.7, 6); b.pipe([p - V(0, 0.015, 0), p - V(0, 0.05, 0) - o * 0.004, p + side * x * 0.6 - V(0, 0.10, 0) - o * deep * 0.40, m.at(a + x / R * 2.0, R + 0.012, FLOOR + 0.115)], 0.0052, DARK * 0.6, 26, 8)


def conduit(b, m, R, y, a0, a1, r, tone):
    t = np.linspace(a0, a1, int(abs(a1 - a0) * R / 0.02) + 4); b.put(tri(tube(m.at(t, R + r + 0.006, y + 0.0015 * np.sin(t * 23)), np.full(len(t), r), 10, cap=True)), tone, 0, 0.1)
    for v in np.arange(a0 + 0.08, a1, 0.22): b.put(block(tuple(m.at(v, R + r + 0.006, y)), (0.007, r + 0.004, r + 0.005), 0.0015, (0, v, 0)), GREY * 0.5, 0, 0.3)


# ------------------------------------------------------------------------------------------------ Die Stücke
def garden(b):
    m = GARDEN; b.piece("gardenLegs"); legs(b, m, 6, 0.36); b.piece("garden"); w = [m.turn + i / 12 * TAU for i in range(12)]; ribs = [m.turn + (i + 0.5) / 12 * TAU for i in range(12)]; drum(b, m, FLOOR, WALL, ribs, w, 0.545, 0.118, 3)
    for a in w: window(b, m, m.r, a, 0.545, 0.118)
    walkway(b, m, m.r * 1.10, WALL + 0.01, 28); a = ribs[-1] - 0.0; ladder(b, m, a + 0.085, m.r * 1.10 + 0.045, ground(m.x + math.sin(a) * 1.5, m.z + math.cos(a) * 1.5) - 0.03, WALL + 0.16, 0.055, 1); conduit(b, m, m.r, FLOOR + 0.105, 0.62, 2.7, 0.0085, DARK * 0.8); conduit(b, m, m.r, FLOOR + 0.125, 0.62, 2.5, 0.0055, ORANGE * 0.55); conduit(b, m, m.r, FLOOR + 0.105, 3.5, 5.75, 0.0085, DARK * 0.8)
    box(b, m, m.r, ribs[1] + 0.055, 0.60, 0.042, 0.062, 0.040, GREY * 0.8, 2); box(b, m, m.r, ribs[9] - 0.06, 0.56, 0.036, 0.050, 0.036, ORANGE * 0.8, 1); box(b, m, m.r, ribs[5] + 0.055, 0.60, 0.042, 0.062, 0.040, GREY * 0.8, 2)
    b.piece("beds"); y = WALL + 0.05; b.spun(m, [(0, y + 0.004), (1.19, y + 0.004), (1.19, y - 0.045), (0, y - 0.045)], paint("#5d5546"), 160, 0.001, 0, 0.09)
    def tub(r, high, n, wide_):   # Fass aus Dauben mit Reifen
        for i, a in enumerate(bumped(n)): h = high + rnd.uniform(-0.006, 0.006); b.wood(block(tuple(m.at(a, r, y + h / 2)), (math.pi * r / n - 0.0014, h / 2, 0.0135), 0.003, (0, a, rnd.uniform(-0.01, 0.01))), WOOD, 0.5)
        for h in (0.030, high - 0.035): b.ring(m, r + wide_ * 0.0155, y + h, 0.016, 0.003, DARK * 1.6, 0.4, 140)
    tub(1.065, 0.128, 64, 1); tub(0.725, 0.128, 44, -1); tub(0.295, 0.165, 20, 1)
    for r0, r1, top in ((0.735, 1.055, 0.106), (0.0, 0.285, 0.150)):   # Erde: krümelig, mit Dellen
        R, A = np.meshgrid(np.linspace(r0, r1, 22), np.linspace(0, TAU, 300, endpoint=False)); R, A = R.ravel(), A.ravel(); q = np.stack([np.sin(A) * R, np.zeros(len(A)), np.cos(A) * R], 1); hh = 0.013 * fbm(q * 9, 3, 2) + 0.009 * np.abs(fbm(q * 34, 2, 5)); P = m.at(A, R, y + top + hh); k = np.arange(300)[:, None] * 22; j = np.arange(21)[None]; k1 = (np.arange(300)[:, None] + 1) % 300 * 22; F = np.concatenate([np.stack([(k + j).ravel(), (k + j + 1).ravel(), (k1 + j + 1).ravel()], 1), np.stack([(k + j).ravel(), (k1 + j + 1).ravel(), (k1 + j).ravel()], 1)]); e = P[F]; F = F if np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0])[:, 1].sum() > 0 else F[:, ::-1]; b.raw(P, F, SOIL * (0.7 + 1.2 * np.clip(fbm(q * 21, 2, 9) + 0.4, 0, 1))[:, None])
    t = np.linspace(0, TAU, 120); b.put(tri(tube(m.at(t, 0.895 + 0.03 * np.sin(t * 9), y + 0.122), np.full(120, 0.0055), 8, cap=False)), DARK * 0.5)   # Tropfschlauch
    b.piece("dome"); top = dome(b, m, y, 1.20, 1.10, 12, m.turn); beacon(b, (0, top + 0.05, 0))
    for i in range(3): v = i * TAU / 3; b.pipe([(math.cos(v) * 0.5, y + 0.915, math.sin(v) * 0.5), (math.cos(v) * 0.25, y + 1.005, math.sin(v) * 0.25), (0, y + 1.085, 0)], 0.0035, DARK * 1.4, 12, 6); b.put(lathe([(0, -0.016), (0.010, -0.012), (0.010, 0.012), (0, 0.016)], 12, (math.cos(v) * 0.5, y + 0.925, math.sin(v) * 0.5)), BRASS * 0.7)
    b.spun(m, [(0.474, y + 0.892), (0.478, y + 0.912), (0.500, y + 0.922), (0.522, y + 0.912), (0.526, y + 0.892), (0.520, y + 0.892), (0.500, y + 0.900), (0.480, y + 0.892)], DARK * 1.3, 120)


def lab(b):
    m = LAB; b.piece("labLegs"); legs(b, m, 5, 0.65); b.piece("lab"); w = [m.turn + i / 8 * TAU for i in range(8)]; ribs = [m.turn + (i + 0.5) / 8 * TAU for i in range(8)]; drum(b, m, FLOOR, WALL, ribs, w, 0.535, 0.112, 5); [window(b, m, m.r, a, 0.535, 0.112) for a in w]; walkway(b, m, m.r * 1.08, WALL + 0.01, 18); conduit(b, m, m.r, FLOOR + 0.105, 0.95, 3.2, 0.0085, DARK * 0.8); conduit(b, m, m.r, FLOOR + 0.105, 4.6, 6.5, 0.0085, DARK * 0.8); box(b, m, m.r, ribs[7] + 0.075, 0.58, 0.040, 0.060, 0.038, ORANGE * 0.8, 2)
    b.piece("tower"); r, high = m.r * 0.90, 1.42; ribs = [m.turn + (i + 0.5) / 8 * TAU for i in range(8)]; up = Room(m.x, m.z, r, m.turn); w = [m.turn + i / 8 * TAU for i in range(1, 8)]; tall = House(); drum(tall, up, WALL - 0.02, high + 0.02, ribs, w, 1.04, 0.098, 8)
    for (p, f, c, run), s in zip(tall.done, tall.steps):   # nur Wand, Spanten und Kragen, der Boden bleibt weg
        if p[:, 1].min() > WALL - 0.06 and not (np.ptp(p[:, 1]) < 0.2 and p[:, 1].max() < WALL + 0.10): b.raw(p, f, c, run)
    [window(b, up, r, a, 1.04, 0.098) for a in w]; b.ring(up, r + 0.006, 1.24, 0.026, 0.012, CREAM * 0.8, 0.3, 160); b.ring(up, r + 0.006, WALL + 0.035, 0.05, 0.012, DARK * 1.5, 0.3, 160); lettering(b, up, r, 1.05, "ADA", 0.150)
    # Dach: Blechbahnen mit Stehfalzen, Rinne, Lüfterhaube
    prof = [(r * 1.045, high - 0.004), (r * 0.95, high + 0.046), (r * 0.55, high + 0.128), (r * 0.30, high + 0.150), (0.0, high + 0.155)]; R = np.linspace(r * 1.045, 0.01, 30); H = np.interp(-R, [-q[0] for q in prof], [q[1] for q in prof]); A = np.linspace(0, TAU, 384, endpoint=False); RR, AA = np.meshgrid(R, A); HH = np.broadcast_to(H, RR.shape); q = np.stack([np.sin(AA) * RR, np.zeros_like(RR), np.cos(AA) * RR], -1).reshape(-1, 3); seg = (AA.ravel() / TAU * 24) % 1; P = up.at(AA.ravel(), RR.ravel(), HH.ravel() - 0.006 * np.sin(seg * math.pi) * smooth(RR.ravel(), 0.1, 0.4) + 0.003 * fbm(q * 9, 2, 3)); n = 30; k = np.arange(384)[:, None] * n; k1 = (np.arange(384)[:, None] + 1) % 384 * n; j = np.arange(n - 1)[None]; F = np.concatenate([np.stack([(k + j).ravel(), (k + j + 1).ravel(), (k1 + j + 1).ravel()], 1), np.stack([(k + j).ravel(), (k1 + j + 1).ravel(), (k1 + j).ravel()], 1)]); e = P[F]; F = F if np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0])[:, 1].sum() > 0 else F[:, ::-1]; tone = rnd.uniform(0.85, 1.12, 24)[(AA.ravel() / TAU * 24).astype(int) % 24]; b.raw(P, F, ROOF * tone[:, None], np.clip(fbm(q * [30, 1, 30], 2, 4), 0, 1) * 0.4)
    for v in bumped(24): t = np.linspace(r * 1.045, r * 0.26, 14); b.bar(up.at(np.full(14, v), t, np.interp(-t, [-q[0] for q in prof], [q[1] for q in prof]) + 0.008), [0, 1, 0], 0.0045, 0.020, ROOF * 0.95)
    b.spun(up, [(r * 0.99, high - 0.050), (r * 1.06, high - 0.034), (r * 1.095, high - 0.014), (r * 1.100, high + 0.006), (r * 1.090, high + 0.008), (r * 1.080, high - 0.006), (r * 1.040, high - 0.016)], ORANGE * 0.9, 200, 0, 0.3); b.put(lathe([(0.115, high + 0.130), (0.118, high + 0.170), (0.145, high + 0.176), (0.145, high + 0.186), (0.090, high + 0.200), (0, high + 0.202)], 48, (m.x + 0.08, 0, m.z)), DARK * 1.3, 0, 0.3)
    a = m.turn + 0.62; ladder(b, up, a, r + 0.065, WALL + 0.02, high + 0.06, 0.055, 1); box(b, up, r, ribs[6] + 0.08, 1.06, 0.034, 0.060, 0.034, GREY * 0.8, 2)
    # Schüssel: dieselbe Bauart wie auf der Meridian, nur größer
    b.piece("dish"); s = Ship(); mer.d.TARGET, keep = mer.d.TARGET, Ship.store; Ship.store = lambda self, *q, **k: s.done.extend(self.done); mer.make_dish(); Ship.store = keep; c, sn = math.cos(-0.35), math.sin(-0.35)
    for p, f, col, run in s.done: q = p * 1.25; q = np.stack([q[:, 0] * c + q[:, 2] * sn, q[:, 1], -q[:, 0] * sn + q[:, 2] * c], 1) + [m.x + 0.08, high + 0.215, m.z]; b.raw(q, f, col, run)
    mx, mz, base, tall_ = m.x - 0.42, m.z - 0.30, high - 0.02, 0.95; w = lambda t: 0.065 * (1 - t * 0.6); corner = lambda i, t: V(mx + math.cos(i * TAU / 3) * w(t), base + tall_ * t, mz + math.sin(i * TAU / 3) * w(t))
    for i in range(3):
        b.rod(corner(i, -0.02), corner(i, 1), 0.0062, ORANGE * 0.9, 0.0045, 12); b.put(block(tuple(corner(i, 0.03)), (0.018, 0.005, 0.018), 0.002), DARK * 1.4)
        for j in range(9): b.rod(corner(i, j / 9), corner((i + 1) % 3, (j + 1) / 9), 0.0028, ORANGE * 0.8, sides=7); b.rod(corner(i, (j + 1) / 9), corner((i + 1) % 3, (j + 1) / 9), 0.0028, CREAM * 0.8, sides=7)
        g = up.at(math.atan2(mx - m.x, mz - m.z) + (i - 1) * 1.3, r * 0.93, high + 0.05); b.rod(corner(i, 0.68), g, 0.0016, DARK * 1.4, sides=5)
    beacon(b, (mx, base + tall_ + 0.035 + 0.004, mz), 0.030)
    for x, z, h in ((0.45, -0.28, 0.62), (0.30, -0.45, 0.42)): b.put(lathe([(0, 0), (0.030, 0), (0.030, 0.010), (0.018, 0.016), (0.016, 0.050), (0.0085, 0.060), (0, 0.060)], 24, (m.x + x, high + 0.025, m.z + z)), DARK * 1.3); b.pipe([(m.x + x, high + 0.07, m.z + z), (m.x + x + 0.002, high + 0.07 + h * 0.5, m.z + z), (m.x + x + 0.010, high + 0.07 + h, m.z + z + 0.004)], 0.0035, DARK * 1.2, 24, 8); b.put(lathe([(0, -0.009), (0.008, 0), (0, 0.009)], 12, (m.x + x + 0.010, high + 0.072 + h, m.z + z + 0.004)), BRASS)


def dock(b):
    m = DOCK; b.piece("dockLegs"); legs(b, m, 5, 1.1); b.piece("dock"); w = [m.turn + i / 9 * TAU for i in range(1, 9)]; ribs = [m.turn + (i + 0.5) / 9 * TAU for i in range(9)]; drum(b, m, FLOOR, WALL, ribs, w + [m.turn, m.turn + 0.12, m.turn - 0.12], 0.545, 0.108, 7); [window(b, m, m.r, a, 0.545, 0.108) for a in w]; walkway(b, m, m.r * 1.08, WALL + 0.01, 20); conduit(b, m, m.r, FLOOR + 0.105, 0.95, 4.2, 0.0085, DARK * 0.8); box(b, m, m.r, ribs[0] + 0.075, 0.60, 0.038, 0.058, 0.036, GREY * 0.8, 2)
    a = m.turn; o, side, up = V(math.sin(a), 0, math.cos(a)), V(math.cos(a), 0, -math.sin(a)), V(0, 1, 0); mid = V(m.x, 0.53, m.z) + o * m.r * 0.985; P = lambda q, at=V(0, 0, 0): mid + q[:, :1] * side + q[:, 1:2] * up + q[:, 2:3] * o
    b.put(Mesh(P((k := lathe([(0.292, -0.12), (0.292, 0.020), (0.286, 0.030), (0.262, 0.032), (0.258, 0.064), (0.250, 0.076), (0.222, 0.078), (0.212, 0.070), (0.206, 0.050), (0.206, -0.02)], 120, (0, 0, 0), "z")).p), k.f), ORANGE * 0.95, 0.0010, 0.3, 0.05); t = bumped(20, 0.1); b.bolts([mid + (side * math.cos(e) + up * math.sin(e)) * 0.275 + o * 0.031 for e in t], o, 0.0082); e_ = np.linspace(0, TAU, 121); b.put(tri(tube(mid + np.cos(e_)[:, None] * 0.234 * side + np.sin(e_)[:, None] * 0.234 * up + o * 0.078, np.full(121, 0.0075), 10)), DARK * 0.4)
    # Tür: gewölbt, mit Handrad und Riegeln, steht an ihrem Scharnierarm offen
    th = 1.95; do = o * math.cos(th) + side * math.sin(th); ds = o * math.sin(th) - side * math.cos(th); hinge = mid + side * 0.285 + o * 0.075; dm = hinge + ds * 0.27; Q = lambda q: dm + q[:, :1] * ds + q[:, 1:2] * up + q[:, 2:3] * do
    k = lathe([(0, -0.052), (0.06, -0.050), (0.13, -0.036), (0.180, -0.012), (0.200, 0.0), (0.228, 0.0), (0.231, 0.006), (0.231, 0.026), (0.226, 0.032), (0.198, 0.033), (0.182, 0.020), (0.13, -0.008), (0.06, -0.022), (0, -0.024)], 96, (0, 0, 0), "z"); b.put(Mesh(Q(k.p), k.f), CREAM * 0.9, 0.0012, 0.2, 0.04); k = lathe([(0.198, 0.031), (0.202, 0.039), (0.220, 0.039), (0.224, 0.031)], 96, (0, 0, 0), "z"); b.put(Mesh(Q(k.p), k.f), DARK * 0.4)
    c = lambda e, r_, z: dm + ds * math.cos(e) * r_ + up * math.sin(e) * r_ + do * z
    for s in (-1,):
        b.put(tri(tube(np.array([c(e, 0.085, -0.085) for e in np.linspace(0, TAU, 60)]), np.full(60, 0.0075), 10)), RED); [b.rod(c(e, 0.0, -0.080), c(e, 0.083, -0.085), 0.0050, RED * 0.9, sides=10) for e in bumped(5)]; b.turn(c(0, 0, -0.045), c(0, 0, -0.098), [(0.020, 0), (0.016, 0.3), (0.012, 0.9), (0, 1)], GREY * 0.7, 18)
        for e in bumped(6, 0.3): b.bar(np.array([c(e, 0.10, -0.050), c(e, 0.17, -0.030), c(e, 0.236, 0.010)]), do, 0.020, 0.012, GREY * 0.7, 0.2); b.turn(c(e, 0.236, -0.004), c(e, 0.236, 0.026), [(0.012, 0), (0.012, 1), (0, 1)], GREY * 0.6, 14)
    for y in (-0.10, 0.10): b.bar(np.array([mid + side * 0.262 + o * 0.045 + up * y, hinge + up * y + o * 0.012, hinge + ds * 0.05 + up * y - do * 0.006, hinge + ds * 0.13 + up * y - do * 0.030]), up, 0.018, 0.026, DARK * 1.5, 0.3)
    b.rod(hinge + up * -0.13, hinge + up * 0.13, 0.0095, GREY * 0.8)
    # Rampe und Landeplatz
    px, pz = m.x + o[0] * (m.r + 0.62), m.z + o[2] * (m.r + 0.62); low = ground(px, pz); pad = Room(px, pz, 0.34, a); b.put(lathe([(0, 0.075), (0.330, 0.075), (0.350, 0.085), (0.352, 0.118), (0.346, 0.126), (0.318, 0.126), (0.314, 0.118), (0, 0.118)], 120, (px, 0, pz)), DARK * 1.4, 0.0008, 0.2, 0.06)
    for q in np.linspace(-0.27, 0.27, 13): h = math.sqrt(0.30 ** 2 - q * q); b.bar(np.array([V(px, 0.121, pz) + side * q + o * s * h for s in (-1, 1)]), up, 0.010, 0.008, GREY * 0.6)
    for e in np.linspace(0, TAU, 25)[:-1]: b.bar(pad.at(e + np.linspace(0, 0.13, 5), 0.333, 0.1275), up, 0.020, 0.002, ORANGE if int(e * 25 / TAU) % 2 else CREAM)
    for e in bumped(4, 0.5): q = pad.at(e, 0.27, 0); h = ground(q[0], q[2]); b.turn(q + V(0, h - 0.02, 0), q + V(0, 0.080, 0), [(0.018, 0), (0.018, 0.5), (0.026, 0.5), (0.028, 0.56), (0.028, 0.95), (0.045, 0.96), (0.045, 1)], GREY * 0.55, 20, 0, 0.3); b.put(lathe([(0.075, -0.02), (0.075, 0.004), (0.068, 0.010), (0.028, 0.014), (0, 0.014)], 30, q + V(0, h, 0)), DARK * 1.3, 0, 0.3)
    for k in range(8): t = k / 7; q = mid + o * (0.09 + 0.225 * t) + up * (-0.232 - 0.150 * t); b.bar(np.array([q - side * 0.135, q + side * 0.135]), up, 0.026, 0.007, GREY * 0.6, 0.1)
    for s in (-1, 1): b.bar(np.array([mid + side * s * 0.142 + o * 0.075 + up * -0.232, mid + side * s * 0.142 + o * 0.330 + up * -0.395]), up, 0.010, 0.036, DARK * 1.4, 0.2)
    # Teezimmer unter der kleinen Kuppel: Dielen, Tisch, zwei Stühle, Kanne, Lampe, drei Töpfe
    y = WALL + 0.04
    for k, q in enumerate(np.arange(-0.72, 0.73, 0.080)):
        h = math.sqrt(max(0, 0.735 ** 2 - max(abs(q - 0.039), abs(q + 0.039)) ** 2)); cuts = np.sort(np.concatenate([[-h], rnd.uniform(-h * 0.6, h * 0.6, 1), [h]]))
        for x0, x1 in zip(cuts[:-1], cuts[1:]):
            if x1 - x0 > 0.04: b.wood(block((m.x + (x0 + x1) / 2, y + 0.001 + rnd.uniform(-0.0008, 0.0008), m.z + q), ((x1 - x0) / 2 - 0.0008, 0.009, 0.0392), 0.0016), paint("#75553a"), 0.25)
    b.ring(m, 0.742, y + 0.004, 0.030, 0.018, ORANGE * 0.8, 0.1); tx, tz = m.x + 0.05, m.z + 0.16
    for q in (-0.128, -0.0765, -0.0255, 0.0255, 0.0765, 0.128): h = math.sqrt(0.172 ** 2 - (abs(q) + 0.012) ** 2) if abs(q) < 0.15 else 0.05; b.wood(block((tx, y + 0.222, tz + q), (h, 0.0075, 0.0248), 0.002), paint("#8a5f36"), 0.25, 0.0005)
    b.ring(Room(tx, tz, 0, 0), 0.176, y + 0.222, 0.017, 0.004, BRASS * 0.7, 0, 60); b.put(lathe([(0, 0), (0.095, 0.0), (0.100, 0.005), (0.092, 0.013), (0.030, 0.022), (0.015, 0.045), (0.013, 0.110), (0.018, 0.150), (0.013, 0.170), (0.020, 0.200), (0.075, 0.212), (0, 0.213)], 40, (tx, y + 0.008, tz)), DARK * 1.1, 0.0003)
    for s in (-1, 1):   # Bistrostuhl aus gebogenem Stahl
        x = tx + s * 0.29; b.put(lathe([(0, 0.142), (0.066, 0.142), (0.078, 0.148), (0.078, 0.156), (0.066, 0.162), (0.030, 0.159), (0, 0.158)], 40, (x, y, tz)), RED * 0.9, 0.0008)
        for u, v in ((-1, -1), (-1, 1), (1, -1), (1, 1)): back = u * s > 0; b.pipe([(x + u * 0.078, y + 0.010, tz + v * 0.070), (x + u * 0.060, y + 0.08, tz + v * 0.056), (x + u * 0.054, y + 0.145, tz + v * 0.052)] + ([(x + u * 0.068, y + 0.24, tz + v * 0.055), (x + u * 0.082, y + 0.315, tz + v * 0.035)] if back else []), 0.0050, DARK * 1.2, 30, 10)
        b.pipe([(x + s * 0.082, y + 0.315, tz - 0.035), (x + s * 0.086, y + 0.332, tz), (x + s * 0.082, y + 0.315, tz + 0.035)], 0.0050, DARK * 1.2, 14, 10); [b.pipe([(x + s * (0.063 + k * 0.007), y + 0.205 + k * 0.035, tz - 0.054 + k * 0.004), (x + s * (0.073 + k * 0.007), y + 0.207 + k * 0.035, tz), (x + s * (0.063 + k * 0.007), y + 0.205 + k * 0.035, tz + 0.054 - k * 0.004)], 0.0036, RED * 0.8, 14, 8) for k in range(3)]; t = np.linspace(0, TAU, 40); b.put(tri(tube(np.stack([x + 0.058 * np.cos(t), np.full(40, y + 0.070), tz + 0.054 * np.sin(t)], 1), np.full(40, 0.0032), 7, cap=False)), DARK * 1.2)
        q = V(tx + s * 0.095, y + 0.230, tz + 0.05); b.put(lathe([(0, 0.0), (0.030, 0.001), (0.036, 0.005), (0.033, 0.005), (0.020, 0.003), (0, 0.003)], 32, q), WHITE); b.put(lathe([(0, 0.004), (0.011, 0.004), (0.017, 0.012), (0.0195, 0.027), (0.0185, 0.027), (0.0155, 0.012), (0, 0.007)], 32, q), WHITE); b.pipe([q + V(s * 0.018, 0.024, 0), q + V(s * 0.029, 0.021, 0), q + V(s * 0.026, 0.011, 0), q + V(s * 0.015, 0.011, 0)], 0.0019, WHITE, 14, 7)
    q = V(tx, y + 0.2295, tz - 0.02); b.put(lathe([(0, 0), (0.026, 0), (0.030, 0.004), (0.041, 0.020), (0.043, 0.036), (0.036, 0.052), (0.024, 0.060), (0.022, 0.063), (0.018, 0.067), (0.007, 0.071), (0.005, 0.075), (0.008, 0.080), (0, 0.085)], 48, q), TEAL); b.pipe([q + V(0.036, 0.026, 0), q + V(0.055, 0.034, 0), q + V(0.064, 0.052, 0), q + V(0.076, 0.062, 0)], 0.0060, TEAL, 18, 10); b.pipe([q + V(-0.035, 0.050, 0), q + V(-0.060, 0.056, 0), q + V(-0.068, 0.038, 0), q + V(-0.056, 0.020, 0), q + V(-0.040, 0.018, 0)], 0.0042, TEAL, 24, 9)
    b.pipe([(m.x, y + 0.60, m.z), (m.x + 0.02, y + 0.50, m.z + 0.06), (tx, y + 0.462, tz)], 0.0024, DARK * 0.8, 16, 6); b.put(lathe([(0.009, 0.466), (0.013, 0.458), (0.016, 0.446), (0.040, 0.434), (0.072, 0.410), (0.078, 0.396), (0.075, 0.396), (0.068, 0.408), (0.038, 0.430), (0.012, 0.438)], 48, (tx, y, tz)), ORANGE * 0.9)
    for x, z in ((-0.42, -0.22), (0.46, -0.18), (-0.03, -0.5)): b.put(lathe([(0, 0.010), (0.050, 0.010), (0.053, 0.014), (0.068, 0.070), (0.076, 0.072), (0.078, 0.076), (0.078, 0.095), (0.074, 0.098), (0.068, 0.096), (0.066, 0.084), (0, 0.086)], 48, (m.x + x, y, m.z + z)), CLAY, 0.0006, 0.1); b.put(lathe([(0, 0.004), (0.070, 0.004), (0.082, 0.012), (0.079, 0.013), (0.062, 0.008), (0, 0.008)], 40, (m.x + x, y, m.z + z)), CLAY * 0.9); g = lathe([(0, 0.094), (0.03, 0.093), (0.066, 0.088)], 40, (m.x + x, y, m.z + z)); b.put(g, SOIL, 0.004, 0, 0.012)
    b.piece("dockDome"); top = dome(b, m, y, 0.76, 0.62, 9, 0.2); beacon(b, (m.x, top + 0.02 + 0.012, m.z), 0.028)


def rest(b):
    b.piece("west"); tunnel(b, LAB, GARDEN); b.piece("east"); tunnel(b, GARDEN, DOCK); b.piece("bolts")
    for a, c in ((LAB, GARDEN), (GARDEN, DOCK)):
        w = V(c.x - a.x, 0, c.z - a.z); long = np.linalg.norm(w); u = w / long; side = V(u[2], 0, -u[0])
        for t, s in ((a.r * 0.96 + 0.05, 1), (long - c.r * 0.96 - 0.05, -1)): b.bolts([V(a.x, 0.52, a.z) + u * (t + s * 0.0125) + (side * math.cos(q) + V(0, 1, 0) * math.sin(q)) * 0.274 for q in np.arange(10) / 10 * TAU + 0.3], u * s, 0.0125, BRASS * 0.8)
    kx, kz = -1.15, 1.55; ky = ground(kx, kz); m = Room(kx, kz, 0.25, 0); b.piece("power")   # Kristallspeicher: Panzerglas ohne Glas, Stäbe zwischen zwei Gussringen
    b.put(lathe([(0, -0.04), (0.340, -0.04), (0.340, 0.006), (0.330, 0.018), (0.300, 0.022), (0.292, 0.050), (0.270, 0.058), (0.266, 0.108), (0.256, 0.120), (0.215, 0.122), (0.206, 0.112), (0, 0.108)], 96, (kx, ky, kz)), DARK * 1.35, 0.0014, 0.25, 0.06); b.bolts(m.at(bumped(12), 0.317, ky + 0.0195), [0, 1, 0], 0.0095)
    b.put(lathe([(0.205, 0.560), (0.212, 0.552), (0.256, 0.552), (0.266, 0.562), (0.266, 0.606), (0.256, 0.618), (0.222, 0.624), (0.200, 0.650), (0.140, 0.684), (0.110, 0.690), (0.105, 0.712), (0.060, 0.720), (0, 0.722)], 96, (kx, ky, kz)), ORANGE * 0.85, 0.0030, 0.45, 0.05); hood(b, m, ky); b.put(tri(tube(np.array([V(kx + math.cos(t) * 0.040, ky + 0.752 + math.sin(t) * 0.036, kz) for t in np.linspace(0, TAU, 40)]), np.full(40, 0.0085), 10)), GREY * 0.7)
    for i, v in enumerate(bumped(12)): p = m.at(v, 0.236, ky); b.rod(p + V(0, 0.110, 0), p + V(0, 0.560, 0), 0.0085, GREY * 0.75, sides=14); [b.turn(p + V(0, h, 0), p + V(0, h + s * 0.022, 0), [(0.0, 0), (0.0165, 0), (0.0165, 0.6), (0.012, 0.75), (0.009, 1)], GREY * 0.55, 6) for h, s in ((0.118, 1), (0.556, -1))]
    for h in (0.255, 0.42): b.ring(m, 0.236, ky + h, 0.020, 0.006, BRASS * 0.65, 0.1, 90)
    for v in bumped(5, 0.3): b.put(lathe([(0.0, 0.100), (0.052, 0.104), (0.050, 0.120), (0.036, 0.130), (0, 0.132)], 24, m.at(v, 0.10 if v > 0.4 else 0.0, ky)), BRASS * 0.6)
    for v in (1.25, 4.9): p = m.at(v, 0.262, ky + 0.085); o = m.at(v, 1, 0) - m.at(v, 0, 0); b.turn(p, p + o * 0.055, [(0.036, 0), (0.038, 0.15), (0.038, 0.55), (0.028, 0.65), (0.028, 1.0), (0, 1)], BRASS * 0.7, 8)
    b.piece("lines")
    for path in ([(kx + 0.30, 0.085, kz), (kx + 0.40, 0.035, kz + 0.02), (-0.70, 0.010, 1.64), (-0.45, 0.030, 1.42), (-0.36, 0.16, 1.27), (-0.345, 0.34, 1.205), (-0.33, 0.44, 1.255)], [(kx - 0.30, 0.085, kz), (kx - 0.42, 0.030, kz + 0.03), (-1.62, 0.010, 1.62), (-1.80, 0.040, 1.50), (-1.87, 0.18, 1.42), (-1.89, 0.34, 1.33), (-1.90, 0.44, 1.32)]): b.pipe([(x, ground(x, z) + h if h < 0.12 else h, z) for x, h, z in path], 0.021, DARK * 0.65, 110, 16, 0, (0.18, 0.40, 0.62, 0.9))
    for x, z, turn in ((-1.75, 2.15, 2.75), (1.15, 1.95, 3.45)):   # zwei Scheinwerfer
        y = ground(x, z); s, c = math.sin(turn), math.cos(turn); o, side = V(s, 0, c), V(c, 0, -s); up = V(0, 1, 0); b.put(lathe([(0.165, -0.03), (0.165, 0.006), (0.155, 0.018), (0.060, 0.034), (0.036, 0.060), (0.024, 0.066), (0, 0.066)], 48, (x, y, z)), DARK * 1.3, 0.0012, 0.3, 0.05); b.rod((x, y + 0.05, z), (x, y + 0.375, z), 0.0165, GREY * 0.7, sides=18); aim = o * math.cos(0.45) + up * math.sin(0.45); mid = V(x, y + 0.47, z)
        for w in (-1, 1): b.pipe([(x, y + 0.375, z), V(x, y + 0.385, z) + side * w * 0.07, mid + side * w * 0.108 + up * -0.04, mid + side * w * 0.108], 0.0085, GREY * 0.6, 24, 12); b.turn(mid + side * w * 0.085, mid + side * w * 0.128, [(0.020, 0), (0.020, 0.6), (0.026, 0.62), (0.026, 1.0), (0, 1.0)], DARK * 1.3, 10)
        b.turn(mid - aim * 0.085, mid + aim * 0.062, [(0, 0), (0.030, 0.0), (0.050, 0.10), (0.062, 0.35), (0.078, 0.70), (0.090, 0.80), (0.092, 0.98), (0.086, 1.0), (0.080, 0.97), (0.078, 0.90)], ORANGE * 0.85, 48, 0.0005, 0.2); n1 = np.cross(aim, side)
        for k in range(5): b.turn(mid - aim * (0.070 - k * 0.013), mid - aim * (0.066 - k * 0.013), [(0.03, 0), (0.062 + k * 0.003, 0), (0.062 + k * 0.003, 1), (0.03, 1)], ORANGE * 0.7, 36)
        for q in (-0.045, -0.015, 0.015, 0.045): h = math.sqrt(0.086 ** 2 - q * q); b.rod(mid + aim * 0.072 + side * q - n1 * h, mid + aim * 0.072 + side * q + n1 * h, 0.0026, DARK * 1.4, sides=7)
        b.pipe([mid - aim * 0.085, mid - aim * 0.12 - up * 0.03, V(x, y + 0.20, z) - o * 0.05, V(x, y + 0.05, z) - o * 0.09, V(x, ground(x - o[0] * 0.22, z - o[2] * 0.22) - 0.004, z) - o * 0.26], 0.0075, DARK * 0.6, 40, 10)


def hood(b, m, y):
    """Haube des Kristallspeichers: Laschen über den Blechstößen, Nieten, Schraubkranz, Spannhebel und Typenschild"""
    r, h = np.array([0.246, 0.222, 0.212, 0.200, 0.172, 0.140, 0.118]), np.array([0.6205, 0.6250, 0.6370, 0.6515, 0.6690, 0.6855, 0.6905])
    for k, a in enumerate(bumped(6, 0.22)):
        path = m.at(a, r, y + h); side = V(math.cos(a), 0, -math.sin(a)); way = np.gradient(path, axis=0); out = np.cross(way, side); out = out / np.linalg.norm(out, axis=1, keepdims=True); out *= np.sign(out[:, 1:2]); b.bar(path + out * 0.0012, out, 0.026, 0.0045, ORANGE * 0.74, 0.55)
        t = np.linspace(0.12, 0.96, 7) * 6; i = np.minimum(t.astype(int), 5); f = (t - i)[:, None]; at = path[i] + (path[i + 1] - path[i]) * f; up = out[i]
        for s in (-1, 1): b.bolts(at + up * 0.0030 + side * s * 0.0085, up, 0.0036, ORANGE * 0.62)
    b.bolts(m.at(bumped(24, 0.05), 0.2585, y + 0.6165), [0, 1, 0], 0.0062, GREY * 0.55); b.ring(m, 0.2665, y + 0.584, 0.016, 0.005, DARK * 1.5, 0.3, 120); b.ring(m, 0.262, y + 0.5495, 0.010, 0.006, DARK * 0.5, 0.1, 120)
    for a in bumped(4, 0.65):   # Spannhebel halten die Haube auf dem Ring
        o, s = m.at(a, 1, 0) - m.at(a, 0, 0), V(math.cos(a), 0, -math.sin(a)); p = m.at(a, 0.270, y + 0.584); b.bar(np.array([p + V(0, 0.030, 0) - o * 0.008, p + V(0, 0.024, 0) + o * 0.010, p + o * 0.014, p + V(0, -0.030, 0) + o * 0.013, p + V(0, -0.050, 0) + o * 0.022]), np.array([o * 0.5 + V(0, 0.8, 0), o, o, o, o]), 0.017, 0.005, BRASS * 0.55, 0.3)
        b.turn(p + o * 0.012 - s * 0.016, p + o * 0.012 + s * 0.016, [(0, 0), (0.0062, 0), (0.0062, 1), (0, 1)], GREY * 0.6, 14)
    a = 0.05; o, s = m.at(a, 1, 0) - m.at(a, 0, 0), V(math.cos(a), 0, -math.sin(a)); arc = m.at(np.linspace(a - 0.19, a + 0.19, 14), 0.2705, y + 0.584); b.bar(arc, arc - m.at(0, 0, y + 0.584), 0.030, 0.003, BRASS * 0.62, 0.25); b.bolts(m.at(np.array([a - 0.165, a + 0.165]), 0.2725, y + 0.584), o, 0.0034, BRASS * 0.8)
    for z in (-0.007, 0.0, 0.007): q = m.at(np.linspace(a - 0.12, a + 0.12 - 0.05 * (z < 0), 24), 0.2725, y + 0.584 + z); b.bar(q, q - m.at(0, 0, y + 0.584 + z), 0.0028, 0.0010, DARK * 0.8)
    for a, u in ((1.05, 0.628), (1.35, 0.618), (3.7, 0.630), (5.3, 0.640)): p = m.at(a, 0.226 if u < 0.635 else 0.206, y + u); b.put(lathe([(0.0125, -0.003), (0.0110, 0.003), (0.0065, 0.0095), (0.0035, 0.0115), (0.0028, 0.0085), (0, 0.0070)], 22, p), np.array([0.23, 0.20, 0.145]), 0.0012, 0.3)


def guest(b):
    """Die gelbe Drohne auf dem Landeplatz: dieselbe Bauart wie die eigene, mit weniger Dreiecken"""
    from workshop import thin; m, a = DOCK, DOCK.turn; at = V(m.x + math.sin(a) * (m.r + 0.62), 0.40, m.z + math.cos(a) * (m.r + 0.62)); c, s = math.cos(a + 0.5), math.sin(a + 0.5); b.piece("guest")
    for name, most, tint in (("hull", 70000, paint("#e8b52c")), ("gear", 110000, V(1, 1, 1)), ("blades", 9000, V(1, 1, 1))):
        z = np.load(f"{d.TARGET}/yard-drone_{name}.npz"); p = z["p"].astype(float) + [0, 0, -0.4 if name == "blades" else 0]; q, f = thin(np.concatenate([p, z["a_color"] * tint], 1), z["f"].astype(int), most); p = q[:, :3] * 0.82; b.raw(np.stack([p[:, 0] * c + p[:, 2] * s, p[:, 1], -p[:, 0] * s + p[:, 2] * c], 1) + at, f, np.clip(q[:, 3:6], 0, None), 0.02)


def make_station():
    b = House(); garden(b); lab(b); dock(b); rest(b); guest(b); b.store("station", 0.14)


if __name__ == "__main__": make_station()
