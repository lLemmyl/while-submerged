"""Von Hand neu gebaute Formen für die Stufe „Tiefsee“: was auf dem Feld liegt und was darüber schwimmt. Jede ersetzt genau eine Form aus dem Spiel und trägt ihren Schlüssel.
blender -b -P richpack/finds.py -- FORMEN ZIEL name=SCHLÜSSEL [name=SCHLÜSSEL …]"""
import json
import math
import os
import random
import sys

SOURCE, TARGET, *JOBS = sys.argv[sys.argv.index("--") + 1:]
sys.argv = [sys.argv[0], "--", TARGET, SOURCE]; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils.kdtree import KDTree
from forms import Dice, Mesh, ball, cells, change, fbm, join, melt, noise, normals, push, shade, slim, smooth, tube  # noqa: E402

TAU = math.tau


def old(key):
    """Die Form, wie sie heute im Spiel ist: Werte je Ecke"""
    note = json.load(open(f"{SOURCE}/{key}.json", encoding="utf-8")); raw = open(f"{SOURCE}/{key}.bin", "rb").read(); count = int(key.split("_")[0]); at, data = 0, {}
    for name, wide in note["attr"]: data[name] = np.frombuffer(raw, "<f4", count * wide, at).reshape(-1, wide).astype(float); at += count * wide * 4
    return data


def store(key, mesh, color, ao=None, reach=0.1, floor=False, skip=(), scaly=None):
    """color: je Ecke. Alles andere, was die alte Form je Ecke wusste (wie sie sich bewegt), kommt vom nächsten alten Punkt"""
    if "_" not in key:   # eine neue Form, die es im Spiel noch gar nicht gab
        data, out = {"position": mesh.p, "color": 0}, {}
    else: data, out = old(key), {}
    if scaly is not None: out["scaly"] = np.asarray(scaly, np.float32)
    tree = KDTree(len(data["position"]))
    for i, q in enumerate(data["position"]): tree.insert(q, i)
    tree.balance(); extra = [n for n in data if n not in ("position", "normal", "uv", "color", *skip)]
    if extra:
        found = [tree.find_n(q, 4) for q in mesh.p]
        for n in extra: out[f"a_{n}"] = np.array([sum(data[n][i] / (d + 1e-5) for _, i, d in f) / sum(1 / (d + 1e-5) for _, _, d in f) for f in found], np.float32)
    if "color" in data: out["a_color"] = np.clip(color, 0, None).astype(np.float32)
    f = np.asarray(mesh.f, np.uint32); ao = shade(mesh, reach=reach, floor=floor) if ao is None else ao
    np.savez(f"{TARGET}/{key}.npz", p=mesh.p, n=normals(mesh), f=f, ao=np.asarray(ao, np.float32), worn=np.zeros(len(mesh.p), np.float32), **out); print("NEU", key, len(f), "Dreiecke", np.round(mesh.p.min(0), 3), np.round(mesh.p.max(0), 3), flush=True)


def make_nodule(key):
    m = ball(5); m.f = np.asarray(m.f); m.p = m.p * (0.98 + 0.30 * fbm(m.p * 1.0 + 3, 3, 4))[:, None] * [1.06, 0.94, 1.0]
    big, _, r = cells(m.p * 2.7, 3, 0.9); push(m, 0.30 * np.sqrt(np.clip(1 - (big / 0.86) ** 2, 0, 1)) - 0.16); small, _, r2 = cells(m.p * 6.8, 9, 0.9); push(m, 0.085 * np.sqrt(np.clip(1 - (small / 0.75) ** 2, 0, 1)) * (0.5 + r2) - 0.02); push(m, 0.02 * fbm(m.p * 13, 2, 3))
    m = slim(m, 5200); store(key, m, None, reach=0.35)


def make_crystal(key):
    """Bergkristalle: sechs ungleich breite Seiten, eine Spitze aus sechs ungleichen Flächen, viele kleine um die großen"""
    rnd = random.Random(12); points, faces = [], []
    def spike(x, z, r, h, lean, way):
        n = len(points); angles = [k * TAU / 6 + rnd.uniform(-0.16, 0.16) + way for k in range(6)]; wide = [r * rnd.uniform(0.86, 1.12) for _ in range(6)]; tip = np.array([rnd.uniform(-0.25, 0.25) * r, h, rnd.uniform(-0.25, 0.25) * r]); c, s = math.cos(lean), math.sin(lean)
        def put(p):
            a, b, d = p; a, b = a * c + b * s, -a * s + b * c; points.append([x + a * math.cos(way) - d * math.sin(way), b - 0.02, z + a * math.sin(way) + d * math.cos(way)])
        for level, grow in ((0, 0.82), (0.45, 0.97), (1, 1.0)):
            for a, w in zip(angles, wide): put((math.cos(a) * w * grow, (h - r * 1.15 * (1 + 0.55 * math.cos(a * 3 + way * 5))) * level if level == 1 else h * 0.5 * level, math.sin(a) * w * grow))
        put(tip)
        for level in range(2): faces.extend((n + level * 6 + k, n + level * 6 + 6 + k, n + level * 6 + 6 + (k + 1) % 6, n + level * 6 + (k + 1) % 6) for k in range(6))
        faces.extend((n + 12 + k, n + 18, n + 12 + (k + 1) % 6) for k in range(6))
    spike(0, 0, 0.080, 0.62, 0.05, 0.3); spike(0.085, 0.045, 0.058, 0.47, 0.30, 0.4); spike(-0.085, 0.055, 0.052, 0.41, 0.36, 2.5); spike(-0.035, -0.10, 0.050, 0.36, 0.38, 4.3); spike(0.085, -0.08, 0.040, 0.30, 0.50, 5.6); spike(0.02, 0.12, 0.042, 0.33, 0.36, 1.5); spike(-0.13, -0.03, 0.036, 0.25, 0.62, 3.3); spike(0.055, 0.0, 0.034, 0.53, 0.10, 1.0)
    for k in range(64): a = k * 2.399; d = 0.07 + 0.20 * math.sqrt((k + 1) / 64) * rnd.uniform(0.8, 1.05); grow = rnd.random() ** 2; spike(math.cos(a) * d, math.sin(a) * d, 0.009 + 0.020 * grow, 0.045 + 0.13 * grow + 0.05 * (0.25 - d) / 0.2, rnd.uniform(0.10, 0.95), a)
    m = Mesh(np.array(points), faces); m = change(m, ("BEVEL", {"width": 0.0022, "segments": 1, "limit_method": "ANGLE"}), ("TRIANGULATE", {}), carry=False); store(key, m, np.repeat((0.55 + 0.45 * smooth(m.p[:, 1], 0.0, 0.25))[:, None], 3, 1), reach=0.12, floor=True)



# ---- Fische. Die Schnauze zeigt nach +z, oben ist +y
def spline(rows, z):
    """Glatte Kurve durch Stützstellen: Spalte 0 ist der Ort, der Rest sind die Werte"""
    r = np.asarray(sorted(rows, key=lambda q: q[0]), float); x = r[:, 0]; i = np.clip(np.searchsorted(x, z) - 1, 0, len(x) - 2); h = x[i + 1] - x[i]; k = np.clip((z - x[i]) / h, 0, 1)[:, None]; v = r[:, 1:]; d = np.diff(v, axis=0) / np.diff(x)[:, None]
    m = np.zeros_like(v); m[1:-1] = np.where(d[:-1] * d[1:] > 0, 2 * d[:-1] * d[1:] / (d[:-1] + d[1:] + 1e-12 * np.sign(d[:-1] + d[1:] + 1e-30)), 0); m[0], m[-1] = d[0], d[-1]; h = h[:, None]
    return (2 * k ** 3 - 3 * k ** 2 + 1) * v[i] + (k ** 3 - 2 * k ** 2 + k) * h * m[i] + (-2 * k ** 3 + 3 * k ** 2) * v[i + 1] + (k ** 3 - k ** 2) * h * m[i + 1]


