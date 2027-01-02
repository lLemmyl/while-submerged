"""Zimmer hinter den Bullaugen: echte kleine Räume mit Möbel-Scans von Poly Haven (alles CC0), in Blender ausgeleuchtet.
blender -b --factory-startup -P rooms.py -- MOEBEL STOFFE ZIEL ZIMMER[,ZIMMER] [PROBEN] [BREITE]
Ergebnis je Zimmer: Farbe und Tiefe als EXR. rooms_pack.py macht daraus ein Bild für das Spiel.
Maße in Metern: x nach rechts, y in den Raum hinein, z nach oben. Das Fenster sitzt bei y = 0 in halber Höhe, sein Radius ist U."""
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Matrix

U = 0.54; W, H, D = 1.95 * U, 1.70 * U, 3.80 * U; BACK = 3.2 * U   # halbe Breite, halbe Höhe, Tiefe, Abstand der Kamera
A = sys.argv[sys.argv.index('--') + 1:]; MODELS, STUFF, OUT, WHICH = A[:4]; SAMPLES = int(A[4]) if len(A) > 4 else 160; WIDE = int(A[5]) if len(A) > 5 else 1024
pi = math.pi; SKIP = 'nur_neue' in A

def clean():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global C, cache, mats; C = bpy.context.scene.collection; cache = {}; mats = {}; random.seed(7)

# ---------- Stoffe
def stuff(name, size=1.0, tint=None, rough=None, metal=0.0, bump=1.0, mix=1.0, uv=False, turn=0.0, sheen=0.0):
    key = (name, size, tint, rough, metal, bump, mix, uv, turn, sheen)
    if key in mats: return mats[key]
    m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF'] if 'Principled BSDF' in n else next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    co = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / size,) * 3 if not uv else (1, 1, 1); mp.inputs['Rotation'].default_value = (0, 0, turn); l.new(co.outputs['UV' if uv else 'Object'], mp.inputs[0])
    def image(kind, colour):
        path = f'{STUFF}/{name}_{kind}.jpg'
        if not os.path.exists(path): return None
        t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path, check_existing=True); t.image.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
        if not uv: t.projection = 'BOX'; t.projection_blend = 0.15
        l.new(mp.outputs[0], t.inputs[0]); return t
    d, nr, r = image('d', True), image('n', False), image('r', False)
    if d:
        out = d.outputs[0]
        if tint:   # Farbe des Fotos gegen einen Anstrich tauschen, Flecken und Kratzer bleiben
            g = n.new('ShaderNodeRGBToBW'); l.new(out, g.inputs[0]); mu = n.new('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs[0].default_value = 1
            k = n.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = tint[3] if len(tint) > 3 else 2.0; l.new(g.outputs[0], k.inputs[0])
            mu.inputs[6].default_value = (*tint[:3], 1); l.new(k.outputs[0], mu.inputs[7]); q = n.new('ShaderNodeMix'); q.data_type = 'RGBA'; q.inputs[0].default_value = mix; l.new(out, q.inputs[6]); l.new(mu.outputs[2], q.inputs[7]); out = q.outputs[2]
        l.new(out, b.inputs['Base Color'])
    elif tint: b.inputs['Base Color'].default_value = (*tint[:3], 1)
    if r and rough is None: l.new(r.outputs[0], b.inputs['Roughness'])
    elif rough is not None: b.inputs['Roughness'].default_value = rough
    if nr:
        nm = n.new('ShaderNodeNormalMap'); nm.inputs[0].default_value = 0
        # ohne UV gibt es keine Tangenten, deshalb Höhe aus dem Foto
        if uv: nm.inputs[0].default_value = bump; l.new(nr.outputs[0], nm.inputs[1]); l.new(nm.outputs[0], b.inputs['Normal'])
        elif d:
            g = n.new('ShaderNodeRGBToBW'); l.new(d.outputs[0], g.inputs[0]); bu = n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.35 * bump; bu.inputs['Distance'].default_value = 0.004; l.new(g.outputs[0], bu.inputs['Height']); l.new(bu.outputs[0], b.inputs['Normal'])
    b.inputs['Metallic'].default_value = metal
    if sheen: b.inputs['Sheen Weight'].default_value = sheen
    mats[key] = m; return m

def plain(colour, rough=0.4, metal=0.0, glow=0.0, wear=0.0, coat=0.0):
    key = ('plain', colour, rough, metal, glow, wear, coat)
    if key in mats: return mats[key]
    m = bpy.data.materials.new('plain'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*colour, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat
    co = n.new('ShaderNodeTexCoord'); z = n.new('ShaderNodeTexNoise'); z.inputs['Scale'].default_value = 14; z.inputs['Detail'].default_value = 8; l.new(co.outputs['Object'], z.inputs['Vector'])
    r = n.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value = max(0.05, rough - 0.16); r.inputs['To Max'].default_value = min(1, rough + 0.2); l.new(z.outputs[0], r.inputs[0]); l.new(r.outputs[0], b.inputs['Roughness'])
    if wear:   # an manchen Stellen abgegriffen und schmutzig
        k = n.new('ShaderNodeMapRange'); k.inputs[1].default_value = 0.42; k.inputs[2].default_value = 0.72; k.inputs[4].default_value = wear; l.new(z.outputs[0], k.inputs[0]); q = n.new('ShaderNodeMix'); q.data_type = 'RGBA'; q.inputs[6].default_value = (*colour, 1); q.inputs[7].default_value = (colour[0] * 0.22 + 0.02, colour[1] * 0.18 + 0.012, colour[2] * 0.15 + 0.008, 1); l.new(k.outputs[0], q.inputs[0]); l.new(q.outputs[2], b.inputs['Base Color'])
    if glow: b.inputs['Emission Color'].default_value = (*colour, 1); b.inputs['Emission Strength'].default_value = glow
    mats[key] = m; return m

BRASS = lambda: plain((0.72, 0.47, 0.17), 0.24, 1.0, 0, 0.55); COPPER = lambda: plain((0.76, 0.33, 0.16), 0.28, 1.0, 0, 0.6); STEEL = lambda: plain((0.50, 0.51, 0.52), 0.32, 1.0, 0, 0.4)
CREAM = lambda: plain((0.72, 0.66, 0.50), 0.42, 0, 0, 0.35, 0.3); DARK = lambda: plain((0.030, 0.032, 0.035), 0.38, 0, 0, 0.0, 0.3); WHITE = lambda: plain((0.80, 0.78, 0.72), 0.14, 0, 0, 0.0, 0.6)

# ---------- Formen
def add(me, mat, name='o', smooth=True):
    o = bpy.data.objects.new(name, me); C.objects.link(o)
    if mat: me.materials.append(mat)
    if smooth: me.shade_auto_smooth(angle=0.7) if hasattr(me, 'shade_auto_smooth') else [setattr(p, 'use_smooth', True) for p in me.polygons]
    return o

def box(x0, x1, y0, y1, z0, z1, mat, bevel=0.004, uv=False):
    b = bmesh.new(); bmesh.ops.create_cube(b, size=1); bmesh.ops.scale(b, vec=(x1 - x0, y1 - y0, z1 - z0), verts=b.verts); me = bpy.data.meshes.new('box')
    if bevel: bmesh.ops.bevel(b, geom=b.edges[:], offset=min(bevel, 0.45 * min(x1 - x0, y1 - y0, z1 - z0)), segments=3, profile=0.5, affect='EDGES')
    b.to_mesh(me); b.free(); o = add(me, mat); o.location = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return o

def turned(profile, mat, at=(0, 0, 0), axis='Z', n=48, caps=True):
    """Drehteil aus (Radius, Höhe)"""
    b = bmesh.new(); rows = [[b.verts.new((r * math.cos(2 * pi * i / n), r * math.sin(2 * pi * i / n), z)) for i in range(n)] for r, z in profile]
    for p, q in zip(rows, rows[1:]):
        for i in range(n): b.faces.new((p[i], p[(i + 1) % n], q[(i + 1) % n], q[i]))
    for row in (rows[0], rows[-1]) if caps else ():
        try: b.faces.new(row)
        except ValueError: pass
    bmesh.ops.recalc_face_normals(b, faces=b.faces); me = bpy.data.meshes.new('turned'); b.to_mesh(me); b.free(); o = add(me, mat); o.location = at
    o.rotation_euler = {'Z': (0, 0, 0), 'X': (0, pi / 2, 0), 'Y': (pi / 2, 0, 0)}[axis]; return o

def tube(points, r, mat, bend=0.06, n=16):
    """Rohr mit runden Bögen"""
    cu = bpy.data.curves.new('tube', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = n // 4; p = [Vector(q) for q in points]; out = [p[0]]
    for a, b, c in zip(p, p[1:], p[2:]):
        u, v = (a - b), (c - b); k = min(bend, u.length / 2, v.length / 2); u, v = b + u.normalized() * k, b + v.normalized() * k
        out += [(u * (1 - t) ** 2 + b * 2 * t * (1 - t) + v * t * t) for t in [i / 8 for i in range(9)]]
    out.append(p[-1]); s = cu.splines.new('POLY'); s.points.add(len(out) - 1)
    for q, v in zip(s.points, out): q.co = (*v, 1)
    s.use_smooth = True; o = bpy.data.objects.new('tube', cu); C.objects.link(o); cu.materials.append(mat); return o

def pipe(points, r, mat, collars=True):
    o = tube(points, r, mat, r * 3)
    if collars:
        for a, b in zip(points, points[1:]):
            a, b = Vector(a), Vector(b); d = b - a; axis = 'XYZ'[max(range(3), key=lambda i: abs(d[i]))]
            for t in (0.22, 0.78): turned([(r, -0.018), (r * 1.55, -0.018), (r * 1.55, 0.018), (r, 0.018)], mat, a + d * t, axis, 24)
    return o

def sheet(path, x, y, z, w, h, turn=0.0, curl=0.012, flat=False):
    """Ein Blatt Papier, an der Wand oder flach auf dem Tisch"""
    b = bmesh.new(); uv = b.loops.layers.uv.new('u'); n = 14; g = [[b.verts.new(((i / n - 0.5) * w, -curl * (abs(i / n - 0.5) * 2) ** 3 - curl * 0.7 * (j / n) ** 6 * (0.5 + 0.5 * math.sin(i)), (j / n - 0.5) * h)) for j in range(n + 1)] for i in range(n + 1)]
    for i in range(n):
        for j in range(n):
            f = b.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]))
            for loop, (u, v) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): loop[uv].uv = (u / n, v / n)
    me = bpy.data.meshes.new('sheet'); b.to_mesh(me); b.free(); o = add(me, stuff(path, uv=True, rough=0.8)); o.location = (x, y, z); o.rotation_euler = (-pi / 2, 0, turn) if flat else (0, turn, 0); return o

