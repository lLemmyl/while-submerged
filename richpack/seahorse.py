"""Seepferdchen und das Seegras, an dem sie sich festhalten, für die Stufe „Ultra Ultra“. Gelenke und Halme wie in web/js/residents.js.
blender -b -P richpack/seahorse.py -- FORMEN ZIEL [body head stalks]"""
import math
import os
import sys

WANTED = sys.argv[sys.argv.index("--") + 3:]; sys.argv = sys.argv[:sys.argv.index("--") + 3] + ["still"]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import beasts as own  # noqa: E402
from beasts import TAU, Beast, both, cells, cone, curve, egg, fbm, lerp, many, mix, net, normals, paint, smooth  # noqa: E402
from forms import Mesh, slim  # noqa: E402

V = np.array
BODY, HEAD, STALKS = "2588_4050_-5_1_-3_5_25_3", "1419_2560_-1_-1_-2_9_6_2", "1263_2176_-28_-6_-24_34_62_19"
NECK, STEM = V([-0.018, 0.468, 0.0]), 0.045   # um NECK dreht sich der Kopf, bei x = STEM steht der Halm
BASE, DARK, PALE = paint("#a39684"), paint("#4a3a2c"), paint("#f0e6d2")
wrap = lambda a: (a + math.pi) % TAU - math.pi
bell = lambda x, w: np.exp(-(x / w) ** 2)


def quads(rows, cols, closed=True):
    f = [(i * cols + k, i * cols + (k + 1) % cols, (i + 1) * cols + (k + 1) % cols, (i + 1) * cols + k) for i in range(rows - 1) for k in range(cols if closed else cols - 1)]; f = V(f); return np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])


def outside(p, f, centre):
    e = p[f]; s = np.einsum("ij,ij->", e.mean(1) - centre, np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0])); return f if s > 0 else f[:, ::-1]


def coat(p, seed=3):
    """Helle Punkte und feine Linien auf fleckigem Grund. Die Farbe des Tiers kommt im Spiel dazu"""
    a, b = fbm(p * 26 + seed, 4, seed), fbm(p * 95, 3, seed + 4); one, _, mark = cells(p / 0.0072, 6, 0.9); c = lerp(BASE * 1.05, DARK, smooth(a, 0.02, 0.30) * 0.75); c = c * (0.86 + 0.55 * b)[:, None]
    return lerp(c, PALE, smooth(one, 0.26, 0.12) * (mark > 0.60) * 0.85)


