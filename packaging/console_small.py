"""Die Bauteile für das kleine Boot der ersten Tage: selbst gebaut aus Sperrholz, Aluprofilen, schwarzem Kunststoff, Gewebeband und Knöpfen aus der Spielhalle.

Gehört zu console.py (dort mit „klein“ aufrufen). Jedes Teil hat genau die Maße seines Gegenstücks in der Meridian, damit beim Umzug nichts verrutscht.
"""
import math
import random

import bmesh
import bpy
import parts as T
from parts import Nodes, P, box, corners, disc_picture, lathe, metal, plain, plate, rubber, screw, smooth, tube


def grow(r, d):
    return (r[0] - d, r[1] - d, r[2] + 2 * d, r[3] + 2 * d)


def wood(name, a=(.60, .40, .21), b=(.40, .235, .105)):
    """Birkensperrholz, geölt: lange Maserung, dunkle Kanten"""
    n = Nodes(name)
    grain, fine, big = n.noise(1.6, 10, .66, stretch=(.16, 2.6, 1), dist=1.6), n.noise(30, 5, .6, stretch=(.05, 1, 1)), n.noise(.9, 6, .6)
    c = n.mix(n.ramp(grain, .38, .66), a, b)
    c = n.mix(n.math("MULTIPLY", n.ramp(fine, .5, .72), .35), c, tuple(k * .5 for k in b))
    c = n.mix(n.math("MULTIPLY", n.ramp(big, .5, .8), .35), c, tuple(k * .62 for k in a))
    c = n.mix(n.math("MULTIPLY", n.cavity(.35), .9, True), c, (.05, .026, .012))
    return n.done(c, 0, n.math("ADD", n.math("MULTIPLY", fine, .25), .32), n.math("ADD", n.math("MULTIPLY", grain, .4), n.math("MULTIPLY", fine, .5)), .14, coat=.12, coat_rough=.35)


def plastic(name, color, rough=.34, grain=140, dirt=.7, coat=.15, scuff=.25):
    """Kunststoff: feine Narbung, Schmutz in den Ecken, blank gescheuerte Kanten"""
    n = Nodes(name)
    g, big = n.noise(grain, 3, .5), n.noise(2.0, 9, .7)
    c = n.mix(n.ramp(big, .3, .75), tuple(k * .88 for k in color), color)
    c = n.mix(n.math("MULTIPLY", n.edge(.05, 5), scuff, True), c, tuple(min(1, k * 1.35 + .10) for k in color))
    c = n.mix(n.math("MULTIPLY", n.cavity(.35), dirt, True), c, tuple(k * .22 + .008 for k in color))
    return n.done(c, 0, n.math("ADD", n.math("MULTIPLY", n.ramp(n.noise(6, 10, .75), .3, .8), .22), rough - .08), g, .10, coat=coat, coat_rough=.2)


def paper(name, a=(.62, .60, .54), b=(.74, .72, .66)):
    n = Nodes(name)
    return n.done(n.mix(n.ramp(n.noise(4, 9, .7), .3, .75), a, b), 0, .82, n.noise(110, 4, .6), .10)


def materials(M):
    case = plastic("huelle", (.035, .038, .042), .5, 80, coat=.05)
    alu = metal("alu", (.50, .51, .52), .36, scratch=(.05, 1, 1), scale=30, bump=.05, tarnish=(.03, .032, .035))
    M.update(
        wall=wood("sperrholz"), cast=case, case=case, alu=alu, brass=alu, steel=metal("stahl", (.62, .61, .59), .28), zinc=metal("zink", (.45, .36, .20), .36),
        red=plastic("griff", (.62, .035, .015), .34, 90, coat=.3), green=plain("griff an", (.02, .30, .20), .42, coat=.25),
        go=plain("bernstein", (.95, .42, .04), .30, coat=.5), stop=plain("rot", (.66, .035, .015), .28, coat=.4), ivory=plain("elfenbein", (.72, .68, .58), .32, coat=.4), blue=plain("blau", (.02, .20, .36), .30, coat=.4),
        bak=plastic("taste", (.040, .043, .048), .40, 90, coat=.25), copper=case, tape=plastic("gewebeband", (.80, .46, .02), .40, 60, coat=0, scuff=.05), strap=rubber("gurt", (.10, .012, .008), .75), note=paper("karte"))


