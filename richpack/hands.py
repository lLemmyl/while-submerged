"""Deine Hände aus nächster Nähe, nur für die Filme in Ich-Sicht (Stufe „Tiefsee“): echte Anatomie aus MakeHuman, darüber ein Handschuh aus Neopren mit Nähten,
Gummi in der Handfläche und Falten an den Gelenken. Vier Haltungen mit denselben Ecken, das Spiel blendet zwischen ihnen. Dazu Ober- und Unterarm mit feinen Falten.
blender -b -P richpack/hands.py -- FORMEN ZIEL [hands fore upper]      Lage wie in diver.py: Handgelenk im Nullpunkt, Finger nach -y, Handfläche nach -x, Daumen nach +z"""
import math
import os
import sys

WANT = sys.argv[sys.argv.index("--") + 3:] or ["hands", "fore", "upper", "watch"]
sys.argv = sys.argv[:sys.argv.index("--") + 3]; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from diver import COAL, SUIT, TARGET, Build, folds, lathe, lower, net, paint, strap, tri, upper  # noqa: E402
from forms import Mesh, cells, fbm, join, normals, shade, smooth  # noqa: E402
from humans import Human, baked, solid  # noqa: E402

TAU, SIZE = math.tau, 0.405   # so groß ist ein Meter Mensch im Maß des Tauchers
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
gauss = lambda v, w: np.exp(-(v / w) ** 2)


def spin(p, at, axis, angle):
    """Dreht jede Ecke um ihren eigenen Winkel"""
    k, q = unit(np.asarray(axis, float)), p - at; c, s = np.cos(angle)[:, None], np.sin(angle)[:, None]; return at + q * c + np.cross(k, q) * s + k * (q @ k)[:, None] * (1 - c)


