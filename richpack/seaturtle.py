"""Suppenschildkröte für die Stufe „Tiefsee“. Gelenke und Maße wie in web/js/visitors.js.     blender -b -P richpack/seaturtle.py -- FORMEN ZIEL [body flipper paddle]"""
import math
import os
import sys

WANTED = sys.argv[sys.argv.index("--") + 3:]; sys.argv = sys.argv[:sys.argv.index("--") + 3] + ["still"]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from beasts import TAU, TARGET, both, cells, cone, egg, fbm, lerp, many, mix, net, noise, normals, paint, smooth  # noqa: E402
from forms import Mesh, join, shade  # noqa: E402

V = np.array
bell = lambda x, w: np.exp(-(x / w) ** 2)
HORN, SKIN, EYE = 0.6, 0.0, 1.0   # was eine Stelle ist, für den Stoff im Spiel
CREAM, SEAM, SCALE, WARM, OLIVE, BLACK, AMBER, BROWN = map(paint, ("#c9bd98", "#d3c39b", "#3a2a1c", "#6b4424", "#6f6a4c", "#17110b", "#a8762f", "#4a3018"))


class Body:
    def __init__(self): self.parts, self.most = [], []
    def add(self, p, f, color, kind, most=10 ** 9): n = len(p); self.most.append(most); self.parts.append((Mesh(p, np.asarray(f, int)), np.broadcast_to(V(color, float), (n, 3)), np.broadcast_to(V(kind, float), (n,))))
    def store(self, name, reach=0.09):
        import diver; diver.JOBS = ["nothing"]; import workshop as w; parts = []
        for (q, c, k), most in zip(self.parts, self.most): r, f = w.thin(np.concatenate([q.p, c, k[:, None]], 1), np.asarray(q.f, int), most); parts.append((Mesh(r[:, :3], f), r[:, 3:6], r[:, 6]))
        self.parts = parts; m = join([q[0] for q in self.parts]); m.f = np.asarray(m.f, np.uint32); ao = shade(m, reach=reach, floor=False, samples=64)
        np.savez(f"{TARGET}/yard-{name}.npz", p=m.p, n=normals(m), f=m.f, ao=ao.astype(np.float32), worn=np.zeros(len(m.p), np.float32), scaly=np.concatenate([q[2] for q in self.parts]).astype(np.float32), a_color=np.clip(np.concatenate([q[1] for q in self.parts]), 0, None).astype(np.float32))
        print("NEU", name, len(m.f), "Dreiecke", np.round(m.p.min(0), 3), np.round(m.p.max(0), 3), flush=True)


def quads(rows, cols, closed=True):
    f = V([(i * cols + k, i * cols + (k + 1) % cols, (i + 1) * cols + (k + 1) % cols, (i + 1) * cols + k) for i in range(rows - 1) for k in range(cols if closed else cols - 1)]); return np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])


# ------------------------------------------------------------------------------------------------ Panzer
PLATES = V([[0, 0.76], [0, 0.38], [0, -0.02], [0, -0.42], [0, -0.78], *[[s * a, b] for s in (-1, 1) for a, b in ((0.50, 0.60), (0.61, 0.18), (0.57, -0.27), (0.43, -0.66))]])


