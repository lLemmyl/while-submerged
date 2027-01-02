"""Der runde Mittelraum der Station für den Film „Hinein in die Station“ (Issue 309): sieben Seiten, sieben runde Durchgänge, in der Mitte die Leiter hinauf in den Garten.
Vorschau: blender -b --factory-startup -P hub.py -- MOEBEL STOFFE ZIEL hub [PROBEN] [BREITE]
Maße in Metern, z nach oben. Die Seite 0 liegt bei -x, dort kommt man aus der Schleuse. Gegen den Uhrzeigersinn folgen commons, pantry, library, lab, cabin und der Vorratsraum."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
if 'PARTS' not in globals(): exec(compile(open(f'{HERE}/boarding.py', encoding='utf8').read().split("\nif __name__ == '__main__'")[0], 'boarding.py', 'exec'), globals())

SIDES, DEEP, HIGH, MID = 7, 1.65, 2.28, 0.918   # Seiten, Abstand der Wände von der Mitte, Höhe, Mitte der Durchgänge
HALF = DEEP * math.tan(pi / SIDES)              # halbe Breite einer Seite
def side(k): return Matrix.Rotation(pi + 2 * pi * k / SIDES - pi / 2, 4, 'Z') @ Matrix.Translation((0, DEEP, 0))   # Wand k: x an ihr entlang, davor ist y negativ

def holed(mat, r=0.604):
    """Die Wand einer Seite mit rundem Loch"""
    n = 128; b = bmesh.new(); rows = []
    for i in range(n):
        a = 2 * pi * i / n; c, s = math.cos(a), math.sin(a); t = min((HALF / abs(c)) if abs(c) > 1e-6 else 9, ((HIGH - MID) if s > 0 else MID) / abs(s) if abs(s) > 1e-6 else 9); rows.append(((r * c, MID + r * s), (t * c, MID + t * s)))
    for w, h in ((-HALF, 0), (HALF, 0), (-HALF, HIGH), (HALF, HIGH)): i = min(range(n), key=lambda i: (rows[i][1][0] - w) ** 2 + (rows[i][1][1] - h) ** 2); rows[i] = (rows[i][0], (w, h))
    g = [[b.verts.new((p[0] + (q[0] - p[0]) * k / 5, 0, p[1] + (q[1] - p[1]) * k / 5)) for k in range(6)] for p, q in rows]
    for i in range(n):
        for k in range(5): b.faces.new((g[i][k], g[i][k + 1], g[(i + 1) % n][k + 1], g[(i + 1) % n][k]))
    me = bpy.data.meshes.new('seite'); b.to_mesh(me); b.free(); add(me, mat)

def disc(profile, mat, at, n=48, caps=False):
    """Drehteil an der Wand: (Radius, y), davor ist y negativ"""
    return turned([(a, -b) for a, b in profile], mat, at, 'Y', n, caps)

def portal(ring, seal):
    """Doppelter Rahmen des Durchgangs, mit Schrauben"""
    disc([(0.540, 0.10), (0.540, -0.046), (0.546, -0.052), (0.574, -0.052), (0.580, -0.046), (0.580, -0.014), (0.632, -0.014), (0.638, -0.008), (0.638, 0.0)], ring, (0, 0, MID), 128)
    disc([(0.552, -0.052), (0.554, -0.060), (0.568, -0.060), (0.570, -0.052)], seal, (0, 0, MID), 128)
    for i in range(28): a = 2 * pi * (i + 0.5) / 28; rivet((0.608 * math.cos(a), -0.014, MID + 0.608 * math.sin(a)), (0, -1, 0), BRASS(), 0.0095)

def leaf(k, wood, brass, iron):
    """Eine runde Holztür mit Messingbullauge und Hebel. Gebaut mit dem Scharnier links bei x = -0.60, dann gedreht: x = +0.60"""
    old = set(bpy.data.objects); r = 0.562
    for i in range(9):   # Bohlen mit Fugen
        x0 = -r + i * 2 * r / 9; x1 = x0 + 2 * r / 9 - 0.0035; b = bmesh.new(); m = 14; top, low = [], []
        for j in range(m + 1): x = x0 + (x1 - x0) * j / m; h = math.sqrt(max(0, r * r - x * x)); top.append((x, h)); low.append((x, -h))
        hole = 0.150; rows = []
        for (x, h), (_, l) in zip(top, low): q = math.sqrt(max(0, hole * hole - x * x)); rows.append((x, h, q, l))
        for y in (-0.090, -0.060):
            for up in (0, 1):
                vs = [(b.verts.new((x, y, MID + (h if up else -q))), b.verts.new((x, y, MID + (q if up else l)))) for x, h, q, l in rows]
                for a_, b_ in zip(vs, vs[1:]):
                    if (a_[0].co - a_[1].co).length > 1e-5 or (b_[0].co - b_[1].co).length > 1e-5: b.faces.new((a_[0], a_[1], b_[1], b_[0]))
        bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-6); me = bpy.data.meshes.new('bohle'); b.to_mesh(me); b.free(); add(me, wood, smooth=False)
    disc([(r - 0.030, -0.092), (r - 0.028, -0.097), (r + 0.002, -0.097), (r + 0.006, -0.092), (r + 0.006, -0.056), (r - 0.030, -0.056)], brass, (0, 0, MID), 128)
    disc([(0.118, -0.082), (0.118, -0.104), (0.124, -0.110), (0.160, -0.110), (0.166, -0.104), (0.166, -0.088)], brass, (0, 0, MID), 72); disc([(0.0001, -0.086), (0.120, -0.086)], plain((0.75, 0.52, 0.24), 0.06, 0, 0.55, 0, 1.0), (0, 0, MID), 72)
    for i in range(8): a = 2 * pi * i / 8; rivet((0.142 * math.cos(a), -0.110, MID + 0.142 * math.sin(a)), (0, -1, 0), brass, 0.008)
    for s in (-1, 1): box(-0.585, 0.14, -0.106, -0.090, MID + s * 0.300 - 0.020, MID + s * 0.300 + 0.020, iron, 0.004); [rivet((-0.46 + i * 0.13, -0.106, MID + s * 0.300), (0, -1, 0), iron, 0.008) for i in range(5)]; turned([(0.016, -0.045), (0.018, -0.040), (0.018, 0.040), (0.016, 0.045)], brass, (-0.592, -0.088, MID + s * 0.300), 'Z', 24)
    disc([(0.026, 0.0), (0.026, 0.010), (0.014, 0.016), (0.012, 0.046), (0.0001, 0.046)], brass, (0.395, -0.097, MID), 28); tube([(0.395, -0.139, MID), (0.395, -0.143, MID), (0.300, -0.150, MID + 0.004)], 0.010, brass, 0.01)
    bpy.context.view_layer.update(); half = Matrix.Translation((0, 0, MID)) @ Matrix.Rotation(pi, 4, 'Y') @ Matrix.Translation((0, 0, -MID))   # Scharnier nach rechts: So steht die offene Tür nie vor der nächsten
    for o in [o for o in bpy.data.objects if o not in old]: o.name = f'leaf{k}_' + o.name; o.matrix_world = half @ o.matrix_world

def hub():
    wood = stuff('wood_table_001', 0.9); wall = stuff('painted_plaster_wall', 1.2, (0.72, 0.69, 0.58, 1.9)); boards = stuff('lacquered_cherry_wood', 0.9); floor = stuff('dark_wooden_planks', 1.3); brass, iron, seal, cream = BRASS(), plain((0.055, 0.060, 0.062), 0.42, 0.6, 0, 0.5), BLACK(), CREAM(); steel = plain((0.36, 0.40, 0.37), 0.42, 0.1, 0, 0.55, 0.3); oak = stuff('wood_floor_worn', 0.9)
    out = DEEP / math.cos(pi / SIDES)
    # Boden: Bohlen, Sockel, ein runder Teppich mit Kante
    turned([(0.0001, 0.0), (out, 0.0)], floor, n=SIDES * 8, caps=False)
    rug = stuff('poly_wool_herringbone', 0.5, (0.36, 0.10, 0.05, 3.0), rough=0.95, sheen=0.5); edge = stuff('poly_wool_herringbone', 0.4, (0.55, 0.42, 0.22, 3.0), rough=0.95, sheen=0.5); turned([(0.0001, 0.011), (0.86, 0.011), ], rug, n=128, caps=False); turned([(0.86, 0.012), (0.94, 0.012), (0.952, 0.006), (0.954, 0.0)], edge, n=128, caps=False); turned([(0.70, 0.0118), (0.735, 0.0118)], edge, n=128, caps=False)
    for i in range(420): a = 2 * pi * i / 420 + 0.004 * math.sin(i * 7.3); r = 0.950; tube([(r * math.cos(a), r * math.sin(a), 0.005), ((r + 0.030) * math.cos(a + 0.006 * math.sin(i * 3.1)), (r + 0.030) * math.sin(a + 0.006 * math.sin(i * 3.1)), 0.0025)], 0.0016, edge, 0, 5)   # Fransen
    # Seiten
    for k in range(SIDES):
        def one():
            holed(wall); portal(steel, seal)
            for s in (-1, 1):   # unten Holzverkleidung neben dem Durchgang
                x0, x1 = sorted((s * 0.640, s * (HALF - 0.055))); box(x0, x1, -0.016, 0.0, 0.10, 0.62, boards, 0.004); box(x0, x1, -0.024, 0.0, 0.62, 0.645, wood, 0.005)
            box(-HALF, HALF, -0.030, 0.0, 0.0, 0.10, wood, 0.006); box(-HALF, HALF, -0.045, 0.0, HIGH - 0.10, HIGH, wood, 0.008); box(-HALF, HALF, -0.060, 0.0, HIGH - 0.125, HIGH - 0.10, brass, 0.003)
            disc([(0.056, -0.004), (0.060, -0.010), (0.056, -0.013), (0.0001, -0.013)], plain((0.74, 0.71, 0.62), 0.2, 0, 0, 0.4, 0.8), (0, 0, 1.70), 40); text(str(k) if k else '0', 0, 1.70, 0.068, plain((0.05, 0.12, 0.18), 0.3), -0.0145); [rivet((e * 0.045, -0.013, 1.70), (0, -1, 0), brass, 0.004) for e in (-1, 1)]
            pipe([(-HALF, -0.035, 2.03), (HALF, -0.035, 2.03)], 0.019, COPPER()); pipe([(-HALF, -0.030, 1.965), (HALF, -0.030, 1.965)], 0.012, cream)
            if k in (2, 4, 6): framed(('karte', 'zettel')[k == 4], -0.60, 1.72, 0.20, 0.15 if k != 4 else 0.26, wood, 0.014, 0.012)
            if k in (3, 5): framed('zettel', 0.60, 1.72, 0.14, 0.18, brass, 0.010, -0.015)
            if k in (1, 5): put('industrial_wall_lamp', 0.0 if False else -0.62, -0.10, 1.66, 0, 0.42)
            if k: leaf(k, oak, brass, iron)
        hang(side(k), one)
        a = pi + 2 * pi * (k + 0.5) / SIDES; c, s = math.cos(a), math.sin(a)   # Pfosten in der Ecke, darauf eine Lampe
        def post():
            turned([(0.066, 0.0), (0.070, 0.02), (0.070, 0.16), (0.058, 0.19), (0.052, 0.20), (0.052, HIGH - 0.22), (0.058, HIGH - 0.19), (0.072, HIGH - 0.13), (0.072, HIGH)], wood, (0, -0.045, 0), n=40, caps=False)
            for z in (0.21, HIGH - 0.24): turned([(0.053, z - 0.014), (0.057, z - 0.010), (0.057, z + 0.010), (0.053, z + 0.014)], brass, (0, -0.045, 0), n=40, caps=False)
        hang(Matrix.Rotation(a - pi / 2, 4, 'Z') @ Matrix.Translation((0, out, 0)), post)
        hang(Matrix.Rotation(a - pi / 2, 4, 'Z') @ Matrix.Translation((0, out - 0.095, 0)), lambda: cage_lamp(0, -0.012, 1.56, 7))
    # Decke: helle Bretter, sieben Balken, in der Mitte die Öffnung zum Garten
    hole = 0.56
    turned([(hole, HIGH), (out, HIGH)], cream, n=SIDES * 12, caps=False)
    for i in range(34): y = -1.75 + i * 0.106; w = math.sqrt(max(0, 1.80 ** 2 - y * y)); q = math.sqrt(max(0, hole * hole - y * y)); [box(x0, x1, y - 0.0015, y + 0.0015, HIGH - 0.0022, HIGH + 0.002, seal, 0) for x0, x1 in (((-w, -q), (q, w)) if q else ((-w, w),))]
    for k in range(SIDES): a = pi + 2 * pi * (k + 0.5) / SIDES; hang(Matrix.Rotation(a, 4, 'Z'), lambda: box(hole + 0.05, out - 0.02, -0.045, 0.045, HIGH - 0.105, HIGH, wood, 0.008))
    turned([(hole + 0.05, HIGH - 0.115), (hole + 0.085, HIGH - 0.115), (hole + 0.095, HIGH - 0.105), (hole + 0.095, HIGH)], wood, n=128, caps=False); turned([(hole - 0.002, HIGH + 0.02), (hole - 0.004, HIGH - 0.118), (hole + 0.004, HIGH - 0.128), (hole + 0.045, HIGH - 0.128), (hole + 0.052, HIGH - 0.118), (hole + 0.052, HIGH - 0.10)], brass, n=128, caps=False)
    turned([(hole, HIGH), (hole, HIGH + 0.55)], cream, n=128, caps=False); ring_rivets(hole - 0.001, HIGH + 0.10, 40, brass)
    turned([(hole, HIGH + 0.55), (hole - 0.02, HIGH + 0.56), (hole - 0.02, HIGH + 0.60), (hole + 0.6, HIGH + 0.60)], steel, n=128, caps=False)
    # Leiter: zwei Holme aus Messing, Tritte aus Holz, oben Griffbögen
    for y in (-0.19, 0.19): tube([(0.47, y, 0.0), (0.47, y, HIGH + 0.95), (0.62, y, HIGH + 1.02), (0.62, y, HIGH + 0.60)], 0.017, brass, 0.08); turned([(0.045, 0.012), (0.045, 0.020), (0.022, 0.034), (0.022, 0.05)], brass, (0.47, y, 0), n=28)
    for i in range(10): z = 0.30 + i * 0.262; box(0.425, 0.515, -0.178, 0.178, z - 0.014, z + 0.014, wood, 0.005); [box(0.430, 0.510, y_ - 0.004, y_ + 0.004, z + 0.012, z + 0.0165, brass, 0.001) for y_ in (-0.10, 0.0, 0.10)]
    # Aus dem Garten hängt Grün herunter, von dort kommt helles Licht
    for a, s, t in ((2.3, 0.95, 0.4), (3.9, 0.85, 2.0), (5.3, 0.9, 3.7), (0.9, 0.8, 1.0)): put('potted_plant_02', 0.60 * math.cos(a), 0.60 * math.sin(a), HIGH + 0.56, t, s)
    g = random.Random(5)
    vine, leaf_ = plain((0.075, 0.16, 0.035), 0.6), plain((0.075, 0.19, 0.045), 0.46, 0, 0, 0, 0.2)
    for a, long in ((1.9, 0.62), (2.5, 0.95), (2.75, 0.40), (3.6, 0.78), (4.3, 0.50), (5.0, 0.88), (5.6, 0.36)):
        p = [Vector(((hole - 0.03) * math.cos(a), (hole - 0.03) * math.sin(a), HIGH + 0.60))]
        for j in range(24): p.append(p[-1] + Vector((g.uniform(-0.007, 0.007) - 0.002 * math.cos(a), g.uniform(-0.007, 0.007) - 0.002 * math.sin(a), -long / 14 * (0.7 if j < 3 else 0.62))))
        tube([tuple(q) for q in p], 0.0028, vine, 0.01, 7)
        for j, q in enumerate(p[1:]):
            for _ in range(2):   # herzförmige Blätter
                w = g.uniform(0.020, 0.036) * (1 - 0.45 * j / 24); b = bmesh.new(); m = 9; rows = []
                for i in range(m + 1): t = i / m; half = w * (math.sin(pi * min(1, t * 1.02)) ** 0.7) * (1.15 - 0.75 * t); rows.append([b.verts.new((e * half, 2.3 * w * t, 0.22 * abs(e) * half - 0.55 * w * t * t)) for e in (-1, -0.5, 0, 0.5, 1)])
                for r0, r1 in zip(rows, rows[1:]): [b.faces.new((r0[i], r0[i + 1], r1[i + 1], r1[i])) for i in range(4)]
                bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5); me = bpy.data.meshes.new('blatt'); b.to_mesh(me); b.free(); o = add(me, leaf_); o.matrix_world = Matrix.Translation(q) @ Matrix.Rotation(g.uniform(0, 6.28), 4, 'Z') @ Matrix.Rotation(g.uniform(-0.9, 0.1), 4, 'X')
    a = bpy.data.lights.new('garten', 'AREA'); a.shape = 'DISK'; a.size = 0.95; a.energy = 150; a.color = (0.96, 1.0, 0.80); o = bpy.data.objects.new('garten', a); o.location = (0, 0, HIGH + 1.15); C.objects.link(o)
    lamp(-0.55, 0.0, HIGH - 0.35, 10, 0.12, (1.0, 0.72, 0.44)); lamp(0.8, 0.7, HIGH - 0.3, 6, 0.12, (1.0, 0.70, 0.42)); lamp(0.8, -0.7, HIGH - 0.3, 6, 0.12, (1.0, 0.70, 0.42))
    # Spuren der Leute: Jacken, Stiefel, Koffer, Pflanzen, das Logbuch auf dem Pult, eine Zeichnung der Drohne
    at = lambda k, r=1.55: (r * math.cos(pi + 2 * pi * (k + 0.5) / SIDES), r * math.sin(pi + 2 * pi * (k + 0.5) / SIDES))
    x, y = at(0, 1.46); put('potted_plant_02', x, y, 0.0, 0.8, 0.95); x, y = at(2, 1.44); put('vintage_suitcase', x, y, 0.0, 0.6, 0.62); x, y = at(4, 1.45); put('potted_plant_04', x, y, 0.0, 1.8, 1.5); x, y = at(6, 1.44); put('metal_tool_chest', x, y, 0.0, 2.6, 0.42)
    x, y = at(1, 1.42); put('wooden_stool_01', x, y, 0, 0.4, 0.95); put('vintage_oil_lamp', x, y, 0.42, 0.4, 0.55); x, y = at(5, 1.42); put('wooden_stool_01', x, y, 0, 1.4, 0.95); mug(x + 0.05, y - 0.03, 0.425, (0.16, 0.34, 0.36)); box(x - 0.13, x + 0.02, y - 0.09, y + 0.12, 0.425, 0.447, stuff('brown_leather', 0.3, (0.16, 0.05, 0.025, 2.0)), 0.003); box(x - 0.127, x + 0.018, y - 0.087, y + 0.117, 0.428, 0.444, cream, 0)
    hang(side(0), lambda: (framed('karte', -0.70, 1.62, 0.20, 0.15, wood, 0.014, 0.02), gauge(0.70, -0.02, 1.66, 0.062, 0.8), gauge(0.70, -0.02, 1.50, 0.050, -0.4)))

if __name__ == '__main__' and 'backen' not in A:
    clean(); hub(); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.max_bounces = 6; sc.cycles.sample_clamp_indirect = 4; sc.render.threads_mode = 'FIXED'; sc.render.threads = 6; sc.view_settings.view_transform = 'AgX'; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0.0; cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); C.objects.link(cam); sc.camera = cam; cam.data.lens_unit = 'FOV'; cam.data.angle = 1.40
    sc.render.resolution_x, sc.render.resolution_y = WIDE, int(WIDE * 9 / 16); sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True; sc.render.image_settings.file_format = 'JPEG'
    for i, (eye, aim) in enumerate((((-1.35, 0.0, 1.42), (0.6, 0.0, 1.15)), ((-0.35, -0.25, 1.42), (0.25, 0.35, 2.7)), ((0.3, -0.6, 1.42), (-1.2, 0.9, 0.9)))):
        cam.location = eye; cam.rotation_euler = (Vector(aim) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{OUT}/hub{i}.jpg'; bpy.ops.render.render(write_still=True)
