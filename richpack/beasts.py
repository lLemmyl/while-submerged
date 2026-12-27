"""Krabbe und Krake für die Stufe „Ultra Ultra“: aus Abständen (SDF) geformt wie der Taucher in diver.py.      blender -b -P richpack/beasts.py -- FORMEN ZIEL [crab octopus]"""
import math
import os
import sys

SOURCE, TARGET, *JOBS = sys.argv[sys.argv.index("--") + 1:]
sys.argv = [sys.argv[0], "--", SOURCE, TARGET]; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from diver import both, cone, curve, egg, mix, many, net, paint, slab, tri  # noqa: E402
from forms import Mesh, cells, fbm, join, noise, normals, shade, smooth, tube  # noqa: E402

TAU = math.tau
CRAB, SKULL, EYES = "4478_8560_-16_0_-13_16_11_17", "3769_7100_-8_-2_-16_8_14_5", "1148_2272_-6_5_2_6_8_6"
lerp = lambda a, b, t: np.asarray(a, float) + (np.asarray(b, float) - np.asarray(a, float)) * np.asarray(t)[..., None]
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)


def limb(p, a, b, radii, up=(0, 1, 0), flat=1.0):
    """Ein Glied von a nach b, radii über seine Länge. flat: wie schmal es quer zu up ist"""
    a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; long = np.linalg.norm(d); d /= long; side = unit(np.cross(d, up)); high = np.cross(side, d); v = p - a; at = v @ d; t = np.clip(at / long, 0, 1); x = np.linspace(0, 1, len(radii))
    i = np.clip((t * (len(x) - 1)).astype(int), 0, len(x) - 2); f = t * (len(x) - 1) - i; f = f * f * (3 - 2 * f); r = np.asarray(radii, float); r = r[i] + (r[i + 1] - r[i]) * f
    return (np.sqrt((v @ side / flat) ** 2 + (v @ high) ** 2 + (at - t * long) ** 2) - r) * min(flat, 1) * 0.92


def box(points, reach): q = np.asarray(points, float); return q.min(0) - reach, q.max(0) + reach


class Beast:
    def __init__(self): self.parts, self.colors, self.more = [], [], {}
    def add(self, mesh, color, **more):
        n = len(mesh.p); c = np.asarray(color, float); self.parts.append(mesh); self.colors.append(np.broadcast_to(c, (n, 3)) if c.ndim == 1 else c)
        for k, v in more.items(): self.more.setdefault(k, []).append(np.broadcast_to(np.asarray(v, float), (n, np.shape(v)[-1])))
    def store(self, key, reach=0.05, painted=True, floor=False):
        m = join([tri(q) if not isinstance(q.f, np.ndarray) else q for q in self.parts]); m.f = np.asarray(m.f, np.uint32); ao = shade(m, reach=reach, floor=floor, samples=64); extra = {f"a_{k}": np.concatenate(v).astype(np.float32) for k, v in self.more.items()}
        if painted: extra["a_color"] = np.clip(np.concatenate(self.colors), 0, None).astype(np.float32)
        np.savez(f"{TARGET}/{key}.npz", p=m.p, n=normals(m), f=m.f, ao=ao.astype(np.float32), worn=np.zeros(len(m.p), np.float32), **extra); print("NEU", key, len(m.f), "Dreiecke", np.round(m.p.min(0), 3), np.round(m.p.max(0), 3), flush=True)


# ------------------------------------------------------------------------------------------------ Die Krabbe: läuft entlang x, schaut nach +z
RED, WINE, SAND, CREAM, TIP, RUST = map(paint, ("#a8431f", "#5a1c12", "#c98b52", "#d9c3a0", "#1c120f", "#c25a26"))
RIM = np.array([(-90, .098), (-60, .108), (-38, .126), (-18, .140), (0, .150), (18, .155), (36, .150), (52, .137), (66, .124), (80, .117), (90, .116)], float)


def outline(a): return np.interp(np.degrees(a), RIM[:, 0], RIM[:, 1])


