"""Zeichnet das App-Icon als 3D-Szene. Braucht Python 3.11 und Blender als Paket (bpy 5.0).
Danach macht finish.py daraus die fertigen Dateien. Aufruf: python scene.py ZIEL.png [GRÖSSE] [PROBEN] [klein]   (klein: näher dran, für 16 bis 32 Pixel)"""
import math
import random
import sys

import bpy
from mathutils import Vector

OUT, SIZE, SAMPLES = sys.argv[1], int((sys.argv[2:3] or [1024])[0]), int((sys.argv[3:4] or [256])[0])
SMALL = "klein" in sys.argv
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


# ---------- Werkstoffe ----------
def material(name, color=(1, 1, 1), **inputs):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    for key, value in inputs.items():
        b.inputs[key.replace("_", " ")].default_value = value
    return m


def glow(name, color, strength):
    return material(name, (0, 0, 0), Emission_Color=(*color, 1), Emission_Strength=strength)


def paint(name, color):
    """Autolack: leichte Unebenheit unter einer glatten Klarlackschicht."""
    m = material(name, color, Roughness=.32, Coat_Weight=1.0, Coat_Roughness=.03, Specular_IOR_Level=.6)
    t = m.node_tree
    noise, bump = t.nodes.new("ShaderNodeTexNoise"), t.nodes.new("ShaderNodeBump")
    noise.inputs["Scale"].default_value = 260
    bump.inputs["Strength"].default_value = .035
    t.links.new(noise.outputs[0], bump.inputs["Height"])
    t.links.new(bump.outputs[0], t.nodes["Principled BSDF"].inputs["Normal"])
    return m


YELLOW = paint("Gelb", (1.0, .47, .004))
ORANGE = paint("Orange", (.80, .12, .006))
STEEL = material("Stahl", (.78, .84, .88), Metallic=1.0, Roughness=.16)
BRASS = material("Messing", (.95, .60, .22), Metallic=1.0, Roughness=.2)
DARK = material("Dunkel", (.012, .02, .028), Roughness=.35, Metallic=.6)
GLASS = material("Glas", (.86, 1, 1), Roughness=0.0, Transmission_Weight=1.0, IOR=1.18)
BUBBLE = material("Blase", (1, 1, 1), Roughness=0.0, Transmission_Weight=1.0, IOR=1.12)
WARM = material("Warm", (.25, .10, .02), Roughness=.05, Coat_Weight=1.0, Emission_Color=(1.0, .50, .10, 1), Emission_Strength=1.25)
LAMP = glow("Lampe", (1.0, .86, .55), 3.2)


def fogged(name, color, rough=.9, near=8.5, far=17.0, fog=(.003, .075, .115)):
    """Verschwindet mit der Entfernung im Wasser."""
    m = material(name, color, Roughness=rough)
    t = m.node_tree
    cam, scale = t.nodes.new("ShaderNodeCameraData"), t.nodes.new("ShaderNodeMapRange")
    mix, emit = t.nodes.new("ShaderNodeMixShader"), t.nodes.new("ShaderNodeEmission")
    scale.inputs[1].default_value, scale.inputs[2].default_value = near, far
    emit.inputs[0].default_value = (*fog, 1)
    t.links.new(cam.outputs["View Z Depth"], scale.inputs[0])
    t.links.new(scale.outputs[0], mix.inputs[0])
    t.links.new(t.nodes["Principled BSDF"].outputs[0], mix.inputs[1])
    t.links.new(emit.outputs[0], mix.inputs[2])
    t.links.new(mix.outputs[0], t.nodes["Material Output"].inputs[0])
    return m


# ---------- Bausteine ----------
sub = bpy.data.objects.new("U-Boot", None)
scene.collection.objects.link(sub)


def done(mat, parent=sub, smooth=True, bevel=0.0):
    o = bpy.context.object
    o.data.materials.append(mat)
    if smooth:
        bpy.ops.object.shade_smooth()
    if bevel:
        mod = o.modifiers.new("Kante", "BEVEL")
        mod.width, mod.segments, mod.limit_method = bevel, 5, "ANGLE"
        bpy.ops.object.shade_auto_smooth(angle=math.radians(40))
    if parent:
        o.parent = parent
    return o


def ball(pos, scale, mat, **kw):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=64, location=pos)
    bpy.context.object.scale = scale if isinstance(scale, tuple) else (scale,) * 3
    return done(mat, **kw)


def aim(direction):
    return Vector(direction).to_track_quat("Z", "Y").to_euler()