def shell(b):
    """Oben die Schilde mit ihren Strahlen, am Rand vierundzwanzig Randschilde, darunter der flache Bauchpanzer"""
    N, M = 300, 1000; s = np.linspace(0, 1, N); s = np.where(s < 0.5, s * 1.0, s); a = np.arange(M) * TAU / M; Q, A = np.meshgrid(np.linspace(0, 1, N) ** 0.92, a, indexing="ij"); u, v = np.sin(A) * Q, np.cos(A) * Q
    part = (A / TAU * 24 + 0.5) % 1; gap = np.minimum(part, 1 - part); number = np.floor(A / TAU * 24 + 0.5) % 24; back = smooth(-np.cos(A), -0.1, 0.9)
    saw = back * (0.030 * (part - 0.35) * smooth(gap, 0, 0.10) - 0.020 * smooth(gap, 0.10, 0)) - (1 - back) * 0.006 * smooth(gap, 0.08, 0); edge = 1 + smooth(Q, 0.88, 1.0) * saw
    wide = 0.275 * (1 - 0.24 * np.clip(-v, 0, None) ** 2) * (1 + 0.030 * smooth(np.cos(A), 0.2, 0.7) * smooth(np.cos(A), 1.0, 0.75)); long = np.where(v > 0, 0.32, 0.375); x, z = u * wide * edge, v * long * edge
    far2 = np.stack([np.hypot(u - q[0], (v - q[1]) * 1.02) for q in PLATES]); order = np.sort(far2, 0); who = far2.argmin(0); far, split = order[0], order[1] - order[0]; way = np.arctan2(v - PLATES[who, 1], u - PLATES[who, 0]); P = np.stack([x, 0 * x, z], -1).reshape(-1, 3); wob = fbm(P * 26, 3, 5).reshape(N, M)
    rimline = np.abs(Q - 0.845 - 0.006 * np.cos(A * 24)); inner = smooth(Q, 0.862, 0.838); split = split + 0.010 * wob; seam = np.maximum(bell(split, 0.0135) * inner, np.maximum(bell(rimline, 0.0085), (1 - inner) * bell(gap, 0.030)))
    w = way + who * 1.7; C, S = np.cos(w), np.sin(w); ray = 0.5 + 0.55 * noise(np.stack([C * 8, S * 8, who + far * 1.6], -1).reshape(-1, 3), 5).reshape(N, M) + 0.40 * noise(np.stack([C * 22, S * 22, who + far * 4], -1).reshape(-1, 3), 6).reshape(N, M) + 0.22 * noise(np.stack([C * 60, S * 60, who + far * 9], -1).reshape(-1, 3), 7).reshape(N, M)
    core = smooth(far, 0.02, 0.14); rings = np.sin(far * 170 + 5 * wob) * smooth(far, 0.42, 0.16); swell = 0.0042 * smooth(split, 0.0, 0.20) * inner + 0.0030 * (1 - inner) * smooth(gap, 0, 0.25)
    y = 0.022 + 0.165 * np.clip(1 - Q ** 2.35, 0, 1) ** 0.74 + 0.012 * smooth(Q, 0.86, 1.0) + swell - 0.0052 * seam + 0.0022 * bell(u, 0.05) * inner + 0.00035 * rings * inner + 0.0009 * fbm(np.stack([x, y0 := x * 0, z], -1).reshape(-1, 3) * 55, 4, 3).reshape(N, M)
    paint_ = lerp(BROWN * 0.9, AMBER * 0.85, smooth(ray, 0.48, 0.86) * core); paint_ = lerp(paint_, BLACK * 1.3, smooth(ray, 0.36, 0.10) * 0.85); paint_ = lerp(paint_, BROWN * 0.7, (1 - core) * 0.6)
    fan = 0.5 + 0.55 * noise(np.stack([A * 24, Q * 4, number], -1).reshape(-1, 3), 8).reshape(N, M) + 0.25 * noise(np.stack([A * 90, Q * 6, number], -1).reshape(-1, 3), 9).reshape(N, M); rim = lerp(BROWN, AMBER * 0.95, smooth(fan, 0.45, 0.85) * 0.9); rim = lerp(rim, CREAM * 0.8, smooth(Q, 0.972, 0.995) * 0.55); rim = lerp(rim, BLACK * 1.4, smooth(fan, 0.32, 0.10) * 0.7); paint_ = lerp(rim, paint_, inner); paint_ = lerp(paint_, BLACK, seam * 0.72)
    p = np.stack([x, y, z], -1).reshape(-1, 3); c = paint_.reshape(-1, 3); green = smooth(fbm(p * 11, 4, 9), 0.02, 0.24); c = lerp(c, paint("#454b28") * (0.8 + 0.8 * fbm(p * 60, 3, 2))[:, None], green * 0.55 * (0.6 + 0.4 * seam.ravel())); c = lerp(c, paint("#7d7a63"), 0.35 * smooth(fbm(p * 7 + 3, 4, 4), 0.10, 0.30)); scratch = smooth(noise((p @ V([[0.8, 0, 0.6], [0, 1, 0], [-0.6, 0, 0.8]])) * [5, 5, 190], 4) * noise(p * 6, 12), 0.22, 0.30); c = lerp(c, c * 1.4 + 0.03, scratch * 0.5); c = c * (0.85 + 0.5 * fbm(p * 90, 3, 7))[:, None]
    # Schildkröten-Seepocken: flache Kegel aus sechs Platten mit einer Öffnung
    dice = np.random.default_rng(8)
    for _ in range(9):
        q, t, r = dice.uniform(0.25, 0.80), dice.uniform(0, TAU), dice.uniform(0.0045, 0.0125); o = V([math.sin(t) * q * 0.265, math.cos(t) * q * 0.33]); d = np.hypot(p[:, 0] - o[0], p[:, 2] - o[1]) / r; near = d < 1.25; an = np.arctan2(p[:, 0] - o[0], p[:, 2] - o[1]); six = np.abs(np.sin(an * 3 + t)); hill = np.where(d < 1, np.interp(d, [0, 0.26, 0.34, 0.44, 0.92, 1.0], [0.10, 0.15, 0.95, 1.0, 0.18, 0.0]) * (0.86 + 0.14 * smooth(six, 0.05, 0.35)), 0)
        p[:, 1] += hill * r * 0.52; tone = lerp(paint("#b5aa90"), paint("#7a705c"), 0.5 + fbm(p * 240, 2, 6)) * (0.55 + 0.45 * smooth(six, 0.03, 0.25))[:, None]; tone = np.where((d < 0.30)[:, None], paint("#2a241c"), tone); c = np.where((near & (d < 1))[:, None], tone, c); c[near & (d >= 1)] *= 0.7
    b.add(p, quads(N, M)[:, ::-1], c, HORN, 130000)
    # Unterseite: vom Rand nach innen, erst flach, dann hinunter zum Bauchpanzer
    K = 200; t = np.linspace(0, 1, K); T_, A2 = np.meshgrid(t, a, indexing="ij"); q = 1 - T_; saw1 = saw[-1][None]; u, v = np.sin(A2) * q, np.cos(A2) * q; wide = 0.275 * (1 - 0.24 * np.clip(-v, 0, None) ** 2) * (1 + 0.030 * smooth(np.cos(A2), 0.2, 0.7) * smooth(np.cos(A2), 1.0, 0.75)); edge = 1 + smooth(q, 0.88, 1.0) * saw1; x, z = u * wide * edge, v * np.where(v > 0, 0.32, 0.375) * edge
    top = y[-1][None]; drop = smooth(q, 0.985, 0.90) * 0.010; belly = 0.026 - 0.074 * np.clip(1 - (q / 0.86) ** 3.2, 0, 1) ** 0.62; low = np.where(q > 0.86, top * (1 - smooth(q, 1.0, 0.90)) + 0.026 * smooth(q, 1.0, 0.90) - drop, 0) + np.where(q <= 0.86, belly - 0.010, 0)
    cross = V([0.205, 0.095, -0.020, -0.135, -0.235]); half = np.abs(x); lines = np.maximum.reduce([bell(z - c0 - 0.22 * half * (1 if c0 > 0 else -0.6), 0.0030) for c0 in cross]); mid = bell(x, 0.0026); side = bell(half - 0.118 + 0.10 * (z + 0.02) ** 2 * 8, 0.0032); seam = np.maximum.reduce([lines * (half < 0.215), mid, side]) * smooth(q, 0.84, 0.76); part2 = (A2 / TAU * 24 + 0.5) % 1; g2 = np.minimum(part2, 1 - part2); seam = np.maximum(seam, bell(g2, 0.03) * smooth(q, 0.86, 0.90)); low = low - 0.0 + 0.0030 * seam
    p = np.stack([x, low, z], -1).reshape(-1, 3); c = lerp(paint("#c7b88c"), paint("#a4905f"), smooth(fbm(p * 9, 4, 4), -0.1, 0.25)); c = lerp(c, paint("#7a5d38"), seam.ravel() * 0.75); c = lerp(c, paint("#5b4426"), smooth(fbm(p * 14 + 2, 3, 8), 0.12, 0.26) * 0.45 * smooth(q.ravel(), 0.55, 0.95)); c = lerp(c, paint("#6d7048"), 0.35 * smooth(fbm(p * 6 + 7, 4, 2), 0.05, 0.25)); c = c * (0.86 + 0.4 * fbm(p * 80, 3, 5))[:, None]
    b.add(p, quads(K, M)[:, ::-1], c, HORN * 0.75, 34000)