class Hand:
    def __init__(self):
        h = self.h = Human([("macrodetails/universal-male-young-averagemuscle-averageweight", 1.0)] if os.path.exists(os.path.join(os.environ["MAKEHUMAN"], "data/targets/macrodetails/universal-male-young-averagemuscle-averageweight.target.gz")) else [], 1.0)
        w = h.at("joint-l-hand"); J = [[h.at(f"joint-l-finger-{f}-{k}") for k in (1, 2, 3, 4)] for f in range(1, 6)]
        down = unit(w - J[2][0]); fore = J[1][0] - J[4][0]; fore = unit(fore - down * (fore @ down)); out = np.cross(down, fore); basis = np.stack([out, down, fore], 1); turn = lambda q: (np.asarray(q) - w) @ basis   # x, y, z der Hand
        near = lambda q: (np.linalg.norm(q - w, axis=1) < 0.26) & ((q - w) @ down < 0.075); v, self.faces, self.uv = h.part(near); self.v = turn(v); self.J = np.array([[turn(j) for j in f] for f in J])
        # Fingernägel und feine Hautfalten verschwinden unter dem Neopren
        links = [set() for _ in self.v]
        for f in self.faces:
            for a, b in zip(f, f[1:] + f[:1]): links[a].add(b); links[b].add(a)
        self.links = [np.array(sorted(s)) for s in links]; tips = self.J[:, 3]; close = np.min(np.linalg.norm(self.v[:, None] - tips[None], axis=2), 1)
        self.v = self.even(self.v, 0.75 * smooth(close, 0.022, 0.012), 6); self.v = self.even(self.v, np.full(len(self.v), 0.35), 1)
        # Zu welchem Finger gehört eine Ecke? 5: Handfläche
        d = np.stack([self.near(self.v, np.concatenate([[f[0] * (0.55 if i == 0 else 0.35) + 0], f]))[0] - (0.002 if i else 0.0) for i, f in enumerate(self.J)], 1); self.which = d.argmin(1); print("HAND", len(self.v), "Ecken", np.round(self.J[:, 0], 3).tolist(), "Spitze", np.round(self.J[2, 3], 3), flush=True)

    @staticmethod
    def near(p, line):
        """Abstand zu einer Knochenkette und die Stelle darauf, in Knochen gezählt"""
        best, where = np.full(len(p), 9.0), np.zeros(len(p))
        for k, (a, b) in enumerate(zip(line[:-1], line[1:])): t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); d = np.linalg.norm(p - a - t[:, None] * (b - a), axis=1); on = d < best; best = np.where(on, d, best); where = np.where(on, k + t, where)
        return best, where

    def even(self, p, k, rounds):
        for _ in range(rounds): p = p + (np.stack([p[l].mean(0) if len(l) else p[i] for i, l in enumerate(self.links)]) - p) * np.asarray(k)[:, None]
        return p

    def pose(self, bend, spread, thumb, tuck=(0, 0, 0, 0)):
        """bend: Winkel je Finger und Gelenk (Zeigefinger bis kleiner Finger), spread: seitlich, thumb: wohin die drei Glieder des Daumens zeigen"""
        out = self.v.copy(); palm = np.array([-1.0, 0, 0])
        for i in range(1, 5):
            on = self.which == i; p = self.v[on]; J = self.J[i]; ways = unit(np.diff(J, axis=0)); q = p.copy()
            for k in (2, 1, 0):
                at = J[k]; before = ways[k - 1] if k else unit(J[0] - J[0] * 0.35); along = unit(ways[k] + before); r = (0.0085, 0.0065, 0.0055)[k] * (0.85 if i == 4 else 1); w = smooth((p - at) @ along, -r, r); axis = np.cross(ways[k], palm); q = spin(q, at, axis, bend[i - 1][k] * w)
            q = spin(q, J[0], [1, 0, 0], spread[i - 1] * smooth((p - J[0]) @ ways[0], -0.010, 0.010)); q[:, 1] += 0; out[on] = q + np.array([0, 0, tuck[i - 1]]) * smooth((p - J[0]) @ ways[0], -0.01, 0.01)[:, None]
        on = self.which == 0; p = self.v[on]; J = self.J[0]; ways = unit(np.diff(J, axis=0)); q = p.copy(); R = []; total = np.eye(3)
        for k in range(3):   # jedes Glied zeigt danach in seine Richtung; gerechnet vom Ansatz zur Spitze
            now = total @ ways[k]; want = unit(np.asarray(thumb[k], float)); axis = np.cross(now, want); a = math.atan2(np.linalg.norm(axis), now @ want); axis = unit(total.T @ axis); R.append((axis, a)); m = np.stack([spin(e[None], np.zeros(3), axis, np.array([a]))[0] for e in np.eye(3)], 1); total = total @ m
        for k in (2, 1, 0):
            at = J[k]; before = ways[k - 1] if k else ways[0]; r = (0.020, 0.0085, 0.0070)[k]; w = smooth((p - at) @ unit(ways[k] + before), -r, r); q = spin(q, at, R[k][0], R[k][1] * w)
        out[on] = q; bones = [J]; return self.even(out, np.full(len(out), 0.30), 2)

    def shape(self, cage, level=3):
        import bpy
        o = solid("hand", cage, self.faces, self.uv, bpy.data.materials.get("h") or bpy.data.materials.new("h"), level); p, f, n = baked(o); bpy.data.objects.remove(o); return p, f, n


# Winkel in Grad: Grundgelenk, Mittelgelenk, Endgelenk
POSES = {
    "open": dict(bend=[(4, 6, 3), (3, 6, 3), (5, 7, 4), (8, 9, 5)], spread=(3, 1, -1, -4), thumb=[(-0.42, -0.70, 0.58), (-0.22, -0.86, 0.46), (-0.16, -0.93, 0.33)]),
    "rest": dict(bend=[(18, 24, 12), (22, 28, 14), (25, 30, 16), (28, 32, 17)], spread=(1, 0, 0, -2), thumb=[(-0.55, -0.68, 0.48), (-0.45, -0.82, 0.34), (-0.42, -0.88, 0.20)]),
    "grip": dict(bend=None, spread=(-9, -3, 4, 12), thumb=[(-0.70, -0.60, 0.38), (-0.50, -0.80, -0.33), (0.05, -0.80, -0.60)]),
    "flat": dict(bend=[(-6, 3, 1), (-6, 3, 1), (-5, 3, 1), (-4, 4, 1)], spread=(6, 2, -3, -9), thumb=[(-0.20, -0.66, 0.72), (-0.05, -0.74, 0.67), (0.02, -0.80, 0.60)])}


ROD, MIDDLE = 0.0155, (-0.0335, -0.1010)   # Ein Rohr in der Faust: Halbmesser und Mitte (x, y) in Metern