def tube(pos, direction, radius, depth, mat, bevel=.03, **kw):
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=radius, depth=depth, location=pos, rotation=aim(direction))
    return done(mat, bevel=bevel, **kw)


def ring(pos, direction, major, minor, mat, **kw):
    bpy.ops.mesh.primitive_torus_add(major_segments=128, minor_segments=32, major_radius=major, minor_radius=minor,
                                     location=pos, rotation=aim(direction))
    return done(mat, **kw)


def pipe(points, radius, mat):
    curve = bpy.data.curves.new("Rohr", "CURVE")
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution, curve.resolution_u = "3D", radius, 12, 24
    line = curve.splines.new("BEZIER")
    line.bezier_points.add(len(points) - 1)
    for p, co in zip(line.bezier_points, points):
        p.co = co
        p.handle_left_type = p.handle_right_type = "AUTO"
    o = bpy.data.objects.new("Rohr", curve)
    curve.use_fill_caps = True
    curve.materials.append(mat)
    scene.collection.objects.link(o)
    o.parent = sub
    return o


# ---------- Rumpf ----------
A, B = 1.62, 1.14   # halbe Länge und halbe Dicke


def hull(x):
    return B * math.sqrt(max(0, 1 - (x / A) ** 2))


body = ball((0, 0, 0), (A, B, B), YELLOW)
import bmesh  # noqa: E402
mesh = bmesh.new()   # vorn offen für die Glaskuppel
mesh.from_mesh(body.data)
bmesh.ops.rotate(mesh, verts=mesh.verts, matrix=__import__("mathutils").Matrix.Rotation(math.pi / 2, 3, "Y"))
bmesh.ops.bisect_plane(mesh, geom=mesh.verts[:] + mesh.edges[:] + mesh.faces[:], plane_co=(.90 / A, 0, 0), plane_no=(1, 0, 0), clear_outer=True)
mesh.to_mesh(body.data)
# Bauch in Orange: Farbe wechselt knapp unter der Mitte, mit Stahlleiste dazwischen
tree = YELLOW.node_tree
coord, split = tree.nodes.new("ShaderNodeTexCoord"), tree.nodes.new("ShaderNodeSeparateXYZ")
step, mix = tree.nodes.new("ShaderNodeMath"), tree.nodes.new("ShaderNodeMix")
step.operation, step.inputs[1].default_value = "LESS_THAN", -.36
mix.data_type = "RGBA"
mix.inputs[6].default_value, mix.inputs[7].default_value = (1.0, .47, .004, 1), (.78, .10, .005, 1)
tree.links.new(coord.outputs["Object"], split.inputs[0])
tree.links.new(split.outputs[2], step.inputs[0])
tree.links.new(step.outputs[0], mix.inputs[0])
tree.links.new(mix.outputs[2], tree.nodes["Principled BSDF"].inputs["Base Color"])
PLAIN = paint("Gelb pur", (1.0, .47, .004))
belt = ring((0, 0, -.36 * B), (0, 0, 1), 1, .022, STEEL)
k = math.sqrt(1 - .36 ** 2)
belt.scale = (A * k, B * k, 1)
belt.rotation_euler = (0, 0, 0)
mesh = bmesh.new()
mesh.from_mesh(belt.data)
bmesh.ops.bisect_plane(mesh, geom=mesh.verts[:] + mesh.edges[:] + mesh.faces[:], plane_co=(.90 / (A * k), 0, 0), plane_no=(1, 0, 0), clear_outer=True)
mesh.to_mesh(belt.data)

for x in (-.98, -.18):   # Spanten mit Nieten
    ring((x, 0, 0), (1, 0, 0), hull(x) + .002, .030, PLAIN)
    for i in range(44):
        a = i / 44 * math.tau
        for side in (-.075, .075):
            r = hull(x + side) + .002
            ball((x + side, r * math.cos(a), r * math.sin(a)), .017, STEEL)

# ---------- Kanzel ----------
nose = .88
R = hull(nose)
ring((nose, 0, 0), (1, 0, 0), R + .02, .125, STEEL)
ring((nose + .095, 0, 0), (1, 0, 0), R - .055, .035, BRASS)
for i in range(16):
    a = (i + .5) / 16 * math.tau
    ball((nose + .10, (R + .035) * math.cos(a), (R + .035) * math.sin(a)), .031, BRASS)