# ------------------------------------------------------------------------------------------------ Kopf, Hals, Schultern, Schwanz
HEAD = V([[0, .118, .487], [0, .121, .452], [0, .118, .412], [.0125, .104, .515], [.034, .109, .478], [.030, .113, .432], [.050, .097, .446], [.057, .078, .447], [.059, .060, .452], [.057, .042, .449], [.050, .098, .412], [.058, .082, .416], [.060, .064, .419], [.058, .047, .417], [.050, .032, .425], [.034, .018, .470], [.046, .026, .452], [.030, .006, .440], [.040, .016, .420], [.018, .008, .500], [.046, .104, .386], [.057, .086, .388], [.060, .068, .390], [.057, .050, .388], [.048, .034, .392], [.0, .117, .378], [.026, .112, .388]])
LID = V([0.0465, 0.0720, 0.4900])   # Mitte des Auges, x für die rechte Seite


def flesh(p, body=True):
    q = p.copy(); q[:, 0] = np.abs(q[:, 0]); head = many([egg(q, (0, 0.068, 0.428), (0.0615, 0.0525, 0.066)), egg(q, (0, 0.066, 0.478), (0.0490, 0.0480, 0.052)), egg(q, (0, 0.0600, 0.516), (0.0290, 0.0330, 0.0300))], 0.022)
    head = mix(head, egg(q, (0, 0.0470, 0.538), (0.0150, 0.0200, 0.0135)), 0.012); jaw = many([egg(q, (0, 0.0330, 0.470), (0.0420, 0.0230, 0.058)), egg(q, (0, 0.0300, 0.512), (0.0230, 0.0135, 0.0220))], 0.014); head = mix(head, jaw, 0.006)
    neck = many([cone(q, (0, 0.062, 0.400), (0, 0.056, 0.330), 0.0500, 0.0540), cone(q, (0, 0.056, 0.330), (0, 0.046, 0.200), 0.0540, 0.0740)], 0.012); d = mix(head, neck, 0.018)
    if body: d = many([d, cone(q, (0.02, 0.028, 0.200), (0.150, 0.026, 0.172), 0.058, 0.040), cone(q, (0.150, 0.026, 0.172), (0.205, 0.024, 0.160), 0.040, 0.026), cone(q, (0.02, 0.010, -0.230), (0.125, 0.020, -0.268), 0.050, 0.030), cone(q, (0.0, 0.012, -0.30), (0, 0.004, -0.385), 0.034, 0.018), cone(q, (0, 0.004, -0.385), (0, -0.010, -0.445), 0.018, 0.0045)], 0.030)
    # Augenhöhle, Lidwulst, Maulspalte mit hängendem Winkel, Nasenlöcher, Falten am Hals
    e = LID; lid = egg(q, e + [0.0005, 0, 0], (0.0135, 0.0165, 0.0195)); d = mix(d, lid, 0.008); w = q - e; slit = np.sqrt((w[:, 2] / 0.0132) ** 2 + ((w[:, 1] + 0.0008) / 0.0092) ** 2); d = -mix(-d, np.maximum((slit - 1) * 0.008, 0.0040 - w[:, 0] - 0.0), 0.0012)
    line = q[:, 1] - np.interp(q[:, 2], [0.430, 0.452, 0.480, 0.520, 0.538, 0.552], [0.0340, 0.0405, 0.0455, 0.0415, 0.0360, 0.0315]); d = d + 0.0042 * bell(line, 0.0013) * smooth(q[:, 2], 0.432, 0.446) * (d > -0.02) + 0.0024 * smooth(line, -0.0002, -0.0035) * smooth(q[:, 2], 0.500, 0.535)
    d = -mix(-d, egg(q, (0.0072, 0.0690, 0.5440), (0.0022, 0.0028, 0.0040)), 0.0010); turn = np.arctan2(q[:, 0], q[:, 1] - 0.05); fold = np.sin((p[:, 2] + 0.008 * np.sin(turn * 3) + 0.010 * noise(p * 22, 3)) * 330) * smooth(q[:, 2], 0.392, 0.372) * smooth(q[:, 2], 0.22, 0.27); return d - 0.0013 * fold * (0.6 + 0.8 * noise(p * 30, 5)) - 0.0012 * fbm(p * 40, 3, 4) * smooth(q[:, 2], 0.40, 0.36)


