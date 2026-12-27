"""Das Spielfeld für die Stufe „Tiefsee“: Riffelblech im Winkelrahmen, Träger darunter, Knollen, Bohrgerät, Funkboje, Kristallstufe. Maße wie board() in web/js/scene.js und die Formen in web/js/models.js
blender -b -P richpack/field.py -- FORMEN ZIEL [tile beam duct nodule drill bit beacon gem]"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import diver as d
JOBS = list(d.JOBS)
from station import House, unbury  # noqa: E402
from diver import TAU, block, curve, hose, lathe, paint, tri  # noqa: E402
from meridian import hexbolt, rivet  # noqa: E402
from fouling import stamp  # noqa: E402
from forms import Mesh, ball, cells, fbm, normals, shade, slim, smooth, tube  # noqa: E402

V = lambda *q: np.array(q, float)
rnd = np.random.default_rng(5)
IRON, STEEL, ORANGE, BRASS, RUBBER, PALE, RED, WHITE, SOIL = map(paint, ("#4c5a5e", "#93a2a8", "#c56b20", "#a8803c", "#1b2023", "#b9bdb4", "#a83a28", "#c9c8bb", "#5a4a38"))


class Kit(House):
    """Wie House, aber ohne Stücknummer. bare = blanke Kanten macht models.py selbst"""
    def store(self, name, reach=0.12, samples=48, floor=False, color=True):
        p, f, c, run = self.all(); m = Mesh(p, f.astype(np.uint32)); ao = unbury(shade(m, reach=reach, floor=floor, samples=samples), m.f); more = {"a_color": np.clip(c, 0, None).astype(np.float32)} if color else {}
        np.savez(f"{d.TARGET}/yard-{name}.npz", p=p, n=normals(m), f=m.f, ao=ao.astype(np.float32), worn=np.zeros(len(p), np.float32), scaly=np.clip(run, 0, 1).astype(np.float32), **more); print("NEU", name, len(f), "Dreiecke", len(p), np.round(p.min(0), 3), np.round(p.max(0), 3), flush=True)


def square(rows, half, round_=0.012, side=22):
    """Profil [Abstand von der Außenkante nach innen, Höhe], einmal um ein Quadrat geführt"""
    P = []; n = 0
    for inset, y in rows:
        h, r = half - inset, max(round_ - inset, 0.0015); ring = []
        for k in range(4):
            a0 = k * TAU / 4; c, s = math.cos(a0), math.sin(a0); line = [(h, t) for t in np.linspace(-(h - r), h - r, side)] + [(h - r + r * math.cos(t), h - r + r * math.sin(t)) for t in np.linspace(0, TAU / 4, 6)[1:-1]]
            ring += [(u * c - v * s, y, u * s + v * c) for u, v in line]
        n = len(ring); P += ring
    P = np.array(P); i, k = np.arange(len(rows) - 1)[:, None] * n, np.arange(n)[None]; k1 = (k + 1) % n; f = np.concatenate([np.stack([(i + k).ravel(), (i + k1).ravel(), (i + n + k1).ravel()], 1), np.stack([(i + k).ravel(), (i + n + k1).ravel(), (i + n + k).ravel()], 1)])
    return P, f


def make_tile():
    """Platte 0,93 breit, oben bei 0,08. Zwischen 0,425 und 0,437 von der Mitte liegt der Leuchtstreifen in seiner Nut"""
    b = Kit(); H = 0.465
    rows = [(0.040, 0.040), (0.0165, 0.038), (0.0145, -0.050), (0.0145, -0.066), (0.0, -0.070), (0.0, -0.080), (0.050, -0.080)]; rows = [(0.060, 0.0735), (0.0580, 0.0790), (0.0565, 0.0805), (0.0425, 0.0805), (0.0410, 0.0790), (0.0405, 0.0762), (0.0275, 0.0762), (0.0270, 0.0790), (0.0255, 0.0805), (0.0035, 0.0800), (0.0010, 0.0785), (0.0, 0.0755), (0.0, 0.0700), (0.0015, 0.0680), (0.0125, 0.0655), (0.0140, 0.0620), (0.0145, -0.0500), (0.0130, -0.0620), (0.0015, -0.0670), (0.0, -0.0690), (0.0, -0.0780), (0.0020, -0.0800), (0.0600, -0.0800)]
    p, f = square(rows, H); e = p[f]; w = np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]); f = f if (w[:, 1] * (e[:, :, 1].mean(1) > 0.0800)).sum() > 0 else f[:, ::-1]; dents = 0.0016 * fbm(p * 7, 3, 4)[:, None] * [[1, 0.35, 1]]; rusty = np.clip(fbm(p * [16, 5, 16], 3, 6) * 1.7, 0, 1) * (0.25 + 0.75 * smooth(np.abs(p[:, 1]), 0.055, 0.075)); b.raw(p + dents, f, np.repeat(IRON[None], len(p), 0), rusty)
    n = 58; g = np.linspace(-0.408, 0.408, n); X, Z = np.meshgrid(g, g, indexing="ij"); X, Z = X.ravel(), Z.ravel(); q = np.stack([X, X * 0, Z], 1); edge = np.maximum(np.abs(X), np.abs(Z)); sag = lambda x, z: 0.0758 + 0.0022 * fbm(np.stack([x * 3.1, x * 0, z * 3.1], 1), 3, 8) * smooth(0.40 - np.maximum(np.abs(x), np.abs(z)), 0, 0.10) - 0.0016 * np.clip(1 - np.hypot(x - 0.12, z + 0.09) / 0.12, 0, 1) ** 2
    i, k = np.arange(n - 1)[:, None] * n, np.arange(n - 1)[None]; f = np.concatenate([np.stack([(i + k).ravel(), (i + k + 1).ravel(), (i + n + k + 1).ravel()], 1), np.stack([(i + k).ravel(), (i + n + k + 1).ravel(), (i + n + k).ravel()], 1)]); b.raw(np.stack([X, sag(X, Z), Z], 1), f, np.repeat(IRON[None], len(X), 0), np.clip(fbm(q * 9, 3, 2) * 1.5, 0, 1) * 0.5 + 0.5 * smooth(edge, 0.375, 0.405) * np.clip(fbm(q * 21, 2, 3) + 0.4, 0, 1))
    # Riffel: lauter kleine Linsen, abwechselnd schräg
    m, s = 10, 0.0400; ring = [(math.cos(t) * 0.0155 * abs(math.cos(t)) ** 0.15, math.sin(t) * 0.0050) for t in np.arange(m) * TAU / m]; base = np.array([(x * 1.12, -0.0006, z * 1.25) for x, z in ring] + [(x * 0.84, 0.0031, z * 0.66) for x, z in ring] + [(0, 0.0036, 0)]); F = [(j, (j + 1) % m, m + (j + 1) % m, m + j) for j in range(m)]; F = np.array([t for a, c, e, g_ in F for t in ((a, e, c), (a, g_, e))] + [(m + j, 2 * m, m + (j + 1) % m) for j in range(m)]); e = base[F]; F = np.array([t if np.cross(e[j][1] - e[j][0], e[j][2] - e[j][0])[1] > 0 else t[::-1] for j, t in enumerate(F)]); at, spin = [], []
    for u in range(-22, 23):
        for v in range(-22, 23):
            x, z = (u + v) * s * 0.7071, (u - v) * s * 0.7071
            if max(abs(x), abs(z)) < 0.392 and min(math.hypot(abs(x) - 0.365, abs(z) - 0.365), 9) > 0.032: at.append((x, z)); spin.append(math.pi / 4 if (u + v) % 2 else -math.pi / 4)
    at, spin = np.array(at), np.array(spin); c, z = np.cos(spin)[:, None], np.sin(spin)[:, None]; wear = rnd.uniform(0.55, 1.0, len(at)); P = np.stack([at[:, :1] + base[:, 0] * c - base[:, 2] * z, sag(at[:, 0], at[:, 1])[:, None] + base[:, 1] * wear[:, None], at[:, 1:] + base[:, 0] * z + base[:, 2] * c], 2).reshape(-1, 3); b.raw(P, (F[None] + (np.arange(len(at)) * len(base))[:, None, None]).reshape(-1, 3), np.repeat(IRON[None] * 1.1, len(P), 0))
    for x in (-0.365, 0.365):   # Senkschrauben in den Ecken, ein Hebeauge
        for z in (-0.365, 0.365): b.put(lathe([(0.0215, 0.0752), (0.0205, 0.0775), (0.0185, 0.0775), (0.0170, 0.0760), (0.0160, 0.0778), (0.0060, 0.0785), (0.0055, 0.0755), (0, 0.0755)], 20, (x, 0, z)), STEEL * 0.7, 0, 0.4)
    # Seiten: Knotenbleche, Schrauben, je eine Kabeldurchführung
    for k in range(4):
        a = k * TAU / 4; c, s_ = math.cos(a), math.sin(a); R = lambda u, y, o: V(u * c + o * s_, y, -u * s_ + o * c); out = R(0, 0, 1)
        for u in (-0.30, 0.0, 0.30): b.bar(np.array([R(u, -0.066, 0.4570), R(u, 0.066, 0.4570)]), out, 0.007, 0.013, IRON * 0.95, 0.3)
        b.bolts([R(u, y, 0.4508) for u in (-0.40, -0.20, -0.10, 0.10, 0.20, 0.40) for y in (-0.035, 0.040)], out, 0.0062, IRON * 1.1, rivet(8))
    b.store("tile", 0.06, 48, color=False)


def make_beam():
    """Ein Meter Träger: außen +z bei 0, oben 0,17, unten -0,17. Die Leuchtröhre trägt run = 1"""
    b = Kit(); long = np.linspace(-0.5, 0.5, 60); prof = [(-0.115, 0.170), (0.0, 0.170), (0.002, 0.166), (0.002, 0.150), (-0.002, 0.146), (-0.030, 0.142), (-0.040, 0.134), (-0.043, 0.120), (-0.043, -0.120), (-0.040, -0.134), (-0.030, -0.142), (-0.002, -0.146), (0.002, -0.150), (0.002, -0.166), (0.0, -0.170), (-0.115, -0.170)]
    m = len(prof); P = np.array([(x, y, z) for x in long for z, y in prof]); P[:, 2] += 0.0030 * fbm(P * [2.5, 6, 1], 3, 3) * (P[:, 2] > -0.1); i, k = np.arange(59)[:, None] * m, np.arange(m - 1)[None]; F = np.concatenate([np.stack([(i + k).ravel(), (i + k + 1).ravel(), (i + m + k + 1).ravel()], 1), np.stack([(i + k).ravel(), (i + m + k + 1).ravel(), (i + m + k).ravel()], 1)]); e = P[F]; w = np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]); F = F if w[:, 2].sum() > 0 else F[:, ::-1]; from workshop import split; P, _, F = split(P, np.zeros((len(P), 3)), F, 0.05); b.raw(P, F, np.repeat((IRON * 0.8)[None], len(P), 0), np.clip(fbm(P * [14, 3, 9], 3, 5) * 1.6, 0, 1) * 0.75)
    for x in (-0.5, -0.17, 0.17, 0.5): b.bar(np.array([(x, -0.142, -0.020), (x, 0.142, -0.020)]), [0, 0, 1], 0.012 if abs(x) < 0.4 else 0.030, 0.040, IRON * 0.78, 0.4)
    for x in (-0.462, 0.462): b.put(block((x, 0, -0.038), (0.030, 0.128, 0.005), 0.002), IRON * 0.85, 0.0005, 0.4); b.bolts([(x + e * 0.013, y, -0.0335) for e in (-1, 1) for y in (-0.100, -0.050, 0.0, 0.050, 0.100)], [0, 0, 1], 0.0085)
    b.bolts([(x, 0.158, 0.0025) for x in np.arange(-0.45, 0.46, 0.10)], [0, 0, 1], 0.0070, IRON, rivet(9)); b.bolts([(x, -0.158, 0.0025) for x in np.arange(-0.45, 0.46, 0.10)], [0, 0, 1], 0.0070, IRON, rivet(9))
    y, z = 0.070, -0.014; b.put(block((0, y, -0.038), (0.135, 0.030, 0.006), 0.003), STEEL * 0.5, 0.0004, 0.3)   # Leuchte: Röhre im Gitter
    b.rod((-0.115, y, z), (0.115, y, z), 0.0105, WHITE, sides=16); b.done[-1][3][:] = 1.0; b.steps[-1] = (0, 0)
    for x in (-0.122, 0.122): b.turn((x - 0.012, y, z), (x + 0.012, y, z), [(0, 0), (0.0165, 0), (0.0175, 0.1), (0.0175, 0.9), (0.0165, 1), (0, 1)], RUBBER * 1.6, 20); b.rod((x, y, -0.036), (x, y, z), 0.007, STEEL * 0.5, sides=10)
    for x in np.linspace(-0.085, 0.085, 5): b.pipe([(x, y - 0.026, -0.033), (x, y - 0.022, 0.002), (x, y, 0.007), (x, y + 0.022, 0.002), (x, y + 0.026, -0.033)], 0.0022, STEEL * 0.6, 18, 7)
    b.pipe([(-0.5, -0.085, -0.032), (-0.30, -0.088, -0.030), (-0.14, -0.083, -0.031), (0.10, -0.087, -0.030), (0.3, -0.084, -0.031), (0.5, -0.085, -0.032)], 0.0095, RUBBER * 1.5, 60, 10); b.pipe([(-0.134, y, z), (-0.150, y - 0.02, -0.022), (-0.150, -0.02, -0.030), (-0.150, -0.080, -0.030)], 0.0048, RUBBER * 1.5, 24, 8); [b.put(block((x, -0.086, -0.028), (0.008, 0.015, 0.014), 0.003), STEEL * 0.5, 0, 0.4) for x in (-0.36, 0.06, 0.34)]
    b.store("beam", 0.10, 48)


def make_duct():
    """Ein Meter von dem, was man in der Fuge zwischen zwei Platten sieht: Rohr, zwei Kabel, Schellen, angewehter Sand kommt vom Shader"""
    b = Kit(); b.pipe([(-0.5, 0.012, 0.006), (0, 0.012, 0.006), (0.5, 0.012, 0.006)], 0.0115, IRON * 0.9, 30, 12, 0.35); b.pipe([(-0.5, 0.008, -0.014), (-0.2, 0.009, -0.018), (0.12, 0.007, -0.013), (0.5, 0.008, -0.014)], 0.0065, RUBBER * 1.6, 40, 8); b.pipe([(-0.5, 0.007, 0.024), (-0.1, 0.006, 0.027), (0.25, 0.007, 0.023), (0.5, 0.007, 0.024)], 0.0050, RED * 0.4, 40, 8)
    for x in (-0.3, 0.2): b.put(block((x, 0.013, 0.003), (0.010, 0.014, 0.034), 0.003), STEEL * 0.45, 0.0004, 0.4)
    b.store("duct", 0.05, 32)


def make_nodule():
    """Manganknolle: aus Hunderten Knospen zusammengewachsen, große auf kleinen. Die Kuppen sind blank gerieben (run)"""
    m = ball(6); p = np.asarray(m.p, float); p = p / np.linalg.norm(p, axis=1, keepdims=True); shape = 1 + 0.16 * fbm(p * 1.25 + 3.1, 2, 7); big = cells(p * 2.1 + 5.3, 3)[0]; mid = cells(p * 4.6 + 1.7, 5)[0]; small = cells(p * 11.5 + 2.9, 8)[0]; dome = lambda c, w: np.sqrt(np.clip(1 - (c / w) ** 2, 0, 1))
    h = 0.205 * dome(big, 0.84) + 0.115 * dome(mid, 0.78) + 0.034 * dome(small, 0.74) + 0.006 * fbm(p * 34, 2, 4); q = p * (shape + h - 0.17)[:, None] * 1.02; f = np.asarray(m.f, int); rub = smooth(0.55 * dome(big, 0.86) + 0.45 * dome(mid, 0.80), 0.45, 1.0) * (0.55 + 0.45 * smooth(dome(small, 0.76), 0.2, 0.9)) * smooth(fbm(p * 1.6, 2, 11), -0.45, 0.20)
    from workshop import thin; o, f = thin(np.concatenate([q, rub[:, None]], 1), f, 7000); b = Kit(); b.raw(o[:, :3], f, np.ones((len(o), 3)), o[:, 3]); b.store("nodule", 0.35, 64, color=False)


def rubble(b, r0, r1, count, seed, tones, big=0.022, y=0.0):
    """Aushub: gebrochene Steine rund um ein Loch"""
    g = np.random.default_rng(seed); forms = []
    for k in range(5): m = ball(3); p = np.asarray(m.p, float); p = p / np.linalg.norm(p, axis=1, keepdims=True); cut = np.random.default_rng(k + 40).normal(size=(9, 3)); cut /= np.linalg.norm(cut, axis=1, keepdims=True); far = np.min(0.72 / np.maximum(p @ cut.T, 0.35), 1); p = p * np.minimum(far, 1.05)[:, None] * [1.15, 0.72, 0.95]; p *= (1 + 0.05 * fbm(p * 5, 2, k))[:, None]; m = slim(Mesh(p, m.f), 110); forms.append((np.asarray(m.p), np.asarray(tri(m).f)))
    for k, form in enumerate(forms):
        n = count // 5; a, t = g.uniform(0, TAU, n), g.uniform(0, 1, n); r = r0 + (r1 - r0) * t; size = big * (0.18 + 0.82 * g.uniform(0, 1, n) ** 2.4) * (1 - 0.35 * t); heap = 0.026 * np.exp(-((r - r0 * 1.12) / 0.030) ** 2); way = g.normal([0, 1.6, 0], 0.5, (n, 3)); way /= np.linalg.norm(way, axis=1, keepdims=True); b.many(form, np.stack([np.cos(a) * r, y + heap + size * 0.25, np.sin(a) * r], 1), way, size, g.uniform(0, TAU, n), tones[g.integers(0, len(tones), n)] * g.uniform(0.6, 1.25, (n, 1)))


def mound(b, r0, r1, high, color, seed, y=0.0):
    """Ringwall aus feinem Aushub"""
    n, m = 120, 14; a = np.arange(n) * TAU / n; t = np.linspace(0, 1, m); A, T = np.repeat(a, m), np.tile(t, n); r = r0 + (r1 - r0) * T; h = high * np.sin(np.clip(T, 0, 1) ** 0.6 * math.pi) * (0.75 + 0.6 * fbm(np.stack([np.cos(A) * 2, np.sin(A) * 2, T], 1), 2, seed)); p = np.stack([np.cos(A) * r, y + h - 0.004 * (T > 0.98) - 0.03 * (T < 0.02), np.sin(A) * r], 1); p[:, 1] += 0.0022 * fbm(p * 60, 2, seed); i, k = np.arange(n)[:, None] * m, np.arange(m - 1)[None]; i1 = (np.arange(n)[:, None] + 1) % n * m; f = np.concatenate([np.stack([(i + k).ravel(), (i + k + 1).ravel(), (i1 + k + 1).ravel()], 1), np.stack([(i + k).ravel(), (i1 + k + 1).ravel(), (i1 + k).ravel()], 1)]); e = p[f]; f = f if np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0])[:, 1].sum() > 0 else f[:, ::-1]; b.raw(p, f, np.asarray(color) * (0.7 + 0.7 * np.clip(fbm(p * 40, 2, seed) + 0.4, 0, 1))[:, None])


def make_drill():
    """Bohrgerät: vier Hydraulikstützen auf Tellern, Getriebeglocke, Lampenkorb um den Kern, Motorhaube, Schläuche, Druckuhr, Aushub"""
    b = Kit(); up = V(0, 1, 0)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2; o, side = V(math.cos(a), 0, math.sin(a)), V(-math.sin(a), 0, math.cos(a)); at = lambda r, y: o * r + up * y
        b.put(lathe([(0.074, -0.002), (0.075, 0.006), (0.071, 0.011), (0.060, 0.012), (0.058, 0.009), (0.034, 0.013), (0.031, 0.026), (0.022, 0.032), (0, 0.033)], 40, at(0.315, 0)), IRON * 0.8, 0.0006, 0.4); [b.bar(np.array([at(0.315, 0.026) + (o * math.cos(t) + side * math.sin(t)) * 0.026, at(0.315, 0.014) + (o * math.cos(t) + side * math.sin(t)) * 0.058]), up, 0.0050, 0.012, IRON * 0.8, 0.3) for t in np.arange(6) * TAU / 6]; b.bolts([at(0.315, 0.0105) + (o * math.cos(t) + side * math.sin(t)) * 0.049 for t in np.arange(6) * TAU / 6 + 0.52], up, 0.0045); b.put(lathe([(0, -0.024), (0.018, -0.017), (0.0235, 0), (0.018, 0.017), (0, 0.024)], 26, at(0.315, 0.050)), STEEL * 0.8)
        p0, p1 = at(0.312, 0.058), at(0.150, 0.360); w = p1 - p0; u = w / np.linalg.norm(w); b.turn(p0, p0 + w * 0.60, [(0.0125, 0), (0.0145, 0.02), (0.0145, 1), (0, 1)], paint("#c3c9c9"), 24); b.turn(p0 + w * 0.40, p1, [(0.0, 0), (0.0215, 0), (0.0260, 0.02), (0.0260, 0.13), (0.0225, 0.15), (0.0225, 0.84), (0.0255, 0.86), (0.0255, 0.97), (0.0180, 1.0)], ORANGE, 32, 0.0004, 0.18); t = np.arange(4) * TAU / 4; v = np.cross(u, side); b.bolts([p0 + w * 0.445 + (side * math.cos(q) + v * math.sin(q)) * 0.0255 for q in t], [side * math.cos(q) + v * math.sin(q) for q in t], 0.0038)
        for s in (-1, 1): b.bar(np.array([at(0.128, 0.352) + side * s * 0.024, p1 - u * 0.03 + side * s * 0.024]), side, 0.046, 0.0070, IRON, 0.3)
        b.turn(p1 - u * 0.012 - side * 0.034, p1 - u * 0.012 + side * 0.034, [(0, 0), (0.0130, 0), (0.0130, 0.05), (0.0085, 0.06), (0.0085, 0.94), (0.0130, 0.95), (0.0130, 1), (0, 1)], STEEL * 0.8, 18)
        q = p0 + w * 0.50 + v * -0.024 * np.sign(v[1] * -1 or 1); b.pipe([q, q - u * 0.01 + o * 0.020, at(0.232, 0.300) + side * 0.020, at(0.176, 0.372) + side * 0.024, at(0.158, 0.366) + side * 0.006], 0.0052, RUBBER * 1.4, 40, 10)
        b.turn(at(0.245, 0.206) - o * 0.0, at(0.245, 0.206) + o * 0.001, [(0, 0), (0.001, 1)], IRON, 6)
        a1 = a + math.pi / 2; o1 = V(math.cos(a1), 0, math.sin(a1)); s0, s1 = o * 0.228 + up * 0.205, o1 * 0.228 + up * 0.205; b.rod(s0, s1, 0.0085, STEEL * 0.6, sides=14); [b.turn(e + (g - e) * 0.03, e + (g - e) * 0.13, [(0.0085, 0), (0.0125, 0.1), (0.0125, 0.9), (0.0085, 1)], IRON, 14) for e, g in ((s0, s1), (s1, s0))]
    # Getriebe unten, Bohrführung
    L = lambda rows, tone, n=80, dent=0.0004, run=0.15: b.put(lathe(rows, n), tone, dent, run, 0.05)
    L([(0.036, 0.262), (0.046, 0.262), (0.050, 0.268), (0.050, 0.300), (0.064, 0.312), (0.090, 0.326), (0.098, 0.338)], IRON * 0.9, 64); b.bolts([V(math.cos(t) * 0.0505, 0.282, math.sin(t) * 0.0505) for t in np.arange(6) * TAU / 6], [V(math.cos(t), 0, math.sin(t)) for t in np.arange(6) * TAU / 6], 0.0050)
    L([(0.092, 0.336), (0.150, 0.338), (0.156, 0.342), (0.156, 0.350), (0.166, 0.352), (0.169, 0.356), (0.169, 0.366), (0.166, 0.370), (0.156, 0.371), (0.154, 0.384), (0.148, 0.391), (0.112, 0.393), (0.108, 0.388)], ORANGE, 120); t = np.arange(16) * TAU / 16; b.bolts(np.stack([np.cos(t) * 0.1605, np.full(16, 0.3702), np.sin(t) * 0.1605], 1), up, 0.0046)
    for q in range(8):   # Korb um den Kern: Flachstahl, an den Enden verschraubt
        t = q * TAU / 8 + TAU / 16; o = V(math.cos(t), 0, math.sin(t)); b.bar(np.array([o * 0.1285 + up * y for y in (0.388, 0.42, 0.46, 0.488)]), o, 0.0125, 0.0060, IRON * 0.8, 0.3); b.bolts([o * 0.1315 + up * y for y in (0.397, 0.479)], o, 0.0032)
    for y in (0.424, 0.455): b.ring(ROOM, 0.1300, y, 0.0045, 0.0060, STEEL * 0.6, 0.1, 90)
    L([(0.108, 0.480), (0.112, 0.483), (0.146, 0.484), (0.152, 0.487), (0.152, 0.494), (0.158, 0.496), (0.158, 0.508), (0.152, 0.510), (0.150, 0.516), (0.1475, 0.520), (0.146, 0.545), (0.139, 0.565), (0.122, 0.584), (0.092, 0.597), (0.058, 0.603), (0.0, 0.605)], ORANGE * 0.95, 120)
    for q in range(22):   # Kühlrippen auf der Haube
        t = q * TAU / 22; o = V(math.cos(t), 0, math.sin(t)); 
        if min(abs(((t - s + math.pi) % TAU) - math.pi) for s in (0.0, math.pi)) > 0.24: b.bar(np.array([o * r + up * y for r, y in ((0.1500, 0.520), (0.1500, 0.546), (0.1430, 0.569), (0.1240, 0.590), (0.0950, 0.6025))]), o, 0.0042, 0.0120, ORANGE * 0.8, 0.25)
    b.bolts(np.stack([np.cos(t0 := np.arange(12) * TAU / 12) * 0.1545, np.full(12, 0.5095), np.sin(t0) * 0.1545], 1), up, 0.0042); L([(0.050, 0.600), (0.050, 0.608), (0.044, 0.612), (0.030, 0.612), (0.026, 0.616), (0.026, 0.620), (0, 0.620)], STEEL * 0.7, 40)
    for s in (-1, 1): b.pipe([(0.118 * s, 0.578, 0.0), (0.140 * s, 0.592, 0.004), (0.186 * s, 0.580, 0.010), (0.206 * s, 0.520, 0.014), (0.204 * s, 0.440, 0.012), (0.188 * s, 0.385, 0.006), (0.160 * s, 0.362, 0.0)], 0.0088, RUBBER * 1.4, 70, 14, 0, (0.18, 0.84)); b.turn((0.150 * s, 0.362, 0), (0.178 * s, 0.368, 0.002), [(0.0, 0), (0.0125, 0), (0.0125, 0.5), (0.0105, 0.55), (0.0105, 1), (0, 1)], BRASS * 0.9, 6)
    g = V(0.0, 0.440, 0.1420); b.turn(g + [0, -0.052, -0.004], g + [0, -0.052, 0.016], [(0, 0), (0.0205, 0), (0.0215, 0.1), (0.0215, 0.9), (0.0185, 1.0), (0.0180, 0.8), (0, 0.8)], BRASS * 0.9, 36); b.bar(np.array([g + [-0.006, -0.058, 0.0122], g + [0.010, -0.042, 0.0122]]), [0, 0, 1], 0.0016, 0.0012, RED)   # Druckuhr
    b.put(block((0.0, 0.306, -0.082), (0.036, 0.022, 0.016), 0.004), STEEL * 0.6, 0.0003, 0.3); [b.turn((x, 0.306, -0.097), (x, 0.306, -0.112), [(0.0082, 0), (0.0082, 0.6), (0.0058, 0.7), (0.0058, 1), (0, 1)], BRASS * 0.8, 6) for x in (-0.022, 0, 0.022)]; [b.pipe([(x, 0.306, -0.110), (x * 1.3, 0.300, -0.138), (x * 2.2, 0.330, -0.158), (x * 2.6, 0.362, -0.150)], 0.0045, RUBBER * 1.5, 30, 9) for x in (-0.022, 0, 0.022)]
    b.put(lathe([(0.118, 0.004), (0.110, -0.004), (0.095, -0.030), (0, -0.034)], 60), SOIL * 0.10, 0.001); mound(b, 0.105, 0.235, 0.030, SOIL * 0.9, 3); tones = np.array([paint(c) for c in ("#6d5f4e", "#4c443b", "#8a7a63", "#a0683a", "#3d3a36")]); rubble(b, 0.120, 0.250, 330, 9, tones, 0.021)
    b.store("drill", 0.10, 40, floor=False)


from station import Room  # noqa: E402
ROOM = Room(0, 0, 0, 0)


def make_bit():
    """Bohrschnecke mit dicker, an der Kante blank geschliffener Wendel, Zahnkrone und Welle"""
    b = Kit(); b.put(lathe([(0, -0.030), (0.020, -0.026), (0.023, -0.010), (0.023, 0.352), (0.030, 0.354), (0.032, 0.360), (0.032, 0.378), (0, 0.378)], 40), IRON * 0.8, 0.0003, 0.3, 0.03); n = 400; t = np.linspace(0, 1, n); a = -t * 3.6 * TAU; y = -0.006 + t * 0.325; r = 0.055 + 0.043 * np.minimum(1, t * 1.6); nick = 1 - 0.035 * np.clip(fbm(np.stack([t * 60, t * 0, t * 0], 1), 3, 5), 0, 1); cols = [(0.0225, 0.0075, 0), (0.030, 0.0040, 0), (0.6, 0.0034, 1), (0.93, 0.0030, 1), (1.0, 0.0008, 1), (1.0, -0.0010, 1), (0.93, -0.0032, 1), (0.6, -0.0036, 1), (0.030, -0.0042, 0), (0.0225, -0.0075, 0)]
    P = np.stack([np.stack([np.cos(a) * (r * nick * q if rel else q), y + h, np.sin(a) * (r * nick * q if rel else q)], 1) for q, h, rel in cols], 1).reshape(-1, 3); m = len(cols); i, k = np.arange(n - 1)[:, None] * m, np.arange(m - 1)[None]; F = np.concatenate([np.stack([(i + k).ravel(), (i + k + 1).ravel(), (i + m + k + 1).ravel()], 1), np.stack([(i + k).ravel(), (i + m + k + 1).ravel(), (i + m + k).ravel()], 1), [(0, j, j + 1) for j in range(1, m - 1)], [((n - 1) * m, (n - 1) * m + j + 1, (n - 1) * m + j) for j in range(1, m - 1)]]); e = P[F[:(n - 1) * 1]]; w = np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]); F = F if w[:, 1].sum() > 0 else F[:, ::-1]; edge = np.tile([0, 0, 0, 0.6, 1, 1, 0.6, 0, 0, 0], n); b.raw(P, F, IRON * 0.8 * (1 - edge[:, None]) + STEEL * 1.2 * edge[:, None], np.clip(fbm(P * 30, 2, 4) * 1.6, 0, 1) * (1 - edge) * 0.8)
    b.put(lathe([(0, -0.078), (0.008, -0.074), (0.020, -0.050), (0.036, -0.030), (0.040, -0.016), (0.030, -0.004), (0.022, 0.0)], 40), STEEL * 0.7, 0.0004, 0.3)
    for k in range(6): q = k * TAU / 6; o = V(math.cos(q), 0, math.sin(q)); b.bar(np.array([o * 0.024 + V(0, -0.052, 0), o * 0.040 + V(0, -0.034, 0), o * 0.052 + V(0, -0.012, 0)]), o + V(0, -0.6, 0), 0.0100, 0.0120, BRASS * 0.7, 0.1)
    b.store("bit", 0.08, 48)


def make_beacon():
    """Funkboje: Fender mit Tauwerk, genieteter Schwimmkörper mit Beulen, Dreibein aus Winkelprofil, Laternenkorb um die Leuchte bei 0,645"""
    b = Kit(); up = V(0, 1, 0); b.put(lathe([(0.190, 0.004), (0.232, 0.0), (0.252, 0.010), (0.260, 0.030), (0.255, 0.052), (0.236, 0.066), (0.206, 0.070), (0.190, 0.066)], 140), RUBBER * 1.5, 0.0016, 0, 0.03); n = 26
    for k in range(9): t = k * TAU / 9; o = V(math.cos(t), 0, math.sin(t)); side = V(-o[2], 0, o[0]); b.pipe([o * 0.200 + up * 0.078 + side * -0.004, o * 0.236 + up * 0.0735, o * 0.2635 + up * 0.050, o * 0.2660 + up * 0.028, o * 0.254 + up * 0.004], 0.0052, paint("#9b9073"), 30, 9)
    q = np.linspace(0, TAU, 220); b.put(tri(tube(np.stack([np.cos(q) * (0.266 + 0.006 * np.cos(q * 9)), 0.034 - 0.010 * np.abs(np.sin(q * 4.5)), np.sin(q) * (0.266 + 0.006 * np.cos(q * 9))], 1), 0.0058 * (1 + 0.12 * np.sin(q * 160)), 9, cap=False)), paint("#9b9073"))
    A, S = np.meshgrid(np.arange(240) * TAU / 240, np.linspace(0, 1, 34)); A, S = A.ravel(), S.ravel(); y = 0.066 + 0.096 * S; r = 0.2060 - 0.0315 * S; panel = np.abs(np.sin(A * 4)); out = -0.0042 * np.sin(S * math.pi) * panel ** 0.7 + 0.0030 * fbm(np.stack([np.cos(A) * 1.6, S * 1.5, np.sin(A) * 1.6], 1), 3, 6) - 0.011 * np.exp(-(((A - 2.2) / 0.16) ** 2 + ((S - 0.45) / 0.25) ** 2)); P = np.stack([np.cos(A) * (r + out), y, np.sin(A) * (r + out)], 1); i, k = np.arange(33)[:, None] * 240, np.arange(240)[None]; k1 = (k + 1) % 240; F = np.concatenate([np.stack([(i + k).ravel(), (i + k1).ravel(), (i + 240 + k1).ravel()], 1), np.stack([(i + k).ravel(), (i + 240 + k1).ravel(), (i + 240 + k).ravel()], 1)]); e = P[F]; F = F if (np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]) * (e.mean(1) * [1, 0, 1])).sum() > 0 else F[:, ::-1]
    band = (np.abs(S - 0.52) < 0.20); col = np.where(band[:, None], paint("#c9a233") * 0.9, RED); run = np.clip(fbm(np.stack([A * 14, S * 0.8, A * 0], 1), 3, 9) * 2, 0, 1) * (1 - S) * 0.9; b.raw(P, F, col, run)
    for v in range(8): t = v * TAU / 8; o = V(math.cos(t), 0, math.sin(t)); b.bar(np.array([o * 0.2068 + up * 0.070, o * 0.1765 + up * 0.158]), o, 0.020, 0.0038, RED * 0.85, 0.3); b.bolts([o * (0.2068 - 0.303 * h * 0.1 + 0.0010) + up * (0.070 + 0.088 * h / 1.0) for h in (0.12, 0.38, 0.62, 0.88)] if False else [o * (0.2085 - 0.0303 * h) + up * (0.070 + 0.088 * h) for h in (0.12, 0.38, 0.62, 0.88)], o, 0.0036, RED * 0.8, rivet(8))
    b.put(lathe([(0.172, 0.156), (0.190, 0.158), (0.1925, 0.162), (0.1925, 0.170), (0.189, 0.173), (0.176, 0.174), (0.172, 0.196), (0.164, 0.212), (0.148, 0.222), (0.120, 0.226), (0.060, 0.228), (0.056, 0.234), (0.030, 0.236), (0, 0.236)], 140), WHITE * 0.85, 0.0012, 0.35, 0.03); t = np.arange(20) * TAU / 20; b.bolts(np.stack([np.cos(t) * 0.1815, np.full(20, 0.1735), np.sin(t) * 0.1815], 1), up, 0.0048); t = np.arange(10) * TAU / 10 + 0.2; b.bolts(np.stack([np.cos(t) * 0.108, np.full(10, 0.2265), np.sin(t) * 0.108], 1), up, 0.0044)
    for k in range(4): t = k * TAU / 4 + 0.5; o = V(math.cos(t), 0, math.sin(t)); s = V(-o[2], 0, o[0]); b.pipe([o * 0.186 + up * 0.118 + s * -0.026, o * 0.206 + up * 0.124 + s * -0.026, o * 0.210 + up * 0.126, o * 0.206 + up * 0.124 + s * 0.026, o * 0.186 + up * 0.118 + s * 0.026], 0.0060, STEEL * 0.7, 30, 10); [b.put(block(tuple(o * 0.1925 + up * 0.118 + s * e * 0.026), (0.005, 0.012, 0.011), 0.002, (0, -t, 0)), STEEL * 0.6, 0, 0.4) for e in (-1, 1)]
    leg = lambda i, h: V(math.cos(i * TAU / 3) * (0.128 - 0.103 * h), 0.226 + 0.370 * h, math.sin(i * TAU / 3) * (0.128 - 0.103 * h))
    for i in range(3):
        o = V(math.cos(i * TAU / 3), 0, math.sin(i * TAU / 3)); s = V(-o[2], 0, o[0]); b.rod(leg(i, 0), leg(i, 1), 0.0082, STEEL * 0.75, 0.0070, 16); b.put(block(tuple(leg(i, 0) + up * 0.004), (0.022, 0.004, 0.018), 0.0015, (0, -i * TAU / 3, 0)), STEEL * 0.6, 0, 0.4); b.bolts([leg(i, 0) + up * 0.008 + o * e * 0.014 + s * g * 0.011 for e in (-1, 1) for g in (-1, 1)], up, 0.0032)
        for h0, h1 in ((0.04, 0.36), (0.36, 0.68), (0.68, 0.94)): b.rod(leg(i, h0), leg((i + 1) % 3, h1), 0.0038, STEEL * 0.65, sides=9); b.rod(leg(i, h1), leg((i + 1) % 3, h1), 0.0045, STEEL * 0.65, sides=9); b.turn(leg(i, h1) - up * 0.010 + o * 0.0024, leg(i, h1) + up * 0.010, [(0.0084, 0), (0.0120, 0.1), (0.0120, 0.9), (0.0080, 1)], IRON, 14)
    b.rod((0, 0.232, 0), (0, 0.594, 0), 0.0055, RUBBER * 1.6, sides=10); b.put(lathe([(0, 0.584), (0.034, 0.586), (0.040, 0.590), (0.040, 0.597), (0.056, 0.600), (0.058, 0.604), (0.054, 0.608), (0, 0.609)], 50), IRON, 0.0002, 0.3)
    for k in range(6): t = k * TAU / 6; o = V(math.cos(t), 0, math.sin(t)); b.pipe([o * 0.054 + up * 0.605, o * 0.0745 + up * 0.622, o * 0.0780 + up * 0.650, o * 0.0700 + up * 0.690, o * 0.040 + up * 0.716], 0.0028, STEEL * 0.7, 26, 8)
    for y, r in ((0.628, 0.0772), (0.668, 0.0770)): t = np.linspace(0, TAU, 60); b.put(tri(tube(np.stack([np.cos(t) * r, np.full(60, y), np.sin(t) * r], 1), np.full(60, 0.0024), 7, cap=False)), STEEL * 0.7)
    b.put(lathe([(0.044, 0.712), (0.050, 0.714), (0.046, 0.724), (0.026, 0.736), (0.010, 0.740), (0.009, 0.752), (0, 0.754)], 40), RED * 0.8, 0.0003, 0.3); b.put(block((0.052, 0.262, 0.048), (0.036, 0.034, 0.024), 0.004, (0, -0.8, 0)), IRON * 1.1, 0.0004, 0.35, 0.03); b.put(block((0.0690, 0.262, 0.0660), (0.034, 0.032, 0.0022), 0.0012, (0, -0.8 + math.pi / 2 * 0, 0)), IRON * 1.3, 0.0003, 0.2)
    b.pipe([(0.036, 0.292, 0.032), (0.030, 0.316, 0.026), (0.012, 0.340, 0.010), (0.007, 0.42, 0.006), (0.007, 0.57, 0.004)], 0.0042, RUBBER * 1.6, 40, 9); b.pipe([(0.070, 0.236, 0.030), (0.092, 0.232, 0.012), (0.120, 0.231, -0.020), (0.150, 0.224, -0.030)], 0.0050, RUBBER * 1.6, 30, 9)
    b.store("beacon", 0.10, 48)


def quartz(b, g, at, way, r, h, tone):
    """Ein Quarz: ungleiche sechseckige Säule, eine Spitze aus drei großen und drei kleinen Flächen, unten satter gefärbt. Jede Fläche für sich, damit die Kanten hart bleiben"""
    n = 6; a = np.arange(n) * TAU / n + g.uniform(-0.09, 0.09, n); wide = r * g.uniform(0.78, 1.16, n); turn = g.uniform(0, TAU); cut = r * (1.25 + 0.75 * (np.arange(n) % 2)) * g.uniform(0.85, 1.25, n); cut = np.minimum(cut, h * 0.6); off = g.uniform(-0.28, 0.28, 2) * r
    ring = lambda k, y: np.stack([np.cos(a + turn) * wide * k, np.broadcast_to(y, n).astype(float), np.sin(a + turn) * wide * k], 1); rows = [ring(0.93, 0.0), ring(1.0, h * 0.30), ring(0.985, h * 0.55), ring(0.965, h - cut)]; tip = np.array([[off[0], h, off[1]]]); P = np.concatenate(rows + [tip])
    F = [t for i in range(3) for j in range(n) for t in ((i * n + j, i * n + n + j, i * n + n + (j + 1) % n), (i * n + j, i * n + n + (j + 1) % n, i * n + (j + 1) % n))] + [(3 * n + j, 4 * n, 3 * n + (j + 1) % n) for j in range(n)]
    way = V(*way); way = way / np.linalg.norm(way); u = np.cross([0.3, 0.2, 1.0], way); u /= np.linalg.norm(u); v = np.cross(way, u); q = V(*at) + P[:, :1] * u + P[:, 1:2] * way + P[:, 2:3] * v; F = np.array(F); e = q[F]; mid = q.mean(0); F = F if (np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]) * (e.mean(1) - mid)).sum() > 0 else F[:, ::-1]
    flat = q[F].reshape(-1, 3); up = np.clip(P[F].reshape(-1, 3)[:, 1] / h, 0, 1)[:, None]; b.raw(flat, np.arange(len(flat)).reshape(-1, 3), tone * (0.55 + 0.45 * up) + 0.03 * up ** 2 * (1 - tone))


def make_crevice():
    """Die Kristallspalte neben der Meridian: ein flach im Sand liegender, geborstener Felsblock. Im Riss sitzt ein Rasen aus kleinen Quarzen, aus ihm wachsen Gruppen großer. run = 1: Stein"""
    b = Kit(); g = np.random.default_rng(5); W, D = 1.02, 0.70
    mid = lambda x: 0.05 + 0.10 * np.sin(x * 3.1 + 0.6) + 0.045 * np.sin(x * 8.3 + 1.0) + 0.05 * fbm(np.stack([x * 6, 0 * x, 0 * x + 2], 1), 3, 4)
    half = lambda x: 0.205 * np.clip(1 - np.abs(x / 0.93) ** 2.4, 0, 1) ** 0.75 * (0.85 + 0.45 * fbm(np.stack([x * 5, 0 * x + 5, 0 * x], 1), 3, 8))
    def ground(x, z, fine=True):   # Höhe des Felsens
        q = np.stack([x, 0 * x, z], 1); w = q + 0.10 * np.stack([fbm(q * 2.2, 3, 21), 0 * x, fbm(q * 2.2 + 7, 3, 22)], 1); a = np.arctan2(z / D, x / W); rim = 1 + 0.17 * fbm(np.stack([np.cos(a) * 1.7, np.sin(a) * 1.7, 0 * a], 1), 4, 11); d = 1 - np.hypot(x / W, z / D) / rim
        one, two, mark = cells(w * [2.6, 1, 3.1] + [3.3, 0.5, 1.7], 6); step = (mark - 0.5) * 0.13 + 0.11 * fbm(np.stack([mark * 40, x * 0.8, z * 0.8], 1), 2, 9); joint = np.exp(-((two - one) / 0.035) ** 2); edge = smooth(d, 0.0, 0.30)
        h = 0.44 * np.clip(d, 0, 1) ** 0.42 - 0.05 + edge * (step - 0.045 * joint) - 0.35 * smooth(d, 0.03, -0.10); h = h - (0.17 * smooth(z - mid(x), 0.02, 0.30) + 0.05 * (mark - 0.5)) * edge; dip = 0.30 * x - 0.42 * z + 0.10 * fbm(q * 1.6 + 5, 4, 3) + 0.05 * mark; layer = 0.060 + 0.03 * mark; k = (h + dip) / layer; much = 0.55 * smooth(fbm(q * 1.9 + 8, 3, 41), -0.12, 0.22); h = h * (1 - much) + much * (layer * (np.floor(k) + smooth(k - np.floor(k), 0.35, 1.0)) - dip) if fine else h   # Schichten liegen schief und brechen nur hier und da in Stufen
        s = np.abs(z - mid(x)) / np.maximum(half(x), 1e-3) + 0.22 * fbm(q * 7 + 2, 3, 13); open_ = smooth(half(x), 0.012, 0.06); wall = smooth(s, 1.18, 0.62) * open_; h = h * (1 - wall) + np.minimum(h, -0.02 + 0.03 * fbm(q * 9, 3, 5)) * wall
        return h + ((0.034 * fbm(q * 8, 4, 14) + 0.012 * fbm(q * 30, 3, 15) - 0.018 * np.exp(-(fbm(q * 3.1 + 1, 4, 16) / 0.035) ** 2) * edge) if fine else 0)
    n, m = 560, 400; X, Z = np.meshgrid(np.linspace(-1.22, 1.22, n), np.linspace(-0.92, 0.92, m), indexing="ij"); x, z = X.ravel(), Z.ravel(); y = ground(x, z); P = np.stack([x, y, z], 1); i, j = np.arange(n - 1)[:, None] * m, np.arange(m - 1)[None]; a = (i + j).ravel(); F = np.concatenate([np.stack([a, a + 1, a + m + 1], 1), np.stack([a, a + m + 1, a + m], 1)]); F = F[P[F][:, :, 1].max(1) > -0.10]
    from workshop import thin
    o, f = thin(P, F, 120000); tone = lambda q: (lerp_(paint("#5d574e"), paint("#7d7364"), smooth(fbm(q * 2.3, 3, 31), -0.2, 0.3)) * (0.75 + 0.6 * np.clip(fbm(q * 14, 3, 32) + 0.45, 0, 1))[:, None]); lerp_ = lambda c0, c1, t: c0 + (c1 - c0) * t[:, None]; b.raw(o, f, tone(o), 1.0)
    for x0, z0, r in ((-0.98, 0.52, 0.105), (0.93, 0.50, 0.085), (0.55, 0.76, 0.060), (-0.42, 0.80, 0.050), (-1.06, -0.30, 0.090), (0.14, 0.82, 0.032), (1.12, 0.12, 0.045), (-0.70, 0.74, 0.030), (0.80, 0.70, 0.028), (-0.20, 0.90, 0.022)):   # Brocken, die abgeplatzt sind
        s = ball(5); p = np.asarray(s.p, float); p /= np.linalg.norm(p, axis=1, keepdims=True); c = cells(p * 1.5 + x0 * 9, 6); q = p * (1 + 0.22 * fbm(p * 1.5 + x0 * 5, 3, 5) + 0.16 * (c[1] - c[0]) + 0.05 * fbm(p * 7, 3, 6))[:, None] * r * [1.1, 0.72, 0.9]; q = np.where(q[:, 1:2] > r * 0.42, q * [1, 0.35, 1] + [0, r * 0.273, 0], q); o, f = thin(q + [x0, r * 0.30, z0], np.asarray(s.f, int), 3500); b.raw(o, f, tone(o), 1.0)
    cyan, blue, violet = paint("#1f9fd0"), paint("#2f62d6"), paint("#7a3fd0"); hue = lambda x: cyan + (blue - cyan) * smooth(np.array([x]), -0.75, -0.35)[0] * (1 - smooth(np.array([x]), -0.35, 0.0)[0]) + (violet - cyan) * smooth(np.array([x]), 0.05, 0.40)[0]; one_ = lambda fn, x: float(fn(np.array([x]))[0]); high = lambda x, z: float(ground(np.array([x]), np.array([z]))[0])
    count = 0
    for k in range(2600):   # Der Rasen: dicht an dicht auf Wänden und Grund, zur Mitte des Risses geneigt
        x = g.uniform(-0.88, 0.88); w = one_(half, x); c = one_(mid, x); s = g.uniform(-1.12, 1.12)
        if w < 0.03 or count > 900: continue
        z = c + s * w; y = high(x, z)
        if y > 0.30 - 0.1 * g.random(): continue
        z1 = z + 0.008; slope = V(high(x + 0.008, z) - y, 0, high(x, z1) - y) / 0.008; nrm = V(-np.clip(slope[0], -1.2, 1.2), 0.75, -np.clip(slope[2], -1.6, 1.6)); nrm /= np.linalg.norm(nrm); u = g.random() ** 2.4; big = 0.0050 + 0.016 * u; quartz(b, g, V(x, y, z) - nrm * big, nrm + g.normal(0, 0.30, 3), big, big * g.uniform(2.2, 4.4), np.clip(hue(x) * g.uniform(0.75, 1.15), 0, 1)); count += 1
    for x, s, long, lean in ((-0.60, -0.35, 0.44, -0.34), (-0.33, 0.35, 0.33, -0.16), (-0.12, -0.35, 0.72, -0.05), (0.09, 0.40, 0.30, 0.20), (0.28, -0.35, 0.60, 0.18), (0.48, 0.30, 0.30, 0.36), (0.66, -0.25, 0.40, 0.45)):   # Gruppen: ein großer, Geschwister lehnen sich an ihn an
        c, w = one_(mid, x), one_(half, x); kids = 6 + int(long * 12)
        for k in range(kids):
            size = 1.0 if k == 0 else g.uniform(0.62, 0.80) if k < 3 else 0.18 + 0.42 * g.random() ** 1.5; a = k * 2.399 + x * 9; far = 0 if k == 0 else (0.050 + 0.085 * math.sqrt(k / kids)) * (0.7 + long); px, pz = x + math.cos(a) * far, c + s * w + math.sin(a) * far * 0.75; h = long * size * g.uniform(0.92, 1.06) + 0.06; r = h * (0.088 if k == 0 else g.uniform(0.085, 0.125)); tilt = 0 if k == 0 else g.uniform(0.25, 0.62) * (1.15 - 0.5 * size)
            quartz(b, g, (px, min(high(px, pz), 0.20) - 0.05, pz), (lean + math.cos(a) * tilt, 1.0, 0.10 - 0.25 * s + math.sin(a) * tilt), r, h, np.clip(hue(px) * g.uniform(0.82, 1.12), 0, 1))
    for x, z, a, long in ((-0.64, 0.80, 0.7, 0.12), (0.70, 0.62, 2.4, 0.14), (0.05, 0.93, 1.4, 0.08), (0.36, 0.86, 4.0, 0.05), (-0.10, 0.76, 5.2, 0.045)): quartz(b, g, (x, long * 0.10, z), (math.cos(a), 0.05, math.sin(a)), long * 0.16, long, hue(x))
    p, f, c, run = b.all(); mm = Mesh(p, f.astype(np.uint32)); ao = shade(mm, reach=0.22, floor=False, samples=48); np.savez(f"{d.TARGET}/yard-crevice.npz", p=p, n=normals(mm), f=mm.f, ao=ao.astype(np.float32), worn=np.zeros(len(p), np.float32), scaly=np.clip(run, 0, 1).astype(np.float32), a_color=np.clip(c, 0, 1).astype(np.float32)); print("NEU crevice", len(f), count, p.min(0).round(2), p.max(0).round(2), flush=True)


def make_gem():
    """Kristallstufe: sechsseitige Säulen mit ungleichen Spitzen und Wachstumsstufen auf dunklem Muttergestein. run = 1: Stein"""
    b = Kit(); g = np.random.default_rng(17)
    def spike(x, z, r, h, lean, way, y=-0.03):
        n = 6; a = np.arange(n) * TAU / n + g.uniform(0, 1); w = r * g.uniform(0.80, 1.14, n); tip = r * g.uniform(0.9, 1.5); rows = [(0.90, 0)] + [(1.0 - 0.10 * t, t * h) for t in np.linspace(0.12, 1, 5)]; P = [np.stack([np.cos(a) * w * k, np.full(n, y_) + (g.uniform(-0.22, 0.22, n) * r if i == len(rows) - 1 else 0), np.sin(a) * w * k], 1) for i, (k, y_) in enumerate(rows)]; off = g.uniform(-0.35, 0.35, 2) * r; top = np.array([[off[0] + math.cos(t) * r * 0.05, h + tip, off[1] + math.sin(t) * r * 0.05] for t in a]); P = np.concatenate(P + [top]); m = len(rows) + 1; F = [(i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n) for i in range(m - 1) for j in range(n)] + [tuple((m - 1) * n + j for j in range(n))[::-1]]
        ax = V(math.cos(way), 0, math.sin(way)); c, s = math.cos(lean), math.sin(lean); u = P[:, 1]; flat = P @ ax; P = P + np.outer(u * s, ax) + np.outer(u * (c - 1), [0, 1, 0]) + np.outer(-flat * s, [0, 1, 0]) + np.outer(flat * (c - 1), ax) + [x, y, z]; q = tri(Mesh(P, F)); e = q.p[np.asarray(q.f)]; mid = P.mean(0); f = np.asarray(q.f); f = f if (np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]) * (e.mean(1) - mid)).sum() > 0 else f[:, ::-1]; flatp = q.p[f].reshape(-1, 3); b.raw(flatp, np.arange(len(flatp)).reshape(-1, 3), np.ones((len(flatp), 3)))   # jede Fläche für sich, damit die Kanten hart bleiben
    spike(0, 0, 0.074, 0.50, 0.05, 0.3); spike(0.080, 0.045, 0.054, 0.37, 0.30, 0.4); spike(-0.080, 0.055, 0.047, 0.31, 0.38, 2.5); spike(-0.030, -0.09, 0.050, 0.28, 0.36, 4.3); spike(0.085, -0.07, 0.036, 0.23, 0.52, 5.6); spike(0.02, 0.105, 0.034, 0.20, 0.45, 1.5); spike(-0.12, -0.02, 0.028, 0.17, 0.62, 3.3)
    for k in range(90): a = k * 2.399; r = 0.10 + 0.115 * math.sqrt((k + 1) / 90) * g.uniform(0.8, 1.1); s = g.random() ** 2.2; spike(math.cos(a) * r, math.sin(a) * r, 0.0055 + 0.019 * s, 0.020 + 0.10 * s, g.uniform(0.15, 0.95), a + g.uniform(-0.5, 0.5), 0.030 * (1 - r / 0.24))
    m = ball(6); p = np.asarray(m.p, float); p /= np.linalg.norm(p, axis=1, keepdims=True); edge = cells(p * 2.8 + 4, 6); h = 1 + 0.20 * fbm(p * 1.7, 3, 5) + 0.10 * (edge[1] - edge[0]) + 0.05 * fbm(p * 9, 3, 6); q = p * h[:, None] * [0.235, 0.060, 0.225]; q[:, 1] = np.maximum(q[:, 1], -0.008); from workshop import thin; o, f = thin(q, np.asarray(m.f, int), 14000); b.raw(o, f, np.repeat((paint("#4b443c"))[None], len(o), 0), 1.0)
    p, f, c, run = b.all(); mm = Mesh(p, f.astype(np.uint32)); ao = shade(mm, reach=0.10, floor=False, samples=48); np.savez(f"{d.TARGET}/yard-gem.npz", p=p, n=normals(mm), f=mm.f, ao=ao.astype(np.float32), worn=np.zeros(len(p), np.float32), scaly=np.clip(run, 0, 1).astype(np.float32), a_color=c.astype(np.float32)); print("NEU gem", len(f), flush=True)


if __name__ == "__main__":
    for job in JOBS or ["tile", "beam", "duct", "nodule", "drill", "bit", "beacon", "gem"]: globals()[f"make_{job}"]()
