"""Bausteine für console.py: Lack, Metalle, Platten, Schrauben, Rohre (Blender, Cycles). 1 Einheit = 100 Bildpunkte, vorn ist z = 0, oben links ist (0, 0)."""
import math, random, bpy, bmesh
from mathutils import Vector

random.seed(7)
W, H = 16.0, 9.0
scene = bpy.context.scene


def P(x, y, z=0.0):
    """Bildpunkte -> Welt"""
    return Vector((x / 100, -y / 100, z))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global scene
    scene = bpy.context.scene


def link(ob):
    scene.collection.objects.link(ob)
    return ob


# ------------------------------------------------------------------ Material
class Nodes:
    def __init__(self, name):
        self.mat = bpy.data.materials.new(name)
        self.mat.use_nodes = True
        self.t = self.mat.node_tree
        self.t.nodes.clear()
        self.out = self.new("ShaderNodeOutputMaterial")

    def new(self, kind, **inputs):
        n = self.t.nodes.new(kind)
        for k, v in inputs.items():
            if hasattr(n, k) and k not in n.inputs:
                setattr(n, k, v)
            else:
                self.put(n.inputs[k.replace("_", " ")], v)
        return n

    def put(self, socket, v):
        if hasattr(v, "is_output"):
            self.t.links.new(v, socket)
        else:
            socket.default_value = v if not isinstance(v, tuple) or len(v) != 3 or len(getattr(socket, "default_value", v)) == 3 else (*v, 1)

    def noise(self, scale, detail=6, rough=.55, stretch=None, dist=0.0):
        co = self.new("ShaderNodeTexCoord").outputs["Object" if stretch is None else "Object"]
        geo = self.new("ShaderNodeNewGeometry").outputs["Position"]
        if stretch:
            m = self.new("ShaderNodeMapping")
            self.put(m.inputs["Vector"], geo)
            m.inputs["Scale"].default_value = stretch
            geo = m.outputs[0]
        n = self.new("ShaderNodeTexNoise")
        self.put(n.inputs["Vector"], geo)
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value, n.inputs["Roughness"].default_value, n.inputs["Distortion"].default_value = scale, detail, rough, dist
        return n.outputs["Fac"] if "Fac" in n.outputs else n.outputs[0]

    def ramp(self, value, a, b, ca=(0, 0, 0), cb=(1, 1, 1)):
        n = self.new("ShaderNodeValToRGB")
        self.put(n.inputs[0], value)
        e = n.color_ramp.elements
        e[0].position, e[1].position = a, b
        e[0].color, e[1].color = (*ca, 1), (*cb, 1)
        return n.outputs[0]

    def math(self, op, a, b=0.0, clamp=False):
        n = self.new("ShaderNodeMath")
        n.operation, n.use_clamp = op, clamp
        self.put(n.inputs[0], a)
        self.put(n.inputs[1], b)
        return n.outputs[0]

    def mix(self, f, a, b, blend="MIX"):
        n = self.new("ShaderNodeMix")
        n.data_type, n.blend_type = "RGBA", blend
        self.put(n.inputs[0], f)
        self.put(n.inputs[6], a)
        self.put(n.inputs[7], b)
        return n.outputs[2]

    def edge(self, radius=.05, gain=9.0):
        """Wie stark eine Stelle Kante ist: dort ist der Lack abgegriffen."""
        bev = self.new("ShaderNodeBevel")
        bev.samples = 4
        bev.inputs["Radius"].default_value = radius
        geo = self.new("ShaderNodeNewGeometry")
        dot = self.new("ShaderNodeVectorMath")
        dot.operation = "DOT_PRODUCT"
        self.put(dot.inputs[0], bev.outputs[0])
        self.put(dot.inputs[1], geo.outputs["Normal"])
        return self.math("MULTIPLY", self.math("SUBTRACT", 1.0, dot.outputs["Value"]), gain, True)

    def cavity(self, distance=.35):
        """Wie tief eine Stelle in einer Ecke liegt: dort sammelt sich Schmutz."""
        ao = self.new("ShaderNodeAmbientOcclusion")
        ao.samples = 6
        ao.inputs["Distance"].default_value = distance
        return self.math("SUBTRACT", 1.0, ao.outputs["AO"], True)

    def done(self, color, metal, rough, bump=None, strength=.2, coat=0.0, coat_rough=.15, normal_distance=.02, emission=None, power=0.0, transmission=0.0, alpha=None):
        b = self.new("ShaderNodeBsdfPrincipled")
        self.put(b.inputs["Base Color"], color)
        self.put(b.inputs["Metallic"], metal)
        self.put(b.inputs["Roughness"], rough)
        self.put(b.inputs["Coat Weight"], coat)
        self.put(b.inputs["Coat Roughness"], coat_rough)
        self.put(b.inputs["Transmission Weight"], transmission)
        if emission:
            self.put(b.inputs["Emission Color"], emission)
            self.put(b.inputs["Emission Strength"], power)
        if bump is not None:
            n = self.new("ShaderNodeBump")
            n.inputs["Strength"].default_value, n.inputs["Distance"].default_value = strength, normal_distance
            self.put(n.inputs["Height"], bump)
            self.t.links.new(n.outputs[0], b.inputs["Normal"])
        self.t.links.new(b.outputs[0], self.out.inputs[0])
        return self.mat