rgb = lambda text: np.array([(int(text[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)])
lerp = lambda a, b, t: a + (b - a) * np.asarray(t)[..., None]


class Paint:
    """Sammelt Teile mit Farbe und Schuppen"""
    def __init__(self): self.parts, self.colors, self.scales = [], [], []
    def add(self, mesh, color, scaly=0.0): self.parts.append(mesh); self.colors.append(np.broadcast_to(color, (len(mesh.p), 3)).copy()); self.scales.append(np.broadcast_to(np.asarray(scaly, float), (len(mesh.p),)).copy())
    def done(self): return join(self.parts), np.concatenate(self.colors), np.concatenate(self.scales)


def grid(n, m, closed=False): return [(i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k) for i in range(n - 1) for k in range(m if closed else m - 1)]


def sheet(out, root, tip, rays, color, rim=None, rows=7, curve=(0, 0, 0), thick=0.0010, notch=0.10, ragged=0.0, dark=0.62):
    """Flosse: Haut zwischen Strahlen. root(u), tip(u) -> Ort; color(u, v) -> Farbe. Am Rand steht die Haut zwischen den Strahlen ein wenig zurück"""
    cols = rays * 8 + 1; u = np.linspace(0, 1, cols); v = np.linspace(0, 1, rows); ray = 0.5 + 0.5 * np.cos(u * rays * TAU); a, b = np.array([root(x) for x in u]), np.array([tip(x) for x in u]); length = 1 - 0.5 * notch * (1 - ray) ** 1.6 - ragged * np.abs(np.sin(u * 17.3) * np.sin(u * 41.1)) - 0.035 * np.abs(noise(np.stack([u * 13, u * 0, u * 0 + rays], 1), 5)); b = a + (b - a) * length[:, None]; side = np.cross(np.gradient(a, axis=0), b - a); side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-12
    # Jeder Strahl ist ein dünner Stab, der sich nach außen gabelt. Dazwischen spannt sich glatte, durchscheinende Haut, siehe SCALY in shaders.js
    f = (u * rays + 0.5) % 1 - 0.5; split = 0.17 * smooth(v, 0.30, 1.0); far = np.minimum(np.abs(f[:, None] - split[None]), np.abs(f[:, None] + split[None])); line = np.exp(-(far / 0.115) ** 2) * (1 - 0.45 * v[None] ** 2); sag = np.sin(u * 5.1 + rays)[:, None] * v[None] ** 2 * thick * 2.2
    p = (a[:, None] + (b - a)[:, None] * v[None, :, None] + side[:, None] * (line * thick * 0.55 * (1 - 0.7 * v[None]) + sag)[..., None] + np.asarray(curve) * (v ** 2)[None, :, None]); U, V = np.meshgrid(u, v, indexing="ij"); c = np.array([color(x, y) for x, y in zip(U.ravel(), V.ravel())]); c = c * (0.80 + 0.20 * line.ravel() + 0.10 * noise(np.stack([U.ravel() * 9, V.ravel() * 5, U.ravel() * 0 + rays], 1), 6))[:, None]
    out.add(Mesh(p.reshape(-1, 3), grid(cols, rows)), c, line.ravel() * 0.0078)   # höchstens zwei Stufen von 255: dünne Haut 0, Strahl 2


def body(outline, rings, sides, nose, end, gill, mouth, eye, flat=0.20, power=2.15, dents=1.0, jaw=1.0):
    """Rumpf. outline: [z, halbe Breite, oben, unten]; gill: z der Kiemenspalte; mouth: (Höhe, Tiefe); eye: (z, y, Halbmesser)"""
    k = np.linspace(0, 1, rings); z = nose + (end - nose) * (0.55 * k + 0.45 * k ** 1.7); rows = spline(outline, z); a = np.arange(sides) * TAU / sides; c, s = np.cos(a), np.sin(a); e = 2 / power; P, H = [], []
    for zi, (w, top, low) in zip(z, rows):
        mid, h = (top + low) / 2, (top - low) / 2; x = w * np.sign(c) * np.abs(c) ** e * (1 - flat * np.abs(s) ** 3); y = mid + h * np.sign(s) * np.abs(s) ** e; P.append(np.stack([x, y, np.full(sides, zi)], 1)); H.append(np.stack([np.full(sides, h), s, np.full(sides, w)], 1))
    p, q = np.concatenate(P), np.concatenate(H); f = grid(rings, sides, True) + [tuple(range(sides))[::-1], tuple(range((rings - 1) * sides, rings * sides))]; m = Mesh(p, f); m.f = np.array([t for g in f for t in ([(g[0], g[i], g[i + 1]) for i in range(1, len(g) - 1)])]); big = max(q[:, 0]); y = p[:, 1]; z = p[:, 2]; side = np.abs(p[:, 0]) / (q[:, 2] + 1e-9)
    slot = gill - 0.55 * (y / big) ** 2 * big * 0.5 + 0.10 * y; ahead = z - slot; cover = smooth(ahead, 0.0, 0.0035) * smooth(ahead, big * 0.75, 0.004) * smooth(side, 0.25, 0.7) * smooth(y, big * 0.85, big * 0.45); d = 0.055 * big * cover * dents
    pre = z - (gill + big * 0.38) + 0.25 * (y / big) ** 2 * big; d -= 0.018 * big * np.exp(-(pre / (0.035 * big)) ** 2) * smooth(side, 0.4, 0.8) * (y < big * 0.25) * dents
    ym = mouth[0] - (nose - z) * 0.35; lip = np.exp(-((y - ym) / (0.05 * big)) ** 2) * smooth(z, nose - mouth[1], nose - mouth[1] * 0.75) * (0.30 + 0.70 * smooth(nose - z, 0.0015, 0.0100));   # vorn ist das Maul stumpf, nicht zum Schnabel gekniffen
    d -= 0.075 * jaw * big * lip * dents; d += 0.016 * jaw * big * np.exp(-((np.abs(y - ym) - 0.10 * big) / (0.06 * big)) ** 2) * smooth(z, nose - mouth[1], nose - mouth[1] * 0.6)
    far = np.hypot(z - eye[0], y - eye[1]) / eye[2]; d += (0.10 * np.exp(-((far - 1.12) / 0.20) ** 2) - 0.22 * smooth(far, 1.05, 0.7)) * eye[2] * (side > 0.3)
    line = y - (0.30 * big * smooth(z, end, gill) + 0.01 * big); lateral = np.exp(-(line / (0.028 * big)) ** 2) * (z < gill); d -= 0.008 * big * lateral; push(m, d)
    return m, {"z": m.p[:, 2], "y": m.p[:, 1], "h": q[:, 0], "up": q[:, 1], "gill": ahead, "slot": np.exp(-((ahead + 0.001) / (0.022 * big)) ** 2) * smooth(side, 0.25, 0.6) * (y < big * 0.8), "lip": lip, "eye": far, "line": lateral, "side": side, "big": big}


def eyes(out, place, r, iris, ring="#d9c48a", pupil=0.52, bulge=0.55, level=4, skin=None):
    if skin is not None:   # Ringe genau an der Pupille entlang, sonst wird ihr Rand zackig. Das Auge schaut dorthin, wohin die Haut an dieser Stelle zeigt
        at = np.array([0, 0.16, 0.32, 0.44, pupil - 0.012, pupil + 0.012, pupil + 0.05, pupil + 0.10, 0.76, 0.84, 0.90, 0.95, 0.985]); n = 28 if level < 5 else 64; a = np.arange(n) * TAU / n
        for s in (-1, 1):
            goal = np.array([s * place[0], place[1], place[2]]); near = np.argsort(((skin.p - goal) ** 2).sum(1) + 9 * (skin.p[:, 0] * s < 0))[:60]; raw = normals(skin)[near].mean(0); raw /= np.linalg.norm(raw); out_ = raw * (1 if raw[0] * s > 0 else -1); fwd = np.cross((0, 1, 0), out_); fwd /= np.linalg.norm(fwd); high = np.cross(out_, fwd); p, c, f = [], [], []
            for i, far in enumerate(at):
                up, turn = np.sin(a) * far, np.cos(a) * far; p.append(goal + r * (np.outer(up, high) + np.outer(turn, fwd) + out_ * (math.sqrt(1 - far * far) - 0.34) * bulge)); ray = noise(np.stack([np.cos(a) * 6 + far * 2, np.sin(a) * 6, far * 5 + 0 * a], 1), 3); dot = noise(np.stack([np.cos(a) * 17, np.sin(a) * 17, far * 14 + 0 * a], 1), 5)
                tone = lerp(rgb(iris), rgb(ring), np.array(math.exp(-((far - pupil - 0.05) / 0.045) ** 2)))[None] * (0.80 + 0.45 * ray + 0.25 * dot)[:, None] * (1 - 0.30 * smooth(np.sin(a), 0.2, 1.0) * (far > pupil))[:, None]; dark = float(smooth(np.array([far]), 0.80, 0.93)[0]); tone = lerp(tone, rgb("#15100c"), np.array(dark)); c.append(np.where(far < pupil, rgb("#020203"), tone) * np.ones((n, 1)))
            f = grid(len(at), n, True); f = f if np.dot(np.cross(p[1][1] - p[2][0], p[1][0] - p[2][0]), raw) < 0 else [g[::-1] for g in f]; out.add(Mesh(np.concatenate(p), f), np.concatenate(c), 3 / 255)
        return
    for s in (-1, 1):
        m = ball(level); q = m.p.copy(); out_ = q[:, 0] * s; far = np.sqrt(np.clip(1 - out_ ** 2, 0, 1)); front = out_ > 0; c = lerp(rgb(iris), rgb(ring), np.exp(-((far - pupil - 0.07) / 0.05) ** 2)); streak = 0.75 + 0.35 * noise(np.stack([np.arctan2(q[:, 1], q[:, 2]) * 9, far * 3, far * 0], 1), 3); c = c * streak[:, None]
        c = np.where((far < pupil)[:, None], rgb("#030304"), c); c = lerp(c, rgb("#120c08"), smooth(far, 0.80, 0.94)); c = np.where(front[:, None], c, rgb("#120c08")); m.p = np.stack([q[:, 0] * bulge, q[:, 1], q[:, 2]], 1) * r + np.array([s * place[0], place[1], place[2]]); out.add(m, c)


def hollow(skin, place, r, bulge=0.55):
    """Augenhöhle: Die Haut weicht überall ein Stück hinter den Augapfel zurück und steigt erst an seinem Rand wieder auf. Sonst deckt sie ihn zackig zu"""
    for s in (-1, 1):
        goal = np.array([s * place[0], place[1], place[2]]); near = np.argsort(((skin.p - goal) ** 2).sum(1) + 9 * (skin.p[:, 0] * s < 0))[:60]; out_ = normals(skin)[near].mean(0); out_ /= np.linalg.norm(out_); out_ = out_ * (1 if out_[0] * s > 0 else -1)
        d = skin.p - goal; h = d @ out_; lat = np.linalg.norm(d - h[:, None] * out_, axis=1) / r; deep = r * (-0.34 + 0.40 * smooth(lat, 0.93, 1.22)); hit = (lat < 1.22) & (h > deep) & (skin.p[:, 0] * s > 0); skin.p[hit] += out_ * (deep - h)[hit][:, None]


def fish(key, outline, look, gill, mouth, eye, iris, fins, rings=64, sides=44, nose=None, end=None, reach=0.05, gaze=None, cheek=0.0, **more):
    out = Paint(); nose = max(r[0] for r in outline) if nose is None else nose; end = min(r[0] for r in outline) if end is None else end; m, w = body(outline, int(rings * 1.6), int(sides * 1.6), nose, end, gill, mouth, eye, **more); c = look(w); q_ = m.p; big = noise(q_ * 21, 3)[:, None]; mid = noise(q_ * 58 + 5, 3)[:, None]; tiny = noise(q_ * 170 + 9, 2)[:, None]   # lebendige Haut: Flecken, Farbpunkte, dunkler Rücken, blasser Bauch, Blut an den Kiemen
    grey = (c @ [0.3, 0.55, 0.15])[:, None]; c = c + (grey * [[0.90, 1.0, 1.02]] - c) * (0.12 + 0.34 * np.clip(big + 0.1, 0, 1)); c = c * (0.92 + 0.24 * mid + 0.16 * tiny) * (1 - 0.46 * smooth(w["up"], 0.45, 1.0))[:, None]; c = c + (grey * 1.15 + 0.05 - c) * (0.38 * smooth(w["up"], -0.35, -1.0))[:, None]; c = c * lerp(np.ones(3), np.array([1.05, 0.72, 0.66]), 0.5 * w["slot"])
    c = c * (1 - 0.55 * w["slot"] - 0.60 * np.clip(w["lip"], 0, 1))[:, None]
    at = spline(outline, np.array([eye[0]]))[0]; x = at[0] * (1 - ((eye[1] - (at[1] + at[2]) / 2) / ((at[1] - at[2]) / 2)) ** 2) ** 0.5
    if key != "clown" and "3400_" not in str(key): hollow(m, (x * 0.985, eye[1], eye[0]), eye[2])
    out.add(m, c, 0.030 + 0.97 * np.maximum(cheek * smooth(w["eye"], 0.95, 1.15), smooth(w["gill"], 0.002, -0.006) * 0.9) + 0.24 * (w["gill"] > 0) * smooth(w["eye"], 1.5, 2.2)); at = spline(outline, np.array([eye[0]]))[0]; x = at[0] * (1 - ((eye[1] - (at[1] + at[2]) / 2) / ((at[1] - at[2]) / 2)) ** 2) ** 0.5; eyes(out, (x * 0.985, eye[1], eye[0]), eye[2], iris, skin=m, level=4 if rings < 70 else 5, **(gaze or {})); edge = lambda z, side: spline(outline, np.array([z]))[0][1 if side > 0 else 2] * 0.965
    fins(out, edge, lambda z: spline(outline, np.array([z]))[0][0]); m, c, s = out.done(); m.f = np.array([t for g in m.f for t in ([(g[0], g[i], g[i + 1]) for i in range(1, len(g) - 1)])]); store(key, m, c, reach=reach, scaly=s)


def paired(out, wide, z, y, long, high, color, rays=11, down=0.35, sweep=0.75, out_=0.55, small=False):
    """Brustflossen oder Bauchflossen links und rechts"""
    for s in (-1, 1):
        def root(u, s=s): return [s * wide * 0.97, y + (0.5 - u) * high * 0.34, z - 0.10 * high * u]
        def tip(u, s=s): a = (0.5 - u) * 2.1; return [s * (wide + long * out_ * (0.55 + 0.45 * math.cos(a))), y + math.sin(a) * high * 0.62 - long * down, z - long * sweep * (0.55 + 0.45 * math.cos(a))]
        sheet(out, root, tip, rays, color, rows=6, curve=(0, -0.10 * long, 0), notch=0.06)


def tailfin(out, z, thick, long, high, fork, color, rays=17, lobes=1.0, streamer=0.0):
    def root(u): return [0, (0.5 - u) * thick, z + 0.004]
    def tip(u): t = abs(1 - 2 * u); y = math.copysign(t ** 0.85, 0.5 - u) * high; return [0, y, z - long * (1 - fork * (1 - t ** 1.5)) - streamer * smooth(np.array([t]), 0.72, 1.0)[0]]
    sheet(out, root, tip, rays, color, rows=9, notch=0.05)


def back(out, edge, z0, z1, high, color, rays, side=1, lean=0.35, shape=lambda u: math.sin(math.pi * (0.08 + 0.92 * u)) ** 0.5, notch=0.12):
    sheet(out, lambda u: [0, edge(z0 + (z1 - z0) * u, side) - side * 0.004, z0 + (z1 - z0) * u], lambda u: [0, edge(z0 + (z1 - z0) * u, side) + side * high * max(0.05, shape(u)), z0 + (z1 - z0) * u - lean * high - 0.4 * lean * high * u], rays, color, rows=6, notch=notch)


def make_chromis(key):
    a, b, pale = rgb("#4fb7b0"), rgb("#8fd8d6"), rgb("#dff4ea")
    look = lambda w: lerp(lerp(a * 0.55, b, smooth(w["up"], 0.95, 0.35)), pale, smooth(w["up"], 0.0, -0.85)) * (0.9 + 0.2 * noise(np.stack([w["z"] * 90, w["y"] * 90, w["y"] * 0], 1), 2))[:, None]
    fin = lambda u, v: lerp(rgb("#7fcac6"), rgb("#bfe9e4"), v)
    def fins(out, edge, wide): back(out, edge, 0.085, -0.115, 0.036, fin, 19); back(out, edge, -0.030, -0.115, 0.034, fin, 12, side=-1); tailfin(out, -0.155, 0.026, 0.10, 0.072, 0.62, fin, 17); paired(out, wide(0.06), 0.062, -0.006, 0.062, 0.045, fin); paired(out, wide(0.03) * 0.35, 0.045, edge(0.045, -1) + 0.006, 0.05, 0.022, fin, 6, down=0.55, sweep=0.9, out_=0.15)
    fish(key, [[0.180, 0.004, 0.006, -0.006], [0.172, 0.014, 0.020, -0.018], [0.145, 0.026, 0.045, -0.040], [0.10, 0.036, 0.068, -0.062], [0.04, 0.038, 0.078, -0.072], [-0.03, 0.031, 0.066, -0.063], [-0.09, 0.019, 0.040, -0.040], [-0.135, 0.009, 0.020, -0.020], [-0.158, 0.005, 0.017, -0.017]], look, 0.088, (0.001, 0.016), (0.140, 0.012, 0.0125), "#5b8f8a", fins, rings=74, sides=52)


def make_anthias(key):
    a, b, pale, violet = rgb("#e0561f"), rgb("#ff9a3c"), rgb("#ffd9a0"), rgb("#b1459a")
    look = lambda w: lerp(lerp(lerp(a, b, smooth(w["up"], 0.8, 0.0)), pale, smooth(w["up"], -0.35, -0.95)), violet, 0.85 * np.exp(-((w["y"] - 0.012 + (0.135 - w["z"]) * 0.42) / 0.0045) ** 2) * smooth(w["z"], 0.055, 0.075) * smooth(w["z"], 0.150, 0.128))
    fin, end = lambda u, v: lerp(rgb("#f2782c"), rgb("#ffb861"), v), lambda u, v: lerp(rgb("#ee6f28"), rgb("#c2539a"), max(0, abs(1 - 2 * u) - 0.6) * 2 * v)
    def fins(out, edge, wide):
        back(out, edge, 0.085, -0.110, 0.034, fin, 20, notch=0.25); sheet(out, lambda u: [0, edge(0.072 - 0.004 * u, 1) - 0.004, 0.072 - 0.004 * u], lambda u: [0.002, edge(0.07, 1) + 0.066 - 0.0055 * u, 0.034 + 0.002 * u], 1, lambda u, v: lerp(rgb("#e8703a"), rgb("#c24a7c"), v), rows=16, curve=(0.003, -0.012, -0.036), thick=0.0016, notch=0.0)
        back(out, edge, -0.030, -0.105, 0.036, fin, 10, side=-1); tailfin(out, -0.158, 0.026, 0.085, 0.070, 0.70, end, 17, streamer=0.055); paired(out, wide(0.06), 0.060, -0.010, 0.060, 0.046, lambda u, v: lerp(rgb("#ffa24d"), rgb("#ffd0a0"), v)); paired(out, wide(0.03) * 0.35, 0.050, edge(0.05, -1) + 0.006, 0.062, 0.022, end, 6, down=0.5, sweep=1.0, out_=0.12)
    fish(key, [[0.185, 0.004, 0.004, -0.008], [0.176, 0.013, 0.017, -0.019], [0.145, 0.024, 0.040, -0.036], [0.10, 0.032, 0.058, -0.054], [0.04, 0.034, 0.064, -0.061], [-0.03, 0.028, 0.055, -0.053], [-0.09, 0.018, 0.036, -0.036], [-0.140, 0.009, 0.020, -0.020], [-0.162, 0.005, 0.017, -0.017]], look, 0.086, (-0.003, 0.022), (0.142, 0.012, 0.0125), "#7a4a9a", fins, rings=74, sides=52)


def make_fusilier(key):
    deep, blue, silver, gold = rgb("#2b6f94"), rgb("#67b6cf"), rgb("#dfeef0"), rgb("#f2cf3a")
    look = lambda w: lerp(lerp(lerp(deep * 0.6, blue, smooth(w["up"], 1.0, 0.35)), silver, smooth(w["up"], 0.15, -0.45)), gold, 0.9 * np.exp(-((w["y"] - 0.020 * smooth(w["z"], -0.17, 0.05)) / 0.0042) ** 2) * smooth(w["z"], 0.105, 0.085))
    fin, end = lambda u, v: lerp(rgb("#b9d9dc"), rgb("#e6f3f2"), v), lambda u, v: lerp(rgb("#8fc3cf"), rgb("#23303a"), smooth(np.array([v]), 0.72, 1.0)[0] * smooth(np.array([abs(1 - 2 * u)]), 0.55, 0.9)[0])
    def fins(out, edge, wide): back(out, edge, 0.065, -0.125, 0.026, fin, 20); back(out, edge, -0.055, -0.125, 0.022, fin, 11, side=-1); tailfin(out, -0.168, 0.018, 0.088, 0.066, 0.74, end, 17); paired(out, wide(0.07), 0.070, -0.004, 0.058, 0.032, fin, 9); paired(out, wide(0.04) * 0.35, 0.050, edge(0.05, -1) + 0.005, 0.034, 0.016, fin, 5, down=0.5, sweep=0.9, out_=0.12)
    fish(key, [[0.195, 0.003, 0.003, -0.005], [0.186, 0.010, 0.012, -0.013], [0.155, 0.021, 0.029, -0.028], [0.10, 0.029, 0.041, -0.041], [0.03, 0.030, 0.044, -0.046], [-0.05, 0.023, 0.036, -0.038], [-0.11, 0.013, 0.023, -0.024], [-0.150, 0.006, 0.012, -0.012], [-0.172, 0.004, 0.011, -0.011]], look, 0.098, (-0.002, 0.016), (0.152, 0.007, 0.0110), "#c9d3cf", fins, rings=74, sides=52)


def make_pilot(key):
    """Lotsenfisch: silbriges Blaugrau mit sechs dunklen Binden, die in die Flossen hineinreichen, und weißen Schwanzspitzen"""
    deep, blue, silver, dark = rgb("#33566e"), rgb("#7fa3b6"), rgb("#e2ebec"), rgb("#101c2c"); bars = [(0.128, 0.010), (0.078, 0.0125), (0.024, 0.0140), (-0.030, 0.0135), (-0.080, 0.0115), (-0.122, 0.0090)]
    def look(w):
        z, y = w["z"], w["y"]; c = lerp(lerp(deep * 0.75, blue, smooth(w["up"], 0.95, 0.25)), silver, smooth(w["up"], 0.10, -0.50)); wob = 0.0030 * noise(np.stack([z * 30, y * 70, y * 0], 1), 7) + 0.10 * np.abs(y) - 0.002
        for at, wide in bars: c = lerp(c, dark, 0.94 * smooth(np.abs(z - at + wob) - wide * (0.92 + 0.10 * w["up"]), 0.0022, -0.0022) * (1 - 0.35 * smooth(w["up"], -0.6, -1.0)))
        return c
    band = lambda z: max(float(smooth(np.array([abs(z - at) - wide]), 0.004, -0.004)[0]) for at, wide in bars)
    top, low = lambda u, v: lerp(rgb("#7d929c"), dark, 0.35 + 0.55 * band(0.040 - 0.165 * u)), lambda u, v: lerp(rgb("#a5b5bb"), dark, 0.20 + 0.65 * band(-0.028 - 0.097 * u))
    end = lambda u, v: lerp(lerp(rgb("#5d6f7a"), dark, 0.70 * float(smooth(np.array([v]), 0.10, 0.45)[0])), rgb("#eef3f2"), float(smooth(np.array([abs(1 - 2 * u)]), 0.60, 0.80)[0] * smooth(np.array([v]), 0.72, 0.86)[0]))
    def fins(out, edge, wide):
        sheet(out, lambda u: [0, edge(0.072 - 0.026 * u, 1) - 0.003, 0.072 - 0.026 * u], lambda u: [0, edge(0.072 - 0.026 * u, 1) + 0.008 * (1 - 0.5 * u), 0.062 - 0.026 * u], 5, top, notch=0.5)   # vorn nur vier, fünf kurze Stacheln
        back(out, edge, 0.040, -0.125, 0.028, top, 26, lean=0.55, shape=lambda u: 1.0 - 0.72 * min(1, u / 0.45) ** 0.6 + 0.10 * u, notch=0.10); back(out, edge, -0.028, -0.125, 0.026, low, 16, side=-1, lean=0.55, shape=lambda u: 1.0 - 0.70 * min(1, u / 0.45) ** 0.6 + 0.10 * u, notch=0.10)
        tailfin(out, -0.166, 0.017, 0.086, 0.074, 0.80, end, 17); paired(out, wide(0.07), 0.074, -0.006, 0.046, 0.030, lambda u, v: lerp(rgb("#93a6ae"), rgb("#ccd6d8"), v), 9); paired(out, wide(0.04) * 0.40, 0.060, edge(0.06, -1) + 0.005, 0.034, 0.018, lambda u, v: lerp(rgb("#5a6b76"), dark, v), 5, down=0.5, sweep=0.9, out_=0.12)
    fish(key, [[0.192, 0.004, 0.004, -0.007], [0.183, 0.012, 0.015, -0.016], [0.155, 0.022, 0.032, -0.031], [0.10, 0.030, 0.045, -0.046], [0.03, 0.031, 0.049, -0.051], [-0.05, 0.025, 0.041, -0.042], [-0.11, 0.013, 0.024, -0.025], [-0.148, 0.0085, 0.0095, -0.0095], [-0.170, 0.006, 0.0095, -0.0095]], look, 0.092, (-0.003, 0.018), (0.151, 0.008, 0.0090), "#b9b48a", fins, rings=84, sides=56)


def make_tang(key):
    """Paletten-Doktorfisch: Die schwarze Zeichnung umschließt einen blauen Fleck"""
    blue, dark, gold = rgb("#1450d8"), rgb("#070913"), rgb("#ffd21f")
    def look(w):
        z, y, big = w["z"], w["y"], w["big"]; c = lerp(blue * 0.75, blue * 1.15, smooth(w["up"], -0.9, 0.4)); wob = 0.004 * noise(np.stack([z * 40, y * 40, y * 0], 1), 5); upper = smooth(y + wob, 0.030 - 0.14 * (z - 0.10) ** 1 * 0, 0.036) * smooth(z, 0.165, 0.150) * smooth(y, big * 0.93, big * 0.86); arc = np.hypot((z - 0.010) / 0.088, (y - 0.004) / 0.040)
        band = np.exp(-((arc - 1.05) / 0.24) ** 4) * smooth(z, 0.125, 0.105) * (y > -0.040); back_ = smooth(z, -0.055, -0.085) * smooth(np.abs(y) - 0.052 - 0.30 * (z + 0.09), 0.004, -0.004); c = lerp(c, dark, np.clip(np.maximum(np.maximum(upper, band), back_), 0, 1)); wedge = smooth(np.abs(y) - 0.60 * (-0.105 - z), 0.0015, -0.0015); return lerp(c, gold, wedge)
    fin, end = lambda u, v: lerp(blue * 0.9, dark, smooth(np.array([v]), 0.55, 0.75)[0]), lambda u, v: lerp(gold, dark, smooth(np.array([abs(1 - 2 * u)]), 0.74, 0.82)[0])
    def fins(out, edge, wide): back(out, edge, 0.095, -0.125, 0.034, fin, 26, lean=0.25); back(out, edge, 0.000, -0.125, 0.030, fin, 20, side=-1, lean=0.25); tailfin(out, -0.158, 0.028, 0.072, 0.066, 0.22, end, 17); paired(out, wide(0.06), 0.070, -0.004, 0.066, 0.048, lambda u, v: lerp(blue, gold, smooth(np.array([v]), 0.45, 0.75)[0]), 13); paired(out, wide(0.03) * 0.35, 0.055, edge(0.055, -1) + 0.006, 0.034, 0.018, fin, 5, down=0.6, sweep=0.9, out_=0.12)
    fish(key, [[0.186, 0.004, 0.002, -0.012], [0.176, 0.011, 0.016, -0.022], [0.150, 0.020, 0.044, -0.040], [0.10, 0.028, 0.076, -0.070], [0.04, 0.031, 0.090, -0.086], [-0.03, 0.027, 0.083, -0.081], [-0.09, 0.018, 0.057, -0.057], [-0.135, 0.009, 0.026, -0.026], [-0.162, 0.005, 0.017, -0.017]], look, 0.096, (-0.006, 0.009), (0.142, 0.021, 0.0105), "#14214a", fins, rings=78, sides=54, flat=0.32)


def make_jewel(key):
    rose, gold, pale = rgb("#e8707c"), rgb("#ffb25e"), rgb("#ffe3cf")
    look = lambda w: lerp(lerp(lerp(gold, rose, smooth(w["up"], 0.75, 0.05)), pale, smooth(w["up"], -0.3, -0.95)), rgb("#8f4fc0"), 0.7 * np.exp(-((w["y"] + 0.004 + (0.130 - w["z"]) * 0.30) / 0.0036) ** 2) * smooth(w["z"], 0.080, 0.095) * smooth(w["z"], 0.150, 0.128))
    fin = lambda u, v: lerp(rgb("#f58f74"), rgb("#ffd0a8"), v)
    def fins(out, edge, wide): back(out, edge, 0.085, -0.110, 0.032, fin, 20, notch=0.2); back(out, edge, -0.030, -0.105, 0.032, fin, 10, side=-1); tailfin(out, -0.158, 0.026, 0.080, 0.062, 0.55, fin, 17); paired(out, wide(0.06), 0.062, -0.008, 0.058, 0.044, fin); paired(out, wide(0.03) * 0.35, 0.050, edge(0.05, -1) + 0.006, 0.046, 0.020, fin, 6, down=0.5, sweep=0.95, out_=0.12)
    fish(key, [[0.183, 0.004, 0.004, -0.008], [0.174, 0.013, 0.018, -0.019], [0.145, 0.025, 0.042, -0.038], [0.10, 0.034, 0.061, -0.056], [0.04, 0.036, 0.067, -0.064], [-0.03, 0.029, 0.057, -0.056], [-0.09, 0.018, 0.036, -0.037], [-0.140, 0.009, 0.020, -0.020], [-0.162, 0.005, 0.017, -0.017]], look, 0.086, (-0.003, 0.020), (0.142, 0.012, 0.0130), "#c78a3a", fins, rings=74, sides=52)


def make_clown(key):
    bands = [(0.086, 0.052), (0.022, -0.022), (-0.106, -0.124)]
    def look(w):
        z, y = w["z"], w["y"]; q = y / 0.09; slip = np.where(z > 0.03, -0.020 * q ** 2 + 0.010, np.where(z > -0.06, 0.018 * np.exp(-(q / 0.42) ** 2) * smooth(z, -0.03, 0.02) - 0.006 * q ** 2, 0)) * smooth(z, 0.172, 0.10) * smooth(z, -0.15, -0.09); z = z - slip + 0.0016 * noise(np.stack([y * 130, w["side"] * 3, y * 0], 1), 4); n = noise(np.stack([w["z"] * 60, y * 60, y * 0], 1), 8)
        c = lerp(rgb("#c93a06"), rgb("#ff7a14"), smooth(w["up"], 0.95, 0.1)); c = lerp(c, rgb("#ffb04a"), smooth(w["up"], -0.25, -0.95) * 0.8) * (0.92 + 0.22 * n)[:, None]
        for front, rear in bands: rim = 0.0065; c = lerp(c, rgb("#0a0706"), smooth(z, front + rim + 0.0012, front + rim - 0.0012) * smooth(z, rear - rim - 0.0012, rear - rim + 0.0012)); c = lerp(c, rgb("#d3dad8") * (0.90 + 0.2 * n)[:, None], smooth(z, front + 0.0012, front - 0.0012) * smooth(z, rear - 0.0012, rear + 0.0012))
        return c
    def fin(u, v):
        edge = 0.76 + 0.045 * math.sin(u * 9 + 1) + 0.035 * math.sin(u * 41) + 0.02 * math.sin(u * 97); black = float(smooth(np.array([v]), edge - 0.05, edge + 0.05)[0]); base = lerp(rgb("#d9500e"), rgb("#f08a3a"), np.array(v * 0.8)) * (0.92 + 0.10 * math.sin(u * 61)); return lerp(lerp(base, rgb("#0c0807"), np.array(black)), rgb("#57504a"), np.array(float(v > 0.97) * 0.8))
    def fins(out, edge, wide):
        shape = lambda u: max(0.70 * math.sin(math.pi * min(1, u / 0.58)) ** 0.6 if u < 0.58 else 0, math.sin(math.pi * min(1, max(0, (u - 0.52) / 0.48))) ** 0.55 if u > 0.52 else 0)
        for s in (1,): sheet(out, lambda u: [0, edge(0.085 - 0.18 * u, 1) - 0.004, 0.085 - 0.18 * u], lambda u: [0, edge(0.085 - 0.18 * u, 1) + max(0.004, 0.052 * shape(u)), 0.085 - 0.18 * u - 0.012 - 0.03 * smooth(np.array([u]), 0.5, 1)[0]], 24, fin, rows=14, notch=0.03)
        sheet(out, lambda u: [0, edge(-0.012 - 0.082 * u, -1) + 0.004, -0.012 - 0.082 * u], lambda u: [0, edge(-0.012 - 0.082 * u, -1) - 0.050 * math.sin(math.pi * (0.06 + 0.94 * u)) ** 0.6, -0.04 - 0.082 * u], 13, fin, rows=14, notch=0.025)
        sheet(out, lambda u: [0, 0.001 + (0.5 - u) * 0.060, -0.146], lambda u: [0, 0.001 + math.sin((0.5 - u) * 2.35) * 0.066, -0.146 - 0.074 * math.cos((0.5 - u) * 2.35) ** 0.5], 15, fin, rows=14, notch=0.02)
        for s in (-1, 1):
            sheet(out, lambda u, s=s: [s * (0.043 + 0.003 * math.sin(u * 3)), -0.012 + (0.5 - u) * 0.040, 0.046 - 0.006 * u], lambda u, s=s: [s * (0.0790 + 0.034 * math.cos((0.5 - u) * 2.7)), -0.018 + math.sin((0.5 - u) * 2.7) * 0.052, 0.021 - 0.046 * math.cos((0.5 - u) * 2.7) ** 0.6], 14, fin, rows=14, notch=0.025)
            sheet(out, lambda u, s=s: [s * 0.014, -0.074, 0.050 - u * 0.028], lambda u, s=s: [s * (0.026 + 0.006 * u), -0.128 + 0.026 * u, 0.034 - u * 0.052 - 0.010 * math.sin(u * 3.1)], 7, fin, rows=12, notch=0.025)
    fish(key, [[0.1725, 0.006, -0.002, -0.018], [0.170, 0.0145, 0.008, -0.027], [0.163, 0.0225, 0.021, -0.037], [0.148, 0.0315, 0.041, -0.050], [0.120, 0.041, 0.065, -0.065], [0.075, 0.047, 0.086, -0.080], [0.020, 0.046, 0.093, -0.087], [-0.035, 0.039, 0.085, -0.081], [-0.080, 0.028, 0.063, -0.061], [-0.112, 0.018, 0.041, -0.039], [-0.135, 0.013, 0.034, -0.032], [-0.150, 0.010, 0.034, -0.032]], look, 0.070, (-0.009, 0.019), (0.128, 0.018, 0.0142), "#a4541c", fins, rings=330, sides=132, jaw=0.42, cheek=0.10, gaze=dict(pupil=0.60, bulge=0.40, ring="#d08a3c"))
    # Bewegung nach derselben Formel wie im Spiel (clown() in residents.js): Nur die Brustflossen fächeln. Vom nächsten Nachbarn abgeschaut gerieten sie sonst in den Körper
    d = dict(np.load(f"{TARGET}/{key}.npz")); x, y, z = d["p"].astype(float).T; wing = (np.abs(x) > 0.0485) & (z < 0.06) & (z > -0.08); far = np.abs(x) - 0.048; still = np.zeros_like(x)
    d["a_aBend"] = np.where(wing[:, None], np.stack([np.sign(x) * 0.35 * far, still, 0.9 * far, np.where(x > 0, 0, 2.6)], 1), np.stack([0.045 * smooth(z, 0.10, -0.22) + 0.010 * smooth(z, 0.08, 0.17), still, still, -z * 8], 1)).astype(np.float32)
    d["scaly"] = np.where(np.abs(d["scaly"] - 3 / 255) < 1e-4, 3 / 255, np.where(d["scaly"] < 0.01, 0.0045 + 0.5 * d["scaly"], d["scaly"] * 0.5)); np.savez(f"{TARGET}/{key}.npz", **d)



# ---- Was schon eine gute Gestalt hat, bekommt nur feinere Haut: Die verfeinerte Form aus polish.py wird Ecke für Ecke nachgearbeitet
def halved(d):
    """Teilt jedes Dreieck in vier, damit feine Zeichnungen genug Ecken haben"""
    f = d["f"].astype(int); e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1); u, back = np.unique(e, axis=0, return_inverse=True); back = back.reshape(-1); n = len(d["p"]); a, b, c = (n + back[k * len(f):(k + 1) * len(f)] for k in range(3))
    out = {k: v if k == "f" else np.concatenate([v, (v[u[:, 0]].astype(float) + v[u[:, 1]]) / 2]).astype(v.dtype if v.dtype.kind == "f" else float) for k, v in d.items()}; out["n"] = out["n"] / np.maximum(1e-9, np.linalg.norm(out["n"], axis=1, keepdims=True))
    out["f"] = np.concatenate([np.stack(q, 1) for q in ((f[:, 0], a, c), (a, f[:, 1], b), (c, b, f[:, 2]), (a, b, c))]); return out


def touch(key, how, finer=0):
    """how(p, n, c) -> (wie weit jede Ecke nach außen rückt, neue Farbe)"""
    d = dict(np.load(f"{TARGET}/../fein/{key}.npz"))
    for _ in range(finer): d = halved(d)
    p, n = d["p"].astype(float), d["n"].astype(float); c = d["a_color"].astype(float) if "a_color" in d else np.ones_like(p); out, color = how(p, n, c)
    m = Mesh(p + n * out[:, None], d["f"].astype(int)); m.f = d["f"].astype(int); d["p"], d["n"] = m.p, normals(m)
    if "a_color" in d: d["a_color"] = np.clip(color, 0, 4).astype(np.float32)
    np.savez(f"{TARGET}/{key}.npz", **d); print("NEU", key, len(m.f), "Dreiecke", flush=True)


def scutes(p, size, seed=3): one, two, mark = cells(p / size, seed, 0.75); return smooth(two - one, 0.02, 0.22), mark, one


def make_turtle(key):
    plates = np.array([[0, 0.74], [0, 0.36], [0, -0.03], [0, -0.42], [0, -0.78], *[[s * a, b] for s in (-1, 1) for a, b in ((0.50, 0.58), (0.60, 0.16), (0.56, -0.28), (0.42, -0.66))]])
    def how(p, n, c):
        x, y, z = p.T; long = np.where(z > 0, 0.32, 0.375); b = z / long; a = x / (0.275 * (1 - 0.24 * np.clip(-b, 0, None) ** 2)); q = np.hypot(a, b); dome = 0.02 + 0.165 * np.clip(1 - q ** 2.3, 0, 1) ** 0.72; shell = (q < 1.02) & (y > dome - 0.035) & (y > 0.022); inner = smooth(q, 0.86, 0.83)
        d = np.hypot(a[:, None] - plates[:, 0], b[:, None] - plates[:, 1]); who = d.argmin(1); s = np.sort(d, 1); far, edge = s[:, 0], s[:, 1] - s[:, 0]; way = np.arctan2(b - plates[who, 1], a - plates[who, 0]); w = way + who * 1.7
        ray = 0.5 + 0.5 * noise(np.stack([np.cos(w) * 9, np.sin(w) * 9, who + far * 2.2], 1), 5) + 0.35 * noise(np.stack([np.cos(w) * 24, np.sin(w) * 24, who + far * 5], 1), 6); amber, brown, black = rgb("#c08a45"), rgb("#4a2d16"), rgb("#150d07"); paint = lerp(lerp(brown, amber, smooth(ray, 0.42, 0.80) * smooth(far, 0.02, 0.10)), black, smooth(ray, 0.38, 0.12) * 0.8)
        seam = smooth(edge, 0.05, 0.0) * inner; paint = lerp(paint, black, seam * 0.8); green = smooth(fbm(p * 14, 4, 9), 0.02, 0.28); paint = lerp(paint, rgb("#3d4524"), green * 0.45); rim = rgb("#8d6f3c") * (0.55 + 0.6 * smooth(noise(np.stack([way * 0 + np.arctan2(a, b) * 7.6, q * 0, q * 0], 1), 3), -0.2, 0.3))[:, None]; turn = np.arctan2(a, b); part_ = (turn / TAU * 24 + 0.5) % 1; gap = np.minimum(part_, 1 - part_); fan = 0.5 + 0.5 * noise(np.stack([turn * 26, q * 5, np.floor(turn / TAU * 24 + 0.5)], 1), 8)
        rim = lerp(rgb("#b98d4c"), rgb("#3a2413"), smooth(gap, 0.10, 0.34) * smooth(q, 1.02, 0.90) * (0.45 + 0.75 * fan)); rim = lerp(rim, black, smooth(gap, 0.045, 0.0) * 0.8); paint = lerp(rim, paint, inner); seam = np.maximum(seam, (1 - inner) * smooth(gap, 0.06, 0.0) * 0.8); seam = np.maximum(seam, 0.8 * np.exp(-((q - 0.845) / 0.012) ** 2))
        plate, mark, _ = scutes(p, 0.024); skin = lerp(rgb("#b9b48a"), lerp(rgb("#241d12"), rgb("#4b3d22"), mark), plate); skin = lerp(skin, rgb("#cfc8a4"), smooth(n[:, 1], 0.0, -0.6) * 0.85); dark = (c.max(1) < 0.012)
        color = np.where(dark[:, None], c, np.where(shell[:, None], paint, skin)); out = np.where(shell, 0.0009 * np.sin(far * 150) * inner * smooth(edge, 0.0, 0.10) - 0.0042 * seam + 0.0016 * fbm(p * 60, 3, 4), 0.0016 * plate - 0.0004); return np.where(dark, 0, out), color * (0.88 + 0.35 * fbm(p * 40, 3, 7))[:, None]
    touch(key, how, 1)


def make_limb(key):
    def how(p, n, c):
        big, mark, _ = scutes(p * [1, 0.35, 1], 0.031, 5); little, mark2, _ = scutes(p * [1, 0.35, 1], 0.0125, 9); lead = smooth(fbm(p * 9 + 4, 2, 3), 0.10, -0.06); plate = big * lead + little * (1 - lead); mark = mark * lead + mark2 * (1 - lead); skin = lerp(rgb("#bdb78e"), lerp(rgb("#241d12"), rgb("#55452a"), mark), plate); skin = lerp(skin, rgb("#d6cfac"), smooth(n[:, 1], 0.0, -0.6) * 0.85); return 0.0013 * plate, skin * (0.88 + 0.35 * fbm(p * 40, 3, 7))[:, None]
    touch(key, how, 1)


def make_crab(key):
    def how(p, n, c):
        eye = c.max(1) < 0.02; grain, _, mark = cells(p / 0.0062, 4, 0.9); knob = np.sqrt(np.clip(1 - (grain / 0.55) ** 2, 0, 1)) * (mark > 0.35); big, _, m2 = cells(p / 0.019, 8, 0.8); spine = smooth(big, 0.42, 0.05) * (m2 > 0.55) * smooth(p[:, 1], 0.06, 0.09); tip = c[:, 1] > 0.45
        f = fbm(p * 30, 4, 2); color = lerp(c * 0.75, c * 1.15 + 0.02, smooth(f, -0.25, 0.3)); color = lerp(color, rgb("#f0c79a"), 0.55 * smooth(noise(p * 120, 5), 0.35, 0.55)); color = lerp(color, rgb("#5a140c"), 0.5 * smooth(fbm(p * 11, 3, 8), 0.10, 0.32)); color = color * (0.72 + 0.4 * knob)[:, None]; color = lerp(color, rgb("#ecd9bd"), smooth(n[:, 1], -0.1, -0.7) * 0.6)
        return np.where(eye, 0, 0.0011 * knob + 0.0035 * spine + 0.0008 * f - 0.0004), np.where(eye[:, None], c, color)
    touch(key, how)


def make_dolphin(key):
    def how(p, n, c):
        eye = c.max(1) < 0.012; f = fbm(p * 5, 4, 3); q = p @ np.array([[0.9, 0.3, 0.3], [-0.2, 0.95, 0.1], [-0.3, 0.1, 0.95]]); rake = noise(q * [4, 90, 3.2], 6) * noise(q * [2.5, 5, 2.0], 9); mark = smooth(rake, 0.13, 0.20); pock = smooth(noise(p * 60, 4), 0.62, 0.72); color = c * (0.85 + 0.5 * f + 0.12 * noise(p * 45, 7))[:, None]; color = lerp(color, color * 0.4 + 0.20, mark * 0.6 + pock * 0.35); return np.where(eye, 0, -0.0006 * mark), np.where(eye[:, None], c, color)
    touch(key, how)


def make_eel(key):
    def how(p, n, c):
        light = smooth(c.max(1), 0.10, 0.35); spot, _, mark = cells(p / 0.011, 6, 0.8); dots = smooth(spot, 0.34, 0.22) * (mark > 0.55); color = lerp(c * (0.7 + 0.7 * fbm(p * 70, 3, 2) + 0.2)[:, None], rgb("#2a1c10"), dots * light * 0.75); color = lerp(color, rgb("#c7a878"), 0.35 * light * smooth(fbm(p * 26, 3, 5), 0.0, 0.3)); return 0.0006 * np.sin(p[:, 1] * 700) * (np.hypot(p[:, 0], p[:, 2]) < 0.05), color
    touch(key, how)


def make_horse(key):
    def how(p, n, c):
        eye = (c.max(1) < 0.02) | (c[:, 0] > c[:, 2] * 3); f = fbm(p * 40, 4, 4); line = smooth(np.abs(noise(p * [70, 25, 70], 6)), 0.10, 0.02); color = c * (0.80 + 0.7 * f)[:, None]; color = lerp(color, color * 1.6 + 0.05, line * 0.5); color = lerp(color, color * 0.35, smooth(noise(p * 95, 8), 0.45, 0.6) * 0.7); return np.where(eye, 0, 0.0012 * f + 0.0007 * line), np.where(eye[:, None], c, color)
    touch(key, how)


def make_bones(key):
    def how(p, n, c):
        f = fbm(p * 6, 5, 3); pit, _, m = cells(p / 0.055, 4, 0.9); hole = smooth(pit, 0.30, 0.12) * (m > 0.5); color = lerp(rgb("#cfc3a2"), rgb("#7d6f4e"), smooth(f, 0.0, 0.32)); color = lerp(color, rgb("#48552c"), smooth(fbm(p * 3 + 5, 4, 8), 0.02, 0.22) * smooth(n[:, 1], -0.2, 0.5) * 0.8); color = lerp(color, rgb("#b98a86"), smooth(fbm(p * 4 + 9, 3, 2), 0.12, 0.25) * 0.6); return 0.012 * f - 0.010 * hole, color * (1 - 0.6 * hole)[:, None]
    touch(key, how)


def make_den(key):   # Fels der Krake: Er behält seine Höhe, damit die Arme aufliegen. Alles Neue geht nach innen
    base = dict(np.load(f"{TARGET}/../fein/{key}.npz")); m = Mesh(base["p"].astype(float), base["f"].astype(int)); m = change(m, ("SUBSURF", {"levels": 1, "render_levels": 1, "subdivision_type": "SIMPLE"}), ("TRIANGULATE", {}), carry=False); m.f = np.asarray(m.f)
    p = m.p; one, two, mark = cells(p * 5.5 + fbm(p * 4, 3, 2)[:, None] * 0.7, 3, 0.9); split = smooth(two - one, 0.09, 0.0) * smooth(fbm(p * 2.2, 3, 7), -0.05, 0.15); pit, _, r = cells(p / 0.055, 9, 0.9); hole = smooth(pit, 0.36, 0.10) * (r > 0.62); top = smooth(p[:, 1], -0.02, 0.08); ledge = np.abs(noise(p * [2.5, 11, 2.5], 4))
    push(m, -0.040 * split * top - 0.024 * hole - 0.018 * ledge + 0.016 * fbm(p * 14, 4, 5)); m = slim(m, 60000); m.f = np.asarray(m.f); p = m.p
    g = fbm(p * 5, 4, 8); c = lerp(rgb("#6b6152"), rgb("#a59a80"), smooth(g, -0.2, 0.25)); c = lerp(c, rgb("#8a4a58"), 0.75 * smooth(fbm(p * 3.4 + 4, 4, 2), 0.05, 0.20)); c = lerp(c, rgb("#5b6a35"), 0.6 * smooth(fbm(p * 4 + 9, 3, 6), 0.08, 0.25)); store(key, m, c * (0.75 + 0.5 * fbm(p * 22, 3, 3))[:, None], reach=0.12)


def make_clam(key):   # Riesenmuschel: schuppige Schalen, fleischiger Mantel, echte Perle. Woraus eine Stelle ist, steht in scaly
    d = dict(np.load(f"{TARGET}/../fein/{key}.npz")); p, c = d["p"].astype(float), d["a_color"].astype(float); f = d["f"].astype(int); r, g, b = c.T; q = np.hypot(p[:, 0] / 1.5, (p[:, 2] - 0.22) / 1.22)
    pearl = np.linalg.norm(p - [0, 1.06, 0.42], axis=1) < 0.315; mantle = ~pearl & (b > r * 1.05) & (q < 1.08) & (p[:, 1] > 0.35) & (p[:, 1] < 1.25); shell = ~pearl & ~mantle & (r > g) & (g > b) & (np.abs(p[:, 0]) < 1.95)
    far = np.linalg.norm(p - [0, 0.55, -0.55], axis=1); ring = far * 7.5 + 0.35 * fbm(p * 2.0, 3, 4); saw = ring % 1; lip = 0.034 * saw ** 2 * smooth(saw, 1.0, 0.86); rough = fbm(p * 9, 4, 6); hole, _, m2 = cells(p / 0.06, 5, 0.9); worm = smooth(hole, 0.30, 0.1) * (m2 > 0.7)
    out = np.where(shell, lip * smooth(far, 0.2, 0.9) + 0.020 * rough - 0.014 * worm, 0) + np.where(mantle, 0.020 * fbm(p * 7, 3, 9) + 0.006 * np.sin(q * 60 + 4 * fbm(p * 4, 2, 3)), 0); n = d["n"].astype(float); m = Mesh(p + n * out[:, None], f); m.f = f
    dirt = lerp(rgb("#c9bfa4"), rgb("#7f7358"), smooth(rough, -0.1, 0.25)); dirt = lerp(dirt, rgb("#59683a"), 0.7 * smooth(fbm(p * 3 + 2, 4, 7), 0.02, 0.22)); dirt = lerp(dirt, rgb("#9a5a68"), 0.7 * smooth(fbm(p * 4 + 8, 4, 2), 0.08, 0.22)) * (0.55 + 0.55 * saw)[:, None]; c = np.where(shell[:, None], dirt, c)
    d["p"], d["n"], d["a_color"], d["scaly"] = m.p, normals(m), np.clip(c, 0, 4).astype(np.float32), (pearl * 1.0 + mantle * 0.7 + shell * 0.4).astype(np.float32); np.savez(f"{TARGET}/{key}.npz", **d); print("NEU", key, len(f), "Dreiecke", pearl.sum(), mantle.sum(), shell.sum(), flush=True)


for job in JOBS: name, key = job.split("=", 1); globals()[f"make_{name}"](key)
