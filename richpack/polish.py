"""Verfeinert jede gebaute Form des Spiels für die Stufe „Ultra Ultra“: gebrochene Kanten, runde Umrisse, Schatten in den Ecken, abgewetzte Kanten.
blender -b -P richpack/polish.py -- ORDNER_MIT_FORMEN ZIEL TEIL TEILE [Schlüssel …]     Die Formen holt ein Werkzeug vorher aus dem laufenden Spiel."""
import glob
import json
import math
import os
import re
import sys
import time

import bmesh
import bpy
import numpy as np

SOURCE, OUT, PART, PARTS, *ONLY = sys.argv[sys.argv.index("--") + 1:]
HARD, SOFT = math.radians(38), math.radians(5)


def load(key):
    note = json.load(open(f"{SOURCE}/{key}.json", encoding="utf-8")); raw = open(f"{SOURCE}/{key}.bin", "rb").read(); count = int(key.split("_")[0]); at, data = 0, {}
    for name, wide in note["attr"]: data[name] = np.frombuffer(raw, "<f4", count * wide, at).reshape(-1, wide).astype(float); at += count * wide * 4
    return note, data, np.frombuffer(raw, "<u4", -1, at).reshape(-1, 3).astype(int)


def weld(data, faces):
    """Gleiche Ecken zusammen, aber nur, wenn auch alles andere gleich ist (außer der Normale)"""
    was = faces; names = [n for n in data if n not in ("normal", "uv")]; rows = np.concatenate([np.round(data[n] * 20000) for n in names], 1).astype(np.int64); _, first, back = np.unique(rows, axis=0, return_index=True, return_inverse=True); faces = back.reshape(-1)[faces]
    keep = (faces[:, 0] != faces[:, 1]) & (faces[:, 1] != faces[:, 2]) & (faces[:, 0] != faces[:, 2]); faces = faces[keep]
    corner = data["normal"][was[keep]] if "normal" in data else np.zeros((len(faces), 3, 3)); _, once = np.unique(np.sort(faces, 1), axis=0, return_index=True); once = np.sort(once); return {n: data[n][first] for n in names}, faces[once], round_(faces[once], corner[once])


def round_(faces, corner):
    """Kanten, über die das Licht schon im Spiel weich läuft: Kugeln, Ringe und Rohre mit wenigen Seiten. Die sind rund gemeint, nicht kantig"""
    corner = corner / np.maximum(np.linalg.norm(corner, axis=2, keepdims=True), 1e-9); side = [(0, 1), (1, 2), (2, 0)]; e = np.concatenate([faces[:, s] for s in side]); n = np.concatenate([corner[:, s] for s in side]); turn = e[:, 0] > e[:, 1]; e[turn] = e[turn][:, ::-1]; n[turn] = n[turn][:, ::-1]
    order = np.lexsort((e[:, 1], e[:, 0])); e, n = e[order], n[order]; pair = (e[1:] == e[:-1]).all(1); same = ((n[1:] * n[:-1]).sum(2) > 0.995).all(1); return {(int(a), int(b)) for a, b in e[1:][pair & same]}


def pieces(count, faces):
    mark = np.arange(count)
    while True:
        low = mark[faces].min(1); new = mark.copy(); np.minimum.at(new, faces.ravel(), np.repeat(low, 3)); new = new[new]
        if (new == mark).all(): return mark
        mark = new


def rod(edge):
    """Eine lange Kante zwischen zwei schmalen Flächen gehört zu einer Stange mit wenigen Seiten. Die soll rund werden"""
    long = edge.calc_length()
    for f in edge.link_faces:
        side = max((e.calc_length() for e in f.edges if not any(v in edge.verts for v in e.verts)), default=0); across = f.calc_area() / max(long, 1e-9)
        if len(f.verts) != 4 or across * 2.2 > long or side == 0: return False
    return True


