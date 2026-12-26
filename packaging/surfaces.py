"""Rechnet die weichen Oberflächen nach web/surfaces: Papier, Leder, Kaffeerand und das Licht vom Wasser. Stahl, Tasten und Anzeigen kommen aus console.py.

Nur zum Entwickeln, braucht numpy und Pillow: python packaging/surfaces.py
Jedes Bild ist aus Höhen gerechnet, daraus kommen Licht und Schatten. Alles in doppelter Auflösung.
"""
import os
import sys
import zlib
import numpy as np
from PIL import Image

R = np.random.default_rng(7)
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web", "surfaces")
os.makedirs(OUT, exist_ok=True)


def seed(name):
    """Jedes Bild hat seinen eigenen Zufall: Wer eins ändert, ändert die anderen nicht mit."""
    global R
    R = np.random.default_rng(zlib.crc32(name.encode()))


def noise(h, w, power=1.6, sx=1.0, sy=1.0, even=False):
    """Nahtlos kachelbares Rauschen von 0 bis 1. sx, sy < 1 zieht es in diese Richtung lang. even: Flecken bleiben auch in schmalen Bildern rund."""
    fy, fx = np.fft.fftfreq(h)[:, None] * (1024 if even else h) * sy, np.fft.fftfreq(w)[None] * (1024 if even else w) * sx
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


def save(name, rgb, alpha=None, quality=84):
    a = np.full(rgb.shape[:2], 255.0) if alpha is None else np.clip(alpha, 0, 1) * 255
    image = Image.fromarray(np.dstack([rgb, a]).astype("uint8"), "RGBA")
    (image.convert("RGB") if alpha is None else image).save(f"{OUT}/{name}.webp", quality=quality, alpha_quality=90, method=6)


# --- Licht vom Wasser, wandert über die Wand ----------------------------
h = w = 512
v, u = np.mgrid[0:h, 0:w] / h * 2 * np.pi - 250.0
i, j, total = u.copy(), v.copy(), np.ones((h, w))
for n in range(5):
    t = 3.7 * (1 - 3.5 / (n + 1))
    i, j = u + np.cos(t - i) + np.sin(t + j), v + np.sin(t - j) + np.cos(t + i)
    total += 1 / np.hypot(u / (np.sin(i + t) / .005), v / (np.cos(j + t) / .005))
bright = np.clip(np.abs(1.17 - (total / 5) ** 1.4) ** 8, 0, 1)
save("caustics", np.ones((h, w, 3)) * np.array((226, 255, 246)), bright, 70)

# --- Logbuch ------------------------------------------------------------
# Fasern und Flecken getrennt: Die Fasern wiederholen sich unbemerkt, die Flecken liegen als ein großes Bild darüber
seed("paper")
fibre, cloud = noise(1024, 1024, .75, .35, .7), noise(1024, 1024, 1.0)
c = np.ones((1024, 1024, 3)) * np.array((235, 219, 181)) * (.94 + .06 * fibre + .03 * (cloud - .5))[..., None]
save("paper", light(fibre * .9, c, .0, .35))
seed("stains")
cloud, low = noise(900, 900, 1.9), noise(900, 900, 2.2)
c = np.ones((900, 900, 3)) * np.array((178, 130, 72))
save("stains", c, .26 * step(cloud, .58, 1) + .12 * step(low, .55, 1), quality=70)

seed("leather")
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
seed("coffee")
y, x = np.mgrid[0:360, 0:360] + .5
a = np.arctan2(y - 180, x - 180); q = np.hypot(x - 180, y - 180) + 3 * np.sin(a * 3) + 2 * np.sin(a * 7 + 1)
n = noise(360, 360, 1.2)
save("coffee", np.ones((360, 360, 3)) * np.array((112, 66, 26)), (.5 * step(-np.abs(q - 142), -7, -1) + .16 * step(-np.abs(q - 134), -16, 0) + .05 * (q < 140)) * (.35 + .9 * n))

