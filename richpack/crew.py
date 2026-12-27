"""Die Leute hinter den Bullaugen für die Stufe „Tiefsee“: drei Menschen mit Pullover, Haut und einzelnen Haaren, in Blender fotografiert. Das Spiel setzt die Bilder in die Zimmer (quarters.js, guest()).
blender -b --factory-startup -P richpack/crew.py -- ZIEL WER[,WER] [PROBEN] [BREITE]     WER: 0 bis 2 stehend, 3 bis 5 mit erhobenem Ellenbogen, 6 bis 8 der Unterarm dazu
Maße in Metern, der Kopf sitzt bei 0/0/0 und schaut nach +z, oben ist +y. Ein Bild zeigt 1,056 m, die Mitte liegt bei x = 0, y = -0,198 (siehe guest(): 1 Einheit = 0,66 m, von -0,8 bis 0,8 und von -1,1 bis 0,5)."""
import math
import os
import sys

ARGS = sys.argv[sys.argv.index("--") + 1:]; OUT, WHO = ARGS[0], [int(w) for w in ARGS[1].split(",")]; SAMPLES, WIDE = int(ARGS[2]) if len(ARGS) > 2 else 96, int(ARGS[3]) if len(ARGS) > 3 else 768
sys.argv = [sys.argv[0], "--", ".", "."]; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
import diver as d  # noqa: E402,F401
from diver import both, cone, egg, many, mix, net  # noqa: E402
from forms import fbm, normals, smooth  # noqa: E402
from humans import ROOT, Human, baked, distance, photo, solid  # noqa: E402

V = lambda *q: np.array(q, float)
UNIT = 0.66; ELBOW, SHOULDER = V(0.47, -0.62) * UNIT, V(0.30, -0.52) * UNIT
#        Haut, Haar, Pullover, Drehung des Kopfes, Drehung des Körpers, Neigung
M = "macrodetails/"
PEOPLE = [dict(form=[(M + "caucasian-male-old", 0.75), (M + "caucasian-male-young", 0.25), (M + "universal-male-old-averagemuscle-averageweight", 0.8), ("expression/units/caucasian/mouth-corner-puller", 0.35), ("nose/nose-scale-horiz-incr", 0.25)], photo="skins/onlytheghosts_old_eurasian_male/old_eurasian_male_diffuse.png", eye="deepblue", size=1.0, hair="#8d857a", wool="#7a2f26", head=0.62, body=0.30, nod=0.10, beard=0.030, hat="#27343d", fat=1.10),
          dict(form=[(M + "caucasian-female-young", 0.65), (M + "caucasian-female-old", 0.35), (M + "universal-female-young-averagemuscle-averageweight", 1.0), ("expression/units/caucasian/mouth-corner-puller", 0.45)], photo="skins/onlytheghosts_middle_aged_eurasian_female/middleage_eurasian_female_diffuse.png", eye="brown", size=1.0, hair="#4a2a18", wool="#2f5560", head=-0.85, body=-0.45, nod=0.14, beard=0, hat=None, fat=0.90),
          dict(form=[(M + "african-male-young", 0.8), (M + "african-male-old", 0.2), (M + "universal-male-young-averagemuscle-averageweight", 1.0), ("expression/units/caucasian/mouth-corner-puller", 0.4)], photo="skins/mindfront_skin_male_african_middleage/skin_male_african_middleage.png", eye="brown", size=1.0, hair="#120c08", wool="#9a7a3e", head=2.45, wave=0.48, body=2.75, nod=0.12, beard=0, hat=None, fat=1.0)]
lin = lambda text: np.array([(int(text[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)])


def rot(y, x=0.0): c, s, e, f = math.cos(y), math.sin(y), math.cos(x), math.sin(x); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]) @ np.array([[1, 0, 0], [0, e, -f], [0, f, e]])