def refine(data, faces, soft):
    """Gibt die Stücke zurück, nach nötiger Rundung sortiert: {Stufe: (Werte, Flächen)}"""
    p = data["position"]; mark = pieces(len(p), faces); order = np.argsort(mark[faces[:, 0]], kind="stable"); faces = faces[order]; heads = np.unique(mark[faces[:, 0]], return_index=True)[1].tolist() + [len(faces)]; names = list(data); wide = np.concatenate([data[n] for n in names], 1); out = {0: [], 1: [], 2: []}
    for a, b in zip(heads, heads[1:]):
        part = faces[a:b]; used, local = np.unique(part, return_inverse=True); local = local.reshape(-1, 3); q = wide[used]; bm = bmesh.new(); layers = [bm.verts.layers.float.new(f"v{k}") for k in range(3, wide.shape[1])]; verts = []
        for row in q:
            v = bm.verts.new(row[:3])
            for k, layer in enumerate(layers): v[layer] = row[k + 3]
            verts.append(v)
        for f in local:
            try: bm.faces.new([verts[i] for i in f])
            except ValueError: pass
        bm.verts.index_update(); same = [tuple(sorted((int(used[e.verts[0].index]), int(used[e.verts[1].index])))) in soft for e in bm.edges]; mark_ = bm.edges.layers.int.new("soft")
        for e, yes in zip(bm.edges, same): e[mark_] = int(yes)
        size = np.ptp(q[:, :3], axis=0); big = float(size.max()); bm.normal_update()
        if len(part) < 9000: bmesh.ops.join_triangles(bm, faces=bm.faces[:], angle_face_threshold=math.radians(1.2), angle_shape_threshold=math.radians(75), cmp_seam=False, cmp_sharp=False, cmp_uvs=False, cmp_vcols=False, cmp_materials=False)
        hard, steep = [], 0.0
        for e in bm.edges:
            if len(e.link_faces) != 2: continue
            turn = e.calc_face_angle(0.0)
            if turn > HARD and not (e[mark_] and turn < math.radians(100)) and not (turn < math.radians(76) and rod(e)): hard.append(e)
            elif turn > SOFT: steep = max(steep, turn)
        if hard and len(part) < 20000:
            least = min(e.calc_length() for e in hard); thin = float(np.sort(size)[0]); width = min(0.0055, max(0.0007, big * 0.016), least * 0.30, (thin if thin > 1e-4 else 1) * 0.22)
            if width > 1e-4: bmesh.ops.bevel(bm, geom=hard, offset=width, offset_type="OFFSET", segments=2, profile=0.6, affect="EDGES", clamp_overlap=True, loop_slide=True)
        level = 0 if steep < math.radians(6) else 2 if steep > math.radians(27) and len(part) < 700 else 1
        if len(part) > 12000: level = 0 if steep < math.radians(12) else 1
        bm.verts.index_update(); out[level].append((np.array([[*v.co, *[v[l] for l in layers]] for v in bm.verts]), [[v.index for v in f.verts] for f in bm.faces])); bm.free()
    done = []
    for level, parts in out.items():
        if not parts: continue
        n = 0; f = []
        for q, g in parts: f += [[i + n for i in x] for x in g]; n += len(q)
        q = np.concatenate([q for q, _ in parts]); m = bpy.data.meshes.new("m"); m.from_pydata(q[:, :3].tolist(), [], f); m.update(); extra = q.shape[1] - 3
        for k in range(extra): m.attributes.new(f"v{k}", "FLOAT", "POINT").data.foreach_set("value", q[:, 3 + k].astype(np.float32))
        o = bpy.data.objects.new("o", m); bpy.context.collection.objects.link(o)
        if level: s = o.modifiers.new("s", "SUBSURF"); s.levels = s.render_levels = level; s.boundary_smooth = "PRESERVE_CORNERS"
        e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); r = e.to_mesh(); r.calc_loop_triangles(); all_ = np.empty((len(r.vertices), q.shape[1]), np.float32); co = np.empty(len(r.vertices) * 3, np.float32); r.vertices.foreach_get("co", co); all_[:, :3] = co.reshape(-1, 3)
        for k in range(extra): line = np.empty(len(r.vertices), np.float32); r.attributes[f"v{k}"].data.foreach_get("value", line); all_[:, 3 + k] = line
        t = np.empty(len(r.loop_triangles) * 3, np.int32); r.loop_triangles.foreach_get("vertices", t); e.to_mesh_clear(); bpy.data.objects.remove(o); done.append((all_, t.reshape(-1, 3)))
    n = 0; f = []
    for q, t in done: f.append(t + n); n += len(q)
    return names, np.concatenate([q for q, _ in done]).astype(float), np.concatenate(f)


def split(q, f, most):
    """Teilt zu lange Kanten, damit Schatten auf großen Flächen nicht verschmieren"""
    for _ in range(7):
        e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1); u, back = np.unique(e, axis=0, return_inverse=True); back = back.reshape(-1); long = np.linalg.norm(q[u[:, 0], :3] - q[u[:, 1], :3], axis=1) > most
        if not long.any() or len(f) > 700000: break
        mid = np.full(len(u), -1); mid[long] = len(q) + np.arange(long.sum()); q = np.concatenate([q, (q[u[long, 0]] + q[u[long, 1]]) / 2]); n = len(f); m = np.stack([mid[back[:n]], mid[back[n:2 * n]], mid[back[2 * n:]]], 1); cut = (m >= 0).sum(1); out = [f[cut == 0]]
        s = cut == 3; a, b, c = f[s].T; x, y, z = m[s].T; out += [np.stack(t, 1) for t in ((a, x, z), (x, b, y), (z, y, c), (x, y, z))]
        for k in range(3):
            g, h = np.roll(f, -k, 1), np.roll(m, -k, 1); s = (cut == 1) & (h[:, 0] >= 0); a, b, c = g[s].T; x = h[s, 0]; out += [np.stack(t, 1) for t in ((a, x, c), (x, b, c))]
            s = (cut == 2) & (h[:, 2] < 0); a, b, c = g[s].T; x, y = h[s, 0], h[s, 1]; out += [np.stack(t, 1) for t in ((x, b, y), (a, x, y), (a, y, c))]
        f = np.concatenate(out)
    return q, f


