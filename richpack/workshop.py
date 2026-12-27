"""Der Hof der Meridian für die Stufe „Ultra Ultra“: Werkbank mit Werkzeug, Regal mit Blechkästen, Zeichentafel auf der Staffelei, Container.
blender -b -P richpack/workshop.py -- FORMEN ZIEL [bench shelf board container]     Maße wie workbench(), shelf(), drawingBoard() und cargo() in web/js/meridian.js"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import diver as d
from diver import COAL, STEEL, TAU, Build, block, curve, hose, lathe, paint, tri  # noqa: E402
from forms import Mesh, fbm, join, normals, shade, tube  # noqa: E402

WOOD, IRON, BLACK, PAPER, BRASS_, RED = map(paint, ("#8a6d4e", "#4a555b", "#23292c", "#d9d0b6", "#b08a48", "#a8402c"))
X, Y, Z = 0.25, 0.5, 0.75   # in welche Richtung die Fasern des Holzes laufen, steht in „scaly“ und kommt im Spiel als vWear.z an
rnd = np.random.default_rng(7)


def split(p, c, f, most):
    """Teilt lange Kanten, damit Schatten und Beulen genug Ecken haben"""
    q = np.concatenate([p, c], 1)
    for _ in range(9):
        e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1); u, back = np.unique(e, axis=0, return_inverse=True); back = back.reshape(-1); long = np.linalg.norm(q[u[:, 0], :3] - q[u[:, 1], :3], axis=1) > most
        if not long.any(): break
        mid = np.full(len(u), -1); mid[long] = len(q) + np.arange(long.sum()); q = np.concatenate([q, (q[u[long, 0]] + q[u[long, 1]]) / 2]); n = len(f); m = np.stack([mid[back[:n]], mid[back[n:2 * n]], mid[back[2 * n:]]], 1); cut = (m >= 0).sum(1); out = [f[cut == 0]]
        s = cut == 3; a, b, g = f[s].T; x, y, z = m[s].T; out += [np.stack(t, 1) for t in ((a, x, z), (x, b, y), (z, y, g), (x, y, z))]
        for k in range(3):
            g, h = np.roll(f, -k, 1), np.roll(m, -k, 1); s = (cut == 1) & (h[:, 0] >= 0); a, b, w = g[s].T; x = h[s, 0]; out += [np.stack(t, 1) for t in ((a, x, w), (x, b, w))]
            s = (cut == 2) & (h[:, 2] < 0); a, b, w = g[s].T; x, y = h[s, 0], h[s, 1]; out += [np.stack(t, 1) for t in ((x, b, y), (a, x, y), (a, y, w))]
        f = np.concatenate(out)
    return q[:, :3], q[:, 3:], f


def thin(q, f, most):
    """Nimmt Dreiecke weg, wo die Form ohnehin glatt ist. Farbe, Schatten und Fasern wandern mit"""
    import bpy
    if len(f) <= most: return q, f
    m = bpy.data.meshes.new("m"); m.from_pydata(q[:, :3].tolist(), [], f.tolist()); m.update(); extra = q.shape[1] - 3
    for k in range(extra): m.attributes.new(f"v{k}", "FLOAT", "POINT").data.foreach_set("value", q[:, 3 + k].astype(np.float32))
    o = bpy.data.objects.new("o", m); bpy.context.collection.objects.link(o); s = o.modifiers.new("d", "DECIMATE"); s.ratio = most / len(f); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); r = e.to_mesh(); r.calc_loop_triangles(); n = len(r.vertices)
    out = np.empty((n, q.shape[1])); line = np.empty(n * 3, np.float32); r.vertices.foreach_get("co", line); out[:, :3] = line.reshape(-1, 3)
    for k in range(extra): line = np.empty(n, np.float32); r.attributes[f"v{k}"].data.foreach_get("value", line); out[:, 3 + k] = line
    t = np.empty(len(r.loop_triangles) * 3, np.int32); r.loop_triangles.foreach_get("vertices", t); e.to_mesh_clear(); bpy.data.objects.remove(o); return out, t.reshape(-1, 3)


class Yard(Build):
    """Wie Build, aber jedes Teil kennt auch seine Fasern (grain) und darf Beulen haben (dent, in Metern)"""
    def __init__(self): super().__init__(); self.done = []

    def put(self, mesh, color, grain=0.0, dent=0.0, most=0.045, rough=5.0):
        m = tri(mesh) if not isinstance(mesh.f, np.ndarray) else mesh; f = np.asarray(m.f, int); c = np.asarray(color, float); c = np.broadcast_to(c, (len(m.p), 3)) if c.ndim == 1 else c; p, c, f = split(m.p, np.array(c), f, most)
        if dent: n = normals(Mesh(p, f)); seed = int(rnd.integers(1, 999)); p = p + n * (fbm(p * rough + seed, 3, seed)[:, None] * dent * 2)
        self.done.append((p, c * (0.88 + 0.24 * rnd.random()), f, np.full(len(p), grain))); return p

    def store(self, name, most, reach=0.14):
        n, F = 0, []
        for p, _, f, _ in self.done: F.append(f + n); n += len(p)
        m = Mesh(np.concatenate([q[0] for q in self.done]), np.concatenate(F).astype(np.uint32)); ao = shade(m, reach=reach, floor=False, samples=64)
        q, f = thin(np.concatenate([m.p, np.concatenate([q[1] for q in self.done]), ao[:, None], np.concatenate([q[3] for q in self.done])[:, None]], 1), m.f.astype(int), most); m = Mesh(q[:, :3], f.astype(np.uint32)); n = len(q)
        np.savez(f"{d.TARGET}/yard-{name}.npz", p=m.p, n=normals(m), f=m.f, ao=q[:, 6].astype(np.float32), worn=np.zeros(n, np.float32), scaly=(np.round(q[:, 7] * 4) / 4).astype(np.float32), a_color=np.clip(q[:, 3:6], 0, None).astype(np.float32))
        print("NEU", name, len(m.f), "Dreiecke", np.round(m.p.min(0), 3), np.round(m.p.max(0), 3), flush=True)


def turned(m, angle, axis, at=(0, 0, 0)):
    c, s = math.cos(angle), math.sin(angle); r = {"x": [[1, 0, 0], [0, c, -s], [0, s, c]], "y": [[c, 0, s], [0, 1, 0], [-s, 0, c]], "z": [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[axis]; m.p = m.p @ np.array(r).T + np.asarray(at, float); return m


def bolt(b, at, axis="y", r=0.011, way=1):
    """Sechskantschraube mit Scheibe"""
    s = way; b.put(lathe([(0, 0), (r * 1.55, 0), (r * 1.55, s * 0.0022), (r * 1.3, s * 0.0030), (0, s * 0.0030)], 24, at, axis), STEEL * 0.7); b.put(lathe([(0, s * 0.002), (r, s * 0.002), (r, s * 0.0085), (r * 0.86, s * 0.0100), (0, s * 0.0100)], 6, at, axis), STEEL * 0.55)


def rod(b, a, c, r, color, sides=16, n=3): b.put(hose([a, tuple((np.array(a) + np.array(c)) / 2), c], r, n * 2 + 1, 0, sides), color)


def planks(b, y, half_x, zs, wide, thick, seed):
    """Bohlen nebeneinander, jede etwas anders lang und verzogen"""
    g = np.random.default_rng(seed)
    for z in zs: long = half_x - g.uniform(0, 0.012); b.put(block((g.uniform(-0.006, 0.006), y + g.uniform(-0.002, 0.002), z), (long, thick, wide), 0.005, (g.uniform(-0.012, 0.012), g.uniform(-0.004, 0.004), g.uniform(-0.002, 0.002))), WOOD * g.uniform(0.75, 1.15), X, 0.0016, 0.035)


def hammer(b, x, y, z):
    b.put(hose([(x, y + 0.010, z), (x + 0.002, y - 0.08, z + 0.002), (x, y - 0.16, z), (x, y - 0.235, z)], 0.0115, 30, 0, 14), WOOD * 1.1, Y); b.put(lathe([(0, -0.052), (0.0175, -0.052), (0.0190, -0.048), (0.0190, -0.034), (0.0130, -0.028), (0.0150, -0.014), (0.0165, 0.014), (0.0120, 0.024)], 24, (x, y, z), "x"), STEEL * 0.8)
    b.put(block((x + 0.045, y - 0.002, z), (0.026, 0.010, 0.013), 0.003, (0, 0, -0.18)), STEEL * 0.8); b.put(block((x + 0.075, y - 0.009, z), (0.012, 0.0045, 0.014), 0.002, (0, 0, -0.35)), STEEL * 0.8)


def spanner(b, x, y, z, long, turn=0.0):
    parts = []
    for s in (1, -1):
        a = np.linspace(0.62, TAU - 0.62, 26); r = 0.021 if s > 0 else 0.018; out = np.stack([np.cos(a) * r, np.sin(a) * r * 1.05], 1); inn = np.stack([np.where(np.abs(np.sin(a)) * r * 0.55 < 0.0085, np.cos(a) * r * 0.42, np.cos(a) * r * 0.55), np.clip(np.sin(a) * r * 0.62, -0.0095, 0.0095)], 1); ring = np.concatenate([out, inn[::-1]]); ring = ring @ np.array([[0, s], [-s, 0]]) + [0, s * (long / 2)]; n = len(out)
        q = np.concatenate([np.concatenate([ring, np.full((len(ring), 1), h)], 1) for h in (-0.0035, 0.0035)]); k = len(ring); f = []
        for i in range(n - 1): j = k - 1 - i; f += [(i, i + 1, j - 1, j)[::-1], (i + k, i + 1 + k, j - 1 + k, j + k), (i, i + k, i + 1 + k, i + 1)[::-1], (j, j - 1, j - 1 + k, j + k)[::-1]]
        f += [(0, k - 1, 2 * k - 1, k)[::-1], (n - 1, n - 1 + k, n + k, n)[::-1]]; parts.append(Mesh(q, f))
    parts.append(block((0, 0, 0), (0.0085, long / 2 - 0.012, 0.0028), 0.0016)); m = turned(join([tri(q) for q in parts]), turn, "z", (x, y, z)); b.put(m, STEEL * 0.75)


def pliers(b, x, y, z):
    for s in (-1, 1):
        b.put(hose([(x + s * 0.004, y, z + s * 0.002), (x + s * 0.013, y - 0.045, z + s * 0.002), (x + s * 0.021, y - 0.10, z), (x + s * 0.017, y - 0.155, z)], 0.0072, 30, 0, 12), RED * 0.8); b.put(block((x + s * 0.0045, y + 0.030, z), (0.0040, 0.030, 0.006), 0.002, (0, 0, s * 0.05)), STEEL * 0.6)
    b.put(lathe([(0, -0.009), (0.013, -0.009), (0.013, 0.009), (0, 0.009)], 24, (x, y, z), "z"), STEEL * 0.55)


def screwdriver(b, x, y, z, long, color):
    b.put(lathe([(0, 0.004), (0.010, 0.0), (0.0145, -0.010), (0.0145, -0.060), (0.0100, -0.074), (0.0120, -0.086), (0, -0.090)], 40, (x, y, z), "y", lambda a, h: 1 - 0.10 * (np.abs(np.sin(a * 3)) ** 6) * (1 if -0.065 < h < -0.008 else 0)), color); b.put(lathe([(0, -0.086), (0.0036, -0.086), (0.0036, -long), (0, -long)], 12, (x, y, z)), STEEL); b.put(block((x, y - long, z), (0.0050, 0.007, 0.0010), 0.0006), STEEL)


def saw(b, x, y, z):
    n = 56; top = np.stack([np.linspace(0, 0.40, n), np.full(n, 0.0)], 1); low = np.stack([np.linspace(0, 0.40, n), -0.105 + 0.065 * np.linspace(0, 1, n) - 0.0065 * (np.arange(n) % 2)], 1); ring = np.concatenate([top, low[::-1]]); k = len(ring); q = np.concatenate([np.concatenate([ring, np.full((k, 1), h)], 1) for h in (-0.0007, 0.0007)]); f = []
    for i in range(n - 1): j = k - 1 - i; f += [(i, i + 1, j - 1, j), (i + k, j + k, j - 1 + k, i + 1 + k), (i, i + k, i + 1 + k, i + 1), (j, j - 1, j - 1 + k, j + k)]
    b.put(turned(Mesh(q, f), -1.45, "z", (x, y - 0.06, z)), STEEL * 0.8); g = [(0.012, 0.0), (0.055, 0.004), (0.060, -0.045), (0.046, -0.098), (0.004, -0.105), (-0.012, -0.055)]; b.put(turned(hose([(-u, v, 0) for u, v in g + g[:1]], 0.0095, 70, 0, 12), -1.45, "z", (x, y - 0.06, z)), WOOD * 1.1, Y)


def make_bench():
    """Werkbank aus alten Bohlen auf Winkelstahl, mit Schraubstock, Werkzeugwand und Werkzeugkasten"""
    b = Yard(); planks(b, 0.632, 0.752, (-0.232, -0.077, 0.078, 0.233), 0.0745, 0.023, 3); planks(b, 0.205, 0.69, (-0.165, 0.0, 0.165), 0.076, 0.014, 5)
    for x in (-0.68, 0.68):
        for z in (-0.25, 0.25):   # Beine aus Winkelstahl
            sx, sz = (-1 if x > 0 else 1), (-1 if z > 0 else 1); b.put(block((x, 0.295, z - sz * 0.032), (0.035, 0.314, 0.0035), 0.0018), IRON, 0, 0.0008); b.put(block((x - sx * 0.032, 0.295, z), (0.0035, 0.314, 0.035), 0.0018), IRON, 0, 0.0008); b.put(block((x, -0.012, z), (0.060, 0.006, 0.060), 0.002), IRON * 0.8)
            bolt(b, (x, 0.585, z - sz * 0.0365), "z", 0.009, -sz); bolt(b, (x, 0.175, z - sz * 0.0365), "z", 0.009, -sz)
        b.put(block((x, 0.596, 0), (0.028, 0.0035, 0.250), 0.0015), IRON); b.put(block((x, 0.186, 0), (0.028, 0.0035, 0.250), 0.0015), IRON)
    for z in (-0.255, 0.255): b.put(block((0, 0.590, z), (0.655, 0.024, 0.004), 0.0015), IRON, 0, 0.001)
    rod(b, (-0.66, 0.20, -0.287), (0.66, 0.575, -0.287), 0.008, IRON); rod(b, (0.66, 0.20, -0.297), (-0.66, 0.575, -0.297), 0.008, IRON)
    # Rückwand: Lochblech im Rahmen. Die Löcher sind kleine dunkle Näpfe
    wall = paint("#56676b"); b.put(block((0, 0.98, -0.302), (0.735, 0.285, 0.0025), 0.001), wall, 0, 0.004, 0.04, 2.5)
    for y in (0.693, 1.268): b.put(block((0, y, -0.300), (0.752, 0.014, 0.013), 0.003), IRON, 0, 0.001)
    for x in (-0.742, 0.742): b.put(block((x, 0.98, -0.300), (0.014, 0.290, 0.013), 0.003), IRON, 0, 0.001)
    rows = [(x, y) for x in np.arange(-0.69, 0.70, 0.046) for y in np.arange(0.74, 1.24, 0.046)]; hole = lathe([(0, -0.0012), (0.0042, -0.0012), (0.0050, 0.0012), (0.0060, 0.0016)], 10, (0, 0, 0), "z"); hole = tri(hole); b.put(join([Mesh(hole.p + [x, y, -0.2990], hole.f) for x, y in rows]), BLACK * 0.5, 0, 0, 1)
    for x in (-0.60, -0.45, -0.30, -0.14, 0.02, 0.10, 0.30, 0.44, 0.60): b.put(hose([(x, 1.205, -0.300), (x, 1.203, -0.280), (x, 1.206, -0.262), (x, 1.216, -0.258)], 0.0030, 14, 0, 8), STEEL * 0.8)
    z = -0.272; hammer(b, -0.60, 1.195, z); spanner(b, -0.45, 1.115, z, 0.19, 0.05); spanner(b, -0.375, 1.095, z, 0.24, -0.04); spanner(b, -0.30, 1.13, z, 0.16, 0.02); pliers(b, -0.14, 1.17, z); screwdriver(b, 0.02, 1.225, z, 0.21, RED); screwdriver(b, 0.10, 1.225, z, 0.17, paint("#b98a2e")); saw(b, 0.27, 1.27, z)
    for k in range(16): a = k / 16 * TAU
    b.put(hose([(0.56 + math.cos(a) * r, 1.115 + math.sin(a) * r * 1.15, z + 0.002 * i) for i, (a, r) in enumerate((t, 0.080 + 0.012 * math.sin(t * 0.43)) for t in np.linspace(1.57, 1.57 + TAU * 4, 60))], 0.0068, 420, 0, 10), paint("#8d8468"))   # ein Ring Tau
    # Schraubstock vorn auf der Platte
    v = np.array([0.40, 0.655, 0.175]); blue = paint("#2f5a78") * 0.8
    b.put(block(v + [0, 0.010, 0], (0.060, 0.010, 0.060), 0.004), blue); b.put(lathe([(0, 0.018), (0.046, 0.018), (0.040, 0.030), (0.030, 0.045), (0.036, 0.058), (0, 0.060)], 40, v), blue); b.put(block(v + [0, 0.085, -0.010], (0.034, 0.030, 0.060), 0.010), blue, 0, 0.001); b.put(block(v + [0, 0.112, 0.030], (0.052, 0.024, 0.014), 0.005), blue); b.put(block(v + [0, 0.114, 0.0485], (0.052, 0.020, 0.0045), 0.001), STEEL)
    b.put(block(v + [0, 0.114, 0.0775], (0.052, 0.020, 0.0045), 0.001), STEEL); b.put(block(v + [0, 0.108, 0.096], (0.052, 0.028, 0.014), 0.006), blue); b.put(block(v + [0, 0.080, 0.045], (0.019, 0.015, 0.070), 0.004), STEEL * 0.7); b.put(lathe([(0, 0.105), (0.0105, 0.105), (0.0105, 0.150), (0.0175, 0.152), (0.0175, 0.176), (0, 0.178)], 24, v + [0, 0.080, 0], "z"), STEEL * 0.8); rod(b, tuple(v + [-0.082, 0.103, 0.165]), tuple(v + [0.072, 0.057, 0.165]), 0.0052, STEEL)
    for s in ((-0.082, 0.103), (0.072, 0.057)): b.put(lathe([(0, -0.009), (0.0085, -0.005), (0.0085, 0.005), (0, 0.009)], 16, v + [s[0], s[1], 0.165], "x"), STEEL)
    for q in ((-0.045, -0.045), (0.045, -0.045), (-0.045, 0.045), (0.045, 0.045)): bolt(b, tuple(v + [q[0], 0.020, q[1]]), "y", 0.008)
    # Werkzeugkasten, der Deckel steht halb offen
    k = np.array([-0.50, 0.655, 0.045]); steel = paint("#3f7f96") * 0.9
    for at, half in (((0, 0.004, 0), (0.105, 0.003, 0.080)), ((0, 0.055, 0.080), (0.105, 0.054, 0.0022)), ((0, 0.055, -0.080), (0.105, 0.054, 0.0022)), ((-0.105, 0.055, 0), (0.0022, 0.054, 0.080)), ((0.105, 0.055, 0), (0.0022, 0.054, 0.080))): b.put(block(k + at, half, 0.0012), steel, 0, 0.0014, 0.03, 9)
    b.put(turned(join([tri(block((0, 0.004, 0.080), (0.107, 0.003, 0.082), 0.0015)), tri(block((0, -0.008, 0.161), (0.107, 0.014, 0.002), 0.001)), tri(block((-0.106, -0.008, 0.080), (0.002, 0.014, 0.080), 0.001)), tri(block((0.106, -0.008, 0.080), (0.002, 0.014, 0.080), 0.001))]), -0.95, "x", k + [0, 0.112, -0.082]), steel, 0, 0.001, 0.03)
    for i in range(5): q = k + [-0.07 + 0.035 * i, 0.075 + 0.02 * (i % 2), -0.03 + 0.024 * (i % 3)]; rod(b, tuple(q + [-0.04, -0.03, 0.02]), tuple(q + [0.045, 0.035, -0.02]), 0.0045 + 0.001 * (i % 2), [STEEL, WOOD, STEEL * 0.6, RED, BRASS_][i])
    # Dose mit Schrauben, Lappen, Feile und ein paar Muttern
    c = np.array([0.02, 0.655, 0.10]); b.put(lathe([(0, 0), (0.043, 0), (0.0445, 0.003), (0.0430, 0.006), (0.0430, 0.082), (0.0445, 0.085), (0.0430, 0.088), (0.0412, 0.086), (0.0412, 0.055), (0, 0.055)], 48, c), paint("#8c8f86"))
    for i in range(26): a, r = i * 2.4, 0.034 * math.sqrt((i + 0.5) / 26); q = c + [math.cos(a) * r, 0.056 + 0.006 * (i % 3), math.sin(a) * r]; b.put(turned(lathe([(0, 0), (0.0062, 0), (0.0062, 0.004), (0.0028, 0.0045), (0.0028, 0.026), (0, 0.027)], 6), 1.0 + 0.7 * math.sin(i * 5.0), "xz"[i % 2], q), [STEEL, BRASS_][i % 4 == 0] * 0.8)
    for x, zz, r in ((0.13, 0.19, 0.012), (0.17, 0.12, 0.010), (0.11, 0.24, 0.009), (-0.20, 0.22, 0.012), (-0.17, 0.25, 0.009)): b.put(lathe([(r * 0.55, 0), (r, 0), (r, r * 0.8), (r * 0.55, r * 0.8), (r * 0.55, 0)], 6, (x, 0.6555, zz)), STEEL * 0.8)
    rod(b, (-0.30, 0.664, 0.20), (-0.08, 0.664, 0.235), 0.0062, STEEL * 0.5); b.put(hose([(-0.42, 0.667, 0.183), (-0.36, 0.670, 0.191), (-0.30, 0.665, 0.20)], 0.011, 24, 0, 14), WOOD, X)
    u, w = np.meshgrid(np.linspace(-1, 1, 46), np.linspace(-1, 1, 40)); u, w = u.ravel(), w.ravel(); q = np.stack([u * 0.085, w * 0.065, u * 0], 1); h = 0.012 * (0.5 + fbm(np.stack([u * 1.7, w * 1.9, u * 0 + 3], 1), 3, 5)) + 0.004 * np.sin(u * 9 + 3 * w); front = np.maximum(0, w - 0.35); p = np.stack([-0.22 + u * 0.085 + 0.02 * w, 0.659 + np.maximum(h, 0.001) - front ** 1.5 * 0.13, 0.27 + np.minimum(w, 0.45) * 0.075], 1); g = [(j * 46 + i, (j + 1) * 46 + i, (j + 1) * 46 + i + 1, j * 46 + i + 1) for j in range(39) for i in range(45)]; g += [t[::-1] for t in g]; b.put(Mesh(np.concatenate([p, p - [0, 0.0012, 0]]), g[:len(g) // 2] + [tuple(i + len(p) for i in t) for t in g[len(g) // 2:]]), paint("#8a4a34"))
    # unten: Rohrstücke, Batterie, Kiste
    for i, (zz, r, l) in enumerate(((-0.17, 0.030, 0.42), (-0.10, 0.030, 0.36), (-0.135, 0.030, 0.40), (-0.04, 0.022, 0.46))): b.put(lathe([(r * 0.82, -l), (r, -l), (r, l), (r * 0.82, l), (r * 0.82, -l)], 36, (0.18, 0.250 + (0.052 if i == 2 else r - 0.030), zz), "x"), [IRON, paint("#a8623c"), STEEL * 0.8, IRON][i])
    for at, half in (((0, 0.05, 0.10), (0.13, 0.045, 0.006)), ((0, 0.05, -0.10), (0.13, 0.045, 0.006)), ((-0.125, 0.05, 0), (0.006, 0.045, 0.098)), ((0.125, 0.05, 0), (0.006, 0.045, 0.098)), ((0, 0.008, 0), (0.125, 0.006, 0.098))): b.put(block(np.array([-0.46, 0.220, 0.0]) + at, half, 0.002), WOOD * 0.9, Z if at[0] else X, 0.001)
    for i in range(9): q = np.array([-0.55 + 0.022 * i, 0.255 + 0.015 * (i % 3), -0.05 + 0.028 * (i % 4)]); b.put(turned(lathe([(0.016, -0.05), (0.022, -0.05), (0.022, 0.05), (0.016, 0.05), (0.016, -0.05)], 20), 0.6 + i, "xyz"[i % 3], q), [IRON, STEEL * 0.7, BRASS_ * 0.8][i % 3])
    b.store("bench", 150000)


def make_shelf():
    """Regal aus gelochtem Winkelstahl mit zwölf Blechkästen: gerollter Rand, Schildhalter, Griffmulde, Beulen. Zwei stehen ein Stück offen"""
    b = Yard(); hole = tri(lathe([(0, -0.0008), (0.0055, -0.0008), (0.0065, 0.0012), (0.0072, 0.0014)], 10, (0, 0, 0), "z"))
    for x in (-0.722, 0.722):
        for z in (-0.212, 0.212):
            sx, sz = -np.sign(x), -np.sign(z); b.put(block((x + sx * 0.006, 0.585, z), (0.024, 0.625, 0.0028), 0.0012), IRON * 0.8, 0, 0.0012, 0.05, 2); b.put(block((x - sx * 0.017, 0.585, z + sz * 0.024), (0.0028, 0.625, 0.024), 0.0012), IRON * 0.8, 0, 0.0012, 0.05, 2)
            if z > 0: b.put(join([Mesh(hole.p + [x + sx * 0.008, y, z + 0.0030], hole.f) for y in np.arange(0.0, 1.20, 0.05)]), BLACK * 0.4, 0, 0, 1)
            b.put(block((x, -0.040, z), (0.045, 0.005, 0.045), 0.002), IRON * 0.7)
        b.put(hose([(x, 0.10, -0.205), (x, 0.60, 0.0), (x, 1.12, 0.205)], 0.006, 12, 0, 10), IRON); b.put(hose([(x, 0.10, 0.205), (x, 0.60, 0.0), (x, 1.12, -0.205)], 0.006, 12, 0, 10), IRON)
    for r in range(4):
        y = 0.06 + r * 0.38; b.put(block((0, y + 0.012, 0), (0.714, 0.0022, 0.222), 0.001), IRON * 0.9, 0, 0.0035, 0.045, 2.2)
        for z in (-0.222, 0.222): b.put(block((0, y - 0.003, z), (0.714, 0.0165, 0.0022), 0.001), IRON * 0.9, 0, 0.0022, 0.045, 3)
        for x in (-0.700, 0.700): bolt(b, (x, y, 0.2245), "z", 0.0085)
    b.put(hose([(-0.70, 0.08, -0.226), (0, 0.61, -0.230), (0.70, 1.15, -0.226)], 0.005, 9, 0, 8), IRON); b.put(hose([(0.70, 0.08, -0.236), (0, 0.61, -0.240), (-0.70, 1.15, -0.236)], 0.005, 9, 0, 8), IRON)
    tones = [paint(c) for c in ("#c0742a", "#44798f", "#a78038", "#5f8450")]
    for r in range(3):
        for i in range(4):
            out = {(2, 1): 0.105, (1, 2): 0.060}.get((r, i), rnd.uniform(-0.006, 0.010)); c = tones[(i + r) % 4] * rnd.uniform(0.80, 1.05); o = np.array([-0.525 + i * 0.35 + rnd.uniform(-0.008, 0.008), 0.0755 + r * 0.38, 0.022 + out]); yaw = rnd.uniform(-0.035, 0.035); ca, sa = math.cos(yaw), math.sin(yaw); turn = np.array([[ca, 0, sa], [0, 1, 0], [-sa, 0, ca]])
            def put(m, color, *more, **named): m.p = m.p @ turn.T + o; b.put(m, color, *more, **named)
            t, w, h, l = 0.0016, 0.152, 0.262, 0.196
            put(block((0, t, 0), (w, t, l), 0.0008), c, 0, 0.002, 0.03, 4)
            for z in (-l, l): put(block((0, h / 2, z), (w, h / 2, t), 0.0008), c, 0, 0.0042, 0.022, 7)
            for x in (-w, w): put(block((x, h / 2, 0), (t, h / 2, l), 0.0008), c, 0, 0.0042, 0.026, 7)
            put(hose([(-w, h, -l), (0, h, -l), (w, h, -l), (w, h, 0), (w, h, l), (0, h, l), (-w, h, l), (-w, h, 0), (-w, h, -l)], 0.0048, 120, 0, 10), c * 0.95)
            for x in (-w, w): put(hose([(x, 0.004, l), (x, h / 2, l + 0.0010), (x, h, l)], 0.0032, 14, 0, 8), c * 0.9)
            for y in (0.055, 0.21): put(block((0, y, l + 0.0025), (w * 0.94, 0.0022, 0.0022), 0.0015), c)   # Sicken im Blech
            # Schildhalter mit vergilbtem Papier
            y, z = 0.172, l + 0.0042; put(block((0, y, z), (0.074, 0.028, 0.0008), 0.0004), PAPER * rnd.uniform(0.6, 0.95), 0, 0, 0.03)
            for q in (-0.031, 0.031): put(block((0, y + q, z + 0.0006), (0.080, 0.0045, 0.0022), 0.001), BRASS_ * 0.7)
            for q in (-0.078, 0.078): put(block((q, y, z + 0.0006), (0.0045, 0.035, 0.0022), 0.001), BRASS_ * 0.7); put(lathe([(0.0036, 0), (0.0030, 0.0022), (0, 0.0030)], 12, (q * 1.0, y - 0.031, z + 0.0026), "z"), BRASS_)
            for k in range(int(rnd.integers(2, 4))): put(block((rnd.uniform(-0.012, 0.004), y + 0.013 - k * 0.0125, z + 0.0010), (rnd.uniform(0.028, 0.052), 0.0014, 0.0002), 0.0001), BLACK, 0, 0, 1)   # eine Handschrift, die keiner mehr lesen kann
            # Griff: halbe Schale
            a, k = np.meshgrid(np.linspace(0, math.pi, 28), np.linspace(0, 1, 10)); a, k = a.ravel(), k.ravel(); p = np.stack([np.cos(a) * 0.046 * (1 - 0.18 * k), 0.118 - np.sin(a) * 0.012 * 0 + 0.018 * (1 - k) - 0.018 * k * 0, l + 0.0032 + np.sin(a) * 0.026 * np.sqrt(np.clip(1 - (1 - k) ** 2 * 0.98, 0, 1))], 1); p[:, 1] -= k * 0.030
            g = [(j * 28 + q, (j + 1) * 28 + q, (j + 1) * 28 + q + 1, j * 28 + q + 1) for j in range(9) for q in range(27)]; put(Mesh(np.concatenate([p, p * [0.94, 1, 1] + [0, -0.0015, -0.0016]]), g + [tuple(x + len(p) for x in q[::-1]) for q in g]), STEEL * 0.55, 0, 0, 1)
            for q in (-0.058, 0.058): put(block((q, 0.121, l + 0.003), (0.013, 0.010, 0.0016), 0.001), STEEL * 0.55); put(lathe([(0.0042, 0), (0.0034, 0.0026), (0, 0.0034)], 12, (q, 0.121, l + 0.0046), "z"), STEEL)
            if out > 0.05 or r == 2:   # was darin liegt, sieht man nur, wo er offen steht oder oben steht
                for k in range(16): q = np.array([rnd.uniform(-0.10, 0.10), h - rnd.uniform(0.035, 0.085), rnd.uniform(-0.13, 0.15)]); m = turned([lathe([(0.012, -0.03), (0.018, -0.03), (0.018, 0.03), (0.012, 0.03), (0.012, -0.03)], 20), lathe([(0, -0.055), (0.010, -0.055), (0.010, 0.055), (0, 0.055)], 14), block((0, 0, 0), (0.040, 0.006, 0.024), 0.002)][k % 3], rnd.uniform(0, 3), "xyz"[k % 3]); m.p = m.p + q; put(m, [STEEL * 0.7, BRASS_ * 0.8, IRON, paint("#a8623c")][int(rnd.integers(4))])
                put(block((0, h - 0.095, 0), (w * 0.97, 0.004, l * 0.97), 0.001), BLACK)
    b.store("shelf", 200000)


def make_board():
    """Staffelei aus Kanthölzern, die Tafel im Holzrahmen, unten eine Leiste mit Kreide und Schwamm"""
    b = Yard()
    def leg(a, c, r=0.021):
        a, c = np.array(a, float), np.array(c, float); long = np.linalg.norm(c - a); way = (c - a) / long; side = np.cross(way, [0, 0, 1.0]); side /= np.linalg.norm(side); up = np.cross(side, way); m = block((0, 0, 0), (r, long / 2, r * 0.72), 0.004); m.p = m.p[:, :1] * side + m.p[:, 1:2] * way + m.p[:, 2:] * up + (a + c) / 2; b.put(m, WOOD * 0.95, Y, 0.0016, 0.035)
    leg((-0.64, -0.12, 0.25), (-0.50, 1.66, -0.085)); leg((0.64, -0.12, 0.25), (0.50, 1.66, -0.085)); leg((0, -0.12, -0.62), (0, 1.52, -0.115), 0.019); b.put(block((0, 1.555, -0.105), (0.58, 0.026, 0.014), 0.004), WOOD * 0.9, X, 0.001, 0.035); b.put(block((0, 0.34, 0.165), (0.60, 0.022, 0.012), 0.004, (-0.18, 0, 0)), WOOD * 0.85, X, 0.001, 0.035)
    for x in (-0.508, 0.508): bolt(b, (x, 1.555, -0.090), "z", 0.010)
    b.put(hose([(0.02, 0.36, 0.150), (0.03, 0.24, 0.00), (0.01, 0.28, -0.20), (0.0, 0.36, -0.462)], 0.0045, 60, 24, 8), IRON)   # die Kette hält die Beine zusammen
    def flat(m): return turned(m, -0.18, "x", (0, 1.05, 0.06))
    b.put(flat(block((0, 0, 0), (0.762, 0.507, 0.0195), 0.002)), paint("#16457a"), 0, 0, 0.05); b.done[-1] = (b.done[-1][0], np.broadcast_to(paint("#16457a"), b.done[-1][1].shape), b.done[-1][2], b.done[-1][3])
    for y in (-0.525, 0.525): b.put(flat(block((0, y, 0.004), (0.806, 0.024, 0.026), 0.006)), WOOD * 0.95, X, 0.0012, 0.03)
    for x in (-0.782, 0.782): b.put(flat(block((x, 0, 0.004), (0.024, 0.502, 0.026), 0.006)), WOOD * 0.95, Y, 0.0012, 0.03)
    for x in (-0.782, 0.782):
        for y in (-0.525, 0.525): b.put(flat(block((x, y, 0.0305), (0.030, 0.030, 0.0016), 0.001)), BRASS_ * 0.6); [b.put(flat(lathe([(0.0040, 0), (0.0032, 0.0020), (0, 0.0028)], 12, (x + q, y + w, 0.032), "z")), BRASS_ * 0.8) for q, w in ((-0.017, -0.017), (0.017, 0.017), (0.017, -0.017), (-0.017, 0.017))]
    b.put(block((0, 0.500, 0.196), (0.815, 0.011, 0.052), 0.004), WOOD, X, 0.0015, 0.035); b.put(block((0, 0.517, 0.245), (0.815, 0.013, 0.006), 0.003), WOOD * 0.9, X, 0.001, 0.035)
    for x, l, a, c in ((-0.42, 0.042, 0.1, "#d8d4c6"), (-0.33, 0.028, -0.3, "#d8d4c6"), (-0.25, 0.034, 0.25, "#b98a6a"), (0.30, 0.038, 0.12, "#d8d4c6")): b.put(turned(lathe([(0, -l), (0.0075, -l), (0.0078, l * 0.9), (0.006, l), (0, l)], 20, (0, 0, 0), "x"), a, "y", (x, 0.519, 0.205)), paint(c) * 0.8)
    for x in (0.10,): b.put(block((x, 0.523, 0.200), (0.062, 0.008, 0.026), 0.003, (0, 0.14, 0)), WOOD * 0.8, X); b.put(block((x, 0.540, 0.200), (0.060, 0.011, 0.025), 0.007, (0, 0.14, 0)), paint("#5c5a50"), 0, 0.004, 0.012, 40)
    b.store("board", 60000)


def make_container():
    """Frachtcontainer, Mitte im Nullpunkt, 1,0 x 0,5 x 0,52: Trapezblech, Eckbeschläge, Türen mit Verriegelung"""
    b = Yard(); c = np.array([1.0, 1.0, 1.0]) * 0.5; X_, Y_, Z_ = 0.5, 0.25, 0.26
    def sheet(n, m, at, long, tall, deep, waves):   # Trapezblech, at(u, v, h)
        u = np.linspace(-1, 1, n); w = np.clip(np.abs(((u * waves) % 2) - 1) * 3.2 - 1.1, 0, 1); v = np.linspace(-1, 1, m); uu, vv = np.meshgrid(u, v); hh = np.tile(w, (m, 1)) * deep; p = at(uu.ravel() * long, vv.ravel() * tall, hh.ravel()); f = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(m - 1) for i in range(n - 1)]; q = Mesh(p, f + [t[::-1] for t in f]); q = Mesh(np.concatenate([p, p]), f + [tuple(i + len(p) for i in t[::-1]) for t in f]); b.put(q, c, 0, 0.0022, 0.03, 4)
    for s in (-1, 1): sheet(210, 12, lambda u, v, h, s=s: np.stack([u * s, v, np.full_like(u, 0) + s * (Z_ - 0.014 + h - 0.010)], 1), X_ - 0.018, Y_ - 0.022, 0.0125, 13)
    sheet(210, 12, lambda u, v, h: np.stack([u, Y_ - 0.013 + h * 0.6, -v], 1), X_ - 0.018, Z_ - 0.018, 0.010, 13); sheet(90, 12, lambda u, v, h: np.stack([np.zeros_like(u) - (X_ - 0.014 + h - 0.010), v, u], 1), Z_ - 0.018, Y_ - 0.022, 0.0125, 7)
    b.put(block((0, -Y_ + 0.012, 0), (X_ - 0.01, 0.004, Z_ - 0.01), 0.001), WOOD * 0.7, X)
    for y in (-1, 1):
        for z in (-1, 1): b.put(block((0, y * (Y_ - 0.012), z * (Z_ - 0.010)), (X_ - 0.02, 0.013, 0.011), 0.003), c, 0, 0.0012, 0.03)
        for x in (-1, 1): b.put(block((x * (X_ - 0.010), y * (Y_ - 0.012), 0), (0.011, 0.013, Z_ - 0.02), 0.003), c, 0, 0.0012, 0.03)
    for x in (-1, 1):
        for z in (-1, 1):
            b.put(block((x * (X_ - 0.010), 0, z * (Z_ - 0.010)), (0.012, Y_ - 0.02, 0.012), 0.003), c, 0, 0.0010, 0.03)
            for y in (-1, 1):
                b.put(block((x * (X_ - 0.014), y * (Y_ - 0.010), z * (Z_ - 0.014)), (0.019, 0.017, 0.019), 0.003), c * 0.8); b.put(lathe([(0, 0), (0.0085, 0), (0.0100, 0.0008)], 20, (x * (X_ - 0.014), y * (Y_ - 0.010), z * (Z_ + 0.0052)), "z"), BLACK * 0.5); b.put(lathe([(0, 0), (0.0085, 0), (0.0100, 0.0008)], 20, (x * (X_ - 0.014), y * (Y_ + 0.0072), z * (Z_ - 0.014))), BLACK * 0.5)
    for s in (-1, 1):   # Türen am rechten Ende
        z = s * 0.118; b.put(block((X_ - 0.010, 0, z), (0.0060, Y_ - 0.028, 0.114), 0.002), c, 0, 0.0016, 0.03)
        for q in (-0.15, 0.15): b.put(block((X_ - 0.002, q, z), (0.0032, 0.050, 0.092), 0.003), c, 0, 0.0008, 0.03)
        for q in (-0.055, 0.045):
            zz = z + q * s; b.put(lathe([(0, -Y_ + 0.018), (0.0052, -Y_ + 0.018), (0.0052, Y_ - 0.018), (0, Y_ - 0.018)], 14, (X_ + 0.012, 0, zz)), STEEL * 0.7)
            for y in (-0.20, -0.07, 0.07, 0.20): b.put(block((X_ + 0.010, y, zz), (0.0085, 0.0075, 0.0105), 0.002), STEEL * 0.6)
            b.put(block((X_ + 0.020, -0.045, zz + 0.030), (0.0030, 0.0060, 0.036), 0.002), STEEL * 0.7)
        for y in (-0.19, -0.06, 0.06, 0.19): b.put(lathe([(0, -0.013), (0.0062, -0.013), (0.0062, 0.013), (0, 0.013)], 14, (X_ - 0.001, y, s * (Z_ - 0.018))), c * 0.8)
    b.store("container", 50000)


def make_tower():
    """Was am Turm der Meridian sitzt, in Maßen des Boots: Nieten, Schweißnähte, Steigeisen, Geländer, Deckel, Lüftung, Kabelrohr und die Ösen, an denen die Ketten hängen"""
    b = Yard(); orange, pale, dark = paint("#a8581a"), paint("#9aa39c"), paint("#2b2f33")
    radius = lambda y: 0.44 - 0.08 * (y - 0.605) / 0.95
    def wall(a, y, out=0.0):   # a: 0 = Bug, 90 Grad = zur Kamera
        r = radius(y); p = np.array([0.45 + 1.7 * r * math.cos(a), y, 0.85 * r * math.sin(a)]); n = np.array([math.cos(a) / 1.7, 0.084, math.sin(a) / 0.85]); n /= np.linalg.norm(n); return p + n * out, n
    def foot(a):   # wo der Turm im Rumpf verschwindet
        y = 0.7
        for _ in range(12): y = math.sqrt(max(0.0, 0.815 ** 2 - wall(a, y)[0][2] ** 2))
        return y
    def on(m, a, y, out=0.0, spin=0.0):   # m liegt mit z nach außen, y nach oben
        p, n = wall(a, y, out); side = np.cross([0, 1, 0], n); side /= np.linalg.norm(side); up = np.cross(n, side); q = m.p; c, s = math.cos(spin), math.sin(spin); u, v = q[:, 0] * c - q[:, 1] * s, q[:, 0] * s + q[:, 1] * c; m.p = p + u[:, None] * side + v[:, None] * up + q[:, 2:] * n; return m
    def rivet(a, y, r=0.0085, c=orange): b.put(on(lathe([(r, -0.002), (r, 0.0010), (r * 0.80, 0.0042), (r * 0.42, 0.0060), (0, 0.0064)], 14, (0, 0, 0), "z"), a, y), c)
    def bead(points, r=0.0050): q = curve(points, len(points) * 6); w = np.arange(len(q)); q = q + 0.0008 * np.stack([np.sin(w * 1.9), np.sin(w * 2.7 + 1), np.sin(w * 2.3 + 2)], 1); b.put(tri(tube(q, r * (1 + 0.22 * np.sin(w * 2.6)), 8)), orange * 0.85, 0, 0, 1)
    step = lambda y: np.cumsum([0.0] + [0.050 / math.hypot(1.7 * radius(y) * math.sin(a), 0.85 * radius(y) * math.cos(a)) for a in np.linspace(0, TAU, 80)])
    for y in (1.500,):
        for a in step(y): a < TAU - 0.05 and rivet(a, y)
    for a in step(0.80): a < TAU - 0.05 and rivet(a, foot(a) + 0.055, 0.0095)
    bead([wall(a, 1.15, 0.001)[0] for a in np.linspace(0, TAU, 90)])
    for a in (0.62, 2.05, 3.75, 5.25): bead([wall(a, y, 0.001)[0] for y in np.linspace(foot(a) + 0.01, 1.535, 16)]); [rivet(a + s * 0.065, y, 0.0075) for s in (-1, 1) for y in np.arange(foot(a) + 0.10, 1.48, 0.058)]
    for side in (1, -1):   # Steigeisen und Geländer auf beiden Seiten
        for y in np.arange(0.84, 1.50, 0.115):
            a = side * 2.50; e = 0.075 / (1.7 * 0.4); l, r = wall(a - e, y, -0.005)[0], wall(a + e, y, -0.005)[0]; L, R = wall(a - e, y, 0.060)[0], wall(a + e, y, 0.060)[0]; b.put(hose([l, l + (L - l) * 0.8, L + (R - L) * 0.06, (L + R) / 2 - [0, 0.006, 0], R + (L - R) * 0.06, r + (R - r) * 0.8, r], 0.0085, 50, 0, 12), pale * 0.8)
            for q in (a - e, a + e): b.put(on(lathe([(0, 0), (0.018, 0), (0.018, 0.0040), (0.0085, 0.0085)], 18, (0, 0, 0), "z"), q, y), pale * 0.7)
        span = np.linspace(0.45, 1.95, 7) * side; b.put(hose([wall(span[0], 1.395, -0.004)[0]] + [wall(a, 1.395, 0.055)[0] for a in np.linspace(span[0] + 0.05 * side, span[-1] - 0.05 * side, 26)] + [wall(span[-1], 1.395, -0.004)[0]], 0.0100, 160, 0, 14), pale * 0.85)
        for a in span[1:-1]: b.put(hose([wall(a, 1.375, -0.003)[0], wall(a, 1.380, 0.034)[0], wall(a, 1.395, 0.055)[0]], 0.0065, 14, 0, 10), pale * 0.75); b.put(on(lathe([(0, 0), (0.017, 0), (0.017, 0.0035), (0.0065, 0.0070)], 18, (0, 0, 0), "z"), a, 1.375), pale * 0.7)
        # Wartungsdeckel mit Dichtung und Schrauben
        a, y = side * 1.42, 0.995; plate = lambda k, z0, z1: Mesh(*prism(np.array([(0.118 * k * np.sign(math.cos(t)) * abs(math.cos(t)) ** 0.45, 0.082 * k * np.sign(math.sin(t)) * abs(math.sin(t)) ** 0.45) for t in np.linspace(0, TAU, 72, endpoint=False)]), z0, z1))
        b.put(on(plate(1.10, -0.012, 0.0045), a, y), dark); b.put(on(plate(1.0, 0.004, 0.0115), a, y), orange * 1.05, 0, 0.0008, 0.03)
        for t in np.linspace(0, TAU, 12, endpoint=False): p = np.array([0.100 * np.sign(math.cos(t)) * abs(math.cos(t)) ** 0.5, 0.065 * np.sign(math.sin(t)) * abs(math.sin(t)) ** 0.5]); m = lathe([(0, 0), (0.0095, 0), (0.0095, 0.0055), (0.0080, 0.0065), (0, 0.0065)], 6, (p[0], p[1], 0.0112), "z"); b.put(on(m, a, y), STEEL * 0.6)
        b.put(on(hose([(-0.030, 0, 0.010), (-0.028, 0, 0.034), (0, 0, 0.040), (0.028, 0, 0.034), (0.030, 0, 0.010)], 0.0060, 30, 0, 10), a, y), STEEL * 0.7)
        # Lüftung mit Lamellen
        a, y = side * 0.98, 1.275; b.put(on(plate(0.80, -0.010, 0.006), a, y), dark * 0.7)
        for k in range(5): b.put(on(block((0, -0.044 + 0.022 * k, 0.012), (0.080, 0.0095, 0.0014), 0.0008, (-0.75, 0, 0)), a, y), pale * 0.6)
        rim = [(0.094 * np.sign(math.cos(t)) * abs(math.cos(t)) ** 0.45, 0.066 * np.sign(math.sin(t)) * abs(math.sin(t)) ** 0.45, 0.010) for t in np.linspace(0, TAU, 60)]; b.put(on(tri(tube(np.array(rim), np.full(60, 0.0065), 8)), a, y), orange * 0.95)
        # Positionslampe im Käfig, ohne Strom
        a, y = side * 0.42, 1.36; b.put(on(lathe([(0, 0), (0.034, 0), (0.034, 0.010), (0.026, 0.016), (0.024, 0.024), (0, 0.024)], 30, (0, 0, 0), "z"), a, y), dark); b.put(on(lathe([(0.022, 0.022), (0.023, 0.040), (0.018, 0.056), (0.008, 0.063), (0, 0.064)], 30, (0, 0, 0), "z"), a, y), [paint("#7a1f18"), paint("#1d5a35")][side > 0])
        for k in range(4): t = k * TAU / 4 + 0.4; b.put(on(hose([(math.cos(t) * 0.029, math.sin(t) * 0.029, 0.012), (math.cos(t) * 0.030, math.sin(t) * 0.030, 0.045), (math.cos(t) * 0.014, math.sin(t) * 0.014, 0.071), (0, 0, 0.074)], 0.0026, 24, 0, 8), a, y), STEEL * 0.7)
        # Kabelrohr vom Rand zum Deck mit Schellen
        a = side * 1.74; b.put(hose([wall(a, 1.545, 0.015)[0]] + [wall(a + 0.03 * math.sin(y * 9), y, 0.0145)[0] for y in np.linspace(1.50, foot(a) + 0.03, 7)], 0.0095, 60, 0, 12), dark * 1.3)
        for y in (1.455, 1.22, 1.04): b.put(on(block((0, 0, 0.007), (0.024, 0.0075, 0.0022), 0.001), a + 0.03 * math.sin(y * 9), y), pale * 0.7); b.put(on(tri(tube(np.array([(math.cos(t) * 0.0125, 0, 0.012 + math.sin(t) * 0.0125) for t in np.linspace(-0.1, math.pi + 0.1, 20)]), np.full(20, 0.0035), 8)), a + 0.03 * math.sin(y * 9), y), pale * 0.7)
    # Ösen, wo Ketten und Reling an den Turm kommen: (x, y, z) auf der Wand
    for x, y, z in ((0.945, 1.385, 0.200), (0.150, 1.125, 0.300), (0.745, 1.115, 0.300), (0.070, 1.090, 0.280), (0.830, 1.090, 0.280)):
        a = math.atan2(z / 0.85, (x - 0.45) / 1.7); p = np.array([x, y, z]); b.put(on(lathe([(0, -0.004), (0.026, -0.004), (0.026, 0.0030), (0.018, 0.0055), (0.0150, 0.018), (0, 0.018)], 28, (0, 0, 0), "z"), a, y), pale * 0.75)
        for k in range(4): t = k * TAU / 4 + 0.785; b.put(on(lathe([(0, 0.002), (0.0042, 0.002), (0.0036, 0.0055), (0, 0.0060)], 10, (math.cos(t) * 0.0205, math.sin(t) * 0.0205, 0), "z"), a, y), STEEL * 0.5)
    b.store("tower", 110000)


def prism(ring, z0, z1):
    n = len(ring); inner = ring * 0.985; rows = [np.concatenate([ring, np.full((n, 1), z0)], 1), np.concatenate([ring, np.full((n, 1), z1 - 0.0015)], 1), np.concatenate([inner, np.full((n, 1), z1)], 1), [[0, 0, z1]]]; f = [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in range(2) for i in range(n)] + [(2 * n + i, 2 * n + (i + 1) % n, 3 * n) for i in range(n)]
    return np.concatenate(rows), f


for job in d.JOBS or ["bench", "shelf", "board", "container", "tower"]: globals()[f"make_{job}"]()