# Innenraum: Rückwand mit leuchtendem Sonar und ein Pult davor
CYAN, SOFT = glow("Sonar", (.05, .95, .85), 5), glow("Sonar matt", (.02, .55, .60), 1.1)
WALL = material("Innenwand", (.012, .05, .065), Roughness=.45, Metallic=.3)
tube((nose - .12, 0, 0), (1, 0, 0), R + .02, .05, WALL)
cx = nose - .07
for radius, width, mat in ((.62, .020, CYAN), (.43, .013, CYAN), (.24, .011, CYAN)):
    ring((cx, 0, .10), (1, 0, 0), radius, width, mat)
tube((cx - .02, 0, .10), (1, 0, 0), .62, .02, glow("Schirm", (.0, .10, .13), .9))
for a in (0, math.pi / 2):
    tube((cx, 0, .10), (0, math.cos(a), math.sin(a)), .005, 1.24, SOFT, bevel=0)
a = math.radians(52)
tube((cx + .01, -.31 * math.cos(a), .10 + .31 * math.sin(a)), (0, -math.cos(a), math.sin(a)), .016, .62, CYAN, bevel=0)
for y, z in ((-.28, -.02), (.30, .34), (.12, -.22)):
    ball((cx + .02, y, z + .02), .048, glow("Echo", (1, .30, .02), 2.6))
pult = tube((nose + .08, 0, -.74), (0, 1, 0), .22, 1.0, DARK, bevel=.05)
for i in range(9):
    ball((nose + .20, (i - 4) * .10, -.56), .027, glow("Knopf", ((1, .25, .03), (.1, 1, .6), (1, .6, .05))[i % 3], 2.2))
lamp = bpy.data.lights.new("Innenlicht", "POINT")
lamp.energy, lamp.color, lamp.shadow_soft_size = 9, (.35, .95, 1), .15
o = bpy.data.objects.new("Innenlicht", lamp)
scene.collection.objects.link(o)
o.parent, o.location = sub, (nose + .22, 0, .55)
o.visible_camera = o.visible_glossy = o.visible_transmission = False
SHELL = material("Kuppelglas", (.90, 1, 1), Roughness=0.0, Transmission_Weight=1.0, IOR=1.04, Coat_Weight=1.0, Coat_Roughness=0.0, Coat_IOR=1.7)
dome = ball((nose + .06, 0, 0), (.60, R - .05, R - .05), SHELL)
dome.visible_shadow = False

# ---------- Seitenfenster (zur Kamera) ----------
for x, size in ((.28, .185), (-.58, .185)):
    z = .12
    y = -hull(x) * math.sqrt(1 - (z / hull(x)) ** 2)
    n = Vector((x / A ** 2, y / B ** 2, z / B ** 2)).normalized()
    p = Vector((x, y, z))
    tube(p, n, size + .02, .10, DARK)
    ring(p + n * .045, n, size, .050, STEEL)
    pane = ball(p + n * .035, (size * .93, size * .93, .05), WARM)
    pane.rotation_euler = aim(n)
    for i in range(8):
        a = i / 8 * math.tau
        q = ball((0, 0, 0), .016, BRASS)
        q.location = p + n * .092 + n.to_track_quat("Z", "Y") @ Vector((math.cos(a), math.sin(a), 0)) * size

# ---------- Turm ----------
tx = -.16
for z, sx, sy, depth, mat in ((1.17, .60, .42, .52, PLAIN), (1.45, .64, .46, .085, STEEL)):
    o = tube((tx, 0, z), (0, 0, 1), 1, depth, mat, bevel=.04)
    o.scale = (sx, sy, 1)
hatch = ball((tx, 0, 1.47), (.46, .32, .13), ORANGE)
ring((tx - .10, 0, 1.62), (0, 0, 1), .12, .022, STEEL)
pipe([(tx + .34, 0, 1.40), (tx + .34, 0, 1.96), (tx + .42, 0, 2.08), (tx + .60, 0, 2.10)], .062, STEEL)
tube((tx + .66, 0, 2.10), (1, 0, 0), .105, .24, PLAIN, bevel=.03)
ball((tx + .775, 0, 2.10), (.03, .078, .078), LAMP)
pipe([(tx - .40, 0, 1.42), (tx - .42, 0, 1.80), (tx - .44, 0, 2.02)], .016, STEEL)
ball((tx - .44, 0, 2.04), .042, glow("Positionslicht", (1, .05, .03), 14))

# ---------- Heck ----------
tube((-1.60, 0, 0), (1, 0, 0), .24, .36, STEEL, bevel=.05)
for a in (math.pi / 2, -math.pi / 2, 0, math.pi):
    bpy.ops.mesh.primitive_cube_add(size=1)
    f = done(ORANGE, bevel=.05)
    f.scale = (.50, .085, .70)
    f.location = (-1.46, -.70 * math.sin(a), .70 * math.cos(a))
    f.rotation_euler = (a, 0, 0)