def around(h):
    """Die Winkel, bei denen jeder Finger satt um das Rohr liegt: jeder Knochen als Tangente"""
    out = []
    for i in range(1, 5):
        J = h.J[i]; at = J[0][:2].copy(); reach_ = ROD + 0.0102 - 0.0010 * (i == 4); last = 0.0; row = []
        for k in range(3):
            d = J[k + 1][:2] - J[k][:2]; long = np.linalg.norm(d); rest = math.atan2(-d[0], -d[1]); c = np.array(MIDDLE) - at; far = np.linalg.norm(c); want = math.atan2(-c[0], -c[1]) % TAU - math.asin(min(1.0, reach_ / far)); bend = want - rest; row.append(math.degrees(bend - last)); last = bend; at = at + long * np.array([-math.sin(want), -math.cos(want)])
        out.append(tuple(min(100, max(-5, a)) for a in row))
    print("GRIFF", [[round(a) for a in f] for f in out], flush=True); return out


def make_hands():
    h = Hand(); rad = math.radians; POSES["grip"]["bend"] = around(h); rest, F, N = h.shape(h.v); n0 = N
    # Koordinaten in der Ruhelage: Finger, Stelle auf der Kette, Winkel um den Knochen
    chains = [np.concatenate([[f[0] * 0.3], f]) for f in h.J]; dist = np.stack([h.near(rest, c)[0] for c in chains], 1); which = dist.argmin(1); t = np.stack([h.near(rest, c)[1] for c in chains], 1)[np.arange(len(rest)), which]; side = np.zeros(len(rest)); up = np.zeros(len(rest)); arc = np.zeros(len(rest))
    for i, c in enumerate(chains):
        on = which == i; ways = unit(np.diff(c, axis=0)); k = np.clip(t[on].astype(int), 0, 3); d = ways[k]; back = np.array([1.0, 0, 0]) if i else unit(np.array([0.5, 0.0, 0.85])); b = unit(back - d * (d @ back)[:, None]); s = np.cross(d, b); side[on] = (n0[on] * s).sum(1); up[on] = (n0[on] * b).sum(1); lens = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]); arc[on] = lens[k] + (t[on] - k) * (lens[k + 1] - lens[k])
    finger = smooth(t, 0.95, 1.10); wrist = smooth(rest[:, 1], -0.018, 0.004); inner = -n0[:, 0]
    # Nähte: an beiden Seiten der Finger entlang, dazu kleine Stiche quer darüber
    seam = finger * (gauss(up - 0.42, 0.115)) * smooth(np.abs(side), 0.55, 0.75) * smooth(4.0 - t, 0.02, 0.25); stitch = 0.5 + 0.5 * np.cos(arc / 0.0021 * TAU)
    # Falten: innen an jedem Gelenk eng, außen darüber weiter; am Handgelenk rundherum
    crease = np.zeros(len(rest)); bulge = np.zeros(len(rest)); wob = fbm(rest * 260, 3, 5)
    for k, wide in ((1, 0.0075), (2, 0.0062), (3, 0.0050)): a = (t - k) * 0.030; crease += gauss(a, wide) * finger ** 0.5 * (0.5 + 0.5 * np.cos((a + 0.0012 * (wob - 0.5) * 4) / 0.0027 * TAU)) * smooth(-up, -0.1, 0.5); bulge += gauss(a, wide * 1.2) * (0.5 + 0.5 * np.cos((a + 0.0018 * (wob - 0.5) * 4) / 0.0042 * TAU)) * smooth(up, 0.1, 0.7)
    band = (0.5 + 0.5 * np.cos((rest[:, 1] + 0.004 * (fbm(rest * 40, 2, 8) - 0.5) * 4) / 0.0062 * TAU)) * smooth(rest[:, 1], -0.040, -0.012)
    pad = smooth(inner, 0.10, 0.34) * (1 - smooth(rest[:, 1], -0.022, -0.012)); edge = gauss(inner - 0.20, 0.045) * (1 - smooth(rest[:, 1], -0.022, -0.012))   # der Rand der Gummifläche
    cell = np.stack([rest[:, 1], rest[:, 2]], 1) / 0.0040; cell[:, 1] *= 2 / math.sqrt(3); cell[:, 0] += 0.5 * (np.floor(cell[:, 1]) % 2); g = np.hypot(cell[:, 0] % 1 - 0.5, (cell[:, 1] % 1 - 0.5) * 0.87); dot = 1 - smooth(g, 0.30, 0.40)
    lift = 0.0023 + 0.0012 * smooth(t, 3.35, 3.80) * (1 - 0.6 * smooth(t, 3.9, 4.0)) + 0.0007 * seam * (0.55 + 0.45 * stitch) - 0.0009 * crease + 0.0006 * bulge + 0.0011 * band + 0.0004 * edge + 0.00045 * dot * pad * (1 - 0.8 * crease) + 0.0007 * (fbm(rest * 55, 3, 9) - 0.5) + 0.0003 * (fbm(rest * 420, 2, 4) - 0.5)
    tone = COAL[None] * (1.15 + 0.35 * fbm(rest * 60, 3, 3))[:, None]; tone = tone * (1 - 0.35 * seam)[:, None] + seam[:, None] * stitch[:, None] * 0.010; tone = tone * (1 - pad)[:, None] + pad[:, None] * paint("#25292b") * (0.85 + 0.45 * dot * (0.4 + 0.6 * fbm(rest * 90, 2, 1)))[:, None]; tone *= (1 - 0.30 * crease - 0.18 * (1 - bulge) * 0)[:, None]
    kind = np.where(pad > 0.5, 0.3, 0.0); size = lambda q: q * SIZE; strapped = None
    for name, w in POSES.items():
        cage = h.pose([[rad(a) for a in f] for f in w["bend"]], [rad(a) for a in w["spread"]], w["thumb"]); p, f, n = h.shape(cage); strong = {"open": 0.6, "flat": 0.45, "rest": 1.0, "grip": 1.5}[name]; m = Mesh(size(p + n * (lift + (strong - 1) * (-0.0009 * crease + 0.0006 * bulge) + 0.0004)[:, None]), F); q = np.asarray(m.p); ball = np.sqrt(np.clip(1 - (np.clip(q[:, 1] - 0.0020, 0, None) / 0.0128) ** 2, 0.02, 1)); m.p = np.stack([q[:, 0] * ball, np.minimum(q[:, 1], 0.0146), q[:, 2] * ball], 1)   # oben rund wie ein Gelenk, sonst schaut die Stulpe beim Beugen aus dem Ärmel
        b = Build(); b.add(m, tone); b.kinds[0] = kind
        # Riegel am Handgelenk: ein Gurt mit Klett, sitzt auf jeder Haltung gleich
        ring = np.array([[math.sin(a) * 0.029, -0.004 + 0.003 * math.cos(a), math.cos(a) * 0.036] for a in np.linspace(0, TAU, 97)[:-1]]); field = None; near_ = np.asarray(m.p) / SIZE; on = np.abs(near_[:, 1] + 0.004) < 0.016; at_ = np.arctan2(near_[on][:, 0], near_[on][:, 2]); far_ = np.hypot(near_[on][:, 0], near_[on][:, 2]); rows = []
        for a in np.linspace(0, TAU, 145)[:-1]: gap = np.abs((at_ - a + math.pi) % TAU - math.pi); rows.append(np.percentile(far_[gap < 0.10], 88) if (gap < 0.10).any() else 0.03)
        r = np.array(rows); r = sum(np.roll(r, k) for k in range(-6, 7)) / 13; a = np.linspace(0, TAU, 145)[:-1]; prof = [(-0.0118, 0.0002), (-0.0116, 0.0016), (-0.0105, 0.0022), (-0.0085, 0.0017), (0, 0.0019), (0.0085, 0.0017), (0.0105, 0.0022), (0.0116, 0.0016), (0.0118, 0.0002)]; P = np.concatenate([np.stack([np.sin(a) * (r + d), np.full(144, -0.004 + y), np.cos(a) * (r + d)], 1) for y, d in prof]); Q = [(i * 144 + j, i * 144 + (j + 1) % 144, (i + 1) * 144 + (j + 1) % 144, (i + 1) * 144 + j) for i in range(8) for j in range(144)]
        b.add(tri(Mesh(size(P), Q)), COAL * 2.2, 0.15); lap = (a > 0.5) & (a < 1.9); i = np.where(lap)[0]; P = np.concatenate([np.stack([np.sin(a[i]) * (r[i] + d), np.full(len(i), -0.004 + y), np.cos(a[i]) * (r[i] + d)], 1) for y, d in [(-0.0085, 0.0014), (-0.0082, 0.0034), (0, 0.0038), (0.0082, 0.0034), (0.0085, 0.0014)]]); c = len(i); b.add(tri(Mesh(size(P), [(x * c + j, x * c + j + 1, (x + 1) * c + j + 1, (x + 1) * c + j) for x in range(4) for j in range(c - 1)])), COAL * 2.6, 0.15); b.store("hand-" + name, 0.03)
        if name == "grip":   # Wo der Stab sitzt: Mitte zwischen Handfläche und Fingerkuppen
            q = np.asarray(m.p); tips = q[np.isin(which, (1, 2, 3, 4)) & (t > 3.2)] if len(q) == len(which) else q; base = q[np.isin(which, (1, 2, 3, 4)) & (np.abs(t - 1.2) < 0.15) & (inner > 0.6)]; print("STAB", np.round(tips.mean(0), 4), np.round(base.mean(0), 4), flush=True)