def put(name, x, y, z, turn=0.0, scale=1.0, lay=(0, 0), only=None):
    """Ein Möbelstück aus der Sammlung. Mitte unten steht auf x, y, z"""
    if name not in cache:
        old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{MODELS}/{name}/{name}.gltf'); new = [o for o in bpy.data.objects if o not in old]; bpy.context.view_layer.update()
        cache[name] = [(o.data, o.matrix_world.copy(), o.name) for o in new if o.type == 'MESH']
        for o in new: bpy.data.objects.remove(o)
        for m in bpy.data.materials:   # Glas wird als milchiges Glas gebacken, durchsichtiges bliebe schwarz
            if m.name.startswith('chemistry_set_glass') and m.use_nodes and not m.get('milk'):
                m['milk'] = 1; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); [m.node_tree.links.remove(k) for i in ('Base Color', 'Alpha', 'Metallic', 'Roughness') for k in list(b.inputs[i].links)]; b.inputs['Base Color'].default_value = (0.42, 0.52, 0.49, 1); b.inputs['Alpha'].default_value = 1; b.inputs['Metallic'].default_value = 0; b.inputs['Roughness'].default_value = 0.12
    parts = [p for p in cache[name] if not only or any(k in p[2] for k in only)]
    c = [m @ v.co for d, m, _ in parts for v in d.vertices]; lo = [min(v[i] for v in c) for i in range(3)]; hi = [max(v[i] for v in c) for i in range(3)]
    T_ = Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Rotation(lay[0], 4, 'X') @ Matrix.Rotation(lay[1], 4, 'Y') @ Matrix.Scale(scale, 4) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]))
    for d, m, k in parts: o = bpy.data.objects.new(k, d); o.matrix_world = T_ @ m; C.objects.link(o)

def lamp(x, y, z, power, r=0.03, colour=(1.0, 0.62, 0.30)):
    d = bpy.data.lights.new('l', 'POINT'); d.energy = power; d.color = colour; d.shadow_soft_size = r; o = bpy.data.objects.new('l', d); o.location = (x, y, z); C.objects.link(o); return o
def bulb(x, y, z, r=0.028, glow=60, colour=(1.0, 0.60, 0.26)):
    o = turned([(0.0001, -r * 1.25)] + [(r * math.sin(a), -r * 1.25 * math.cos(a)) for a in [i * pi / 14 for i in range(1, 12)]] + [(r * 0.45, r * 1.5)], plain(colour, 0.3, 0, glow), (x, y, z)); o.visible_shadow = False; return o

def cloth(x0, x1, y0, y1, z, mat, over=0.16, fold=0.05, seed=1, thick=0.012):
    """Eine Decke, die wirklich über die Matratze fällt"""
    n, k = 90, 64; b = bmesh.new(); random.seed(seed); ph = [random.uniform(0, 6.3) for _ in range(8)]
    g = [[b.verts.new((x0 + (x1 - x0) * i / n + 0.012 * math.sin(j * 0.31 + ph[0]), y0 - over + (y1 - y0 + over) * j / k, z + 0.05 + fold * (0.5 + 0.5 * math.sin(i * 0.16 + ph[1] + 1.4 * math.sin(j * 0.11 + ph[2]))) + fold * 0.6 * math.sin(i * 0.37 + j * 0.23 + ph[3]))) for j in range(k + 1)] for i in range(n + 1)]
    for i in range(n):
        for j in range(k): b.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]))
    me = bpy.data.meshes.new('cloth'); b.to_mesh(me); b.free(); o = add(me, mat)
    bed = box(x0 - 0.02, x1 + 0.02, y0, y1 + 0.02, z - 0.14, z, None, 0.03); bed.modifiers.new('c', 'COLLISION'); bed.collision.thickness_outer = 0.006; bed.collision.cloth_friction = 25
    m = o.modifiers.new('cloth', 'CLOTH'); m.settings.quality = 6; m.settings.mass = 0.35; m.settings.bending_stiffness = 0.9; m.settings.tension_stiffness = 12; m.settings.compression_stiffness = 6; m.collision_settings.distance_min = 0.005; m.point_cache.frame_start = 1; m.point_cache.frame_end = 34
    for f in range(1, 35): bpy.context.scene.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); bpy.data.objects.remove(bed); bpy.context.scene.frame_set(1)
    o = add(me, None); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = thick; s.offset = 1; v = o.modifiers.new('v', 'SUBSURF'); v.levels = v.render_levels = 1; return o