shroud = ring((-1.78, 0, 0), (1, 0, 0), .86, .085, PLAIN)
shroud.scale = (1, 1, 2.1)
ring((-1.62, 0, 0), (1, 0, 0), .87, .035, STEEL)
for i in range(5):
    a = i / 5 * math.tau
    blade = ball((-1.84, 0, 0), (.04, .19, .37), BRASS)
    blade.location = (-1.84, -.42 * math.sin(a), .42 * math.cos(a))
    blade.rotation_euler = (a, 0, .55)
ball((-1.86, 0, 0), (.24, .15, .15), BRASS)

# ---------- Scheinwerfer und Kufen ----------
for y in (-.62, .62):
    tube((.86, y, -.83), (1, 0, -.06), .155, .34, DARK, bevel=.04)
    ring((1.03, y, -.84), (1, 0, -.06), .145, .032, STEEL)
    ball((1.03, y, -.84), (.045, .13, .13), LAMP)
    pipe([(-1.0, y, -1.18), (-.86, y, -1.30), (.0, y, -1.32), (.74, y, -1.30), (.96, y, -1.14)], .058, STEEL)
    for x in (-.55, .42):
        pipe([(x, y * .85, -.85), (x, y, -1.32)], .042, STEEL)

sub.rotation_euler = (math.radians(4), math.radians(-5), math.radians(-33))
sub.location = (-.02, 0, .10)

# ---------- Meeresgrund ----------
bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 8, -2.02))
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.subdivide(number_cuts=220)
bpy.ops.object.mode_set(mode="OBJECT")
ground = done(fogged("Sand", (.10, .15, .14)), parent=None)
for size, strength in ((2.6, .75), (.42, .07)):
    tex = bpy.data.textures.new("Dünen", "CLOUDS")
    tex.noise_scale = size
    d = ground.modifiers.new("Dünen", "DISPLACE")
    d.texture, d.strength, d.mid_level = tex, strength, .5
rock = fogged("Fels", (.035, .06, .07))
for x, y, z, s in ((-2.5, 1.2, -1.75, .75), (2.65, 1.6, -1.8, .8), (-3.4, 3.8, -1.2, 1.5), (3.7, 4.6, -1.2, 1.7),
                   (1.5, 5.5, -1.7, .9), (-1.7, 6.5, -1.6, 1.0)):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, location=(x, y, z))
    o = done(rock, parent=None)
    o.scale = (s * 1.15, s, s * random.uniform(.8, 1.3))
    tex = bpy.data.textures.new("Fels", "VORONOI")
    tex.noise_scale = .9
    d = o.modifiers.new("Fels", "DISPLACE")
    d.texture, d.strength = tex, .55
if not SMALL:
    corals = [fogged("Koralle 1", (.85, .07, .12), .5), fogged("Koralle 2", (.95, .28, .05), .5),
              fogged("Koralle 3", (.35, .08, .55), .5)]

    def branch(mat, start, direction, length, radius, depth):
        end = start + direction * length
        bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=radius, radius2=radius * .72, depth=length,
                                        location=(start + end) / 2, rotation=aim(direction))
        done(mat, parent=None)
        ball(end, radius * .74, mat, parent=None)
        if depth:
            for _ in range(3):
                turn = Vector([random.uniform(-.75, .75), random.uniform(-.5, .5), random.uniform(.1, .5)])
                branch(mat, end, (direction + turn).normalized(), length * .78, radius * .72, depth - 1)
    for i, (x, y, z, s) in enumerate(((-1.75, .5, -2.0, 1.0), (1.85, .7, -2.0, .95), (-1.15, -.5, -2.05, .6),
                                      (1.2, -.5, -2.05, .55), (2.4, 1.4, -2.0, .9))):
        branch(corals[i % 3], Vector((x, y, z)), Vector((0, 0, 1)), .30 * s, .075 * s, 3)

    # ---------- Luftblasen ----------
    for x, y, z, r in ((-1.62, -.9, 1.18, .20), (-1.98, -.7, 1.66, .13), (-1.42, -.8, 1.74, .085), (-2.12, -.8, .95, .075),
                       (-1.75, -.6, 2.06, .06), (1.72, -.4, 1.45, .10), (1.95, -.4, 1.86, .065), (1.55, -.3, 1.92, .045)):
        ball((x, y, z), r, BUBBLE, parent=None)

