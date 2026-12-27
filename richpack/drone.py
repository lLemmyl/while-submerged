"""Die Drohne für die Stufe „Tiefsee“, ganz neu gebaut. Maße und Plätze wie droneParts() in web/js/models.js, damit jedes Upgrade aus gear.js weiter genau sitzt.
blender -b -P richpack/drone.py -- FORMEN ZIEL     schreibt yard-drone_hull, yard-drone_gear und yard-drone_blades"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import diver as d
from diver import STEEL, TAU, block, curve, hose, lathe, paint, tri  # noqa: E402
from forms import Mesh, tube  # noqa: E402
d.JOBS, wanted = ["nothing"], d.JOBS
import workshop as w  # noqa: E402
from workshop import Yard, outward, turned  # noqa: E402

DARK, STEEL_, WHITE, BRASS, RUBBER, RED, PALE = map(paint, ("#1a2732", "#8ea4b1", "#ffffff", "#b98a3a", "#11171b", "#b8432e", "#aab6bd"))
V = np.array


def between(b, a, c, rows, color, sides=36, **k):
    """Gedrehtes Teil von a nach c. rows: [Radius, Weg von 0 bis 1]"""
    a, c = V(a, float), V(c, float); way = c - a; long = np.linalg.norm(way); way = way / long; u = np.cross(way, [0.2, 0.1, 1.0] if abs(way[2]) < 0.9 else [1.0, 0.1, 0]); u /= np.linalg.norm(u); v = np.cross(way, u); m = tri(lathe([(r, t * long) for r, t in rows], sides, (0, 0, 0), "y"))
    m.p = a + m.p[:, :1] * u + m.p[:, 1:2] * way + m.p[:, 2:3] * v; f = np.asarray(m.f)
    if np.dot(np.cross(u, way), v) < 0: f = f[:, ::-1]
    b.put(Mesh(m.p, f), color, **{"most": 0.02, **k})


def screw(b, at, way, r=0.0042, color=None):
    """Sechskantschraube mit Scheibe, zeigt in Richtung way"""
    at, way = V(at, float), V(way, float); way = way / np.linalg.norm(way); between(b, at, at + way * r, [(0, -0.3), (r * 1.6, -0.3), (r * 1.6, 0.10), (r * 1.45, 0.18), (0, 0.18)], STEEL_ * 0.8, 20); between(b, at, at + way * r, [(0, 0.1), (r, 0.1), (r, 0.72), (r * 0.86, 0.86), (0, 0.86)], STEEL_ * 0.65 if color is None else color, 6)


def dome_nut(b, at, way, r=0.0030, color=WHITE): at, way = V(at, float), V(way, float); way = way / np.linalg.norm(way); between(b, at - way * r * 0.2, at + way * r, [(0, 0), (r, 0), (r * 0.92, 0.45), (r * 0.55, 0.80), (0, 0.92)], color, 12)


HULL = V([[0, -0.360], [0.036, -0.3585], [0.070, -0.350], [0.115, -0.280], [0.155, -0.140], [0.170, 0.020], [0.160, 0.150], [0.135, 0.220]])
_c = curve([(q[0], q[1], 0) for q in HULL], 400)
def radius(z): return float(np.interp(z, _c[:, 1], _c[:, 0]))
def on(z, a, out=0.0): r = radius(z) + out; return V([math.sin(a) * r, math.cos(a) * r, z])
def up(z, a): e = 0.004; slope = (radius(z + e) - radius(z - e)) / (2 * e); n = V([math.sin(a), math.cos(a), -slope]); return n / np.linalg.norm(n)


def belt(b, z, wide, thick, color, a0=0.0, a1=TAU, n=220):
    """Band um den Rumpf, folgt seiner Rundung"""
    full = a1 - a0 >= TAU - 1e-6; A = np.linspace(a0, a1, n, endpoint=not full); shape = [(-wide / 2, -0.002), (-wide / 2, thick * 0.7), (-wide / 2 + thick * 0.35, thick), (wide / 2 - thick * 0.35, thick), (wide / 2, thick * 0.7), (wide / 2, -0.002)]; k = len(shape); p = V([on(z + dz, a, out) for a in A for dz, out in shape]); f = [(i * k + j, i * k + (j + 1) % k, (i + 1) % n * k + (j + 1) % k, (i + 1) % n * k + j) for i in range(n if full else n - 1) for j in range(k)]
    if not full: f += [tuple(range(k))[::-1], tuple((n - 1) * k + j for j in range(k))]
    m = tri(Mesh(p, f)); q = m.p[np.asarray(m.f)]; mid = q.mean(1); out = np.einsum("ij,ij->i", np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), mid * [1, 1, 0]); b.put(Mesh(m.p, np.asarray(m.f)[:, ::-1] if out.sum() < 0 else np.asarray(m.f)), color, most=0.012)


def label(b, word, z, a, tall, side):
    """Schrift, die dem Rumpf folgt: eine Haut aus dunkler Farbe"""
    import bpy
    c = bpy.data.curves.new("t", "FONT"); c.body = word; c.size = tall * 1.4; c.extrude = 0.0002; c.space_character = 1.25; c.align_x = "CENTER"; o = bpy.data.objects.new("t", c); bpy.context.collection.objects.link(o); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); k = e.to_mesh(); k.calc_loop_triangles(); p = V([v.co[:] for v in k.vertices], float); f = V([t.vertices[:] for t in k.loop_triangles]); e.to_mesh_clear(); bpy.data.objects.remove(o); p, _, f = w.split(p, np.zeros((len(p), 3)), f, 0.006); p[:, 1] -= tall * 0.5
    q = np.stack([on(z - side * u, a - side * v / radius(z), 0.0006 + h) for u, v, h in p]); b.done.append((q, np.repeat((DARK * 0.8)[None], len(q), 0), np.asarray(f, int), np.zeros(len(q))))


def make_hull():
    b = Yard(); z = np.unique(np.concatenate([np.linspace(-0.3599, 0.2195, 210)] + [s + np.linspace(-0.004, 0.004, 13) for s in (0.02, -0.19, 0.100, -0.100)])); rows = []
    for q in z: r = np.interp(q, _c[:, 1], _c[:, 0]); r -= sum(0.0013 * math.exp(-((q - s) / 0.0012) ** 2) for s in (0.02, -0.19)); rows.append((max(r, 0), q))
    rows += [(0.1335, 0.2215), (0.1290, 0.2215), (0.1265, 0.2190), (0.1260, 0.1900)]; m = tri(lathe(rows, 220, (0, 0, 0), "z")); a = np.arctan2(m.p[:, 0], m.p[:, 1]); r = np.hypot(m.p[:, 0], m.p[:, 1]); cut = np.exp(-((np.abs(np.abs(a) - 1.05) * r) / 0.0012) ** 2) * (m.p[:, 2] < 0.185) * (m.p[:, 2] > -0.33) * 0.0011; m.p[:, :2] *= (1 - cut / np.maximum(r, 0.02))[:, None]
    # Zwischen den Nähten zieht sich das Blech ein, eine Bahn greift über die andere, dazu Dellen aus einem langen Arbeitsleben
    q, _, f = w.split(np.asarray(m.p, float), np.zeros((len(m.p), 3)), np.asarray(m.f, int), 0.0062); a, r = np.arctan2(q[:, 0], q[:, 1]), np.hypot(q[:, 0], q[:, 1]); shell_ = (r > np.interp(q[:, 2], _c[:, 1], _c[:, 0]) - 0.004) & (q[:, 2] < 0.18) & (q[:, 2] > -0.335); g = np.random.default_rng(12); push = np.zeros(len(q))
    for lo, hi in ((-0.33, -0.19), (-0.19, 0.02), (0.02, 0.18)):
        t = np.clip((q[:, 2] - lo) / (hi - lo), 0, 1) * ((q[:, 2] >= lo) & (q[:, 2] < hi)); push -= 0.0021 * np.sin(math.pi * t) * np.abs(np.sin(np.clip((np.abs(a) - 1.05) / (math.pi - 1.05), 0, 1) * math.pi) + np.sin(np.clip(np.abs(a) / 1.05, 0, 1) * math.pi * 0.5 + math.pi * 0.5 * 0)) * 0.6
    push += 0.0011 * (np.exp(-((q[:, 2] - 0.0085) / 0.012) ** 2) * (q[:, 2] < 0.02) + np.exp(-((q[:, 2] + 0.2015) / 0.012) ** 2) * (q[:, 2] < -0.19))
    for _ in range(26): z0, a0, wide, deep = g.uniform(-0.31, 0.17), g.uniform(-2.8, 2.8), g.uniform(0.007, 0.026), g.uniform(0.0008, 0.0036); far = np.hypot((q[:, 2] - z0) * g.uniform(0.6, 1.4), ((a - a0 + math.pi) % TAU - math.pi) * r); push -= deep * wide / 0.02 * np.exp(-(far / wide) ** 2) - deep * 0.18 * np.exp(-((far - wide * 1.5) / (wide * 0.5)) ** 2)
    q[:, :2] *= (1 + push * shell_ / np.maximum(r, 0.02))[:, None]; b.put(Mesh(q, f), WHITE * 0.92, dent=0.0007, most=0.02, rough=11.0)
    for side in (-1, 1):   # Wartungsklappe unten, Typenschild, Name mit der Schablone gesprüht
        a0, a1 = sorted((side * 1.68, side * 2.12)); belt(b, -0.045, 0.075, 0.0016, WHITE * 0.86, a0, a1, 60)
        for t in np.linspace(a0 + 0.05, a1 - 0.05, 4): [screw(b, on(-0.045 + k * 0.0315, t, 0.0014), up(-0.045, t), 0.0021) for k in (-1, 1)]
        label(b, "MERIDIAN", -0.0370, side * 1.300, 0.0165, side)
        a0, a1 = sorted((side * 1.42, side * 1.60)); belt(b, 0.128, 0.034, 0.0010, BRASS * 0.7, a0, a1, 24); [dome_nut(b, on(0.128 + k * 0.0135, t, 0.0006), up(0.128, t), 0.0013, STEEL_) for k in (-1, 1) for t in (a0 + 0.018, a1 - 0.018)]
    for s in (0.02, -0.19):   # Nietenreihen links und rechts der Blechfugen
        for side in (-0.0085, 0.0085):
            for t in np.arange(56) * TAU / 56: dome_nut(b, on(s + side, t, -0.0002), up(s + side, t), 0.0019)
    for side in (-1, 1):
        for q in np.linspace(-0.315, 0.180, 46):
            if min(abs(q - s) for s in (0.02, -0.19, 0.1, -0.1)) < 0.012: continue
            for o in (-0.0075, 0.0075): dome_nut(b, on(q, side * 1.05 + o / radius(q), -0.0002), up(q, side * 1.05), 0.0017)
    # Auftriebskörper oben mit Sockel, damit er nicht in der Luft hängt
    end = [(0.055 * math.sin(t), 0.080 + 0.055 * math.cos(t)) for t in np.linspace(0, math.pi / 2, 20)]; b.put(lathe([(q, -x) for q, x in end] + [(0.055, x) for x in np.linspace(-0.075, 0.075, 24)] + end[::-1], 96, (0, 0.165, -0.04), "z"), WHITE * 0.92, dent=0.0008, most=0.012, rough=16.0)
    for q in (-0.120, 0.040): t = np.linspace(0, TAU, 200); b.put(tri(tube(np.stack([0.0553 * np.sin(t) * (1 + 0.004 * np.sin(t * 60)), 0.165 + 0.0553 * np.cos(t) * (1 + 0.004 * np.sin(t * 60)), np.full(200, q)], 1), np.full(200, 0.0016), 8)), WHITE * 0.75, most=9)
    b.put(block((0, 0.140, -0.04), (0.030, 0.030, 0.105), 0.010), WHITE * 0.85, most=0.014)
    # Seitenleitwerk: Profil mit Klappe
    lean = 0.35; place = lambda p: V([0, 0.13, -0.3]) + np.stack([p[:, 1], p[:, 2] * math.cos(lean) - p[:, 0] * math.sin(lean), p[:, 2] * math.sin(lean) + p[:, 0] * math.cos(lean)], 1)
    m, high = w.wing([(-0.075, 0.052, -0.050), (0.030, 0.047, -0.050), (0.062, 0.036, -0.049), (0.075, 0.018, -0.042)], 0.026, 0.62, 40); m = outward(m); m.p = place(m.p); m = outward_from(m, V([0, 0.13, -0.3])); b.put(m, WHITE * 0.92, dent=0.0004, most=0.010, rough=20.0)
    for s in (-0.02, 0.022, 0.050):
        for k in (0.10, 0.22, 0.34, 0.46, 0.75, 0.88):
            front, back = np.interp(s, [-0.075, 0.03, 0.062, 0.075], [0.052, 0.047, 0.036, 0.018]), -0.049; x = front + (back - front) * k; h = high((s + 0.075) / 0.15, k)
            for side in (-1, 1): q = place(V([[x, side * h, s]]))[0]; dome_nut(b, q, (side, 0, 0), 0.0016)
    # Seitenflossen: oben eben, damit Peilrahmen und Werkzeug weiter aufliegen
    for s in (-1, 1):
        q = V([s * 0.2, 0, -0.17]); m = tri(block((0, 0, 0), (0.080, 0.0110, 0.055), 0.0100)); u, _, f = w.split(np.asarray(m.p, float), np.zeros((len(m.p), 3)), np.asarray(m.f, int), 0.007); t = np.clip((u[:, 0] * s + 0.080) / 0.160, 0, 1); back = np.clip((-u[:, 2] - 0.012) / 0.043, 0, 1)
        u = u.copy(); u[:, 1] *= np.where(u[:, 1] < 0, 1 - 0.55 * back, 1 - 0.10 * back); u[:, 2] = u[:, 2] * (1 - 0.16 * t) - 0.004 * t; u[:, 1] -= np.sign(u[:, 1]) * 0.0016 * np.exp(-((u[:, 2] + 0.026) / 0.0012) ** 2); m = Mesh(u, f); m = Mesh(fin_place(u, s, q), f); b.put(m, WHITE * 0.92, dent=0.0004, most=0.007, rough=20.0)
        for x in np.linspace(-0.045, 0.066, 12):
            for zz in (0.041, -0.0205, -0.0315): r = fin_place(V([[x * s, 0.0108, zz * 0.93], [x * s, 0.0208, zz * 0.93]]), s, q); dome_nut(b, r[0], r[1] - r[0], 0.0016)
    b.store("drone_hull", 230000, 0.05); runs("drone_hull")


def fin_place(p, s, q):
    c, n = math.cos(-s * 0.1), math.sin(-s * 0.1); p = p @ V([[c, -n, 0], [n, c, 0], [0, 0, 1]]).T; c, n = math.cos(s * 0.3), math.sin(s * 0.3); return p @ V([[c, 0, n], [0, 1, 0], [-n, 0, c]]).T + q


def runs(name):
    """Rost und Schmutz, der aus Nähten und unter Bändern hervorläuft, dazu der dunkle Bauch"""
    from forms import fbm
    path = f"{d.TARGET}/yard-{name}.npz"; z = dict(np.load(path)); p = z["p"].astype(float); a = np.abs(np.arctan2(p[:, 0], p[:, 1])); r = np.hypot(p[:, 0], p[:, 1]); near = np.min(np.stack([np.abs(p[:, 2] - s) for s in (0.0115, 0.0285, -0.1985, -0.1815, 0.092, 0.108, -0.092, -0.108)]), 0); drops = np.clip(fbm(np.stack([p[:, 2] * 95, np.sign(p[:, 0]) * 3, np.zeros(len(p))], 1), 3, 7) * 2.6 - 0.15, 0, 1); below = np.clip(a - 1.05, 0, 9) * r; line = drops * np.exp(-below / 0.045) * (a > 1.04) * (a < 2.4)
    seam = np.exp(-(near / 0.0035) ** 2) * np.clip(fbm(np.stack([a * 9, p[:, 2] * 40, np.sign(p[:, 0])], 1), 3, 9) * 2.2, 0, 1); z["scaly"] = np.clip(np.maximum(line * 0.9, seam * 0.8) + 0.10 * np.clip(a - 2.2, 0, 1), 0, 1).astype(np.float32); np.savez(path, **z)


def outward_from(m, at): return Mesh(outward(Mesh(m.p - at, m.f)).p + at, outward(Mesh(m.p - at, m.f)).f)


def flask(b, x, y, z0, z1, r, color):
    """Druckflasche: gewölbte Enden, Schweißnaht, Ventil"""
    end = [(r * math.sin(t), r * math.cos(t)) for t in np.linspace(0, math.pi / 2, 16)]; b.put(lathe([(q, z0 + r - h) for q, h in end] + [(r, t) for t in np.linspace(z0 + r, z1 - r, 26)] + [(q, z1 - r + h) for q, h in end[::-1]], 72, (x, y, 0), "z"), color, dent=0.0006, most=0.012, rough=18.0)
    for q in (z0 + r * 1.05, z1 - r * 1.05, (z0 + z1) / 2 + 0.03): t = np.linspace(0, TAU, 150); e = r + 0.0004 + 0.0004 * np.abs(np.sin(t * 44)); b.put(tri(tube(np.stack([x + e * np.sin(t), y + e * np.cos(t), np.full(150, q)], 1), np.full(150, 0.0015), 7)), color * 0.8, most=9)


def inner(b):
    """Was hinter der Kuppel sitzt: Schott, Schaltkästen, Kabelbaum, Kamera auf Schwenkkopf und die Leiste mit der Arbeitslampe"""
    g = np.random.default_rng(4); box = lambda at, half, color, soft=0.002, turn=(0, 0, 0): b.put(block(at, half, soft, turn), color, dent=0.0001, most=0.02)
    b.put(outward(tri(lathe([(0, 0.108), (0.1480, 0.108), (0.1480, 0.100), (0, 0.100)], 96, (0, 0, 0), "z"))), PALE * 0.55, most=0.03); m = tri(lathe([(0.1440, 0.108), (0.1330, 0.150), (0.1255, 0.200), (0.1262, 0.2050), (0.1300, 0.2050), (0.1350, 0.150), (0.1470, 0.108)], 128, (0, 0, 0), "z")); b.put(m, DARK * 1.6, most=0.02); b.put(Mesh(m.p, np.asarray(m.f)[:, ::-1]), DARK * 1.6, most=0.02)
    for k in range(16): t = k * TAU / 16; screw(b, (math.cos(t) * 0.121, math.sin(t) * 0.121, 0.108), (0, 0, 1), 0.0032)
    box((0, 0.012, 0.128), (0.078, 0.052, 0.018), DARK * 1.7, 0.004); box((0, 0.012, 0.1470), (0.074, 0.048, 0.0012), STEEL_ * 0.55, 0.0008)
    for i, (x, y, hx, hy, tone) in enumerate(((-0.048, 0.036, 0.021, 0.016, paint("#3d5a48")), (0.004, 0.038, 0.024, 0.014, DARK * 2.2), (0.052, 0.030, 0.016, 0.022, STEEL_ * 0.8), (-0.050, -0.006, 0.019, 0.020, STEEL_ * 0.7), (-0.004, -0.004, 0.021, 0.022, paint("#3d5a48")), (0.048, -0.014, 0.020, 0.014, PALE * 0.7))):   # Baugruppen mit Kühlrippen und Steckern
        box((x, y, 0.1535), (hx, hy, 0.0055), tone, 0.0012); [box((x - hx + 0.004 + j * 0.0052, y, 0.1605), (0.0009, hy * 0.86, 0.0032), tone * 0.8, 0.0004) for j in range(int((2 * hx - 0.006) / 0.0052))] if i % 2 == 0 else [box((x + hx * u, y + hy * v, 0.1600), (0.0034, 0.0026, 0.0026), DARK * 2.4, 0.0006) for u in (-0.6, 0, 0.6) for v in (-0.5, 0.5)]
    for i in range(22):   # Kabelbaum: gebündelt, in Schwarz, Rot, Gelb, Blau
        x0, y0 = g.uniform(-0.07, 0.07), g.uniform(-0.020, 0.052); side = -1 if i % 2 else 1; k = g.uniform(-0.006, 0.006, 6); b.put(hose([(x0, y0, 0.156), (x0 + side * 0.012, y0 - 0.010, 0.172 + k[0]), (side * (0.082 + k[1]), -0.010 + k[2], 0.166 + k[3]), (side * (0.086 + k[4]), -0.056 + k[5], 0.150), (side * (0.050 + k[1]), -0.092 + k[2], 0.140), (side * 0.030, -0.098 + k[3], 0.110)], g.choice([0.0013, 0.0017, 0.0022]), 60, 0, 8), [RUBBER * 1.6, RUBBER * 2.2, RED * 0.8, paint("#c9a233") * 0.8, paint("#34628c")][i % 5], most=0.03)
    for side in (-1, 1): [between(b, (side * 0.084, y, 0.162), (side * 0.087, y - 0.006, 0.160), [(0.006, 0), (0.0088, 0), (0.0088, 1), (0.006, 1)], PALE, 18) for y in (-0.018, -0.040)]
    # Lampenleiste: Aluminiumkörper mit Kühlrippen, zwei Reihen Reflektoren (die LEDs selbst: cluster() in models.js)
    y = 0.026; cups = [((i - 2) * 0.0236, y + (j - 0.5) * 0.0236) for j in range(2) for i in range(5)]; box((0, y, 0.2440), (0.0640, 0.0275, 0.0130), PALE * 0.55, 0.0030)
    for x in np.linspace(-0.058, 0.058, 19): box((x, y, 0.2230), (0.0011, 0.0255, 0.0090), PALE * 0.5, 0.0005)
    for s in (-1, 1): box((0, y + s * 0.0262, 0.2585), (0.0640, 0.0020, 0.0030), PALE * 0.45, 0.0008); box((s * 0.0622, y, 0.2585), (0.0020, 0.0270, 0.0030), PALE * 0.45, 0.0008); [screw(b, (s * 0.0592, y + k * 0.0228, 0.2570), (0, 0, 1), 0.0019) for k in (-1, 1)]
    for cx, cy in cups: b.put(lathe([(0.0116, 0.2560), (0.0116, 0.2618), (0.0106, 0.2622), (0.0100, 0.2595), (0.0076, 0.2560), (0.0040, 0.2540), (0, 0.2538)], 40, (cx, cy, 0), "z"), STEEL_ * 1.1, most=0.02); b.put(lathe([(0, 0.2565), (0.0024, 0.2560), (0.0030, 0.2540), (0, 0.2538)], 16, (cx, cy, 0), "z"), paint("#d8cf9a"), most=0.02)
    for s in (-1, 1):   # Halter vom Klemmring zur Leiste
        b.put(hose([(s * 0.0630, y, 0.240), (s * 0.082, y - 0.002, 0.234), (s * 0.108, y - 0.004, 0.216), (s * 0.1290, y - 0.004, 0.200)], 0.0048, 40, 0, 14), STEEL_ * 0.8); between(b, (s * 0.0600, y, 0.240), (s * 0.0700, y, 0.240), [(0, 0), (0.0095, 0), (0.0095, 0.8), (0.0070, 1), (0, 1)], DARK * 2.0, 24); b.put(hose([(s * 0.030, y - 0.010, 0.222), (s * 0.036, y - 0.030, 0.205), (s * 0.050, y - 0.020, 0.180), (s * 0.052, y - 0.022, 0.158)], 0.0022, 40, 0, 10), RUBBER * 1.8)
    # Kamera seitlich darunter: Rohr mit Glas, in einer Gabel auf einem Drehteller. Daneben ein Echolot
    c = V([0.040, -0.050, 0.222]); between(b, c + [0, 0, -0.026], c + [0, -0.002, 0.024], [(0, 0), (0.0130, 0), (0.0155, 0.06), (0.0155, 0.72), (0.0178, 0.74), (0.0178, 0.97), (0.0165, 1.0), (0.0135, 0.98), (0.0120, 0.86), (0, 0.84)], PALE * 0.6, 44); between(b, c + [0, -0.002, 0.0150], c + [0, -0.002, 0.0190], [(0, 0), (0.0110, 0), (0.0085, 0.6), (0, 1)], RUBBER * 0.6, 36)
    for s in (-1, 1): box(tuple(c + [s * 0.0195, -0.008, -0.004]), (0.0018, 0.0180, 0.0070), STEEL_ * 0.7, 0.0008); screw(b, c + [s * 0.0212, 0, -0.004], (s, 0, 0), 0.0024)
    between(b, c + [0, -0.044, -0.004], c + [0, -0.025, -0.004], [(0, 0), (0.0200, 0), (0.0200, 0.5), (0.0225, 0.52), (0.0225, 1), (0, 1)], DARK * 2.0, 40); b.put(hose([tuple(c + [0, 0.004, -0.025]), tuple(c + [-0.004, 0.012, -0.044]), tuple(c + [-0.020, 0.006, -0.060]), (0.010, -0.030, 0.150)], 0.0024, 40, 0, 10), RUBBER * 1.8)
    c = V([-0.044, -0.056, 0.216]); box(tuple(c), (0.0230, 0.0150, 0.0160), DARK * 2.0, 0.004); [between(b, c + [x, 0, 0.0150], c + [x, 0, 0.0200], [(0, 0), (0.0088, 0), (0.0088, 0.8), (0.0066, 1.0), (0, 0.8)], BRASS * 0.8, 28) for x in (-0.0105, 0.0105)]; box(tuple(c + [0, -0.024, -0.012]), (0.012, 0.012, 0.004), STEEL_ * 0.7); box((0, -0.092, 0.170), (0.062, 0.0030, 0.050), PALE * 0.45, 0.0014)


def make_gear():
    b = Yard()
    # Klemmring um die Kuppel, davor Dichtung und zehn Schrauben
    b.put(lathe([(0.1395, 0.186), (0.1540, 0.188), (0.1590, 0.193), (0.1625, 0.200), (0.1625, 0.225), (0.1600, 0.2315), (0.1545, 0.2345), (0.1400, 0.2345), (0.1375, 0.2325), (0.1375, 0.2060), (0.1395, 0.186)], 200, (0, 0, 0), "z"), DARK * 1.5, dent=0.0003, most=0.012, rough=30.0)
    b.put(lathe([(0.1375, 0.2060), (0.1378, 0.2300), (0.1355, 0.2325), (0.1320, 0.2310), (0.1312, 0.2060)], 180, (0, 0, 0), "z"), RUBBER, most=0.012)
    for i in range(10): t = i * 0.6283; at = V([math.cos(t) * 0.148, math.sin(t) * 0.148, 0.2345]); screw(b, at, (0, 0, 1), 0.0058)
    for i in range(20): t = (i + 0.5) * TAU / 20; dome_nut(b, (math.cos(t) * 0.1622, math.sin(t) * 0.1622, 0.2125), (math.cos(t), math.sin(t), 0), 0.0024, DARK * 1.8)
    # Spannbänder mit Schloss
    for z in (0.1, -0.1):
        belt(b, z, 0.0150, 0.0052, DARK * 1.6)
        for s in (-1, 1):
            a = s * 2.30; n = up(z, a); side = V([math.cos(a), -math.sin(a), 0])
            for k in (-1, 1): p = on(z, a, 0.0055) + side * k * 0.0125; between(b, p - V([0, 0, 0.0085]), p + V([0, 0, 0.0085]), [(0, 0), (0.0048, 0), (0.0048, 1), (0, 1)], STEEL_ * 0.8, 16)
            p = on(z, a, 0.0085); between(b, p - side * 0.0165, p + side * 0.0165, [(0, 0), (0.0024, 0), (0.0024, 1), (0, 1)], STEEL_, 14); screw(b, p + side * 0.0150, side, 0.0036)
    # Düsenring um die Schraube, vier Streben, Prallring
    u = np.linspace(0, 1, 26); half = 0.2969 * np.sqrt(u) - 0.126 * u - 0.3516 * u ** 2 + 0.2843 * u ** 3 - 0.1015 * u ** 4; ring = [(0.1155 + 0.115 * half[i] + 0.0035, -0.362 - 0.092 * u[i]) for i in range(26)] + [(0.1155 - 0.075 * half[i] + 0.0015, -0.362 - 0.092 * u[i]) for i in range(25, 0, -1)]; n, m = 180, len(ring); p = V([(q[0] * math.cos(t), q[0] * math.sin(t), q[1]) for t in np.arange(n) * TAU / n for q in ring])
    b.put(outward(Mesh(p, [(i * m + k, i * m + (k + 1) % m, (i + 1) % n * m + (k + 1) % m, (i + 1) % n * m + k) for i in range(n) for k in range(m)])), DARK * 1.5, dent=0.0004, most=0.010, rough=22.0)
    t = np.linspace(0, TAU, 180); b.put(tri(tube(np.stack([0.1215 * np.cos(t), 0.1215 * np.sin(t), np.full(180, -0.4545)], 1), np.full(180, 0.0042), 12)), STEEL_ * 0.8, most=0.014); b.put(tri(tube(np.stack([0.1370 * np.cos(t), 0.1370 * np.sin(t), np.full(180, -0.27)], 1), np.full(180, 0.0062), 14)), STEEL_ * 0.85, most=0.014)
    for k in range(6): a = k * TAU / 6 + 0.26; between(b, on(-0.27, a, -0.004), V([math.sin(a) * 0.137, math.cos(a) * 0.137, -0.27]), [(0, 0), (0.0068, 0), (0.0068, 0.30), (0.0048, 0.40), (0.0048, 1)], STEEL_ * 0.7, 18)
    for k in range(4):
        a = k * TAU / 4 + 0.785; o = V([math.sin(a), math.cos(a), 0]); b.put(hose([tuple(on(-0.285, a, -0.003)), tuple(o * 0.118 + [0, 0, -0.325]), tuple(o * 0.1165 + [0, 0, -0.372])], 0.0062, 40, 0, 16), STEEL_ * 0.75); q = on(-0.285, a, 0.0); between(b, q - up(-0.285, a) * 0.002, q + up(-0.285, a) * 0.006, [(0, 0), (0.0135, 0), (0.0135, 0.5), (0.0085, 1), (0, 1)], DARK * 1.6, 28)
        for j in range(4): e = up(-0.285, a); side = np.cross(e, [0, 0, 1]); side /= np.linalg.norm(side); top = np.cross(side, e); c = j * TAU / 4 + 0.785; dome_nut(b, q + e * 0.0012 + (side * math.cos(c) + top * math.sin(c)) * 0.0105, e, 0.0019, STEEL_)
    between(b, (0, 0, -0.335), (0, 0, -0.392), [(0.058, 0), (0.058, 0.10), (0.045, 0.20), (0.034, 0.36), (0.034, 0.58), (0.026, 0.66), (0.019, 0.70), (0.019, 1), (0, 1)], DARK * 1.4, 64); [screw(b, (math.cos(q) * 0.050, math.sin(q) * 0.050, -0.3415), (0, 0, -1), 0.0036) for q in np.arange(8) * TAU / 8]
    # Mast mit Fuß, Kabel und Sensorkopf
    foot = V([0.020, 0.2165, -0.08]); between(b, foot, foot + V([0, 0.012, 0]), [(0, -0.4), (0.0165, -0.4), (0.0165, 0.35), (0.0110, 0.50), (0.0100, 1), (0, 1)], DARK * 1.6, 36); between(b, foot, (0.02, 0.322, -0.08), [(0, 0), (0.0068, 0), (0.0068, 0.55), (0.0078, 0.56), (0.0078, 0.62), (0.0068, 0.63), (0.0068, 1), (0, 1)], STEEL_ * 0.9, 24)
    [screw(b, foot + V([math.cos(q) * 0.0125, 0.0040, math.sin(q) * 0.0125]), (0, 1, 0), 0.0022) for q in np.arange(6) * TAU / 6]
    t = np.linspace(0, 1, 120); b.put(tri(tube(np.stack([0.020 + 0.0092 * np.cos(t * 16), 0.226 + 0.090 * t, -0.08 + 0.0092 * np.sin(t * 16)], 1), np.full(120, 0.0019), 8)), RUBBER * 1.6, most=9)
    c = V([0.02, 0.34, -0.08]); b.put(lathe([(0, -0.030), (0.0100, -0.030), (0.0170, -0.0265), (0.0255, -0.0160), (0.0300, -0.0045), (0.0300, 0.0045), (0.0255, 0.0160), (0.0180, 0.0250), (0.0130, 0.0275), (0.0130, 0.0300), (0, 0.0300)], 60, tuple(c), "y"), DARK * 1.6, dent=0.0002); b.put(lathe([(0.0290, -0.0048), (0.0316, -0.0038), (0.0316, 0.0038), (0.0290, 0.0048)], 60, tuple(c), "y"), BRASS)
    for k in range(6): q = k * TAU / 6 + 0.3; o = V([math.cos(q), 0.0, math.sin(q)]); between(b, c + o * 0.022 + [0, 0.0125, 0], c + o * 0.031 + [0, 0.0165, 0], [(0, 0), (0.0052, 0), (0.0052, 0.75), (0.0040, 0.9), (0, 0.72)], PALE * 0.35, 20)
    # Tragegriff: steht auf Füßen, die Hand greift auf Gummi
    grip = [(0, 0.158, 0.136), (0, 0.205, 0.134), (0, 0.243, 0.122), (0, 0.258, 0.095), (0, 0.262, 0.065), (0, 0.255, 0.036), (0, 0.232, 0.020), (0, 0.214, 0.016)]; b.put(hose(grip, 0.0068, 120, 0, 18), STEEL_ * 0.9); line = curve(grip, 200)
    for i in range(9): p = line[82 + i * 7]; q = line[86 + i * 7]; between(b, p, q, [(0.006, 0), (0.0096, 0.1), (0.0102, 0.5), (0.0096, 0.9), (0.006, 1)], RUBBER * 1.4, 22)
    between(b, on(0.136, 0, -0.002), on(0.136, 0, 0.006), [(0, 0), (0.0150, 0), (0.0150, 0.55), (0.0095, 1), (0, 1)], DARK * 1.6, 30); [screw(b, on(0.136, 0, 0.0022) + V([math.cos(q) * 0.0115, 0, math.sin(q) * 0.0115]), (0, 1, 0), 0.0020) for q in np.arange(4) * TAU / 4 + 0.785]; between(b, (0, 0.2135, 0.015), (0, 0.2235, 0.017), [(0, 0), (0.0130, 0), (0.0130, 0.5), (0.0085, 1), (0, 1)], DARK * 1.6, 30)
    # Gurte um den Auftriebskörper
    for z in (-0.095, 0.015):
        t = np.linspace(-2.25, 2.25, 110); rows = [(-0.006, 0.0), (-0.006, 0.0024), (0.006, 0.0024), (0.006, 0.0)]; P = V([((0.0552 + o) * math.sin(q), 0.165 + (0.0552 + o) * math.cos(q), z + e) for q in t for e, o in rows]); F = [(i * 4 + j, i * 4 + (j + 1) % 4, (i + 1) * 4 + (j + 1) % 4, (i + 1) * 4 + j) for i in range(109) for j in range(4)]; m = tri(Mesh(P, F)); q = m.p[np.asarray(m.f)]; f = np.asarray(m.f); s = np.einsum("ij,ij->", np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), q.mean(1) - [0, 0.165, z]); b.put(Mesh(m.p, f if s > 0 else f[:, ::-1]), DARK * 1.5, most=0.012)
        for s in (-1, 1): between(b, (s * 0.0475, 0.1335, z - 0.009), (s * 0.0475, 0.1335, z + 0.009), [(0, 0), (0.0042, 0), (0.0042, 1), (0, 1)], STEEL_ * 0.8, 14)
    # Bauchkasten mit Kühlrippen, Deckel und Steckern
    b.put(block((0, -0.165, -0.04), (0.0445, 0.0245, 0.100), 0.0070), DARK * 1.5, dent=0.0004, most=0.012, rough=25.0); b.put(block((0, -0.1905, -0.04), (0.0400, 0.0022, 0.094), 0.0015), DARK * 2.0)
    for z in np.linspace(-0.125, 0.045, 18): [b.put(block((s * 0.0455, -0.163, z), (0.0040, 0.0150, 0.0018), 0.0008), DARK * 1.7) for s in (-1, 1)]
    for s in (-1, 1): [screw(b, (s * 0.0345, -0.1925, z), (0, -1, 0), 0.0030) for z in (-0.124, -0.072, -0.008, 0.044)]
    for s in (-1, 1): between(b, (s * 0.022, -0.160, 0.058), (s * 0.022, -0.158, 0.078), [(0.0095, 0), (0.0095, 0.35), (0.0080, 0.42), (0.0080, 0.80), (0.0050, 1), (0, 1)], BRASS * 0.9, 24)
    # Kufen: Druckflaschen auf Profilstreben
    for s in (-1, 1):
        x = s * 0.13; flask(b, x, -0.16, -0.194, 0.154, 0.034, DARK * 1.7)
        for z in (0.08, -0.10):
            top, low = V([s * 0.098, -0.100, z]), V([x, -0.140, z]); a = np.arctan2(top[0], top[1]); top = on(z, a, -0.003); m = tri(lathe([(1, -0.5), (0.86, -0.25), (0.80, 0), (0.86, 0.25), (1.05, 0.5)], 30, (0, 0, 0), "y")); way = low - top; long = np.linalg.norm(way); way /= long; side = np.cross(way, [0, 0, 1]); side /= np.linalg.norm(side); m.p = (top + low) / 2 + m.p[:, :1] * side * 0.0060 + m.p[:, 1:2] * way * long * 1.1 + m.p[:, 2:3] * V([0, 0, 0.0150]); m = outward_from(m, (top + low) / 2); b.put(m, STEEL_ * 0.8, most=0.010)
            t = np.linspace(0, TAU, 110); rows = [(-0.0065, -0.001), (-0.0065, 0.0026), (0.0065, 0.0026), (0.0065, -0.001)]; P = V([(x + (0.034 + o) * math.sin(q), -0.16 + (0.034 + o) * math.cos(q), z + e) for q in t[:-1] for e, o in rows]); n = 109; F = [(i * 4 + j, i * 4 + (j + 1) % 4, (i + 1) % n * 4 + (j + 1) % 4, (i + 1) % n * 4 + j) for i in range(n) for j in range(4)]; m = tri(Mesh(P, F)); q = m.p[np.asarray(m.f)]; f = np.asarray(m.f); e = np.einsum("ij,ij->", np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), q.mean(1) - [x, -0.16, z]); b.put(Mesh(m.p, f if e > 0 else f[:, ::-1]), STEEL_ * 0.75, most=0.010)
            b.put(block((x + s * 0.0375, -0.162, z), (0.0035, 0.0085, 0.0050), 0.0012), STEEL_ * 0.7); screw(b, (x + s * 0.0375, -0.1535, z), (0, 1, 0), 0.0026)
        between(b, (x, -0.16, -0.190), (x, -0.16, -0.222), [(0, 0), (0.0110, 0), (0.0110, 0.25), (0.0075, 0.30), (0.0075, 0.70), (0.0120, 0.72), (0.0120, 0.98), (0, 0.98)], BRASS * 0.9, 28); b.put(hose([(x, -0.151, -0.206), (x * 0.95, -0.130, -0.208), (x * 0.78, -0.106, -0.190), tuple(on(-0.165, s * 2.35, -0.004))], 0.0036, 50, 0, 12), RUBBER * 1.6)
        # Scheinwerfer: Topf mit Kühlrippen, Bügel und Schutzgitter. Die Birne selbst ist ein eigenes Netz
        c = V([s * 0.125, 0.1, 0]); between(b, c + [0, 0, 0.158], c + [0, 0, 0.242], [(0, 0), (0.0150, 0.0), (0.0210, 0.08), (0.0290, 0.24), (0.0300, 0.30), (0.0370, 0.60), (0.0395, 0.82), (0.0420, 0.86), (0.0420, 0.97), (0.0400, 1.0), (0.0372, 1.0), (0.0365, 0.88), (0.0300, 0.55), (0.0180, 0.40), (0, 0.38)], STEEL_ * 0.9, 72, most=0.010)
        for k in range(5): z = 0.178 + 0.0068 * k; r = 0.0312 + 0.0016 * k; b.put(lathe([(r - 0.006, z - 0.0011), (r + 0.0035, z - 0.0011), (r + 0.0035, z + 0.0011), (r - 0.006, z + 0.0011)], 60, (c[0], c[1], 0), "z"), DARK * 1.8, most=0.012)
        for k in (-0.012, 0.012): g = [(c[0] + k, c[1] - 0.0410, 0.236), (c[0] + k, c[1] - 0.030, 0.2595), (c[0] + k, c[1], 0.2670), (c[0] + k, c[1] + 0.030, 0.2595), (c[0] + k, c[1] + 0.0410, 0.236)]; b.put(hose(g, 0.0017, 50, 0, 10), STEEL_)
        g = [(c[0] - 0.0415, c[1], 0.236), (c[0] - 0.030, c[1], 0.2605), (c[0], c[1], 0.2690), (c[0] + 0.030, c[1], 0.2605), (c[0] + 0.0415, c[1], 0.236)]; b.put(hose(g, 0.0017, 50, 0, 10), STEEL_)
        a = s * 0.86; root = on(0.145, a, -0.002); between(b, root, c + [0, 0, 0.185] - V([s * 0.010, 0.012, 0]), [(0.0150, 0), (0.0150, 0.10), (0.0090, 0.22), (0.0082, 1)], DARK * 1.7, 26); [screw(b, root + V([0, 0, z]) + V([math.cos(a), -math.sin(a), 0]) * k * 0.0085 + up(0.145, a) * 0.0025, up(0.145, a), 0.0020) for z in (-0.008, 0.008) for k in (-1, 1)]
        b.put(hose([tuple(c + [0, 0, 0.160]), tuple(c + [0, 0.010, 0.140]), tuple(on(0.118, s * 0.62, 0.012)), tuple(on(0.112, s * 0.52, -0.003))], 0.0032, 50, 0, 12), RUBBER * 1.6)
        # Greifarm: Schulter, Oberarm mit Kolben, Ellenbogen, Unterarm, Handgelenk, Klaue
        sh, el, wr = V([s * 0.085, -0.14, 0.15]), V([s * 0.128, -0.212, 0.265]), V([s * 0.092, -0.236, 0.375]); belly = V([s * 0.036, -0.166, 0.047])
        side = np.cross(el - sh, wr - el); side /= np.linalg.norm(side)
        for p, r, h in ((sh, 0.0240, 0.0235), (el, 0.0195, 0.0190), (wr, 0.0150, 0.0140)):
            between(b, p - side * h, p + side * h, [(0, 0), (r * 0.62, 0), (r * 0.66, 0.04), (r * 0.66, 0.10), (r * 0.95, 0.12), (r, 0.16), (r, 0.44), (r * 0.90, 0.46), (r * 0.90, 0.54), (r, 0.56), (r, 0.84), (r * 0.95, 0.88), (r * 0.66, 0.90), (r * 0.66, 0.96), (r * 0.62, 1), (0, 1)], DARK * 1.7, 48, most=0.008); [screw(b, p + side * h * k, side * k, r * 0.24) for k in (-1, 1)]
        between(b, belly, sh, [(0, 0), (0.0100, 0), (0.0100, 0.12), (0.0082, 0.15), (0.0082, 1)], STEEL_ * 0.8, 22)
        arm = lambda a, c, r: between(b, a, c, [(r * 0.8, 0), (r * 1.15, 0.12), (r * 1.15, 0.24), (r, 0.27), (r, 0.74), (r * 1.15, 0.77), (r * 1.15, 0.88), (r * 0.8, 1)], PALE * 0.85, 30, dent=0.0002)
        arm(sh, el, 0.0125); arm(el, wr, 0.0100)
        for a, c, r in ((sh, el, 0.0048), (el, wr, 0.0040)):   # Hydraulikkolben daneben
            way = (c - a); n = np.cross(way, side); n /= np.linalg.norm(n); n = n if n[1] > 0 else -n; q0, q1 = a + way * 0.16 + n * r * 4.0, a + way * 0.86 + n * r * 4.0; between(b, q0, q1, [(0, 0), (r * 1.5, 0), (r * 1.5, 0.06), (r * 1.5, 0.52), (r * 1.7, 0.53), (r * 1.7, 0.58), (r * 0.7, 0.585), (r * 0.7, 1), (0, 1)], STEEL_, 20); [between(b, a + way * t + n * r * 1.2, a + way * t + n * r * 5.4, [(0, 0), (r * 1.1, 0), (r * 1.1, 1), (0, 1)], DARK * 1.8, 14) for t in (0.18, 0.84)]
        out = V([s, 0, 0]); b.put(hose([tuple(belly + [s * 0.010, 0.004, 0.02]), tuple(sh + out * 0.026 + [0, -0.004, 0]), tuple((sh + el) / 2 + out * 0.024 + [0, -0.012, 0]), tuple(el + out * 0.025), tuple((el + wr) / 2 + out * 0.018 + [0, -0.004, 0]), tuple(wr + out * 0.012 + [0, 0.004, -0.004])], 0.0032, 110, 0, 12), RUBBER * 1.7)
        between(b, wr, wr + V([0, -0.004, 0.030]), [(0.0090, 0.2), (0.0125, 0.42), (0.0125, 0.72), (0.0105, 0.78), (0.0105, 1), (0, 1)], STEEL_ * 0.8, 28)
        for f in (-1, 1):   # Finger mit Zähnen
            base = wr + V([f * 0.0100, -0.0045, 0.026]); mid = base + V([f * 0.0130, -0.001, 0.0230]); tip = base + V([f * 0.0015, -0.003, 0.0520]); c = curve([tuple(base), tuple((base + mid) / 2 + V([f * 0.004, 0, 0])), tuple(mid), tuple((mid + tip) / 2 + V([f * 0.0035, 0, 0.002])), tuple(tip)], 26); wide = np.interp(np.linspace(0, 1, 26), [0, 0.3, 1], [0.0085, 0.0095, 0.0050]); thick = np.interp(np.linspace(0, 1, 26), [0, 0.4, 1], [0.0045, 0.0042, 0.0022]); tan = np.gradient(c, axis=0); tan /= np.linalg.norm(tan, axis=1)[:, None]; y = V([0, 1.0, 0]); nor = np.cross(tan, y); nor /= np.linalg.norm(nor, axis=1)[:, None]; k = 14; P = []
            for i in range(26):
                for j in range(k): q = j * TAU / k; cc, ss = math.cos(q), math.sin(q); P.append(c[i] + y * wide[i] * np.sign(cc) * abs(cc) ** 0.6 + nor[i] * thick[i] * np.sign(ss) * abs(ss) ** 0.6)
            F = [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(25) for j in range(k)] + [tuple(range(k)), tuple(25 * k + j for j in range(k))[::-1]]; b.put(outward_from(Mesh(V(P), F), c.mean(0)), STEEL_ * 0.75, most=0.006)
            for i in range(6): q = c[15 + i * 2]; b.put(block(tuple(q - V([f * 0.0036, 0, 0])), (0.0016, 0.0044, 0.0011), 0.0004), DARK * 2.0)
            between(b, base - y * 0.0105, base + y * 0.0105, [(0, 0), (0.0042, 0), (0.0042, 1), (0, 1)], DARK * 2.0, 16)
    inner(b)
    b.store("drone_gear", 330000, 0.05)


def make_blades():
    """Vier gewölbte Blätter mit Nabe. Achse z, Mitte im Nullpunkt"""
    b = Yard(); R = 0.1015; b.put(lathe([(0, 0.026), (0.018, 0.026), (0.0245, 0.020), (0.0250, 0.0), (0.0235, -0.020), (0.0170, -0.034), (0.0080, -0.043), (0, -0.045)], 48, (0, 0, 0), "z"), BRASS * 0.9, most=0.008); rows, cols = 36, 20; s = np.linspace(0, 1, rows); u = np.linspace(-1, 1, cols); r = 0.020 + (R - 0.020) * s; wide = 0.0265 * (0.62 + 1.35 * s - 0.42 * s ** 2) * np.sqrt(np.clip(1 - np.clip((s - 0.60) / 0.40, 0, 1) ** 2.2, 0.0008, 1)); pitch = np.arctan2(0.150 / TAU, r); skew = 0.42 * s ** 2; thick = 0.0052 * (1 - s) ** 1.2 + 0.0012
    for k in range(4):
        parts = []
        for way in (1, -1):
            a = u[None] * wide[:, None]; h = way * thick[:, None] * np.clip(1 - u[None] ** 2, 0, 1) ** 0.65 * 0.5 + 0.11 * wide[:, None] * (1 - u[None] ** 2); z = a * np.sin(pitch)[:, None] + h * np.cos(pitch)[:, None] - 0.006 * s[:, None]; side = a * np.cos(pitch)[:, None] - h * np.sin(pitch)[:, None]; q = k * TAU / 4 + side / r[:, None] + skew[:, None]; parts.append(np.stack([r[:, None] * np.cos(q), r[:, None] * np.sin(q), z], 2).reshape(-1, 3))
        n = rows * cols; f = [q for i in range(rows - 1) for j in range(cols - 1) for q in ((i * cols + j, i * cols + j + 1, (i + 1) * cols + j + 1, (i + 1) * cols + j), (n + i * cols + j, n + (i + 1) * cols + j, n + (i + 1) * cols + j + 1, n + i * cols + j + 1))]; b.put(outward(Mesh(np.concatenate(parts), f)), BRASS, most=0.007)
    b.done = [(p, c * [0.62, 0.60, 0.62], f, g) for p, c, f, g in b.done]; b.store("drone_blades", 40000, 0.04)


if __name__ == "__main__":
  for job in wanted or ["hull", "gear", "blades"]: globals()[f"make_{job}"]()