def leather(b, m, most, seed=4):
    m.f = np.asarray(m.f, int); n = normals(m); p = m.p; q = p.copy(); q[:, 0] = np.abs(q[:, 0]); d = np.linalg.norm(q[:, None] - HEAD[None], axis=2) if len(p) < 400000 else None; o = np.sort(d, 1); who = d.argmin(1); wob = 0.0022 * fbm(p * 90, 3, 2); big = smooth(o[:, 1] - o[:, 0] + wob, 0.0005, 0.0032)
    head = smooth(q[:, 2] + 0.004 * noise(p * 60, 3), 0.378, 0.386); r = 0.0115; one, two, mark = cells(p / r + 0.18 * noise(p * 50, 6)[:, None], seed, 0.85); small = smooth(two - one, 0.05, 0.26); tiny1, tiny2, mark3 = cells(p / 0.0056, seed + 3, 0.85); tiny = smooth(tiny2 - tiny1, 0.05, 0.30)
    beak = smooth(q[:, 2], 0.5165, 0.5225) * smooth(q[:, 1], 0.092, 0.086); beak = np.maximum(beak, smooth(q[:, 2], 0.486, 0.492) * smooth(np.abs(q[:, 1] - 0.043), 0.0100, 0.0080)); away = q - LID; ring = np.hypot(away[:, 2] / 0.0195, away[:, 1] / 0.0165); lid = smooth(ring, 1.12, 1.0) * (q[:, 0] > 0.03); under = smooth(n[:, 1], -0.15, -0.65)
    plate = head * big + (1 - head) * (small * 0.75 + 0.25 * tiny); plate = plate * (1 - beak) * (1 - lid); tone = (who * 0.618 % 1) * head + mark * (1 - head); dark = lerp(SCALE, WARM, 0.25 + 0.6 * tone); dark = lerp(dark, WARM * 1.35, 0.5 * smooth(o[:, 0], 0.009, 0.001) * head); dark = dark * (0.80 + 0.7 * fbm(p * 120, 3, 5))[:, None]
    pale = lerp(SEAM, CREAM * 0.8, smooth(fbm(p * 30, 3, 6), -0.1, 0.2)); thick = np.where(head > 0.5, smooth(o[:, 1] - o[:, 0] + wob * 1.5, 0.0020, 0.0058), smooth(two - one, 0.14, 0.40) * (0.35 + 0.65 * smooth(n[:, 1], -0.1, 0.5))); c = lerp(pale, dark, thick); c = lerp(c, lerp(CREAM, paint("#a89a72"), smooth(fbm(p * 24, 3, 8), -0.1, 0.25)), under * 0.88); c = c * (1 - 0.30 * (1 - plate) * (1 - beak))[:, None]
    grain = noise(p * [260, 60, 60], 4); horn = lerp(paint("#8a7046"), paint("#3c2a18"), smooth(q[:, 1] + 0.006 * noise(p * 70, 2), 0.052, 0.078) * 0.8) * (0.85 + 0.25 * grain)[:, None]; c = lerp(c, horn, beak); fold = 0.5 + 0.5 * np.sin(ring * 46 + noise(p * 120, 3)); c = lerp(c, lerp(SCALE * 1.1, OLIVE * 0.8, fold), lid * 0.9)
    olive = smooth(fbm(p * 15, 4, 12), 0.05, 0.25) * (1 - beak); c = lerp(c, OLIVE * 0.7, olive * 0.30); kind = np.where(beak > 0.5, HORN, 0.0); out = 0.0011 * plate - 0.0004 + 0.00030 * fbm(p * 210, 2, 3) + lid * 0.00035 * (fold - 0.5); b.add(p + n * out[:, None], m.f, c, kind, most)


