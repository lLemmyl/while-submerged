"""Das Innere der Meridian für den Umzug: Schleuse mit Leiter und Luke, Gang mit runden Schotts, Schalttafel mit dem Hauptschalter.
Vorschau: blender -b --factory-startup -P boarding.py -- MOEBEL STOFFE ZIEL ANSICHT[,ANSICHT] [PROBEN] [BREITE]
Maße in Metern, z nach oben. Die Schleuse steht im Nullpunkt, der Gang läuft nach +x. Bausteine aus rooms.py."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); exec(compile(open(f'{HERE}/rooms.py', encoding='utf8').read().split('def engine():')[0], 'rooms.py', 'exec'), globals())

R, NECK, TOP = 0.74, 0.40, 3.06      # Halbmesser der Schleuse, des Halses und wo die Luke sitzt
AXIS, PIPE = 0.86, 1.02              # Höhe der Mitte und Halbmesser des Gangs
LONG = (0.98, 4.90)                  # von wo bis wo der Gang reicht
DOOR = 0.54                          # Halbmesser der runden Schotts, wie die Fensterwand der Zimmer
YELLOW = lambda: plain((0.62, 0.36, 0.05), 0.42, 0, 0, 0.6, 0.2); RED = lambda: plain((0.48, 0.035, 0.022), 0.38, 0, 0, 0.45, 0.4); BLACK = lambda: plain((0.022, 0.023, 0.025), 0.55, 0, 0, 0.3)
HULL = lambda: stuff('blue_metal_plate', 1.5, (0.40, 0.46, 0.40, 5.2), mix=0.9); RUST = lambda: stuff('rusty_painted_metal', 0.9, (0.42, 0.46, 0.42, 2.2), mix=0.55); RIB = lambda: stuff('green_metal_rust', 0.8, (0.32, 0.42, 0.37, 3.6), mix=0.7); FLOOR = lambda: stuff('metal_plate', 0.6, (0.26, 0.26, 0.25, 2.4), metal=0.6)

def hang(M, make):
    """Baut etwas an einer Wand (x an ihr entlang, y = 0 die Wand, davor ist y negativ) und stellt es mit M an seinen Platz"""
    old = set(bpy.data.objects); make(); bpy.context.view_layer.update()
    for o in [o for o in bpy.data.objects if o not in old]: o.matrix_world = M @ o.matrix_world
def round_wall(angle, r=R, z=0.0): return Matrix.Rotation(angle, 4, 'Z') @ Matrix.Translation((0, r, z))   # angle 0: Wand bei +y
def side_wall(x, s): return Matrix.Translation((x, s * math.sqrt(PIPE ** 2 - 0.09), 0)) @ Matrix.Rotation(0 if s > 0 else pi, 4, 'Z')   # die Seitenwand des Gangs, etwas über der Mitte

def rivet(p, way, mat, r=0.0085):
    o = turned([(0.0001, r * 0.72), (r * 0.45, r * 0.64), (r * 0.82, r * 0.36), (r, 0.0)], mat, p, 'Z', 12, False); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector(way)); return o
def ring_rivets(r, z, n, mat, inward=True, off=0.0):
    for i in range(n): a = 2 * pi * (i + off) / n; c, s = math.cos(a), math.sin(a); rivet((r * c, r * s, z), (-c, -s, 0) if inward else (c, s, 0), mat)
def bolt(p, way, r=0.013):
    o = turned([(0.0001, r * 0.95), (r * 0.80, r * 0.95), (r, r * 0.75), (r, 0.0)], STEEL(), p, 'Z', 6, False); w = turned([(r * 1.5, 0), (r * 1.5, r * 0.22), (r, r * 0.25)], STEEL(), p, 'Z', 24, False)
    for q in (o, w): q.rotation_mode = 'QUATERNION'; q.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector(way))
def gate_valve(x, z, r, deep=0.12, mat=None):
    """Handrad auf einem Ventil in einer senkrechten Leitung, die deep vor der Wand läuft"""
    turned([(0.030, -0.07), (0.046, -0.07), (0.046, -0.055), (0.036, -0.045), (0.050, 0), (0.036, 0.045), (0.046, 0.055), (0.046, 0.07), (0.030, 0.07)], BRASS(), (x, -deep, z), 'Z', 32)
    turned([(0.032, 0.0), (0.032, 0.05), (0.040, 0.055), (0.040, 0.066), (0.012, 0.072), (0.010, 0.13)], BRASS(), (x, -deep, z), 'Y', 24); wheel(x, -deep - 0.115, z, r, mat or RED(), 5, 0.009)
def text(what, x, z, size, mat, y=-0.002, font=None, bend=0):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = what; cu.size = size; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = 0.0006; cu.space_character = 1.12; o = bpy.data.objects.new('t', cu); C.objects.link(o); cu.materials.append(mat); o.location = (x, y, z); o.rotation_euler = (pi / 2, 0, 0)
    if bend:   # an einer runden Wand muss die Schrift mit ihr gehen, sonst steckt sie an beiden Enden darin
        bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); p = bpy.data.objects.new('t', me); C.objects.link(p); p.location = (x, y, z); p.rotation_euler = (pi / 2, 0, 0)
        for v in me.vertices: v.co.z += bend - math.sqrt(bend * bend - v.co.x ** 2)
        return p
    return o
def sign(what, x, z, w, h, size, back=None, ink=None):
    box(x - w / 2, x + w / 2, -0.010, -0.002, z - h / 2, z + h / 2, back or plain((0.70, 0.66, 0.54), 0.25, 0, 0, 0.55, 0.6), 0.004); text(what, x, z, size, ink or BLACK(), -0.0105)
    for sx in (-1, 1): rivet((x + sx * (w / 2 - 0.014), -0.010, z), (0, -1, 0), BRASS(), 0.005)
def cable(points, r=0.007, mat=None, clip=0.35):
    tube(points, r, mat or BLACK(), r * 6)

def dogs(r, n, z=0.0, start=0.0, mat=None):
    """Knebel rund um eine Tür, in der x-z-Ebene, der Raum liegt bei -y"""
    for i in range(n):
        a = start + 2 * pi * i / n; c, s = math.cos(a), math.sin(a); old = set(bpy.data.objects)
        box(-0.018, 0.018, -0.050, -0.022, -0.055, 0.045, mat or RIB(), 0.006); turned([(0.0001, -0.02), (0.017, -0.02), (0.017, 0.012), (0.010, 0.018)], STEEL(), (0, -0.040, 0.0), 'Y', 20)
        bpy.context.view_layer.update(); M = Matrix.Translation((r * c, 0, z + r * s)) @ Matrix.Rotation(-a - pi / 2, 4, 'Y')
        for o in [o for o in bpy.data.objects if o not in old]: o.matrix_world = M @ o.matrix_world

def bulkhead(x, r=DOOR, zc=AXIS + 0.06, thick=0.05, out=PIPE + 0.03):
    """Schott mit rundem Durchgang quer durch den Gang: Platte, doppelter Rahmen, Nieten, Gummi"""
    n = 96; b = bmesh.new(); rows = []
    for i in range(n):   # von der runden Öffnung nach außen bis zum Rohr, der Boden schneidet unten ab
        a = 2 * pi * i / n; c, s = math.cos(a), math.sin(a); rows.append([(r * c, zc + r * s), (out * c, max(-0.02, AXIS + out * s))])
    for y in (x - thick / 2, x + thick / 2):
        g = [[b.verts.new((y, p[0] + (q[0] - p[0]) * k / 6, p[1] + (q[1] - p[1]) * k / 6)) for k in range(7)] for p, q in rows]
        for i in range(n):
            for k in range(6): b.faces.new((g[i][k], g[(i + 1) % n][k], g[(i + 1) % n][k + 1], g[i][k + 1]))
    bmesh.ops.recalc_face_normals(b, faces=b.faces); me = bpy.data.meshes.new('schott'); b.to_mesh(me); b.free(); add(me, HULL())
    t = thick / 2; turned([(r - 0.004, -t - 0.050), (r + 0.004, -t - 0.056), (r + 0.030, -t - 0.056), (r + 0.036, -t - 0.050), (r + 0.036, -t - 0.012), (r + 0.085, -t - 0.012), (r + 0.085, -t), ], RIB(), (x, 0, zc), 'X', 112, False)
    turned([(r + 0.085, t), (r + 0.085, t + 0.012), (r + 0.036, t + 0.012), (r + 0.036, t + 0.050), (r + 0.030, t + 0.056), (r + 0.004, t + 0.056), (r - 0.004, t + 0.050)], RIB(), (x, 0, zc), 'X', 112, False); turned([(r - 0.004, -t - 0.050), (r - 0.004, t + 0.050)], RIB(), (x, 0, zc), 'X', 112, False)
    turned([(r + 0.010, -t - 0.056), (r + 0.012, -t - 0.066), (r + 0.024, -t - 0.066), (r + 0.026, -t - 0.056)], BLACK(), (x, 0, zc), 'X', 112, False)
    for i in range(44):
        a = 2 * pi * i / 44; c, s = math.cos(a), math.sin(a)
        for e in (-1, 1): rivet((x + e * (t + 0.012), (r + 0.062) * c, zc + (r + 0.062) * s), (e, 0, 0), RIB())

def treads(x0, x1, y0, y1, z, mat):
    """Gitterrost"""
    n = round((y1 - y0) / 0.034); [box(x0, x1, y0 + i * (y1 - y0) / n - 0.0022, y0 + i * (y1 - y0) / n + 0.0022, z - 0.028, z, mat, 0) for i in range(n + 1)]; m = round((x1 - x0) / 0.11)
    for i in range(m + 1): box(x0 + i * (x1 - x0) / m - 0.004, x0 + i * (x1 - x0) / m + 0.004, y0, y1, z - 0.024, z - 0.002, mat, 0)

STATION = False   # dieselbe Schleuse, aber neu, hell und an der Seite betreten: das Dock der Station (Issue 309)
def lock():
    """Die Schleuse. Oben der Hals mit dem Rand der Luke, unten der runde Raum, bei +x das Schott zum Gang"""
    hull, rib = HULL(), RIB()
    n, k = 144, 40; b = bmesh.new(); g = []   # die Wand, mit einem Loch für das Schott
    for j in range(k + 1): z = -0.10 + 2.12 * j / k; g.append([b.verts.new((R * math.cos(2 * pi * i / n), R * math.sin(2 * pi * i / n), z)) for i in range(n)])
    for j in range(k):
        for i in range(n):
            a = 2 * pi * (i + 0.5) / n; y, z = R * math.sin(a), -0.10 + 2.12 * (j + 0.5) / k
            if math.cos(a) > 0 and y * y + (z - 0.92) ** 2 < 0.60 ** 2: continue
            b.faces.new((g[j][i], g[j][(i + 1) % n], g[j + 1][(i + 1) % n], g[j + 1][i]))
    for v in b.verts:   # der Rand des Lochs wird rund
        if v.co.x > 0.2 and v.is_boundary and -0.05 < v.co.z < 2.0: d = Vector((v.co.y, v.co.z - 0.92)); d = d.normalized() * 0.604; v.co = (math.sqrt(R * R - d.x * d.x), d.x, 0.92 + d.y)
    arch = turned([(0.612, 0.0), (0.612, 0.40)], hull, (0.40, 0, 0.92), 'X', 144, False)   # der Durchgang fängt genau dort an, wo die runde Wand aufhört, mit einer Schweißnaht rundherum
    for v in arch.data.vertices:
        if v.co.z < 0.2: v.co.z = math.sqrt(R * R - v.co.y ** 2) - 0.402
    tube([(math.sqrt(R * R - (0.609 * math.cos(q)) ** 2) - 0.002, 0.609 * math.cos(q), 0.92 + 0.609 * math.sin(q)) for q in (2 * pi * i / 144 for i in range(145))], 0.0075, rib, 0, 10)
    turned([(0.606, 0), (0.622, 0), (0.622, 0.012), (0.606, 0.012)], rib, (0.735, 0, 0.92), 'X', 144, False)
    me = bpy.data.meshes.new('wand'); b.to_mesh(me); b.free(); add(me, hull)
    if STATION:   # oben eine flache Kappe mit Lampe statt des Halses
        turned([(R, 2.02), (R - 0.02, 2.09), (R - 0.07, 2.155), (R - 0.15, 2.20), (0.30, 2.262), (0.0001, 2.285)], hull, n=144, caps=False); ring_rivets(R - 0.075, 2.150, 48, rib); turned([(0.150, 2.283), (0.150, 2.262), (0.140, 2.254), (0.0001, 2.254)], rib, n=96, caps=False)
        for i in range(6): a = 2 * pi * i / 6 + 0.26; o = box(0.14, R - 0.10, -0.006, 0.006, 0, 0.045, rib, 0.002); o.matrix_world = Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, 0, 2.225)) @ Matrix.Rotation(0.085, 4, 'Y') @ Matrix.Translation(o.location)
        hang(Matrix.Translation((0, 0, 2.245)) @ Matrix.Rotation(pi / 2, 4, 'X'), lambda: cage_lamp(0, 0, 0, 14)); lamp(0, 0, 2.06, 55, 0.05, (1.0, 0.80, 0.58)); None
    else:
        turned([(R, 2.02), (R - 0.02, 2.09), (R - 0.07, 2.155), (R - 0.15, 2.20), (NECK + 0.05, 2.225), (NECK, 2.26), (NECK, 2.60), (NECK - 0.004, 2.60), (NECK - 0.004, 2.63), (NECK, 2.63), (NECK, TOP)], hull, n=144, caps=False)
        turned([(NECK, TOP - 0.035), (0.335, TOP - 0.035), (0.330, TOP - 0.030), (0.330, TOP + 0.050), (0.338, TOP + 0.058), (0.372, TOP + 0.058), (0.380, TOP + 0.050), (0.380, TOP + 0.01), (0.46, TOP + 0.01), (0.46, TOP - 0.02)], rib, n=144, caps=False); turned([(0.346, TOP + 0.058), (0.348, TOP + 0.066), (0.364, TOP + 0.066), (0.366, TOP + 0.058)], BLACK(), n=144, caps=False)
        ring_rivets(NECK - 0.001, TOP - 0.075, 36, rib); ring_rivets(NECK - 0.001, 2.30, 36, rib); ring_rivets(NECK - 0.005, 2.615, 36, rib)
    for z in (0.42, 1.50, 1.98):   # Ringspanten
        turned([(R, z - 0.004), (R - 0.050, z - 0.004), (R - 0.050, z - 0.030), (R - 0.058, z - 0.030), (R - 0.058, z + 0.030), (R - 0.050, z + 0.030), (R - 0.050, z + 0.004), (R, z + 0.004)], rib, n=144, caps=False) if z != 0.42 else None
        for i in range(64):
            a = 2 * pi * i / 64
            if z != 0.42: [rivet(((R - 0.058) * math.cos(a), (R - 0.058) * math.sin(a), z + e), (-math.cos(a), -math.sin(a), 0), rib, 0.006) for e in (-0.018, 0.018)]
    for a in (0.95, 2.1, 2.95, 3.60, 5.82):   # senkrechte Laschen, wo zwei Bleche zusammenstoßen
        hang(round_wall(a), lambda: (box(-0.045, 0.045, -0.007, 0.004, 0.0, 2.03, hull, 0.003), [rivet((s * 0.028, -0.007, 0.05 + i * 0.075), (0, -1, 0), rib, 0.007) for s in (-1, 1) for i in range(27)]))
    # Boden: Gitterrost, darunter der Sumpf mit altem Wasserrand
    turned([(0.0001, -0.10), (R, -0.10)], RUST(), caps=False); turned([(R, -0.03), (R - 0.05, -0.03), (R - 0.05, 0.0), (R, 0.0)], rib, n=144, caps=False)
    for i in range(41):
        y = -0.68 + i * 0.034; w = math.sqrt(max(0, (R - 0.045) ** 2 - y * y)); box(-w, w, y - 0.0022, y + 0.0022, -0.028, 0, rib, 0) if w > 0.02 else None
    for i in range(13): x = -0.66 + i * 0.11; w = math.sqrt(max(0, (R - 0.045) ** 2 - x * x)); box(x - 0.004, x + 0.004, -w, w, -0.024, -0.002, rib, 0)
    # Leiter bei +y, sie geht in einem Zug bis unter die Luke
    y = NECK - 0.105; iron = stuff('rusty_painted_metal', 0.5, (0.52, 0.30, 0.06, 2.0), mix=0.6)
    if not STATION:
        for x in (-0.17, 0.17): tube([(x, y, 0.0), (x, y, TOP - 0.10)], 0.017, iron, 0); [tube([(x, y, z), (x, yb, z)], 0.011, iron, 0) for z, yb in ((0.30, 0.71), (1.05, 0.71), (1.80, 0.71), (2.45, 0.36), (2.90, 0.36))]
        for i in range(11): z = 0.24 + i * 0.262; tube([(-0.17, y, z), (0.17, y, z)], 0.0135, iron, 0); [turned([(0.017, -0.016), (0.023, -0.010), (0.023, 0.010), (0.017, 0.016)], iron, (x, y, z), 'X', 20) for x in (-0.150, 0.150)]
    # Rohre, Ventile und Druckmesser an der Wand gegenüber dem Schott (bei -x)
    def pumps():
        for x, r, m, top in ((-0.24, 0.036, COPPER(), 1.93), (-0.12, 0.026, COPPER(), 1.93), (0.02, 0.030, CREAM(), 1.93), (0.15, 0.022, STEEL(), 1.93)):
            pipe([(x, -0.11, 0.0), (x, -0.11, top)], r, m); [(box(x - r - 0.022, x + r + 0.022, -0.116, 0.02, z, z + 0.020, rib, 0.003)) for z in (0.62, 1.36)]
        gate_valve(-0.24, 0.98, 0.095); gate_valve(0.02, 0.80, 0.075, mat=plain((0.05, 0.16, 0.24), 0.4, 0, 0, 0.5, 0.4)); gate_valve(0.15, 1.12, 0.055, mat=YELLOW())
        box(-0.34, 0.24, -0.150, -0.135, 1.40, 1.84, plain((0.10, 0.12, 0.12), 0.5, 0.2, 0, 0.5), 0.008); [bolt((x, -0.150, z), (0, -1, 0), 0.008) for x in (-0.32, 0.22) for z in (1.42, 1.82)]
        gauge(-0.20, -0.152, 1.70, 0.092, 1.9); gauge(0.07, -0.152, 1.70, 0.092, -2.2); gauge(-0.20, -0.152, 1.50, 0.056, -1.4); gauge(-0.05, -0.152, 1.50, 0.056, 0.4)
        sign('LOCK', 0.13, 1.50, 0.12, 0.045, 0.034)
    hang(round_wall(pi / 2), pumps)
    # Rechts neben dem Schott: Hebel für die Pumpe, Schaltkasten, Kabel. Links: Haken mit Seil, Weste
    def lever():
        put('power_box_01', 0.0, -0.17, 1.62, 0, 0.62); cable([(0.0, -0.10, 1.76), (0.0, -0.07, 2.02), (0.12, -0.10, 2.06)], 0.010); cable([(-0.05, -0.10, 1.46), (-0.05, -0.05, 1.20), (-0.06, -0.05, 0.86)], 0.009)
        box(-0.13, 0.05, -0.05, 0.0, 0.62, 0.90, plain((0.16, 0.18, 0.18), 0.45, 0.2, 0, 0.5, 0.2), 0.01); text('PUMP', -0.04, 0.865, 0.030, CREAM(), -0.0505); box(-0.055, -0.025, -0.054, -0.048, 0.66, 0.84, BLACK(), 0.002)
    hang(round_wall(-pi / 2 - 0.98), lever)
    def rope():
        turned([(0.012, 0), (0.012, 0.09), (0.020, 0.10), (0.020, 0.115), (0.004, 0.12)], BRASS(), (0, 0, 1.38), 'Y', 20); jute = stuff('poly_wool_herringbone', 0.12, (0.42, 0.33, 0.20, 2.4), rough=0.95); random.seed(4)
        for i in range(9):   # aufgeschossenes Tau
            w, h, d = 0.115 + random.uniform(-0.018, 0.018), 0.27 + random.uniform(-0.03, 0.03), 0.045 + (i % 4) * 0.019; tube([(w * math.sin(t) * (1 - 0.25 * math.cos(t)), -d - 0.006 * math.sin(3 * t + i), 1.40 - h * (1 - math.cos(t)) ) for t in [2 * pi * j / 40 for j in range(41)]], 0.0095, jute, 0.0)
        for j in range(5): tube([(0.05 * math.cos(t) + 0.0, -0.075 - 0.055 * math.sin(t), 1.24 - 0.021 * j) for t in [2 * pi * q / 24 for q in range(25)]], 0.0095, jute, 0.0)
    hang(round_wall(0.62), rope)
    hang(round_wall(-pi / 2 + 1.24), lambda: put('life_jacket', 0, -0.13, 1.22, 0.05, 0.62)); hang(round_wall(pi / 2 + 0.80), lambda: put('old_gas_mask', 0.0, -0.12, 1.30, 0.1, 0.9))
    hang(round_wall(-pi / 2), lambda: (text('DOCK' if STATION else 'MERIDIAN', 0, 1.72, 0.085, plain((0.66, 0.60, 0.46), 0.6, 0, 0, 0.9), -0.001, bend=R)))
    put('medical_box', -0.30, -0.42, 0.0, 0.9, 0.62); None if STATION else put('industrial_pipe_lamp', 0.30, 0.52, 0.0, 2.4, 0.8)
    for a, z in ((0.22, 2.10),): pass
    hang(round_wall(-pi / 2 + 0.42, R, 0.0), lambda: cage_lamp(0, -0.02, 1.80, 20 if STATION else 9))
    bulkhead(0.80)

def station(make):
    """Baut ein Teil in den Farben der Station: heller Lack, Mennige, wenig Rost"""
    def made():
        global STATION, HULL, RIB, RUST
        keep = HULL, RIB, RUST; STATION = True; HULL = lambda: stuff('blue_metal_plate', 1.5, (0.86, 0.83, 0.71, 9.5), mix=0.96); RIB = lambda: stuff('green_metal_rust', 0.8, (0.70, 0.27, 0.07, 5.0), mix=0.90); RUST = lambda: stuff('metal_plate', 0.7, (0.34, 0.35, 0.33, 2.4), metal=0.4)
        try: make()
        finally: STATION = False; HULL, RIB, RUST = keep
    return made
def sealight(strength=1.0):
    """Was durch ein Bullauge im Stollen zu sehen ist: ein Bild aus dem Spiel, das leuchtet"""
    m = bpy.data.materials.new('meer'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = next(x for x in n if x.type == 'BSDF_PRINCIPLED'); t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{STUFF}/meer.jpg', check_existing=True); l.new(t.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = strength; b.inputs['Base Color'].default_value = (0.01, 0.02, 0.02, 1); b.inputs['Roughness'].default_value = 0.08; return m
def porthole(r=0.20, part=0.0, glass=True):
    """Rundes Fenster in der Wand (x an der Wand entlang, y = 0 die Wand, davor negativ)"""
    turned([(r, -0.06), (r, 0.030), (r + 0.006, 0.038), (r + 0.040, 0.038), (r + 0.048, 0.030), (r + 0.048, -0.02)], BRASS(), (0, 0, 0), 'Y', 80, False); turned([(r - 0.012, -0.018), (r - 0.010, -0.004), (r + 0.002, -0.002)], BLACK(), (0, 0, 0), 'Y', 80, False)
    for i in range(10): a = 2 * pi * (i + 0.5) / 10; bolt((math.cos(a) * (r + 0.023), -0.038, math.sin(a) * (r + 0.023)), (0, -1, 0), 0.009)
    if not glass: return
    b = bmesh.new(); n = 64; mid = b.verts.new((0, 0.020, 0)); edge = [b.verts.new((r * math.cos(2 * pi * i / n), 0.020, r * math.sin(2 * pi * i / n))) for i in range(n)]; uv = b.loops.layers.uv.new('UVMap')
    for i in range(n):
        f = b.faces.new((mid, edge[(i + 1) % n], edge[i]))
        for q in f.loops: q[uv].uv = (0.25 + part + 0.22 * q.vert.co.x / r, 0.5 + 0.39 * q.vert.co.z / r)
    me = bpy.data.meshes.new('glas'); b.to_mesh(me); b.free(); add(me, sealight())
def gangway():
    """Der kurze Stollen vom Dock zum Mittelraum: hell, zwei Bullaugen, Gitterrost, oben Rohre. Hier hinein schwenkt die runde Tür"""
    x0, x1 = 0.83, 2.40; hull, rib = HULL(), RIB(); half = math.sqrt(PIPE ** 2 - AXIS ** 2) + 0.12; turned([(PIPE, 0.0), (PIPE, x1 - x0)], hull, (x0, 0, AXIS), 'X', 144, False)
    for x in (1.02, 1.62, 2.22):
        turned([(PIPE, -0.004), (PIPE - 0.045, -0.004), (PIPE - 0.045, -0.026), (PIPE - 0.052, -0.026), (PIPE - 0.052, 0.026), (PIPE - 0.045, 0.026), (PIPE - 0.045, 0.004), (PIPE, 0.004)], rib, (x, 0, AXIS), 'X', 144, False)
        for i in range(72):
            t = 2 * pi * i / 72; c, s = math.cos(t), math.sin(t)
            if AXIS + s > 0.02: [rivet((x + e, (PIPE - 0.052) * c, AXIS + (PIPE - 0.052) * s), (0, -c, -s), rib, 0.006) for e in (-0.016, 0.016)]
    treads(x0 + 0.04, x1, -half + 0.10, half - 0.10, 0.0, RIB() if False else STEEL()); turned([(PIPE - 0.10, 0.0), (PIPE - 0.10, x1 - x0)], plain((0.03, 0.035, 0.035), 0.7), (x0, 0, AXIS - 0.04), 'X', 96, False) if False else None
    for s in (-1, 1): box(x0, x1, s * (half - 0.05) - 0.012, s * (half - 0.05) + 0.012, -0.03, 0.06, STEEL(), 0.004)
    for s, part in ((1, 0.0), (-1, 0.5)): hang(Matrix.Translation((1.92, s * (PIPE - 0.035), 1.16)) @ Matrix.Rotation(0 if s > 0 else pi, 4, 'Z') @ Matrix.Rotation(-0.28, 4, 'X'), lambda: porthole(0.19, part))
    pipe([(x0, 0.38, AXIS + 0.87), (x1, 0.38, AXIS + 0.87)], 0.030, COPPER()); pipe([(x0, 0.49, AXIS + 0.81), (x1, 0.49, AXIS + 0.81)], 0.020, CREAM()); random.seed(5)
    for i in range(5): tube([(x0 + j * 0.23, -0.36 + i * 0.019, AXIS + 0.905 - 0.005 * i - (0.010 * math.sin(j * 2.1 + i) if j % 2 else 0)) for j in range(8)], 0.0075, (BLACK(), CREAM(), BLACK(), RED(), BLACK())[i], 0.05, 10)
    for x, s, a in ((1.32, -1, 0.35),): hang(Matrix.Translation((x, s * 0.965, 1.34)) @ Matrix.Rotation(pi, 4, 'Z'), lambda: (box(-0.16, 0.16, 0.0, 0.02, 0.10, 0.14, stuff('wood_floor_worn', 0.6), 0.004), [tube([(q, 0.0, 0.12), (q, -0.05, 0.115), (q, -0.055, 0.15)], 0.007, BRASS(), 0.01) for q in (-0.10, 0.10)]))
    hang(Matrix.Translation((1.62, 0, AXIS + PIPE - 0.055)) @ Matrix.Rotation(pi / 2, 4, 'X'), lambda: cage_lamp(0, 0, 0, 10)); lamp(1.62, 0, AXIS + PIPE - 0.24, 30, 0.05, (1.0, 0.80, 0.58)); bulkhead(2.38)
dock = station(lambda: (lock(), gangway()))

def lid():
    """Der Deckel von unten gesehen, Mitte im Nullpunkt, geschlossen liegt z = 0 auf dem Gummi"""
    rib = RIB(); turned([(0.0001, 0.105), (0.12, 0.100), (0.24, 0.078), (0.33, 0.040), (0.385, 0.018), (0.392, 0.0), (0.338, 0.0), (0.330, 0.006), (0.31, 0.020), (0.24, 0.050), (0.12, 0.070), (0.0001, 0.075)], stuff('green_metal_rust', 0.55, (0.46, 0.46, 0.37, 3.6), mix=0.75), n=144, caps=False)
    turned([(0.305, 0.018), (0.300, -0.002), (0.318, -0.002), (0.322, 0.014)], BRASS(), n=144, caps=False)
    for i in range(8):
        a = 2 * pi * i / 8 + 0.2; c, s = math.cos(a), math.sin(a); o = box(0.07, 0.31, -0.005, 0.005, 0.000, 0.055, rib, 0.002); o.matrix_world = Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation(o.location); [rivet(((0.12 + j * 0.055) * c - 0.03 * s * e, (0.12 + j * 0.055) * s + 0.03 * c * e, 0.066 - j * 0.013), (0, 0, -1), rib, 0.007) for j in range(4) for e in (-1, 1)]
    turned([(0.058, 0.070), (0.058, -0.012), (0.050, -0.020), (0.030, -0.022), (0.030, 0.03)], BRASS(), n=64, caps=False); box(-0.06, 0.06, 0.34, 0.47, -0.012, 0.028, rib, 0.01); turned([(0.0001, -0.12), (0.016, -0.12), (0.016, 0.12), (0.0001, 0.12)], STEEL(), (0, 0.445, -0.004), 'X', 24)
def bars():
    """Sechs Riegel des Deckels, ausgefahren. Im Spiel schieben sie sich nach außen, sobald das Rad gedreht wird"""
    for i in range(6): a = 2 * pi * i / 6 + 0.2 + pi / 8; o = box(0.035, 0.352, -0.013, 0.013, -0.012, 0.010, STEEL(), 0.004); o.matrix_world = Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation(o.location)
def spin():
    """Handrad des Deckels, hängt unter der Nabe"""
    old = set(bpy.data.objects); wheel(0, 0, 0, 0.165, RED(), 5, 0.013); turned([(0.0001, -0.020), (0.022, -0.020), (0.026, 0.0), (0.022, 0.09)], BRASS(), (0, 0, 0), 'Y', 32); bpy.context.view_layer.update()
    for o in [o for o in bpy.data.objects if o not in old]: o.matrix_world = Matrix.Rotation(pi / 2, 4, 'X') @ o.matrix_world
def pull():
    """Hebel der Pumpe, Drehpunkt im Nullpunkt, zeigt nach oben"""
    tube([(0, 0, 0), (0, -0.05, 0.02), (0, -0.075, 0.16)], 0.0085, STEEL(), 0.03); turned([(0.0001, 0.0), (0.015, 0.006), (0.018, 0.03), (0.018, 0.075), (0.012, 0.092), (0.0001, 0.096)], BLACK(), (0, -0.075, 0.150), 'Z', 28)
def flap():
    """Die runde Tür des Schotts: Scharnier bei y = -0.60 (links), geschlossen in der Ebene x = 0"""
    r = DOOR + 0.022; turned([(0.0001, 0.028), (r - 0.05, 0.028), (r - 0.02, 0.022), (r, 0.004), (r, -0.004), (r - 0.02, -0.010), (r - 0.06, -0.006), (0.0001, 0.004)], HULL(), axis='X', n=128, caps=False)
    for i in range(6): a = 2 * pi * i / 6; o = box(0.07, r - 0.03, -0.006, 0.006, 0.0, 0.05, RIB(), 0.002); o.matrix_world = Matrix.Rotation(a, 4, 'X') @ Matrix.Rotation(pi / 2, 4, 'Z') @ Matrix.Rotation(pi / 2, 4, 'X') @ Matrix.Translation(o.location)
    old = set(bpy.data.objects); wheel(0, -0.095, 0, 0.13, RED(), 5, 0.011); turned([(0.0001, 0.1), (0.020, 0.1), (0.024, 0.08), (0.024, 0.0)], BRASS(), (0, 0, 0), 'Y', 28); bpy.context.view_layer.update()
    for o in [o for o in bpy.data.objects if o not in old]: o.matrix_world = Matrix.Rotation(pi / 2, 4, 'Z') @ o.matrix_world

def corridor():
    """Der Gang vom Schott der Schleuse bis zur Brücke, links und rechts geschlossene Türen, am Ende die Schalttafel"""
    x0, x1 = LONG; hull, rib = HULL(), RIB(); wood = stuff('wood_floor_worn', 0.9, (0.40, 0.26, 0.15, 2.8)); panel = stuff('dark_wooden_planks', 0.9)
    turned([(PIPE, 0.0), (PIPE, 1.28), (PIPE - 0.004, 1.28), (PIPE - 0.004, 1.32), (PIPE, 1.32), (PIPE, 2.6), (PIPE - 0.004, 2.6), (PIPE - 0.004, 2.64), (PIPE, 2.64), (PIPE, x1 - x0)], hull, (x0, 0, AXIS), 'X', 144, False)
    half = math.sqrt(PIPE ** 2 - AXIS ** 2) + 0.12
    for i in range(9): y = -half + i * (2 * half / 9); box(x0, x1, y + 0.0015, y + 2 * half / 9 - 0.0015, -0.03, 0.0, wood, 0.003)
    for x in (1.42, 2.06, 2.70, 3.34, 3.98):   # Spanten
        for a, bb in ((PIPE, PIPE - 0.055),):
            turned([(a, -0.004), (bb, -0.004), (bb, -0.028), (bb - 0.007, -0.028), (bb - 0.007, 0.028), (bb, 0.028), (bb, 0.004), (a, 0.004)], rib, (x, 0, AXIS), 'X', 144, False)
            for i in range(80):
                t = 2 * pi * i / 80; c, s = math.cos(t), math.sin(t)
                if AXIS + bb * s > 0.0: [rivet((x + e, (bb - 0.007) * c, AXIS + (bb - 0.007) * s), (0, -c, -s), rib, 0.006) for e in (-0.017, 0.017)]
    # Hüfthohe Täfelung und Handlauf
    for s in (-1, 1):
        y = 0.82
        for i in range(26):
            x = x0 + 0.05 + i * 0.140
            if x + 0.137 > 4.70: break
            box(x, x + 0.137, min(s * y, s * (y + 0.014)), max(s * y, s * (y + 0.014)), 0.10, 0.82, panel, 0.004)
        box(x0, 4.70, min(s * (y - 0.022), s * (y + 0.05)), max(s * (y - 0.022), s * (y + 0.05)), 0.82, 0.846, wood, 0.006); box(x0, 4.70, min(s * (y - 0.016), s * (y + 0.014)), max(s * (y - 0.016), s * (y + 0.014)), 0.0, 0.115, wood, 0.005)
        tube([(x0 + 0.06, s * (y - 0.060), 0.93), (4.66, s * (y - 0.060), 0.93)], 0.014, BRASS(), 0); [tube([(x, s * (y - 0.060), 0.93), (x, s * (y - 0.052), 0.875), (x, s * (y + 0.02), 0.85)], 0.008, BRASS(), 0.02) for x in (1.2, 1.9, 2.6, 3.3, 4.0, 4.6)]
    # Unter der Decke: Rohre, Kabelbündel, drei Lampen
    pipe([(x0, 0.40, AXIS + 0.86), (x1, 0.40, AXIS + 0.86)], 0.032, COPPER()); pipe([(x0, 0.52, AXIS + 0.79), (x1, 0.52, AXIS + 0.79)], 0.022, CREAM()); pipe([(x0, -0.46, AXIS + 0.83), (x1, -0.46, AXIS + 0.83)], 0.026, plain((0.42, 0.05, 0.03), 0.4, 0, 0, 0.5, 0.3)); random.seed(9)
    for i in range(7): tube([(x0 + j * 0.28, -0.30 + i * 0.019 + random.uniform(-0.004, 0.004), AXIS + 0.925 - 0.0035 * abs(i - 3) - (0.012 * math.sin(j * 1.9 + i) if j % 2 else 0)) for j in range(15)], 0.0075, (BLACK(), CREAM(), BLACK(), RED(), BLACK(), BLACK(), YELLOW())[i], 0.05, 10)
    for x in (1.74, 2.38, 3.02, 3.66): box(x - 0.014, x + 0.014, -0.33, -0.14, AXIS + 0.905, AXIS + 0.911, STEEL(), 0.002)
    # An den Wänden: Türen in die Zimmer, Bilder, Uhr, Telefon, Koffer, Jacke
    def door(name):
        def make():
            box(-0.30, 0.30, -0.02, 0.10, 0.05, 1.62, rib, 0.02); box(-0.25, 0.25, -0.045, 0.0, 0.10, 1.57, wood, 0.012); box(-0.17, 0.17, -0.052, -0.04, 0.24, 0.74, panel, 0.010); turned([(0.112, 0), (0.125, 0.0), (0.125, 0.022), (0.105, 0.028), (0.100, 0.012)], BRASS(), (0, -0.045, 1.20), 'Y', 56, False); turned([(0.0001, 0.006), (0.104, 0.006)], plain((0.03, 0.035, 0.035), 0.08, 0, 0, 0, 1.0), (0, -0.045, 1.20), 'Y', 48, False)
            for i in range(10): a = 2 * pi * i / 10; rivet((0.114 * math.cos(a), -0.068, 1.20 + 0.114 * math.sin(a)), (0, -1, 0), BRASS(), 0.006)
            tube([(0.19, -0.05, 0.90), (0.19, -0.095, 0.90), (0.11, -0.100, 0.89)], 0.009, BRASS(), 0.02); turned([(0.026, 0), (0.026, 0.008), (0.012, 0.012)], BRASS(), (0.19, -0.045, 0.90), 'Y', 24); sign(name, 0, 1.45, 0.30, 0.055, 0.036); [box(-0.32, -0.26, -0.052, -0.01, z, z + 0.10, STEEL(), 0.006) for z in (0.36, 1.24)]
        return make
    for x, s, name in ((1.74, 1, 'CABIN 1'), (2.38, -1, 'GALLEY'), (3.66, 1, 'ENGINE')): hang(Matrix.Translation((x, s * 0.865, 0)) @ Matrix.Rotation(0 if s > 0 else pi, 4, 'Z'), door(name))
    def picture(p, w, h, tilt): return lambda: framed(p, 0, 1.24, w, h, stuff('lacquered_cherry_wood', 0.4), 0.02, tilt)
    hang(Matrix.Translation((2.38, 0.880, 0)) @ Matrix.Rotation(-0.05, 4, 'X'), picture('karte', 0.40, 0.28, 0.045)); hang(Matrix.Translation((3.02, 0.90, 1.26)), lambda: put('vintage_telephone_wall_clock', 0, -0.05, 0, 0, 0.8)); hang(Matrix.Translation((1.74, -0.905, 0)) @ Matrix.Rotation(pi, 4, 'Z'), picture('plan', 0.42, 0.27, -0.03))
    hang(Matrix.Translation((3.02, -0.90, 1.14)) @ Matrix.Rotation(pi, 4, 'Z'), lambda: put('life_jacket', 0, -0.07, 0, 0.06, 0.70)); put('vintage_suitcase', 3.05, 0.66, 0.0, 0.03, 0.42); put('wooden_stool_01', 2.92, -0.60, 0.0, 0.5, 0.85); put('vintage_oil_lamp', 2.92, -0.60, 0.374, 0.4, 0.42)
    for x in (1.74, 3.02, 4.30):   # hängen im Bild ausgeschaltet, das Licht wird je Lampe getrennt gebacken
        turned([(0.070, 0.0), (0.070, -0.018), (0.052, -0.030), (0.050, -0.050)], BRASS(), (x, 0.10, AXIS + PIPE - 0.02), 'Z', 40); o = turned([(0.0001, -0.140), (0.022, -0.132), (0.036, -0.108), (0.036, -0.085), (0.020, -0.050)], plain((0.75, 0.68, 0.52), 0.12, 0, 0, 0.1, 1.0), (x, 0.10, AXIS + PIPE - 0.02), 'Z', 32); o['bulb'] = 1; o.visible_shadow = False
        for i in range(6): a = i * pi / 3; c, s = math.cos(a), math.sin(a); z = AXIS + PIPE - 0.02; tube([(x + 0.050 * c, 0.10 + 0.050 * s, z - 0.03), (x + 0.056 * c, 0.10 + 0.056 * s, z - 0.12), (x + 0.02 * c, 0.10 + 0.02 * s, z - 0.165), (x, 0.10, z - 0.168)], 0.0028, BRASS(), 0.03)
        turned([(0.054, -0.105), (0.057, -0.1025), (0.054, -0.100)], BRASS(), (x, 0.10, AXIS + PIPE - 0.02), 'Z', 40, False)
    # Läufer auf dem Boden
    rug = stuff('quatrefoil_jacquard_fabric', 0.45, (0.34, 0.060, 0.050, 4.6), rough=0.95, sheen=0.3); b = bmesh.new(); n = 120; g = [[b.verts.new((x0 + 0.18 + 3.1 * i / n, -0.30 + 0.60 * j / 12 + 0.012 * math.sin(i * 0.13), 0.006 + 0.010 * max(0, math.sin(i * 0.31 + 0.4 * j)) ** 6 + 0.014 * max(0, 1 - i / 3))) for j in range(13)] for i in range(n + 1)]
    for i in range(n):
        for j in range(12): b.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]))
    me = bpy.data.meshes.new('l'); b.to_mesh(me); b.free(); o = add(me, rug); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = 0.006
    # Das Schott zur Brücke, rechts daneben die Schalttafel
    bulkhead(4.78, DOOR - 0.10, AXIS + 0.02); hang(Matrix.Translation((4.752, 0, 0)) @ Matrix.Rotation(-pi / 2, 4, 'Z'), lambda: sign('BRIDGE', 0, 1.555, 0.34, 0.085, 0.052, BRASS()))
def board():
    """Schalttafel aus Schiefer mit Sicherungen, Anzeigen und dem großen Messerschalter. Rückwand y = 0, Mitte im Nullpunkt"""
    slate = plain((0.045, 0.050, 0.055), 0.30, 0, 0, 0.25, 0.3); wood = stuff('lacquered_cherry_wood', 0.5); porcelain = plain((0.74, 0.70, 0.60), 0.12, 0, 0, 0.15, 1.0)
    box(-0.27, 0.27, -0.030, 0.0, -0.40, 0.40, slate, 0.004); [box(*q, wood, 0.006) for q in ((-0.31, 0.31, -0.055, 0.0, 0.40, 0.44), (-0.31, 0.31, -0.055, 0.0, -0.44, -0.40), (-0.31, -0.27, -0.055, 0.0, -0.40, 0.40), (0.27, 0.31, -0.055, 0.0, -0.40, 0.40))]
    gauge(-0.13, -0.032, 0.26, 0.085, -2.2); gauge(0.13, -0.032, 0.26, 0.085, -2.2); text('VOLT', -0.13, 0.155, 0.026, CREAM(), -0.0305); text('AMP', 0.13, 0.155, 0.026, CREAM(), -0.0305)
    for i in range(6):
        x = -0.20 + i * 0.080
        turned([(0.020, 0), (0.020, 0.018), (0.014, 0.024), (0.014, 0.050), (0.009, 0.056), (0.0001, 0.057)], porcelain, (x, -0.030, -0.31), 'Y', 28); box(x - 0.022, x + 0.022, -0.033, -0.030, -0.365, -0.350, BRASS(), 0.001)
    for x in (-0.07, 0.07):   # Klemmen des Messerschalters
        for z, w in ((0.075, 0.018), (-0.19, 0.022)): box(x - w, x + w, -0.042, -0.030, z - 0.030, z + 0.030, COPPER(), 0.003); [box(x + e * 0.0095 - 0.0025, x + e * 0.0095 + 0.0025, -0.100, -0.040, z - 0.020, z + 0.020, COPPER(), 0.001) for e in (-1, 1)]; [bolt((x, -0.042, z + e * 0.0245), (0, -1, 0), 0.006) for e in (-1, 1)]
    sign('MAIN', 0, -0.245, 0.13, 0.042, 0.032, BRASS()); [turned([(0.013, 0), (0.013, 0.010), (0.010, 0.016), (0.0001, 0.020)], plain(c, 0.2, 0, 0, 0, 0.8), (0.20 - i * 0.05, -0.030, 0.095), 'Y', 24) for i, c in enumerate(((0.10, 0.25, 0.10), (0.30, 0.16, 0.04)))]
def knife():
    """Die Messer mit Griff. Drehpunkt im Nullpunkt (unten), zeigt nach oben = geschlossen"""
    for x in (-0.07, 0.07): box(x - 0.0065, x + 0.0065, -0.020, 0.012, -0.012, 0.285, COPPER(), 0.002)
    tube([(-0.085, -0.002, 0.0), (0.085, -0.002, 0.0)], 0.006, STEEL(), 0); box(-0.085, 0.085, -0.016, 0.008, 0.222, 0.246, BLACK(), 0.005); turned([(0.013, 0.0), (0.013, 0.05), (0.020, 0.062), (0.023, 0.10), (0.019, 0.145), (0.010, 0.158), (0.0001, 0.160)], stuff('lacquered_cherry_wood', 0.3), (0, 0.0, 0.234), 'Y', 32)

PARTS = dict(lock=lock, corridor=corridor, lid=lid, bars=bars, spin=spin, pull=pull, flap=flap, board=board, knife=knife)
BOARD = Matrix.Translation((4.735, -0.66, 1.18)) @ Matrix.Rotation(-pi / 2, 4, 'Z') if False else Matrix.Translation((4.40, -0.79, 1.24)) @ Matrix.Rotation(pi, 4, 'Z')
def place(name, M): hang(M, PARTS[name])

def preview():
    clean(); dock() if 'dock' in A else (lock(), corridor()); place('lid', Matrix.Translation((0, 0, TOP + 0.066))); place('bars', Matrix.Translation((0, 0, TOP + 0.066))); place('spin', Matrix.Translation((0, 0, TOP + 0.066 - 0.075)))
    place('board', BOARD); place('knife', BOARD @ Matrix.Translation((0, -0.072, -0.19)) @ Matrix.Rotation(1.15, 4, 'X')); place('pull', round_wall(-pi / 2 - 0.98) @ Matrix.Translation((-0.04, -0.05, 0.74)) @ Matrix.Rotation(-0.5, 4, 'X'))
    if 'dock' in A: [bpy.data.objects.remove(o) for o in list(C.objects) if o.type == 'MESH' and (max((o.matrix_world @ v.co).z for v in o.data.vertices) > 2.6 or min((o.matrix_world @ v.co).x for v in o.data.vertices) > 2.6)]
    place('flap', Matrix.Translation((0.80 + 0.09, 0.60, AXIS + 0.06)) @ Matrix.Rotation(1.75, 4, 'Z') @ Matrix.Translation((0, -0.60, 0)))
    sc = bpy.context.scene; r = sc.render; r.engine = 'CYCLES'; y = sc.cycles; y.samples = SAMPLES; y.use_denoising = True; y.max_bounces = 6; y.sample_clamp_indirect = 4; r.threads_mode = 'FIXED'; r.threads = 9; r.resolution_x, r.resolution_y = WIDE, WIDE * 9 // 16; sc.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0.0
    for x in (1.74, 3.02, 4.30): lamp(x, 0.10, AXIS + PIPE - 0.13, 0 if 'dunkel' in A or 'dock' in A else 14, 0.03)
    VIEWS = dict(stollen=((0.55, 0.0, 1.30), (2.4, 0.12, 1.00), 78), unten=((0.30, -0.42, 1.55), (-0.45, 0.10, 1.25), 74), oben=((0.05, -0.18, 1.45), (0.0, 0.12, 3.05), 72), hinein=((0.0, 0.0, 2.95), (0.05, 0.02, 0.0), 82), schott=((-0.52, 0.05, 1.45), (0.9, 0.0, 0.95), 74), gang=((1.10, 0.0, 1.38), (4.8, 0.0, 0.95), 72), zurueck=((4.4, 0.1, 1.38), (1.0, 0.0, 0.95), 72), tafel=((4.12, 0.10, 1.40), (4.42, -0.79, 1.20), 62), luke=((0.0, -0.05, 2.55), (0.0, 0.05, 3.2), 74))
    cam = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cam); C.objects.link(o); sc.camera = o; cam.clip_start = 0.01
    t = bpy.data.lights.new('t', 'SPOT'); t.energy = 0 if 'dock' in A else 60; t.spot_size = 1.0; t.spot_blend = 0.6; t.shadow_soft_size = 0.02; t.color = (1.0, 0.93, 0.82); torch = bpy.data.objects.new('t', t); C.objects.link(torch)
    for v in WHICH.split(','):
        eye, to, fov = VIEWS[v]; cam.angle = math.radians(fov); o.location = eye; o.rotation_euler = (Vector(to) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler(); torch.location = Vector(eye) + o.rotation_euler.to_matrix() @ Vector((0.16, -0.14, 0)); torch.rotation_euler = (Vector(to) - torch.location).to_track_quat('-Z', 'Y').to_euler()
        r.filepath = f'{OUT}/{v}.jpg'; r.image_settings.file_format = 'JPEG'; r.image_settings.quality = 92; bpy.ops.render.render(write_still=True); print('BACK', v, flush=True)
if __name__ == '__main__' and 'backen' not in A: preview()
