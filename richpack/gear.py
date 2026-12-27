"""Die Geräte hinter dem Feld für die Stufe „Ultra Ultra“ (Plätze ab 12 in web/js/traces.js): Verteilerkasten, Trafos, Strahler, Nährstoffzylinder, Kühler, Funkmast, Lauschhorn, Stimmgabeln, Fernrohr, Schiffsuhr, Ladeplätze.
blender -b -P richpack/gear.py -- FEINE_FORMEN ZIEL     nach stores.py, weil beide in dasselbe Netz schreiben"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import stores as s_  # noqa: E402
from stores import *  # noqa: E402,F403
from stores import V, Store, block, lathe, tube, hose, old, paint, aged, Mesh, fbm, smooth, lerp, TAU, np, d, edge, plank  # noqa: E402

PAINT = lambda c, rust=0.6: old(paint(c), rust, 3.0)
DARK2, IRON2, BRASS2, ORANGE2 = old(s_.DARK * 1.4), old(s_.IRON), old(s_.BRASS, 0.35, 4.0), old(s_.ORANGE, 0.6)
RUBBER = V([0.015, 0.017, 0.019])
ring = lambda b, at, r, thin, tone, axis="y", n=72, sides=9, **k: b.add(tube(V([(np.array([r * math.cos(t), 0, r * math.sin(t)]) if axis == "y" else np.array([r * math.cos(t), r * math.sin(t), 0]) if axis == "z" else np.array([0, r * math.cos(t), r * math.sin(t)])) + at for t in np.linspace(0, TAU, n)]), np.full(n, thin), sides, cap=False), tone, None, 9, **k)
bolt = lambda b, a, way, r=0.006, tone=None: b.turn(a, V(a, float) + V(way, float) * r * 0.9, [(0, 0), (r, 0), (r, 0.75), (r * 0.85, 1), (0, 1)], tone or IRON2, 6)


def around(n, start=0.0): return [(math.cos(start + i * TAU / n), math.sin(start + i * TAU / n), start + i * TAU / n) for i in range(n)]


def spin(x=0.0, y=0.0, at=(0, 0, 0)):
    c, s, e, f = math.cos(x), math.sin(x), math.cos(y), math.sin(y); R = V([[e, 0, f], [0, 1, 0], [-f, 0, e]]) @ V([[1, 0, 0], [0, c, -s], [0, s, c]]); return lambda p: np.asarray(p) @ R.T + V(at, float)


def slat(b, a, c, wide, thick, tone, side, mat):
    """Holzleiste von a nach c"""
    a, c, side = V(a, float), V(c, float), V(side, float); way = c - a; long = np.linalg.norm(way); way /= long; side = side - way * (side @ way); side /= np.linalg.norm(side); m = block((0, 0, 0), (long / 2, wide / 2, thick / 2), 0.0035); b.add(Mesh(m.p @ np.stack([way, side, np.cross(way, side)]) + (a + c) / 2, m.f), tone, None, 0.02, 0.0008, 14.0, mat=mat)


def drive(b, i):
    b.add(block((0, 0.045, 0), (0.245, 0.045, 0.165), 0.012), lambda p, n: paint("#6d6a60") * (0.6 + 0.7 * np.clip(fbm(p * 22, 4, 3) + 0.4, 0, 1))[:, None], None, 0.014, 0.004, 16.0, mat=STONE); case = PAINT("#66777f"); b.add(block((0, 0.275, 0), (0.210, 0.198, 0.128), 0.012), case, None, 0.02, 0.0012); b.add(block((0, 0.484, 0.006), (0.232, 0.013, 0.152), 0.006), ORANGE2, None, 0.02, 0.0012); b.add(block((0, 0.4665, 0.156), (0.232, 0.006, 0.004), 0.002), ORANGE2, None, 0.02)
    b.add(block((-0.030, 0.290, 0.1305), (0.156, 0.140, 0.0085), 0.006), PAINT("#8c9aa0", 0.5), None, 0.02, 0.0008); [ring(b, V([0.0, 0.0, 0.0]) + [-0.030 + x, 0.290 + y, 0.1395], 0.0032, 0.0012, RUBBER, "z", 20, 6) for x in (-0.148, 0.148) for y in (-0.132, 0.132)]; [bolt(b, (-0.030 + x, 0.290 + y, 0.139), (0, 0, 1), 0.0062) for x in (-0.144, 0.144) for y in (-0.128, 0, 0.128)]
    for y in (0.200, 0.380): b.rod((-0.190, y - 0.022, 0.140), (-0.190, y + 0.022, 0.140), 0.0075, IRON2, 12); b.add(block((-0.178, y, 0.140), (0.012, 0.018, 0.0035), 0.002), IRON2, None, 9)
    b.turn((0.155, 0.28, 0.126), (0.155, 0.28, 0.146), [(0, 0), (0.021, 0), (0.021, 0.45), (0.014, 0.55), (0.014, 1), (0, 1)], BRASS2, 28, mat=METAL); b.add(block((0.155, 0.262, 0.150), (0.0065, 0.030, 0.0060), 0.003), BRASS2, None, 9, mat=METAL)
    P = V([(-0.137, 0.279, 0.1395), (-0.063, 0.279, 0.1395), (-0.100, 0.346, 0.1395)]); yellow = lambda p, n: paint("#e0b020") * (0.8 + 0.3 * np.clip(fbm(p * 60, 3, 3) + 0.4, 0, 1))[:, None]; Q = np.concatenate([P, P + [0, 0, 0.0012]]); b.add(Mesh(Q, V([(3, 4, 5), (0, 1, 4), (0, 4, 3), (1, 2, 5), (1, 5, 4), (2, 0, 3), (2, 3, 5)])), yellow, None, 9, mat=CLAY)
    B = V([(-0.094, 0.334), (-0.112, 0.306), (-0.101, 0.308), (-0.107, 0.286), (-0.087, 0.314), (-0.098, 0.312)]); b.add(Mesh(np.concatenate([B, np.full((6, 1), 0.1415)], 1), V([(0, 1, 5), (1, 2, 5), (2, 4, 5), (2, 3, 4), (0, 5, 4)])), RUBBER, None, 9, mat=CLAY)
    for k in (-1, 0, 1): b.turn((k * 0.12, 0.494, -0.04), (k * 0.12, 0.560, -0.04), [(0, 0), (0.030, 0), (0.030, 0.18), (0.024, 0.22), (0.024, 0.55), (0.0265, 0.60), (0.0265, 0.85), (0.017, 1.0), (0, 1)], BRASS2, 26, mat=METAL); edge(b, [(k * 0.12, 0.550, -0.04), (k * 0.12, 0.605, -0.045), (k * 0.125, 0.630, -0.100), (k * 0.135, 0.560, -0.165), (k * 0.140, 0.300, -0.172), (k * 0.150, 0.080, -0.185), (k * 0.170, -0.02, -0.235)], 0.0125, RUBBER, mat=CLAY)
    for s in (-1, 1): [b.add(block((s * 0.2105, 0.330 + q * 0.016, 0.0), (0.0035, 0.0036, 0.080), 0.0015), DARK2, None, 9) for q in range(8)]; [b.add(block((s * 0.224, 0.095, z), (0.016, 0.006, 0.022), 0.003), IRON2, None, 9) for z in (-0.085, 0.085)]; [bolt(b, (s * 0.228, 0.101, z), (0, 1, 0), 0.0085) for z in (-0.085, 0.085)]


def speed(b, i):
    body, copper = PAINT("#4d6a76", 0.55), aged(paint("#b8623a"), 0.3, 0.2, 4.0); b.add(lathe([(0, 0.020), (0.142, 0.020), (0.150, 0.028), (0.150, 0.064), (0.142, 0.074), (0.105, 0.078), (0, 0.078)], 80), DARK2, None, 0.02, 0.0012); b.add(lathe([(0.0, 0.070), (0.108, 0.070), (0.112, 0.085), (0.107, 0.095), (0.104, 0.370), (0.108, 0.380), (0.108, 0.390), (0, 0.390)], 80), body, None, 0.02, 0.0010); b.add(lathe([(0.0, 0.386), (0.110, 0.386), (0.110, 0.394), (0.092, 0.412), (0.090, 0.430), (0.060, 0.438), (0, 0.438)], 72), DARK2, None, 0.02, 0.0008)
    for c, s, a in around(18):   # Kühlrippen aus gebogenem Blech
        t = np.linspace(0, 1, 16); mid = np.stack([0.100 + 0.042 * np.sin(np.pi * np.clip(t * 1.02, 0, 1)) ** 0.35, 0.112 + 0.245 * t], 1); q = V([(0.098, y, r) for r, y in mid]); P = np.concatenate([np.stack([np.where(k == 0, 0.100, mid[:, 0]) * c - e * s, mid[:, 1], np.where(k == 0, 0.100, mid[:, 0]) * s + e * c], 1) for e in (-0.0028, 0.0028) for k in (0, 1)]); n = 16; F = [v for j in range(n - 1) for v in ((j, j + 1, n + j), (n + j, j + 1, n + j + 1), (2 * n + j, 3 * n + j, 2 * n + j + 1), (3 * n + j, 3 * n + j + 1, 2 * n + j + 1), (n + j, n + j + 1, 3 * n + j), (3 * n + j, n + j + 1, 3 * n + j + 1))]; F = V(F); E = P[F]; o = V([0.12 * c, 0.235, 0.12 * s]); g = np.einsum("ij,ij->i", np.cross(E[:, 1] - E[:, 0], E[:, 2] - E[:, 0]), E.mean(1) - o) < 0; F[g] = F[g][:, ::-1]; b.add(Mesh(P, F), body, None, 0.03)
    b.add(lathe([(0, 0.436), (0.036, 0.436), (0.037, 0.444), (0.020, 0.449)] + [v for k in range(4) for v in ((0.018, 0.452 + k * 0.023), (0.036 - k * 0.003, 0.456 + k * 0.023), (0.037 - k * 0.003, 0.463 + k * 0.023), (0.020, 0.470 + k * 0.023))] + [(0.013, 0.545), (0, 0.545)], 48), lambda p, n: paint("#6b2f1e") * (0.75 + 0.4 * np.clip(fbm(p * 40, 3, 3) + 0.4, 0, 1))[:, None], None, 9, mat=SMOOTH); b.turn((0, 0.540, 0), (0, 0.572, 0), [(0, 0), (0.0110, 0), (0.0110, 0.25), (0.0190, 0.3), (0.0190, 0.62), (0.0090, 0.7), (0.0090, 1), (0, 1)], copper, 6, mat=METAL)
    b.add(block((0, 0.250, 0.146), (0.034, 0.022, 0.0025), 0.002), BRASS2, None, 9, mat=METAL); [b.add(block((0.0, 0.258 - q * 0.008, 0.149), (0.024 - 0.006 * (q % 2), 0.0012, 0.0004), 0.0002), RUBBER, None, 9, mat=CLAY) for q in range(3)]
    for c, s, a in around(6, 0.3): bolt(b, (0.128 * c, 0.071, 0.128 * s), (0, 1, 0), 0.0085)
    b.turn((0.095, 0.10, -0.06), (0.150, 0.10, -0.095), [(0, 0), (0.011, 0), (0.011, 0.6), (0.016, 0.62), (0.016, 1), (0, 1)], BRASS2, 18, mat=METAL); edge(b, [(0.014, 0.560, 0.0), (0.050, 0.585, -0.030), (0.130, 0.540, -0.090), (0.165, 0.300, -0.120), (0.170, 0.060, -0.140), (0.200, -0.02, -0.170)], 0.0085, RUBBER, mat=CLAY)


def size(b, i):
    yaw = (-0.95, 0.95, -2.2, 2.2, 1.571, -1.571)[i]; y = 1.02; orange = PAINT("#c87428", 0.5); b.turn((0, 0.430, 0), (0, 0.505, 0), [(0, 0), (0.052, 0), (0.060, 0.1), (0.060, 0.45), (0.044, 0.6), (0.036, 1.0), (0, 1)], DARK2, 40)
    for c, s, a in around(3, 0.5):
        b.rod((c * 0.052, 0.470, s * 0.052), (c * 0.246, 0.030, s * 0.246), 0.0150, IRON2, 18); q = lambda t: V([c * (0.052 + 0.194 * t), 0.470 - 0.440 * t, s * (0.052 + 0.194 * t)]); b.rod(q(0.42), q(0.52), 0.0195, orange, 18); b.rod(q(0.5), (0, 0.250, 0), 0.0062, IRON2, 10); b.turn(q(0.47) + V([-s, 0, c]) * 0.016, q(0.47) + V([-s, 0, c]) * 0.040, [(0, 0), (0.006, 0), (0.006, 0.4), (0.013, 0.45), (0.013, 1), (0, 1)], BRASS2, 14, mat=METAL); b.add(lathe([(0, 0.004), (0.046, 0.004), (0.050, 0.010), (0.046, 0.020), (0.026, 0.030), (0.022, 0.050), (0, 0.052)], 32, (c * 0.250, 0, s * 0.250), "y"), DARK2, None, 9)
    b.rod((0, 0.235, 0), (0, y - 0.090, 0), 0.0190, IRON2, 24); b.turn((0, 0.625, 0), (0, 0.690, 0), [(0, 0), (0.027, 0), (0.031, 0.1), (0.031, 0.9), (0.027, 1), (0, 1)], orange, 28); b.turn((0.02, 0.658, 0.0), (0.060, 0.658, 0.0), [(0, 0), (0.007, 0), (0.007, 0.4), (0.016, 0.45), (0.016, 1), (0, 1)], BRASS2, 14, mat=METAL)
    b.move = spin(0.62, yaw, (0, y, 0)); rows = [(0, -0.112), (0.030, -0.112), (0.036, -0.104), (0.038, -0.070), (0.062, -0.064), (0.072, -0.052)] + [v for k in range(5) for v in ((0.073 + k * 0.0080, -0.046 + k * 0.019), (0.090 + k * 0.0070, -0.045 + k * 0.019), (0.091 + k * 0.0070, -0.039 + k * 0.019), (0.076 + k * 0.0080, -0.037 + k * 0.019))] + [(0.112, 0.050), (0.122, 0.052), (0.126, 0.058), (0.126, 0.074), (0.120, 0.080), (0.107, 0.080), (0.104, 0.074), (0.103, 0.050), (0.080, 0.010), (0.0, -0.015)]; m = lathe(rows, 96, (0, 0, 0), "z"); b.add(m, orange, None, 0.02, 0.0008)
    for c, s, a in around(8, 0.2): b.turn((c * 0.119, s * 0.119, 0.078), (c * 0.119, s * 0.119, 0.085), [(0, 0), (0.0055, 0), (0.0055, 1), (0, 1)], BRASS2, 6, mat=METAL)
    for x in np.linspace(-0.075, 0.075, 5): h = math.sqrt(0.110 ** 2 - x * x); b.rod((x, -h, 0.086), (x, h, 0.086), 0.0030, IRON2, 8)
    ring(b, (0, 0, 0.086), 0.112, 0.0042, IRON2, "z")
    for s in (-1, 1): b.add(hose([(s * 0.135, 0.030, -0.004), (s * 0.137, -0.040, -0.004), (s * 0.132, -0.100, -0.004), (s * 0.100, -0.124, -0.004), (0, -0.126, -0.004)], 0.0100, 30, 0, 12), DARK2, None, 9); b.turn((s * 0.108, 0, -0.004), (s * 0.162, 0, -0.004), [(0, 0), (0.012, 0), (0.012, 0.6), (0.019, 0.62), (0.019, 1), (0, 1)], BRASS2, 18, mat=METAL)
    b.turn((0, 0, -0.108), (0, 0, -0.142), [(0, 0), (0.016, 0), (0.016, 0.5), (0.0115, 0.95), (0, 1)], BRASS2, 20, mat=METAL); end = b.move(V([[0, 0, -0.140]]))[0]; b.move = None; back = V([-math.sin(yaw), 0, -math.cos(yaw)]); edge(b, [tuple(end), tuple(end + back * 0.05 + [0, 0.02, 0]), tuple(back * 0.17 + [0, 0.98, 0]), tuple(back * 0.045 + [0, 0.74, 0]), tuple(back * 0.030 + [0, 0.50, 0]), tuple(back * 0.10 + [0, 0.10, 0]), tuple(back * 0.22 + [0.02, 0.015, 0]), tuple(back * 0.42 + [-0.05, 0.005, 0]), tuple(back * 0.52 + [-0.03, -0.05, 0])], 0.0085, RUBBER, mat=CLAY)


def growth(b, i):
    h = 0.40 - i * 0.04; b.add(lathe([(0, 0.015), (0.146, 0.015), (0.152, 0.022), (0.150, 0.060), (0.137, 0.070), (0.134, 0.086), (0.108, 0.088), (0, 0.088)], 80), DARK2, None, 0.02, 0.0010); top = 0.080 + h; b.add(lathe([(0.0, top), (0.128, top), (0.134, top + 0.006), (0.134, top + 0.020), (0.126, top + 0.034), (0.100, top + 0.046), (0.060, top + 0.052), (0.040, top + 0.054), (0.034, top + 0.064), (0.034, top + 0.100), (0.028, top + 0.108), (0, top + 0.108)], 80), BRASS2, None, 0.02, 0.0008, mat=METAL)
    for c, s, a in around(6, 0.1): b.rod((c * 0.128, 0.070, s * 0.128), (c * 0.128, top + 0.026, s * 0.128), 0.0062, BRASS2, 14, mat=METAL); [bolt(b, (c * 0.128, yy, s * 0.128), (0, 1, 0), 0.0100, BRASS2) for yy in (0.072, top + 0.024)]
    for yy in (0.092, top - 0.002): ring(b, (0, yy, 0), 0.118, 0.0052, RUBBER, mat=CLAY)
    b.turn((0, top + 0.100, 0), (0, top + 0.128, 0), [(0, 0), (0.009, 0), (0.009, 1), (0, 1)], BRASS2, 14, mat=METAL); red = PAINT("#b8432e", 0.35); ring(b, (0, top + 0.120, 0), 0.042, 0.0062, red); [b.rod((0, top + 0.120, 0), (c * 0.040, top + 0.120, s * 0.040), 0.0042, red, 8) for c, s, a in around(5)]
    b.turn((0.090, top + 0.036, 0.055), (0.108, top + 0.075, 0.066), [(0, 0), (0.008, 0), (0.008, 0.5), (0.0205, 0.52), (0.0215, 0.95), (0.019, 1.0), (0, 1.0)], BRASS2, 26, mat=METAL)   # Druckanzeige
    if i: edge(b, [(0.0, 0.158 + h, 0), (-0.05, 0.215 + h, -0.02), (-0.12, 0.240 + h, -0.05), (-0.24, 0.240 + h, -0.05), (-0.30, 0.225 + h, -0.03), (-0.34, 0.185 + h, 0)], 0.0118, lambda p, n: paint("#5d7f4e") * (0.6 + 0.5 * np.clip(fbm(p * 30, 3, 3) + 0.4, 0, 1))[:, None], mat=CLAY)
    b.glow = 0.12; n, m = 96, 40; rows = [(0, 0.090), (0.1040, 0.090), (0.1055, 0.094), (0.1055, 0.080 + h * 0.86), (0.1035, 0.084 + h * 0.86), (0.095, 0.082 + h * 0.86), (0, 0.082 + h * 0.86)]; green = lambda p, n_: lerp(paint("#234a14"), paint("#7fb03c"), smooth(p[:, 1] + 0.09 * fbm(p * [9, 5, 9] + i, 4, 4), 0.08, 0.08 + h * 0.95)) * (0.35 + 1.1 * np.clip(fbm(p * [18, 6, 18] + i, 4, 3) + 0.4, 0, 1))[:, None]; b.add(lathe(rows, n), green, None, 0.02, mat=SMOOTH)
    b.glow = 0.25; g = np.random.default_rng(i + 2)
    for k in range(60): a, r, u, f = g.uniform(0, TAU), g.uniform(0.0015, 0.0085) * (1 if k % 6 else 1.5), *s_.ico(12, 8); b.add(Mesh(u * r + [0.1050 * math.cos(a), 0.10 + g.uniform(0, 1) * h * 0.80, 0.1050 * math.sin(a)], f), paint("#c8f090"), None, 9, mat=SMOOTH)
    b.glow = 0.0; b.sheet = True; b.add(lathe([(0.1135, 0.088), (0.1180, 0.088), (0.1180, top + 0.002), (0.1135, top + 0.002)], 96), V([1.0, 1.0, 1.0]), None, 0.05); b.sheet = False


def cooling(b, i):
    body, copper = PAINT("#5a7884", 0.5), aged(paint("#b8623a"), 0.35, 0.2, 4.0); b.add(block((0, 0.040, 0), (0.082, 0.030, 0.192), 0.006), DARK2, None, 0.02, 0.0010); [bolt(b, (x, 0.070, z), (0, 1, 0), 0.0085) for x in (-0.060, 0.060) for z in (-0.165, 0.165)]
    for z in (-0.158, 0.158): b.add(block((0, 0.310, z), (0.079, 0.246, 0.0055), 0.003), body, None, 0.02, 0.0008); [bolt(b, (x, yy, z + 0.0055 * np.sign(z)), (0, 0, np.sign(z)), 0.0055) for x in (-0.066, 0.066) for yy in (0.085, 0.31, 0.535)]
    b.add(block((0, 0.560, 0), (0.0815, 0.0075, 0.166), 0.004), body, None, 0.02, 0.0008); g = np.random.default_rng(i)
    for k in range(40): yy = 0.085 + k * 0.0118; tilt_ = g.uniform(-0.010, 0.010); b.add(block((0, yy, 0), (0.0745, 0.0011, 0.1535), 0.0005, (0, 0, tilt_)), lambda p, n: s_.IRON * 1.15 * (0.65 + 0.6 * np.clip(fbm(p * [14, 60, 14] + i, 3, 3) + 0.4, 0, 1))[:, None], None, 0.03, 0.0016, 20.0, mat=METAL)   # dünne Lamellen, manche verbogen
    for x in (-0.040, 0.0, 0.040):
        for z in np.linspace(-0.120, 0.120, 5): b.rod((x, 0.075, z), (x, 0.552, z), 0.0085, copper, 14, mat=METAL)
    if i < 3: edge(b, [(0.0, 0.560, 0.10), (0.012, 0.605, 0.10), (0.050, 0.628, 0.10), (0.135, 0.632, 0.10), (0.220, 0.628, 0.10), (0.258, 0.605, 0.10), (0.270, 0.560, 0.10)], 0.0175, copper, mat=METAL); [b.turn((x, 0.556, 0.10), (x, 0.588, 0.10), [(0, 0), (0.027, 0), (0.027, 0.55), (0.022, 0.62), (0.022, 1), (0, 1)], BRASS2, 6, mat=METAL) for x in (0.0, 0.270)]
    b.add(block((0, 0.36, 0.1625), (0.023, 0.060, 0.0025), 0.002), DARK2, None, 9); b.add(block((0, 0.25, 0.1640), (0.030, 0.014, 0.0015), 0.001), BRASS2, None, 9, mat=METAL)


def beacons(b, i):
    y, w = 0.10 + i * 0.27, 0.085 - i * 0.012; tone = PAINT("#c9bfa4" if i % 2 else "#b84a32", 0.6)
    if not i:
        b.add(block((0, 0.040, 0), (0.172, 0.040, 0.172), 0.010), lambda p, n: paint("#6d6a60") * (0.6 + 0.7 * np.clip(fbm(p * 22, 4, 3) + 0.4, 0, 1))[:, None], None, 0.014, 0.004, 16.0, mat=STONE)
        for c, s, a in around(3): b.add(lathe([(0, 0.078), (0.030, 0.078), (0.032, 0.082), (0.030, 0.088), (0.013, 0.094), (0.013, 0.112), (0, 0.112)], 30, (c * w, 0, s * w), "y"), IRON2, None, 9); [bolt(b, (c * w + 0.022 * e, 0.086, s * w + 0.022 * f), (0, 1, 0), 0.0048) for e, f, _ in around(4, a + 0.785)]
    foot = lambda a, t, r=w: V([math.cos(a) * (r - 0.012 * t), y + 0.27 * t, math.sin(a) * (r - 0.012 * t)])
    for c, s, a in around(3):
        n = a + TAU / 3; b.rod(foot(a, -0.02), foot(a, 1.0), 0.0085, tone, 16)
        for t in (0.0, 1.0): b.turn(foot(a, t) - [0, 0.006, 0], foot(a, t) + [0, 0.006, 0], [(0, 0), (0.0145, 0), (0.0145, 1), (0, 1)], IRON2, 20)
        ts = np.linspace(0.02, 0.98, 5)
        for k in range(4): b.rod(foot(a if k % 2 == 0 else n, ts[k]), foot(n if k % 2 == 0 else a, ts[k + 1]), 0.0036, IRON2, 9)
        for t in (0.02, 0.5, 0.98): b.rod(foot(a, t), foot(n, t), 0.0036, IRON2, 9)
    top = y + 0.27; b.add(lathe([(0, top - 0.004), (w + 0.002, top - 0.004), (w + 0.002, top + 0.001), (0, top + 0.001)], 40), IRON2, None, 9); b.add(lathe([(0, top), (0.022, top), (0.022, top + 0.006), (0.014, top + 0.009), (0, top + 0.009)], 28), BRASS2, None, 9, mat=METAL); [b.add(tube(V([[c * 0.026, top, s * 0.026], [c * 0.031, top + 0.020, s * 0.031], [c * 0.021, top + 0.043, s * 0.021], [0, top + 0.050, 0]]), np.full(4, 0.0018), 6), BRASS2, None, 9, mat=METAL) for c, s, a in around(4)]; ring(b, (0, top + 0.020, 0), 0.031, 0.0018, BRASS2, n=36, sides=6, mat=METAL)
    edge(b, [(0.012, y - 0.02, 0.010), (0.004, y + 0.09, 0.012), (0.012, y + 0.18, 0.008), (0.010, top, 0.010)], 0.0050, RUBBER, mat=CLAY); [b.add(block((0.009, y + q, 0.012), (0.008, 0.003, 0.008), 0.001), PAINT("#c9bfa4"), None, 9, mat=CLAY) for q in (0.05, 0.14, 0.22)]
    if i:
        r, a = 0.055 + i * 0.012, 0.5 - i * 0.95; at = V([math.sin(a) * 0.10, y + 0.13, math.cos(a) * 0.10]); b.move = spin(1.15, a, tuple(at)); q = np.linspace(0, 1, 16); mesh_tone = PAINT("#b3ad9b", 0.45); b.add(lathe([(max(r * k, 1e-5), r * 0.42 * k * k) for k in q] + [(r * k, r * 0.42 * k * k - 0.0028) for k in q[::-1][:-1]] + [(0, -0.0028)], 72), mesh_tone, None, 0.012, 0.0004); ring(b, (0, r * 0.42, 0), r, 0.0042, ORANGE2, n=80, sides=8)
        for c, s, e in around(8): b.add(tube(V([[c * r * k, r * 0.42 * k * k - 0.0045, s * r * k] for k in np.linspace(0.18, 0.99, 9)]), np.full(9, 0.0021), 6), IRON2, None, 9)
        ring(b, (0, r * 0.42 * 0.36 - 0.0045, 0), r * 0.6, 0.0020, IRON2, n=50, sides=6); [b.rod((c * r * 0.93, r * 0.37, s * r * 0.93), (c * 0.006, r * 0.93, s * 0.006), 0.0017, IRON2, 6) for c, s, e in around(3, 0.4)]; b.turn((0, r * 0.82, 0), (0, r * 1.05, 0), [(0, 0), (0.0095, 0), (0.0125, 0.25), (0.0125, 0.7), (0.0080, 1), (0, 1)], DARK2, 22); b.turn((0, -0.002, 0), (0, -0.030, 0), [(0, 0), (0.017, 0), (0.017, 0.4), (0.011, 0.6), (0.011, 1), (0, 1)], DARK2, 22); b.move = None
        b.rod((math.sin(a) * 0.03, y + 0.13, math.cos(a) * 0.03), at, 0.0092, IRON2, 16); [b.rod(foot(e, 0.48), (math.sin(a) * 0.045, y + 0.13, math.cos(a) * 0.045), 0.0042, IRON2, 9) for c, s, e in around(3)]; edge(b, [tuple(at), tuple(at * [0.8, 1, 0.8] - [0, 0.035, 0]), tuple(at * [0.35, 1, 0.35] - [0, 0.030, 0]), (0.010, y + 0.07, 0.010)], 0.0032, RUBBER, mat=CLAY)


def sonar(b, i):
    t = 0.62; up = V([0, math.cos(t), -math.sin(t)]); way = V([0, 0.58, 1.0]) / math.hypot(0.58, 1.0)   # das Horn schaut schräg nach oben, so wie die Ringe
    if not i:
        for c, s, a in around(3, 0.5): b.rod((c * 0.030, 0.330, s * 0.030), (c * 0.175, 0.010, s * 0.175), 0.0115, IRON2, 16); b.add(lathe([(0, 0.0), (0.032, 0.0), (0.034, 0.006), (0.022, 0.014), (0, 0.016)], 26, (c * 0.178, 0.002, s * 0.178), "y"), DARK2, None, 9); b.rod((c * 0.105, 0.165, s * 0.105), (0, 0.200, 0), 0.0048, IRON2, 9)
        b.turn((0, 0.180, 0), (0, 0.350, 0), [(0, 0), (0.012, 0), (0.012, 0.6), (0.034, 0.7), (0.038, 0.8), (0.038, 0.95), (0.030, 1), (0, 1)], DARK2, 32); [b.add(block((s * 0.036, 0.375, 0.0), (0.0045, 0.035, 0.018), 0.003), DARK2, None, 9) for s in (-1, 1)]; o = V([0, 0.395, 0.0]); b.turn(o - way * 0.050, o + way * 0.026, [(0, 0), (0.024, 0.02), (0.031, 0.15), (0.031, 0.55), (0.038, 0.62), (0.038, 0.80), (0.030, 0.9), (0.026, 1.0), (0, 1.0)], BRASS2, 48, mat=METAL); b.turn(o - V([0.052, 0, 0]), o + V([0.052, 0, 0]), [(0, 0), (0.011, 0), (0.011, 1), (0, 1)], BRASS2, 18, mat=METAL); edge(b, [tuple(o - way * 0.048), tuple(o - way * 0.085 - [0, 0.02, 0]), (0.01, 0.25, -0.075), (0.02, 0.06, -0.06), (0.05, 0.004, -0.12), (0.08, -0.03, -0.20)], 0.0075, RUBBER, mat=CLAY)
    r, out = 0.115 + i * 0.042, 0.052 + i * 0.030; mid = lambda k: V([0, 0.40 + k * 0.58, 0.045 + k]); r0, o0 = (0.026, 0.0) if not i else (r - 0.042, out - 0.030); c0, c1 = mid(o0), mid(out); tone = BRASS2 if i % 2 else PAINT("#c9bfa4", 0.45)
    u, v = V([1.0, 0, 0]), np.cross(way, [1.0, 0, 0]); n, m = 110, 14; T = np.linspace(0, 1, m); rows = [(r0 + (r - r0) * (q ** 1.35), q, 0.0) for q in T] + [(r0 + (r - r0) * (q ** 1.35) + 0.0032, q, -0.0015) for q in T[::-1]]; P = np.concatenate([[(c0 + (c1 - c0) * q + way * e) + u * R * math.cos(a) + v * R * math.sin(a) for a in np.arange(n) * TAU / n] for R, q, e in rows]); L = len(rows); F = V([w_ for k in range(L - 1) for j in range(n) for w_ in ((k * n + j, k * n + (j + 1) % n, (k + 1) * n + j), (k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j))]); E = P[F]; axis = c0 + ((E.mean(1) - c0) @ way)[:, None] * way; outside = np.repeat(np.arange(L - 1) >= m - 1, n * 2); g = np.einsum("ij,ij->i", np.cross(E[:, 1] - E[:, 0], E[:, 2] - E[:, 0]), E.mean(1) - axis) * np.where(outside, 1, -1); F[g < 0] = F[g < 0][:, ::-1]; b.add(Mesh(P, F), tone, None, 9, mat=METAL if i % 2 else None)
    q = V([c1 + (u * math.cos(a) + v * math.sin(a)) * (r + 0.001) for a in np.linspace(0, TAU, 96)]); b.add(tube(q, np.full(96, 0.0080), 12, cap=False), BRASS2 if not i % 2 else ORANGE2, None, 9, mat=METAL if not i % 2 else None)
    for c, s, a in around(12, 0.1 * i): p = c1 + (u * c + v * s) * (r - 0.0075) - way * 0.003; b.turn(p, p + way * 0.0075, [(0, 0), (0.0042, 0), (0.0034, 1), (0, 1)], IRON2, 8, mat=METAL)


def tuner(b, i):
    k = 1 - i * 0.22; steel_ = lambda p, n: paint("#aab4b8") * (0.75 + 0.4 * np.clip(fbm(p * [30, 8, 30], 3, 3) + 0.4, 0, 1))[:, None]; X, Z = 0.100 * k, 0.140 * k
    for y in (0.0245, 0.1155): plank(b, (0, y, 0), (X, 0.0048, Z), paint("#8a5a30") * 0.95)
    for s in (-1, 1): plank(b, (s * (X - 0.005), 0.070, 0), (0.0050, 0.0410, Z - 0.004), paint("#7a4e2a") * 0.9); plank(b, (0, 0.070, s * (Z - 0.007)), (X - 0.010, 0.0410, 0.0050), paint("#7a4e2a") * 0.95); [b.add(lathe([(0, 0.0), (0.012, 0.0), (0.014, 0.008), (0.012, 0.022), (0, 0.022)], 20, (s * (X - 0.018), 0, z * (Z - 0.020)), "y"), RUBBER, None, 9, mat=CLAY) for z in (-1, 1)]
    ring(b, (0, 0.07, Z - 0.0005), 0.030, 0.0036, BRASS2, "z", 50, 8, mat=METAL); b.add(lathe([(0, 0.1195), (0.027 * k + 0.004, 0.1195), (0.027 * k + 0.004, 0.123), (0.020 * k, 0.129), (0.0135, 0.135), (0.0120, 0.120 + 0.115 * k), (0, 0.120 + 0.115 * k)], 40), BRASS2, None, 9, mat=METAL); r, y0 = 0.048 * k, 0.12 + 0.17 * k; t = np.linspace(math.pi, TAU, 40); path = np.concatenate([[[-r, 0.12 + 0.46 * k - (0.29 * k) * q, 0] for q in np.linspace(0, 1, 14)[:-1]], np.stack([r * np.cos(t), y0 + r * np.sin(t), 0 * t], 1), [[r, y0 + 0.29 * k * q, 0] for q in np.linspace(0, 1, 14)[1:]]])
    n = len(path); way = np.gradient(path, axis=0); way /= np.linalg.norm(way, axis=1)[:, None]; side = np.stack([way[:, 1], -way[:, 0], 0 * way[:, 0]], 1); h, e = 0.0095, 0.0078; sq = [(-1, -0.8), (-0.8, -1), (0.8, -1), (1, -0.8), (1, 0.8), (0.8, 1), (-0.8, 1), (-1, 0.8)]; P = np.concatenate([path + side * (a * h) + V([0, 0, c * h]) for a, c in sq]); F = [v for j in range(n - 1) for g in range(8) for v in ((g * n + j, ((g + 1) % 8) * n + j, g * n + j + 1), (((g + 1) % 8) * n + j, ((g + 1) % 8) * n + j + 1, g * n + j + 1))] + [(0, g * n, (g + 1) * n) for g in range(1, 7)] + [(n - 1, (g + 1) * n + n - 1, g * n + n - 1) for g in range(1, 7)]; F = V(F); E = P[F]; cen = np.concatenate([path] * 8)[F].mean(1); g = np.einsum("ij,ij->", np.cross(E[:, 1] - E[:, 0], E[:, 2] - E[:, 0]), E.mean(1) - cen); m = Mesh(P, F if g > 0 else F[:, ::-1]); flat = Mesh(m.p[m.f].reshape(-1, 3), np.arange(len(m.f) * 3).reshape(-1, 3)); b.add(flat, steel_, None, 9, mat=METAL)


def lookout(b, i):
    wood_ = paint("#7a4e2a"); a0 = 1.15; b.turn((0, 0.440, 0), (0, 0.500, 0), [(0, 0), (0.034, 0), (0.038, 0.1), (0.038, 0.5), (0.024, 0.6), (0.020, 1), (0, 1)], BRASS2, 36, mat=METAL)
    for c, s, a in around(3, 0.2):
        hi, lo = V([c * 0.030, 0.452, s * 0.030]), V([c * 0.200, 0.018, s * 0.200]); side = V([-s, 0, c]); slat(b, hi, lo * 0.55 + hi * 0.45, 0.030, 0.020, lambda p, n: wood_ * (0.8 + 0.4 * np.clip(fbm(p * [60, 6, 60], 3, 3) + 0.4, 0, 1))[:, None], tuple(side), mat=UPRIGHT); slat(b, lo * 0.42 + hi * 0.58, lo, 0.022, 0.015, lambda p, n: wood_ * 0.85 * (0.8 + 0.4 * np.clip(fbm(p * [60, 6, 60], 3, 3) + 0.4, 0, 1))[:, None], tuple(side), mat=UPRIGHT); q = lo * 0.50 + hi * 0.50; b.turn(q - side * 0.016, q + side * 0.026, [(0, 0), (0.014, 0), (0.014, 0.72), (0.0085, 0.75), (0.0085, 1), (0, 1)], BRASS2, 18, mat=METAL); b.turn(lo + [0, 0.012, 0], lo - [0, 0.030, 0], [(0, 0), (0.012, 0), (0.012, 0.4), (0.002, 1), (0, 1)], BRASS2, 14, mat=METAL); b.rod(lo * 0.42 + hi * 0.58, (0, 0.300, 0), 0.0030, BRASS2, 8, mat=METAL)
    way = V([0, math.cos(a0), math.sin(a0)]); o = V([0, 0.52, 0.02]); P = lambda t: o + way * t; b.turn(P(-0.135), P(0.335), [(0, 0), (0.026, 0), (0.030, 0.015), (0.030, 0.045), (0.022, 0.06), (0.022, 0.12), (0.0345, 0.125), (0.0345, 0.145), (0.0325, 0.150), (0.0325, 0.420), (0.0375, 0.425), (0.0375, 0.450), (0, 0.45)], BRASS2, 52, mat=METAL); b.turn(P(0.074), P(0.262), [(0, 0), (0.0410, 0), (0.0430, 0.03), (0.0430, 0.97), (0.0410, 1), (0, 1)], lambda p, n: paint("#4a2c18") * (0.75 + 0.5 * np.clip(fbm(p * 60, 4, 3) + 0.4, 0, 1))[:, None], 52, mat=CLAY)
    for t0, t1, r in ((0.066, 0.078, 0.0475), (0.256, 0.272, 0.0475)): b.turn(P(t0), P(t1), [(0, 0), (r - 0.003, 0), (r, 0.25), (r, 0.75), (r - 0.003, 1), (0, 1)], BRASS2, 52, mat=METAL)
    b.turn(P(0.270), P(0.302), [(0.0405, 0), (0.0440, 0.0), (0.0440, 0.75), (0.0475, 0.80), (0.0475, 1.0), (0.0420, 1.0), (0.0405, 0.4)], BRASS2, 52, mat=METAL); [b.turn(P(0.168) + [s * 0.040, 0, 0], P(0.168) + [s * 0.053, 0, 0], [(0, 0), (0.010, 0), (0.010, 1), (0, 1)], BRASS2, 16, mat=METAL) for s in (-1, 1)]; b.add(hose([(-0.030, 0.470, 0.0), (-0.052, 0.500, 0.030), (-0.050, 0.555, 0.110), tuple(P(0.168) - [0.048, 0, 0])], 0.0068, 24, 0, 10), BRASS2, None, 9, mat=METAL); b.add(hose([(0.030, 0.470, 0.0), (0.052, 0.500, 0.030), (0.050, 0.555, 0.110), tuple(P(0.168) + [0.048, 0, 0])], 0.0068, 24, 0, 10), BRASS2, None, 9, mat=METAL)


def fast_forward(b, i):
    b.add(lathe([(0, 0.010), (0.145, 0.010), (0.152, 0.018), (0.150, 0.032), (0.120, 0.048), (0.100, 0.062), (0.060, 0.072), (0.040, 0.090), (0, 0.090)], 80), DARK2, None, 0.02, 0.0010); b.add(lathe([(0, 0.085), (0.030, 0.085), (0.034, 0.095), (0.026, 0.110), (0.022, 0.150), (0.024, 0.300), (0.033, 0.310), (0.033, 0.325), (0.024, 0.335), (0.021, 0.480), (0.030, 0.500), (0.040, 0.515), (0.034, 0.530), (0, 0.530)], 48), BRASS2, None, 9, mat=METAL); [bolt(b, (c * 0.122, 0.046, s * 0.122), (0, 1, 0), 0.0080) for c, s, a in around(5)]
    b.move = lambda p: np.asarray(p) + [0, 0.66, 0]; b.add(lathe([(0, -0.046), (0.070, -0.044), (0.115, -0.034), (0.133, -0.018), (0.137, 0.0), (0.137, 0.022), (0.142, 0.028), (0.142, 0.040), (0.134, 0.050), (0.122, 0.052), (0.117, 0.046), (0.116, 0.037), (0, 0.037)], 110, (0, 0, 0), "z"), BRASS2, None, 9, mat=METAL); face = lambda p, n: paint("#e6dcbc") * (0.70 + 0.40 * np.clip(fbm(p * 25, 4, 3) + 0.5, 0, 1))[:, None] * (1 - 0.45 * smooth(np.hypot(p[:, 0], p[:, 1]), 0.085, 0.118))[:, None]; b.add(lathe([(0, 0.0385), (0.1165, 0.0385), (0.1165, 0.0370), (0, 0.0370)], 90, (0, 0, 0), "z"), face, None, 0.01, mat=CLAY)
    def hand(a, long, wide, z, tone, tail=0.018): c, s = math.sin(a), math.cos(a); q = V([(-tail, -wide * 0.7), (-tail, wide * 0.7), (long * 0.72, wide), (long * 0.78, wide * 2.0), (long, 0), (long * 0.78, -wide * 2.0), (long * 0.72, -wide)]); P = np.concatenate([np.stack([q[:, 0] * c + q[:, 1] * s, q[:, 0] * s - q[:, 1] * c, np.full(7, zz)], 1) for zz in (z, z + 0.0018)]); F = V([(7, 7 + k, 8 + k) for k in range(1, 6)] + [v for k in range(7) for v in ((k, (k + 1) % 7, 7 + k), ((k + 1) % 7, 7 + (k + 1) % 7, 7 + k))]); E = P[F]; o_ = P.mean(0); g = np.einsum("ij,ij->i", np.cross(E[:, 1] - E[:, 0], E[:, 2] - E[:, 0]), E.mean(1) - o_) < 0; F[g] = F[g][:, ::-1]; b.add(Mesh(P, F), tone, None, 9, mat=SMOOTH)
    ink = V([0.010, 0.011, 0.013]); hand(0.42, 0.066, 0.0036, 0.0405, ink); hand(-1.15, 0.092, 0.0028, 0.0425, ink); hand(2.6, 0.096, 0.0010, 0.0445, paint("#a02a1c"), 0.030); b.add(lathe([(0, 0.0385), (0.0075, 0.0385), (0.0075, 0.0475), (0.0050, 0.0495), (0, 0.0495)], 24, (0, 0, 0), "z"), BRASS2, None, 9, mat=METAL)
    for q in range(60):
        a = q * TAU / 60; c, s = math.cos(a), math.sin(a); long, wide = (0.0125, 0.0026) if q % 15 == 0 else (0.0100, 0.0016) if q % 5 == 0 else (0.0038, 0.0005); r = 0.1065; P = V([[c * (r + x) - s * y_, s * (r + x) + c * y_, 0.0389] for x, y_ in ((-long, -wide), (0, -wide), (0, wide), (-long, wide))]); b.add(Mesh(P, V([(0, 1, 2), (0, 2, 3)])), ink, None, 9, mat=CLAY)
    [b.turn((c * 0.1295, s * 0.1295, 0.050), (c * 0.1295, s * 0.1295, 0.056), [(0, 0), (0.0058, 0), (0.0045, 1), (0, 1)], IRON2, 10, mat=METAL) for c, s, a in around(8, 0.39)]; b.add(tube(V([[0.020 * math.cos(t), 0.156 + 0.020 * math.sin(t), 0.0] for t in np.linspace(0, TAU, 36)]), np.full(36, 0.0042), 8, cap=False), BRASS2, None, 9, mat=METAL); b.move = None


def fleet(b, i):
    grey = PAINT("#5f7078", 0.6); m = lathe([(0, 0.018), (0.318, 0.018), (0.330, 0.026), (0.330, 0.054), (0.300, 0.070), (0.268, 0.071), (0.264, 0.066), (0.240, 0.066), (0.236, 0.072), (0, 0.072)], 96); a = np.arctan2(m.p[:, 2], m.p[:, 0]); far = np.hypot(m.p[:, 0], m.p[:, 2]); k = np.cos(math.pi / 8) / np.cos((a + math.pi / 8) % (math.pi / 4) - math.pi / 8); f_ = 1 + (k * 1.04 - 1) * smooth(far, 0.27, 0.30); m.p[:, 0] *= f_; m.p[:, 2] *= f_; b.add(m, DARK2, None, 0.016, 0.0012)
    b.add(lathe([(0, 0.0705), (0.222, 0.0705), (0.226, 0.074), (0.226, 0.079), (0.222, 0.081), (0, 0.081)], 96), grey, None, 0.016, 0.0010)
    for x in np.arange(-6, 7) * 0.030: h = math.sqrt(max(0.205 ** 2 - x * x, 0)); h > 0.03 and b.add(block((x, 0.0820, 0), (0.0045, 0.0016, h), 0.001), grey, None, 0.05)
    for s in (-1, 1): b.add(block((s * 0.16, 0.092, 0), (0.0245, 0.0110, 0.152), 0.006), ORANGE2, None, 0.02, 0.0008); b.add(block((s * 0.16, 0.1055, 0), (0.0195, 0.0045, 0.142), 0.004), RUBBER, None, 9, mat=CLAY); [b.add(block((s * 0.16, 0.1105, z), (0.0195, 0.0022, 0.0040), 0.001), RUBBER, None, 9, mat=CLAY) for z in np.linspace(-0.13, 0.13, 15)]; [bolt(b, (s * 0.196, 0.081, z), (0, 1, 0), 0.0070) for z in (-0.09, 0.09)]
    [bolt(b, (c * 0.298, 0.070, s * 0.298), (0, 1, 0), 0.0100) for c, s, a_ in around(8, 0.39)]; b.turn((-0.27, 0.060, 0), (-0.27, 0.095, 0), [(0, 0), (0.046, 0), (0.046, 0.35), (0.032, 0.6), (0.030, 1), (0, 1)], IRON2, 36); b.rod((-0.27, 0.080, 0), (-0.27, 0.345, 0), 0.0225, grey, 32); [b.turn((-0.27, y, 0), (-0.27, y + 0.012, 0), [(0, 0), (0.0265, 0), (0.0265, 1), (0, 1)], IRON2, 32) for y in (0.150, 0.310)]
    b.turn((-0.27, 0.36, -0.040), (-0.27, 0.36, 0.040), [(0, 0), (0.026, 0), (0.034, 0.1), (0.034, 0.9), (0.026, 1), (0, 1)], DARK2, 36); [b.turn((-0.27, 0.36, z), (-0.27, 0.36, z * 1.25), [(0, 0), (0.011, 0), (0.011, 1), (0, 1)], BRASS2, 6, mat=METAL) for z in (-0.040, 0.040)]; b.rod((-0.245, 0.369, 0), (-0.100, 0.420, 0), 0.0150, grey, 24); b.turn((-0.200, 0.300, 0), (-0.165, 0.390, 0), [(0, 0), (0.0095, 0), (0.0095, 0.55), (0.0055, 0.58), (0.0055, 1), (0, 1)], IRON2, 16, mat=METAL); b.rod((-0.262, 0.250, 0), (-0.200, 0.300, 0), 0.0070, IRON2, 12)
    b.turn((-0.09, 0.432, 0), (-0.09, 0.366, 0), [(0, 0), (0.016, 0), (0.019, 0.1), (0.019, 0.45), (0.031, 0.62), (0.034, 0.9), (0.030, 1.0), (0.022, 0.96), (0, 0.9)], BRASS2, 40, mat=METAL); [b.turn((-0.09 + c * 0.012, 0.372, s * 0.012), (-0.09 + c * 0.012, 0.356, s * 0.012), [(0, 0), (0.0030, 0), (0.0024, 1), (0, 1)], BRASS2, 10, mat=METAL) for c, s, a_ in around(4, 0.785)]; edge(b, [(-0.27, 0.120, -0.024), (-0.300, 0.200, -0.045), (-0.295, 0.350, -0.055), (-0.230, 0.420, -0.045), (-0.150, 0.465, -0.022), (-0.095, 0.455, 0.0), (-0.09, 0.430, 0.0)], 0.0078, RUBBER, mat=CLAY)
    b.add(block((-0.27 + 0.0, 0.24, 0.0225), (0.018 + 0.011 * i, 0.034, 0.0030), 0.002), DARK2, None, 9)


NAMES = ["drive", "speed", "size", "growth", "cooling", "beacons", "sonar", "tuner", "lookout", "fast_forward", "fleet"]
COUNT = dict(drive=1, speed=3, size=6, growth=3, cooling=3, beacons=4, sonar=4, tuner=2, lookout=1, fast_forward=1, fleet=6)
ORDER = {"speed": lambda i: i * 3}; LIFT = {"beacons": lambda i: 0.10 + i * 0.27, "sonar": lambda i: 0.40}; TURN = {"fast_forward": -0.25}
MOST = dict(drive=22000, speed=12000, size=13000, growth=14000, cooling=16000, beacons=11000, sonar=9000, tuner=9000, lookout=22000, fast_forward=22000, fleet=11000)
out, sheets = [], []; whole = dict(np.load(f"{d.TARGET}/{s_.STEEL}.npz")); clear = dict(np.load(f"{d.TARGET}/{s_.GLASS}.npz")); source = dict(np.load(f"{d.SOURCE}/{s_.STEEL}.npz"))
for q, name in enumerate(NAMES):
    slot = 12 + q
    for i in range(COUNT[name]):
        order = ORDER.get(name, lambda i: i)(i); b = Store(); globals()[name](b, i); hit = (np.round(source["a_aHave"][:, 0]) == slot) & (np.abs(source["a_aHave"][:, 1] - order) < 0.2); same = np.round(source["a_aRoot"][hit], 3)
        if name == "drive": near = np.abs(same[:, 2] + 4.42) < 0.01; same = same[near]   # das Kabel gehört zum selben Platz
        root = same[0]; push = source["a_aPush"][hit][0 if name != "drive" else np.flatnonzero(near)[0]]; place = root - [0, LIFT.get(name, lambda i: 0.0)(i), 0]
        s_.assemble(b, slot, TURN.get(name, 0.0), place, root, push, order, MOST[name], out, sheets, 0.0, name)
cable = lambda m: (np.round(m["a_aHave"][:, 0]) == 12) & (np.abs(m["a_aRoot"][:, 2] + 4.4) < 0.01); C = cable(whole); s_.finish(s_.STEEL, s_.keep(whole, None, lambda idx: (np.round(whole["a_aHave"][idx, 0]) < 12) | C[idx]), out); s_.finish(s_.GLASS, s_.keep(clear, None, lambda idx: np.round(clear["a_aHave"][idx, 0]) < 12), sheets)
