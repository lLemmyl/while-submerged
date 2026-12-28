"""Wer in der Station wohnt (Issue 309): eine Person sitzt mit dem Rücken zu dir im Labor am Mikroskop, eine schläft in der unteren Koje. Haut, Wolle und einzelne Haare aus crew.py.
Sie werden vom Blick aus fotografiert, mit Tiefe: Im Spiel steht dann kein flaches Bild im Zimmer, sondern ein Relief, an dem sich beim Gehen alles richtig verschiebt.
blender -b --factory-startup -P guests.py -- MOEBEL STOFFE ZIEL lab,cabin [PROBEN] [BREITE] [ganz]      ganz: mit Zimmer, zum Ansehen. Umgebungsvariable MAKEHUMAN wie in humans.py"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
if 'commons' not in globals():
    exec(compile(open(f'{HERE}/boarding.py', encoding='utf8').read().split("\nif __name__ == '__main__'")[0], 'boarding.py', 'exec'), globals())
    exec(compile('def engine():' + open(f'{HERE}/rooms.py', encoding='utf8').read().split('def engine():')[1].split('def render(name):')[0], 'rooms2.py', 'exec'), globals())
EYE = dict(lab=((0.0, 0.10, 1.24), (0.22, 1.30, 1.02), 64), cabin=((0.0, 0.10, 1.10), (-0.15, 1.60, 0.62), 64))   # Auge, Ziel, Bildwinkel: von hier werden sie fotografiert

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

def shoot():
    import numpy as np
    crowd()
    for name in WHICH.split(','):
        clean(); globals()['bunks' if name == 'cabin' else name](); room = list(bpy.data.objects); them = guest(name); name == 'cabin' and tuck(them); a = bpy.data.lights.new('fill', 'AREA'); a.shape = 'RECTANGLE'; a.size = 1.5; a.size_y = 0.5; a.energy = 9; a.color = (1.0, 0.72, 0.46); o = bpy.data.objects.new('fill', a); o.location = (0, 0.10, 2 * H - 0.12); C.objects.link(o)
        hang(Matrix.Rotation(pi / 2, 4, 'Z') @ Matrix.Translation((-0.045, 0, H - AXIS - 0.06)), lambda: bulkhead(0.0, DOOR, AXIS + 0.06, 0.05, 1.30))
        for o in list(C.objects):
            if o.type == 'MESH' and not o.visible_camera: bpy.data.objects.remove(o)
        sc = bpy.context.scene; r = sc.render; r.engine = 'CYCLES'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 8; sc.cycles.sample_clamp_indirect = 4; r.threads_mode = 'FIXED'; r.threads = 8; whole = 'ganz' in A; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0.0
        eye, to, fov = EYE[name]; cam = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cam); C.objects.link(o); sc.camera = o; cam.clip_start = 0.02; cam.angle = math.radians(fov); o.location = eye; o.rotation_euler = (Vector(to) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler(); r.resolution_x, r.resolution_y = WIDE, WIDE * 3 // 4
        if whole: sc.view_settings.view_transform = 'AgX'; r.image_settings.file_format = 'JPEG'; r.filepath = f'{OUT}/{name}.jpg'; bpy.ops.render.render(write_still=True)
        else:
            for q in C.objects: q.is_holdout = q.type in ('MESH', 'CURVE')
            r.film_transparent = True; sc.view_layers[0].use_pass_z = True; r.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; r.image_settings.color_depth = '32'; r.filepath = f'{OUT}/{name}.exr'; bpy.ops.render.render(write_still=True); json_ = dict(eye=eye, to=to, fov=fov, wide=WIDE, turn=[list(v) for v in o.matrix_world]); import json; json.dump(json_, open(f'{OUT}/{name}.json', 'w'))
        print('BACK', name, flush=True)

if __name__ == '__main__' and 'backen' not in A: shoot()
