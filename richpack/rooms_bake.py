"""Echte Räume zum Hineinsehen: Aus jedem Zimmer von rooms.py wird eine Form mit einem einzigen Bild, in dem das ganze Licht schon steckt.
blender -b --factory-startup -P rooms_bake.py -- MOEBEL STOFFE ZIEL ZIMMER[,ZIMMER] [PROBEN] [KANTE]
Behalten wird nur, was man durch das Fenster überhaupt sehen kann. Danach macht rooms_bake_pack.py daraus die Dateien für das Spiel. Maße wie im Spiel: Fensterradius 1, z zeigt nach draußen."""
import os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); exec(compile(open(f'{HERE}/rooms.py', encoding='utf8').read().split('def render(name):')[0], 'rooms.py', 'exec'), globals())
import numpy as np
from mathutils.bvhtree import BVHTree
SAMPLES = int(A[4]) if len(A) > 4 else 64; SIZE = int(A[5]) if len(A) > 5 else 2048; t0 = time.time()
def say(*a): print('BACK', round(time.time() - t0), *a, flush=True)

def light():
    a = bpy.data.lights.new('fill', 'AREA'); a.shape = 'RECTANGLE'; a.size = 1.5; a.size_y = 0.5; a.energy = 9; a.color = (1.0, 0.72, 0.46); o = bpy.data.objects.new('fill', a); o.location = (0, 0.10, 2 * H - 0.12); o.rotation_euler = (0.75, 0, 0); C.objects.link(o)
    sc = bpy.context.scene; r = sc.render; r.engine = 'CYCLES'; y = sc.cycles; y.samples = SAMPLES; y.use_adaptive_sampling = False; y.max_bounces = 7; y.diffuse_bounces = 4; y.glossy_bounces = 3; y.transmission_bounces = 6; y.sample_clamp_indirect = 4; y.sample_clamp_direct = 12; y.caustics_reflective = y.caustics_refractive = False; y.blur_glossy = 1
    r.threads_mode = 'FIXED'; r.threads = 10; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; b = next((n for n in w.node_tree.nodes if n.type == 'BACKGROUND'), None) or w.node_tree.nodes.new('ShaderNodeBackground'); b.inputs[0].default_value = (0.02, 0.09, 0.12, 1); b.inputs[1].default_value = 0.35
    cam = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cam); C.objects.link(o); o.location = (0, -1.5 * U, H); o.rotation_euler = (pi / 2, 0, 0); sc.camera = o

def solid():
    """Alles zu zwei Formen verschmelzen: das Zimmer und die Glühbirnen, die keinen Schatten werfen. Die Stoffe rechnen mit den alten Maßen jedes Dings weiter"""
    dg = bpy.context.evaluated_depsgraph_get(); groups = {False: [], True: []}; old = [o for o in C.objects if o.type in ('MESH', 'CURVE')]
    for o in old:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        if not len(me.polygons): continue
        n = len(me.vertices); co = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', co); at = me.attributes.new('objco', 'FLOAT_VECTOR', 'POINT'); at.data.foreach_set('vector', (co.reshape(-1, 3) @ np.array(o.matrix_world.to_3x3(), np.float32).T).astype(np.float32).ravel())   # gedreht wie das Ding selbst, sonst passen Maß und Richtung der Fläche nicht zusammen und das Foto wird zu Streifen gezogen
        names = [u.name for u in me.uv_layers]; keep = next((u.name for u in me.uv_layers if u.active_render), None)
        for k in names:
            if k != keep: me.uv_layers.remove(me.uv_layers[k])
        if keep: me.uv_layers[0].name = 'base'
        else: me.uv_layers.new(name='base')
        w = me.attributes.new('who', 'INT', 'FACE'); w.data.foreach_set('value', np.full(len(me.polygons), int(o.name[4:o.name.index('_')]) if o.name.startswith('leaf') and '_' in o.name and o.name[4:o.name.index('_')].isdigit() else 0, np.int32))   # Türen bleiben eigene Teile, siehe hub.py
        me.transform(o.matrix_world)
        if o.matrix_world.determinant() < 0: me.flip_normals()
        q = bpy.data.objects.new('q', me); C.objects.link(q); groups[not o.visible_shadow].append(q)
    for o in old: bpy.data.objects.remove(o)
    out = []
    for bulb_, list_ in groups.items():
        if not list_: continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in list_: o.select_set(True)
        bpy.context.view_layer.objects.active = list_[0]; bpy.ops.object.join(); o = list_[0]; o.visible_shadow = not bulb_; out.append(o)
        b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.triangulate(b, faces=b.faces[:]); b.to_mesh(o.data); b.free()
        for m in o.data.materials:
            if not m or not m.use_nodes: continue
            t = m.node_tree
            for l in list(t.links):
                if l.from_node.type == 'TEX_COORD' and l.from_socket.name == 'Object':
                    a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'objco'; t.links.new(a.outputs['Vector'], l.to_socket)
    return out