# ---------- Wasser mit Sonnenstrahlen ----------
bpy.ops.mesh.primitive_plane_add(size=44, location=(0, 19, 4), rotation=(math.pi / 2, 0, 0))
water = bpy.data.materials.new("Wasser")
water.use_nodes = True
t = water.node_tree
t.nodes.clear()
N, L = t.nodes.new, t.links.new
out, emit, c, s = N("ShaderNodeOutputMaterial"), N("ShaderNodeEmission"), N("ShaderNodeTexCoord"), N("ShaderNodeSeparateXYZ")
L(c.outputs["Window"], s.inputs[0])


def calc(op, a, b=0.0):
    n = N("ShaderNodeMath")
    n.operation = op
    for i, v in enumerate((a, b)):
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            L(v, n.inputs[i])
    return n.outputs[0]


# Abstand und Winkel zur Sonne oberhalb des Bildes
dx, dy = calc("SUBTRACT", s.outputs[0], .36), calc("SUBTRACT", 1.16, s.outputs[1])
dist = calc("SQRT", calc("ADD", calc("MULTIPLY", dx, dx), calc("MULTIPLY", dy, dy)))
angle = calc("DIVIDE", dx, dy)
noise, ramp = N("ShaderNodeTexNoise"), N("ShaderNodeValToRGB")
noise.noise_dimensions = "1D"
noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = 3.2, 1.5
L(angle, noise.inputs["W"])
fade = calc("MULTIPLY", calc("MAXIMUM", calc("SUBTRACT", 1.05, dist), 0), calc("MAXIMUM", calc("MULTIPLY", calc("SUBTRACT", noise.outputs[0], .50), 1.9), 0))
els = ramp.color_ramp.elements
els[0].position, els[0].color = .12, (.16, .86, .86, 1)
els[1].position, els[1].color = 1.1, (.001, .018, .035, 1)
for p, col in ((.42, (.015, .36, .46, 1)), (.75, (.003, .10, .16, 1))):
    els.new(p).color = col
L(dist, ramp.inputs[0])
plus = N("ShaderNodeMix")
plus.data_type, plus.blend_type = "RGBA", "ADD"
plus.inputs[7].default_value = (.35, .95, .90, 1)
L(fade, plus.inputs[0])
L(ramp.outputs[0], plus.inputs[6])
L(plus.outputs[2], emit.inputs[0])
L(emit.outputs[0], out.inputs[0])
done(water, parent=None)

# ---------- Licht ----------
world = bpy.data.worlds.new("Welt")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (.02, .16, .22, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = .4


def area(pos, target, size, power, color, size_y=None):
    light = bpy.data.lights.new("Fläche", "AREA")
    light.energy, light.color, light.size, light.shape = power, color, size, "DISK"
    if size_y:
        light.shape, light.size_y = "ELLIPSE", size_y
    o = bpy.data.objects.new("Fläche", light)
    scene.collection.objects.link(o)
    o.location = pos
    o.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()


area((-2.8, -4.2, 5.6), (0, 0, .2), 2.6, 620, (1, .97, .90), 1.5)         # Hauptlicht
area((4.6, -3.2, 2.0), (.8, 0, 0), 1.1, 130, (.70, .95, 1), 3.4)          # Streifen in der Kuppel
area((-.6, -1.2, 6.2), (-.3, 0, 0), 4.6, 330, (1, 1, .96), .9)                # langer Glanzstreifen oben
area((2.2, 4.2, 3.6), (0, 0, .4), 3.0, 620, (.20, .90, 1))                # Lichtkante von hinten
area((-4.8, 2.6, 1.6), (-1, 0, 0), 2.2, 330, (.10, .75, 1))
area((0, -3.0, -3.0), (0, 0, -.6), 3.0, 45, (.10, .70, .85))              # Aufhellung von unten

# ---------- Kamera und Ausgabe ----------
cam = bpy.data.cameras.new("Kamera")
cam.lens = 62
o = bpy.data.objects.new("Kamera", cam)
scene.collection.objects.link(o)
o.location = (-.14, -8.15, 1.05) if not SMALL else (-.12, -7.3, .9)
o.rotation_euler = (Vector((-.14, 0, .18) if not SMALL else (-.12, 0, .24)) - o.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = o
scene.render.engine = "CYCLES"
scene.cycles.samples, scene.cycles.use_denoising = SAMPLES, True
scene.cycles.max_bounces, scene.cycles.transmission_bounces = 10, 8
scene.cycles.sample_clamp_indirect = 6
scene.render.resolution_x = scene.render.resolution_y = SIZE
scene.view_settings.view_transform = "Khronos PBR Neutral"
scene.view_settings.exposure = .12
scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)