def paint(name, color, worn=(.42, .40, .37), rust=.5, gloss=.32, wear=1.0, brush=True, coat=.35, grime=.8):
    """Dick aufgetragener Lack: Pinselspuren, abgegriffene Kanten, Schmutz in den Ecken, ein paar Roststellen."""
    n = Nodes(name)
    big, fine = n.noise(1.3, 8, .6), n.noise(22, 5, .6)
    strokes = n.noise(9, 3, .5, stretch=(1, .06, 1)) if brush else n.noise(160, 2, .5)
    tone = n.mix(n.ramp(big, .3, .75), tuple(c * .86 for c in color), tuple(min(1, c * 1.09) for c in color))
    tone = n.mix(n.math("MULTIPLY", n.cavity(.45), grime, True), tone, tuple(c * .16 + .012 for c in color))
    chips = n.math("MULTIPLY", n.edge(.045, 7 * wear), n.ramp(n.noise(5, 9, .72), .40, .56))
    spots = n.math("MULTIPLY", n.ramp(n.noise(3.1, 12, .78), .665 - .03 * wear, .69 - .03 * wear), min(1, wear))
    bare = n.math("MAXIMUM", chips, spots)
    metal = n.mix(n.ramp(fine, .35, .62), worn, (.20, .085, .035)) if rust else worn
    color_out = n.mix(bare, tone, metal)
    rough = n.math("ADD", n.math("MULTIPLY", fine, .22), gloss)
    height = n.math("SUBTRACT", n.math("ADD", n.math("MULTIPLY", strokes, .5), n.math("MULTIPLY", big, .5)), n.math("MULTIPLY", bare, .7))
    return n.done(color_out, n.math("MULTIPLY", bare, .75), rough, height, .28, coat=n.math("MULTIPLY", n.math("SUBTRACT", 1.0, bare), coat), coat_rough=.18)


def metal(name, color, rough=.3, scratch=(1, .04, 1), scale=14, tarnish=None, bump=.12):
    n = Nodes(name)
    s, big = n.noise(scale, 5, .6, stretch=scratch), n.noise(2.2, 8, .65)
    c = n.mix(n.ramp(big, .32, .7), tuple(x * .72 for x in color), color)
    if tarnish:
        c = n.mix(n.math("MULTIPLY", n.cavity(.25), 1.1, True), c, tarnish)
    return n.done(c, 1.0, n.math("ADD", n.math("MULTIPLY", s, .28), rough - .12), s, bump)


def rubber(name, color=(.012, .012, .013), rough=.62):
    n = Nodes(name)
    f = n.noise(60, 4, .6)
    return n.done(n.mix(n.math("MULTIPLY", n.ramp(n.noise(4, 9, .7), .45, .7), .5), color, tuple(c * 3 + .02 for c in color)), 0.0, n.math("ADD", n.math("MULTIPLY", f, .2), rough - .1), f, .12)