def clear(m):   # durch Glas und Blätter hindurch sieht man weiter
    if not m or not m.use_nodes: return False
    b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None); return bool(b and (b.inputs['Alpha'].is_linked or b.inputs['Alpha'].default_value < 0.99 or b.inputs['Transmission Weight'].is_linked or b.inputs['Transmission Weight'].default_value > 0.2))

def seen(objects, rays=2600000):
    """Welche Dreiecke trifft irgendein Blick durch das runde Fenster?"""
    p, f, owner, soft = [], [], [], []; base = 0
    for i, o in enumerate(objects):
        me = o.data; v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', v); t = np.empty(len(me.polygons) * 3, int); me.loops.foreach_get('vertex_index', t); mi = np.empty(len(me.polygons), int); me.polygons.foreach_get('material_index', mi)
        glassy = np.array([clear(m) for m in me.materials] or [False]); p.append(v.reshape(-1, 3)); f.append(t.reshape(-1, 3) + base); soft.append(glassy[np.minimum(mi, len(glassy) - 1)]); owner.append(np.full(len(mi), i)); base += len(me.vertices)
    p, f, owner, soft = np.concatenate(p), np.concatenate(f), np.concatenate(owner), np.concatenate(soft); tree = BVHTree.FromPolygons(p.tolist(), f.tolist(), all_triangles=True); hit = np.zeros(len(f), bool)
    g = np.random.default_rng(3); a, r = g.uniform(0, 2 * pi, rays), np.sqrt(g.uniform(0, 1, rays)) * U * 0.99; o = np.stack([r * np.cos(a), np.full(rays, 0.0), H + r * np.sin(a)], 1); h, b = g.uniform(0.03, 1, rays), g.uniform(0, 2 * pi, rays); s = np.sqrt(1 - h * h); d = np.stack([s * np.cos(b), h, s * np.sin(b)], 1); cast = tree.ray_cast
    for q, w in zip(o.tolist(), d.tolist()):
        for _ in range(5):
            at, _n, k, _d = cast(q, w)
            if k is None: break
            hit[k] = True
            if not soft[k]: break
            q = [at[j] + w[j] * 2e-4 for j in range(3)]
    wide = np.linalg.norm(np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]), axis=1) / 2
    for _ in range(2): v = np.zeros(len(p), bool); v[f[hit].ravel()] = True; hit = hit | (v[f].any(1) & (wide < 3e-5))   # kleine Nachbarn mitnehmen, die kein Strahl erwischt hat
    say('Dreiecke', len(f), 'davon sichtbar', int(hit.sum())); return [hit[owner == i] for i in range(len(objects))]

def split(o, keep):
    """Was man nie sieht, bleibt für Schatten und Licht stehen, bekommt aber keinen Platz im Bild"""
    rest = bpy.data.objects.new('rest', o.data.copy()); C.objects.link(rest); rest.visible_shadow = o.visible_shadow
    for x, k in ((o, keep), (rest, ~keep)):
        b = bmesh.new(); b.from_mesh(x.data); b.faces.ensure_lookup_table(); bmesh.ops.delete(b, geom=[b.faces[i] for i in np.nonzero(~k)[0]], context='FACES'); b.to_mesh(x.data); b.free()

def calm(color):
    """Rauschen vom Rechnen entfernen: das Bild als leuchtende Fläche einmal mit dem Entrauscher fotografieren"""
    im = bpy.data.images.new('roh', SIZE, SIZE, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.concatenate([color, np.ones((SIZE, SIZE, 1), np.float32)], -1).ravel()); im.update()
    sc = bpy.data.scenes.new('calm'); m = bpy.data.materials.new('calm'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e, o, i = t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeOutputMaterial'), t.nodes.new('ShaderNodeTexImage'); i.image = im; i.interpolation = 'Closest'; t.links.new(i.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], o.inputs[0])
    me = bpy.data.meshes.new('calm'); me.from_pydata([(0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0)], [], [(0, 1, 2, 3)]); u = me.uv_layers.new(name='u'); [setattr(u.uv[k], 'vector', q) for k, q in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)])]; me.materials.append(m); sc.collection.objects.link(bpy.data.objects.new('calm', me))
    cam = bpy.data.cameras.new('calm'); cam.type = 'ORTHO'; cam.ortho_scale = 1; c = bpy.data.objects.new('calm cam', cam); c.location = (0.5, 0.5, 1); sc.collection.objects.link(c); sc.camera = c; r = sc.render; r.engine = 'CYCLES'; r.resolution_x = r.resolution_y = SIZE; r.resolution_percentage = 100; r.filter_size = 0.01
    y = sc.cycles; y.samples = 1; y.pixel_filter_type = 'BOX'; y.filter_width = 0.01; y.use_denoising = True; y.denoiser = 'OPENIMAGEDENOISE'; y.denoising_input_passes = 'RGB'; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_depth = '32'; r.filepath = f'{OUT}/calm.exr'; bpy.ops.render.render(write_still=True, scene=sc.name)
    q = bpy.data.images.load(r.filepath); q.colorspace_settings.name = 'Non-Color'; a = np.empty(SIZE * SIZE * 4, np.float32); q.pixels.foreach_get(a); return a.reshape(SIZE, SIZE, 4)[..., :3].copy()

