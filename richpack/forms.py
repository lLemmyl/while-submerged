"""Baut die feinen Formen für die Stufe „Tiefsee“: Korallen, Schwämme, Pflanzen und Felsen mit allen Poren und Polypen.
blender -b -P richpack/forms.py -- ZIELORDNER FELSENORDNER name [name …]     danach: py -3.11 richpack/pack.py ZIELORDNER"""
import json
import math
import os
import random
import sys

import bpy
import numpy as np
from mathutils.kdtree import KDTree

OUT, STONES, *NAMES = sys.argv[sys.argv.index("--") + 1:]
TAU = math.tau


# ---- Rauschen, für ganze Listen von Punkten zugleich
def _hash(i, seed):
    n = (i[..., 0].astype(np.int64) * 73856093) ^ (i[..., 1].astype(np.int64) * 19349663) ^ (i[..., 2].astype(np.int64) * 83492791) ^ (seed * 2654435761)
    n = (n ^ (n >> 13)) * 1274126177 & 0x7FFFFFFF
    n = (n ^ (n >> 16)) * 69069 & 0x7FFFFFFF
    return ((n >> 7) & 0xFFFF) / 65535.0


def noise(p, seed=0):
    i = np.floor(p).astype(np.int64); f = p - i; u = f * f * f * (f * (f * 6 - 15) + 10); out = np.zeros(len(p))
    for c in range(8):
        o = np.array([c & 1, c >> 1 & 1, c >> 2 & 1]); w = np.prod(np.where(o, u, 1 - u), axis=1)
        out += w * (_hash(i + o, seed) * 2 - 1)
    return out


def fbm(p, octaves=4, seed=0):
    s = np.zeros(len(p)); a = 0.5
    for k in range(octaves):
        s += a * noise(p, seed + k); p = p * 2.03 + 11.7; a /= 2
    return s


def cells(p, seed=0, even=0.8):
    """Abstand zum nächsten und übernächsten Punkt, Zufallszahl des nächsten"""
    i = np.floor(p).astype(np.int64); f = p - i; one = np.full(len(p), 9.0); two = one.copy(); mark = np.zeros(len(p))
    for x in (-1, 0, 1):
        for y in (-1, 0, 1):
            for z in (-1, 0, 1):
                o = np.array([x, y, z]); q = np.stack([_hash(i + o, seed + 31 * k) for k in range(3)], 1) * even + (1 - even) / 2
                d = np.sqrt(((o + q - f) ** 2).sum(1)); near = d < one
                two = np.where(near, one, np.minimum(two, d)); mark = np.where(near, _hash(i + o, seed + 7), mark); one = np.where(near, d, one)
    return one, two, mark


class Dice:
    """Zufall mit fester Folge"""
    def __init__(self, seed): self.r = random.Random(seed)
    def uniform(self, a, b, size): return np.array([self.r.uniform(a, b) for _ in range(int(np.prod(size)))]).reshape(size)
    def normal(self, mid, wide, size): return np.array([self.r.gauss(mid, wide) for _ in range(int(np.prod(size)))]).reshape(size)


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


# ---- Netze. Überall gilt: y zeigt nach oben, wie im Spiel
class Mesh:
    def __init__(self, points, faces, tip=None):
        self.p = np.asarray(points, float); self.f = [tuple(map(int, q)) for q in faces] if not isinstance(faces, np.ndarray) else faces
        self.tip = np.zeros(len(self.p)) if tip is None else np.asarray(tip, float)

    def object(self):
        m = bpy.data.meshes.new("m"); m.from_pydata(self.p.tolist(), [], self.f.tolist() if isinstance(self.f, np.ndarray) else self.f); m.update()
        o = bpy.data.objects.new("o", m); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o
        for other in bpy.context.selected_objects: other.select_set(False)
        o.select_set(True); return o


def join(parts):
    p, f, t, n = [], [], [], 0
    for m in parts:
        p.append(m.p); t.append(m.tip); f += [tuple(int(i) + n for i in q) for q in m.f]; n += len(m.p)
    return Mesh(np.concatenate(p), f, np.concatenate(t))


def read(o):
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); m.calc_loop_triangles()
    p = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get("co", p); f = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get("vertices", f)
    e.to_mesh_clear(); return p.reshape(-1, 3).astype(float), f.reshape(-1, 3)


def change(mesh, *modifiers, carry=True):
    """Lässt Blender ein Netz umbauen. carry: Die Werte `tip` wandern zum nächsten neuen Punkt mit"""
    o = mesh.object()
    for kind, settings in modifiers:
        m = o.modifiers.new(kind, kind)
        for k, v in settings.items(): setattr(m, k, v)
    p, f = read(o); bpy.data.objects.remove(o); out = Mesh(p, f)
    if carry and len(p):
        tree = KDTree(len(mesh.p))
        for i, q in enumerate(mesh.p): tree.insert(q, i)
        tree.balance(); out.tip = mesh.tip[[tree.find(q)[1] for q in p]]
    return out


melt = lambda mesh, size, carry=True: change(mesh, ("REMESH", {"mode": "VOXEL", "voxel_size": size, "use_smooth_shade": True}), ("SMOOTH", {"factor": 0.5, "iterations": 2}), carry=carry)
def slim(mesh, triangles):
    return mesh if len(mesh.f) <= triangles else change(mesh, ("DECIMATE", {"ratio": triangles / len(mesh.f)}))


def normals(mesh):
    a, b, c = (mesh.p[mesh.f[:, k]] for k in range(3)); n = np.cross(b - a, c - a); out = np.zeros_like(mesh.p)
    for k in range(3): np.add.at(out, mesh.f[:, k], n)
    return out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-12)


def push(mesh, amount):
    mesh.p = mesh.p + normals(mesh) * amount[:, None]; return mesh


def tube(points, radii, sides=8, tips=None, cap=True):
    """Rohr durch Punkte. Das Ende ist rund"""
    q = np.asarray(points, float); r = np.asarray(radii, float); t = np.linspace(0, 1, len(q)) if tips is None else np.asarray(tips, float)
    if cap:
        d = q[-1] - q[-2]; d /= np.linalg.norm(d) + 1e-9; e = r[-1]
        q = np.concatenate([q, [q[-1] + d * e * 0.55, q[-1] + d * e * 0.9]]); r = np.concatenate([r, [e * 0.8, e * 0.35]]); t = np.concatenate([t, [t[-1]] * 2])
    way = np.gradient(q, axis=0); way /= np.linalg.norm(way, axis=1, keepdims=True) + 1e-9; side = np.cross(way[0], [0.31, 0.17, 0.93]); side /= np.linalg.norm(side)
    p, a = [], np.arange(sides) * TAU / sides
    for k in range(len(q)):
        side = side - way[k] * side.dot(way[k]); side /= np.linalg.norm(side) + 1e-9; other = np.cross(way[k], side)
        p.append(q[k] + r[k] * (np.cos(a)[:, None] * side + np.sin(a)[:, None] * other))
    n = len(q); p = np.concatenate(p); f = [(k * sides + i, k * sides + (i + 1) % sides, (k + 1) * sides + (i + 1) % sides, (k + 1) * sides + i) for k in range(n - 1) for i in range(sides)]
    f += [tuple(range(sides))[::-1], tuple(range((n - 1) * sides, n * sides))]; return Mesh(p, f, np.repeat(t, sides))