def pillow(x, y, z, w, d, h, mat, turn=0.0):
    b = bmesh.new(); n = 24
    def at(i, j, s): u, v = i / n * 2 - 1, j / n * 2 - 1; k = max(0, (1 - u ** 4) * (1 - v ** 4)) ** 0.42; pin = 1 - 0.10 * (u * u + v * v - u * u * v * v) + 0.05 * abs(u * v); return (u * w / 2 * pin, v * d / 2 * pin, s * h / 2 * k * (1 + 0.06 * math.sin(u * 7 + v * 5)))
    for s in (1, -1):
        g = [[b.verts.new(at(i, j, s)) for j in range(n + 1)] for i in range(n + 1)]
        for i in range(n):
            for j in range(n): b.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]))
    bmesh.ops.remove_doubles(b, verts=b.verts, dist=0.0005); bmesh.ops.recalc_face_normals(b, faces=b.faces); me = bpy.data.meshes.new('p'); b.to_mesh(me); b.free(); o = add(me, mat); o.location = (x, y, z + h / 2); o.rotation_euler = (0, 0, turn); return o

def gauge(x, y, z, r, angle=0.6, glow=0.0, face=None):
    turned([(r * 0.86, -0.004), (r, -0.004), (r * 1.10, 0.012), (r * 1.10, 0.030), (r * 0.98, 0.042), (r * 0.88, 0.036), (r * 0.86, 0.02)], BRASS(), (x, y, z), 'Y', 56, False); turned([(r * 0.90, 0.0), (r * 0.90, 0.014)], face or plain((0.86, 0.82, 0.70), 0.5, 0, glow), (x, y, z), 'Y', 40)
    for i in range(13):
        a = -2.3 + 4.6 * i / 12; long = 0.16 if i % 3 == 0 else 0.09; o = box(-0.0014 - 0.0010 * (i % 3 == 0), 0.0014 + 0.0010 * (i % 3 == 0), -0.0005, 0.0005, 0, r * long, DARK(), 0); o.location = (x + math.sin(a) * r * 0.68, y - 0.0155, z + math.cos(a) * r * 0.68); o.rotation_euler = (0, a, 0)
    o = box(-0.0024, 0.0024, -0.0005, 0.0005, -r * 0.12, r * 0.66, plain((0.55, 0.03, 0.02), 0.4), 0); o.location = (x + math.sin(angle) * r * 0.27, y - 0.021, z + math.cos(angle) * r * 0.27); o.rotation_euler = (0, angle, 0); turned([(r * 0.09, 0.012), (r * 0.09, 0.026), (r * 0.04, 0.030)], BRASS(), (x, y, z), 'Y', 20)

def wheel(x, y, z, r, mat, spokes=5, thick=0.012, axis='Y'):
    n, k = 56, 12; b = bmesh.new(); g = [[b.verts.new(((r + thick * math.cos(v)) * math.cos(u), thick * math.sin(v), (r + thick * math.cos(v)) * math.sin(u))) for v in [2 * pi * j / k for j in range(k)]] for u in [2 * pi * i / n for i in range(n)]]
    for i in range(n):
        for j in range(k): b.faces.new((g[i][j], g[i][(j + 1) % k], g[(i + 1) % n][(j + 1) % k], g[(i + 1) % n][j]))
    me = bpy.data.meshes.new('w'); b.to_mesh(me); b.free(); o = add(me, mat); o.location = (x, y, z)
    for i in range(spokes): a = 2 * pi * i / spokes + 0.3; tube([(x, y, z), (x + r * math.cos(a), y, z + r * math.sin(a))], thick * 0.62, mat, 0)
    turned([(r * 0.17, -0.02), (r * 0.17, 0.02)], mat, (x, y, z), 'Y', 24)

def plate(x, y, z, r, colour, lean=0.18):
    o = turned([(0.0001, 0), (r * 0.55, 0), (r * 0.62, 0.006), (r, 0.022), (r, 0.026), (r * 0.60, 0.011), (0.0001, 0.006)], plain(colour, 0.12, 0, 0, 0, 0.8), (x, y, z), 'Y', 56); o.rotation_euler = (pi / 2 - lean, 0, 0)

def mug(x, y, z, colour, turn=0.4):
    m = plain(colour, 0.14, 0, 0, 0, 0.8); turned([(0.034, 0), (0.038, 0.004), (0.040, 0.086), (0.037, 0.088), (0.035, 0.010), (0.0001, 0.008)], m, (x, y, z)); a = Vector((math.cos(turn), math.sin(turn), 0)); p = Vector((x, y, z)); tube([p + a * 0.037 + Vector((0, 0, 0.070)), p + a * 0.066 + Vector((0, 0, 0.068)), p + a * 0.066 + Vector((0, 0, 0.026)), p + a * 0.037 + Vector((0, 0, 0.022))], 0.0055, m, 0.02)

# ---------- Der leere Raum: Boden, gewölbte Außenwand, Spanten mit Nieten, Rohre unter der Decke
CURVE = [(D, 0.0), (D, 1.02)] + [(D - 0.62 * (1 - math.cos(a)), 1.02 + (2 * H - 1.02) * math.sin(a)) for a in [i * pi / 2 / 14 for i in range(1, 15)]] + [(-0.02, 2 * H)]
def band(points, x0, x1, mat, inset=0.0):
    b = bmesh.new(); c = Vector((D * 0.45, H)); g = []
    for y, z in points: v = Vector((y, z)); v += (c - v).normalized() * inset; g.append((b.verts.new((x0, v.x, v.y)), b.verts.new((x1, v.x, v.y))))
    for p, q in zip(g, g[1:]): b.faces.new((p[0], p[1], q[1], q[0]))
    me = bpy.data.meshes.new('band'); b.to_mesh(me); b.free(); return add(me, mat)
