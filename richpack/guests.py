"""Wer in der Station wohnt (Issue 309): eine Person sitzt mit dem Rücken zu dir im Labor am Mikroskop, eine schläft in der unteren Koje. Haut, Wolle und einzelne Haare aus crew.py.
Sie werden vom Blick aus fotografiert, mit Tiefe: Im Spiel steht dann kein flaches Bild im Zimmer, sondern ein Relief, an dem sich beim Gehen alles richtig verschiebt.
blender -b --factory-startup -P guests.py -- MOEBEL STOFFE ZIEL lab,cabin [PROBEN] [BREITE] [ganz]      ganz: mit Zimmer, zum Ansehen. Umgebungsvariable MAKEHUMAN wie in humans.py"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
if 'commons' not in globals():
    exec(compile(open(f'{HERE}/boarding.py', encoding='utf8').read().split("\nif __name__ == '__main__'")[0], 'boarding.py', 'exec'), globals())
    exec(compile('def engine():' + open(f'{HERE}/rooms.py', encoding='utf8').read().split('def engine():')[1].split('def render(name):')[0], 'rooms2.py', 'exec'), globals())
EYE = dict(lab=((0.0, 0.10, 1.24), (0.16, 1.30, 0.80), 92), cabin=((0.0, 0.10, 1.10), (-0.15, 1.60, 0.62), 64), window=((0.02, 0.0, 1.30), (0.0, 0.80, 1.22), 104))   # Auge, Ziel, Bildwinkel: von hier werden sie fotografiert

CREW = None   # vor dem Zimmer laden: forms.py räumt beim Laden die Szene leer
def crew_():
    """crew.py ohne seinen Ablauf, in einem eigenen Namensraum"""
    keep = sys.argv; sys.argv = ['x', '--', '.', '0']; ns = {'__file__': f'{HERE}/crew.py', '__name__': 'crew'}; code = open(f'{HERE}/crew.py', encoding='utf8').read().replace('(0.205, -0.72, 0.060), 0.049, 0.036)', '(*FORE,), 0.049, 0.036)').replace('(0.40, -0.105, 0.19)', '(0.40, -0.105, 0.34)'); ns['FORE'] = (0.150, -0.575, 0.250); exec(compile(code[:code.rindex('\nfor w in WHO:')], 'crew.py', 'exec'), ns); sys.argv = keep; return ns

def dressed(ns, sitting):
    """Hose und Stiefel, sitzend: Kopf im Nullpunkt, oben ist +y, nach vorn +z"""
    import numpy as np
    cone, egg, many, net, fbm, smooth = (ns[k] for k in ('cone', 'egg', 'many', 'net', 'fbm', 'smooth')); left = lambda p: np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
    def legs(p):
        q = left(p); b = many([egg(p, (0, -0.80, -0.035), (0.178, 0.125, 0.135)), cone(q, (0.085, -0.830, -0.01), (0.150, -0.800, 0.400), 0.088, 0.066), cone(q, (0.150, -0.800, 0.400), (0.135, -1.215, 0.345), 0.062, 0.054)], 0.045); knee = np.exp(-((np.hypot(p[:, 1] + 0.80, p[:, 2] - 0.40)) / 0.10) ** 2); hip = np.exp(-((np.hypot(p[:, 1] + 0.80, p[:, 2] - 0.05)) / 0.11) ** 2)
        return np.maximum(b, -1.235 - p[:, 1]) - 0.010 * (fbm(p * [6, 9, 6], 3, 5) - 0.4) - 0.0050 * (knee + hip) * np.sin(p[:, 1] * 75 + p[:, 2] * 60 + 2 * fbm(p * 7, 2, 3))
    def boots(p): q = left(p); return np.maximum(many([cone(q, (0.135, -1.170, 0.345), (0.135, -1.285, 0.350), 0.052, 0.050), egg(q, (0.138, -1.308, 0.425), (0.047, 0.050, 0.120)), egg(q, (0.136, -1.312, 0.340), (0.043, 0.046, 0.055))], 0.02), -1.352 - p[:, 1]) - 0.0022 * np.sin(p[:, 1] * 160) * smooth(p[:, 1], -1.27, -1.22)
    for f, low, high, mat, tone in ((legs, (-0.30, -1.25, -0.22), (0.30, -0.64, 0.52), stuff('denim_fabric', 0.45, (0.05, 0.075, 0.11, 2.6), rough=0.95, sheen=0.3), 0), (boots, (-0.25, -1.37, 0.24), (0.25, -1.10, 0.60), stuff('brown_leather', 0.4, (0.10, 0.045, 0.02, 2.0)), 0)):
        m = net(f, low, high, 0.0060, 60000); me = ns['blender_mesh'](f.__name__, np.asarray(m.p, float), m.f, np.ones((len(m.p), 3)), mat)

def crowd():
    global CREW
    if CREW is None: CREW = crew_()
def guest(kind):
    """Stellt die Person ins Zimmer und gibt ihre Teile zurück"""
    crowd(); ns = CREW; old = set(bpy.data.objects); who = 2 if kind == 'lab' else 0
    if kind == 'lab':
        ns['PEOPLE'][2].update(head=0.22, body=0.06, nod=0.16, wool='#7d6a3a'); ns['FORE'] = (0.150, -0.575, 0.250); ns['person'](2, False); dressed(ns, True); x, y, floor = 0.24, 1.10, 1.352; M = Matrix.Translation((x, y, floor)) @ Matrix.Rotation(pi - 0.10, 4, 'Z') @ Matrix.Rotation(0.10, 4, 'X')
    else:   # liegt auf der Seite, das Gesicht zur Wand
        ns['PEOPLE'][0].update(head=0.10, body=0.0, nod=0.10); ns['FORE'] = (0.10, -0.42, 0.20); ns['person'](0, False); M = Matrix.Translation((-0.70, 1.60, 0.615)) @ Matrix.Rotation(-pi / 2 + 0.05, 4, 'Y') @ Matrix.Rotation(pi - 0.30, 4, 'Z')
    bpy.context.view_layer.update(); new = [o for o in bpy.data.objects if o not in old]; home = bpy.data.collections.new('gast'); bpy.context.scene.collection.children.link(home)
    for o in new:
        o.matrix_world = M @ o.matrix_world
        for c in list(o.users_collection): c.objects.unlink(o)
        home.objects.link(o)
    return new

def tuck(them):
    """Die Decke der unteren Koje liegt auf der schlafenden Person statt flach auf dem Bett: Höhenfeld aus Pullover und angewinkelten Beinen, darüber fällt der Stoff wirklich"""
    import numpy as np
    for o in list(C.objects):
        if o.name.startswith('throw_pillow'): bpy.data.objects.remove(o)
    flat = [o for o in C.objects if o.type == 'MESH' and o.data.name.startswith('cloth') and max((o.matrix_world @ v.co).z for v in o.data.vertices) < 0.80]; mat = flat[0].data.materials[0]
    for o in flat: bpy.data.objects.remove(o)
    x0, x1, y0, y1, bed, step = -0.44, W - 0.03, 1.215, D - 0.02, 0.45, 0.01; nx, ny = int((x1 - x0) / step) + 1, int((y1 - y0) / step) + 1; X, Y = np.meshgrid(x0 + np.arange(nx) * step, y0 + np.arange(ny) * step, indexing='ij'); field = np.full((nx, ny), bed)
    for o in them:
        if o.type != 'MESH': continue
        q = np.empty(len(o.data.vertices) * 3, 'f'); o.data.vertices.foreach_get('co', q); q = q.reshape(-1, 3) @ np.array(o.matrix_world.to_3x3()).T + np.array(o.matrix_world.translation); i, j = ((q[:, 0] - x0) / step).round().astype(int), ((q[:, 1] - y0) / step).round().astype(int); ok = (i >= 0) & (i < nx) & (j >= 0) & (j < ny); np.maximum.at(field, (i[ok], j[ok]), q[ok, 2])
    def limb(a, b, ra, rb):
        a, b = np.array(a, float), np.array(b, float); d = b - a; t = np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2), 0, 1); far = (X - a[0] - t * d[0]) ** 2 + (Y - a[1] - t * d[1]) ** 2; R = ra + (rb - ra) * t; np.maximum(field, np.where(far < R * R, a[2] + t * d[2] + np.sqrt(np.maximum(0, R * R - far)), bed), out=field)
    limb((-0.02, 1.64, 0.62), (0.16, 1.62, 0.62), 0.135, 0.150); limb((0.16, 1.64, 0.64), (0.50, 1.86, 0.56), 0.105, 0.075); limb((0.16, 1.56, 0.56), (0.46, 1.74, 0.53), 0.10, 0.075); limb((0.50, 1.86, 0.55), (0.82, 1.68, 0.52), 0.070, 0.050); limb((0.46, 1.74, 0.52), (0.80, 1.56, 0.50), 0.070, 0.050); limb((0.82, 1.68, 0.52), (0.90, 1.78, 0.52), 0.050, 0.040)
    def blur(f, n):
        for _ in range(n): g = np.pad(f, 1, mode='edge'); f = (g[:-2, 1:-1] + g[2:, 1:-1] + g[1:-1, :-2] + g[1:-1, 2:] + 2 * f) / 6
        return f
    def grown(f, n):
        for _ in range(n): g = np.pad(f, 1, mode='edge'); f = np.maximum.reduce([f, g[:-2, 1:-1] - 0.004, g[2:, 1:-1] - 0.004, g[1:-1, :-2] - 0.004, g[1:-1, 2:] - 0.004])
        return f
    def sheet(name, Z, mat):
        b = bpy.data.meshes.new(name); idx = np.arange(nx * ny).reshape(nx, ny); f = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4); b.from_pydata(np.stack([X, Y, Z], -1).reshape(-1, 3).tolist(), [], f.tolist()); b.update(); return add(b, mat)
    body = blur(grown(field, 2), 3); under = sheet('koerper', body, None); under.modifiers.new('c', 'COLLISION'); under.collision.thickness_outer = 0.006; under.collision.cloth_friction = 30
    waves = 0.5 + 0.5 * np.sin((X - x0) * 26 + 1.6 * np.sin((Y - y0) * 11 + 0.6) + 5 * (Y - y0)); fine = np.sin((X - x0) * 61 + (Y - y0) * 37 + 2 * np.sin((Y - y0) * 23)); start = blur(grown(body, 7), 26); start = np.maximum(start, blur(body, 2)) + 0.014 + 0.030 * waves + 0.010 * fine * waves
    o = sheet('cloth', start, mat); m = o.modifiers.new('cloth', 'CLOTH'); m.settings.quality = 8; m.settings.mass = 0.40; m.settings.bending_stiffness = 0.5; m.settings.tension_stiffness = 14; m.settings.compression_stiffness = 14; m.settings.shear_stiffness = 6; m.settings.air_damping = 2; m.collision_settings.distance_min = 0.004; m.collision_settings.use_self_collision = True; m.collision_settings.self_distance_min = 0.004; m.point_cache.frame_start = 1; m.point_cache.frame_end = 44
    for f in range(1, 45): bpy.context.scene.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); bpy.data.objects.remove(under); bpy.context.scene.frame_set(1)
    o = add(me, None); o.data.materials.clear(); o.data.materials.append(mat); v = o.modifiers.new('v', 'SUBSURF'); v.levels = v.render_levels = 1; s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = 0.014; s.offset = 1; return o

def windowseat():
    """Das letzte Bild des Rundgangs: eine Fensterbank vor dem Bullauge, mit Tasse, Logbuch und Pflanze. Die Scheibe bleibt offen, dahinter steht im Spiel das Meer"""
    y, z, R = 0.80, 1.27, 0.255; wall = stuff('painted_plaster_wall', 1.2, (0.72, 0.69, 0.58, 1.9)); wood = stuff('wood_table_001', 0.8); boards = stuff('lacquered_cherry_wood', 0.9)
    n = 128; b = bmesh.new(); g = []
    for i in range(n):
        a = 2 * pi * i / n; c, s_ = math.cos(a), math.sin(a); t = min(2.4 / max(abs(c), 1e-6), 1.4 / max(abs(s_), 1e-6)); g.append([b.verts.new((c * (R + 0.02 + (t - R) * k / 6), y, z + s_ * (R + 0.02 + (t - R) * k / 6))) for k in range(7)])
    for i in range(n):
        for k in range(6): b.faces.new((g[i][k], g[i][k + 1], g[(i + 1) % n][k + 1], g[(i + 1) % n][k]))
    me = bpy.data.meshes.new('wand'); b.to_mesh(me); b.free(); add(me, wall); hang(Matrix.Translation((0, y, z)), lambda: porthole(R, 0, False)); turned([(R + 0.004, 0.0), (R + 0.004, -0.16)], stuff('blue_metal_plate', 1.0, (0.16, 0.15, 0.13, 5.0), mix=0.9), (0, y, z), 'Y', 128, False)
    for i in range(21): box(-2.1 + i * 0.2 + 0.002, -1.9 + i * 0.2 - 0.002, y - 0.018, y, 0.0, 0.86, boards, 0.004)
    box(-2.1, 2.1, y - 0.24, y + 0.01, 0.86, 0.895, wood, 0.008); box(-2.1, 2.1, y - 0.05, y, 0.80, 0.86, wood, 0.006); pipe([(-1.7, y - 0.05, 1.74), (1.7, y - 0.05, 1.74)], 0.022, COPPER())
    top = 0.895; mug(-0.17, y - 0.12, top, (0.16, 0.34, 0.36)); put('potted_plant_02', 0.44, y - 0.12, top, 0.6, 0.55); put('vintage_binocular', -0.44, y - 0.13, top, 0.5, 0.7)
    turn = Matrix.Translation((0.13, y - 0.13, top)) @ Matrix.Rotation(0.22, 4, 'Z'); leather = stuff('brown_leather', 0.3, (0.16, 0.05, 0.025, 2.0)); cream = CREAM()
    hang(turn, lambda: (box(-0.075, 0.075, -0.10, 0.10, 0.0, 0.004, leather, 0.002), box(-0.071, 0.073, -0.096, 0.096, 0.004, 0.022, cream, 0.001), box(-0.075, 0.075, -0.10, 0.10, 0.022, 0.026, leather, 0.002), box(-0.077, -0.070, -0.10, 0.10, 0.0, 0.026, leather, 0.003), tube([(0.02, -0.12, 0.031), (0.055, 0.05, 0.031)], 0.0045, BRASS(), 0)))
    hang(Matrix.Translation((-0.62, y, 1.52)), lambda: framed('zettel', 0, 0, 0.15, 0.19, wood, 0.012, 0.03)); cage_lamp(0.62, y - 0.01, 1.62, 7); lamp(-0.5, -0.1, 1.75, 26, 0.10, (1.0, 0.76, 0.50))
    a = bpy.data.lights.new('meer', 'AREA'); a.shape = 'DISK'; a.size = 1.6; a.energy = 3.2; a.color = (0.45, 0.80, 0.86); o = bpy.data.objects.new('meer', a); o.location = (0, y + 0.50, z); o.rotation_euler = (-pi / 2, 0, 0); C.objects.link(o); o.visible_camera = False

def shoot():
    import numpy as np
    crowd()
    for name in WHICH.split(','):
        clean(); room = name != 'window'; globals()[dict(cabin='bunks', window='windowseat').get(name, name)](); them = guest(name) if room else []; name == 'cabin' and tuck(them); a = bpy.data.lights.new('fill', 'AREA'); a.shape = 'RECTANGLE'; a.size = 1.5; a.size_y = 0.5; a.energy = 9; a.color = (1.0, 0.72, 0.46); o = bpy.data.objects.new('fill', a); o.location = (0, 0.10, 2 * H - 0.12); C.objects.link(o)
        if not room: bpy.data.objects.remove(o)
        else: hang(Matrix.Rotation(pi / 2, 4, 'Z') @ Matrix.Translation((-0.045, 0, H - AXIS - 0.06)), lambda: bulkhead(0.0, DOOR, AXIS + 0.06, 0.05, 1.30))
        for o in list(C.objects):
            if o.type == 'MESH' and not o.visible_camera: bpy.data.objects.remove(o)
        sc = bpy.context.scene; r = sc.render; r.engine = 'CYCLES'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 8; sc.cycles.sample_clamp_indirect = 4; r.threads_mode = 'FIXED'; r.threads = 8; whole = 'ganz' in A; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0.0
        eye, to, fov = EYE[name]; cam = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cam); C.objects.link(o); sc.camera = o; cam.clip_start = 0.02; cam.angle = math.radians(fov); o.location = eye; o.rotation_euler = (Vector(to) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler(); r.resolution_x, r.resolution_y = WIDE, WIDE * 3 // 4 if room else WIDE * 9 // 16
        if whole: sc.view_settings.view_transform = 'AgX'; r.image_settings.file_format = 'JPEG'; r.filepath = f'{OUT}/{name}.jpg'; bpy.ops.render.render(write_still=True)
        else:
            if room:
                for q in C.objects: q.is_holdout = q.type in ('MESH', 'CURVE')
            r.film_transparent = True; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '32'
            def picture(path): r.filepath = path; bpy.ops.render.render(write_still=True); q = bpy.data.images.load(path); q.colorspace_settings.name = 'Non-Color'; p = np.empty(q.size[0] * q.size[1] * 4, np.float32); q.pixels.foreach_get(p); return p.reshape(q.size[1], q.size[0], 4)[::-1]
            color = picture(f'{OUT}/{name}.exr'); m = bpy.data.materials.new('tiefe'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e, u, d = t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeOutputMaterial'), t.nodes.new('ShaderNodeCameraData'); t.links.new(d.outputs['View Z Depth'], e.inputs[0]); t.links.new(e.outputs[0], u.inputs[0])
            sc.view_layers[0].material_override = m; sc.cycles.samples = 1; sc.cycles.use_denoising = False; sc.cycles.pixel_filter_type = 'BOX'; sc.cycles.filter_width = 0.01; sc.cycles.sample_clamp_indirect = 0; depth = picture(f'{OUT}/{name}_tiefe.exr')
            np.savez(f'{OUT}/{name}.npz', color=color.astype(np.float16), depth=np.where(depth[..., 3] > 0.5, depth[..., 0], 0), eye=np.array(eye), fov=fov, turn=np.array([list(v) for v in o.matrix_world]))
        print('BACK', name, flush=True)

if __name__ == '__main__' and 'backen' not in A: shoot()