def skull(p):
    """Schädel und Gesicht ohne Haare"""
    x = np.abs(p[:, 0]); q = np.stack([x, p[:, 1], p[:, 2]], 1); e = np.zeros(3)
    h = egg(p, (0, 0.040, -0.016), (0.0755, 0.088, 0.096)); h = mix(h, egg(p, (0, -0.030, 0.024), (0.0590, 0.082, 0.068)), 0.030); h = mix(h, egg(q, (0.050, -0.070, 0.008), (0.018, 0.026, 0.030)), 0.028); h = mix(h, egg(p, (0, -0.095, 0.058), (0.024, 0.017, 0.022)), 0.022)
    h = mix(h, egg(q, (0.040, -0.026, 0.060), (0.022, 0.017, 0.022)), 0.020); h = mix(h, cone(q, (0.008, 0.019, 0.084), (0.044, 0.017, 0.066), 0.0095, 0.0070), 0.014)
    h = both(h, -egg(q, (0.031, -0.001, 0.096), (0.0165, 0.0115, 0.020)), 0.012)
    nose = cone(p, (0, 0.010, 0.082), (0, -0.030, 0.104), 0.0068, 0.0098); nose = mix(nose, egg(p, (0, -0.034, 0.106), (0.0100, 0.0092, 0.0098)), 0.007); nose = mix(nose, egg(q, (0.0118, -0.037, 0.095), (0.0070, 0.0072, 0.0098)), 0.006); h = mix(h, nose, 0.0095); h = both(h, -egg(q, (0.0062, -0.0435, 0.0985), (0.0034, 0.0042, 0.0058)), 0.002)
    ball = np.linalg.norm(q - V(0.031, 0.0005, 0.0705), axis=1); lid = ball - 0.0137; v = p[:, 1] - 0.0005 - 0.004 * (x - 0.031) / 0.013; gap = np.maximum(np.abs(x - 0.031) - 0.0125, np.abs(v + 0.0005) - 0.0043 * np.sqrt(np.clip(1 - ((x - 0.031) / 0.0130) ** 2, 0, 1))); h = mix(h, lid, 0.0045); h = both(h, -np.maximum(gap, 0.062 - p[:, 2]), 0.0014); h = both(h, -(ball - 0.0122), 0.0006)
    bow = 0.0022 * np.exp(-((x - 0.0060) / 0.0045) ** 2); up = cone(q, (0, -0.0605, 0.0880), (0.0215, -0.0640, 0.0770), 0.0050, 0.0022); low = cone(q, (0, -0.0705, 0.0865), (0.0180, -0.0680, 0.0780), 0.0062, 0.0026); h = mix(h, up - bow * 0.5, 0.0045); h = mix(h, low, 0.0045); h = both(h, -(np.maximum(np.abs(p[:, 1] + 0.0653 + 0.04 * x * x / 0.022) - 0.0004, x - 0.023) + 0 * x), 0.0016)
    ear = np.stack([(x - 0.0775) * 1.0 + (p[:, 2] + 0.016) * 0.30, p[:, 1] + 0.004, p[:, 2] + 0.016 - 0.20 * (p[:, 1] + 0.004)], 1); shell = egg(ear, (0, 0, 0), (0.0062, 0.0310, 0.0185)); shell = both(shell, -egg(ear, (0.0060, 0.002, 0.001), (0.0060, 0.0225, 0.0115)), 0.004); shell = mix(shell, egg(ear, (0.0010, -0.004, -0.003), (0.0042, 0.0140, 0.0055)), 0.004); return mix(h, shell, 0.006)


def neck(p): return mix(cone(p, (0, -0.055, -0.022), (0, -0.185, -0.040), 0.050, 0.060), cone(np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1), (0.050, -0.045, -0.020), (0.012, -0.165, 0.012), 0.011, 0.010), 0.018)


def trunk(p, fat, raised):
    x = np.abs(p[:, 0]); q = np.stack([x, p[:, 1], p[:, 2]], 1); f = fat; b = many([egg(p, (0, -0.375, -0.030), (0.170 * f, 0.215, 0.112 * f)), egg(p, (0, -0.62, -0.020), (0.160 * f, 0.25, 0.120 * f)), cone(q, (0.02, -0.205, -0.046), (0.160, -0.262, -0.042), 0.055, 0.060)], 0.05); right = p[:, 0] > 0
    arm = many([cone(q, (0.168, -0.268, -0.040), (0.232, -0.500, -0.050), 0.060, 0.049), cone(q, (0.232, -0.500, -0.050), (0.205, -0.72, 0.060), 0.049, 0.036)], 0.02)
    if raised: up = cone(p, (0.168, -0.270, -0.030), (ELBOW[0], ELBOW[1], 0.050), 0.060, 0.050); arm = np.where(right, up, arm)
    b = mix(b, arm, 0.030); collar = np.abs(np.hypot(p[:, 0], (p[:, 2] + 0.036) * 0.94) - 0.0665 - 0.10 * np.clip(-0.150 - p[:, 1], 0, 1)) - 0.0085; collar = np.maximum(collar, np.maximum(p[:, 1] + 0.122, -0.205 - p[:, 1])); b = mix(b, collar, 0.012)
    fold = fbm(p * [5, 9, 5] + 3, 3, 4); under = np.exp(-((np.hypot(x - 0.150, p[:, 1] + 0.36)) / 0.09) ** 2); return b - 0.0060 * fold * smooth(p[:, 1], -0.18, -0.30) - 0.0045 * under * np.sin(p[:, 1] * 95 + x * 60)


