"""Rechnet die Oberflächen der Fenster (Stahl, Schweißnähte, Leder, Papier) nach web/surfaces.

Nur zum Entwickeln, braucht numpy und Pillow: python packaging/surfaces.py
Jedes Bild ist aus Höhen gerechnet, daraus kommen Licht und Schatten. Alles in doppelter Auflösung.
"""
import os
import numpy as np
from PIL import Image

R = np.random.default_rng(7)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web", "surfaces")
os.makedirs(OUT, exist_ok=True)


def noise(h, w, power=1.6, sx=1.0, sy=1.0):
    """Nahtlos kachelbares Rauschen von 0 bis 1. sx, sy > 1 zieht es in diese Richtung lang."""
    fy, fx = np.fft.fftfreq(h)[:, None] * h * sy, np.fft.fftfreq(w)[None] * w * sx
    f = np.hypot(fx, fy); f[0, 0] = 1
    a = np.fft.ifft2(np.fft.fft2(R.standard_normal((h, w))) / f ** power).real
    lo, hi = np.percentile(a, [1, 99])
    return np.clip((a - lo) / (hi - lo), 0, 1)


def step(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a + (np.asarray(b, float) - a) * t[..., None]


def light(height, color, shine=0.35, strength=1.0, wrap=True):
    """Licht von links oben."""
    if wrap:
        gx, gy = np.roll(height, -1, 1) - np.roll(height, 1, 1), np.roll(height, -1, 0) - np.roll(height, 1, 0)
    else:
        gy, gx = np.gradient(height); gx, gy = gx * 2, gy * 2
    nx, ny = -gx * strength, -gy * strength
    n = np.sqrt(nx * nx + ny * ny + 1)
    d = (nx * -0.42 + ny * -0.62 + 0.66) / n
    s = np.clip((nx * -0.25 + ny * -0.38 + 0.89) / n, 0, 1) ** 40
    return np.clip(color * (0.34 + d[..., None]) + 255 * shine * (s - (0.89 ** 40))[..., None], 0, 255)


def save(name, rgb, alpha=None):
    a = np.full(rgb.shape[:2], 255.0) if alpha is None else np.clip(alpha, 0, 1) * 255
    image = Image.fromarray(np.dstack([rgb, a]).astype("uint8"), "RGBA")
    (image.convert("RGB") if alpha is None else image).save(f"{OUT}/{name}.webp", quality=84, alpha_quality=90, method=6)


def steel(h, w, base=(150, 156, 158), rust=0.0, dark=0.0):
    """Farbe und Höhe von altem, gebürstetem Stahl."""
    brushed, cloud, spots, fine = noise(h, w, 0.7, 0.04, 3), noise(h, w, 1.7), noise(h, w, 1.25), noise(h, w, 0.5)
    c = np.ones((h, w, 3)) * np.array(base) * (0.80 + 0.20 * brushed + 0.26 * (cloud - .5))[..., None]
    c = mix(c, (92, 98, 97), 0.55 * step(noise(h, w, 1.5), .62, .95))
    pits = step(spots, 0.86 - rust * .35, 1.0) * step(fine, .2, .75)
    c = mix(c, (112, 62, 32), 0.85 * pits); c = mix(c, (168, 96, 46), 0.5 * pits * step(fine, .55, .9))
    return c * (1 - dark), 0.9 * cloud * 6 + 0.35 * brushed - 1.3 * pits


def rect(h, w, inset, r):
    """Abstand zum Rand eines abgerundeten Rechtecks (innen negativ) und Strecke am Rand entlang."""
    y, x = np.mgrid[0:h, 0:w] + .5
    qx, qy = np.abs(x - w / 2) - (w / 2 - inset - r), np.abs(y - h / 2) - (h / 2 - inset - r)
    d = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
    corner = (qx > 0) & (qy > 0)
    s = np.where(corner, np.arctan2(qy, np.maximum(qx, 1e-6)) * (r + 1), np.where(qx > qy, y, x))
    return d, s


def weld(d, s, width, period=11.0):
    """Schweißraupe: übereinanderliegende Schuppen."""
    t = d / width
    body = np.sqrt(np.clip(1 - t * t, 0, 1))
    f = ((s + 5.5 * t * t + 1.2 * np.sin(s / 37)) / period) % 1
    return body, body * (7.0 + 4.2 * np.sqrt(np.clip(1 - (f * 1.02) ** 2, 0, 1)))


def dome(h, w, cx, cy, r, slot=None):
    y, x = np.mgrid[0:h, 0:w] + .5
    q = np.hypot(x - cx, y - cy)
    z = np.sqrt(np.clip(1 - (q / r) ** 2, 0, 1)) * r * (.55 if slot is None else .30)
    if slot is not None:
        across = (x - cx) * -np.sin(slot) + (y - cy) * np.cos(slot)
        z = np.minimum(z, r * .22) * 1.2
        z -= 5.5 * step(-np.abs(across), -r * .17, -r * .10) * (q < r * .93)
    return q, z


def screws(height, color, places, r, slot=True, halo=1.0):
    """Setzt Schrauben (oder Nieten) mit Rostrand und Rostfahne darunter."""
    h, w = height.shape
    y, x = np.mgrid[0:h, 0:w] + .5
    grain = noise(h, w, 1.0)
    for i, (cx, cy) in enumerate(places):
        q, z = dome(h, w, cx, cy, r, R.uniform(0, np.pi) if slot else None)
        ring = step(-q, -r * 1.75, -r * 1.02) * (.45 + .75 * grain)
        drip = step(-np.abs(x - cx - 1.5 * np.sin(y / 9)), -r * .75, 0) * step(-(y - cy), -r * R.uniform(3.2, 5.5), 0) * (y > cy) * (.2 + .9 * grain)
        color = mix(color, (104, 56, 28), np.clip(halo * (.75 * ring + .5 * drip), 0, .9))
        inside = step(-q, -r - .7, -r + .7)
        height = height * (1 - inside) + (z + 4) * inside - 2.2 * step(-np.abs(q - r * 1.08), -r * .16, 0)
        color = mix(color, (158, 163, 163), inside * .92); color = mix(color, (128, 74, 40), inside * .5 * step(grain, .55, .9))
    return height, color


def box(name, size, border, inset, r, weld_w=0, screw=None, inner=(38, 42, 43), base=(150, 156, 158), sunk=False, texture=.10, screw_r=12):
    """Bild für border-image: eine aufgeschweißte oder eingelassene Platte, innen ruhig, damit Text lesbar bleibt."""
    h = w = size
    c, z = steel(h, w, base, .15); z = z * .5
    d, s = rect(h, w, inset, r)
    ic, iz = steel(h, w, inner, .0)
    ic = mix(ic, inner, np.full((h, w), 1 - texture * 4))
    inside = step(-d, -1, 1)
    c = c * (1 - inside[..., None]) + ic * inside[..., None]
    z = z * (1 - inside) + iz * .12 * inside + (-9 if sunk else 7) * step(-d, -4 if sunk else -2, 5 if sunk else 3)
    alpha = np.ones((h, w))
    if weld_w:
        body, bead = weld(d, s, weld_w)
        near = step(-np.abs(d), -weld_w * 3.4, -weld_w)
        c = mix(c, (98, 66, 46), .62 * near * noise(h, w, 1.1)); c = mix(c, (74, 82, 96), .35 * near * noise(h, w, 1.4))
        on = step(body, .0, .28)
        c = mix(c, (150, 150, 146), on * .85); c = mix(c, (118, 72, 42), on * .55 * step(noise(h, w, .8), .5, .85))
        z = z * (1 - on) + bead * on
        alpha = step(-d, -weld_w * 2.6, -weld_w * 1.1)
    if screw:
        z, c = screws(z, c, [(a, b) for a in (screw, w - screw) for b in (screw, h - screw)], screw_r, halo=.55)
    save(name, light(z, c, .30, .42, False), alpha)


# --- Altes U-Boot -------------------------------------------------------
c, z = steel(1024, 1024, (152, 158, 160), .42)
save("wall", light(z, c, .22, .5))
c, z = steel(256, 1024, (176, 181, 182), .05)
save("key", light(z, c, .25, .4))

box("board", 420, 72, 30, 14, weld_w=11, screw=62, inner=(35, 39, 41))
box("screen", 420, 60, 40, 26, inner=(13, 20, 18), sunk=True, texture=.0, screw=20, screw_r=11)
box("plate", 460, 84, 32, 18, weld_w=12, screw=68, inner=(176, 182, 184), texture=.035, screw_r=13)
box("counter", 260, 40, 10, 10, inner=(142, 148, 150), texture=.2, screw=26, screw_r=8)
box("counter-dark", 260, 40, 12, 10, weld_w=0, inner=(35, 39, 41), texture=.0, screw=27, screw_r=7)
box("counter-ready", 260, 40, 12, 10, base=(214, 160, 26), inner=(35, 39, 41), texture=.0, screw=27, screw_r=7)

# Rahmen um die 3D-Welt, wie ein Bullauge aus Panzerglas: außen Wand, innen runde Ecken, Nieten ringsum, Schweißnaht am Glas
N, F = 960, 64
c, z = steel(N, N, (146, 152, 154), .4)
d, s = rect(N, N, F, 96)
places = [(x, y) for x in np.arange(40, N, 88) for y in (27, N - 27)] + [(x, y) for x in (27, N - 27) for y in np.arange(128, N - 100, 88)]
z, c = screws(z * .6, c, places, 11, slot=False, halo=.6)
for cx in (92, N - 92):
    for cy in (92, N - 92):
        z, c = screws(z, c, [(cx - 14 * np.sign(cx - N / 2) * -1, cy - 14 * np.sign(cy - N / 2) * -1)], 1, slot=False, halo=0)
rim = step(-np.abs(d - 9), -9, -5)
z = z + 9 * rim; c = mix(c, (70, 74, 74), .5 * step(-np.abs(d - 1.5), -3, 0))
solid = step(d, -.8, .8)
shade = .62 * np.exp(np.minimum(d, 0) / 13) + .25 * np.exp(np.minimum(np.roll(d, 10, 0), 0) / 20)
save("porthole", light(z, c, .3, .45, False) * solid[..., None], np.maximum(solid, shade))

# eine lose Schweißnaht quer über die Wand
h, w = 60, 1056
y, x = np.mgrid[0:h, 0:w] + .5
dd = y - h / 2 + 1.6 * np.sin(2 * np.pi * x / 352)
body, bead = weld(dd, x, 11)
near = step(-np.abs(dd), -29, -9); on = step(body, 0, .28)
c = np.ones((h, w, 3)) * np.array((92, 62, 44)); c = mix(c, (152, 152, 148), on * .9); c = mix(c, (120, 72, 40), on * .6 * step(noise(h, w, .8), .5, .85))
save("weld", light(bead * on, c, .35, .45), np.maximum(on, .6 * near * noise(h, w, .9)))
z, c = screws(np.zeros((72, 72)), np.ones((72, 72, 3)) * 120., [(36, 30)], 17, halo=1)
y, x = np.mgrid[0:72, 0:72] + .5
save("screw", light(z, c, .35, .45, False), np.maximum(step(-np.hypot(x - 36, y - 30), -18.5, -17), .55 * step(-np.hypot((x - 36) * 1.3, y - 36), -30, -12)))

# --- Bewuchs, der zeigt, dass das Boot lange unten liegt ----------------
h, w = 320, 1024   # Algenrand: unten dicht, nach oben in Fetzen
y = (np.mgrid[0:h, 0:w][0] + .5) / h
edge, tuft, fine = noise(h * 2, w, 1.5, 2.2, .5)[:h], noise(h * 2, w, 1.0, 2.5, .6)[:h], noise(h * 2, w, .55, 2, .7)[:h]
a = step(y + .62 * (edge - .5) + .30 * (tuft - .5), .60, .92)
c = mix(np.ones((h, w, 3)) * np.array((58, 88, 44)), (134, 156, 70), step(tuft, .35, .9)); c = mix(c, (30, 46, 34), step(fine, .55, 1) * .8)
save("algae", light(tuft * 9 + fine * 4 + a * 7, c, .08, .5, False), a * (.55 + .5 * fine))

def barnacles(name, size, spots):
    """Seepocken: kleine Kegel mit Krater und Rippen, dicht an dicht."""
    y, x = np.mgrid[0:size, 0:size] + .5
    z, c, alpha = np.zeros((size, size)), np.ones((size, size, 3)) * np.array((118, 112, 96)), np.zeros((size, size))
    for cx, cy, r in sorted(spots, key=lambda s: s[2]):
        a = np.arctan2(y - cy, x - cx); q = np.hypot(x - cx, (y - cy) * R.uniform(.95, 1.12)) / r
        q = q * (1 + .06 * np.sin(a * 6 + cx) + .025 * np.sin(a * 17 + cy)); inside = step(-q, -1, -.93)
        cone = np.where(q > .27, (np.clip(1 - q, 0, 1) / .73) ** .8, 1 - (.27 - q) / .27 * .8) * r * .62 + .07 * r * np.sin(a * 9 + cy) * step(q, .27, .5)
        shell = mix(np.ones((size, size, 3)) * np.array((238, 232, 214)) * R.uniform(.88, 1.06), (150, 146, 118), .7 * step(q, .7, 1)); shell = mix(shell, (176, 160, 138), .6 * step(np.sin(a * 9 + cy), .2, 1) * step(q, .3, .6)); shell = mix(shell, (64, 54, 48), step(-q, -.26, -.16))
        z = z * (1 - inside) + cone * inside; c = c * (1 - inside[..., None]) + shell * inside[..., None]; alpha = np.maximum(alpha, inside); alpha = np.maximum(alpha, .5 * step(-q, -1.3, -.95))
        c = np.where((alpha > 0)[..., None] & (z == 0)[..., None], (52, 58, 40), c)
    save(name, light(z, c, .12, .42, False), alpha)

def cluster(n, size):
    out = []
    for _ in range(4000):
        d = R.exponential(size * .24); a = R.uniform(0, np.pi / 2); r = np.clip(R.uniform(15, 40) * (1.2 - 1.1 * d / size), 9, 40)
        cx, cy = 14 + d * np.cos(a), 14 + d * np.sin(a)
        if cx + r < size - 2 and cy + r < size - 2 and all(np.hypot(cx - p, cy - q) > .86 * (r + s) for p, q, s in out): out.append((cx, cy, r))
        if len(out) >= n: break
    return out

barnacles("barnacles", 300, cluster(34, 300))   # wächst aus der Ecke links oben
barnacles("barnacles2", 200, cluster(12, 200))

# --- Logbuch ------------------------------------------------------------
fibre, cloud, spot = noise(1024, 1024, .75, .35, .7), noise(1024, 1024, 1.9), noise(1024, 1024, 1.15)
c = np.ones((1024, 1024, 3)) * np.array((233, 216, 176)) * (.93 + .07 * fibre + .10 * (cloud - .5))[..., None]
c = mix(c, (190, 148, 92), .34 * step(cloud, .62, 1)); c = mix(c, (150, 104, 58), .13 * step(spot, .88, 1))
save("paper", light(fibre * .9 + cloud * 2, c, .0, .35))

pts = R.uniform(0, 1024, (5200, 2))
grid = np.full((1024, 1024), 1e9); second = grid.copy()
for px, py in pts:   # Narben im Leder: Abstand zum nächsten und übernächsten Punkt, nahtlos
    xs, ys = np.arange(int(px) - 26, int(px) + 27), np.arange(int(py) - 26, int(py) + 27)
    q = np.hypot(xs[None] - px, ys[:, None] - py); ix = np.ix_(ys % 1024, xs % 1024)
    g, t = grid[ix], second[ix]
    second[ix] = np.where(q < g, g, np.minimum(t, q)); grid[ix] = np.minimum(g, q)
grain = np.clip((second - grid) / 7, 0, 1) ** .6
wear = noise(1024, 1024, 1.6)
c = np.ones((1024, 1024, 3)) * np.array((92, 45, 28)) * (.72 + .3 * grain + .35 * (wear - .5))[..., None]
c = mix(c, (150, 92, 58), .45 * step(wear, .7, 1) * grain)
save("leather", light(grain * 3.4 + wear * 5, c, .16, .55))

# Rand eines Kaffeebechers
y, x = np.mgrid[0:360, 0:360] + .5
a = np.arctan2(y - 180, x - 180); q = np.hypot(x - 180, y - 180) + 3 * np.sin(a * 3) + 2 * np.sin(a * 7 + 1)
n = noise(360, 360, 1.2)
save("coffee", np.ones((360, 360, 3)) * np.array((112, 66, 26)), (.5 * step(-np.abs(q - 142), -7, -1) + .16 * step(-np.abs(q - 134), -16, 0) + .05 * (q < 140)) * (.35 + .9 * n))