def tape(x, y, w, h, z, mat, turn=0):
    """Streifen Gewebeband: gezackte Enden, liegt leicht wellig auf"""
    me, bm, nx, ny, vs = bpy.data.meshes.new("band"), bmesh.new(), 40, 6, []
    for i in range(nx + 1):
        for j in range(ny + 1):
            jag = (random.random() - .5) * 3.2 if i in (0, nx) else 0
            vs.append(bm.verts.new((((i / nx - .5) * w + jag) / 100, (j / ny - .5) * h / 100, .004 * math.sin(i * .9 + j) + .003 * random.random())))
    for i in range(nx):
        for j in range(ny):
            k = i * (ny + 1) + j
            bm.faces.new((vs[k], vs[k + ny + 1], vs[k + ny + 2], vs[k + 1]))
    bm.to_mesh(me)
    bm.free()
    ob = T.link(bpy.data.objects.new("band", me))
    me.materials.append(mat)
    ob.modifiers.new("dick", "SOLIDIFY").thickness = .008
    ob.location, ob.rotation_euler.z = P(x + w / 2, y + h / 2, z), turn
    return smooth(ob)


def allen(x, y, z, M, r=7):
    lathe([(r * 1.5, -.01), (r * 1.5, .003), (r * 1.02, .003)], x, y, M["dark"], 40, z=z)
    lathe([(r, 0), (r, .05), (r * .88, .065), (r * .52, .065)], x, y, M["steel"], 40, z=z)
    lathe([(r * .56, .064), (r * .5, .01), (0, .01)], x, y, M["dark"], 6, z=z).rotation_euler.z = random.random()


WIRES = ((.45, .03, .02), (.02, .10, .30), (.50, .36, .02), (.03, .03, .035))


def wires():
    return [plastic(f"draht{i}", c, .4, 60, coat=0) for i, c in enumerate(WIRES)]