def make_body():
    b = Body(); shell(b); cutter = 0.340
    m = net(lambda p: np.maximum(flesh(p), p[:, 2] - cutter - 0.002), (-0.24, -0.075, -0.462), (0.24, 0.135, cutter + 0.006), 0.0030, 70000); leather(b, m, 46000)
    m = net(lambda p: np.maximum(flesh(p, False), cutter - 0.002 - p[:, 2]), (-0.075, -0.012, cutter - 0.006), (0.075, 0.135, 0.560), 0.00135, 150000); leather(b, m, 90000)
    for s in (-1, 1):   # Augapfel: fast schwarz, eine schmale braune Iris
        u, v = np.meshgrid(np.linspace(0, math.pi, 48), np.arange(72) * TAU / 72, indexing="ij"); d = np.stack([np.sin(u) * np.cos(v), np.sin(u) * np.sin(v), np.cos(u)], -1).reshape(-1, 3); r = 0.0128; look = V([0.93, 0.06, 0.36]); look /= np.linalg.norm(look); far = np.arccos(np.clip(d @ look, -1, 1)); iris = lerp(paint("#3f2a14"), paint("#140d07"), 0.5 + 0.8 * noise(d * 9, 3)); c = np.where((far < 0.50)[:, None], V([0.0022, 0.0022, 0.0026]), np.where((far < 0.86)[:, None], iris, paint("#1b140d"))); o = LID - look * [1, 1, 1] * 0.0040 + [0.0012, 0, 0]
        p = d * r + o; p[:, 0] *= s; b.add(p, quads(48, 72)[:, ::-1 if s < 0 else 1], c, EYE)
    b.store("turtle")