def colonize(targets, starts, step, reach, kill, rounds=400, seed=1, lift=0.0):
    """Wächst wie eine Koralle dem Licht entgegen: Jeder Punkt im Raum zieht den nächsten Ast an"""
    rnd = Dice(seed); nodes = [np.array(s, float) for s in starts]; parent = list(range(-1, len(nodes) - 1)); left = np.asarray(targets, float)
    for _ in range(rounds):
        if not len(left): break
        n = np.array(nodes); d = np.linalg.norm(left[:, None] - n[None], axis=2); near = d.argmin(1); far = d.min(1); fresh = []
        for k in np.unique(near[far < reach]):
            w = left[(near == k) & (far < reach)] - n[k]; w = (w / (np.linalg.norm(w, axis=1, keepdims=True) + 1e-9)).sum(0) + rnd.normal(0, 0.12, 3) + [0, lift, 0]; q = n[k] + w / (np.linalg.norm(w) + 1e-9) * step
            if np.linalg.norm(n - q, axis=1).min() > step * 0.35: fresh.append((q, k))
        if not fresh: break
        for q, k in fresh: nodes.append(q); parent.append(int(k))
        left = left[np.linalg.norm(left[:, None] - np.array(nodes)[None], axis=2).min(1) > kill]
    return np.array(nodes), parent


def limbs(nodes, parent, thin, power=2.4, most=1.0, sides=8, fat=1.0):
    """Macht aus dem Gewachsenen Rohre: Jeder Ast ist so dick, wie es alle seine Zweige zusammen verlangen"""
    n = len(nodes); kids = [[] for _ in range(n)]
    for i, k in enumerate(parent):
        if k >= 0: kids[k].append(i)
    r = np.zeros(n); deep = np.zeros(n)
    for i in range(n - 1, -1, -1):
        r[i] = thin if not kids[i] else sum(r[k] ** power for k in kids[i]) ** (1 / power)
        deep[i] = 0 if not kids[i] else max(deep[k] for k in kids[i]) + 1
    r = np.minimum(r * fat, most); tip = 1 - deep / max(1, deep.max()); parts = []
    for i in range(n):
        for k in kids[i]:
            if parent[i] >= 0 and k == max(kids[i], key=lambda j: r[j]): continue
            path = [i, k]
            while kids[path[-1]]: path.append(max(kids[path[-1]], key=lambda j: r[j]))
            q = nodes[path].copy(); rr = r[path].copy(); rr[0] = min(rr[0], rr[1] * 1.15)
            if len(q) > 3: q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
            parts.append(tube(q, rr, sides, tip[path]))
    return parts


def shade(mesh, samples=48, floor=True, reach=0.35):
    """Wie viel Licht in jede Vertiefung fällt"""
    o = mesh.object(); s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.samples = samples; s.cycles.device = "CPU"; s.world = s.world or bpy.data.worlds.new("w"); s.world.light_settings.distance = reach
    m = bpy.data.materials.new("m"); o.data.materials.append(m); layer = o.data.color_attributes.new("ao", "FLOAT_COLOR", "POINT"); o.data.color_attributes.active_color = layer; plane = None
    if floor:
        plane = Mesh([(-3, 0, -3), (3, 0, -3), (3, 0, 3), (-3, 0, 3)], [(0, 1, 2, 3)]).object(); o.select_set(True); plane.select_set(False); bpy.context.view_layer.objects.active = o
    s.render.bake.target = "VERTEX_COLORS"; bpy.ops.object.bake(type="AO"); c = np.empty(len(mesh.p) * 4, np.float32); layer.data.foreach_get("color", c); bpy.data.objects.remove(o)
    if plane: bpy.data.objects.remove(plane)
    return np.clip(c.reshape(-1, 4)[:, 0], 0, 1)


def save(name, mesh, color):
    color = np.asarray(color, float); color = np.repeat(color[:, None], 3, 1) if color.ndim == 1 else color
    np.savez(f"{OUT}/{name}.npz", p=mesh.p.astype(np.float32), n=normals(mesh).astype(np.float32), c=np.clip(color, 0, 1).astype(np.float32), f=np.asarray(mesh.f, np.uint32))
    print("FORM", name, len(mesh.p), "Ecken", len(mesh.f), "Dreiecke", np.round(mesh.p.min(0), 2), np.round(mesh.p.max(0), 2), flush=True)


# ---- Korallen
def polyps(mesh, size, high, seed=0, cup=0.5):
    """Setzt überall kleine Becher auf: außen ein Wulst, in der Mitte ein Loch. Gibt zurück, wie tief jeder Punkt sitzt"""
    d, _, m = cells(mesh.p / size, seed, 0.62); bump = np.sqrt(np.clip(1 - (d / 0.52) ** 2, 0, 1)); hole = smooth(d, 0.20, 0.08); push(mesh, high * (bump * (0.7 + 0.6 * m) - hole * cup)); return bump * 0.5 + 0.5 - hole * 0.6


def finish(name, mesh, tips, deep=None, low=0.25, power=1.6, reach=0.3, floor=True):
    a = shade(mesh, reach=reach, floor=floor); c = (low + (1 - low) * np.clip(tips, 0, 1) ** power) * (0.30 + 0.70 * a)
    save(name, mesh, c if deep is None else c * (0.55 + 0.45 * np.clip(deep, 0, 1)))


def two(mesh, values, triangles):
    """Vereinfacht und nimmt zwei Werte je Punkt mit"""
    tip = mesh.tip.copy(); mesh.tip = np.arange(len(tip), dtype=float); m = slim(mesh, triangles); i = m.tip.astype(int); m.tip = tip[i]; return m, values[i]


