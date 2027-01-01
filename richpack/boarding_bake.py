"""Backt die Räume für den Umzug. Anders als hinter den Bullaugen geht man hier hindurch: Farbe, Oberfläche und Rauheit kommen einzeln, dazu je Lampe ein eigenes Lichtbild.
blender -b --factory-startup -P boarding_bake.py -- MOEBEL STOFFE ZIEL STUECK[,STUECK] [PROBEN] [KANTE] backen
Maße in Metern wie in boarding.py. Zimmer aus rooms.py: Fensterwand bei y = 0, das Zimmer dahinter."""
import os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(f'{HERE}/boarding.py', encoding='utf8').read(), 'boarding.py', 'exec'), globals())
exec(compile('def engine():' + open(f'{HERE}/rooms.py', encoding='utf8').read().split('def engine():')[1].split('def render(name):')[0], 'rooms2.py', 'exec'), globals())
code = open(f'{HERE}/rooms_bake.py', encoding='utf8').read(); exec(compile(code[code.index('import numpy'):code.index('def bake(name):')], 'rooms_bake.py', 'exec'), globals())
code = open(f'{HERE}/rooms_bake.py', encoding='utf8').read()
SAMPLES = int(A[4]); SIZE = int(A[5]); exec(compile(open(f'{HERE}/hub.py', encoding='utf8').read(), 'hub.py', 'exec'), globals()); exec(compile(open(f'{HERE}/guests.py', encoding='utf8').read(), 'guests.py', 'exec'), globals())

def line(*p, r=0.10, n=9): return [(tuple(Vector(a).lerp(Vector(b), i / n)), r) for a, b in zip(p, p[1:]) for i in range(n + 1)]
def sunlight():   # Tageslicht fällt durch die offene Luke
    a = bpy.data.lights.new('sky', 'AREA'); a.shape = 'DISK'; a.size = 2.6; a.energy = 250; a.color = (0.42, 0.80, 0.92); o = bpy.data.objects.new('sky', a); o.location = (0, 0, TOP + 0.80); C.objects.link(o); return o
def tube_lamp(x): return lambda: lamp(x, 0.10, AXIS + PIPE - 0.125, 15, 0.034)
SPOTS = {}   # wo die beweglichen Teile beim Backen stehen
def loose():
    for i, name in enumerate(('lid', 'bars', 'spin', 'pull', 'flap', 'knife')): SPOTS[name] = (i * 3.0, 0.0, 0.0); place(name, Matrix.Translation(SPOTS[name]))
ROOMSET = dict(
    lock=dict(make=lock, eyes=line((0, -0.06, 3.5), (0, -0.05, 1.5), (0.1, 0, 1.5), (0.55, 0, 1.2)) + line((4.0, 0, 1.3), (1.1, 0, 1.3), n=4), lights=[sunlight]),
    corridor=dict(make=lambda: (corridor(), place('board', BOARD)), eyes=line((0.60, 0, 1.2), (4.60, 0, 1.35), r=0.22, n=16), lights=[tube_lamp(1.74), tube_lamp(3.02), tube_lamp(4.30)]),
    parts=dict(make=loose, eyes=None, lights=[]),
    bunks=dict(make=bunks), galley=dict(make=galley), study=dict(make=study), bridge=dict(make=bridge, lit=True))