def shell(floor, wall, side, ribs, ceiling=None, frames=(-0.62, 0.0, 0.62), pipes=True):
    box(-W - 0.1, W + 0.1, -0.05, D + 0.1, -0.05, 0, floor, 0); band(CURVE[:3 if ceiling else None], -W - 0.05, W + 0.05, wall)
    if ceiling: band(CURVE[2:], -W - 0.05, W + 0.05, ceiling)
    for s in (-1, 1): box(min(s * W, s * (W + 0.06)), max(s * W, s * (W + 0.06)), -0.02, D + 0.1, 0, 2 * H + 0.05, side, 0)
    front = [(-W - 0.1, W + 0.1, 0, H - U * 1.02), (-W - 0.1, W + 0.1, H + U * 1.02, 2 * H + 0.05), (-W - 0.1, -U * 1.02, H - U * 1.02, H + U * 1.02), (U * 1.02, W + 0.1, H - U * 1.02, H + U * 1.02)]
    for x0, x1, z0, z1 in front: o = box(x0, x1, -0.05, -0.012, z0, z1, wall, 0); o.visible_camera = False
    for x in frames:   # Spanten: Steg und Gurt, alle paar Zentimeter ein Niet
        band(CURVE, x - 0.004, x + 0.004, ribs, 0.0); s = band(CURVE, x - 0.030, x + 0.030, ribs, 0.055); m = s.modifiers.new('s', 'SOLIDIFY'); m.thickness = 0.008; m.offset = 0
        w = band(CURVE, x - 0.0045, x + 0.0045, ribs, 0.028); m = w.modifiers.new('s', 'SOLIDIFY'); m.thickness = 0.056; m.offset = 0
        c = Vector((D * 0.45, H)); far = 0; last = None
        for (ya, za), (yb, zb) in zip(CURVE, CURVE[1:]):
            a, b = Vector((ya, za)), Vector((yb, zb)); long = (b - a).length; t = -far
            while t < long:
                if t >= 0:
                    p = a + (b - a) * t / long; q = p + (c - p).normalized() * 0.060
                    for dx in (-0.019, 0.019):
                        o = turned([(0.0001, 0.005), (0.004, 0.0042), (0.0062, 0.0)], ribs, (x + dx, q.x, q.y), 'Z', 10); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector((0, *(c - p).normalized())))
                t += 0.075
            far = (far + long) % 0.075
    if pipes:
        pipe([(-W, 0.42, 2 * H - 0.085), (W, 0.42, 2 * H - 0.085)], 0.030, COPPER()); pipe([(-W, 0.53, 2 * H - 0.075), (W, 0.53, 2 * H - 0.075)], 0.021, CREAM()); 
        for i in range(4): tube([(-W, 0.62 + i * 0.016, 2 * H - 0.07 - 0.006 * (i % 2)), (W, 0.62 + i * 0.016, 2 * H - 0.07)], 0.007, DARK(), 0)
    for s in (-1, 1): box(min(s * W, s * (W - 0.012)), max(s * W, s * (W - 0.012)), 0, D, 0, 0.09, ribs, 0.004)
    box(-W, W, D - 0.014, D, 0, 0.09, ribs, 0.004)
    for o in C.objects: o['wall'] = 1   # gehört zum leeren Raum

def shade_lamp(x, y, z, colour, power=16):
    """Pendelleuchte mit Emailschirm"""
    m = plain(colour, 0.2, 0, 0, 0.2, 0.8); o = turned([(0.020, 0.10), (0.034, 0.085), (0.046, 0.055), (0.13, 0.006), (0.135, 0.0), (0.128, 0.002), (0.044, 0.050), (0.020, 0.085)], m, (x, y, z)); tube([(x, y, z + 0.1), (x, y, 2 * H)], 0.004, DARK(), 0); bulb(x, y, z + 0.018); lamp(x, y, z + 0.0, power)
def cage_lamp(x, y, z, power=12, d=(0, -1, 0)):
    turned([(0.055, 0.0), (0.055, 0.02), (0.042, 0.03), (0.042, 0.05)], BRASS(), (x, y, z), 'Y', 32); o = bulb(x, y - 0.085, z, 0.030, 45); lamp(x, y - 0.09, z, power)
    for i in range(6): a = i * pi / 3; c, s = math.cos(a), math.sin(a); tube([(x + 0.045 * c, y - 0.04, z + 0.045 * s), (x + 0.047 * c, y - 0.13, z + 0.047 * s), (x, y - 0.155, z)], 0.0028, BRASS(), 0.03)

def onwall(s, y0, make):
    """Baut etwas wie an der Rückwand (x an der Wand entlang, y = 0 die Wand, davor ist y negativ) und hängt es an die Seitenwand s (-1 links, 1 rechts) bei Tiefe y0"""
    old = set(bpy.data.objects); make(); bpy.context.view_layer.update(); M = Matrix.Translation((s * W, y0, 0)) @ Matrix.Rotation(-s * pi / 2, 4, 'Z')
    for o in [o for o in bpy.data.objects if o not in old]: o.matrix_world = M @ o.matrix_world
def framed(path, x, z, w, h, mat, mount=0.028, tilt=0.0):
    """Bild unter Rahmen mit Passepartout, nicht ganz gerade"""
    old = set(bpy.data.objects); t = 0.016
    for a in ((-w / 2 - t, w / 2 + t, h / 2, h / 2 + t), (-w / 2 - t, w / 2 + t, -h / 2 - t, -h / 2), (-w / 2 - t, -w / 2, -h / 2, h / 2), (w / 2, w / 2 + t, -h / 2, h / 2)): box(a[0], a[1], -0.024, -0.002, a[2], a[3], mat, 0.004)
    box(-w / 2, w / 2, -0.010, -0.002, -h / 2, h / 2, plain((0.62, 0.56, 0.44), 0.8), 0); sheet(path, 0, -0.012, 0, w - 2 * mount, h - 2 * mount, 0, 0.0)
    bpy.context.view_layer.update(); M = Matrix.Translation((x, 0, z)) @ Matrix.Rotation(tilt, 4, 'Y')
    for o in [o for o in bpy.data.objects if o not in old]: o.matrix_world = M @ o.matrix_world
def panels(mat, rail, high=0.94, step=0.135, thick=0.014):
    """Verkleidung aus Brettern bis zur Hüfte, oben eine Leiste, unten der Sockel"""
    n = round(D / step); w = D / n
    for i in range(n): box(-D / 2 + i * w + 0.0018, -D / 2 + (i + 1) * w - 0.0018, -thick, 0, 0.09, high, mat, 0.004)
    box(-D / 2, D / 2, -0.034, 0, high, high + 0.024, rail, 0.006); box(-D / 2, D / 2, -0.022, 0, high - 0.05, high, rail, 0.005); box(-D / 2, D / 2, -0.024, 0, 0.0, 0.11, rail, 0.005)
def ledge(x0, x1, z, mat, deep=0.13):
    box(x0, x1, -deep, 0, z, z + 0.018, mat, 0.004)
    for x in (x0 + 0.05, x1 - 0.05): tube([(x, -0.004, z - 0.09), (x, -deep * 0.86, z - 0.002)], 0.0055, BRASS(), 0)

# ---------- Die Zimmer
def engine():
    green = stuff('green_metal_rust', 1.1, (0.34, 0.48, 0.40, 4.2)); shell(stuff('metal_plate', 0.7, (0.30, 0.30, 0.29, 2.6), metal=0.6), green, green, plain((0.52, 0.53, 0.47), 0.45, 0, 0, 0.5, 0.2))
    put('old_military_compressor', -0.12, 1.42, 0.0, pi / 2, 0.98); [pipe([(x, D - 0.10, 1.30), (x, D - 0.10, 1.44 + 0.02 * i), (x + 0.10, D - 0.30, 1.62), (x + 0.10, D - 0.45, 1.78)], 0.020, STEEL()) for i, x in enumerate((-0.15, 0.14, 0.44))]; put('power_box_01', 0.84, D - 0.30, 0.86, 0, 0.9); put('metal_tool_chest', 0.78, 0.62, 0.0, -pi / 2 - 0.15, 0.9)
    for i, (x, a) in enumerate(((-0.44, 0.9), (-0.15, -0.4), (0.14, 0.3), (0.44, 1.6))): gauge(x, D - 0.115, 1.19, 0.085, a)
    box(-0.60, 0.60, D - 0.11, D - 0.09, 1.07, 1.31, plain((0.10, 0.11, 0.11), 0.5, 0.2, 0, 0.3), 0.01); pipe([(-0.86, D - 0.10, 0), (-0.86, D - 0.10, 1.05), (-0.86, D - 0.55, 1.62), (-0.86, 0.3, 1.64)], 0.045, COPPER()); wheel(-0.86, D - 0.22, 0.98, 0.10, plain((0.55, 0.04, 0.025), 0.35, 0, 0, 0.3, 0.5), 5, 0.010); tube([(-0.86, D - 0.22, 0.98), (-0.86, D - 0.10, 0.98)], 0.010, BRASS(), 0)
    pipe([(0.62, D - 0.09, 0.0), (0.62, D - 0.09, 0.95)], 0.030, STEEL()); shade_lamp(0.10, 0.92, 1.50, (0.09, 0.20, 0.15), 22); cage_lamp(-0.30, D - 0.30, 1.52, 7)