def make_branch1():
    rnd = random.Random(3); parts = []

    def grow(at, way, long, r0, left, t0):
        n = 7; q, w = [np.array(at, float)], np.array(way, float); bend = np.array([rnd.uniform(-1, 1), 0.9, rnd.uniform(-1, 1)]) * 0.10
        for _ in range(n - 1): w = w + bend + np.array([rnd.uniform(-1, 1) for _ in range(3)]) * 0.07; w /= np.linalg.norm(w); q.append(q[-1] + w * long / (n - 1))
        t1 = min(1, t0 + 0.27); r1 = r0 * (0.74 if left else 0.55); parts.append(tube(q, np.linspace(r0, r1, n), 10, np.linspace(t0, t1 if left else 1, n)))
        if not left: return
        for _ in range(rnd.choice([1, 2, 2])):
            k = rnd.randint(3, n - 1); a = rnd.uniform(0, TAU); d = w + np.array([math.cos(a), 0.18, math.sin(a)]) * rnd.uniform(0.6, 0.95); d[1] = max(d[1], 0.10); d /= np.linalg.norm(d)
            grow(q[k], d, long * rnd.uniform(0.62, 0.92), r1 * 0.95, left - 1, t0 + 0.27 * k / n)
        grow(q[-1], w, long * 0.8, r1, left - 1, t1)
    for i in range(5):
        a = i * TAU / 5 + rnd.uniform(-0.4, 0.4); grow((0.03 * math.cos(a), -0.06, 0.03 * math.sin(a)), (math.cos(a) * 0.7, 0.8, math.sin(a) * 0.7), 0.31, 0.046, 3, 0)
    parts.append(tube([(0, -0.10, 0), (0.004, -0.02, 0.003), (0.0, 0.030, 0.0), (0, 0.075, 0)], [0.21, 0.175, 0.115, 0.055], 28, [0, 0, 0, 0.02]))   # der Fuß, mit dem sie auf dem Stein festgewachsen ist
    m = melt(join(parts), 0.0058); push(m, fbm(m.p * 9, 3, 5) * (0.006 + 0.030 * smooth(m.p[:, 1], 0.09, 0.0))); m, deep = two(m, polyps(m, 0.025, 0.0085, 2), 110000); finish("branch1", m, m.tip, deep)


def make_branch2():
    r = Dice(8); q = r.uniform(-1, 1, (2600, 3)) * [0.62, 0.55, 0.62] + [0, 0.55, 0]; e = np.sqrt((q[:, 0] / 0.62) ** 2 + ((q[:, 1] - 0.45) / 0.68) ** 2 + (q[:, 2] / 0.62) ** 2); q = q[(e < 1) & (e > 0.55) & (q[:, 1] > 0.12)][:620]
    nodes, parent = colonize(q, [(0, -0.06, 0), (0, 0.0, 0), (0, 0.06, 0)], 0.045, 0.75, 0.075, seed=2, lift=0.25)
    parts = limbs(nodes, parent, 0.0125, 2.7, 0.05); parts.append(tube([(0, -0.10, 0), (0.004, -0.02, 0.003), (0.0, 0.030, 0.0), (0, 0.075, 0)], [0.21, 0.175, 0.115, 0.055], 28, [0, 0, 0, 0.02]))   # der Fuß, mit dem sie auf dem Stein festgewachsen ist
    m = melt(join(parts), 0.0058); push(m, fbm(m.p * 14, 3, 3) * (0.006 + 0.022 * smooth(m.p[:, 1], 0.09, 0.0))); m, deep = two(m, polyps(m, 0.020, 0.0045, 5), 110000); finish("branch2", m, m.tip, deep)


def make_fan():
    r = Dice(5); q = r.uniform(0, 1, (5200, 2)); x = (q[:, 0] - 0.5) * 1.5; y = q[:, 1] * 1.28 + 0.08; edge = 0.70 * np.sin(np.clip((y - 0.02) / 1.36, 0, 1) * math.pi) ** 0.62 * (1 + 0.12 * np.sin(y * 9)); keep = np.abs(x) < edge; x, y = x[keep][:2100], y[keep][:2100]
    nodes, parent = colonize(np.stack([x, y, np.zeros_like(x)], 1), [(0, -0.06, 0), (0, 0.0, 0), (0, 0.05, 0)], 0.020, 0.42, 0.024, rounds=160, seed=4)
    nodes[:, 2] = fbm(np.stack([nodes[:, 0] * 2.1, nodes[:, 1] * 1.7, nodes[:, 0] * 0], 1), 3, 9) * 0.30 * smooth(nodes[:, 1], 0.0, 0.6)
    m = join(limbs(nodes, parent, 0.0042, 2.5, 0.032, sides=6)); m = melt(m, 0.0042); push(m, fbm(m.p * 40, 2, 3) * 0.0016); d, _, _ = cells(m.p / 0.011, 3); push(m, np.clip(1 - d / 0.4, 0, 1) * 0.0018)
    m, deep = two(m, np.ones(len(m.p)), 120000); finish("fan", m, np.maximum(m.tip, smooth(m.p[:, 1], 0.05, 0.9) * 0.8), None, reach=0.1)


def ball(level):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=level, radius=1); o = bpy.context.object; p, f = read(o); bpy.data.objects.remove(o); return Mesh(p, f)


def maze(p, wave, seed=1, size=1.3, grid=176, rounds=26):
    """Windungen wie auf einer Hirnkoralle: Benachbartes zieht sich an, etwas weiter Entferntes stößt sich ab"""
    r = Dice(seed); k = np.sqrt(sum(np.meshgrid(*[np.fft.fftfreq(grid, size / grid) ** 2] * 2 + [np.fft.rfftfreq(grid, size / grid) ** 2], indexing="ij"))).astype(np.float32); band = np.exp(-((k - 1 / wave) * wave / 0.22) ** 2).astype(np.float32)
    u = _hash(np.stack(np.meshgrid(*[np.arange(grid)] * 3, indexing="ij"), -1), seed).astype(np.float32) - 0.5
    for _ in range(rounds): u = np.fft.irfftn(np.fft.rfftn(u) * band, s=u.shape).astype(np.float32); u = np.tanh(u / (u.std() + 1e-6) * 1.6)
    q = (p / size + 0.5) * (grid - 1); i = np.clip(np.floor(q).astype(int), 0, grid - 2); f = q - i; out = 0
    for c in range(8):
        o = np.array([c & 1, c >> 1 & 1, c >> 2 & 1]); out = out + np.prod(np.where(o, f, 1 - f), axis=1) * u[tuple((i + o).T)]
    return out


def make_brain():
    m = ball(8); d = m.p.copy(); base = 0.5 * (1 + fbm(d * 1.4 + 3, 3, 2) * 0.30); m.p = d * base[:, None]; m.p[:, 1] *= 0.8
    u = maze(m.p, 0.062, 4); ridge = smooth(np.abs(u), 0.0, 0.85) ** 0.75; m.f = np.asarray(m.f); ripple = np.sin(fbm(m.p * 26, 2, 8) * 40) * 0.0012
    push(m, (ridge - 0.7) * 0.024 + ripple * ridge + fbm(m.p * 30, 3, 6) * 0.004); m.tip = ridge; m, deep = two(m, ridge, 110000); a = shade(m, reach=0.12); save("brain", m, (0.24 + 0.76 * deep) * (0.35 + 0.65 * a))


def make_star():   # große Sternkoralle: Buckel voller Kelche
    m = ball(8); d = m.p.copy(); one, _, _ = cells(d * 1.9 + 4, 3); m.p = d * (0.46 * (1 + fbm(d * 1.2 + 9, 3, 3) * 0.35 + 0.30 * (0.55 - one)))[:, None]; m.p[:, 1] *= 0.85; m.f = np.asarray(m.f)
    a, b, _ = cells(m.p / 0.036, 6, 0.55); rim = smooth(a, 0.16, 0.36) * smooth(b - a, 0.02, 0.22); push(m, (rim - 0.5) * 0.013 - smooth(a, 0.16, 0.05) * 0.006 + fbm(m.p * 34, 2, 5) * 0.003)
    m.tip = rim; m, deep = two(m, rim, 110000); s = shade(m, reach=0.12); save("star", m, (0.30 + 0.70 * deep) * (0.35 + 0.65 * s))


