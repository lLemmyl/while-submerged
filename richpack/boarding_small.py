"""Die kleine Fassung der Räume für die anderen Grafikstufen: dieselben Stücke mit wenigen Dreiecken und kleinen Bildern, sie liegen im Spiel selbst (web/move/).
Erst die Formen:   blender -b -P boarding_small.py -- web/rich web/move
Dann die Bilder:   py -3.11 boarding_small.py web/rich web/move
Zuletzt die Zimmer: py -3.11 relief_pack.py ORDNER web/move lab,cabin,window klein"""
import json, os, sys
import numpy as np
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
SRC, OUT = A[:2]; index = json.load(open(f'{SRC}/move.json')); os.makedirs(OUT, exist_ok=True); up = lambda k: -(-k // 4) * 4; pad = lambda b: b + b'\0' * (-len(b) % 4)
MANY = dict(lid=1600, bars=500, spin=700, pull=260, flap=1300, knife=400)   # Dreiecke je Stück, sonst 9000
EDGE = dict(a=2048, n=1024, s=512, l=512); GOOD = dict(a=62, n=66, s=55, l=70)

def forms():
    import bmesh, bpy
    sets = {}
    for part, s in index['sets'].items():
        data = open(f'{SRC}/move-{part}.bin', 'rb').read(); n, count = s['n'], s['i']; p = np.frombuffer(data, '<u2', n * 3).reshape(-1, 3) / 65535 * s['size'] + s['low']; at = up(n * 6); uv = np.frombuffer(data, '<u2', n * 2, at).reshape(-1, 2) / 65535; f = np.frombuffer(data, '<u4', count, at + up(n * 4)).reshape(-1, 3)
        q, back = np.unique(np.round(p, 5), axis=0, return_inverse=True); g = back.reshape(-1)[f]; good = (g[:, 0] != g[:, 1]) & (g[:, 1] != g[:, 2]) & (g[:, 0] != g[:, 2]); g, f = g[good], f[good]
        me = bpy.data.meshes.new(part); me.from_pydata(q.tolist(), [], g.tolist()); lay = me.uv_layers.new(name='uv')
        if len(me.loops) != len(f) * 3: raise SystemExit(f'{part}: {len(me.loops)} statt {len(f) * 3}')
        lay.data.foreach_set('uv', uv[f.reshape(-1)].astype('f4').reshape(-1)); ob = bpy.data.objects.new(part, me); bpy.context.collection.objects.link(ob); want = MANY.get(part.removeprefix('dock-'), 9000)
        if len(f) > want: m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = want / len(f); m.use_collapse_triangulate = True
        e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); k = len(e.loop_triangles); lt = np.zeros(k * 3, 'i4'); e.loop_triangles.foreach_get('loops', lt); vi = np.zeros(len(e.loops), 'i4'); e.loops.foreach_get('vertex_index', vi); co = np.zeros(len(e.vertices) * 3, 'f4'); e.vertices.foreach_get('co', co); co = co.reshape(-1, 3); t = np.zeros(len(e.loops) * 2, 'f4'); e.uv_layers[0].data.foreach_get('uv', t); t = t.reshape(-1, 2)
        low = co.min(0); wide = np.maximum(co.max(0) - low, 1e-6); row = np.concatenate([np.round((co[vi[lt]] - low) / wide * 65535), np.round(np.clip(t[lt], 0, 1) * 16383) * 4], 1).astype(np.int64); u, b = np.unique(row, axis=0, return_inverse=True)
        open(f'{OUT}/move-{part}.bin', 'wb').write(pad(u[:, :3].astype('<u2').tobytes()) + pad(u[:, 3:].astype('<u2').tobytes()) + b.reshape(-1).astype('<u4').tobytes()); sets[part] = dict(n=len(u), i=len(lt), low=[round(float(x), 5) for x in low], size=[round(float(x), 5) for x in wide], skin=s['skin']); print('KLEIN', part, len(f), '->', k, len(u), 'Ecken', flush=True); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    json.dump(dict(sets=sets, skins=index['skins']), open(f'{OUT}/move.json', 'w'))

def pictures():
    from PIL import Image
    total = 0
    for name, skin in index['skins'].items():
        for kind in ['a', 'n', 's'] + [f'l{i}' for i in range(len(skin['peaks']))]:
            im = Image.open(f'{SRC}/move-{name}-{kind}.webp'); edge = EDGE[kind[0]] // (2 if name in ('parts', 'dockparts') else 1); im = im.resize((edge, edge), Image.BOX) if im.width > edge else im; path = f'{OUT}/move-{name}-{kind}.webp'; im.save(path, quality=GOOD[kind[0]], method=6, exact=True); total += os.path.getsize(path)
    print('Bilder', total // 1024, 'KB, Formen', sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT) if f.endswith('.bin')) // 1024, 'KB')

if '--' in sys.argv: forms()
else: pictures()