def bake(name):
    clean(); ROOMS[name](); light(); objects = solid(); say(name, 'gebaut')
    for o, keep in zip(objects, seen(objects)): split(o, keep)
    objects = [o for o in objects if len(o.data.polygons)]; bpy.ops.object.select_all(action='DESELECT')
    for o in objects: u = o.data.uv_layers.new(name='lm'); o.data.uv_layers.active = u; o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.2, island_margin=1.5 / SIZE, area_weight=0.0, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    for o in objects:   # Tassen, Bücher und Uhren bekommen mehr Bildpunkte als Boden und Wand
        v = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3); wide = float((v.max(0) - v.min(0)).max()); k = min(2.4, max(0.42, 0.80 / max(wide, 0.05) ** 0.9)); u = np.empty(len(o.data.loops) * 2, np.float32); q = o.data.uv_layers['lm'].uv; q.foreach_get('vector', u); q.foreach_set('vector', u * k)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(udim_source='CLOSEST_UDIM', rotate=True, rotate_method='CARDINAL', scale=True, margin_method='FRACTION', margin=1.5 / SIZE, shape_method='CONVEX'); bpy.ops.object.mode_set(mode='OBJECT'); say('abgewickelt')
    im = bpy.data.images.new('lm', SIZE, SIZE, alpha=False, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; todo = {m for o in objects for m in o.data.materials if m}
    for m in todo: m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; [setattr(n, 'select', False) for n in m.node_tree.nodes]; t.select = True; m.node_tree.nodes.active = t
    bk = bpy.context.scene.render.bake; bk.view_from = 'ACTIVE_CAMERA'; bk.margin = 8; bk.margin_type = 'ADJACENT_FACES'
    def shot(kind): bpy.ops.object.bake(type=kind, use_clear=True); a = np.empty(SIZE * SIZE * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(SIZE, SIZE, 4)[..., :3].copy()
    color = shot('COMBINED'); say('gebacken'); holes = np.ones((SIZE, SIZE), np.float32); extra = {}
    for m in todo:   # Blätter: wo das Foto durchsichtig ist, ist nichts. Alles andere strahlt eins
        n, l = m.node_tree.nodes, m.node_tree.links; b = next((x for x in n if x.type == 'BSDF_PRINCIPLED'), None); e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = (1, 1, 1, 1); out = next(x for x in n if x.type == 'OUTPUT_MATERIAL' and x.is_active_output)
        if b and b.inputs['Alpha'].is_linked and ('plant' in m.name.lower() or 'leaf' in m.name.lower() or 'leaves' in m.name.lower()): l.new(b.inputs['Alpha'].links[0].from_socket, e.inputs[0]); extra[m.name] = 1
        l.new(e.outputs[0], out.inputs['Surface'])
    if extra: bpy.context.scene.cycles.samples = 4; holes = shot('EMIT')[..., 0]
    say('Blätter', list(extra)); P, V2, F = [], [], []; base = 0
    for o in objects:
        me = o.data; v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); i = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', i); u = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['lm'].uv.foreach_get('vector', u); u = u.reshape(-1, 2)
        key = np.stack([i, np.round(u[:, 0] * 65535), np.round(u[:, 1] * 65535)], 1).astype(np.int64); _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True); P.append(v[i[first]]); V2.append(u[first]); F.append(back.reshape(-1, 3) + base); base += len(first)
    color = calm(color); say('entrauscht')
    p = np.concatenate(P); p = np.stack([p[:, 0], p[:, 2] - H, -p[:, 1]], 1) / U; os.makedirs(OUT, exist_ok=True); np.savez(f'{OUT}/{name}.npz', p=p.astype(np.float32), u=np.concatenate(V2), f=np.concatenate(F).astype(np.uint32), c=color.astype(np.float16), a=holes.astype(np.float16)); say('FERTIG', name, len(p), 'Ecken', sum(len(x) for x in F), 'Dreiecke')

for name in (ROOMS if WHICH == 'alle' else WHICH.split(',')): bake(name)