def make_table():
    rnd = random.Random(2); parts = [tube([(0, -0.12, 0), (0.02, 0.05, 0), (0.0, 0.25, 0.01), (0, 0.42, 0)], [0.13, 0.085, 0.075, 0.12], 14, [0, 0, 0.1, 0.2])]; twigs = []
    for k in range(3):
        big = 0.62 - k * 0.14; cx, cz, y0 = (rnd.random() - 0.5) * 0.3, (rnd.random() - 0.5) * 0.3, 0.3 + k * 0.17
        parts.append(tube([(0, y0 - 0.14, 0), (cx * 0.5, y0 - 0.05, cz * 0.5), (cx, y0, cz)], [0.07, 0.06, 0.09], 10, [0.1, 0.1, 0.2]))
        rim = lambda a: big * (1 + 0.13 * math.sin(a * 3 + k * 2 + 2) + 0.06 * math.sin(a * 7 + k))
        # die Platte: ein Geflecht flacher Äste, die nach außen laufen und sich verzweigen
        q = [(r * math.cos(a), r * math.sin(a)) for a, r in ((rnd.uniform(0, TAU), math.sqrt(rnd.random())) for _ in range(1500))]; q = np.array([(x * rim(math.atan2(z, x)), 0, z * rim(math.atan2(z, x))) for x, z in q])
        nodes, parent = colonize(q, [(0, 0, 0)], 0.026, 0.5, 0.027, seed=k + 3); far = np.hypot(nodes[:, 0], nodes[:, 2]) / big; nodes[:, 1] = far ** 2 * 0.075 + fbm(nodes * 4 + k, 2, 4) * 0.035; nodes += [cx, y0 + 0.02, cz]
        for m in limbs(nodes, parent, 0.0105, 3.0, 0.028, sides=8): m.tip = np.clip(np.hypot(m.p[:, 0] - cx, m.p[:, 2] - cz) / big, 0, 1) * 0.55; parts.append(m)
        for i, n in enumerate(nodes):
            for _ in range(2):
                out = np.array([n[0] - cx, 0, n[2] - cz]); far = np.linalg.norm(out) / big; at = n + np.array([rnd.uniform(-1, 1), 0, rnd.uniform(-1, 1)]) * 0.016; w = np.array([0, 1.0, 0]) + out / big * 0.9 * far ** 2 + np.array([rnd.uniform(-1, 1), 0, rnd.uniform(-1, 1)]) * 0.28; w /= np.linalg.norm(w); h = rnd.uniform(0.026, 0.055)
                twigs.append(tube([at, at + w * h * 0.5, at + w * h], [0.0085, 0.0075, 0.0055], 6, [0.4, 0.75, 1]))
    m = melt(join(parts + twigs), 0.0056); push(m, fbm(m.p * 45, 2, 3) * 0.003); m, _ = two(m, m.tip, 130000); a = shade(m, reach=0.12); save("table", m, (0.36 + 0.64 * m.tip ** 1.4) * (0.35 + 0.65 * a))