def carapace(p):
    x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2] + 0.004; a = np.arctan2(z, x); r = np.hypot(x, z); deg = np.degrees(a); saw = np.clip((deg - 8) / 11.0, 0, 5) % 1; soft = outline(a); edge = soft + 0.0105 * np.where((deg > 8) & (deg < 63), saw ** 1.4 - 0.25, 0) + 0.0040 * np.where(deg > 72, np.cos((deg - 90) / 180 * math.pi * 26), 0); q = r / soft
    seg = lambda ax, az, bx, bz: (lambda t: np.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t))(np.clip(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1)); bell = lambda cx, cz, wx, wz: np.exp(-((x - cx) / wx) ** 2 - ((z - cz) / wz) ** 2)
    groove = np.minimum.reduce([seg(0.022, 0.004, 0.030, 0.034), seg(0.030, 0.034, 0.074, 0.062), seg(0.022, 0.004, 0.034, -0.030), seg(0.034, -0.030, 0.030, -0.075), seg(0.0, 0.004, 0.022, 0.004)])
    top = 0.146 - 0.046 * q ** 2.4 + 0.0060 * bell(0.0, 0.040, 0.030, 0.026) + 0.0060 * bell(0.078, -0.012, 0.040, 0.038) + 0.0040 * bell(0.0, -0.040, 0.026, 0.030) + 0.0035 * bell(0.058, 0.066, 0.022, 0.014) - 0.0055 * np.exp(-(groove / 0.0042) ** 2)
    low = 0.052 + 0.030 * q ** 3; d = both(both(y - top, low - y, 0.010), (r - edge) * 0.92, 0.012); hole = egg(np.stack([x, y, p[..., 2]], -1), (0.041, 0.121, 0.112), (0.0150, 0.0120, 0.0160)); return both(d * 0.86, -hole, 0.004)