def forearm(p):
    """Der Unterarm mit offener Hand, Ellenbogen bei 0/0/0, zeigt nach oben. Handfläche nach +z"""
    h = 0.44 * UNIT; a = cone(p, (0, 0, 0), (0, h * 0.86, 0), 0.049, 0.035); return a - 0.004 * fbm(p * [9, 16, 9], 3, 6) - 0.0022 * np.sin(p[:, 1] * 120 + p[:, 0] * 30) * smooth(p[:, 1], 0.10, 0.0)


def hand(p):
    h = 0.44 * UNIT; w = p - V(0, h, 0); s = V(1.0, 1, 1); palm = mix(egg(w, (0, 0.045, 0), (0.040, 0.050, 0.0165)), cone(w, (0, -0.05, 0), (0, 0.01, 0), 0.0255, 0.026), 0.02); palm = mix(palm, egg(w, (-0.021, 0.026, 0.008), (0.017, 0.028, 0.014)), 0.010); parts = []
    for i, (x, long) in enumerate(((-0.0290, 0.062), (-0.0095, 0.071), (0.0100, 0.066), (0.0285, 0.052))): a = (x / 0.029) * 0.13; o = V(x, 0.082 - 4.0 * x * x, 0); g = V(math.sin(a), math.cos(a), 0.10); m = o + g * long * 0.45; e = o + V(math.sin(a), math.cos(a), 0.24) * long; parts.append(many([cone(w, o, m, 0.0098, 0.0088), cone(w, m, e, 0.0088, 0.0070)], 0.004))
    f = parts[0]
    for q in parts[1:]: f = mix(f, q, 0.003)
    thumb = many([cone(w, (-0.030, 0.020, 0.006), (-0.054, 0.050, 0.013), 0.0130, 0.0105), cone(w, (-0.054, 0.050, 0.013), (-0.064, 0.080, 0.016), 0.0100, 0.0078)], 0.006); return mix(mix(palm, f, 0.009), thumb, 0.012)


# ---- Blender
def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.samples = SAMPLES; s.cycles.use_denoising = True; s.render.film_transparent = True; s.render.resolution_x = s.render.resolution_y = WIDE; s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_mode = "RGBA"; s.render.image_settings.color_depth = "16"; s.view_settings.view_transform = "Standard"; s.cycles.max_bounces = 6; s.render.threads_mode = "FIXED"; s.render.threads = 8
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (0.42, 0.30, 0.20, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 0.34
    c = bpy.data.cameras.new("c"); c.type = "PERSP"; c.lens_unit = "FOV"; c.angle = 2 * math.atan(float(os.environ.get("NAH", 0.528)) / 2.6); o = bpy.data.objects.new("c", c); o.location = place(V(0, float(os.environ.get("HOCH", -0.198)), 2.6)); o.rotation_euler = (math.pi / 2, 0, 0); s.collection.objects.link(o); s.camera = o
    def lamp(at, to, size, power, color): l = bpy.data.lights.new("l", "AREA"); l.size = size; l.energy = power; l.color = color; o = bpy.data.objects.new("l", l); o.location = place(at); import mathutils; o.rotation_euler = (mathutils.Vector(place(V(*to))) - mathutils.Vector(place(at))).to_track_quat("-Z", "Y").to_euler(); s.collection.objects.link(o)
    lamp(V(0.55, 0.85, -0.75), (0, -0.05, 0), 0.35, 40, (1, 0.74, 0.47)); lamp(V(-0.95, 0.45, 0.10), (0, -0.2, 0), 0.6, 13, (1, 0.78, 0.54)); lamp(V(0.1, 0.1, 1.9), (0, -0.2, 0), 1.0, 6.5, (0.70, 0.92, 1.0)); return s


place = lambda p: (float(p[0]), float(-p[2]), float(p[1]))   # y nach oben wird in Blender z


def blender_mesh(name, p, f, color, mat, uv=None):
    m = bpy.data.meshes.new(name); q = np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1); m.vertices.add(len(q)); m.vertices.foreach_set("co", q.astype(np.float32).ravel()); f = np.asarray(f, np.int32); m.loops.add(len(f) * 3); m.loops.foreach_set("vertex_index", f.ravel()); m.polygons.add(len(f)); m.polygons.foreach_set("loop_start", np.arange(len(f), dtype=np.int32) * 3); m.polygons.foreach_set("loop_total", np.full(len(f), 3, np.int32)); m.update(calc_edges=True); m.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
    a = m.color_attributes.new("tone", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.concatenate([color, np.ones((len(p), 1))], 1).astype(np.float32).ravel())
    if uv is not None: u = m.uv_layers.new(name="uv"); u.data.foreach_set("uv", uv[f.ravel()].astype(np.float32).ravel())
    o = bpy.data.objects.new(name, m); m.materials.append(mat); bpy.context.scene.collection.objects.link(o); return o