def jobs(M, shoot):
    """Nur was anders gebaut ist. Alles Übrige nimmt das Teil der Meridian in diesen Werkstoffen"""
    made = {}

    def job(f):
        made[f.__name__.replace("_", "-")] = f
        return f

    @job
    def porthole():
        """Ein Ring aus Aluminium mit vielen Schrauben, nicht jede ist noch die erste"""
        n, r, win = 484, 84, (44, 44, 396, 396)
        plate(corners(-40, -40, n + 80, n + 80, 4), [corners(*grow(win, 12), r + 12)], -.34, 0, M["wall"], .02)
        plate(corners(*grow(win, 25), r + 25), [corners(*grow(win, 3), r + 3)], .0, .09, M["alu"], .022)
        for off, thick, z in ((0, 6.5, .02), (-5, 5, -.04)):
            tube([(x, y, z) for x, y in corners(*grow(win, off), r + off, 20)], thick, M["gum"], .01, True)
        bolts = [(150 + 46 + 92 * k, y) for k in range(2) for y in (29.5, n - 29.5)]
        bolts = [(x, y, "steel") for x, y in bolts + [(y, x) for x, y in bolts]]
        m = r + 14.5
        for k, (cx, cy, s) in enumerate(((44 + r, 44 + r, 180), (n - 44 - r, 44 + r, 270), (n - 44 - r, n - 44 - r, 0), (44 + r, n - 44 - r, 90))):
            for i, a in enumerate((22.5, 67.5)):
                t = math.radians(s + a)
                bolts.append((cx + math.cos(t) * m, cy + math.sin(t) * m, "zinc" if (k + i) % 3 == 1 else "steel"))
        for x, y, mat in bolts:
            screw(x, y, .088, M[mat], M["dark"], 6.6, "hex")
        shoot("porthole", n, n, floor=False)

    @job
    def screen():
        """Ein Tablet in einer dicken Gummihülle, die Ecken besonders gut gepolstert"""
        n, win = 240, (26, 26, 188, 188)
        plate(corners(*grow(win, 20), 30), [corners(*grow(win, -4), 9)], 0, .24, M["case"], .075)
        for x in (23, n - 23):
            for y in (23, n - 23):
                plate(corners(x - 20, y - 20, 40, 40, 18), [], 0, .31, M["case"], .09)
        shoot("screen", n, n)

    @job
    def card():
        n, win = 180, (22, 22, 136, 136)
        plate(corners(*grow(win, 15), 10), [corners(*win, 5)], 0, .06, M["alu"], .015)
        for a in (14.5, n - 14.5):
            for b in (14.5, n - 14.5):
                allen(a, b, .058, M, 4)
        shoot("card", n, n)

    @job
    def sheet():
        """Rahmen der Fenster: Aluprofil mit Nut, an den Ecken schwarze Winkel"""
        n, win = 300, (40, 40, 220, 220)
        plate(corners(*grow(win, 31), 8), [corners(*win, 4)], 0, .20, M["alu"], .03)
        plate(corners(*grow(win, 19.5), 5), [corners(*grow(win, 12.5), 3)], .19, .2035, M["dark"], .001)
        for sx in (0, 1):
            for sy in (0, 1):
                f = lambda x, y: (n - x if sx else x, n - y if sy else y)
                pts = [f(*p) for p in ((8, 8), (72, 8), (72, 39), (39, 39), (39, 72), (8, 72))]
                plate(pts if sx == sy else pts[::-1], [], .0, .25, M["case"], .03)
                for x, y in ((57, 24), (24, 57)):
                    allen(*f(x, y), .245, M, 5)
        shoot("sheet", n, n)

    def key(name, mat, high):
        """Gewölbte Kappe in einem Schraubring"""
        n, k, r = 96, (11, 11, 74, 74), 21
        plate(corners(*grow(k, 7), r + 7), [corners(*k, r)], -.01, .085, M["case"], .035)
        plate(corners(*grow(k, -1.5), r - 1.5), [], -.3, high, M[mat], .11)
        box(*grow(k, 2), -.4, -.3, M["dark"], .01)
        shoot(name, n, n)

    for name, mat in (("key", "bak"), ("go", "go"), ("halt", "stop"), ("step", "ivory"), ("help", "blue")):
        made[name] = lambda a=name, m=mat: key(a, m, .19)
        made[f"{name}-down"] = lambda a=name, m=mat: key(f"{a}-down", m, .09)

    def rim(name, wide, filled):
        n, k = 96, (10, 10, 76, 76)
        plate(corners(*grow(k, wide), 9), [corners(*k, 5)], 0, .06, M["case"], .02)
        if filled:
            box(*grow(k, 2), -.06, .006, M["screen"], .004, 1)
        shoot(name, n, n)

    made["slot"], made["niche"], made["lip"] = lambda: rim("slot", 7, True), lambda: rim("niche", 7, False), lambda: rim("lip", 5.5, False)

    @job
    def counter():
        """Gehäuse der Leuchtziffern, an den Seiten festgeschraubt"""
        n = 140
        plate(corners(8, 6, n - 16, n - 18, 9), [], 0, .20, M["case"], .04)
        for x in (17, n - 17):
            for y in (15, n - 21):
                allen(x, y, .195, M, 2.9)
        shoot("counter", n, n)

    @job
    def flap():
        """Rotes Glas, dahinter sitzen die Leuchtziffern"""
        box(-20, -20, 100, 132, -.2, 0, plain("rotglas", (.030, .004, .003), .25, coat=.3), .001, 1)
        shoot("flap", 60, 92, 4, floor=False)

    @job
    def note():
        """Karte mit dem Auftrag, einfach aufs Holz geklebt"""
        box(-100, -100, 960, 960, -.2, 0, M["note"], .001, 1)
        shoot("note", 640, 640, floor=False)

    def strip(name, turn):
        tape(14, 33, 92, 34, .03, M["tape"], turn)
        shoot(name, 120, 100)

    made["tape-a"], made["tape-b"] = lambda: strip("tape-a", .62), lambda: strip("tape-b", -.55)

    def tie(x, y, w, h):
        box(x, y, w, h, .0, .15, plain("binder", (.55, .55, .52), .4), .02)

    LANES = (13, 21.5, 30, 38.5)

    @job
    def pipes():
        """Kabel statt Rohre, alle 264 Punkte hält sie ein Binder"""
        for i, (y, mat) in enumerate(zip(LANES, wires())):
            tube([(-60, y, .06), (150, y + (1.2 if i % 2 else -1), .06 + .012 * (i % 2)), (300, y, .06), (450, y - (1 if i % 2 else -1.4), .06), (600, y, .06), (660, y, .06)], 3.6, mat, 1.2)
        tie(296, 7, 9, 38)
        box(293, 1, 15, 11, .0, .19, plain("schloss", (.55, .55, .52), .4), .02)
        shoot("pipes", 600, 66)

    def profile(y0, y1):
        box(3, y0, 27, y1 - y0, -.05, .16, M["alu"], .02)
        box(12.5, y0, 8, y1 - y0, .155, .1645, M["dark"], .001, 1)

    @job
    def riser():
        """An der Naht läuft ein Aluprofil, daneben gehen die Kabel nach unten"""
        profile(-60, 660)
        for i, (y, mat) in enumerate(zip(LANES, wires())):
            x = 53 - i * 5.6
            tube([(x, -60, .06), (x, 150, .07), (x + .8 * (-1) ** i, 300, .06), (x, 450, .07), (x, 660, .06)], 2.6, mat, 1.2)
        tie(33, 296, 23, 8)
        shoot("riser", 56, 600)

    @job
    def bend():
        profile(9, 260)
        box(.5, 5, 32, 9, -.05, .175, M["case"], .03)   # Endkappe
        for i, (y, mat) in enumerate(zip(LANES, wires())):
            x = 53 - i * 5.6
            tube([(-60, y, .06), (-20, y, .10), (0, y, .24), (x - 14 + i * 2, y, .24), (x, y + 2, .22), (x, y + 24, .14), (x, 70 + i * 4, .06), (x, 260, .06)], 3.0, mat, .10)
        shoot("bend", 56, 120)

    @job
    def gauge():
        """Anzeige auf einem eigenen Blech"""
        n, c = 180, 90
        plate(corners(17, 17, 146, 146, 15), [], .0, .035, M["alu"], .012)
        lathe([(50, .02), (71, .02), (74, .06), (74, .15), (70, .22), (65, .24), (61, .22), (59.5, .16), (59.5, .08)], c, c, M["case"], 128)
        disc_picture(c, c, 60.5, .09, T.picture("blatt", f"{T.OUT}/dial.png", rough=.5, glow=.5))
        for a in (28, n - 28):
            for b in (28, n - 28):
                allen(a, b, .033, M, 4.2)
        shoot("gauge", n, n)

    @job
    def needle():
        plate([(90 - 13, 87.2), (90 + 46, 88.8), (90 + 46, 91.2), (90 - 13, 92.8)], [], .02, .05, plain("zeiger", (1, .32, .04), .35, emission=(1, .30, .03), power=.5), .008)
        lathe([(0, .10), (6, .095), (8, .07), (8, 0)], 90, 90, M["case"], 48)
        shoot("needle", 180, 180)

    @job
    def valve():
        """Sterngriff zum Verstellen"""
        c, pts = 65, []
        for k in range(180):
            t = 2 * math.pi * k / 180
            d = 38 + 7.5 * math.cos(5 * t)
            pts.append((c + math.cos(t) * d, c + math.sin(t) * d))
        lathe([(0, .02), (24, .02), (24, .14), (0, .14)], c, c, M["case"], 64)
        plate(pts, [], .12, .42, M["red"], .10)
        lathe([(0, .45), (13, .45), (16, .42), (16, .38)], c, c, M["case"], 64)
        allen(c, c, .44, M, 6)
        shoot("valve", 130, 130)

    @job
    def knob():
        box(8, 6, 20, 32, .02, .20, M["case"], .06, 6)
        box(16.8, 9, 2.4, 26, .19, .206, plain("strich", (.95, .42, .04), .4), .002, 1)
        shoot("knob", 36, 46)

    return made