def bunks():
    wood = stuff('wood_floor_worn', 0.9); dark = stuff('wood_table_001', 0.8); shell(stuff('dark_wooden_planks', 1.0), wood, wood, CREAM(), CREAM(), pipes=True)
    for z, seed, blanket in ((0.36, 3, stuff('quatrefoil_jacquard_fabric', 0.35, (0.36, 0.055, 0.045, 5.0), rough=0.9, sheen=0.4)), (1.06, 8, stuff('denim_fabric', 0.5, (0.07, 0.16, 0.24, 2.6), rough=0.95, sheen=0.4))):
        box(-W, W, 1.18, 1.215, z - 0.10, z + 0.075, dark, 0.012); box(-W, W, 1.20, D, z - 0.08, z - 0.05, dark, 0.004); m = box(-W + 0.02, W - 0.02, 1.225, D - 0.02, z - 0.05, z + 0.09, stuff('cotton_jersey', 0.3, (0.76, 0.72, 0.62, 1.5), rough=0.95), 0.035)
        o = cloth(-0.46, W - 0.03, 1.225, D - 0.03, z + 0.09, blanket, -0.012, 0.045, seed); o.data.materials.clear(); o.data.materials.append(blanket); pillow(-0.76, 1.62, z + 0.085, 0.46, 0.62, 0.17, stuff('cotton_jersey', 0.3, (0.82, 0.79, 0.70, 1.5), rough=0.95), 0.06)
    for x in (-W + 0.022, W - 0.022): box(x - 0.022, x + 0.022, 1.17, 1.225, 0, 2 * H - 0.02, dark, 0.006)
    for x in (0.52, 0.80): box(x - 0.016, x + 0.016, 1.10, 1.14, 0.0, 1.45, dark, 0.006)
    for i in range(5): tube([(0.52, 1.12, 0.22 + i * 0.27), (0.80, 1.12, 0.22 + i * 0.27)], 0.013, dark, 0)
    put('vintage_suitcase', -0.35, 1.50, 0.0, 0.1, 0.55, only=None); put('standing_picture_frame_01', -0.95, 1.36, 1.155, -1.2, 0.8); put('hanging_picture_frame_01', 0.30, D - 0.05, 0.64, 0, 0.42); put('throw_pillows_01', 0.62, 1.68, 0.46, 0.2, 0.36)
    put('wooden_stool_01', -0.72, 0.62, 0, 0.3, 0.95); put('modified_thermos', -0.76, 0.60, 0.42, 1.0, 0.85); put('book_encyclopedia_set_01', -0.66, 0.68, 0.42, 0.9, 0.5); put('life_jacket', 0.93, 0.70, 0.70, -pi / 2, 0.75)
    cage_lamp(-0.62, D - 0.09, 0.86, 5); cage_lamp(-0.62, D - 0.20, 1.44, 5); shade_lamp(0.10, 0.72, 1.56, (0.55, 0.42, 0.20), 15)
def galley():
    tiles = stuff('long_white_tiles', 1.2, rough=0.14); shell(stuff('anti_skid_tiles', 1.0, (0.40, 0.30, 0.22, 1.6)), tiles, tiles, plain((0.25, 0.40, 0.40), 0.4, 0, 0, 0.4, 0.4), CREAM(), (-1.02, 1.02))
    wood = stuff('wood_table_worn', 0.7); front = plain((0.12, 0.28, 0.29), 0.4, 0, 0, 0.35, 0.4)
    put('barrel_stove', -0.60, 1.62, 0.0, pi, 0.86); tube([(-0.60, 1.86, 0.70), (-0.60, 1.90, 1.34), (-0.60, 1.55, 1.85)], 0.055, plain((0.05, 0.05, 0.05), 0.5, 0.4, 0, 0.3), 0.12); put('brass_pot_01', -0.55, 1.60, 0.74, 0.5, 0.85); put('jug_01', 0.86, 1.84, 0.79, 0.7, 1.0)
    box(-0.20, W, 1.48, D, 0.74, 0.785, wood, 0.008); box(-0.18, W, 1.52, D, 0.06, 0.74, front, 0.004)
    for i in range(3): x = -0.165 + i * 0.405; box(x, x + 0.385, 1.505, 1.53, 0.10, 0.54, front, 0.006); box(x + 0.05, x + 0.335, 1.500, 1.52, 0.15, 0.49, front, 0.010); box(x, x + 0.385, 1.505, 1.53, 0.57, 0.72, front, 0.006); [turned([(0.006, 0), (0.006, 0.014), (0.014, 0.020), (0.014, 0.026), (0.002, 0.030)], BRASS(), (x + 0.19, 1.505, z), 'Y', 20) for z in (0.645, 0.44)]
    box(-0.46, 1.0, D - 0.26, D - 0.02, 1.225, 1.25, wood, 0.005); [(box(x - 0.010, x + 0.010, D - 0.05, D - 0.005, 1.08, 1.225, BRASS(), 0.004), tube([(x, D - 0.04, 1.09), (x, D - 0.22, 1.222)], 0.006, BRASS(), 0)) for x in (-0.33, 0.33, 0.96)]; tube([(-0.44, D - 0.265, 1.30), (0.97, D - 0.265, 1.30)], 0.006, BRASS(), 0)
    for i, c in enumerate(((0.78, 0.74, 0.62), (0.13, 0.32, 0.38), (0.78, 0.74, 0.62), (0.55, 0.11, 0.06), (0.78, 0.74, 0.62))): plate(-0.32 + i * 0.235, D - 0.185, 1.352, 0.105, c)
    for i, c in enumerate(((0.80, 0.76, 0.64), (0.10, 0.28, 0.36), (0.60, 0.13, 0.07), (0.80, 0.76, 0.64), (0.10, 0.28, 0.36))): x = -0.22 + i * 0.22; tube([(x, D - 0.16, 1.224), (x, D - 0.16, 1.195), (x + 0.02, D - 0.16, 1.18)], 0.0035, BRASS(), 0.01); o = mug(x, D - 0.16, 1.085, c, -0.3 + i)
    put('tea_set_01', 0.40, 1.74, 0.785, 0.2, 0.62); put('potted_plant_04', 0.02, 1.90, 0.785, 0.4, 0.95); put('brass_pot_02', 0.72, 1.64, 0.785, 0.9, 0.8)
    tube([(-0.95, 0.92, 1.72), (0.95, 0.92, 1.72)], 0.010, BRASS(), 0)
    for x, n, k, a in ((-0.62, 'brass_pan_01', 1.1, 0.5), (-0.34, 'brass_pan_01', 0.85, -0.3), (0.72, 'brass_pan_01', 1.0, 0.2)): put(n, x, 0.92, 1.72 - 0.44 * k, a, k, (pi / 2, 0))
    put('metal_stool_01', 0.62, 0.95, 0, 0.4, 0.62); shade_lamp(0.18, 0.95, 1.46, (0.50, 0.09, 0.05), 20); lamp(-0.60, 1.30, 0.32, 2.4, 0.05, (1.0, 0.33, 0.08))
