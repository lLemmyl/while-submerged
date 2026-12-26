"""Rechnet die Bauteile der Bedienoberfläche (Bullauge, Bildschirm, Tasten, Zählwerke, Rohre ...) als 3D-Modelle.

Nur zum Entwickeln, braucht Blender ab 5.1: blender -b --factory-startup -P packaging/console.py -- ORDNER [NAMEN] [GENAUIGKEIT] [klein]
Mit „klein“ entstehen dieselben Teile für das kleine Boot der ersten Tage: cremeweißer Lack, Petrol wie sein Streifen, mattes Aluminium, Tasten aus weichem Kunststoff.
Danach macht packaging/console_cut.py daraus die Bilder in web/surfaces. Bausteine: parts.py. 100 Bildpunkte sind eine Einheit.
Das Licht kommt nur aus Richtungen, nie aus der Nähe. So sieht jedes Stück eines Rahmens gleich hell aus und lässt sich kacheln.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import parts as T
from parts import P, Nodes, box, corners, disc_picture, handwheel, lathe, metal, paint, plain, plate, rivet, rubber, screw, tube

A = sys.argv[sys.argv.index("--") + 1:]
OUT, ONLY, SAMPLES = os.path.abspath(A[0]), set(A[1].split(",")) if len(A) > 1 and A[1] != "alle" else None, int(A[2]) if len(A) > 2 else 96
SMALL = "klein" in A[3:]
os.makedirs(OUT, exist_ok=True)
M = {}


def grow(r, d):
    return (r[0] - d, r[1] - d, r[2] + 2 * d, r[3] + 2 * d)


def materials():
    M.update(
        wall=paint("wand", (.50, .60, .53), gloss=.34, wear=.55, grime=.5), cast=paint("guss", (.082, .108, .098), gloss=.36, wear=1.25),
        red=paint("rot", (.36, .018, .012), gloss=.2, wear=1.0, brush=False, coat=.6), green=paint("gruen", (.02, .13, .055), gloss=.22, wear=1.0, brush=False, coat=.6),
        brass=metal("messing", (.72, .47, .17), .27, tarnish=(.10, .06, .02)), steel=metal("stahl", (.50, .49, .46), .34, tarnish=(.06, .05, .04)), copper=metal("kupfer", (.62, .28, .13), .33, tarnish=(.07, .09, .06)),
        go=metal("messing taste", (.72, .47, .17), .27, tarnish=(.10, .06, .02)), dark=plain("schwarz", (.006, .006, .006), .7), gum=rubber("gummi"), bak=plain("bakelit", (.030, .021, .016), .3, coat=.7), stop=plain("bakelit rot", (.27, .016, .010), .3, coat=.7), screen=plain("schirm", (.004, .006, .006), .35))


def small():
    M.update(
        wall=paint("wand", (.70, .69, .60), gloss=.40, wear=.16, grime=.16, brush=False), cast=paint("rahmen", (.016, .098, .122), gloss=.42, wear=.35, grime=.2, brush=False),
        red=plain("griff", (.80, .20, .015), .42, coat=.25), green=plain("griff an", (.02, .30, .20), .42, coat=.25), go=plain("taste start", (.86, .34, .018), .40, coat=.3),
        brass=metal("aluminium", (.66, .67, .66), .34, scratch=(.05, 1, 1), scale=22), copper=plain("schlauch", (.020, .135, .165), .38, coat=.3), bak=plain("taste", (.040, .050, .054), .52), stop=plain("taste stopp", (.50, .026, .014), .42, coat=.25))


def sky():
    """Weiches Licht von links oben wie von einer Lampe unter der Decke, dazu ein heller Streifen, der sich in Messing und Lack spiegelt."""
    w = bpy.data.worlds.new("licht")
    T.scene.world = w
    w.use_nodes = True
    t = w.node_tree
    t.nodes.clear()
    out, bg, geo = t.nodes.new("ShaderNodeOutputWorld"), t.nodes.new("ShaderNodeBackground"), t.nodes.new("ShaderNodeTexCoord")
    total = None
    for way, near, far, color, power in (((-.42, .62, .66), .80, .985, (1, .89, .74), 2.7), ((.75, .25, .6), .86, .99, (.62, .86, 1), .5), ((0, -.8, .6), .88, .99, (1, .70, .40), .34), ((0, 0, 1), -.2, 1.0, (.72, .90, .86), .10)):
        l = math.sqrt(sum(c * c for c in way))
        dot = t.nodes.new("ShaderNodeVectorMath")
        dot.operation = "DOT_PRODUCT"
        t.links.new(geo.outputs["Generated"], dot.inputs[0])
        dot.inputs[1].default_value = tuple(c / l for c in way)
        ramp = t.nodes.new("ShaderNodeMapRange")
        ramp.interpolation_type = "SMOOTHSTEP"
        t.links.new(dot.outputs["Value"], ramp.inputs[0])
        ramp.inputs[1].default_value, ramp.inputs[2].default_value, ramp.inputs[4].default_value = near, far, power
        c = t.nodes.new("ShaderNodeVectorMath")
        c.operation = "SCALE"
        c.inputs[0].default_value = color
        t.links.new(ramp.outputs[0], c.inputs["Scale"])
        if total:
            add = t.nodes.new("ShaderNodeVectorMath")
            t.links.new(total.outputs[0], add.inputs[0])
            t.links.new(c.outputs[0], add.inputs[1])
            total = add
        else:
            total = c
    t.links.new(total.outputs[0], bg.inputs[0])
    t.links.new(bg.outputs[0], out.inputs[0])
    for turn, color, power, soft in (((math.radians(42), math.radians(-26), 0), (1, .91, .78), 1.45, 9), ((math.radians(-30), math.radians(40), 0), (.5, .8, 1), .12, 30)):
        s = bpy.data.lights.new("sonne", "SUN")
        s.color, s.energy, s.angle = color, power, math.radians(soft)
        ob = T.link(bpy.data.objects.new("sonne", s))
        ob.rotation_euler = (-turn[0], turn[1], 0)


def shoot(name, w, h, scale=2, floor=True):
    if floor:   # fängt nur den Schatten auf
        f = box(-400, -400, w + 800, h + 800, -.05, 0, plain("boden", (.5, .5, .5), .9), .001, 1)
        f.is_shadow_catcher = True
    cam = bpy.data.cameras.new("cam")
    ob = T.link(bpy.data.objects.new("cam", cam))
    ob.location, cam.type, cam.ortho_scale, cam.clip_end = (w / 200, -h / 200, 30), "ORTHO", max(w, h) / 100, 100
    T.scene.camera = ob
    r, c = T.scene.render, T.scene.cycles
    r.engine, r.resolution_x, r.resolution_y, r.resolution_percentage = "CYCLES", round(w * scale), round(h * scale), 100
    r.film_transparent, r.filepath = True, f"{OUT}/{name}.png"
    r.image_settings.file_format, r.image_settings.color_mode = "PNG", "RGBA"
    c.samples, c.use_denoising, c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transparent_max_bounces, c.sample_clamp_indirect = SAMPLES, True, 6, 3, 3, 8, 4
    T.scene.view_settings.view_transform, T.scene.view_settings.look = "AgX", "AgX - Medium High Contrast"
    bpy.ops.render.render(write_still=True)
    print("FERTIG", name, flush=True)


JOBS = {}


def job(f):
    JOBS[f.__name__] = f
    return f


# ------------------------------------------------------------------ Wand und Fenster
@job
def wall():
    box(-100, -100, 960, 960, -.2, 0, M["wall"], .001, 1)
    shoot("wall", 640, 640, floor=False)


@job
def porthole():
    """Ecke 150, dazwischen zwei Schrauben auf 184 Bildpunkten"""
    n, r = 484, 84
    win = (44, 44, n - 88, n - 88)
    plate(corners(-40, -40, n + 80, n + 80, 4), [corners(*grow(win, 24), r + 24)], -.25, 0, M["wall"], .03)
    plate(corners(*grow(win, 23), r + 23), [corners(*grow(win, 2), r + 2)], -.02, .17, M["cast"], .05)
    plate(corners(*grow(win, 9), r + 9), [corners(*grow(win, -3), r - 3)], .0, .23, M["brass"], .03)
    tube([(x, y, .03) for x, y in corners(*grow(win, -4), r - 4, 20)], 5, M["gum"], .01, True)
    bolts = [(150 + 46 + 92 * k, y) for k in range(2) for y in (28, n - 28)]
    bolts += [(y, x) for x, y in bolts]
    m = r + 16
    for cx, cy, s in ((44 + r, 44 + r, 180), (n - 44 - r, 44 + r, 270), (n - 44 - r, n - 44 - r, 0), (44 + r, n - 44 - r, 90)):
        for a in (22.5, 67.5):
            t = math.radians(s + a)
            bolts.append((cx + math.cos(t) * m, cy + math.sin(t) * m))
    for x, y in bolts:
        screw(x, y, .165, M["steel"], M["dark"], 6.2, "hex")
    shoot("porthole", n, n, floor=False)


@job
def screen():
    n = 240
    win = (26, 26, n - 52, n - 52)
    plate(corners(*grow(win, 22), 40), [corners(*grow(win, 2), 22)], 0, .18, M["cast"], .055)
    tube([(x, y, .10) for x, y in corners(*grow(win, 0), 20, 12)], 6, M["gum"], .01, True)
    for x, y in [(n / 2, 13), (n / 2, n - 13), (13, n / 2), (n - 13, n / 2)] + [(a, b) for a in (21, n - 21) for b in (21, n - 21)]:
        screw(x, y, .175, M["steel"], M["dark"], 5.2)
    shoot("screen", n, n)


@job
def card():
    """Messingrahmen, darin liegt das Papier"""
    n = 180
    win = (22, 22, n - 44, n - 44)
    plate(corners(*grow(win, 15), 18), [corners(*win, 9)], 0, .085, M["brass"], .024)
    for a in (15.5, n - 15.5):
        for b in (15.5, n - 15.5):
            screw(a, b, .08, M["brass"], M["dark"], 4.2)
    shoot("card", n, n)


@job
def sheet():
    """Rahmen der Fenster: dicker Guss mit einer Messingkante innen"""
    n = 300
    win = (40, 40, n - 80, n - 80)
    plate(corners(*grow(win, 32), 30), [corners(*win, 8)], 0, .22, M["cast"], .06)
    plate(corners(*grow(win, 5), 12), [corners(*grow(win, -3), 6)], .0, .26, M["brass"], .024)
    for x, y in [(k, e) for k in (n / 2,) for e in (21, n - 21)] + [(e, k) for k in (n / 2,) for e in (21, n - 21)] + [(a, b) for a in (25, n - 25) for b in (25, n - 25)]:
        screw(x, y, .215, M["steel"], M["dark"], 7, "hex")
    shoot("sheet", n, n)


# ------------------------------------------------------------------ Tasten: ein Stahlrand, darin der Knopf aus Bakelit
def button(name, mat, high, rim=True):
    n = 96
    k = (10, 10, n - 20, n - 20)
    if rim:
        box(*grow(k, 3), -.06, .012, M["dark"], .01)
        tube([(x, y, .03) for x, y in corners(*grow(k, 4.6), 12, 8)], 3.3, M["steel"], .01, True)
    box(*k, -.10, high, M[mat] if mat in M else mat, .055, 7)
    shoot(name, n, n)


for _name, _mat, _high in (("key", "bak", .16), ("key-down", "bak", .03), ("go", "go", .16), ("go-down", "go", .03), ("halt", "stop", .16), ("halt-down", "stop", .03)):
    JOBS[_name] = lambda n=_name, m=_mat, h=_high: button(n, m, h)


@job
def slot():
    """Kleiner Schirm in einem Stahlrand: Reiter, Zählwerk"""
    n = 96
    k = (10, 10, n - 20, n - 20)
    plate(corners(*grow(k, 7), 13), [corners(*k, 7)], 0, .06, M["steel"], .02)
    box(*grow(k, 2), -.06, .006, M["screen"], .004, 1)
    shoot("slot", n, n)


def rim(name, wide, mat):
    n = 96
    k = (10, 10, n - 20, n - 20)
    plate(corners(*grow(k, wide), 6 + wide), [corners(*k, 7)], 0, .07, M[mat], .022)
    shoot(name, n, n)


@job
def niche():
    """Derselbe Stahlrand ohne Schirm darin: die Fächer der Werkzeugwand"""
    rim("niche", 7, "steel")


@job
def lip():
    """Messingrand der Leuchttafel mit dem Auftrag"""
    rim("lip", 5.5, "brass")


@job
def counter():
    n = 140
    plate(corners(8, 6, n - 16, n - 18, 13), [], 0, .24, M["cast"], .05)
    for x in (17.5, n - 17.5):
        for y in (15.5, n - 21.5):
            screw(x, y, .235, M["steel"], M["dark"], 3.5)
    shoot("counter", n, n)


@job
def flap():
    """Ein Fallblatt: oben und unten je eine Klappe, dazwischen die Achse. Unten schauen die Kanten der Blätter darunter hervor"""
    w, h = 60, 92
    leaf = plain("blatt", (.022, .023, .023), .42, coat=.25)
    box(-20, -20, w + 40, h + 40, -.2, -.1, M["dark"], .001, 1)
    for k in range(4):
        box(3 + k * .6, 46, w - 6 - k * 1.2, 43.5 - 2.6 * k, -.08 + .02 * k, -.062 + .02 * k, leaf, .012, 3)
    top = box(3, 3.5, w - 6, 41, .0, .02, leaf, .02, 3)
    top.rotation_euler = (math.radians(-1.6), 0, 0)
    for x in (0, w - 5):
        box(x, 41, 5, 8, -.05, .09, M["brass"], .012, 3)
    shoot("flap", w, h, 4, floor=False)


# ------------------------------------------------------------------ Schalttafel der Upgrades: Mosaik aus kleinen Kacheln wie in echten Leitständen, darauf Module, Schilder, Lampen
@job
def mosaic():
    """8 x 8 Kacheln, wiederholt sich genau: Alles, was sich unterscheidet, wiederholt sich mit"""
    u, pick = 44, random.Random(4)
    tone = [plain(f"kachel{k}", tuple(c * f for c in (.60, .63, .52)), .42, coat=.25) for k, f in enumerate((.93, .97, 1, 1.03, 1.06))]
    kind = [[pick.choice(tone) for _ in range(8)] for _ in range(8)]
    box(-200, -200, 760, 760, -.3, -.012, plain("fuge", (.10, .105, .09), .8), .001, 1)
    for y in range(-2, 10):
        for x in range(-2, 10):
            box(x * u + .5, y * u + .5, u - 1, u - 1, -.1, .012, kind[y % 8][x % 8], .022, 3)
    shoot("mosaic", 8 * u, 8 * u, floor=False)


@job
def module():
    """Aufgeschraubte Platte einer Station"""
    n = 140
    plate(corners(8, 7, n - 16, n - 17, 9), [], 0, .13, paint("modul", (.71, .70, .60), gloss=.3, wear=.55, grime=.4), .03)
    for x in (18.5, n - 18.5):
        for y in (17, n - 21):
            screw(x, y, .125, M["steel"], M["dark"], 4.6)
    shoot("module", n, n)


@job
def cover():
    """Blindabdeckung: hier kommt später etwas hin"""
    n = 140
    plate(corners(8, 7, n - 16, n - 17, 9), [], 0, .09, metal("blech", (.44, .45, .43), .42, scratch=(.05, 1, 1), scale=18, tarnish=(.10, .10, .09)), .02)
    for x in (18.5, n - 18.5):
        for y in (17, n - 21):
            screw(x, y, .085, M["steel"], M["dark"], 4.6)
    shoot("cover", n, n)


def label(name, color):
    w, h = 170, 50
    plate(corners(4, 4, w - 8, h - 9, 5), [], 0, .07, plain(name, color, .3, coat=.6), .018)
    for x in (17, w - 17):
        screw(x, h / 2 - .5, .066, M["steel"], M["dark"], 5)
    shoot(name, w, h)


JOBS["label"] = lambda: label("label", (.012, .013, .013))
JOBS["label-white"] = lambda: label("label-white", (.72, .69, .58))


def bulb(name, color, power):
    """Kontrolllampe: verchromte Fassung, darin eine geriffelte Linse"""
    n = 88   # rundherum Platz, damit der Schatten ganz auf dem Bild ist
    lathe([(17, .02), (25, .02), (26.5, .06), (26.5, .14), (24, .20), (20, .20), (18.5, .15), (18.5, .05)], n / 2, n / 2, M["steel"], 96)
    lens = plain(name, color, .16, coat=1, emission=color if power else None, power=power)
    lathe([(0, .36), (6, .352), (12, .32), (16, .26), (18.5, .16), (18.5, .04)], n / 2, n / 2, lens, 64)
    shoot(name, n, n, 3)


JOBS["bulb"] = lambda: bulb("bulb", (.05, .058, .054), 0)
JOBS["bulb-green"] = lambda: bulb("bulb-green", (.01, .72, .13), 1.0)
JOBS["bulb-amber"] = lambda: bulb("bulb-amber", (1, .33, .008), 1.25)


def tap(name, lit):
    """Eine Kachel mit dem Zeichen für ein Ventil. Offen leuchtet es grün"""
    n = 44
    box(.7, .7, n - 1.4, n - 1.4, -.1, .05, plain("feld", (.80, .79, .70), .4, coat=.3), .022, 3)
    lathe([(0, .09), (15.5, .09), (16.5, .075), (16.5, .02)], n / 2, n / 2, plain("scheibe", (.02, .75, .25), .25, coat=.8, emission=(.01, .62, .12), power=.5) if lit else plain("scheibe aus", (.62, .61, .54), .35, coat=.5), 64)
    lathe([(14.5, .07), (17.5, .07), (17.5, .12), (14.5, .12), (14.5, .07)], n / 2, n / 2, M["dark"], 64)
    for s in (-1, 1):
        plate([(n / 2, n / 2 + .4 * s), (n / 2 + s * 11, n / 2 - 8.5 * s), (n / 2 + s * 11, n / 2 + 8.5 * s)][::1], [], .08, .13, M["dark"], .006)
    shoot(name, n, n, 3, floor=False)


JOBS["tap"] = lambda: tap("tap", False)
JOBS["tap-on"] = lambda: tap("tap-on", True)


# ------------------------------------------------------------------ Einzelteile
@job
def gauge():
    n, c = 180, 90
    lathe([(50, .02), (74, .02), (77, .05), (77, .16), (73, .24), (67, .27), (62, .25), (60, .18), (60, .10)], c, c, M["brass"], 128)
    disc_picture(c, c, 61, .11, T.picture("blatt", f"{OUT}/dial.png", rough=.5))
    shoot("gauge", n, n)


@job
def needle():
    m = plain("zeiger", (.86, .82, .7), .4)
    plate([(90 - 13, 87.4), (90 + 44, 88.9), (90 + 44, 91.1), (90 - 13, 92.6)], [], .02, .05, m, .008)
    lathe([(0, .10), (5, .095), (7, .07), (7, 0)], 90, 90, M["brass"], 48)
    shoot("needle", 180, 180)


def cage(x, y, glow):
    lathe([(0, .02), (40, .02), (42, .05), (42, .12), (38, .17), (30, .19), (0, .19)], x, y, M["cast"], 96)
    bulb = plain("birne", (1, .8, .5), .4, emission=(1, .60, .25), power=5.5) if glow else plain("birne aus", (.42, .37, .28), .18, coat=.9)
    lathe([(0, .42), (10, .41), (20, .36), (26, .26), (28, .12), (28, 0)], x, y, bulb, 64, z=.10)
    for k in range(3):
        t = k * math.pi / 3
        c, s = math.cos(t), math.sin(t)
        tube([(x + c * 33, y + s * 33, .16), (x + c * 31, y + s * 31, .50), (x, y, .62), (x - c * 31, y - s * 31, .50), (x - c * 33, y - s * 33, .16)], 2.1, M["steel"], .2)
    lathe([(33 + 2.4 * math.cos(a), .35 + .024 * math.sin(a)) for a in (2 * math.pi * k / 12 for k in range(13))], x, y, M["steel"], 96)


JOBS["lamp"] = lambda: (cage(60, 60, False), shoot("lamp", 120, 120))
JOBS["lamp-on"] = lambda: (cage(60, 60, True), shoot("lamp-on", 120, 120))


@job
def valve():
    handwheel(65, 65, .10, 44, M["red"], M["brass"], 5, 6, .3)
    shoot("valve", 130, 130)


@job
def pipes():
    """Zwei Rohre nebeneinander, die unendlich weiterlaufen, mit einer Schelle je 400 Bildpunkte"""
    tube([(-60, 20, .18), (660, 20, .18)], 7.5, M["copper"], .1)
    tube([(-60, 44, .15), (660, 44, .15)], 6, M["wall"], .1)
    for k in (300,):
        box(k - 7, 5, 14, 54, .02, .30, M["steel"], .03)
        for y in (10, 54):
            screw(k, y, .295, M["brass"], M["dark"], 3.4)
    shoot("pipes", 600, 66)


@job
def riser():
    """Dieselben Rohre senkrecht, an der Naht zwischen Fenster und Pult"""
    tube([(40, -60, .18), (40, 660, .18)], 7.5, M["copper"], .1)
    tube([(16, -60, .15), (16, 660, .15)], 6, M["wall"], .1)
    for k in (300,):
        box(1, k - 7, 54, 14, .02, .30, M["steel"], .03)
        for x in (6, 50):
            screw(x, k, .295, M["brass"], M["dark"], 3.4)
    shoot("riser", 56, 600)


@job
def bend():
    """Die Ecke dazwischen"""
    tube([(-60, 20, .18), (40, 20, .18), (40, 260, .18)], 7.5, M["copper"], .22)
    tube([(-60, 44, .15), (16, 44, .15), (16, 260, .15)], 6, M["wall"], .13)
    shoot("bend", 56, 120)


def lever(name, on):
    plate(corners(6, 6, 52, 30, 14), [], 0, .05, M["steel"], .02)
    lathe([(10, .04), (10, .10), (7.5, .13), (7, .06)], 32, 21, M["steel"], 6)
    d = 1 if on else -1
    tube([(32, 21, .06), (32 + d * 9, 21, .28), (32 + d * 13, 21, .36)], 3.4, M["brass"], .1)
    lathe([(0, .055), (3, .05), (5.4, .03), (6, 0), (5.4, -.03), (3, -.05), (0, -.055)], 32 + d * 14, 21, M["green"] if on else M["bak"], 32, z=.37)
    shoot(name, 64, 42)


JOBS["lever-off"], JOBS["lever-on"] = lambda: lever("lever-off", False), lambda: lever("lever-on", True)


@job
def knob():
    """Griff der Schieberegler"""
    box(8, 6, 20, 32, .02, .20, M["bak"], .05, 6)
    box(16.8, 9, 2.4, 26, .19, .206, plain("strich", (.85, .8, .66), .4), .002, 1)
    shoot("knob", 36, 46)


def run():
    for name, build in JOBS.items():
        if ONLY and name not in ONLY:
            continue
        T.reset()
        T.scene = bpy.context.scene
        T._shared.clear()
        random.seed(name)
        materials()
        if SMALL:
            small()
        sky()
        build()


if __name__ == "__main__":
    run()