def make_crab():
    b = Beast(); still = (0.0, 0.0, 0.0, 0.0)
    def rough(p, far, size, high): one, two, mark = cells(p / size, 5, 0.85); return high * np.sqrt(np.clip(1 - (one / 0.62) ** 2, 0, 1)) * (0.35 + 0.9 * mark) * far
    face_ = lambda p: mix(carapace(p), egg(p, (0, 0.086, 0.070), (0.060, 0.030, 0.036)), 0.012)
    body = lambda p: face_(p) - (lambda near: near)(0.0007 * fbm(p * 60, 3, 4))
    m = net(body, (-0.175, 0.035, -0.115), (0.175, 0.165, 0.130), 0.0019, 28000); n = normals(m); grain = rough(m.p, smooth(n[:, 1], 0.0, 0.4), 0.0062, 0.0013); m.p = m.p + n * grain[:, None]
    def coat(p, n, base, dark, seed, pale=0.06):
        wide = fbm(p * 13 + seed, 4, seed); spot, _, mark = cells(p / 0.0105 + seed, 7, 0.9); c = lerp(base, dark, smooth(wide, -0.10, 0.22)); c = lerp(c, SAND, smooth(spot, 0.34, 0.20) * (mark > 0.45) * 0.75); c = lerp(c, CREAM, smooth(-n[:, 1], 0.15, 0.70) * 0.85); return c * (0.86 + 0.55 * fbm(p * 90, 3, seed + 3))[:, None]
    x, y, z = m.p.T; c = coat(m.p, n, RED, WINE, 3); a = np.degrees(np.arctan2(z + 0.004, np.abs(x))); q = np.hypot(x, z + 0.004) / outline(np.radians(a)); c = lerp(c, RUST * 1.15, smooth(q, 0.90, 1.0) * smooth(n[:, 1], -0.5, 0.1) * 0.65); b.add(m, c, aBend=still)
    # Kieferfüße, Fühler, Augen
    for s in (-1, 1):
        plate = net(lambda p: many([slab(p, (s * 0.0125, 0.0850, 0.0990), (0.0112, 0.0150, 0.0070), 0.0045), slab(p, (s * 0.0165, 0.0990, 0.1010), (0.0080, 0.0050, 0.0050), 0.0030)], 0.002), *box([(s * 0.0125, 0.085, 0.099)], 0.034), 0.0014, 1800); b.add(plate, coat(plate.p, normals(plate) * 0, SAND, RUST, 5), aBend=still)
        stalk = net(lambda p: many([limb(p, (s * 0.036, 0.112, 0.092), (s * 0.0455, 0.139, 0.1130), (0.0090, 0.0075, 0.0092))], 0.002), *box([(s * 0.036, 0.112, 0.092), (s * 0.0455, 0.139, 0.113)], 0.013), 0.0012, 1200); b.add(stalk, coat(stalk.p, normals(stalk) * 0, RUST, WINE, 6), aBend=still)
        eye = net(lambda p: egg(p, (s * 0.0470, 0.1450, 0.1160), (0.0104, 0.0120, 0.0104)), *box([(s * 0.047, 0.145, 0.116)], 0.016), 0.0010, 2400); pit, _, _ = cells(eye.p / 0.0009, 2, 0.95); b.add(eye, lerp(paint("#0b0908"), paint("#2a2119"), pit * 0.6), aBend=still)
        for k, (from_, over, to, r) in enumerate([((s * 0.022, 0.104, 0.112), (s * 0.040, 0.150, 0.150), (s * 0.075, 0.158, 0.185), 0.0013), ((s * 0.010, 0.106, 0.115), (s * 0.013, 0.122, 0.130), (s * 0.018, 0.126, 0.138), 0.0016)]):
            line = curve([from_, over, to], 26); b.add(tri(tube(line, r * np.linspace(1, 0.25, 26), 6)), SAND * 0.7, aBend=still)
    # Laufbeine: Hüfte, langes flaches Glied, Knie, Schiene, spitze Klaue. Zwischen den Gliedern bleibt eine Kerbe
    for s in (-1, 1):
        for i in range(4):
            z = 0.045 - i * 0.042; out = 1 - abs(i - 1.3) * 0.08; P = np.array([(0.098, 0.074, z * 0.86), (0.132, 0.084, z), (0.222 * out, 0.147, z * 1.7 - 0.01), (0.275 * out, 0.10, z * 2.3 - 0.02), (0.315 * out, 0.0, z * 2.9 - 0.03)]) * [s, 1, 1]; knee = P[2] + (P[3] - P[2]) * 0.36; shin = P[3] + (P[4] - P[3]) * 0.30; end = P[4]; bow = (end + shin) / 2 + np.array([s * 0.006, 0.004, 0]); up = unit(np.cross(P[2] - P[1], (0, 0, 1))) * s; g = 1 - 0.10 * i
            pieces = [lambda p: limb(p, P[0], P[1], (0.0150, 0.0138), up, 0.85), lambda p: limb(p, P[1], P[2], np.array((0.0112, 0.0178, 0.0184, 0.0160, 0.0118)) * g, up, 0.56), lambda p: limb(p, P[2], knee, np.array((0.0106, 0.0132, 0.0112)) * g, up, 0.68), lambda p: limb(p, knee, shin, np.array((0.0094, 0.0128, 0.0118, 0.0084)) * g, up, 0.62), lambda p: np.minimum(limb(p, shin, bow, np.array((0.0078, 0.0076, 0.0060)) * g, up, 0.72), limb(p, bow, end, np.array((0.0060, 0.0040, 0.0012)) * g, up, 0.72))]
            def leg(p): out_ = pieces[0](p); [out_ := mix(out_, k(p), 0.0016) for k in pieces[1:]]; return out_ - 0.0005 * fbm(p * 75, 2, 9)
            m = net(leg, *box(P, 0.024), 0.0016, 4200); n = normals(m); m.p = m.p + n * rough(m.p, 1.0, 0.0050, 0.0007)[:, None]; c = coat(m.p, n, RED, WINE, 11 + i); joint = np.minimum.reduce([np.linalg.norm(m.p - q, axis=1) for q in (P[1], P[2], knee, shin)]); c = lerp(c, SAND * 1.05, smooth(joint, 0.013, 0.004) * 0.8); band = np.linalg.norm(m.p - (P[1] + P[2]) / 2, axis=1); c = lerp(c, WINE * 0.8, smooth(band, 0.014, 0.006) * 0.55); claw = np.clip(((m.p - bow) @ (end - bow)) / ((end - bow) @ (end - bow)), 0, 1); c = lerp(c, TIP, smooth(claw, 0.35, 0.75) * 0.9)
            way = round((P[4][2] / (0.4 + abs(P[4][0]) * 5)) * 16) * math.pi + (0 if s > 0 else 1.6)
            def swing(q): k = smooth(np.abs(q[:, 0]), 0.15, 0.31); return np.stack([0.035 * k, 0.032 * k, 0 * k, np.where(k > 0, way, way)], 1)
            b.add(m, c, aBend=swing(m.p)); rnd = np.random.default_rng(10 * i + (s > 0))
            for h in range(46):   # Borsten an den Kanten von Schiene und Klaue
                t = rnd.random(); a0, b0, r0 = [(knee, shin, 0.0068), (shin, bow, 0.0048), (bow, end, 0.0030)][h % 3]; at = a0 + (b0 - a0) * t; d0 = unit(b0 - a0); side = unit(np.cross(d0, up)); edge = up * rnd.choice([-1, 1]) + side * rnd.uniform(-0.5, 0.5); tip = at + unit(edge) * (r0 * g + rnd.uniform(0.003, 0.0065)) + d0 * 0.003; hair = tri(tube(np.array([at + unit(edge) * r0 * g * 0.6, (at + tip) / 2 + unit(edge) * r0 * 0.4, tip]), np.array([0.00042, 0.00032, 0.0001]), 3)); b.add(hair, SAND * 0.6, aBend=swing(hair.p))
    # Scheren: Oberarm, Handgelenk, dicke Hand, fester Finger unten, beweglicher oben, innen Höcker zum Knacken
    for s, big in ((-1, 0.94), (1, 1.10)):
        V = lambda x, y, z: np.array([s * x, y, z]); base = V(0.205, 0.100, 0.110); grow = lambda q: base + (q - base) * big
        arm = [V(0.104, 0.078, 0.052), V(0.196, 0.104, 0.088)]; wrist = V(0.214, 0.104, 0.124); palm = [grow(V(0.212, 0.098, 0.146)), grow(V(0.152, 0.094, 0.246))]; low = [grow(V(*q)) for q in ((0.158, 0.076, 0.240), (0.118, 0.066, 0.296), (0.074, 0.078, 0.326))]; high = [grow(V(*q)) for q in ((0.158, 0.116, 0.238), (0.126, 0.134, 0.292), (0.080, 0.108, 0.330))]; up = (0, 1, 0)
        def bite(p, line, sign):
            d = np.full(p.shape[:-1], 9.0)
            for k in range(7): t = 0.22 + k * 0.105; q = line[0] * (1 - t) ** 2 + line[1] * 2 * t * (1 - t) + line[2] * t * t; d = np.minimum(d, egg(p, q + np.array([0, sign * (0.0125 - 0.0085 * t) * big, 0]), np.array((0.0050, 0.0050, 0.0050)) * (1.15 - 0.55 * t)))
            return d
        def finger(p, line, radii, sign):
            pts = [line[0] * (1 - t) ** 2 + line[1] * 2 * t * (1 - t) + line[2] * t * t for t in np.linspace(0, 1, 6)]; r = np.interp(np.linspace(0, 1, 6), np.linspace(0, 1, len(radii)), radii) * big; d = limb(p, pts[0], pts[1], (r[0], r[1]), up, 0.80)
            for k in range(1, 5): d = mix(d, limb(p, pts[k], pts[k + 1], (r[k], r[k + 1]), up, 0.80), 0.003)
            return mix(d, bite(p, line, sign), 0.0022)
        hand = lambda p: mix(many([limb(p, palm[0], palm[1], np.array((0.0165, 0.0300, 0.0385, 0.0350, 0.0260)) * big, up, 0.66)], 0.004), finger(p, low, (0.0185, 0.0150, 0.0100, 0.0030), 1), 0.012)
        def claw(p): d = mix(limb(p, arm[0], arm[1], (0.0160, 0.0215, 0.0230, 0.0170), up, 0.72), egg(p, wrist, (0.0245, 0.0235, 0.0240)), 0.0016); d = mix(d, hand(p), 0.0016); return mix(d, finger(p, high, (0.0175, 0.0150, 0.0105, 0.0032), -1), 0.0012) - 0.0009 * fbm(p * 45, 3, 12)
        m = net(claw, *box([*arm, wrist, *palm, *low, *high], 0.044), 0.0019, 15000); n = normals(m); ridge = smooth(n[:, 1], 0.2, 0.7); m.p = m.p + n * rough(m.p, 0.5 + ridge, 0.0066, 0.0014)[:, None]; c = coat(m.p, n * [1, 0.8, 1], RUST, WINE, 21 + s)
        def tip(line): d = line[2] - line[0]; return np.clip(((m.p - line[0]) @ d) / (d @ d), 0, 1.2) * (np.minimum.reduce([np.linalg.norm(m.p - (line[0] * (1 - t) ** 2 + line[1] * 2 * t * (1 - t) + line[2] * t * t), axis=1) for t in np.linspace(0, 1, 14)]) < 0.026)
        dark = np.maximum(tip(low), tip(high)); c = lerp(c, TIP, smooth(dark + 0.10 * fbm(m.p * 60, 3, 6), 0.42, 0.56) * 0.93); joint = np.minimum(np.linalg.norm(m.p - arm[1], axis=1), np.linalg.norm(m.p - palm[0], axis=1)); c = lerp(c, SAND, smooth(joint, 0.021, 0.012) * 0.45); px, py, pz = m.p.T
        b.add(m, c, aBend=np.stack([s * 0.05 * smooth(pz, 0.10, 0.32), 0.17 * smooth(pz, 0.10, 0.30), -0.05 * smooth(pz, 0.12, 0.3), np.full(len(px), 100 if s > 0 else 102.4)], 1))
    b.store(CRAB, 0.06, floor=False)