def study():
    wood = stuff('wood_floor_worn', 1.0, (0.42, 0.25, 0.13, 3.0)); shell(stuff('dark_wooden_planks', 1.0), wood, wood, CREAM(), CREAM(), (-0.86, 0.13, 1.02))
    put('metal_office_desk', 0.02, 1.62, 0.0, pi, 0.94); t = 0.735; put('desk_lamp_arm_01', -0.62, 1.72, t, 2.2, 0.72); put('book_encyclopedia_set_01', 0.62, 1.86, t, 0.05, 0.85); put('seadogs_compass', 0.26, 1.36, t, 0.7, 1.3); put('vintage_binocular', 0.74, 1.46, t, 0.6, 0.95); mug(-0.16, 1.42, t, (0.12, 0.30, 0.40), 2.6)
    sheet('zettel', 0.02, 1.50, t + 0.004, 0.21, 0.29, 0.24, 0.004, True); sheet('karte', -0.34, 1.52, t + 0.003, 0.46, 0.33, -0.12, 0.004, True); sheet('plan', -0.37, D - 0.055, 1.05, 0.80, 0.52, 0.010).rotation_euler = (0.055, 0, 0); sheet('zettel', 0.28, D - 0.040, 1.12, 0.15, 0.21, -0.05); sheet('zettel', 0.46, D - 0.085, 1.27, 0.13, 0.18, 0.09)
    box(0.12, 1.02, D - 0.26, D - 0.06, 1.42, 1.445, wood, 0.004); put('dutch_ship_medium', 0.60, D - 0.22, 1.445, 0.06, 0.0165); put('wall_clock', 0.80, D - 0.07, 1.10, 0, 0.75)
    put('WoodenChair_01', 0.36, 0.84, 0.0, 0.5, 0.42); put('fancy_picture_frame_01', -0.93, D - 0.09, 1.40, 0.0, 0.5)
    for i in range(4): a = i * 1.7; o = turned([(0.018, 0), (0.020, 0), (0.020, 0.55 - i * 0.05), (0.018, 0.55 - i * 0.05)], stuff('karte', uv=False, rough=0.8), (0.90 + 0.05 * math.cos(a), 1.02 + 0.05 * math.sin(a), 0.03)); o.rotation_euler = (0.10 * math.sin(a), 0.10 * math.cos(a), 0)
    turned([(0.10, 0), (0.115, 0.30), (0.108, 0.30), (0.095, 0.02)], COPPER(), (0.90, 1.02, 0)); lamp(-0.40, 1.52, 1.17, 11, 0.035); shade_lamp(0.30, 0.70, 1.60, (0.07, 0.17, 0.12), 13)
def bridge():
    blue = stuff('blue_metal_plate', 1.3, (0.24, 0.34, 0.38, 6.0)); shell(stuff('rubber_tiles', 0.8), blue, blue, plain((0.48, 0.50, 0.46), 0.42, 0, 0, 0.4, 0.3)); grey = plain((0.13, 0.16, 0.165), 0.45, 0.1, 0, 0.45, 0.2)
    box(-W, W, 1.62, D, 0.0, 0.66, grey, 0.01); o = box(-W + 0.01, W - 0.01, 1.52, 1.98, 0.68, 0.72, grey, 0.01); o.rotation_euler = (0.32, 0, 0); box(-W, W, D - 0.20, D, 0.66, 1.34, grey, 0.012)
    y = D - 0.20
    for i in range(3): gauge(-0.80 + i * 0.25, y, 1.18, 0.095, -1.2 + i * 1.1, 0.05); gauge(-0.80 + i * 0.25, y, 0.945, 0.075, 0.8 - i * 0.9, 0.05)
    turned([(0.150, 0), (0.165, 0.0), (0.165, 0.025), (0.140, 0.035), (0.128, 0.02)], BRASS(), (0.12, y, 1.08), 'Y', 56, False); turned([(0.130, 0.0), (0.130, 0.012)], plain((0.010, 0.085, 0.045), 0.15, 0, 0.55), (0.12, y, 1.08), 'Y', 48)
    for r in (0.04, 0.085, 0.125): wheel(0.12, y - 0.0135, 1.08, r, plain((0.05, 0.75, 0.35), 0.3, 0, 3.0), 0, 0.0010)
    o = box(-0.0012, 0.0012, -0.001, 0.001, 0, 0.125, plain((0.10, 1.0, 0.45), 0.3, 0, 9.0), 0); o.location = (0.12 + 0.055 * math.sin(0.7), y - 0.0135, 1.08 + 0.055 * math.cos(0.7)); o.rotation_euler = (0, 0.7, 0)
    put('vintage_radio_transceiver', 0.70, y - 0.02, 0.735, pi * 0 + 0.0, 0.80); put('vintage_spacecraft_instrument', 0.62, y - 0.02, 1.12, 0, 0.62); 
    for i in range(16):
        on = i % 5 in (1, 3); c = ((1.0, 0.42, 0.08), (0.12, 0.9, 0.35), (1.0, 0.10, 0.04))[i % 3]; x = -0.88 + i * 0.062; turned([(0.010, 0), (0.010, 0.006), (0.0075, 0.012), (0.0001, 0.015)], plain(c if on else tuple(v * 0.25 for v in c), 0.2, 0, 14 if on else 0), (x, y, 0.80), 'Y', 20)
    for i in range(12): x = -0.86 + i * 0.075; o = tube([(x, 1.70, 0.70), (x, 1.685 + 0.02 * (i % 2), 0.755)], 0.0045, STEEL(), 0); turned([(0.0001, 0), (0.007, 0.004), (0.007, 0.012), (0.0001, 0.016)], plain((0.60, 0.05, 0.03) if i % 4 == 0 else (0.75, 0.72, 0.64), 0.3), (x, 1.685 + 0.02 * (i % 2), 0.752))
    wood = stuff('lacquered_cherry_wood', 0.4); wheel(-0.26, 1.30, 0.86, 0.235, wood, 0, 0.020)
    for i in range(4): a = i * pi / 4 + 0.2; c, s = math.cos(a), math.sin(a); tube([(-0.26 - 0.33 * c, 1.30, 0.86 - 0.33 * s), (-0.26 + 0.33 * c, 1.30, 0.86 + 0.33 * s)], 0.0115, wood, 0)
    turned([(0.055, -0.03), (0.055, 0.02), (0.02, 0.035)], BRASS(), (-0.26, 1.30, 0.86), 'Y', 32); turned([(0.10, 0), (0.10, 0.02), (0.045, 0.06), (0.042, 0.80)], grey, (-0.26, 1.42, 0)); tube([(-0.26, 1.30, 0.86), (-0.26, 1.44, 0.86)], 0.025, STEEL(), 0)
    turned([(0.048, 0.62), (0.048, 1.9)], STEEL(), (0.52, 1.02, 0), n=40); turned([(0.075, 0.66), (0.088, 0.70), (0.088, 0.92), (0.070, 0.98)], plain((0.09, 0.10, 0.10), 0.4, 0.5, 0, 0.3), (0.52, 1.02, 0)); tube([(0.33, 1.02, 0.78), (0.71, 1.02, 0.78)], 0.014, STEEL(), 0); [tube([(x, 1.02, 0.78), (x + s * 0.10, 1.02, 0.78)], 0.019, stuff('brown_leather', 0.2), 0) for x, s in ((0.33, -1), (0.71, 1))]
    sheet('karte', -0.62, 0.62, 0.745, 0.62, 0.44, 0.1, 0.006, True); box(-W + 0.02, -0.28, 0.36, 0.90, 0.70, 0.735, wood, 0.008); box(-0.36, -0.32, 0.80, 0.84, 0, 0.70, wood, 0.006); put('seadogs_compass', -0.42, 0.62, 0.737, 0.5, 1.2); put('industrial_pipe_lamp', -0.92, 0.72, 0.735, 0.8, 0.85)
    lamp(-0.86, 0.66, 1.02, 5); cage_lamp(0.0, D - 0.42, 1.56, 9); shade_lamp(-0.45, 1.02, 1.60, (0.10, 0.13, 0.14), 13)