def plain(name, color, rough=.4, metallic=0.0, coat=0.0, emission=None, power=0.0, transmission=0.0):
    return Nodes(name).done(color, metallic, rough, coat=coat, emission=emission, power=power, transmission=transmission)


def glass(name, tint=(.93, .97, .96), clear=.93):
    """Deckglas: nur die Spiegelung, sonst klar. Echtes Glas würde ohne langes Rechnen rauschen."""
    n = Nodes(name)
    t, g, m, f = n.new("ShaderNodeBsdfTransparent"), n.new("ShaderNodeBsdfGlossy"), n.new("ShaderNodeMixShader"), n.new("ShaderNodeLayerWeight")
    n.put(t.inputs[0], tint)
    g.inputs["Roughness"].default_value = .03
    f.inputs["Blend"].default_value = .5
    lit = n.new("ShaderNodeLightPath").outputs["Is Shadow Ray"]       # Licht geht ungehindert durch
    n.put(m.inputs[0], n.math("MULTIPLY", n.math("ADD", .045, n.math("MULTIPLY", n.math("POWER", f.outputs["Facing"], 5.0), .9)), n.math("SUBTRACT", 1.0, lit)))
    n.t.links.new(t.outputs[0], m.inputs[1])
    n.t.links.new(g.outputs[0], m.inputs[2])
    n.t.links.new(m.outputs[0], n.out.inputs[0])
    return n.mat


def picture(name, path, rough=.45, coat=.0, glow=0.0):
    n = Nodes(name)
    img = n.new("ShaderNodeTexImage")
    img.image = bpy.data.images.load(path)
    uv = n.new("ShaderNodeTexCoord")
    n.t.links.new(uv.outputs["UV"], img.inputs[0])
    return n.done(img.outputs[0], 0.0, rough, coat=coat, emission=img.outputs[0] if glow else None, power=glow)


# ------------------------------------------------------------------ Formen
def corners(x, y, w, h, r, steps=24):
    """Rechteck mit runden Ecken in Bildpunkten"""
    r = min(r, w / 2, h / 2)
    return [(cx + r * math.cos(a), cy + r * math.sin(a)) for cx, cy, s in ((x + w - r, y + r, -90), (x + w - r, y + h - r, 0), (x + r, y + h - r, 90), (x + r, y + r, 180))
            for a in (math.radians(s + 90 * k / steps) for k in range(steps + 1))]


def plate(outer, holes, z0, z1, mat, bevel=.03, name="plate"):
    """Eine Platte mit Ausschnitten und runden Kanten. outer, holes: Listen von Punkten in Bildpunkten"""
    c = bpy.data.curves.new(name, "CURVE")
    c.dimensions, c.fill_mode = "2D", "BOTH"
    c.extrude, c.bevel_depth, c.bevel_resolution, c.offset = (z1 - z0) / 2 - bevel, bevel, 4, -bevel
    for ring in (outer, *holes):
        s = c.splines.new("POLY")
        s.points.add(len(ring) - 1)
        for p, (x, y) in zip(s.points, ring):
            p.co = (x / 100, -y / 100, 0, 1)
        s.use_cyclic_u = True
    ob = link(bpy.data.objects.new(name, c))
    ob.location.z = (z0 + z1) / 2
    c.materials.append(mat)
    return ob


def smooth(ob, angle=40):
    for p in ob.data.polygons:
        p.use_smooth = True
    try:
        with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob], selected_editable_objects=[ob]):
            bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
    except Exception:
        pass
    return ob


def lathe(profile, x, y, mat, steps=72, name="ring", z=0.0):
    """Drehteil: profile = [(Radius, Höhe), ...] in Bildpunkten und Einheiten"""
    me, bm = bpy.data.meshes.new(name), bmesh.new()
    rings = [[bm.verts.new((r / 100 * math.cos(2 * math.pi * k / steps), r / 100 * math.sin(2 * math.pi * k / steps), h)) for k in range(steps)] if r > 0 else [bm.verts.new((0, 0, h))] for r, h in profile]
    for a, b in zip(rings, rings[1:]):
        for k in range(steps):
            q = [a[k % len(a)], a[(k + 1) % steps % len(a)], b[(k + 1) % steps % len(b)], b[k % len(b)]]
            f = list(dict.fromkeys(q))
            if len(f) > 2:
                bm.faces.new(f)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me))
    ob.location = P(x, y, z)
    me.materials.append(mat)
    return smooth(ob)