# ------------------------------------------------------------------------------------------------ Die Krake: Kopf und Mantel, Blick nach +z
EYE, LOOK, BALL = np.array((0.082, 0.156, 0.046)), unit((0.86, 0.10, 0.50)), 0.0290
ACROSS = unit(np.cross((0, 1, 0), LOOK)); ABOVE = np.cross(LOOK, ACROSS)


def sac(p):
    x = np.abs(p[..., 0]); q = np.stack([x, p[..., 1], p[..., 2]], -1); a = np.arctan2(p[..., 2], p[..., 0]); c, s = math.cos(0.42), math.sin(0.42); o = p - np.array((0, 0.190, -0.130)); o = np.stack([o[..., 0], o[..., 1] * c + o[..., 2] * s, o[..., 2] * c - o[..., 1] * s], -1); o[..., :2] = o[..., :2] / (1 - 0.9 * np.clip(-o[..., 2] - 0.02, 0, 0.17) - 0.9 * np.clip(o[..., 2] - 0.05, 0, 0.12))[..., None]; mantle = egg(o, (0, 0, 0), (0.124, 0.112, 0.178)) * 0.85
    d = mix(mantle, egg(p, (0, 0.108, 0.012), (0.080, 0.078, 0.082)), 0.030); d = mix(d, egg(q, EYE, (0.0430, 0.0420, 0.0430)), 0.026); d = mix(d, egg(q, (0.030, 0.150, 0.052), (0.040, 0.030, 0.030)), 0.03)
    r = 1 + 0.07 * np.cos(8 * a + math.pi); d = mix(d, egg(p / np.stack([r, np.ones_like(r), r], -1), (0, 0.012, 0), (0.094, 0.058, 0.094)), 0.030); return d