def library():
    wood = stuff('wooden_panels', 1.3); shell(stuff('wood_floor_worn', 1.1), wood, wood, stuff('wood_table_001', 0.8), CREAM(), (-1.02, 1.02), False)
    put('wooden_bookshelf_worn', 0.40, D - 0.20, 0.0, 0, 0.77); put('book_encyclopedia_set_01', 0.20, D - 0.22, 0.86, 0, 0.80); put('book_encyclopedia_set_01', 0.62, D - 0.22, 0.86, 0, 0.76); put('book_encyclopedia_set_01', 0.30, D - 0.22, 0.48, 0, 0.80); put('book_encyclopedia_set_01', 0.24, D - 0.22, 1.21, 0, 0.75); put('jug_01', 0.66, D - 0.22, 1.21, 0.5, 0.7); put('vintage_binocular', 0.66, D - 0.24, 0.48, 0.5, 0.8)
    put('vintage_day_bed', -0.62, 1.05, 0.0, pi / 2, 0.78); pillow(-0.72, 1.55, 0.40, 0.40, 0.40, 0.15, stuff('quatrefoil_jacquard_fabric', 0.3, (0.42, 0.20, 0.05, 5.0), rough=0.9, sheen=0.4), 0.4); pillow(-0.66, 1.22, 0.40, 0.36, 0.36, 0.14, stuff('denim_fabric', 0.4, (0.06, 0.20, 0.22, 2.4), rough=0.95, sheen=0.4), -0.3)
    put('fancy_picture_frame_01', -0.55, D - 0.05, 1.02, 0, 0.95); put('hanging_picture_frame_01', -0.95, D - 0.05, 0.94, 0, 0.45); put('potted_plant_02', 0.78, 0.72, 0.0, 0.8, 0.80); put('wooden_stool_01', 0.10, 0.92, 0, 0.3, 0.9); put('vintage_oil_lamp', 0.10, 0.92, 0.395, 0.3, 0.55)
    lamp(0.10, 0.92, 0.66, 5, 0.03, (1.0, 0.50, 0.18)); shade_lamp(-0.05, 0.96, 1.48, (0.55, 0.42, 0.20), 12)
def lab():
    wall = stuff('painted_plaster_wall', 1.2, (0.66, 0.70, 0.66, 1.5)); shell(stuff('rubber_tiles', 0.8, (0.20, 0.24, 0.25, 6.0)), wall, wall, plain((0.34, 0.42, 0.42), 0.42, 0, 0, 0.35, 0.3), CREAM(), (-0.5, 0.5))
    top = plain((0.045, 0.05, 0.052), 0.25, 0, 0, 0.1, 0.5); metal = plain((0.30, 0.38, 0.37), 0.42, 0.1, 0, 0.35, 0.3); box(-W, W, 1.46, D, 0.72, 0.76, top, 0.006); box(-W, W, 1.52, D, 0.08, 0.72, metal, 0.004)
    for i in range(4): x = -W + 0.02 + i * 0.515; box(x, x + 0.495, 1.505, 1.53, 0.11, 0.42, metal, 0.006); box(x, x + 0.495, 1.505, 1.53, 0.44, 0.70, metal, 0.006); [tube([(x + 0.17, 1.505, z), (x + 0.17, 1.480, z), (x + 0.32, 1.480, z), (x + 0.32, 1.505, z)], 0.005, STEEL(), 0.008) for z in (0.36, 0.63)]
    put('chemistry_set', -0.12, 1.76, 0.76, 0, 0.86); put('vintage_microscope', -0.72, 1.64, 0.76, 0.6, 1.0); put('industrial_microscope', 0.78, 1.70, 0.76, -0.5, 0.80); put('retro_multimeter', 0.46, 1.62, 0.76, 0.3, 0.85); sheet('zettel', -0.42, 1.58, 0.764, 0.17, 0.23, 0.2, 0.004, True)
    box(-0.90, 0.92, D - 0.27, D - 0.02, 1.24, 1.262, STEEL(), 0.004)
    for i in range(9):   # Proben in Gläsern
        x = -0.80 + i * 0.20; c = ((0.20, 0.55, 0.45), (0.65, 0.42, 0.12), (0.30, 0.50, 0.18), (0.60, 0.20, 0.12))[i % 4]; h = 0.13 + 0.03 * (i % 3); turned([(0.040, 0), (0.042, 0.006), (0.042, h), (0.036, h + 0.008)], plain(c, 0.08, 0, 0.10, 0, 1.0), (x, D - 0.215, 1.262)); turned([(0.043, h + 0.004), (0.043, h + 0.026), (0.036, h + 0.030)], BRASS() if i % 2 else DARK(), (x, D - 0.215, 1.262))
    put('potted_plant_04', 0.95, 1.92, 0.76, 0.5, 1.15); put('wall_clock', 0.0, D - 0.05, 1.08, 0, 0.0001); put('metal_stool_01', 0.24, 1.06, 0, 0.2, 0.64); put('old_gas_mask', -0.95, 0.86, 0.72, pi / 2, 0.7); put('medical_box', -0.36, 1.92, 0.76, 0.1, 0.0001)
    put('hanging_industrial_lamp', 0.12, 1.12, 1.44, 0, 0.36); bulb(0.12, 1.12, 1.47, 0.025); lamp(0.12, 1.12, 1.42, 24, 0.03, (1.0, 0.72, 0.44)); lamp(-0.2, 1.75, 1.20, 5, 0.2, (0.85, 0.95, 1.0))
    rail = plain((0.20, 0.27, 0.27), 0.42, 0.1, 0, 0.4, 0.3)
    def left():
        panels(metal, rail, 0.90, 0.34, 0.006); framed('karte', 0.02, 1.27, 0.46, 0.34, DARK(), 0.02, 0.012); gauge(-0.36, -0.02, 1.36, 0.075, 0.9); gauge(-0.36, -0.02, 1.16, 0.060, -0.6); pipe([(-0.36, -0.03, 0.0), (-0.36, -0.03, 1.10)], 0.013, COPPER()); pipe([(0.50, -0.05, 0.0), (0.50, -0.05, 2 * H - 0.1)], 0.028, CREAM()); pipe([(0.58, -0.04, 0.0), (0.58, -0.04, 2 * H - 0.1)], 0.016, COPPER())
        put('utility_box_01', -0.66, -0.055, 1.22, 0, 0.32)
    def right():
        panels(metal, rail, 0.90, 0.34, 0.006); ledge(-0.62, 0.20, 1.12, STEEL())
        for i in range(7):
            x = -0.56 + i * 0.105; c = ((0.55, 0.30, 0.08), (0.16, 0.42, 0.40), (0.50, 0.46, 0.30), (0.26, 0.42, 0.14))[i % 4]; h = 0.10 + 0.035 * (i * 3 % 4) / 3; turned([(0.030, 0), (0.032, 0.005), (0.032, h), (0.014, h + 0.020), (0.014, h + 0.034)], plain(c, 0.08, 0, 0.06, 0, 1.0), (x, -0.065, 1.138)); turned([(0.017, h + 0.030), (0.017, h + 0.046), (0.012, h + 0.050)], DARK(), (x, -0.065, 1.138))
        sheet('zettel', -0.44, -0.004, 1.46, 0.15, 0.20, 0.05); sheet('zettel', -0.24, -0.004, 1.44, 0.15, 0.20, -0.06); framed('karte', 0.02, 1.47, 0.24, 0.18, BRASS(), 0.012, -0.02); cage_lamp(0.42, -0.012, 1.36, 5); pipe([(0.62, -0.045, 0.0), (0.62, -0.045, 2 * H - 0.1)], 0.022, CREAM())
    onwall(-1, D / 2, left); onwall(1, D / 2, right)