def material(name, make):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes["Principled BSDF"]; a = t.nodes.new("ShaderNodeVertexColor"); a.layer_name = "tone"; t.links.new(a.outputs[0], b.inputs["Base Color"]); make(t, b, a); return m


def pores(t, b, i):
    """Hautfoto, darunter scheint Licht durch. Poren und Falten kommen aus dem Foto selbst, dazu feines Korn"""
    b.inputs["Roughness"].default_value = 0.44; b.inputs["Subsurface Weight"].default_value = 0.22; b.inputs["Subsurface Radius"].default_value = (0.010, 0.0035, 0.0018); b.inputs["Subsurface Scale"].default_value = 0.6; n = t.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 700; n.inputs["Detail"].default_value = 3; o = t.nodes.new("ShaderNodeTexCoord"); t.links.new(o.outputs["Object"], n.inputs["Vector"])
    k = t.nodes.new("ShaderNodeBump"); k.inputs["Strength"].default_value = 0.22; k.inputs["Distance"].default_value = 0.0006; t.links.new(n.outputs[0], k.inputs["Height"]); w = t.nodes.new("ShaderNodeBump"); w.inputs["Strength"].default_value = 0.45; w.inputs["Distance"].default_value = 0.0020; t.links.new(i.outputs[0], w.inputs["Height"]); t.links.new(k.outputs[0], w.inputs["Normal"]); t.links.new(w.outputs[0], b.inputs["Normal"])


def cut(rough):
    def make(t, b, i): b.inputs["Roughness"].default_value = rough; t.links.new(i.outputs[1], b.inputs["Alpha"])
    return make


def skin_look(t, b, a):
    b.inputs["Roughness"].default_value = 0.46; b.inputs["Subsurface Weight"].default_value = 0.28; b.inputs["Subsurface Radius"].default_value = (0.010, 0.0035, 0.0018); b.inputs["Subsurface Scale"].default_value = 0.6; n = t.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 620; n.inputs["Detail"].default_value = 3; k = t.nodes.new("ShaderNodeBump"); k.inputs["Strength"].default_value = 0.28; k.inputs["Distance"].default_value = 0.0006; o = t.nodes.new("ShaderNodeTexCoord"); t.links.new(o.outputs["Object"], n.inputs["Vector"]); t.links.new(n.outputs[0], k.inputs["Height"]); t.links.new(k.outputs[0], b.inputs["Normal"])


def knit_image():
    """Rechte Maschen: lauter ineinandergreifende V aus gedrehtem Garn"""
    n = 256; y, x = np.meshgrid(np.arange(n) / n, np.arange(n) / n, indexing="ij"); h = np.zeros((n, n))
    for side in (0, 1):
        for row in (-1, 0, 1, 2):
            for col in (-1, 0, 1): u = x - col - 0.25 - 0.5 * side; v = y - row; lean = (-1 if side else 1) * 0.55; c = u + lean * (v - 0.5) * 0.42; r = np.hypot(c / 0.215, np.maximum(np.abs(v - 0.5) - 0.42, 0) / 0.30); yarn = np.sqrt(np.clip(1 - r * r, 0, 1)) * (0.82 + 0.18 * np.sin((v * 5 + c * 9 * (-1 if side else 1)) * math.tau)) * (1 - 0.25 * (v - 0.3)); h = np.maximum(h, yarn)
    i = bpy.data.images.new("knit", n, n, float_buffer=True); i.pixels.foreach_set(np.repeat(h[..., None], 4, 2).astype(np.float32).ravel()); i.colorspace_settings.name = "Non-Color"; i.pack(); return i


def wool_look(t, b, a):
    b.inputs["Roughness"].default_value = 0.95; b.inputs["Sheen Weight"].default_value = 0.35; b.inputs["Sheen Roughness"].default_value = 0.5; i = t.nodes.new("ShaderNodeTexImage"); i.image = knit_image(); u = t.nodes.new("ShaderNodeUVMap"); u.uv_map = "uv"; t.links.new(u.outputs[0], i.inputs[0]); k = t.nodes.new("ShaderNodeBump"); k.inputs["Strength"].default_value = 1.0; k.inputs["Distance"].default_value = 0.0030; t.links.new(i.outputs[0], k.inputs["Height"]); t.links.new(k.outputs[0], b.inputs["Normal"])
    r = t.nodes.new("ShaderNodeMapRange"); r.inputs[3].default_value = 0.25; r.inputs[4].default_value = 1.15; t.links.new(i.outputs[0], r.inputs[0]); m = t.nodes.new("ShaderNodeVectorMath"); m.operation = "SCALE"; t.links.new(a.outputs[0], m.inputs[0]); t.links.new(r.outputs[0], m.inputs["Scale"]); t.links.new(m.outputs[0], b.inputs["Base Color"])


