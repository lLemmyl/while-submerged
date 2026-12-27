"""Rechnet die Bilder der Upgrades für die Werkstatt: jedes Teil als 3D-Modell, wie es an der Wand hängt.

Nur zum Entwickeln, braucht Blender ab 5.1: blender -b --factory-startup -P packaging/goods.py -- ORDNER [NAMEN] [GENAUIGKEIT]
Danach macht packaging/console_cut.py daraus die Bilder in web/surfaces/goods. Licht und Lack kommen aus console.py, Bausteine aus parts.py.
Jedes Teil steht um (0, 0) herum: x nach rechts, y nach unten in Bildpunkten, z nach vorn in Einheiten zu 100 Bildpunkten.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector
import console as C
import parts as T
from parts import P, box, corners, handwheel, lathe, metal, paint, plain, plate, rivet, rubber, screw, tube

M, JOBS = C.M, C.JOBS
JOBS.clear()
W, H = 240, 150
pi, sin, cos, rad = math.pi, math.sin, math.cos, math.radians


def group(build, at=(0, 0, 0), turn=(0, 0, 0), size=1.0):
    """Baut etwas und stellt es als Ganzes an seinen Platz. turn: Grad um x, y, z"""
    before = set(T.scene.objects)
    build()
    bpy.context.view_layer.update()
    m = Matrix.Translation(P(*at)) @ Euler([rad(a) for a in turn]).to_matrix().to_4x4() @ Matrix.Scale(size, 4)
    for ob in set(T.scene.objects) - before:
        if ob.location.x < 40:   # die Vorlagen von copies() bleiben, wo sie sind
            ob.matrix_world = m @ ob.matrix_basis


def part(turn=(0, 0, 0), size=1.0, at=(0, 0, 0), gap=.06):
    """Ein Teil: Es wird gedreht, füllt das Bild und hängt kurz vor der Wand. size: etwas kleiner, wenn es sonst wuchtig wirkt"""
    def wrap(build):
        def draw():
            before = set(T.scene.objects)
            group(build, (0, 0, 0), turn)
            bpy.context.view_layer.update()
            new = [ob for ob in set(T.scene.objects) - before if ob.location.x < 40]
            deps = bpy.context.evaluated_depsgraph_get()
            spots = [ob.matrix_world @ Vector(c) for ob in new for c in ob.evaluated_get(deps).bound_box]
            low, high = [min(p[k] for p in spots) for k in range(3)], [max(p[k] for p in spots) for k in range(3)]
            print("MASSE", build.__name__, [round((b - a) * 100) for a, b in zip(low, high)], flush=True)
            fit = size * min(2.12 / (high[0] - low[0]), 1.32 / (high[1] - low[1]))
            shift = Matrix.Translation(Vector((W / 200 + at[0] / 100, -H / 200 - at[1] / 100, gap))) @ Matrix.Scale(fit, 4) @ Matrix.Translation(-Vector(((low[0] + high[0]) / 2, (low[1] + high[1]) / 2, low[2])))
            for ob in new:
                ob.matrix_world = shift @ ob.matrix_world
            C.shoot(build.__name__, W, H)
        JOBS[build.__name__] = draw
        return build
    return wrap


def ball(x, y, z, r, mat, flat=1.0):
    return lathe([(r * sin(a), -r / 100 * cos(a) * flat) for a in (pi * k / 24 for k in range(25))], x, y, mat, 48, z=z)


def ring(x, y, z, r, thick, mat, steps=72):
    return lathe([(r + thick * cos(a), thick / 100 * sin(a)) for a in (2 * pi * k / 16 for k in range(17))], x, y, mat, steps, z=z)


def rod(a, b, r, mat, steps=24, r2=None, cap=True):
    """Stange oder Kegel zwischen zwei Punkten, mit leicht runden Enden"""
    A, B, r2 = P(*a), P(*b), r if r2 is None else r2
    l, e = (B - A).length, min(1.6, r * .25, r2 * .25 + .2)
    ob = lathe([(0, 0), (r - e, 0), (r, e / 100), (r2, l - e / 100), (max(0, r2 - e), l), (0, l)], 0, 0, mat, steps)
    ob.matrix_world = Matrix.Translation(A) @ (B - A).to_track_quat("Z", "Y").to_matrix().to_4x4()
    return ob


def sheet(f, us, vs, mat, thick=0.0, name="sheet"):
    """Gewölbte Fläche: f(u, v) gibt einen Punkt in Einheiten"""
    me, bm = bpy.data.meshes.new(name), bmesh.new()
    net = [[bm.verts.new(f(u, v)) for v in vs] for u in us]
    for a, b in zip(net, net[1:]):
        for k in range(len(vs) - 1):
            bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = T.link(bpy.data.objects.new(name, me))
    me.materials.append(mat)
    T.smooth(ob, 50)
    if thick:
        s = ob.modifiers.new("dick", "SOLIDIFY")
        s.thickness, s.offset = thick, 0
    return ob


def span(a, b, n):
    return [a + (b - a) * k / n for k in range(n + 1)]


def cog(r, teeth, z0, z1, mat, holes=5, hub=.3, depth=9):
    """Zahnrad mit Speichenlöchern"""
    ringed = []
    for k in range(teeth):
        a = 2 * pi * k / teeth
        for off, rr in ((-.26, r - depth), (-.15, r), (.15, r), (.26, r - depth)):
            ringed.append((rr * cos(a + off * 2 * pi / teeth), rr * sin(a + off * 2 * pi / teeth)))
    inner, outer = r * hub + 5, r - depth - 8
    cut = []
    for k in range(holes):
        a, b = 2 * pi * k / holes + .16 + .1, 2 * pi * (k + 1) / holes - .16 + .1
        cut.append([(outer * cos(t), outer * sin(t)) for t in span(a, b, 12)] + [(inner * cos(t), inner * sin(t)) for t in span(b - .12, a + .12, 8)])
    plate(ringed, cut, z0, z1, mat, .018)
    lathe([(0, z1 + .07), (r * hub * .55, z1 + .07), (r * hub * .62, z1 + .05), (r * hub * .62, z1 + .01), (r * hub, z1 + .01), (r * hub, z0 - .01)], 0, 0, mat, 48)
    lathe([(0, .03), (4.6, .03), (5, .02), (5, 0)], 0, 0, M["steel"], 6, z=z1 + .07)


def stone():
    """Manganknolle: grau verkrustet, in den Rissen schimmert Kupfer"""
    n = T.Nodes("knolle")
    big, fine = n.noise(5, 9, .68), n.noise(26, 8, .7)
    lump = n.math("ADD", n.math("MULTIPLY", big, .7), n.math("MULTIPLY", fine, .4))
    c = n.mix(n.ramp(lump, .38, .72), (.052, .040, .034), (.27, .215, .165))
    vein = n.math("MULTIPLY", n.ramp(big, .47, .50), n.ramp(big, .56, .52))
    return n.done(n.mix(n.math("MULTIPLY", vein, .8), c, (.62, .27, .09)), n.math("MULTIPLY", vein, .8), n.math("SUBTRACT", .8, n.math("MULTIPLY", vein, .4)), lump, 1.0, normal_distance=.09)


def crystal():
    """Kristall: am Rand hell, innen dunkel und wolkig, unten glüht er nach"""
    n = T.Nodes("kristall")
    face = n.new("ShaderNodeLayerWeight")
    face.inputs["Blend"].default_value = .35
    cloud = n.noise(6, 6, .7, stretch=(1, .3, 1))
    deep = n.mix(n.ramp(cloud, .36, .68), (.035, .008, .19), (.30, .10, .80))
    c = n.mix(n.ramp(face.outputs["Facing"], .25, .95), deep, (.62, .45, 1.0))
    return n.done(c, .1, .08, cloud, .12, coat=1.0, coat_rough=.04, emission=c, power=.55)


def extra():
    M.update(
        yellow=paint("gelb", (.62, .36, .018), gloss=.24, wear=.9, brush=False, coat=.6), blue=paint("blau", (.02, .13, .30), gloss=.24, wear=.9, brush=False, coat=.6), orange=paint("orange", (.62, .13, .02), gloss=.24, wear=.9, brush=False, coat=.6),
        white=paint("weiss", (.62, .60, .52), gloss=.26, wear=.8, brush=False, coat=.6), hull=paint("rumpf", (.24, .088, .045), gloss=.4, wear=1.5), wood=plain("holz", (.13, .052, .02), .38, coat=.5),
        glow=plain("lampe", (1, .85, .55), .3, emission=(1, .72, .36), power=9), warm=plain("fenster", (1, .8, .45), .3, emission=(1, .62, .24), power=3.2), cyan=plain("leuchtband", (.2, .9, .95), .3, emission=(.12, .85, .95), power=2.6),
        glass=T.glass("glas"), pearl=plain("perle", (.86, .80, .74), .12, coat=1.0), cream=plain("zifferblatt", (.74, .68, .52), .5),
        ore=stone(), gem=crystal(), juice=plain("naehrstoff", (.03, .42, .08), .12, coat=1.0, emission=(.03, .75, .12), power=.22), leaf=paint("blatt", (.10, .34, .05), gloss=.5, wear=0, brush=False, coat=.1), soft=plain("raum", (.75, .55, .3), .4, emission=(1, .62, .24), power=.9))


# ------------------------------------------------------------------ Die Teile
def screwed(r, blades, mat, wide=19, pitch=34):
    """Schiffsschraube um die z-Achse"""
    leaf = [(8 + (r - 8) * t, wide * sin(pi * min(1, t * .92 + .10)) ** .7 * (.55 + .45 * t)) for t in span(0, 1, 18)]
    for k in range(blades):
        group(lambda: group(lambda: plate([(x, -y * .72) for x, y in leaf] + [(x, y) for x, y in leaf[::-1]], [], -.018, .018, mat, .014), turn=(pitch, 0, 0)), turn=(0, 0, 360 * k / blades + 12))
    lathe([(0, .30), (5, .285), (9.5, .23), (12, .14), (12.5, .02), (12.5, -.14), (0, -.14)], 0, 0, M["brass"], 48)


@part(turn=(-12, 34, 0))
def drive():
    screwed(47, 4, M["brass"])
    lathe([(54, -.16), (56, -.18), (60, -.17), (62, -.10), (61, .12), (58, .18), (55, .17), (54, .10), (54, -.16)], 0, 0, M["yellow"], 96)
    ring(0, 0, .17, 57.5, 2.2, M["steel"])
    for k in range(3):
        a = 2 * pi * k / 3 + .5
        rod((cos(a) * 9, sin(a) * 9, -.24), (cos(a) * 56, sin(a) * 56, -.12), 2.6, M["steel"])
    lathe([(0, -.20), (13, -.20), (15, -.24), (15, -.50), (18, -.52), (19, -.56), (19, -1.02), (16, -1.06), (0, -1.06)], 0, 0, M["cast"], 48)
    for z in (-.62, -.70, -.78, -.86, -.94):
        ring(0, 0, z, 19, 1.8, M["steel"])


@part(turn=(-16, 22, 0))
def speed():
    plate(corners(-80, -52, 160, 104, 22), [], -.12, 0, M["cast"], .03)
    for x, y in ((-68, -40), (68, -40), (-68, 40), (68, 40)):
        screw(x, y, 0, M["brass"], M["dark"], 5, "hex")
    group(lambda: cog(42, 22, .05, .19, M["brass"]), (-30, 4, 0), (0, 0, 3))
    group(lambda: cog(25, 13, .05, .19, M["steel"], 4, .36), (32.5, 16, 0), (0, 0, 11))
    group(lambda: cog(20, 10, .22, .34, M["copper"], 0, .42), (32.5, 16, 0), (0, 0, 4))
    group(lambda: cog(19, 10, .22, .34, M["brass"], 0, .42), (52, -15, 0), (0, 0, 25))


@part(turn=(10, -34, 0))
def size():
    lathe([(0, -.62), (24, -.60), (34, -.50), (40, -.34), (42, -.1), (42, .20), (46, .22), (47, .26), (47, .36), (45, .39), (40, .39), (39, .30)], 0, 0, M["yellow"], 96)
    for z in (-.42, -.32, -.22, -.12, -.02):
        lathe([(38, z - .015), (47, z - .012), (47, z + .012), (38, z + .015)], 0, 0, M["steel"], 72)
    lathe([(0, .02), (14, .04), (28, .14), (38, .33)], 0, 0, M["steel"], 72)
    ball(0, 0, .12, 11, M["glow"])
    lathe([(39.5, .33), (26, .375), (0, .40)], 0, 0, M["glass"], 72)
    for k in range(4):
        rod((-15 + k * 10, -36, .44), (-15 + k * 10, 36, .44), 1.5, M["brass"])
    ring(0, 0, .40, 41, 2.6, M["brass"])
    for s in (-1, 1):
        tube([(s * 53, 0, -.05), (s * 53, 58, -.05), (0, 58, -.05)], 3.6, M["steel"], .18)
        rod((s * 40, 0, -.05), (s * 61, 0, -.05), 7, M["brass"])
    box(-17, 56, 34, 10, -.20, .10, M["cast"])


@part(turn=(-6, 26, -14))
def nodules():
    rod((-98, 0, 0), (-52, 0, 0), 9.5, M["yellow"])
    rod((-56, 0, 0), (-14, 0, 0), 5, M["steel"])
    for x in (-96, -54):
        rod((x - 3, 0, 0), (x + 3, 0, 0), 12, M["steel"])
    tube([(-92, -10, .05), (-70, -24, .05), (-30, -22, .04), (-6, -8, .04)], 2.1, M["gum"], .16)
    box(-20, -14, 26, 28, -.13, .13, M["cast"], .05)
    for s in (-1, 1):
        claw = [(0, 5), (18, 24), (44, 31), (68, 20), (80, 2), (73, 1), (62, 12), (45, 19), (27, 13), (13, -3)]
        group(lambda: plate([(x, y * s) for x, y in claw][::s], [], -.07, .07, M["yellow"], .02), (4, s * 6, 0))
        for x, y, z in ((10, 12, .07), (43, 31, .07)):
            screw(x, s * y, z, M["brass"], M["dark"], 4.4, "hex")
        rod((-4, s * 11, -.02), (30, s * 24, -.02), 2.4, M["steel"])
        for k in range(3):
            ball(52 + k * 11, s * (22 - k * 5 - k * k), 0, 3.4, M["steel"])
    nugget(50, 0, 0, 21)


def nugget(x, y, z, r, seed=1):
    rnd = random.Random(seed)
    waves = [(rnd.uniform(1.5, 4.5), rnd.uniform(0, 6), rnd.uniform(1.5, 4.5), rnd.uniform(0, 6)) for _ in range(5)]
    def f(u, v):
        d = Vector((sin(u) * cos(v), sin(u) * sin(v), cos(u)))
        k = 1 + .05 * sum(sin(a * d.x * 2 + b) * sin(c * d.y * 2 + e + d.z * 2) for a, b, c, e in waves)
        return P(x, y, z) + d * (r / 100 * k)
    sheet(f, span(.0001, pi - .0001, 26), span(0, 2 * pi, 44), M["ore"])


@part(turn=(0, 0, -36))
def drills():
    def bit():
        lathe([(0, -.98), (4, -.86), (31, .06), (34, .10), (34, .22), (30, .25), (0, .25)], 0, 0, M["steel"], 64)
        for start in (0, pi):
            path = [(cos(a) * (3.4 + 28 * t), sin(a) * (3.4 + 28 * t), -.90 + .96 * t) for t in span(0, 1, 90) for a in (start + t * 4.4 * pi,)]
            tube(path, 3.6, M["brass"], .001)
        lathe([(0, .24), (22, .24), (24, .28), (24, .40), (16, .46), (13, .48), (13, .92), (0, .92)], 0, 0, M["yellow"], 48)
        for z in (.55, .64, .73):
            ring(0, 0, z, 13, 2, M["steel"])
        for k in range(6):
            a = pi * k / 3
            screw(cos(a) * 29, sin(a) * 29, .25, M["brass"], M["dark"], 2.6, "hex")
        lathe([(0, .90), (17, .90), (18, .93), (18, 1.05), (16, 1.08), (0, 1.08)], 0, 0, M["steel"], 6)
    group(bit, turn=(-90, 0, 0))


def gem(x, y, z, r, h, lean):
    group(lambda: group(lambda: lathe([(0, 0), (r * .8, .04), (r, h * .12), (r * .92, h * .72), (0, h)], 0, 0, M["gem"], 6), turn=(-90, 0, 0)), (x, y, z), (0, 0, lean))


@part(turn=(14, 20, 0))
def crystals():
    for x, z, r, h, lean in ((0, 0, 14, 1.12, 2), (-20, .06, 10, .78, 18), (20, -.02, 10.5, .86, -17), (-8, .20, 8, .52, 9), (12, .22, 7, .44, -12), (-32, -.04, 6.5, .46, 34), (33, .04, 6, .42, -33)):
        gem(x, 18, z, r, h, lean)
    def foot():
        lathe([(0, .02), (40, .02), (44, .06), (44, .14), (38, .20), (0, .20)], 0, 0, M["brass"], 72)
        lathe([(0, -.30), (52, -.30), (56, -.26), (56, -.06), (50, .02), (0, .02)], 0, 0, M["cast"], 72)
        for k in range(8):
            a = 2 * pi * k / 8
            screw(cos(a) * 48, sin(a) * 48, .02, M["steel"], M["dark"], 3, "hex")
        for k in range(5):
            ring(0, 0, -.25 + k * .042, 56.5, 1.9, M["copper"])
    group(foot, (0, 36, 0), (-90, 0, 0))
    for s in (-1, 1):
        tube([(s * 50, 34, 0), (s * 62, 6, 0), (s * 48, -22, 0), (s * 27, -30, 0)], 2.6, M["brass"], .3)
        ball(s * 27, -30, 0, 5, M["brass"])


@part(turn=(-10, -28, 0))
def cooling():
    for y in (-52, 52):
        rod((-78, y, 0), (78, y, 0), 9, M["copper"])
        for x in (-78, 78):
            ball(x, y, 0, 9.2, M["copper"])
    for k in range(27):
        box(-71 + k * 5.3, -47, 1.8, 94, -.17, .17, M["steel"], .004, 1)
    for k in range(5):
        rod((-58 + k * 29, -50, 0), (-58 + k * 29, 50, 0), 3.4, M["copper"])
    for x in (-76, 71):
        box(x, -46, 5, 92, -.20, .20, M["blue"], .015)
    for y in (-30, 24):
        box(-77, y, 154, 6, .15, .21, M["blue"], .015)
        for x in (-73, 73):
            screw(x, y + 3, .21, M["brass"], M["dark"], 3)
    tube([(-60, -58, 0), (-60, -74, 0), (-94, -74, 0)], 5, M["copper"], .14)
    tube([(60, 58, 0), (60, 74, 0), (94, 74, 0)], 5, M["copper"], .14)
    for x, y in ((-92, -74), (92, 74)):
        rod((x - 5, y, 0), (x + 5, y, 0), 8, M["brass"], 6)


@part(turn=(12, 24, 0))
def growth():
    def jar():
        lathe([(0, -.50), (27, -.50), (31, -.46), (31, .30), (0, .30)], 0, 0, M["juice"], 64)
        lathe([(34, -.54), (35, -.50), (35, .50), (30, .60)], 0, 0, M["glass"], 64)
        for z in (-.60, .58):
            lathe([(0, z - .08), (36, z - .08), (39, z - .05), (39, z + .05), (36, z + .08), (0, z + .08)], 0, 0, M["brass"], 72)
        lathe([(0, .64), (14, .64), (15, .68), (15, .80), (10, .84), (0, .84)], 0, 0, M["steel"], 6)
        for k in range(4):
            a = pi / 2 * k + .5
            rod((cos(a) * 37, sin(a) * 37, -.56), (cos(a) * 37, sin(a) * 37, .56), 2, M["steel"])
        for x, y, z, r in ((10, 12, .02, 4), (-9, 20, -.2, 3), (16, 18, .16, 2.6), (2, 24, -.05, 2.2)):
            ball(x, y, z, r, M["glass"])
    group(jar, (-26, 0, 0), (-90, 0, 0))
    tube([(-26, -80, 0), (-26, -96, 0), (30, -92, .06), (62, -58, .1), (58, 0, .12), (62, 34, .12)], 4.6, M["gum"], .34)
    rod((62, 24, .12), (62, 44, .12), 7.5, M["brass"])
    rod((62, 42, .12), (62, 70, .12), 6, M["steel"], r2=2.4)
    rod((44, 32, .12), (62, 32, .12), 3, M["red"])


@part(turn=(-8, 26, 6))
def tuner():
    tube([(-17, -88, 0), (-17, 24, 0), (17, 24, 0), (17, -88, 0)], 5.6, M["steel"], .168)
    rod((0, 20, 0), (0, 58, 0), 5.4, M["steel"])
    lathe([(0, .03), (9, .03), (10, 0), (10, -.12), (0, -.12)], 0, 0, M["brass"], 48).matrix_world = Matrix.Translation(P(0, 54, 0)) @ Euler((rad(-90), 0, 0)).to_matrix().to_4x4()
    box(-58, 58, 116, 36, -.27, .27, M["wood"], .05, 5)
    for s in (-1, 1):
        box(-60 if s < 0 else 53, 56, 7, 40, -.29, .29, M["brass"], .02)
        for y in (62, 90):
            screw(s * 56.5, y, .29, M["steel"], M["dark"], 2.6)
    group(lambda: lathe([(18, .02), (16, .03), (13, .02), (12, -.02), (0, -.02)], 0, 0, M["brass"], 48), (0, 76, .27))
    group(lambda: lathe([(0, 0), (12, 0)], 0, 0, M["dark"], 48), (0, 76, .275))
    for s in (-1, 1):
        box(s * 17 - 9, -74, 18, 13, -.10, .10, M["brass"], .03)
        screw(s * 17, -67.5, .10, M["steel"], M["dark"], 3)


@part(turn=(12, 24, -7))
def beacons():
    def body():
        lathe([(0, -.44), (10, -.44), (13, -.38), (30, -.22), (44, -.04), (46, .04), (46, .12), (43, .16)], 0, 0, M["red"], 72)
        lathe([(43, .16), (36, .28), (28, .34), (0, .34)], 0, 0, M["white"], 72)
        ring(0, 0, .06, 46, 4.2, M["gum"])
        lathe([(0, .30), (20, .33), (20, .40), (0, .40)], 0, 0, M["steel"], 48)
        for k in range(4):
            a = pi / 2 * k + .4
            rod((cos(a) * 17, sin(a) * 17, .38), (cos(a) * 8, sin(a) * 8, .98), 2, M["yellow"])
            b = a + pi / 2
            for lo, hi, r0, r1 in ((.42, .62, 16.4, 13.4), (.62, .80, 13.4, 10.7)):
                rod((cos(a) * r0, sin(a) * r0, lo), (cos(b) * r1, sin(b) * r1, hi), 1.1, M["steel"])
        lathe([(0, .96), (13, .96), (14, .99), (14, 1.03), (0, 1.03)], 0, 0, M["steel"], 48)
        lathe([(0, 1.02), (9, 1.02), (9, 1.16), (6, 1.22), (0, 1.24)], 0, 0, M["glow"], 40)
        for k in range(6):
            a = pi / 3 * k
            rod((cos(a) * 11, sin(a) * 11, 1.0), (cos(a) * 9.5, sin(a) * 9.5, 1.22), 1, M["brass"])
        lathe([(12, 1.21), (12, 1.24), (6, 1.29), (0, 1.30)], 0, 0, M["brass"], 40)
        rod((17, 0, .40), (19, 0, 1.55), 1.1, M["steel"])
        ball(19, 0, 1.56, 2.6, M["red"])
    group(body, turn=(-90, 0, 0), size=.92)


@part(turn=(6, -30, 0))
def sonar():
    def dish():
        bowl = [(r, .00125 * r * r / 10) for r in span(0, 58, 24)]
        lathe(bowl + [(60, bowl[-1][1] + .01), (60, bowl[-1][1] - .03)] + [(r, z - .045) for r, z in bowl[::-1]], 0, 0, M["white"], 96)
        for r in (22, 40):
            ring(0, 0, .00125 * r * r / 10 + .004, r, .8, M["steel"])
        ring(0, 0, .425, 59, 2.4, M["brass"])
        for k in range(3):
            a = 2 * pi * k / 3 + .5
            rod((cos(a) * 44, sin(a) * 44, .25), (0, 0, .72), 1.5, M["steel"])
        lathe([(0, .58), (5, .60), (8, .68), (8, .78), (0, .80)], 0, 0, M["brass"], 40)
        lathe([(0, -.26), (15, -.26), (18, -.20), (20, -.02), (0, 0)], 0, 0, M["cast"], 48)
    group(dish, (0, -14, 0), (-22, 0, 0), .86)
    rod((0, -6, -.24), (0, 66, -.24), 7, M["steel"])
    rod((-17, -8, -.24), (17, -8, -.24), 9, M["yellow"])
    group(lambda: lathe([(0, .10), (18, .10), (36, .04), (38, .02), (38, -.04), (0, -.04)], 0, 0, M["cast"], 72), (0, 66, -.24), (-90, 0, 0))
    group(lambda: handwheel(0, 0, 0, 13, M["red"], M["brass"], 4, 2.6), (16, 36, -.24), (0, 50, 0))


def little(color, x, y, z, size, turn=(8, 34, 0)):
    def build():
        def hull():
            lathe([(0, -.62), (10, -.60), (20, -.48), (27, -.28), (30, -.02), (30, .26), (27, .36)], 0, 0, M[color], 64)
            lathe([(27, .36), (25, .44), (17, .54), (8, .58), (0, .59)], 0, 0, M["blue"] if color != "blue" else M["dark"], 64)
            for q in (-.18, .10, .36):
                ring(0, 0, q, 29.4 if q < 0 else 30 if q < .3 else 27.5, 1.7, M["cast"])
            ring(0, 0, -.72, 24, 3, M["cast"])
            for k in range(3):
                group(lambda: plate([(6, -5), (24, -7), (24, 7), (6, 5)], [], -.01, .01, M["brass"], .006), (0, 0, -.70), (0, 0, 120 * k))
            for k in range(4):
                a = pi / 2 * k + pi / 4
                rod((cos(a) * 16, sin(a) * 16, -.46), (cos(a) * 24, sin(a) * 24, -.72), 1.4, M["steel"])
        hull()
        for s in (-1, 1):
            rod((s * 21, -22, .16), (s * 21, -22, .36), 6.4, M["steel"])
            ball(s * 21, -22, .37, 5.2, M["glow"], .5)
            rod((s * 22, 32, -.36), (s * 22, 32, .24), 4, M["cast"])
        rod((0, -28, -.06), (0, -46, -.06), 1.4, M["steel"])
        ball(0, -47, -.06, 3.4, M["red"])
    group(build, (x, y, z), turn, size)


@part()
def fleet():
    little("orange", -58, -18, -.5, .74)
    little("blue", 58, -24, -.5, .74)
    little("yellow", 0, 18, .3, 1.02)


@part(turn=(6, -24, 9))
def surface():
    def boat():
        lathe([(0, -1.02), (6, -.99), (14, -.86), (22, -.58), (25, -.2), (25, .35), (22, .70), (14, .92), (6, 1.0), (0, 1.02)], 0, 0, M["hull"], 72)
        for z in (-.66, -.36, -.06, .24, .54):
            ring(0, 0, z, 25.1 if -.2 <= z <= .35 else 23 if z > 0 else 22.4 if z < -.5 else 24.2, .8, M["cast"])
    group(boat, turn=(0, 90, 0))
    box(-20, -46, 38, 26, -.10, .10, M["hull"], .06, 5)
    box(-23, -48, 44, 4, -.12, .12, M["cast"], .015)
    rod((-8, -46, 0), (-8, -66, 0), 1.6, M["steel"])
    rod((6, -46, 0), (6, -58, 0), 2.2, M["steel"])
    for x in (-54, -30, -6, 18, 42, 64):
        group(lambda: (lathe([(0, 0), (4.6, 0)], 0, 0, M["warm"], 32), ring(0, 0, 0, 5.2, 1.5, M["brass"], 40)), (x, -5, .245 if abs(x) < 50 else .235))
    ring(-1, -33, .10, 4.6, 1.4, M["brass"], 40)
    group(lambda: lathe([(0, .005), (4, .005)], 0, 0, M["warm"], 32), (-1, -33, .10))
    group(lambda: screwed(47, 4, M["brass"], 17), (-110, 0, 0), (0, -62, 0), .44)
    for s in (-1, 1):
        box(-98, s * 17 - 8, 26, 16, -.02, .02, M["cast"], .015)
    for x in (-66, 62):   # Hebeballons ziehen sie nach oben
        group(lambda: lathe([(0, -.32), (4, -.32), (7, -.26), (18, -.06), (21, .08), (18, .20), (10, .28), (0, .30)], 0, 0, M["yellow"], 48), (x, -66, 0), (-90, 0, 0))
        for s in (-1, 1):
            rod((x + s * 4, -36, 0), (x + s * 13, -20, 0), .9, M["steel"])


@part(turn=(-12, 24, 0))
def fast_forward():
    lathe([(0, -.24), (48, -.24), (56, -.18), (58, -.08), (58, .06), (55, .12), (50, .13), (49, .06), (0, .06)], 0, 0, M["brass"], 96)
    lathe([(0, .065), (49, .065)], 0, 0, M["cream"], 96)
    for k in range(60):
        a, big = 2 * pi * k / 60, k % 5 == 0
        ob = box(0, 0, 9 if big else 4.5, 2.2 if big else .9, .066, .072, M["dark"], .001, 1)
        ob.matrix_world = Matrix.Rotation(-a, 4, "Z") @ Matrix.Translation(Vector(((42.5 if big else 44.7) / 100, 0, .069)))
    group(lambda: plate([(-3, 8), (3, 8), (1.6, -26), (0, -30), (-1.6, -26)], [], .085, .10, M["dark"], .004), turn=(0, 0, -58))
    group(lambda: plate([(-2.4, 10), (2.4, 10), (1.2, -38), (0, -42), (-1.2, -38)], [], .105, .12, M["dark"], .004), turn=(0, 0, 42))
    group(lambda: plate([(-1, 14), (1, 14), (.5, -41), (-.5, -41)], [], .125, .132, M["stop"], .002), turn=(0, 0, 118))
    lathe([(0, .16), (4, .15), (5, .12)], 0, 0, M["brass"], 32)
    lathe([(50, .10), (34, .175), (0, .20)], 0, 0, M["glass"], 72)
    for turn, mat, long in ((0, "brass", 20), (38, "stop", 13), (-38, "stop", 13)):
        group(lambda: (rod((0, -56, -.05), (0, -56 - long, -.05), 5, M["steel"]), rod((0, -56 - long, -.05), (0, -66 - long, -.05), 9, M[mat], 20)), turn=(0, 0, turn))
    ring(0, -92, -.05, 13, 2.4, M["brass"])


@part(turn=(-28, 24, 0))
def mussels():
    def valve(side):
        def f(u, v):
            r = u ** .8 * (.62 + .10 * cos(v) + .035 * sin(v * 13) * u * u)
            return Vector((sin(v) * r * 1.12, cos(v) * -r * .92 + .46 * 0, side * (.24 * (1 - u ** 2.2) ** .8 + .018 * sin(u * 34) * u)))
        return sheet(f, span(.02, 1, 40), span(0, 2 * pi, 150), M["shell"], .022)
    M["shell"] = paint("schale", (.26, .20, .23), worn=(.55, .45, .42), rust=0, gloss=.42, wear=.7, brush=False, coat=.35)
    M["nacre"] = plain("perlmutt", (.80, .66, .68), .16, .25, coat=1.0)
    def inside(u, v):
        r = u * (.56 + .09 * cos(v))
        return Vector((sin(v) * r * 1.12, cos(v) * -r * .92, -.17 * (1 - u ** 2.4) + .012))
    group(lambda: (valve(-1), sheet(inside, span(.02, 1, 24), span(0, 2 * pi, 90), M["nacre"])))
    # Der Deckel hängt oben am Schloss und steht weit offen
    group(lambda: group(lambda: (valve(1), sheet(lambda u, v: Vector((inside(u, v).x, inside(u, v).y, -inside(u, v).z)), span(.02, 1, 24), span(0, 2 * pi, 90), M["nacre"])), (0, 48, 0)), (0, -46, .03), (-104, 0, 0))
    ball(4, 14, .02, 15, M["pearl"])


@part(turn=(6, 24, 0))
def market():
    box(-74, -46, 148, 96, -.34, .24, M["wood"], .10, 6)
    plate(corners(-66, -38, 132, 80, 8), [], .235, .26, M["cast"], .01)
    plate(corners(-60, -32, 66, 66, 6), [], .255, .27, M["dark"], .006)
    for k in range(9):
        box(-58, -29 + k * 7, 62, 3, .265, .29, M["brass"], .008)
    box(12, -32, 48, 22, .255, .275, M["warm"], .02)
    for k in range(9):
        box(15.4 + k * 5, -29, .9, 8 if k % 4 else 12, .275, .28, M["dark"], .001, 1)
    box(43, -31, 1.8, 20, .277, .285, M["stop"], .002, 1)
    for x in (22, 49):
        group(lambda: lathe([(0, .11), (8, .11), (9.4, .09), (10, .01), (12, 0)], 0, 0, M["bak"], 40), (x, 10, .26))
        box(x - .9, 1.5, 1.8, 7, .365, .375, M["cream"], .002, 1)
    for k in range(3):
        rod((18 + k * 18, 32, .26), (18 + k * 18, 32, .30), 4.4, M["brass"] if k else M["red"])
    tube([(-44, -46, -.05), (-44, -60, -.05), (44, -60, -.05), (44, -46, -.05)], 3.4, M["brass"], .1)
    rod((64, -44, -.2), (84, -108, -.2), 1.5, M["steel"])
    ball(84.4, -109, -.2, 3.2, M["steel"])
    for x in (-60, 60):
        rod((x, 48, -.05), (x, 56, -.05), 8, M["gum"])


@part(turn=(16, -32, 0))
def workshop():
    box(-62, 34, 92, 12, -.36, .36, M["cast"], .05, 5)
    box(-48, -16, 44, 54, -.18, .18, M["blue"], .08, 6)
    box(-52, -40, 26, 34, -.36, .36, M["blue"], .06, 5)
    box(-27, -40, 6, 26, -.35, .35, M["steel"], .015)
    box(-8, -2, 60, 20, -.12, .12, M["steel"], .03)
    box(8, -40, 26, 50, -.36, .36, M["blue"], .06, 5)
    box(3, -40, 6, 26, -.35, .35, M["steel"], .015)
    rod((30, 8, 0), (72, 8, 0), 6, M["steel"])
    rod((68, 8, 0), (80, 8, 0), 10, M["brass"])
    rod((74, 8, -.42), (74, 8, .42), 2.6, M["steel"])
    for z in (-.42, .42):
        ball(74, 8, z, 5, M["brass"])
    group(lambda: cog(29, 15, -.08, .08, M["brass"], 5, .3, 7), (-9, -46, 0), (0, 90, 8))
    for x in (-54, 22):
        for z in (-.27, .27):
            group(lambda: screw(0, 0, 0, M["brass"], M["dark"], 4.4, "hex"), (x, 34, z), (-90, 0, 0))


def dome(r, mat="glass"):
    lathe([(r * cos(a), r / 100 * sin(a)) for a in span(0, pi / 2 - .001, 20)], 0, 0, M[mat], 72)
    for k in range(6):
        a = pi * k / 6
        tube([(cos(a) * cos(t) * r, sin(a) * cos(t) * r, sin(t) * r / 100) for t in span(0, pi, 28)], 1.5, M["steel"], .001)
    for t in (.42, .86):
        ring(0, 0, sin(t) * r / 100, cos(t) * r, 1.4, M["steel"])


@part(turn=(17, 22, 0))
def station():
    def site(r, x, z, tall):
        def build():
            lathe([(0, -tall), (r + 3, -tall), (r + 7, -tall + .05), (r + 7, -.05), (r + 3, 0), (0, 0)], 0, 0, M["wall"], 72)
            ring(0, 0, 0, r + 1, 3, M["brass"])
            for k in range(12):
                a = 2 * pi * k / 12
                group(lambda: lathe([(0, .012), (3.6, .012), (4.6, 0)], 0, 0, M["warm"], 24), (cos(a) * (r + 7), sin(a) * (r + 7), -tall / 2), (90, 0, 90 - k * 30))
            lathe([(0, .03), (r * .92, .03), (r * .92, 0)], 0, 0, M["green"] if r > 40 else M["soft"], 48)
            for k in range(7 if r > 40 else 3):
                a = 2.4 * k
                ball(cos(a) * r * .5 * (k / 7) ** .5, sin(a) * r * .5 * (k / 7) ** .5, .10 + .05 * (k % 3), 9 + k % 3 * 2, M["leaf"] if r > 40 else M["brass"])
            dome(r)
            for k in range(4):
                a = pi / 2 * k + .7
                rod((cos(a) * r * .9, sin(a) * r * .9, -tall), (cos(a) * (r + 14), sin(a) * (r + 14), -tall - .22), 3, M["steel"])
                rod((cos(a) * (r + 14), sin(a) * (r + 14), -tall - .20), (cos(a) * (r + 14), sin(a) * (r + 14), -tall - .25), 7, M["cast"])
        group(build, (x, 20, z), (-90, 0, 0))
    site(46, -36, 0, .20)
    site(28, 58, .06, .20)
    group(lambda: rod((0, 0, 0), (34, 0, 0), 11, M["wall"]), (4, 26, .03))
    ring(0, 0, 0, 0.01, .01, M["steel"], 8)
    rod((-36, -26, 0), (-36, -58, 0), 1.6, M["steel"])
    ball(-36, -59, 0, 3.6, M["glow"])


@part(turn=(38, 0, 0))
def outer_field():
    def field():
        for i in range(5):
            for j in range(5):
                x, y, old = (i - 2) * 30, (j - 2) * 30, abs(i - 2) < 2 and abs(j - 2) < 2
                box(x - 13.6, y - 13.6, 27.2, 27.2, -.08, 0 if old else .035, M["cast"] if old else M["steel"], .015)
                if not old:
                    tube([(x - 10, y - 10, .04), (x + 10, y - 10, .04), (x + 10, y + 10, .04), (x - 10, y + 10, .04)], 1, M["cyan"], .02, True)
                elif (i + j) % 2 == 0:
                    nugget(x, y, .06, 7, i * 5 + j)
        for x, y in ((-68, -68), (68, -68), (-68, 68), (68, 68)):
            rod((x, y, -.05), (x, y, .42), 3, M["yellow"])
            lathe([(0, .10), (6, .10), (6, .02), (4, 0), (0, 0)], x, y, M["glow"], 32, z=.42)
            lathe([(0, .07), (8, .02), (8, 0), (0, 0)], x, y, M["brass"], 32, z=.52)
    group(lambda: group(field, turn=(0, 0, 32)), turn=(-90, 0, 0))


@part(turn=(0, 0, 0))
def lookout():
    def tele():
        for a, b, r, mat in ((-92, -34, 9.5, "brass"), (-38, 16, 12.5, "brass"), (10, 74, 16, "wood")):
            rod((a, 0, 0), (b, 0, 0), r, M[mat], 48)
        for x, r in ((-92, 12), (-36, 14.5), (12, 18.5), (70, 19.5)):
            rod((x - 4, 0, 0), (x + 4, 0, 0), r, M["brass"], 48)
        rod((72, 0, 0), (82, 0, 0), 18, M["brass"], 48, r2=20)
        group(lambda: lathe([(17, 0), (0, .03)], 0, 0, M["blue"], 48), (81, 0, 0), (0, 90, 0))
    group(tele, (0, -22, 0), (0, 22, 15))
    lathe([(0, .1), (9, .1), (10, 0), (10, -.1), (0, -.1)], 0, 0, M["cast"], 40)
    rod((0, -8, 0), (0, 14, 0), 6, M["steel"])
    rod((0, 10, 0), (0, 20, 0), 10, M["brass"], 6)
    for x, z in ((-46, .1), (46, .1), (4, -.5)):
        rod((x * .1, 16, z * .1), (x, 82, z), 3.4, M["wood"], r2=2.6)
        ball(x, 82, z, 3.4, M["brass"])
    ring(0, 48, .02, 1, 1, M["steel"], 8)


_materials = C.materials
C.materials = lambda: (_materials(), extra())
C.run()