def make_body():
    b = Beast(); turn = np.linspace(2.0, 2.0 - 1.85 * TAU, 44); k = np.linspace(0, 1, 44); coil = np.stack([STEM + (0.0235 - 0.0060 * k) * np.cos(turn), 0.066 - 0.050 * k, (0.0235 - 0.0060 * k) * np.sin(turn)], 1)
    path = np.concatenate([V([[-0.034, 0.506, 0], [-0.030, 0.480, 0], [-0.020, 0.448, 0], [-0.006, 0.408, 0], [0.012, 0.362, 0], [0.018, 0.318, 0], [0.010, 0.272, 0], [-0.010, 0.226, 0], [-0.030, 0.182, 0], [-0.038, 0.142, 0.001], [-0.028, 0.108, 0.006], [-0.004, 0.082, 0.016]]), coil[::4]]); line = curve(path, 4000); far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]); far /= 1; total = far[-1]
    N, M = 1500, 96; s = np.linspace(0, total, N); c = np.stack([np.interp(s, far, line[:, i]) for i in range(3)], 1); T = np.gradient(c, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    side = np.empty((N, 3)); v = V([0, 0, 1.0])
    for i in range(N): v = v - T[i] * (v @ T[i]); v /= np.linalg.norm(v); side[i] = v
    front = np.cross(side, T); front *= np.sign(front[N // 4, 0]); deep = np.interp(s, [0, 0.03, 0.07, 0.125, 0.18, 0.235, 0.275, 0.32, 0.40, total], [0.019, 0.0225, 0.030, 0.0470, 0.0520, 0.0400, 0.0225, 0.0185, 0.0145, 0.0042]); wide = np.interp(s, [0, 0.03, 0.07, 0.125, 0.18, 0.235, 0.275, 0.32, 0.40, total], [0.0175, 0.0200, 0.0250, 0.0335, 0.0360, 0.0290, 0.0200, 0.0175, 0.0140, 0.0042])
    gap = np.interp(s, [0, 0.05, 0.24, 0.30, total], [0.018, 0.0220, 0.0215, 0.0125, 0.0050]); phase = np.cumsum(np.concatenate([[0], np.diff(s) / gap[1:]])); ring = bell((phase % 1) - 0.5, 0.15); number = np.floor(phase); tail = smooth(s, 0.235, 0.285); a = np.arange(M) * TAU / M
    keel = lambda where, w: sum(bell(wrap(a - q), w) for q in where); trunk, four = keel(V([0, 0.86, -0.86, 1.72, -1.72, 2.62, -2.62]), 0.13), keel(V([0.785, -0.785, 2.356, -2.356]), 0.20); K = trunk[None] * (1 - tail[:, None]) + four[None] * tail[:, None]
    B = ring[:, None]; long = (number[:, None] % 3 == 1); neck = smooth(s, 0.0, 0.035)[:, None]; bulge = 1 + neck * (0.055 * B + 0.075 * K + 0.085 * B * K - 0.060 * (1 - B) * (1 - K)) ; grown = np.linspace(1, 0.75, N)[:, None]; spike = neck * (B ** 4) * (K ** 4) * (0.0042 + 0.0052 * long) * np.interp(s, [0, 0.2, 0.3, total], [0.9, 1.0, 0.75, 0.10])[:, None]
    ca, sa = np.cos(a)[None], np.sin(a)[None]; shape = c[:, None] + front[:, None] * ((ca * deep[:, None] * bulge + ca * spike) * np.where(ca > 0, 1.0, 0.86))[..., None] + side[:, None] * (sa * wide[:, None] * bulge + sa * spike)[..., None]; p = shape.reshape(-1, 3)
    f = quads(N, M); f = outside(p, f, c[np.repeat(np.arange(N), M)][f[:, 0]] if False else np.repeat(c, M, 0)[f[:, 0]]); end = len(p); p = np.concatenate([p, c[-1:]]); f = np.concatenate([f, V([((N - 1) * M + k, (N - 1) * M + (k + 1) % M, end) for k in range(M)])]); m = Mesh(p, f); n = normals(m); p = p + n * (0.00035 * fbm(p * 220, 3, 2))[:, None]
    tone = np.append((B * K).ravel(), 0); low = np.append((np.broadcast_to(np.clip(ca, 0, 1), (N, M)) * (1 - tail[:, None])).ravel(), 0); valley = np.append(((1 - B) * (1 - K)).ravel(), 0); saddle = np.append(np.repeat(smooth(np.sin(number * 1.6 + 0.4), 0.55, 0.95) * 1.0, M), 0); q = coat(p); q = lerp(q, DARK, 0.40 * saddle); q = lerp(q, PALE, smooth(tone, 0.25, 0.85) * 0.70); q = lerp(q, PALE * 0.9, low ** 2 * 0.45); q = q * (1 - 0.38 * valley)[:, None]
    lines = smooth(np.abs(np.sin(np.append(np.broadcast_to(a * 11, (N, M)).ravel(), 0) + 1.6 * fbm(p * 60, 2, 9))), 0.20, 0.05) * valley; q = lerp(q, PALE, lines * 0.35)
    breath = np.where((p[:, 1] > 0.24) & (p[:, 1] < 0.42) & (p[:, 0] > 0.02), 0.0040 * smooth(p[:, 0], 0.02, 0.06), 0); m = change_(Mesh(p, f), q, breath, 46000); b.add(m[0], m[1], aBend=np.stack([m[2], 0 * m[2], 0 * m[2], 0 * m[2]], 1))
    fan(b, V([-0.030, 0.318, 0]), V([-1.0, 0.16, 0]), V([0.10, 1.0, 0]), 0.052, 0.092, 19, lambda q: np.stack([0 * q[:, 0], 0 * q[:, 0], 0.62 * np.clip(-0.036 - q[:, 0], 0, 1) + 0.0004, 60 + q[:, 1] * 38], 1)); b.store(BODY, 0.03)


def change_(m, color, more, most):
    """Dünnt aus und nimmt Farbe und Ausschlag mit"""
    import diver; diver.JOBS = ["nothing"]; import workshop as w
    q, f = w.thin(np.concatenate([m.p, color, more[:, None]], 1), np.asarray(m.f, int), most); return Mesh(q[:, :3], f), np.clip(q[:, 3:6], 0, None), q[:, 6]


def fan(b, at, out, up, long, high, rays, how, round_=0.35):
    """Flosse: feine Strahlen, dazwischen Haut. out: wohin sie steht, up: ihre Wurzel entlang"""
    out, up = out / np.linalg.norm(out), up / np.linalg.norm(up); n = np.cross(out, up); N, M = rays * 8 + 1, 26; u, v = np.meshgrid(np.linspace(-1, 1, N), np.linspace(0, 1, M), indexing="ij"); ray = np.abs(np.cos((u + 1) / 2 * rays * math.pi)) ** 8; edge = np.sqrt(np.clip(1 - 0.80 * np.abs(u) ** 2.6, 0.02, 1)); reach = long * edge * (1 - 0.05 * (1 - ray)); spread = 1 + round_ * v
    p = at + out * (v * reach)[..., None] + up * (u * high / 2 * spread * (1 - 0.0 * v))[..., None]; thick = (0.00045 + 0.0009 * ray * (1 - 0.75 * v))[..., None] * n; P = np.concatenate([(p + thick).reshape(-1, 3), (p - thick).reshape(-1, 3)]); f = quads(N, M, False); g = np.concatenate([f, f[:, ::-1] + N * M]); e = P[g[0]]; g = g if np.dot(np.cross(e[1] - e[0], e[2] - e[0]), n) > 0 else g[:, ::-1]
    c = lerp(BASE * 0.95, PALE, ray * 0.55) * (0.70 + 0.35 * v)[..., None]; band = smooth(np.abs(v - 0.80), 0.10, 0.03) * 0.5; c = lerp(c, DARK, band); c = np.concatenate([c.reshape(-1, 3)] * 2); b.add(Mesh(P, g), c, aBend=how(P))


def make_head():
    b = Beast(); still = (0.0, 0.0, 0.0, 0.0); eye = lambda s: V([0.0315, 0.5275, s * 0.0205])
    def flesh(p):
        q = p.copy(); q[:, 2] = np.abs(q[:, 2]); parts = [egg(q, (0.014, 0.517, 0), (0.037, 0.030, 0.0235)), egg(q, (-0.012, 0.502, 0.004), (0.030, 0.0315, 0.0245)), cone(q, (-0.030, 0.486, 0), (-0.020, 0.460, 0), 0.0205, 0.0200), cone(q, (0.036, 0.516, 0), (0.090, 0.4935, 0), 0.0165, 0.0098, (1, 1, 0.86)), cone(q, (0.085, 0.4955, 0), (0.142, 0.4765, 0), 0.0100, 0.0088, (1, 1, 0.90)), egg(q, (0.146, 0.4755, 0), (0.0095, 0.0125, 0.0098)), egg(q, (0.0315, 0.5275, 0.0165), (0.0150, 0.0145, 0.0100)), cone(q, (0.000, 0.535, 0), (-0.007, 0.556, 0), 0.0155, 0.0100)]
        d = many(parts, 0.010); top = V([-0.009, 0.562, 0])
        for t in np.arange(5) * TAU / 5 + 0.3: d = mix(d, cone(p, top + [0.005 * math.cos(t), -0.004, 0.005 * math.sin(t)], top + [-0.004 + 0.0155 * math.cos(t), 0.010 + 0.003 * math.cos(t), 0.0155 * math.sin(t)], 0.0046, 0.0014), 0.004)
        for a, c, r in (((0.024, 0.540, 0.018), (0.020, 0.556, 0.0265), 0.0042), ((-0.006, 0.490, 0.026), (-0.012, 0.482, 0.0355), 0.0042), ((0.050, 0.526, 0), (0.054, 0.5385, 0), 0.0042), ((0.010, 0.484, 0.018), (0.008, 0.473, 0.0235), 0.0036)): d = mix(d, cone(q, a, c, r, 0.0010), 0.005)
        d = -mix(-d, egg(q, (0.0332, 0.5290, 0.0315), (0.0092, 0.0090, 0.0090)), 0.0015); cover = np.abs(np.hypot(q[:, 0] + 0.004, (q[:, 1] - 0.5015) * 0.92) - 0.0235); gill = 0.0013 * bell(cover, 0.0016) * (q[:, 2] > 0.012) * (q[:, 0] < 0.012); mouth = 0.0030 * bell(q[:, 1] - 0.4800 - (q[:, 0] - 0.1500) * 0.55, 0.0011) * smooth(q[:, 0], 0.1430, 0.1500); rays = np.arctan2(q[:, 1] - 0.505, q[:, 0] - 0.016); cheek = 0.0005 * np.cos(rays * 26) * smooth(np.hypot(q[:, 0] + 0.004, q[:, 1] - 0.5015), 0.022, 0.014) * (q[:, 2] > 0.010)
        rings = 0.0006 * np.cos((q[:, 0] - 0.06) * 900) * smooth(q[:, 0], 0.055, 0.075) * smooth(q[:, 0], 0.140, 0.130); return d + gill + mouth + cheek + rings
    m = net(flesh, (-0.062, 0.434, -0.044), (0.162, 0.590, 0.044), 0.00115, 34000); m.f = np.asarray(m.f, int); n = normals(m); p = m.p = m.p + n * (0.0004 * fbm(m.p * 260, 3, 2))[:, None]; m.p = p; q = coat(p, 5); z = np.abs(p[:, 2]); away = np.hypot(p[:, 0] - 0.0315, p[:, 1] - 0.5275); angle = np.arctan2(p[:, 1] - 0.5275, p[:, 0] - 0.0315); star = smooth(np.abs(np.sin(angle * 7 + 0.7 * fbm(p * 90, 2, 3))), 0.28, 0.08) * smooth(away, 0.0115, 0.0150) * smooth(away, 0.040, 0.022) * (z > 0.008)
    q = lerp(q, PALE, star * 0.85); q = lerp(q, DARK, 0.55 * bell(away - 0.0120, 0.0022) * (z > 0.012)); q = lerp(q, PALE, 0.65 * smooth(p[:, 1], 0.560, 0.574)); band = smooth(np.sin((p[:, 0] - 0.05) * 210), 0.35, 0.85) * smooth(p[:, 0], 0.055, 0.075); q = lerp(q, PALE, band * 0.45); q = lerp(q, DARK * 0.4, bell(p[:, 1] - 0.4800 - (p[:, 0] - 0.1500) * 0.55, 0.0016) * smooth(p[:, 0], 0.1430, 0.1500)); b.add(Mesh(p - NECK, m.f), q, aBend=still)
    for s in (-1, 1):   # Auge: dunkle Pupille, goldene Iris mit feinen Strahlen, die Hornhaut wölbt sich darüber
        o = V([0.0330, 0.5288, s * 0.0262]); u, v = np.meshgrid(np.linspace(0, math.pi / 2, 40), np.arange(64) * TAU / 64, indexing="ij"); r = 0.0083; P = np.stack([np.sin(u) * np.cos(v) * r, np.sin(u) * np.sin(v) * r, s * np.cos(u) * r * 0.86], -1).reshape(-1, 3); d = np.sin(u).ravel(); a = v.ravel(); iris = lerp(paint("#c98a2a"), paint("#5c2f10"), smooth(np.abs(np.sin(a * 13 + 2 * np.sin(a * 5))), 0.7, 0.1) * 0.7); iris = lerp(iris, paint("#f3d88a"), bell(d - 0.52, 0.05) * 0.9); iris = lerp(iris, paint("#120c08"), smooth(d, 0.80, 0.95)); c = np.where((d < 0.47)[:, None], V([0.003, 0.003, 0.004]), iris); f = quads(40, 64); b.add(Mesh(P + o - NECK, outside(P, f, V([0, 0, 0]))), c, aBend=(0.0008, 0.0004, 0.0, 0.5))
        fan(b, V([-0.013, 0.497, s * 0.0265]) - NECK, V([-0.72, 0.05, s * 0.62]), V([0.12, 1.0, 0.0]), 0.020, 0.024, 11, lambda P, s=s: np.stack([0 * P[:, 0], 0 * P[:, 0], 0.22 * np.clip(np.abs(P[:, 2]) - 0.0265, 0, 1) * np.sign(s), 60 + P[:, 1] * 80], 1))
    b.store(HEAD, 0.02)


def make_stalks():
    """Seegras: Bündel aus bandförmigen Blättern, alt und jung, mit Aufwuchs. An der festen Mitte halten sich die Tiere"""
    b, rnd = Beast(), np.random.default_rng(5); young, old, dead, crust = map(paint, ("#93a552", "#62783a", "#9a7c4a", "#c9bfa6"))
    def leaf(foot, high, wide, lean, curl, stiff, age):
        n, m = 64, 7; t = np.linspace(0, 1, n); bend = np.clip((t * high - stiff) / max(0.05, high), 0, 1) ** 1.7; way = V([math.cos(lean), math.sin(lean)]); x = foot[0] + way[0] * curl * bend; z = foot[1] + way[1] * curl * bend; y = -0.24 + (high + 0.24) * t - 0.35 * curl * bend ** 2; a0 = rnd.random() * TAU; twist = a0 + 1.6 * (rnd.random() - 0.5) * t; w = wide * np.minimum(1, 0.55 + t * 4) * np.sqrt(np.clip((1.003 - t) / 0.05, 0, 1)); e = np.linspace(-1, 1, m); P = []
        for g in (1, -1): P.append(np.stack([x[:, None] + np.cos(twist)[:, None] * w[:, None] * e, np.broadcast_to(y[:, None], (n, m)), z[:, None] + np.sin(twist)[:, None] * w[:, None] * e], -1) + (np.stack([-np.sin(twist), 0 * t, np.cos(twist)], -1)[:, None] * (g * 0.0006 + 0.0011 * (1 - e ** 2)[None, :, None])))
        P = np.concatenate([q.reshape(-1, 3) for q in P]); f = quads(n, m, False); f = np.concatenate([f, f[:, ::-1] + n * m]); T, E = np.repeat(t, m), np.tile(e, n); T, E = np.tile(T, 2), np.tile(E, 2); c = lerp(young, old, smooth(T, 0.60, 0.05) * 0.6 + 0.2 * rnd.random()); c = lerp(c, dead, np.clip(age * smooth(T, 0.62, 1.0) + 0.5 * age * smooth(fbm(P * 22, 3, 4), 0.05, 0.25), 0, 1)); c = c * (0.82 + 0.20 * np.cos(E * 14))[:, None] * (0.75 + 0.45 * T)[:, None]
        spot, _, mark = cells(P / 0.0085, 5, 0.9); grown = smooth(spot, 0.42, 0.25) * (mark > 0.62) * smooth(T, 0.25, 0.75) * (0.35 + 0.65 * age); c = lerp(c, crust, grown * 0.85); h = np.maximum(0, P[:, 1]) ** 1.5; b.add(Mesh(P, f), c, aBend=np.stack([0.085 * h, 0 * h, 0.05 * h, P[:, 1] * 0.8], 1))
    for sx, sz, hold in [[0, 0, 0.30], [0.50, 0.18, 0.46], [-0.46, 0.24, 0.22], [0.08, -0.46, 0.38]]:
        for i in range(8): r, a = 0.0055 * math.sqrt(rnd.random()), rnd.random() * TAU; leaf((sx + r * math.cos(a), sz + r * math.sin(a)), hold + 0.42 + 0.50 * rnd.random(), 0.0044 + 0.0018 * rnd.random(), rnd.random() * TAU, 0.10 + 0.24 * rnd.random(), hold + 0.06, rnd.random() * 0.9)   # daran hält es sich fest
        for i in range(20): r, a = 0.03 + 0.12 * rnd.random(), rnd.random() * TAU; leaf((sx + r * math.cos(a), sz + r * math.sin(a)), 0.22 + 0.55 * rnd.random() ** 1.3, 0.0034 + 0.0026 * rnd.random(), a + (rnd.random() - 0.5) * 1.5, 0.05 + 0.26 * rnd.random(), 0.05, rnd.random())
    for i in range(50): r, a = 0.05 + 0.60 * math.sqrt(rnd.random()), rnd.random() * TAU; leaf((r * math.cos(a), r * math.sin(a) * 0.85), 0.12 + 0.42 * rnd.random() ** 1.4, 0.0032 + 0.0024 * rnd.random(), rnd.random() * TAU, 0.04 + 0.22 * rnd.random(), 0.03, rnd.random())
    b.store(STALKS, 0.12)


for job in WANTED or ["body", "head", "stalks"]: globals()[f"make_{job}"]()