def commons():
    wall = stuff('wood_floor_worn', 1.0, (0.62, 0.55, 0.42, 2.2)); shell(stuff('wood_table_worn', 1.2), wall, stuff('painted_plaster_wall', 1.2, (0.42, 0.30, 0.18, 1.6)), stuff('wood_table_001', 0.8), CREAM(), (-0.98, 0.98), True)
    put('vintage_cabinet_01', 0.0, D - 0.24, 0.0, 0, 0.66); put('tea_set_01', 0.02, 1.02, 0.60, 0.4, 0.66); turned([(0.18, 0), (0.18, 0.02), (0.035, 0.06), (0.03, 0.56), (0.42, 0.575), (0.43, 0.59), (0.42, 0.60)], stuff('wood_table_001', 0.6), (0.02, 1.02, 0), n=72)
    put('wooden_stool_01', -0.66, 0.96, 0, 0.3, 0.92); put('wooden_stool_01', 0.68, 1.18, 0, 1.3, 0.92); put('potted_plant_02', -0.78, 1.62, 0.0, 2.2, 0.92); put('potted_plant_04', 0.24, 1.10, 0.60, 0.4, 0.8); put('wall_clock', 0.86, D - 0.05, 1.02, 0, 0.85); sheet('karte', 0.86, D - 0.045, 0.66, 0.30, 0.22, 0.02)
    shade_lamp(0.02, 1.02, 1.36, (0.55, 0.13, 0.06), 24); lamp(0.8, 1.7, 1.45, 3)
    board, rail = stuff('lacquered_cherry_wood', 0.9), stuff('wood_table_001', 0.8)
    def left():
        panels(board, rail); put('fancy_picture_frame_01', -0.36, -0.04, 1.10, 0, 0.72); framed('karte', 0.10, 1.30, 0.42, 0.30, rail, 0.03, -0.012); put('industrial_wall_lamp', 0.52, -0.10, 1.22, 0, 0.55); lamp(0.52, -0.16, 1.26, 4)
        for i in range(4): x = -0.74 + i * 0.09; tube([(x, 0, 1.02), (x, -0.045, 1.015), (x, -0.050, 1.045)], 0.005, BRASS(), 0.01)
    def right():
        panels(board, rail); ledge(-0.50, 0.24, 1.16, rail, 0.15); put('book_encyclopedia_set_01', -0.30, -0.085, 1.178, 0, 0.72); mug(0.02, -0.08, 1.178, (0.62, 0.20, 0.08)); mug(0.13, -0.075, 1.178, (0.16, 0.34, 0.36), 2.2); put('hanging_picture_frame_01', 0.56, -0.03, 1.06, 0, 0.5); framed('zettel', -0.14, 1.03, 0.17, 0.13, BRASS(), 0.01)
    onwall(-1, D / 2, left); onwall(1, D / 2, right)

ROOMS = {f.__name__: f for f in (engine, bunks, galley, study, bridge, library, lab, commons)}
def render(name):
    clean(); ROOMS[name](); a = bpy.data.lights.new('fill', 'AREA'); a.shape = 'RECTANGLE'; a.size = 1.5; a.size_y = 0.5; a.energy = 9; a.color = (1.0, 0.72, 0.46); o = bpy.data.objects.new('fill', a); o.location = (0, 0.10, 2 * H - 0.12); o.rotation_euler = (0.75, 0, 0); C.objects.link(o); sc = bpy.context.scene; r = sc.render; r.engine = 'CYCLES'; y = sc.cycles; y.samples = SAMPLES; y.use_adaptive_sampling = True; y.adaptive_threshold = 0.02; y.use_denoising = True; y.denoiser = 'OPENIMAGEDENOISE'; y.max_bounces = 7; y.diffuse_bounces = 4; y.glossy_bounces = 3; y.transmission_bounces = 6; y.sample_clamp_indirect = 6; y.caustics_reflective = y.caustics_refractive = False; y.blur_glossy = 1
    r.threads_mode = 'FIXED'; r.threads = 9; r.use_persistent_data = False
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; b = next((n for n in w.node_tree.nodes if n.type == 'BACKGROUND'), None) or w.node_tree.nodes.new('ShaderNodeBackground'); b.inputs[0].default_value = (0.02, 0.09, 0.12, 1); b.inputs[1].default_value = 0.35
    cam = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cam); C.objects.link(o); o.location = (0, -BACK, H); o.rotation_euler = (pi / 2, 0, 0); cam.sensor_fit = 'HORIZONTAL'; cam.angle = 2 * math.atan(W / BACK); cam.clip_start = BACK; cam.clip_end = 50; sc.camera = o
    r.resolution_x = WIDE; r.resolution_y = round(WIDE * H / W); r.resolution_percentage = 100
    sc.view_layers[0].use_pass_z = True; f = r.image_settings
    if hasattr(f, 'media_type'): f.media_type = 'MULTI_LAYER_IMAGE'
    f.file_format = 'OPEN_EXR_MULTILAYER'; f.color_depth = '32'; r.filepath = f'{OUT}/{name}.exr'; r.film_transparent = False
    if not SKIP or not os.path.exists(r.filepath): bpy.ops.render.render(write_still=True)
    print('ZIMMER', name, flush=True)
    # Noch einmal ohne Möbel, ihr Schatten bleibt: Das sieht man, wo der Blick hinter etwas gerät
    for o in C.objects:
        if o.type in ('MESH', 'CURVE') and not o.get('wall'): o.visible_camera = False
    y.samples = max(16, SAMPLES * 2 // 3); r.filepath = f'{OUT}/{name}_leer.exr'; bpy.ops.render.render(write_still=True); print('LEER', name, flush=True)
for name in (ROOMS if WHICH == 'alle' else WHICH.split(',')): render(name)