def allowed(count, now):
    """So viele Dreiecke darf eine Form haben, je nachdem, wie oft es sie gibt. Mehr sieht man nicht, es kostet nur"""
    return int(min(max(now * 14, 6000), 260000 if count == 1 else 110000 if count <= 7 else 40000 if count <= 60 else 9000))


def thin(q, f, most):
    """Nimmt Dreiecke weg, wo die Form ohnehin glatt ist"""
    if len(f) <= most: return q, f
    m = bpy.data.meshes.new("m"); m.from_pydata(q[:, :3].tolist(), [], f.tolist()); m.update(); extra = q.shape[1] - 3
    for k in range(extra): m.attributes.new(f"v{k}", "FLOAT", "POINT").data.foreach_set("value", q[:, 3 + k].astype(np.float32))
    o = bpy.data.objects.new("o", m); bpy.context.collection.objects.link(o); d = o.modifiers.new("d", "DECIMATE"); d.ratio = most / len(f); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); r = e.to_mesh(); r.calc_loop_triangles(); n = len(r.vertices)
    out = np.empty((n, q.shape[1])); line = np.empty(n * 3, np.float32); r.vertices.foreach_get("co", line); out[:, :3] = line.reshape(-1, 3)
    for k in range(extra): line = np.empty(n, np.float32); r.attributes[f"v{k}"].data.foreach_get("value", line); out[:, 3 + k] = line
    t = np.empty(len(r.loop_triangles) * 3, np.int32); r.loop_triangles.foreach_get("vertices", t); e.to_mesh_clear(); bpy.data.objects.remove(o); return out, t.reshape(-1, 3)


def normals(p, f):
    a, b, c = (p[f[:, k]] for k in range(3)); n = np.cross(b - a, c - a); out = np.zeros_like(p)
    for k in range(3): np.add.at(out, f[:, k], n)
    return out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-12)


def worn(p, f, n):
    """1 an vorstehenden Kanten, 0 auf Flächen und in Ecken"""
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); d = p[e[:, 1]] - p[e[:, 0]]; far = np.linalg.norm(d, axis=1) + 1e-9; k = -(d * n[e[:, 0]]).sum(1) / far; s, c = np.zeros(len(p)), np.zeros(len(p)); np.add.at(s, e[:, 0], k); np.add.at(c, e[:, 0], 1); return np.clip(s / np.maximum(c, 1) * 3.2 - 0.12, 0, 1)


def shade(p, f, reach):
    m = bpy.data.meshes.new("m"); m.from_pydata(p.tolist(), [], f.tolist()); m.update(); o = bpy.data.objects.new("o", m); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True)
    s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.samples = 40; s.cycles.device = "CPU"; s.render.threads_mode = "FIXED"; s.render.threads = 4; s.world = s.world or bpy.data.worlds.new("w"); s.world.light_settings.distance = reach
    m.materials.append(bpy.data.materials.get("m") or bpy.data.materials.new("m")); layer = m.color_attributes.new("ao", "FLOAT_COLOR", "POINT"); m.color_attributes.active_color = layer; s.render.bake.target = "VERTEX_COLORS"; bpy.ops.object.bake(type="AO"); c = np.empty(len(p) * 4, np.float32); layer.data.foreach_get("color", c); bpy.data.objects.remove(o); return np.clip(c.reshape(-1, 4)[:, 0], 0, 1)


for item in list(bpy.data.objects): bpy.data.objects.remove(item)
keys = []
for path in glob.glob(f"{SOURCE}/*.json"):
    note = json.load(open(path, encoding="utf-8")); names = [n for n, _ in note["attr"]]
    if not note["still"] or "aSkin" in names or "uv" in names and note["i"] > 50000 or note["count"] >= 22 and re.fullmatch(r"\d+/\d+", note["ways"][0]) and note["count"] not in (256,): continue
    keys.append((note["i"], note["key"]))
keys = [k for _, k in sorted(keys, reverse=True)]; keys = [k for k in keys if k in ONLY] if ONLY else keys[int(PART)::int(PARTS)]
for key in keys:
    begin = time.time(); note, data, faces = load(key); data, faces, soft = weld(data, faces)
    if not len(faces): continue
    names, q, f = refine(data, faces, soft); size = float(np.ptp(q[:, :3], axis=0).max()); q, f = split(q, f, max(size / (80 if note['count'] < 61 else 24), 0.012)); q, f = thin(q, f, allowed(note['count'], len(faces))); p = q[:, :3]; n = normals(p, f); ao = shade(p, f, size * 0.09 if size < 3 else 0.30); out = {"p": p, "n": n, "f": f.astype(np.uint32), "ao": ao, "worn": worn(p, f, n)}; at = 3
    for name in names[1:]: wide = data[name].shape[1]; out[f"a_{name}"] = q[:, at:at + wide].astype(np.float32); at += wide
    np.savez(f"{OUT}/{key}.npz", **out); print("FEIN", key, note["ways"][0], len(faces), "->", len(f), "Dreiecke", len(p), "Ecken", round(time.time() - begin, 1), "s", flush=True)