def hairs(name, points, radius, color, rough=0.32, tip=0.25):
    """points: (Haare, Punkte, 3)"""
    k, n = points.shape[:2]; c = bpy.data.hair_curves.new(name); c.add_curves([n] * k); q = points.reshape(-1, 3); q = np.stack([q[:, 0], -q[:, 2], q[:, 1]], 1); c.attributes["position"].data.foreach_set("vector", q.astype(np.float32).ravel()); r = c.attributes.get("radius") or c.attributes.new("radius", "FLOAT", "POINT"); r.data.foreach_set("value", np.tile(radius * (1 - (1 - tip) * np.linspace(0, 1, n) ** 2), k).astype(np.float32))
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.remove(t.nodes["Principled BSDF"]); b = t.nodes.new("ShaderNodeBsdfHairPrincipled"); b.parametrization = "COLOR"; b.inputs["Color"].default_value = (*color, 1); b.inputs["Roughness"].default_value = rough
    for key, v in (("Random Roughness", 0.2), ("Random Color", 0.3)):
        if key in b.inputs: b.inputs[key].default_value = v
    t.links.new(b.outputs[0], t.nodes["Material Output"].inputs[0]); c.materials.append(m); o = bpy.data.objects.new(name, c); bpy.context.scene.collection.objects.link(o); return o


def spread(p, f, n, count, want, g):
    """count Punkte auf dem Netz, dort wo want(Ort, Richtung) groß ist"""
    e = p[f]; mid, area = e.mean(1), np.linalg.norm(np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]), axis=1); w = area * np.clip(want(mid, n[f].mean(1)), 0, None); i = g.choice(len(f), count, p=w / w.sum()); a, b = g.random(count), g.random(count); flip = a + b > 1; a[flip], b[flip] = 1 - a[flip], 1 - b[flip]; a, b = a[:, None], b[:, None]; at = e[i, 0] * (1 - a - b) + e[i, 1] * a + e[i, 2] * b; m = n[f[i]].mean(1); return at, m / np.linalg.norm(m, axis=1, keepdims=True)


def grow(at, start, flow, field, long, steps, keep=0.0015):
    """Haare wachsen Stück für Stück, folgen flow(Ort, Weg) und bleiben über der Oberfläche field"""
    q = at.copy(); way = start / np.linalg.norm(start, axis=1, keepdims=True); out = [q.copy()]; step = (long / steps)[:, None]
    for i in range(steps):
        way = flow(q, way, i / steps); way /= np.linalg.norm(way, axis=1, keepdims=True) + 1e-9; q = q + way * step; far = field(q); h = 0.002; low = far < keep * (0.4 + (i / steps) * 1.0)
        if low.any(): s = q[low]; grad = np.stack([field(s + V(*(h if k == j else 0 for k in range(3)))) - far[low] for j in range(3)], 1); grad /= np.linalg.norm(grad, axis=1, keepdims=True) + 1e-9; q[low] = s + grad * (keep * (0.4 + i / steps) - far[low])[:, None]
        out.append(q.copy())
    return np.stack(out, 1)