# Für die Station (Issue 309): dieselben Zimmer wie hinter ihren Bullaugen, das Licht brennt. Hier geht man weiter hinein
ROOMSET.update(commons=dict(make=commons, lit=True), library=dict(make=library, lit=True), lab=dict(make=lab, lit=True), cabin=dict(make=bunks, lit=True), pantry=dict(make=galley, lit=True)); WALKED = ('bunks', 'galley', 'study', 'bridge', 'commons', 'library', 'lab', 'cabin', 'pantry')
for k in WALKED: ROOMSET[k].update(eyes=line((0, -0.5, 1.15), (0, 0.45, 1.25), r=0.14, n=8), lights=[])
for k in ('commons', 'library', 'lab', 'cabin', 'pantry'): ROOMSET[k]['eyes'] = line((0, -0.5, 1.15), (0, 0.75, 1.30), r=0.20, n=12)
ROOMSET['hub'] = dict(make=hub, lit=True, alone=True, lights=[], eyes=line((-2.3, 0, 1.25), (-1.2, 0, 1.30), (0, 0, 1.42), r=0.35, n=8) + line((0.0, 0, 1.4), (0.0, 0, 2.5), (0, 0, 3.0), r=0.25, n=8) + [((0.8 * math.cos(a / 8 * 2 * pi), 0.8 * math.sin(a / 8 * 2 * pi), 1.4), 0.3) for a in range(8)])   # der Mittelraum der Station

ROOMSET['dock'] = dict(make=dock, lit=True, alone=True, lights=[], eyes=line((-0.45, 0, 1.45), (0.1, 0, 1.4), (0.75, 0, 1.0), r=0.3, n=10) + line((4.0, 0, 1.3), (1.1, 0, 1.3), n=4)); ROOMSET['dockparts'] = dict(make=station(loose), eyes=None, lights=[])

def spied(objects, eyes, rays=1500000):
    """Welche Dreiecke sieht man von irgendwo auf dem Weg der Kamera?"""
    p, f, owner, soft = [], [], [], []; base = 0
    for i, o in enumerate(objects):
        me = o.data; v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', v); t = np.empty(len(me.polygons) * 3, int); me.loops.foreach_get('vertex_index', t); mi = np.empty(len(me.polygons), int); me.polygons.foreach_get('material_index', mi)
        glassy = np.array([clear(m) for m in me.materials] or [False]); p.append(v.reshape(-1, 3)); f.append(t.reshape(-1, 3) + base); soft.append(glassy[np.minimum(mi, len(glassy) - 1)]); owner.append(np.full(len(mi), i)); base += len(me.vertices)
    p, f, owner, soft = np.concatenate(p), np.concatenate(f), np.concatenate(owner), np.concatenate(soft)
    if eyes is None: return [np.ones((owner == i).sum(), bool) for i in range(len(objects))]
    tree = BVHTree.FromPolygons(p.tolist(), f.tolist(), all_triangles=True); hit = np.zeros(len(f), bool); g = np.random.default_rng(3); at = np.array([e[0] for e in eyes]); r = np.array([e[1] for e in eyes]); k = g.integers(0, len(eyes), rays)
    o = at[k] + g.normal(size=(rays, 3)) * r[k][:, None] * 0.5; d = g.normal(size=(rays, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; cast = tree.ray_cast
    cross = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]); wide = np.linalg.norm(cross, axis=1) / 2; back = np.zeros(len(f)); face = cross.tolist()
    def shoot(o, d, aim=None, reach=None):   # aim: nur nachsehen, ob gerade dieses Dreieck zu sehen ist
        for i, (q, w) in enumerate(zip(o.tolist(), d.tolist())):
            if aim is not None and hit[aim[i]]: continue
            for _ in range(4):
                a, _n, j, _d = cast(q, w)
                if j is None: break
                hit[j] = True; c = face[j]; back[j] += 1 if c[0] * w[0] + c[1] * w[1] + c[2] * w[2] > 0 else -1
                if not soft[j]: break
                q = [a[i] + w[i] * 2e-4 for i in range(3)]
    shoot(o, d); say('erste Runde', int(hit.sum()))
    # Kleine Dreiecke an Kanten treffen Zufallsstrahlen selten: auf jedes noch fehlende einzeln zielen
    for turn in range(14):
        miss = np.nonzero(~hit & (wide > 1e-8))[0]; k = g.integers(0, len(eyes), len(miss)); s = np.sqrt(g.random(len(miss))); v = g.random(len(miss)); q = p[f[miss]]; to = q[:, 0] * (1 - s)[:, None] + q[:, 1] * (s * (1 - v))[:, None] + q[:, 2] * (s * v)[:, None]
        o = at[k] + g.normal(size=(len(miss), 3)) * r[k][:, None] * 0.5; d = to - o; d /= np.linalg.norm(d, axis=1)[:, None] + 1e-12; shoot(o, d, miss)
    for _ in range(2): v = np.zeros(len(p), bool); v[f[hit].ravel()] = True; hit = hit | (v[f].any(1) & (wide < 5e-5))
    say('Dreiecke', len(f), 'davon sichtbar', int(hit.sum()), 'andersherum', int((back > 0).sum())); TURNED[:] = [back[owner == i] > 0 for i in range(len(objects))]; return [hit[owner == i] for i in range(len(objects))]