from diver import cone, many  # noqa: E402

slim = lambda p: many([cone(p, (0, 0.003, 0), (0, -0.026, -0.001), 0.0212, 0.0226), cone(p, (0, -0.026, -0.002), (0, -0.064, 0), 0.0220, 0.0166), cone(p, (0, -0.060, 0), (0, -0.084, 0), 0.0168, 0.0148)], 0.010)
slim_upper = lambda p: upper(p * [1.17, 1, 1.17]) / 1.10


def make_fore():
    """Unterarm: Stulpe, Naht mit Stichen, Falten in der Armbeuge, Tauchcomputer"""
    b = Build(); y = lambda p: p[..., 1]; rim = lambda p: np.maximum(np.maximum(np.abs(p[:, 0]) - 0.0135, np.abs(p[:, 1] + 0.004) - 0.0200) - 0.0040 * (1 - np.hypot(np.clip(np.abs(p[:, 0]) - 0.0095, 0, None), np.clip(np.abs(p[:, 1] + 0.004) - 0.0160, 0, None)) / 0.0040).clip(None, 0), p[:, 2] + 0.002)   # der Flicken am Ellenbogen, mit runden Ecken
    fine = lambda p: 0.0016 * (fbm(p * [60, 150, 60], 3, 14) - 0.5) + 0.0007 * (fbm(p * [140, 420, 140], 2, 15) - 0.5)
    field = lambda p: slim(p) - folds(p, 28, 32, 0.0026, 21, smooth(y(p), -0.040, -0.002) + 0.55 * smooth(y(p), -0.058, -0.070) * smooth(y(p), -0.079, -0.074)) - fine(p) * (0.5 + 0.8 * smooth(y(p), -0.045, 0.0)) + 0.0030 * smooth(y(p), -0.0775, -0.0830)
    m = net(field, (-0.035, -0.105, -0.035), (0.035, 0.035, 0.035), 0.0009, 46000); q = np.asarray(m.p, float); n = normals(m); a = np.arctan2(q[:, 0], q[:, 2]); line = lambda at: gauss((((a - at + math.pi) % TAU) - math.pi) * 0.020, 0.0010) * smooth(-q[:, 1], -0.004, 0.006); s = np.maximum(np.maximum(line(2.55), line(-0.85)), gauss(rim(q) + 0.0010, 0.0006)); st = 0.5 + 0.5 * np.cos(q[:, 1] / 0.00105 * TAU); m = Mesh(q + n * (s * (0.00028 + 0.00022 * st))[:, None], m.f)
    pad = smooth(-rim(q), -0.0004, 0.0004)[:, None]; c = SUIT * (0.86 + 0.30 * fbm(q * 70, 3, 3))[:, None]; c = c * (1 - pad) + COAL * 1.3 * pad; c = c * (1 - 0.55 * s * (0.5 + 0.5 * st))[:, None]; b.add(m, c)
    b.add(strap(field, [(math.sin(a) * 0.016, -0.0730, math.cos(a) * 0.016) for a in np.linspace(0, TAU, 25)[:-1]], 0.0036, 0.0009, 0.0003, 120, True, 10), COAL * 1.4); b.add(strap(field, [(math.sin(a) * 0.015, -0.0850, math.cos(a) * 0.015) for a in np.linspace(0, TAU, 25)[:-1]], 0.0026, 0.0011, 0.0002, 120, True, 8), COAL * 1.8)   # Stulpe
    b.store("sleeve-fore", 0.03)