def make_sponge():
    rnd = random.Random(4); parts = []
    for i in range(8):
        h, r, a = 0.35 + rnd.random() * 0.5, 0.062 + rnd.random() * 0.04, i * 2.4; far = 0.1 + rnd.random() * 0.15 if i else 0; lean = np.array([math.cos(a), 0, math.sin(a)]) * 0.26; n, sides = 40, 56; ph = rnd.random() * 9
        p, t = [], []; ys = np.concatenate([np.linspace(0, 1, n), np.linspace(1, 0.35, n // 2)])
        for j, y in enumerate(ys):
            inner = j >= n; w = r * (0.72 + 0.34 * y ** 0.8 + 0.05 * math.sin(y * 9 + ph)) * (1 if not inner else 0.74 - 0.25 * (1 - y)); b = np.arange(sides) * TAU / sides; w = w * (1 + 0.07 * np.sin(b * 2 + y * 3 + ph) + 0.035 * np.sin(b * 5 - y * 7)); mid = np.array([math.cos(a) * far, -0.05, math.sin(a) * far]) + lean * (y * h) ** 1.35 * 1.2 + np.array([math.sin(y * 4 + ph), 0, math.cos(y * 3.3 + ph)]) * 0.012 * y
            top = 0.012 * np.sin(b * 3 + ph) * smooth(np.array([y]), 0.8, 1)[0]; p.append(np.stack([mid[0] + np.cos(b) * w, mid[1] + y * h + top, mid[2] + np.sin(b) * w], 1)); t += [(-0.0 if inner else y)] * sides
        k = len(ys); f = [(x * sides + c, x * sides + (c + 1) % sides, (x + 1) * sides + (c + 1) % sides, (x + 1) * sides + c) for x in range(k - 1) for c in range(sides)] + [tuple(range(sides))[::-1], tuple(range((k - 1) * sides, k * sides))]; parts.append(Mesh(np.concatenate(p), [q[::-1] for q in f], t))
    bump = ball(4); bump.p = bump.p * [0.24, 0.075, 0.24] + [0.02, -0.02, 0]; parts.append(bump); m = melt(join(parts), 0.0062)
    a, _, lot = cells(m.p * [1, 0.75, 1] / 0.026 + 0.35 * fbm(m.p * 30, 5, 2)[:, None], 3); knob = np.clip(1 - a / 0.62, 0, 1) ** 1.6 * (0.45 + 0.75 * lot); fold = fbm(m.p * [16, 3.2, 16], 7, 3); ridge = np.clip(0.35 + 0.9 * knob + 0.5 * fold, 0, 1); push(m, knob * 0.0085 + fold * 0.012 + fbm(m.p * 55, 3, 3) * 0.0035)   # weiche Höcker und Längsfalten, wie bei Röhrenschwämmen
    c, _, mark = cells(m.p / 0.013, 9); pore = smooth(c, 0.30, 0.10) * (mark > 0.35); push(m, -pore * 0.004)
    m, deep = two(m, ridge * (1 - 0.7 * pore), 110000); finish("sponge", m, m.tip, 0.35 + 0.65 * deep, 0.34, 1.6, reach=0.22)


def make_starfish():
    """Seestern: fünf ungleich gebogene Arme, eine Spitze hebt sich. Oben ein Pflaster aus Kalkplatten: große Stachelknöpfe in Reihen, dazwischen kleine Körner, am Rand zwei Reihen Platten und kurze Stacheln"""
    A = np.arange(5) * TAU / 5 + np.array([0.0, 0.07, -0.06, 0.05, -0.04]); L = np.array([0.198, 0.186, 0.202, 0.170, 0.194]); B = np.array([0.32, -0.20, 0.12, 0.38, -0.34]); mids = []; parts = []
    for a, l, bend, up in zip(A, L, B, (0, 0, 0.018, 0, 0.004)):
        t = np.linspace(0, 1, 15); an = a + bend * t ** 1.7; q = np.stack([np.cos(an) * l * t, 0.013 * (1 - t) ** 0.8 + up * t ** 5 + 0.0015, np.sin(an) * l * t], 1); mids.append(q); parts.append(tube(q, 0.0490 * (1 - t) ** 0.72 * (1 - 0.18 * np.sin(math.pi * t)) + 0.0085, 20, np.linspace(0.6, 1, 15)))
    m = melt(join(parts), 0.0024); m.p[:, 1] *= 0.60; low = m.p[:, 1] < -0.003; m.p[low, 1] = -0.003 + (m.p[low, 1] + 0.003) * 0.18; p = m.p; nn = normals(m); far = np.full(len(p), 9.0); along = np.zeros(len(p)); side = np.zeros(len(p))
    for q in mids:
        for i in range(14):
            d = q[i + 1] - q[i]; w = p - q[i]; s = np.clip((w[:, 0] * d[0] + w[:, 2] * d[2]) / (d[0] ** 2 + d[2] ** 2), 0, 1); e = np.hypot(w[:, 0] - s * d[0], w[:, 2] - s * d[2]); near = e < far; along = np.where(near, (i + s) / 14, along); side = np.where(near, w[:, 0] * d[2] - w[:, 2] * d[0], side) if False else np.where(near, np.sign(w[:, 0] * d[2] - w[:, 2] * d[0]), side); far = np.where(near, e, far)
    wide = 0.0490 * (1 - along) ** 0.72 * (1 - 0.18 * np.sin(math.pi * along)) + 0.0085; out = np.clip(far / wide, 0, 1.2); top = smooth(nn[:, 1], 0.05, 0.45)
    a1, _, r1 = cells(p * [1, 0.5, 1] / 0.0125, 2, 0.55); big = np.sqrt(np.clip(1 - (a1 / 0.34) ** 2, 0, 1)) * (r1 > 0.30) * top; a2, b2, _ = cells(p * [1, 0.5, 1] / 0.0044, 5, 0.6); grain = np.sqrt(np.clip(1 - (a2 / 0.52) ** 2, 0, 1)); keel = np.exp(-(out / 0.10) ** 2) * (np.abs((along * 17) % 1 - 0.5) < 0.30) * top * (along > 0.08)
    rim = np.exp(-((nn[:, 1] - 0.05) / 0.20) ** 2) * (p[:, 1] < 0.012); plate = rim * smooth(np.abs(np.sin(along * 75)), 0.15, 0.55); eyelid = np.exp(-(np.hypot(p[:, 0] - 0.018, p[:, 2] - 0.014) / 0.0050) ** 2) * top
    push(m, 0.0034 * np.maximum(big, keel) + 0.0011 * grain * top * (1 - big) + 0.0020 * plate + 0.0022 * eyelid + 0.0016 * fbm(p * 60, 3, 4)); knob = np.clip(np.maximum(big, keel) + 0.35 * grain * top + 0.6 * plate + eyelid, 0, 1); m, deep = two(m, knob, 60000); s = shade(m, reach=0.04); save("starfish", m, (0.30 + 0.70 * deep) * (0.30 + 0.70 * s)); return
    m = melt(join(parts), 0.0032); m.p[:, 1] *= 0.62; low = m.p[:, 1] < -0.004; m.p[low, 1] = -0.004 + (m.p[low, 1] + 0.004) * 0.25; a, _, r = cells(m.p / 0.0095, 2, 0.6); knob = np.sqrt(np.clip(1 - (a / 0.46) ** 2, 0, 1)) * (r > 0.12); push(m, knob * 0.0032 * smooth(m.p[:, 1], -0.004, 0.006)); m, deep = two(m, knob, 40000); s = shade(m, reach=0.04); save("starfish", m, (0.58 + 0.42 * deep) * (0.45 + 0.55 * s))


def make_anemone():
    """Wirtsanemone: kurzer, wulstiger Fuß, der im Grund steckt. Die äußeren Arme hängen über ihn und liegen auf dem Sand"""
    rnd = random.Random(61); foot = tube([(0, -0.09, 0), (0, -0.02, 0), (0.004, 0.035, 0.002), (0, 0.085, 0), (0, 0.115, 0)], [0.215, 0.185, 0.150, 0.160, 0.185], 64, [0, 0, 0, 0.03, 0.06]); a = np.arctan2(foot.p[:, 2], foot.p[:, 0]); foot.p[:, [0, 2]] *= (1 + 0.035 * np.sin(a * 5 + 1) + 0.020 * np.sin(a * 13) * np.cos(foot.p[:, 1] * 60))[:, None]; parts = [foot]; count = 330
    for i in range(count):
        a, q = i * 2.39996 + (rnd.random() - 0.5) * 0.6, math.sqrt((i + 0.5) / count); x, z = math.cos(a), math.sin(a); r = q * 0.180; long = rnd.uniform(0.20, 0.34) * (1.12 - 0.15 * q); lean = 0.10 + 1.15 * q ** 1.5 + rnd.uniform(-0.18, 0.22); drop = q ** 3 * rnd.uniform(1.0, 2.6) + rnd.uniform(-0.3, 0.5); twist = rnd.uniform(-1.4, 1.4); n = 17
        at = np.array([x * r, 0.105 + 0.012 * (1 - q), z * r]); pts = [at.copy()]; bow = rnd.uniform(0, TAU)
        for k in range(1, n):   # Schritt für Schritt: erst nach außen und oben, dann holt ihn das Gewicht ein
            t = k / (n - 1); tilt = lean + drop * t * t + 0.25 * math.sin(t * 5 + bow); turn = a + twist * t * t; at = at + np.array([math.cos(turn) * math.sin(tilt), math.cos(tilt), math.sin(turn) * math.sin(tilt)]) * long / (n - 1); at[1] = max(at[1], 0.008 + 0.008 * math.sin(i * 1.3)); pts.append(at.copy())
        k = np.linspace(0, 1, n); w = 0.0112 * (1 - 0.40 * k) * rnd.uniform(0.80, 1.18) * (1 + rnd.uniform(0.2, 0.55) * np.exp(-((k - 0.87) / 0.09) ** 2)); parts.append(tube(np.array(pts), w, 9, 0.18 + 0.82 * k ** 1.3))
    m = change(join(parts), ("TRIANGULATE", {})); a = shade(m, reach=0.14, samples=40); save("anemone", m, m.tip * (0.36 + 0.64 * a))


# ---- Pflanzen
def blade(root, turn, high, wide, lean, twist, rows=16, cols=3, curl=0.18, ruffle=0.0, seed=0.0, shape=None):
    p, t = [], []
    for i in range(rows + 1):
        k = i / rows; w = wide * (shape(k) if shape else (0.75 + 0.25 * math.sin(k * 3)) * (1 - k ** 6) ** 0.5 + 0.02); b = twist * k; bend = lean * k * k
        for j in range(cols + 1):
            e = j / cols * 2 - 1; x = e * w; z = -curl * w * (1 - e * e) + ruffle * e * e * math.sin(k * 26 + seed + (2.0 if e > 0 else 0)) * w; x, z = x * math.cos(b) - z * math.sin(b), x * math.sin(b) + z * math.cos(b); y = high * math.sin(min(1.5, k * (1 + lean * 0.6))) / math.sin(min(1.5, 1 + lean * 0.6)) if lean else high * k; z += bend * high
            p.append((x * math.cos(turn) + z * math.sin(turn) + root[0], y + root[1], -x * math.sin(turn) + z * math.cos(turn) + root[2])); t.append(k)
    n = cols + 1; f = []
    for i in range(rows):
        for j in range(cols): a = i * n + j; f += [(a, a + 1, a + n + 1), (a, a + n + 1, a + n)]
    return Mesh(p, np.array(f), t)


def make_grass(kind):
    """Neptungras: schmale Bänder, die tief im Grund stecken, außen alt und bewachsen, innen frisch"""
    rnd = random.Random(kind + 3); parts, colors = [], []
    for i in range(62):
        a, q = rnd.uniform(0, TAU), math.sqrt(rnd.random()); d = q * 0.27; h = rnd.uniform(0.26, 0.80) * (1.08 - 0.35 * q) * (1 if i % 5 else 0.5); deep = 0.17; turn = a + rnd.uniform(-0.9, 0.9) - math.pi / 2 if rnd.random() < 0.6 else rnd.uniform(0, TAU)
        m = blade((math.cos(a) * d, -deep, math.sin(a) * d), turn, h + deep, rnd.uniform(0.0050, 0.0088), rnd.uniform(0.04, 0.80), rnd.uniform(-1.5, 1.5), rows=18, cols=2, curl=0.30); t = np.clip((m.p[:, 1]) / h, 0, 1); old = rnd.random() * (0.5 + 0.5 * q)
        l = (0.16 + 0.84 * t ** 0.7) * rnd.uniform(0.60, 1.05); c = np.stack([l * 0.95, l, l * 0.62], 1); brown = np.array([1.02, 0.66, 0.36]) * l[:, None]; chalk = np.array([1.05, 1.0, 0.86]) * (0.35 + 0.65 * l[:, None])
        k = np.clip(np.clip(fbm(m.p * 38 + i, 2, i) * 2.4, 0, 1) * smooth(t, 0.30, 0.85) * (0.3 + 0.9 * old) + smooth(t, 0.80, 1.0) * old * 1.1, 0, 1)[:, None]; w = (np.clip(fbm(m.p * 95 + i * 3, 2, i + 5) * 3.0 - 0.35, 0, 1) * smooth(t, 0.25, 0.7) * old)[:, None]
        c = c * (1 - k) + brown * k; colors.append(c * (1 - w * 0.75) + chalk * 0.7 * w * 0.75); parts.append(m)
    m = join(parts); m.f = np.array(m.f); save(f"grass{kind + 1}", m, np.concatenate(colors))


def make_kelp(kind):
    """Riesentang: drei Stängel aus einem Wurzelballen, daran lange, fein gerunzelte Blätter, die alle mit der Strömung hängen"""
    rnd = random.Random(kind + 1); parts, colors = [], []; tri = lambda m: np.array([t for q in m.f for t in ([(q[0], q[k], q[k + 1]) for k in range(1, len(q) - 1)])]); drift = np.array([math.cos(0.7 + kind), 0.0, math.sin(0.7 + kind)])
    for i in range(34):   # Haftwurzeln: viele kleine Finger, die sich verzweigen
        a = i * 2.4; long = rnd.uniform(0.07, 0.17); r = tube([(0.02 * math.cos(a), rnd.uniform(0.02, 0.09), 0.02 * math.sin(a)), (math.cos(a) * long * 0.6, rnd.uniform(0.0, 0.03), math.sin(a) * long * 0.6), (math.cos(a + 0.4) * long, -0.09, math.sin(a + 0.4) * long)], [0.011, 0.008, 0.0045], 6); r.f = tri(r); parts.append(r); colors.append(np.full((len(r.p), 3), rnd.uniform(0.16, 0.30)) * [1, 0.80, 0.48])
    for s, high in enumerate([4.2, 3.5, 2.7]):
        a0 = s * 2.1 + kind; at = lambda y, a0=a0: np.array([(math.sin(y * 1.1 + a0) - math.sin(a0)) * 0.17 + 0.016 * math.sin(y * 7.3 + a0 * 3) + math.cos(a0) * (0.03 + 0.055 * y) + drift[0] * 0.042 * y * y, y, (math.cos(y * 0.9 + a0) - math.cos(a0)) * 0.17 + 0.016 * math.cos(y * 6.1 + a0 * 5) + math.sin(a0) * (0.03 + 0.055 * y) + drift[2] * 0.042 * y * y])
        stem = tube([at(y) for y in np.linspace(0.0, high, 96)], np.linspace(0.0115, 0.0050, 96), 8, np.linspace(0.3, 0.6, 96)); stem.f = tri(stem); parts.append(stem); colors.append(stem.tip[:, None] * [0.80, 0.68, 0.36])
        count = int(high * 10)
        for i in range(count):
            y = 0.35 + (i + rnd.uniform(-0.8, 0.8)) * (high - 0.35) / count; bare = 1 - 0.45 * smooth(np.array([y / high]), 0.0, 0.30)[0]; young = smooth(np.array([y / high]), 0.88, 1.0)[0]; long = (0.58 - 0.36 * young) * rnd.uniform(0.65, 1.25) * (1.45 - bare); a = i * 2.4 + rnd.uniform(-1.0, 1.0); long *= rnd.choice([0.55, 0.9, 1.0, 1.25]); o = at(y); d = np.array([math.sin(a), rnd.uniform(-0.55, 0.95), math.cos(a)]) * 0.70 + drift * rnd.uniform(0.75, 1.5); d /= np.linalg.norm(d); e = np.cross([0, 1, 0], d); e /= np.linalg.norm(e); up = np.cross(d, e)
            gas = ball(2); gas.p = gas.p * [0.0135, 0.036, 0.0135] * (1 - 0.4 * young); gas.p[:, [0, 2]] *= (1 - 0.35 * smooth(gas.p[:, 1:2], 0.0, 0.03)); gas.p = gas.p[:, :1] * e + gas.p[:, 1:2] * d + gas.p[:, 2:] * up + o + d * 0.042; parts.append(gas); colors.append(np.full((len(gas.p), 3), 0.52) * [1, 0.84, 0.40])
            rows, cols = 30, 6; wide = rnd.uniform(0.040, 0.066) * (1 - 0.45 * young); seed = rnd.uniform(0, 90); t = np.repeat(np.arange(rows + 1) / rows, cols + 1); v = np.tile(np.arange(cols + 1) / cols * 2 - 1, rows + 1); w = wide * np.maximum(0.05, np.sin(np.clip(t * 0.98 + 0.05, 0, 1) ** 0.62 * math.pi) ** 0.80)
            curve = rnd.uniform(-0.35, 0.35); turnd = rnd.uniform(-1.1, 1.1) * t + rnd.uniform(-0.5, 0.5); side = v * w; wave = (np.abs(v) ** 2.2) * np.sin(t * long * 74 + seed + np.where(v > 0, 1.9, 0)) * 0.30 + np.sin(t * long * 31 + seed * 2 + v * 1.3) * 0.14 + np.sin(t * long * 13 + seed) * 0.16 * v + (1 - v * v) * -0.16; lift = wave * w
            x = side * np.cos(turnd) - lift * np.sin(turnd) + curve * t * t * long * 0.5; z = side * np.sin(turnd) + lift * np.cos(turnd); q = x[:, None] * e + (t * long)[:, None] * d + z[:, None] * up
            q[:, 1] += -(0.42 + rnd.uniform(-0.62, 0.62) + 0.30 * math.sin(y * 2.3 + s)) * t ** 1.5 * long + 0.085 * np.sin(t * rnd.uniform(4, 8) + i * 1.7) * long * t; q += drift * (0.52 * long * t * t)[:, None]; n = cols + 1; f = np.array([g for r in range(rows) for c in range(cols) for g in ((r * n + c, r * n + c + 1, r * n + c + n + 1), (r * n + c, r * n + c + n + 1, r * n + c + n))]); b = Mesh(q + o + d * 0.068, f, t)
            pleat = 0.80 + 0.34 * fbm(np.stack([v * 1.6 + seed, t * long * 26, t * 0], 1), 3, i) - 0.10 * np.exp(-(v / 0.14) ** 2) * (t < 0.8); l = (0.52 + 0.30 * t) * rnd.uniform(0.62, 1.08) * pleat; torn = np.clip(fbm(b.p * 15 + i, 2, i + 9) * 2.0 + t * 1.1 - 0.95 + 0.25 * np.abs(v) - 0.6 * young, 0, 1)[:, None]; spots = (np.clip(fbm(b.p * 60 + i, 2, i + 3) * 3 - 0.75, 0, 1) * (1 - young))[:, None]
            hue = rnd.uniform(0, 1); l = l * (0.80 + 0.30 * np.abs(v) ** 1.5); c = np.stack([l * (0.60 + 0.20 * hue), l * (0.52 + 0.10 * young + 0.05 * hue), l * (0.20 + 0.05 * hue)], 1) * (1 - torn) + np.stack([l * 0.44, l * 0.27, l * 0.13], 1) * torn; c = c * (1 - 0.7 * spots) + np.array([0.62, 0.60, 0.50]) * 0.7 * spots; parts.append(b); colors.append(c)
    m = join(parts); m.f = np.array(m.f); save(f"kelp{kind + 1}", m, np.concatenate(colors))


# ---- Felsen
def scan(name, paint=False):
    """Liest einen Scan (glTF). y zeigt dort schon nach oben"""
    folder = f"{STONES}/{name}"; g = json.load(open(f"{folder}/{name}_1k.gltf", encoding="utf-8")); data = [open(f"{folder}/{os.path.basename(b['uri'])}", "rb").read() for b in g["buffers"]]; parts = []; spots = []

    def values(i):
        a = g["accessors"][i]; v = g["bufferViews"][a["bufferView"]]; kind = {5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]]; wide = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[a["type"]]; size = np.dtype(kind).itemsize * wide; step = v.get("byteStride") or size
        raw = np.frombuffer(data[v["buffer"]], np.uint8, (a["count"] - 1) * step + size, v.get("byteOffset", 0) + a.get("byteOffset", 0)); rows = np.lib.stride_tricks.as_strided(raw, (a["count"], size), (step, 1)); return np.ascontiguousarray(rows).view(kind).reshape(-1, wide)
    for node in g["nodes"]:
        if "mesh" not in node: continue
        for part in g["meshes"][node["mesh"]]["primitives"]:
            q = values(part["attributes"]["POSITION"]).astype(float) * node.get("scale", [1, 1, 1]); x, y, z, w = node.get("rotation", [0, 0, 0, 1]); v = np.array([x, y, z]); q = q + 2 * np.cross(v, np.cross(v, q) + w * q) + node.get("translation", [0, 0, 0])
            parts.append(Mesh(q, values(part["indices"]).reshape(-1, 3).astype(int))); spots.append(values(part["attributes"]["TEXCOORD_0"]))
    m = join(parts); m.f = np.array(m.f); return (m, np.concatenate(spots), f"{folder}/textures/{next(os.path.basename(i['uri']) for i in g['images'] if 'diff' in i['uri'])}") if paint else m


def make_rock(kind):
    name, turn, flat = [("boulder_01", 0, 1), ("moon_rock_03", 1.3, 1), ("namaqualand_boulder_04", 0.4, 1), ("moon_rock_05", 0, 1), ("namaqualand_boulder_05", 2.0, 1)][kind]; m = scan(name)
    if False:   # ein ganzes Bündel: nur das größte Stück
        parent = np.arange(len(m.p))
        for _ in range(60):
            low = parent[m.f].min(1); new = parent.copy(); np.minimum.at(new, m.f.ravel(), np.repeat(low, 3)); new = new[new]
            if (new == parent).all(): break
            parent = new
    mid = (m.p.min(0) + m.p.max(0)) / 2; size = (m.p.max(0) - m.p.min(0)) / 2; m.p = (m.p - mid) / (0.45 * size + 0.55 * size.max()) * [1.0, 1.0, 1.0]; c, s = math.cos(turn), math.sin(turn); m.p = np.stack([m.p[:, 0] * c + m.p[:, 2] * s, m.p[:, 1], -m.p[:, 0] * s + m.p[:, 2] * c], 1)
    m.p = m.p * [1, 1.0, 1] - ([0, 0, 0] if kind < 3 else [0, 0.26, 0]); m = melt(m, 0.0135, carry=False); a, b, _ = cells(m.p * 4.2 + fbm(m.p * 3, 2, 3)[:, None] * 0.6, kind); push(m, fbm(m.p * 7, 5, kind + 3) * 0.045 - smooth(b - a, 0.05, 0.0) * smooth(fbm(m.p * 1.3, 2, 4), 0.05, 0.25) * 0.030 + np.abs(fbm(m.p * 15, 4, kind + 9)) * 0.030)
    q = m.p + fbm(m.p * 2.2, 3, kind + 41)[:, None] * 0.35; much = 1.0 if kind < 3 else 0.45; hole, _, some = cells(q * 3.1 + 7, kind + 20); crag = 1 - np.abs(fbm(q * 2.4, 5, kind + 30)) * 4.0; lump, _, _ = cells(q * 6.5 + 2, kind + 50)
    push(m, much * (0.075 * np.clip(crag, -0.6, 1) - 0.105 * smooth(hole, 0.36, 0.08) * (some > 0.55) + 0.034 * np.sqrt(np.clip(1 - (lump / 0.62) ** 2, 0, 1))))   # Grate, ausgewaschene Löcher, aufgesetzte Knollen
    c, _, r = cells(m.p / 0.075, 5); push(m, -smooth(c, 0.34, 0.10) * (r > 0.72) * 0.022); m = melt(m, 0.0095 if kind < 3 else 0.012, carry=False)   # Übereinandergeschobene Schuppen verschmelzen, sonst splittert die Kante
    push(m, fbm(m.p * 30, 3, kind + 60) * 0.010); m = slim(m, 300000 if kind < 3 else 90000); s = shade(m, reach=0.5, floor=False); save(f"rock{kind + 1}", m, 0.35 + 0.65 * s)


def make_pebble():
    m = ball(4); one, _, _ = cells(m.p * 1.3 + 2, 4); m.p = m.p * (0.92 + fbm(m.p * 1.1, 3, 4) * 0.35 - one * 0.12)[:, None]; m.f = np.asarray(m.f); push(m, fbm(m.p * 6, 3, 2) * 0.05); save("pebble", m, np.clip(0.85 + fbm(m.p * 9, 3, 4) * 0.4, 0.4, 1))


def make_chimney():
    rnd = random.Random(9); parts = []
    def spire(x, z, base, top, r0, r1, lean=(0, 0)):
        n = 16; k = np.linspace(0, 1, n); q = np.stack([x + lean[0] * k ** 1.5 + 0.03 * np.sin(k * 9 + x * 7), base + (top - base) * k, z + lean[1] * k ** 1.5 + 0.03 * np.cos(k * 8 + z * 5)], 1); parts.append(tube(q, (r0 + (r1 - r0) * k ** 0.7) * (1 + 0.10 * np.sin(k * 17 + x * 9)), 18, k))
    spire(0, 0, -1.45, 1.28, 0.62, 0.21); spire(0, 0, -1.45, -0.2, 0.92, 0.35)
    for i in range(13):
        a = i * 2.4 + rnd.uniform(-0.3, 0.3); d = rnd.uniform(0.32, 0.72); h = -1.25 + (1.05 - d) * rnd.uniform(1.1, 2.6); spire(math.cos(a) * d, math.sin(a) * d, -1.45, h, rnd.uniform(0.16, 0.30), rnd.uniform(0.05, 0.10), (-math.cos(a) * 0.12, -math.sin(a) * 0.12))
    for i in range(16): a, y = rnd.uniform(0, TAU), rnd.uniform(-0.6, 0.95); r = 0.62 - (y + 1.45) * 0.14; at = np.array([math.cos(a), 0, math.sin(a)]); parts.append(tube([at * r * 0.6 + [0, y, 0], at * (r + 0.07) + [0, y + 0.05, 0], at * (r + 0.10) + [0, y + rnd.uniform(0.16, 0.3), 0]], [0.085, 0.07, 0.035], 10))
    m = melt(join(parts), 0.0155, carry=False); m.tip = np.zeros(len(m.p)); drip = fbm(m.p * [9, 1.7, 9], 4, 3); push(m, drip * 0.09 + fbm(m.p * 9, 4, 6) * 0.06); a, b, _ = cells(m.p / 0.10, 4); push(m, np.sqrt(np.clip(1 - (a / 0.6) ** 2, 0, 1)) * 0.026); push(m, fbm(m.p * 34, 3, 2) * 0.012)
    m = slim(m, 120000); s = shade(m, reach=0.4, floor=False); save("chimney", m, 0.25 + 0.75 * s)


def make_shell():   # Lambis-Schnecke als echter Scan, die Farbe wandert in die Ecken
    m, uv, file = scan("lambis_shell", True); old = m.p.copy(); o = m.object(); s = o.modifiers.new("s", "SUBSURF"); s.subdivision_type = "SIMPLE"; s.levels = s.render_levels = 1; p, f = read(o); bpy.data.objects.remove(o)
    layer = [np.zeros(len(p)), np.zeros(len(p))]; tree = KDTree(len(old))
    for i, q in enumerate(old): tree.insert(q, i)
    tree.balance(); spot = np.array([np.average(uv[[k for _, k, _ in near]], axis=0, weights=[1 / (d + 1e-6) for _, _, d in near]) if near[0][2] > 1e-6 and np.ptp(uv[[k for _, k, _ in near]], axis=0).max() < 0.06 else uv[near[0][1]] for near in (tree.find_n(q, 2) for q in p)])
    image = bpy.data.images.load(file); W, H = image.size; px = np.array(image.pixels[:], np.float32).reshape(H, W, -1); c = px[np.clip(((1 - spot[:, 1]) % 1 * H).astype(int), 0, H - 1), np.clip((spot[:, 0] % 1 * W).astype(int), 0, W - 1), :3]
    p -= (p.min(0) + p.max(0)) / 2; p /= np.abs(p).max(); save("shell", Mesh(p, f), np.clip(c, 0, 1) ** 2.2)


def make_twig(kind):   # abgebrochenes Stück einer Koralle, wie es überall im Sand liegt
    rnd = random.Random(kind + 40); q = [np.array([-0.5, 0, 0.0])]; w = np.array([1.0, 0, 0.1])
    for _ in range(6): w = w + np.array([0, rnd.uniform(-1, 1), rnd.uniform(-1, 1)]) * 0.16; w /= np.linalg.norm(w); q.append(q[-1] + w * 0.17)
    parts = [tube(q, np.linspace(0.12, 0.075, 7), 12)]
    for k in rnd.sample(range(1, 6), 2 + kind % 2):
        a = rnd.uniform(0, TAU); d = w * 0.5 + np.array([0.2, math.cos(a), math.sin(a)]); d /= np.linalg.norm(d); h = rnd.uniform(0.18, 0.42); parts.append(tube([q[k], q[k] + d * h * 0.5, q[k] + d * h + [0.05, 0, 0]], [0.085, 0.07, 0.05], 10))
    m = melt(join(parts), 0.017, carry=False); m.tip = np.zeros(len(m.p)); deep = polyps(m, 0.072, 0.022, kind); push(m, fbm(m.p * 7, 3, 4) * 0.02); m, deep = two(m, deep, 3200); save(f"twig{kind + 1}", m, (0.55 + 0.45 * deep) * (0.4 + 0.6 * shade(m, reach=0.2, floor=False)))


def small(name, triangles):
    """Dieselbe Form für die mittlere Entfernung"""
    d = np.load(f"{OUT}/{name}.npz"); m = Mesh(d["p"], d["f"].astype(int)); m.tip = np.arange(len(m.p), dtype=float); m = slim(m, triangles); save(f"{name}-s", m, d["c"][m.tip.astype(int)])


for item in list(bpy.data.objects): bpy.data.objects.remove(item)
for name in NAMES:
    if ":" in name: small(name.split(":")[0], int(name.split(":")[1])); continue
    if name[-1].isdigit() and f"make_{name}" not in globals(): globals()[f"make_{name[:-1]}"](int(name[-1]) - 1)
    else: globals()[f"make_{name}"]()