def box(x, y, w, h, z0, z1, mat, r=.04, seg=4, name="box"):
    me, bm = bpy.data.meshes.new(name), bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w / 100, h / 100, z1 - z0), verts=bm.verts)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, w / 210, h / 210, (z1 - z0) / 2.1), segments=seg, profile=.5, affect="EDGES")
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me))
    ob.location = P(x + w / 2, y + h / 2, (z0 + z1) / 2)
    me.materials.append(mat)
    return smooth(ob)


def disc_picture(x, y, radius, z, mat, name="dial"):
    me, bm = bpy.data.meshes.new(name), bmesh.new()
    vs = [bm.verts.new((radius / 100 * math.cos(2 * math.pi * k / 96), radius / 100 * math.sin(2 * math.pi * k / 96), 0)) for k in range(96)]
    f = bm.faces.new(vs)
    uv = bm.loops.layers.uv.new("UVMap")
    for l in f.loops:
        l[uv].uv = (l.vert.co.x / (2 * radius / 100) + .5, l.vert.co.y / (2 * radius / 100) + .5)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me))
    ob.location = P(x, y, z)
    me.materials.append(mat)
    return ob


def rect_picture(x, y, w, h, z, mat, name="sign"):
    me, bm = bpy.data.meshes.new(name), bmesh.new()
    vs = [bm.verts.new((a * w / 200, b * h / 200, 0)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    f = bm.faces.new(vs)
    uv = bm.loops.layers.uv.new("UVMap")
    for l, t in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        l[uv].uv = t
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me))
    ob.location = P(x + w / 2, y + h / 2, z)
    me.materials.append(mat)
    return ob