def person(k, raised):
    who = PEOPLE[k]; g = np.random.default_rng(k + 20); R, B = rot(who.get("wave", who["head"]) if raised else who["head"], who["nod"]), rot(who["body"] if not raised else 0.12); pivot = V(0, -0.075, -0.020); skin_mat, wool_mat = photo("skin", f"{ROOT}/{who['photo']}", pores), material("wool", wool_look)
    turn = lambda p: (p - pivot) @ R.T + pivot; back = lambda p: (p - pivot) @ R + pivot   # Kopf drehen
    body = (lambda p: p @ B.T) if not raised else (lambda p: p); unbody = (lambda p: p @ B) if not raised else (lambda p: p)
    h_ = Human(who["form"], who["size"]); v, faces, uv = h_.part(lambda q: (q[:, 1] > -0.200) & (np.abs(q[:, 0]) < 0.115)); far = np.hypot(v[:, 0], v[:, 2] + 0.034); slim = 1 + (np.minimum(1, 0.0585 / np.maximum(far, 1e-6)) - 1) * smooth(v[:, 1], -0.088, -0.128) * (v[:, 1] < -0.06); v = np.stack([v[:, 0] * slim, v[:, 1], (v[:, 2] + 0.034) * slim - 0.034], 1); o = solid("head", turn(v), faces, uv, skin_mat, 2); p, f, n = baked(o); p, n = back(p), n @ R; head = distance(p, f, (-0.115, -0.215, -0.160), (0.115, 0.170, 0.150))
    for folder, name, image, rough in (("eyes/high-poly", "eye", f"eyes/materials/{who['eye']}_eye.png", 0.06), ("eyelashes/eyelashes02", "lash", "eyelashes/eyelashes02/eyelashes02.png", 0.6)): v, faces, uv = h_.wear(folder); solid(name, turn(v), faces, uv, photo(name, f"{ROOT}/{image}", cut(rough)), 1 if name == "eye" else 0)
    q = p[p[:, 1] > 0.030]; W, top, zl, zh = np.abs(q[(q[:, 1] < 0.10)][:, 0]).max(), q[:, 1].max(), q[:, 2].min(), q[:, 2].max(); mid = V(0, 0.058, (zl + zh) / 2); half = V(W, top - 0.058, (zh - zl) / 2); print("KOPF", np.round([W, top, zl, zh, h_.gap], 4), flush=True)
    color = lin(who["hair"]); scalp = lambda q, m_: smooth(q[:, 1], -0.020 - 0.9 * np.clip(q[:, 2] + 0.03, 0, 1) * 0 , 0.0) * 0 + ((q[:, 1] > 0.052 - 0.0 * q[:, 2]) | ((q[:, 2] < -0.010) & (q[:, 1] > -0.070 + 0.35 * np.clip(np.abs(q[:, 0]) - 0.030, 0, 1)) & ((np.abs(q[:, 0]) < 0.066) | (q[:, 1] > 0.028) | (q[:, 2] < -0.040)))) * (q[:, 2] < 0.074 - 0.25 * np.clip(np.abs(q[:, 0]) - 0.03, 0, 1)) * 1.0
    if who["hat"]:   # Fischermütze: umgeschlagener Rand, gestrickt
        cap = lambda q: egg(q, mid, half + V(0.0095, 0.012, 0.0095)) - 0.0030 * fbm(q * 17, 3, 4) - 0.006 * smooth(q[:, 1], 0.100, 0.150) * fbm(q * 11, 2, 8); low = lambda q: q[:, 1] - 0.036 - 0.10 * q[:, 2] - 0.0025 * fbm(q * 14, 2, 3); rim = lambda q: np.maximum(cap(q) - 0.0075, np.maximum(-low(q), low(q) - 0.036)); hat = lambda q: np.maximum(many([np.maximum(cap(q), -low(q) + 0.002), rim(q)], 0.004), -egg(q, mid, half + V(0.0030, 0.004, 0.0030)))
        h = net(hat, (-0.115, 0.000, -0.145), (0.115, 0.175, 0.120), 0.0020, 160000); q = np.asarray(h.p, float); a = np.arctan2(q[:, 0], q[:, 2] + 0.018); far = np.hypot(q[:, 0], q[:, 2] + 0.018); rib = smooth(low(q), 0.040, 0.034); uv = np.stack([a * 0.088 / 0.0092, (q[:, 1] + 0.35 * np.clip(0.05 - far, 0, 1)) / 0.0068], 1); c = lin(who["hat"]) * (0.85 + 0.35 * fbm(q * 60, 3, 2))[:, None] * (1 - 0.30 * rib * (np.cos(a * 46) < 0))[:, None]; q2 = q + normals(h) * (rib * 0.0016 * np.cos(a * 46))[:, None]; blender_mesh("hat", turn(q2), h.f, np.clip(c, 0.001, 1), wool_mat, uv)
        at, m_ = spread(q2, np.asarray(h.f), normals(h), 9000, lambda q, n_: (cap(q) > -0.004) * 1.0, g); w = m_ + g.normal(0, 0.7, at.shape); hairs("fuzz", turn_all(np.stack([at, at + w * 0.0012, at + w * 0.0022 + g.normal(0, 0.0007, at.shape)], 1), turn), 0.000055, lin(who["hat"]) * 1.6 + 0.02, 0.6)
        at, m_ = spread(p, f, n, 5200, lambda q, n_: scalp(q, n_) * (q[:, 1] < 0.045), g); s_ = grow(at, m_ * 0.5 + V(0, -1, -0.3), lambda q, w, t: w + V(0, -0.25, -0.05) + g.normal(0, 0.10, q.shape), head, g.uniform(0.018, 0.034, len(at)), 7); hairs("side", turn_all(s_, turn), 0.00007, color)
    else:
        long = k == 1; count = 46000 if long else 56000; at, m_ = spread(p, f, n, count, scalp, g); part = V(0.022, 0, 0)
        both_ = lambda q: np.minimum(head(q), trunk(unbody(turn(q)), who["fat"], raised)) if long else head(q)
        if long:   # schulterlang, hinter das Ohr gestrichen, einzelne Strähnen
            lock = np.floor(np.arctan2(at[:, 0], at[:, 2] + 0.02) * 9 + fbm(at * 40, 2, 3) * 2); shift = np.random.default_rng(5).normal(0, 1, (400, 3))[(lock.astype(int) * 37) % 400]; side = np.sign(at[:, 0] - part[0]); start = m_ * 0.22 + np.stack([side * 0.55, np.full(count, 0.06), np.full(count, -0.45)], 1); flow = lambda q, w, t: w * (1.0 - 0.15 * t) + np.stack([side * 0.10 * (1 - t) - 0.22 * side * (t > 0.55), np.full(count, -0.46 - 0.25 * t), np.where(q[:, 2] > 0.0, -0.22, 0.02) * (1 - t)], 1) + shift * 0.058 + 0.05 * np.sin(t * 16 + shift[:, :1] * 3) * V(1, 0, 1) + g.normal(0, 0.035, q.shape); s_ = grow(at, start, flow, both_, g.uniform(0.24, 0.34, count) * (1 - 0.3 * (at[:, 1] < 0)), 26, 0.004)
        elif k == 2:   # kurz und dicht gekräuselt: Jedes Haar dreht sich eng um seine eigene Achse
            count = 60000; over = lambda q: q[:, 1] - np.interp(q[:, 2], [-0.10, -0.06, -0.035, -0.01, 0.03, 0.075], [-0.055, -0.045, -0.010, 0.030, 0.046, 0.066]) - 0.003 * fbm(q * 90, 2, 5); at, m_ = spread(p, f, n, count, lambda q, n_: smooth(over(q), -0.004, 0.012), g); u_ = np.cross(m_, V(0.3, 0.2, 1)); u_ /= np.linalg.norm(u_, axis=1, keepdims=True); v_ = np.cross(m_, u_); turn0 = np.floor(fbm(at * 160, 2, 3) * 9)[:, None] * 1.7 + g.normal(0, 0.5, (count, 1)); high = (0.0035 + 0.0135 * smooth(over(at), 0.0, 0.050) + g.uniform(-0.002, 0.003, count))[:, None]; t_ = np.linspace(0, 1, 16)
            s_ = np.stack([at + m_ * high * t + 0.0016 * min(1, t * 4) * (np.cos(turn0 + t * 17) * u_ + np.sin(turn0 + t * 17) * v_) for t in t_], 1)
        else: whirl = V(0.012, 0.125, -0.070); start = m_ * 0.85 + (at - whirl) * 7 + g.normal(0, 0.22, at.shape); s_ = grow(at, start, lambda q, w, t: w + (q - whirl) * 1.4 + V(0, -0.20, 0) + g.normal(0, 0.13, q.shape), both_, np.where(at[:, 1] > 0.05, g.uniform(0.045, 0.075, count), g.uniform(0.012, 0.024, count) + 0.026 * smooth(at[:, 1], -0.03, 0.05)), 12, 0.0016)
        hairs("hair", turn_all(s_, turn), 0.000060, color, 0.30)
    brow = lambda q, n_: np.exp(-(np.abs(q[:, 1] - 0.0205 - 0.05 * np.abs(q[:, 0]) + 5.5 * np.clip(np.abs(q[:, 0]) - 0.030, 0, 1) ** 2 * 8) / 0.0032) ** 2) * (np.abs(q[:, 0]) > 0.010) * (np.abs(q[:, 0]) < 0.048) * (q[:, 2] > 0.045); at, m_ = spread(p, f, n, 900, brow, g); s_ = grow(at, m_ * 0.35 + np.stack([np.sign(at[:, 0]), np.full(len(at), 0.25), 0 * at[:, 0]], 1), lambda q, w, t: w + g.normal(0, 0.1, q.shape), head, g.uniform(0.006, 0.010, len(at)), 5, 0.0008); hairs("brow", turn_all(s_, turn), 0.00006, color * 0.7)
    if who["beard"]:
        area = lambda q, n_: ((q[:, 1] < -0.040 - 0.55 * np.clip(0.062 - np.abs(q[:, 0]), 0, 1) * 0) & (q[:, 1] > -0.120) & (q[:, 2] > -0.015) & (np.hypot(q[:, 0] * 0.9, (q[:, 1] + 0.0655) * 1.6) > 0.0215)) * smooth(q[:, 1], -0.018, -0.046) * 1.0 + ((np.abs(q[:, 1] + 0.0520) < 0.0055) & (np.abs(q[:, 0]) < 0.030) & (q[:, 2] > 0.06)) * 1.3; at, m_ = spread(p, f, n, 21000, area, g); s_ = grow(at, m_ * 0.8 + V(0, -0.8, 0.1), lambda q, w, t: w + V(0, -0.22, 0.03) + g.normal(0, 0.26, q.shape), head, g.uniform(0.4, 1.0, len(at)) * who["beard"] * (0.45 + 0.9 * smooth(at[:, 1], -0.05, -0.10)), 9, 0.001); hairs("beard", turn_all(s_, turn), 0.00007, color * 1.15, 0.4)
    # Pullover
    w = net(lambda q: trunk(q, who["fat"], raised), (-0.34, -0.80, -0.20), (0.40, -0.105, 0.19), 0.0042, 260000); q = np.asarray(w.p, float); a = np.arctan2(q[:, 0], q[:, 2] + 0.03); on = np.abs(q[:, 0]) > 0.185; r = np.hypot(q[:, 0], q[:, 2] + 0.03); arm = np.arctan2(np.abs(q[:, 0]) - 0.215, q[:, 2] + 0.03); uv = np.stack([np.where(on, arm * 0.052, a * np.where(q[:, 1] > -0.20, 0.072, 0.145)) / 0.0092, q[:, 1] / 0.0068], 1); c = lin(who["wool"]) * (0.86 + 0.30 * fbm(q * 45, 3, 2) + 0.18 * fbm(q * 9, 2, 6))[:, None]; collar = smooth(q[:, 1], -0.205, -0.190) * (r < 0.095); q = q + normals(w) * (collar * 0.0018 * np.cos(a * 44))[:, None]; blender_mesh("wool", body(q), w.f, np.clip(c, 0.001, 1), wool_mat, uv)
    at, m_ = spread(q, np.asarray(w.f), normals(w), 30000, lambda q, n_: (q[:, 1] > -0.76) * 1.0, g); w_ = m_ + g.normal(0, 0.8, at.shape); hairs("fluff", turn_all(np.stack([at, at + w_ * 0.0015, at + w_ * 0.0028 + g.normal(0, 0.0010, at.shape)], 1), body), 0.00006, lin(who["wool"]) * 1.5 + 0.02, 0.6)