# ------------------------------------------------------------------------------------------------ Flossen
def limb(name, span, front, rear, thick, big, claw, most, blunt=0.955):
    """Eine Flosse als gewölbtes Blatt: vorn dick und rund mit großen Schuppen, hinten dünn. Sie zeigt nach +x, die andere ist ihr Spiegelbild"""
    N, M = 460, 300; b = Body(); t = np.linspace(-0.10, 1, N); t = np.where(t > 0.9, 1 - (1 - t) * (1 - 0.35 * (t - 0.9) / 0.1), t); a = np.arange(M) * TAU / M; T_, A = np.meshgrid(t, a, indexing="ij"); C, S = np.cos(A), np.sin(A); k = np.clip(T_, 0, 1); f, r = front(k), rear(k); round_ = np.sqrt(np.clip(1 - np.clip((T_ - blunt) / (1 - blunt), 0, 1) ** 2, 0.0004, 1)); mid = (f + r) / 2; half = (f - r) / 2 * round_
    chord = C * half; along = C; body = np.sign(S) * np.abs(S) ** 0.80 * (1 - (1 - 0.90 * np.exp(-(k / 0.22) ** 2)) * 0.70 * (1 - ((1 + C) / 2) ** 0.75)); high = thick(k) * round_ * body; arm = 0.012 * np.exp(-((C - 0.45) / 0.34) ** 2) * np.sign(S) * (1 - 0.8 * k) * (np.abs(S) > 0.02)
    x = span * T_; z = mid + chord; y = high + arm * np.abs(S) - 0.022 * k ** 2 * (0.4 - 0.6 * C) + 0.0040 * np.sin(k * 26 + 1.2) * smooth(C, -0.35, -1.0) * k; p = np.stack([x, y, z], -1).reshape(-1, 3); m = Mesh(p, quads(N, M)); m.f = np.asarray(m.f, int); n = normals(m)
    if (n[:, 1] * np.sign(S.ravel()))[np.abs(S.ravel()) > 0.5].mean() < 0: m.f = m.f[:, ::-1]; n = -n
    e = along.ravel(); tk = k.ravel(); top = S.ravel(); flat = p * [1, 0.0, 1] + np.stack([0 * top, np.sign(top) * 0.5, 0 * top], 1)
    def scale(size, seed, stretch=(1, 1, 1)): one, two, mark = cells(flat * stretch / size + 0.16 * noise(flat * 55, seed)[:, None], seed, 0.80); return two - one, mark
    lead, tail = smooth(e, 0.52, 0.72), smooth(e, -0.55, -0.80); g1, m1 = scale(big, 5, (0.72, 1, 1.0)); g2, m2 = scale(big * 0.40, 9); g3, m3 = scale(big * 0.66, 13, (1, 1, 0.75)); gap = np.where(lead > 0.5, g1, np.where(tail > 0.5, g3, g2)); mark = np.where(lead > 0.5, m1, np.where(tail > 0.5, m3, m2)); plate = smooth(gap, 0.03, 0.17); fill = smooth(gap, 0.10, 0.30)
    dark = lerp(SCALE, WARM, 0.15 + 0.65 * mark) * (0.78 + 0.7 * fbm(p * 90, 3, 5))[:, None]; pale = lerp(SEAM, CREAM * 0.8, smooth(fbm(p * 30, 3, 6), -0.1, 0.2)); c = lerp(pale * 0.85, dark, fill * (0.80 + 0.2 * lead)); low = smooth(n[:, 1], 0.05, -0.45); patch = smooth(fbm(p * 7 + 5, 3, 3), 0.02, 0.16) * smooth(tk, 0.25, 0.8); c = lerp(c, lerp(lerp(CREAM, paint("#a3946a"), 0.5 + fbm(p * 26, 3, 8)), SCALE * 1.3, patch * 0.65 * fill), low * 0.85); c = lerp(c, OLIVE * 0.7, 0.28 * smooth(fbm(p * 12, 4, 12), 0.05, 0.25)); c = lerp(c, CREAM * 0.75, 0.5 * smooth(np.abs(e + 1), 0.05, 0.01)); wrinkle = noise(p * [120, 20, 26], 8) * smooth(tk, 0.32, 0.05); c = c * (1 - 0.28 * (1 - plate))[:, None] * (1 + 0.25 * wrinkle)[:, None]
    p = p + n * ((0.0014 * lead + 0.0007 * (1 - lead)) * plate + 0.0009 * wrinkle + 0.00025 * fbm(p * 200, 2, 3) - 0.0003)[:, None]; b.add(p, m.f, c, SKIN, most)
    if claw:   # eine Kralle an der Vorderkante
        at = V([span * claw, 0.0, front(V([claw]))[0] - 0.004]); rows = []; K = 26
        for i in range(K): u = i / (K - 1); w = np.arange(20) * TAU / 20; rr = 0.0062 * (1 - u) ** 0.7 + 0.0002; rows.append(at + V([0.006 * u + 0.012 * u * u, -0.003 * u, 0.0155 * u]) + np.stack([np.cos(w) * rr, np.sin(w) * rr * 0.8, 0 * w], 1))
        q = np.concatenate(rows); fc = quads(K, 20); mm = Mesh(q, fc); mm.f = fc; nn = normals(mm); fc = fc if (nn * (q - np.repeat(V([r_.mean(0) for r_ in rows]), 20, 0))).sum() > 0 else fc[:, ::-1]; b.add(q, fc, lerp(paint("#7b6540"), paint("#2a1e12"), np.repeat(np.linspace(0, 1, K), 20)), HORN)
    b.store(f"{name}_r", 0.05); right = b.parts; left = Body(); left.most = [10 ** 9] * len(right); left.parts = [(Mesh(q.p * [-1, 1, 1], np.asarray(q.f)[:, ::-1]), c, s) for q, c, s in right]; left.store(f"{name}_l", 0.05)


def make_flipper(): limb("turtle_flipper", 0.47, lambda t: 0.034 + 0.078 * np.sin(t * 2.6) - 0.235 * t ** 1.7 - 0.030 * np.exp(-((t - 0.15) / 0.105) ** 2), lambda t: -0.032 - 0.032 * np.sin(t * 3.1) - 0.146 * t ** 1.5 - 0.010 * t + 0.026 * np.exp(-((t - 0.16) / 0.10) ** 2), lambda t: 0.0195 * (1 - 0.80 * t ** 0.8) + 0.0110 * np.exp(-(t / 0.22) ** 2), 0.030, 0.40, 64000)
def make_paddle(): limb("turtle_paddle", 0.17, lambda t: 0.045 - 0.10 * t ** 1.6, lambda t: -0.050 - 0.080 * np.sin(t * 2.0) - 0.005 * t, lambda t: 0.0145 * (1 - 0.70 * t), 0.020, 0.62, 30000, 0.55)


if __name__ == "__main__":
    for job in WANTED or ["body", "flipper", "paddle"]: globals()[f"make_{job}"]()