def make_upper():
    b = Build(); y = lambda p: p[..., 1]; field = lambda p: slim_upper(p) - folds(p, 26, 30, 0.0026, 11, smooth(y(p), -0.055, -0.092) + 0.45 * smooth(y(p), -0.032, -0.005)) - 0.0014 * (fbm(p * [60, 150, 60], 3, 24) - 0.3)
    m = net(field, (-0.045, -0.15, -0.045), (0.045, 0.045, 0.045), 0.0012, 26000); q = np.asarray(m.p, float); outer = smooth(np.abs(q[:, 0]) - 0.35 * np.abs(q[:, 2]), 0.0112, 0.0118)[:, None] * 0; c = SUIT * (0.86 + 0.30 * fbm(q * 70, 3, 5))[:, None]; b.add(m, c * (1 - outer) + COAL * outer); b.store("sleeve-upper")


def make_watch():
    """Tauchcomputer am linken Unterarm: Gehäuse, Lünette mit Rillen, zwei Knöpfe, geriffeltes Gummiband. Die Anzeige malt das Spiel (diver.js)"""
    b = Build(); y = lambda p: p[..., 1]; field = slim; at = (0.0162, -0.0560, 0)
    b.add(strap(field, [(math.sin(a) * 0.021, -0.0560, math.cos(a) * 0.021) for a in np.linspace(0, TAU, 17)[:-1]], 0.0044, 0.0014, 0.0002, 160, True, 8), COAL * 1.5, 0.3)
    for k in range(-4, 5):   # Rillen im Band, nur dort, wo keine Uhr sitzt
        a = math.pi * 1.5 + k * 0.17; b.add(strap(field, [(math.sin(a) * 0.021, -0.0600, math.cos(a) * 0.021), (math.sin(a) * 0.021, -0.0560, math.cos(a) * 0.021), (math.sin(a) * 0.021, -0.0520, math.cos(a) * 0.021)], 0.0007, 0.0005, 0.0015, 12), COAL * 1.9, 0.3)
    rows = [(0.0118, 0.0), (0.0128, 0.0008), (0.0130, 0.0030), (0.0128, 0.0052), (0.0133, 0.0056), (0.0134, 0.0070), (0.0128, 0.0077), (0.0114, 0.0079), (0.0108, 0.0076), (0.0106, 0.0068), (0, 0.0068)]
    b.add(lathe(rows, 120, at, "x", ), np.concatenate([np.repeat([COAL * 1.5], 120 * 4, 0), np.repeat([COAL * 2.6], 120 * 5, 0), np.repeat([paint("#0b0f10")], 240, 0)]), 0.3)
    for k in range(40): a = k / 40 * TAU; b.add(tri(blocked((at[0] + 0.0063, at[1] + math.cos(a) * 0.01335, at[2] + math.sin(a) * 0.01335), (0.0006, 0.00055, 0.00040), a)), COAL * 2.0, 0.3)
    knob = lathe([(0.0016, 0), (0.0016, 0.0024), (0.0013, 0.0028), (0, 0.0028)], 24, (0, 0, 0), "y"); q = np.asarray(knob.p)
    for z in (-0.0050, 0.0050): b.add(Mesh(np.stack([q[:, 0] + at[0] + 0.0030, at[1] - 0.0122 - q[:, 1], q[:, 2] + z], 1), [f[::-1] for f in knob.f]), paint("#8d9296"), 0.6)
    b.store("dive-watch", 0.02)


def blocked(at, half, a):
    from diver import block
    m = block((0, 0, 0), half, 0.0002); q = np.asarray(m.p); c, s = math.cos(a), math.sin(a); return Mesh(np.stack([q[:, 0], q[:, 1] * c - q[:, 2] * s, q[:, 1] * s + q[:, 2] * c], 1) + np.asarray(at), m.f)


for job in WANT: globals()["make_" + job]()