turn_all = lambda s, turn: turn(s.reshape(-1, 3)).reshape(s.shape)


def lower_arm(k):
    who = PEOPLE[k]; g = np.random.default_rng(k); at = V(ELBOW[0], ELBOW[1], 0.050); wool_mat, skin_mat = material("wool", wool_look), photo("skin", f"{ROOT}/{who['photo']}", pores)
    m = net(forearm, (-0.075, -0.075, -0.075), (0.075, 0.300, 0.075), 0.0026, 120000); q = np.asarray(m.p, float); a = np.arctan2(q[:, 0], q[:, 2]); q[:, 1] = np.minimum(q[:, 1], 0.262 + 0.001 * np.cos(a * 20)); cuff = smooth(q[:, 1], 0.205, 0.215); q = q + normals(m) * (cuff * (0.0030 + 0.0016 * np.cos(a * 30)))[:, None]; uv = np.stack([a * 0.045 / 0.0092, q[:, 1] / 0.0068], 1); blender_mesh("sleeve", q + at, m.f, np.clip(lin(who["wool"]) * (0.86 + 0.30 * fbm(q * 45, 3, 2))[:, None], 0.001, 1), wool_mat, uv)
    # Die Hand: Handgelenk am Bündchen, Finger nach oben, Handfläche nach vorn
    h = Human(who["form"] + [("hands/l-hand-fingers-distance-incr", 0.55)], who["size"]); wrist, knuckle, index, little, thumb = (h.at("joint-l-" + n) for n in ("hand", "finger-3-1", "finger-2-1", "finger-5-1", "finger-1-4")); y = knuckle - wrist; y /= np.linalg.norm(y); x = little - index; x -= y * (x @ y); x /= np.linalg.norm(x); z = np.cross(x, y); print("HAND", round(float((thumb - wrist) @ z), 3), round(float((thumb - wrist) @ x), 3), flush=True)
    near = lambda q: ((q - wrist) @ y > -0.060) & (np.linalg.norm(q - wrist, axis=1) < 0.24) & (np.abs((q - wrist) @ x) < 0.14); v, faces, uv = h.part(near); solid("hand", (v - wrist) @ np.stack([x, y, z], 1) + V(0, 0.272, 0) + at, faces, uv, skin_mat, 2)
    at_, m_ = spread(q, np.asarray(m.f), normals(m), 7000, lambda q, n_: np.ones(len(q)), g); w_ = m_ + g.normal(0, 0.8, at_.shape); hairs("fluff", np.stack([at_, at_ + w_ * 0.0015, at_ + w_ * 0.0028], 1) + at, 0.00006, lin(who["wool"]) * 1.5 + 0.02, 0.6)


for w in WHO:
    s = scene(); person(w % 3, w >= 3) if w < 6 else lower_arm(w % 3); s.render.filepath = os.path.join(OUT, f"crew{w}.png"); bpy.ops.render.render(write_still=True); print("NEU", w, flush=True)