def make_octopus():
    b = Beast(); path = curve([(0.050, 0.060, -0.055), (0.096, 0.062, -0.022), (0.122, 0.068, 0.018), (0.134, 0.078, 0.054)], 9)
    def pipe(p, grow, start=0): d = np.full(p.shape[:-1], 9.0); r = np.interp(np.linspace(0, 1, 9), [0, 0.5, 0.85, 1], [0.029, 0.023, 0.0160, 0.0172]) + grow; return many([limb(p, path[k], path[k + 1], (r[k], r[k + 1])) for k in range(start, 8)], 0.004)
    def lids(p):   # eine schmale, waagerechte Öffnung mit dickem Rand
        x = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1) - EYE; far, h, v = x @ LOOK, x @ ACROSS, x @ ABOVE; v = v + 0.004 - 0.10 * np.abs(h); gap = (np.sqrt((h / 0.0250) ** 2 + (v / np.where(v > 0, 0.0105, 0.0125)) ** 2 + 1e-9) - 1) * 0.0105; return np.maximum(gap, 0.004 - far), np.linalg.norm(x, axis=-1) - BALL - 0.0006, gap, far
    def skin(p):
        d = sac(p); gap, ball, wide, far = lids(p); ring = np.exp(-((wide - 0.0060) / 0.0045) ** 2) * (far > 0); d = d - 0.0030 * ring; d = mix(d, pipe(p, 0), 0.010); d = both(d, -np.minimum(pipe(p, -0.0048, 5), limb(p, path[-2], path[-1] + (path[-1] - path[-2]) * 1.6, (0.0112, 0.0130))), 0.003); d = both(d, -gap, 0.0035); d = both(d, -ball, 0.001)
        calm = smooth(wide, 0.004, 0.022) if True else 1; back = smooth(p[..., 2], 0.02, -0.10); crease = 1 - np.abs(noise((p * [34, 34, 13]).reshape(-1, 3), 5).reshape(p.shape[:-1])) * 2.2; return d - np.where(far > -0.02, calm, 1) * (0.0020 * fbm(p.reshape(-1, 3) * 30, 4, 3).reshape(p.shape[:-1]) + 0.0016 * back * np.clip(crease, 0, 1) ** 2)
    m = net(skin, (-0.17, -0.055, -0.375), (0.17, 0.375, 0.155), 0.0029, 62000); n = normals(m); gap, _, wide, far = lids(m.p); calm = np.where(far > 0, smooth(wide, 0.003, 0.016), 1) * smooth(np.linalg.norm(m.p - path[-1], axis=1), 0.022, 0.05); up = smooth(n[:, 1], -0.5, 0.3)
    small, _, mark = cells(m.p / 0.0088, 4, 0.85); wart, _, big = cells(m.p / 0.040, 9, 0.8); m.p = m.p + n * (calm * (0.0017 * np.sqrt(np.clip(1 - (small / 0.60) ** 2, 0, 1)) * (0.3 + mark) + up * (big > 0.45) * 0.0105 * np.clip(1 - wart / 0.27, 0, 1) ** 1.6))[:, None]
    lip = np.where(far > 0, smooth(wide, 0.0045, 0.001), 0) * 0.35; b.add(m, (1, 1, 1), aRest=m.p, aPale=lip[:, None]); b.store(SKULL, 0.12, painted=False)
    # Augen: Goldbraune Iris mit dunklen Sprenkeln, die Pupille ein liegender Balken
    b = Beast(); rings, sides = 56, 112
    for s in (-1, 1):
        k = np.array([s, 1, 1]); p, c = [], []
        for i in range(rings + 1):
            t = i / rings * 1.75
            for j in range(sides): a = j / sides * TAU; p.append(EYE + BALL * (LOOK * math.cos(t) + (ACROSS * math.cos(a) + ABOVE * math.sin(a)) * math.sin(t)))
        p = np.array(p); q = p - EYE; h, v = q @ ACROSS, q @ ABOVE + 0.0015; r = np.hypot(h, v); a = np.arctan2(v, h); ray = fbm(np.stack([np.cos(a) * 7, np.sin(a) * 7, r * 60], 1), 4, 3); fleck, _, mark = cells(np.stack([h, v, 0 * h], 1) / 0.0021, 3, 0.9)
        c = lerp(paint("#9c7a3c"), paint("#4a3216"), smooth(ray, -0.12, 0.25)); c = lerp(c, paint("#d8c08a"), smooth(ray, -0.12, -0.35) * 0.6); c = lerp(c, paint("#1d1209"), smooth(fleck, 0.32, 0.18) * (mark > 0.4) * 0.8); c = lerp(c, paint("#20140b"), smooth(r, 0.0165, 0.0230)); bar = np.maximum(np.abs(h) / 0.0140, 0) ** 4 + (np.abs(v - 9.0 * h * h) / (0.0037 + 0.0012 * smooth(np.abs(h), 0.004, 0.012))) ** 4; c = lerp(c, paint("#d9c79a") * 0.8, smooth(bar, 2.6, 1.3) * 0.7); c = lerp(c, paint("#030303"), smooth(bar, 1.35, 0.85))
        f = [(i * sides + j, (i + 1) * sides + j, (i + 1) * sides + (j + 1) % sides, i * sides + (j + 1) % sides) for i in range(rings) for j in range(sides)]; f = f if s > 0 else [t[::-1] for t in f]; m = tri(Mesh(p * k, f)); n = normals(m); 
        if ((m.p - EYE * k) * n).sum() < 0: m = tri(Mesh(p * k, [t[::-1] for t in f]))
        b.add(m, c)
    b.store(EYES, 0.01)


if __name__ == "__main__":
    for job in JOBS or ["crab", "octopus"]: globals()[f"make_{job}"]()
