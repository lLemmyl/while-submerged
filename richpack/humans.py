"""Anatomische Grundform eines Menschen aus den CC0-Daten von MakeHuman (Netz, Formziele, Hautfotos, Augen, Wimpern).
Die Daten liegen nicht im Projekt. Woher sie kommen, steht in build/ultra-ultra.md. Ordner: Umgebungsvariable MAKEHUMAN
Maße in Metern, Nullpunkt zwischen den Augen wie in crew.py: Augen bei (±0,031, 0, 0,07), Blick nach +z, oben ist +y."""
import glob
import gzip
import os

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree

ROOT = os.environ.get("MAKEHUMAN", "")
EYE = np.array([0.0, 0.0005, 0.0705])


def read_obj(path):
    v, vt, faces, uvs, group, groups = [], [], [], [], "", []
    for line in open(path, encoding="utf-8"):
        w = line.split()
        if not w: continue
        if w[0] == "v": v.append([float(x) for x in w[1:4]])
        elif w[0] == "vt": vt.append([float(x) for x in w[1:3]])
        elif w[0] == "g": group = w[1] if len(w) > 1 else ""
        elif w[0] == "f": c = [q.split("/") for q in w[1:]]; faces.append([int(q[0]) - 1 for q in c]); uvs.append([int(q[1]) - 1 if len(q) > 1 and q[1] else 0 for q in c]); groups.append(group)
    return np.array(v), np.array(vt), faces, uvs, groups


class Human:
    """morphs: [(Pfad unter data/targets ohne Endung, Stärke)]"""

    def __init__(self, morphs, scale=1.0):
        self.v, self.vt, self.faces, self.uvs, self.groups = read_obj(f"{ROOT}/data/3dobjs/base.obj"); self.raw = self.v.copy()
        for name, much in morphs:
            for line in gzip.open(f"{ROOT}/data/targets/{name}.target.gz", "rt", encoding="utf-8"):
                if line[0] == "#" or not line.strip(): continue
                i, x, y, z = line.split(); self.raw[int(i)] += much * np.array([float(x), float(y), float(z)])
        l, r = self.joint("joint-l-eye"), self.joint("joint-r-eye"); self.scale = 0.1 * scale; self.shift = EYE - (l + r) / 2 * self.scale; self.v = self.raw * self.scale + self.shift; self.gap = abs(l[0] - r[0]) / 2 * self.scale

    def joint(self, name): i = {k for f, g in zip(self.faces, self.groups) if g == name for k in f}; return self.raw[sorted(i)].mean(0)
    def at(self, name): return self.joint(name) * self.scale + self.shift

    def part(self, want):
        """Die Flächen der Haut, deren Ecken alle want(Ort) erfüllen: (Ecken, Flächen, UV je Flächenecke)"""
        ok = want(self.v); faces, uv = [], []
        for f, t, g in zip(self.faces, self.uvs, self.groups):
            if g == "body" and all(ok[i] for i in f): faces.append(f); uv.append(t)
        used = sorted({i for f in faces for i in f}); back = {i: k for k, i in enumerate(used)}; return self.v[used], [[back[i] for i in f] for f in faces], [[self.vt[i] for i in t] for t in uv]

    def wear(self, folder):
        """Ein angepasstes Teil (Augen, Wimpern, Haare): Jede Ecke hängt an drei Ecken der Haut"""
        path = glob.glob(f"{ROOT}/{folder}/*.mhclo")[0]; size, rows, on, obj = np.ones(3), [], False, ""
        for line in open(path, encoding="utf-8"):
            w = line.split()
            if not w or w[0].startswith("#"): continue
            if w[0] == "obj_file": obj = w[1]
            elif w[0] in ("x_scale", "y_scale", "z_scale"): k = "xyz".index(w[0][0]); size[k] = abs(self.raw[int(w[1])][k] - self.raw[int(w[2])][k]) / float(w[3])
            elif w[0] == "verts": on = True
            elif on and w[0].lstrip("-").isdigit():
                n = [float(x) for x in w]
                if len(n) == 1: rows.append(self.raw[int(n[0])])
                elif len(n) >= 9: rows.append(sum(n[3 + j] * self.raw[int(n[j])] for j in range(3)) + np.array(n[6:9]) * size)
            elif on: on = False
        _, vt, faces, uvs, _ = read_obj(os.path.join(os.path.dirname(path), obj)); return np.array(rows) * self.scale + self.shift, faces, [[vt[i] for i in t] for t in uvs]


def solid(name, p, faces, uv, mat, level=0):
    """Netz mit UV je Flächenecke, auf Wunsch gerundet"""
    m = bpy.data.meshes.new(name); m.from_pydata([(float(q[0]), float(-q[2]), float(q[1])) for q in p], [], faces); u = m.uv_layers.new(name="uv"); u.data.foreach_set("uv", np.array([c for f in uv for c in f], np.float32).ravel()); m.polygons.foreach_set("use_smooth", np.ones(len(m.polygons), bool)); m.materials.append(mat)
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o)
    if level: k = o.modifiers.new("rund", "SUBSURF"); k.levels = k.render_levels = level
    return o


def baked(o):
    """Die gerundete Form als Zahlen: Ecken, Dreiecke, Richtungen"""
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); m.calc_loop_triangles(); p = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get("co", p); n = np.empty_like(p); m.vertices.foreach_get("normal", n); f = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get("vertices", f); e.to_mesh_clear()
    turn = lambda q: np.stack([q[:, 0], q[:, 2], -q[:, 1]], 1).astype(float); return turn(p.reshape(-1, 3)), f.reshape(-1, 3), turn(n.reshape(-1, 3))


def distance(p, f, low, high, step=0.004):
    """Abstand zur Haut, auf einem Gitter vorgerechnet: innen negativ"""
    tree = BVHTree.FromPolygons([tuple(q) for q in p], [tuple(int(i) for i in t) for t in f]); axes = [np.arange(a, b + step, step) for a, b in zip(low, high)]; d = np.empty([len(a) for a in axes])
    for i, x in enumerate(axes[0]):
        for j, y in enumerate(axes[1]):
            for k, z in enumerate(axes[2]): at, n, _, far = tree.find_nearest((x, y, z)); d[i, j, k] = far if (x - at[0]) * n[0] + (y - at[1]) * n[1] + (z - at[2]) * n[2] > 0 else -far
    low = np.array(low); top = np.array(d.shape) - 1.001
    def field(q):
        w = np.clip((q - low) / step, 0, top); i = w.astype(int); t = w - i; out = 0
        for c in range(8): o = np.array([c & 1, c >> 1 & 1, c >> 2 & 1]); out = out + np.prod(np.where(o, t, 1 - t), 1) * d[tuple((i + o).T)]
        return out + np.linalg.norm((q - low) / step - w, axis=1) * step
    return field


def photo(name, path, make):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes["Principled BSDF"]; i = t.nodes.new("ShaderNodeTexImage"); i.image = bpy.data.images.load(path); u = t.nodes.new("ShaderNodeUVMap"); u.uv_map = "uv"; t.links.new(u.outputs[0], i.inputs[0]); t.links.new(i.outputs[0], b.inputs["Base Color"]); make(t, b, i); return m