def swung(objects, a):
    """Die Türen des Mittelraums um ihr Scharnier drehen, wie visit.js es tut"""
    for o in objects:
        if 'who' not in o.data.attributes: continue
        me = o.data; w = np.empty(len(me.polygons), np.int32); me.attributes['who'].data.foreach_get('value', w)
        if not w.any(): continue
        t = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', t); t = t.reshape(-1, 3); v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
        for k in range(1, w.max() + 1):
            i = np.unique(t[w == k]); W = Matrix.Rotation(pi / 2 + 2 * pi * k / SIDES, 4, 'Z') @ Matrix.Translation((0, DEEP, 0)); m = np.array(W @ Matrix.Translation((0.60, -0.075, 0)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((-0.60, 0.075, 0)) @ W.inverted()); v[i] = v[i] @ m[:3, :3].T + m[:3, 3]
        me.vertices.foreach_set('co', v.ravel()); me.update()
    bpy.context.view_layer.update()

def whole(objects, seen):
    """Zu jedem gesehenen Dreieck gehört seine ganze ebene Nachbarschaft, sonst fehlen an großen Flächen schmale Splitter"""
    out = []
    for o, hit, turn in zip(objects, seen, TURNED):
        me = o.data; t = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', t); t = t.reshape(-1, 3); v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); n = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-20
        _, at = np.unique(np.round(v, 5), axis=0, return_inverse=True); e = np.sort(at.ravel()[t.ravel()][np.array([[0, 1], [1, 2], [2, 0]])[None] + 3 * np.arange(len(t))[:, None, None]], axis=2).reshape(-1, 2); who = np.repeat(np.arange(len(t)), 3); key = e[:, 0].astype(np.int64) * (len(v) + 1) + e[:, 1]; order = np.argsort(key, kind='stable'); key, who = key[order], who[order]; same = key[1:] == key[:-1]; a, b = who[:-1][same], who[1:][same]; dot = (n[a] * n[b]).sum(1); flat = np.abs(dot) > 0.90; a, b, flip = np.r_[a[flat], b[flat]], np.r_[b[flat], a[flat]], np.tile(dot[flat] < 0, 2); hit = hit.copy(); was = hit.sum()
        for _ in range(400):
            go = hit[a] & ~hit[b]
            if not go.any(): break
            turn[b[go]] = turn[a[go]] ^ flip[go]; hit[b[go]] = True
        say('ergänzt', int(hit.sum() - was)); out.append(hit)
    return out

TURNED = []
def outward(objects):
    """Gebacken wird nur, was seine Vorderseite zum Auge dreht. Der Rumpf ist von außen gebaut, also umdrehen, was man nur von hinten sieht"""
    for o, turn in zip(objects, TURNED):
        if not turn.any(): continue
        b = bmesh.new(); b.from_mesh(o.data); b.faces.ensure_lookup_table(); bmesh.ops.reverse_faces(b, faces=[b.faces[i] for i in np.nonzero(turn)[0]]); b.to_mesh(o.data); b.free()

def bake(name):
    if name in EYE: crowd()   # vor dem Zimmer, siehe guests.py
    want = ROOMSET[name]; clean(); want['make'](); name == 'cabin' and tuck(guest(name)); name == 'lab' and guest(name); light();   # die Leute werfen Schatten, gebacken werden sie nicht: Im Spiel stehen sie als Relief da
    sc = bpy.context.scene
    if want.get('alone'):   # hat seine eigenen Lampen
        for o in [o for o in C.objects if o.type == 'LIGHT' and o.data.name.startswith('fill')]: bpy.data.objects.remove(o)
    if not want.get('lit'):
        for o in list(C.objects):
            if o.type == 'LIGHT': bpy.data.objects.remove(o)
        sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0.0
    lights = [make() for make in want['lights']]
    if name in WALKED:
        for o in list(C.objects):   # die Fensterwand hat hier ein rundes Schott, das steckt in boarding.py
            if not o.visible_camera: bpy.data.objects.remove(o)
        hang(Matrix.Rotation(pi / 2, 4, 'Z') @ Matrix.Translation((-0.045, 0, H - AXIS - 0.06)), lambda: bulkhead(0.0, DOOR, AXIS + 0.06, 0.05, 1.30))
    objects = solid(); say(name, 'gebaut')
    seen = spied(objects, want['eyes'])
    if name == 'hub':
        # Wohin eine Fläche zeigt, entscheidet der Blick von innen: geschlossen, dann mit offenen Türen. Wer noch im Dock steht, sieht Wände und Türen von hinten
        inside = [e for e in want['eyes'] if math.hypot(*e[0][:2]) < 1.0]; out = [t.copy() for t in TURNED]; shut = spied(objects, inside); shut_ = [t.copy() for t in TURNED]
        swung(objects, 1.80); wide = spied(objects, inside); swung(objects, -1.80); TURNED[:] = [np.where(a, x, np.where(b, y, z)) for a, x, b, y, z in zip(shut, shut_, wide, TURNED, out)]; seen = whole(objects, [a | b | c for a, b, c in zip(seen, shut, wide)])
    want['eyes'] and outward(objects)
    for o, keep in zip(objects, seen): split(o, keep) if not keep.all() else None
    objects = [o for o in objects if len(o.data.polygons)]; bpy.ops.object.select_all(action='DESELECT')
    for o in objects: u = o.data.uv_layers.new(name='lm'); o.data.uv_layers.active = u; o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.2, island_margin=1.5 / SIZE, area_weight=0.0, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(udim_source='CLOSEST_UDIM', rotate=True, rotate_method='CARDINAL', scale=True, margin_method='FRACTION', margin=1.5 / SIZE, shape_method='CONVEX'); bpy.ops.object.mode_set(mode='OBJECT'); say('abgewickelt')
    im = bpy.data.images.new('lm', SIZE, SIZE, alpha=False, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; todo = {m for o in objects for m in o.data.materials if m}
    for m in todo: m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; [setattr(n, 'select', False) for n in m.node_tree.nodes]; t.select = True; m.node_tree.nodes.active = t
    bk = sc.render.bake; bk.view_from = 'ACTIVE_CAMERA'; bk.margin = 8; bk.margin_type = 'ADJACENT_FACES'; bk.normal_space = 'OBJECT'
    def shot(kind, samples): sc.cycles.samples = samples; bpy.ops.object.bake(type=kind, use_clear=True); a = np.empty(SIZE * SIZE * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(SIZE, SIZE, 4)[..., :3].copy()
    old = np.load(f'{OUT}/{name}.npz') if 'stoffe' in A else None   # nur die Stoffe neu, das Licht bleibt
    out = {}; out['normal'] = (shot('NORMAL', 4) * 255 + 0.5).clip(0, 255).astype(np.uint8); say('Oberfläche'); out['ao'] = old['ao'] if old else (shot('AO', 24)[..., 0] * 255).clip(0, 255).astype(np.uint8); say('Ecken')
    if old and want.get('lit'): out['lit0'] = old['lit0']
    elif want.get('lit'): out['lit0'] = calm(shot('COMBINED', SAMPLES)).astype(np.float16); bpy.context.window.scene = sc; say('Licht')
    if name == 'hub' and not old:   # noch einmal mit offenen Türen: Was geschlossen im Dunkeln liegt, bekommt sein Licht von dort
        swung(objects, 1.80); out['lit0'] = np.maximum(out['lit0'], calm(shot('COMBINED', SAMPLES)).astype(np.float16)); bpy.context.window.scene = sc; out['ao'] = np.maximum(out['ao'], (shot('AO', 24)[..., 0] * 255).clip(0, 255).astype(np.uint8)); swung(objects, -1.80); say('Licht mit offenen Türen')
    for i, l in enumerate(lights):
        if old: out[f'lit{i}'] = old[f'lit{i}']; continue
        for q in lights: q.hide_render = q is not l
        out[f'lit{i}'] = calm(shot('COMBINED', SAMPLES)).astype(np.float16); bpy.context.window.scene = sc; say('Lampe', i)
    glow = {}
    for m in todo:   # jetzt die Stoffe selbst: Farbe, dann Rauheit und Metall als Leuchten
        n, l = m.node_tree.nodes, m.node_tree.links; b = next((x for x in n if x.type == 'BSDF_PRINCIPLED'), None); e = n.new('ShaderNodeEmission'); o = next(x for x in n if x.type == 'OUTPUT_MATERIAL' and x.is_active_output)
        if not b: continue
        def feed(socket, to):
            if socket.is_linked: l.new(socket.links[0].from_socket, to)
            else: v = socket.default_value; to.default_value = tuple(v) if hasattr(v, '__len__') else v
        feed(b.inputs['Base Color'], e.inputs[0]); l.new(e.outputs[0], o.inputs['Surface']); mix = n.new('ShaderNodeCombineColor'); feed(b.inputs['Roughness'], mix.inputs[0]); feed(b.inputs['Metallic'], mix.inputs[1])
        leaf = b.inputs['Alpha'].is_linked and any(k in m.name.lower() for k in ('plant', 'leaf', 'leaves')); mix.inputs[2].default_value = 1.0
        if leaf: l.new(b.inputs['Alpha'].links[0].from_socket, mix.inputs[2])
        glow[m] = (e, mix)
    out['albedo'] = (np.clip(shot('EMIT', 8), 0, 1) ** (1 / 2.2) * 255 + 0.5).astype(np.uint8); say('Farbe')
    for m, (e, mix) in glow.items(): m.node_tree.links.new(mix.outputs[0], e.inputs[0])
    out['rm'] = (np.clip(shot('EMIT', 4), 0, 1) * 255 + 0.5).astype(np.uint8); say('Rauheit'); P, V2, F = [], [], []; base = 0
    for o in objects:
        me = o.data; v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); i = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', i); u = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['lm'].uv.foreach_get('vector', u); u = u.reshape(-1, 2); w = np.zeros(len(me.polygons), np.int32); me.attributes['who'].data.foreach_get('value', w); out['who'] = np.concatenate([out['who'], w]) if 'who' in out else w
        key = np.stack([i, np.round(u[:, 0] * 65535), np.round(u[:, 1] * 65535)], 1).astype(np.int64); _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True); P.append(v[i[first]]); V2.append(u[first]); F.append(back.reshape(-1, 3) + base); base += len(first)
    if old: assert np.abs(old['p'] - np.concatenate(P)).max() < 1e-4 and np.abs(old['u'] - np.concatenate(V2)).max() < 1e-4, 'andere Abwicklung, bitte ganz neu backen'
    os.makedirs(OUT, exist_ok=True); np.savez(f'{OUT}/{name}.npz', p=np.concatenate(P).astype(np.float32), u=np.concatenate(V2), f=np.concatenate(F).astype(np.uint32), **out); say('FERTIG', name, base, 'Ecken', sum(len(x) for x in F), 'Dreiecke')
for name in WHICH.split(','): bake(name)