def tube(points, radius, mat, bend=.35, cyclic=False, name="pipe"):
    """Rohr durch die Punkte (Bildpunkte x, y, Einheiten z), Ecken werden gebogen."""
    pts = [P(x, y, z) for x, y, z in points]
    path, n = [], len(pts)
    for i, p in enumerate(pts):
        if not cyclic and i in (0, n - 1):
            path.append(p)
            continue
        a, b = pts[i - 1], pts[(i + 1) % n]
        d1, d2 = (a - p), (b - p)
        cut = min(bend, d1.length * .48, d2.length * .48)
        s, e = p + d1.normalized() * cut, p + d2.normalized() * cut
        path += [s.lerp(p, t).lerp(p.lerp(e, t), t) for t in (k / 8 for k in range(9))]
    c = bpy.data.curves.new(name, "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution = "3D", radius / 100, 8
    s = c.splines.new("POLY")
    s.points.add(len(path) - 1)
    for q, p in zip(s.points, path):
        q.co = (*p, 1)
    s.use_cyclic_u, s.use_smooth = cyclic, True
    ob = link(bpy.data.objects.new(name, c))
    c.materials.append(mat)
    return ob


_shared = {}


def copies(key, build, x, y, z, turn=0.0, scale=1.0):
    if key not in _shared:
        _shared[key] = build()
        _shared[key].location = (50, 50, 0)
    ob = link(bpy.data.objects.new(key, _shared[key].data))
    for m in _shared[key].modifiers:
        n = ob.modifiers.new(m.name, m.type)
        for a in ("operation", "object", "solver"):
            if hasattr(m, a):
                setattr(n, a, getattr(m, a))
    ob.location, ob.rotation_euler.z, ob.scale = P(x, y, z), turn, (scale,) * 3
    return ob


def rivet(x, y, z, mat, r=5.0):
    return copies(f"rivet{mat.name}{r}", lambda: lathe([(0, .042 * r / 5), (r * .45, .036 * r / 5), (r * .8, .022 * r / 5), (r, .004), (r * 1.12, 0)], 0, 0, mat, 20), x, y, z, random.random())


def screw(x, y, z, mat, dark, r=8.0, kind="slot"):
    """Schraube mit Unterlegscheibe. kind: slot, hex"""
    lathe([(r * 1.45, 0), (r * 1.42, .018), (r * .9, .02)], x, y, mat, 32, z=z)
    turn = random.random() * 3.1
    if kind == "hex":
        ob = copies(f"hex{mat.name}{r}", lambda: lathe([(r, 0), (r, .055), (r * .86, .068), (r * .56, .068), (r * .5, .03), (0, .03)], 0, 0, mat, 6), x, y, z + .015, turn)
        for p in ob.data.polygons:
            p.use_smooth = False
        return
    lathe([(r, 0), (r * .98, .03), (r * .8, .052), (0, .06)], x, y, mat, 32, z=z + .015)
    slot = box(0, 0, r * 1.75, r * .3, 0, .012, dark, .002, 1)
    slot.location, slot.rotation_euler.z = P(x, y, z + .015 + .055), turn


def handwheel(x, y, z, radius, mat, hub, spokes=5, thick=6.5, turn=.3):
    lathe([(radius + thick * math.cos(a), thick / 100 * math.sin(a)) for a in (2 * math.pi * k / 20 for k in range(21))], x, y, mat, 96, z=z + .22)
    for k in range(spokes):
        a = turn + 2 * math.pi * k / spokes
        tube([(x + math.cos(a) * 9, y + math.sin(a) * 9, z + .13), (x + math.cos(a) * radius * .55, y + math.sin(a) * radius * .55, z + .17), (x + math.cos(a) * radius, y + math.sin(a) * radius, z + .22)], thick * .62, mat, .2)
    lathe([(0, .27), (6, .27), (8, .25), (15, .22), (17, .19), (17, .06), (13, .04), (13, -.3)], x, y, mat, 40, z=z)
    lathe([(0, .33), (5, .32), (6.5, .30), (6.5, .25)], x, y, hub, 6, z=z)


def lamp_light(x, y, z, color, power, size=.6, kind="AREA", turn=(0, 0, 0)):
    d = bpy.data.lights.new("lamp", kind)
    d.color, d.energy = color, power
    if kind == "AREA":
        d.size = size
    else:
        d.shadow_soft_size = size
    ob = link(bpy.data.objects.new("lamp", d))
    ob.location, ob.rotation_euler = P(x, y, z), turn
    return ob


def shine_at(ob, x, y, z):
    ob.rotation_euler = (P(x, y, z) - ob.location).to_track_quat("-Z", "Y").to_euler()
    return ob


def words(text, x, y, z, size, mat, font, align="CENTER", depth=.004, spacing=1.0):
    c = bpy.data.curves.new("words", "FONT")
    c.body, c.size, c.extrude, c.align_x, c.align_y, c.space_character = text, size / 100, depth, align, "CENTER", spacing
    c.font = bpy.data.fonts.load(font, check_existing=True)
    ob = link(bpy.data.objects.new("words", c))
    ob.location = P(x, y, z)
    c.materials.append(mat)
    return ob


def render(path, samples=64, scale=1.0, world=(.012, .02, .022), exposure=0.0):
    w = bpy.data.worlds.new("w")
    scene.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (*world, 1)
    cam = bpy.data.cameras.new("cam")
    ob = link(bpy.data.objects.new("cam", cam))
    distance = 62
    ob.location = (W / 2, -H / 2, distance)
    cam.lens, cam.sensor_width = 36 * distance / W, 36
    scene.camera = ob
    r = scene.render
    r.engine, r.resolution_x, r.resolution_y, r.resolution_percentage = "CYCLES", 1600, 900, int(100 * scale)
    r.film_transparent, r.filepath = True, path
    r.image_settings.file_format, r.image_settings.color_mode = "PNG", "RGBA"
    c = scene.cycles
    c.samples, c.use_denoising, c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transparent_max_bounces = samples, True, 6, 3, 3, 8
    c.use_adaptive_sampling, c.adaptive_threshold, c.sample_clamp_indirect = True, .03, 4
    scene.view_settings.view_transform, scene.view_settings.look, scene.view_settings.exposure = "AgX", "AgX - Medium High Contrast", exposure
    bpy.ops.render.render(write_still=True)
