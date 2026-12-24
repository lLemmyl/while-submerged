"""Macht aus den Aufnahmen der 3D-Modelle (drawings.mjs) Tuschezeichnungen nach web/drawings.

Nur zum Entwickeln, braucht numpy und Pillow: python packaging/drawings.py ORDNER [NAME,NAME]
Kanten kommen aus Form, Tiefe und Farbe, die Schraffur aus dem Schatten. Alles zittert ein wenig, wie von Hand.
"""
import glob
import os
import sys
import zlib
import numpy as np
from PIL import Image

SOURCE = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web", "drawings")
INK = (34, 50, 104)
WIDTH = 640


def noise(random, h, w, size):
    """Weiches Rauschen von -1 bis 1, Flecken etwa size Pixel groß."""
    small = random.standard_normal((h // size + 3, w // size + 3)).astype(np.float32)
    big = np.asarray(Image.fromarray(small).resize((w + 2 * size, h + 2 * size), Image.BICUBIC))[size:size + h, size:size + w]
    return np.clip(big / 1.6, -1, 1)


def step(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def blur(a, r):
    pad = int(r * 3) + 1
    wide = np.pad(a, pad, mode="edge").astype(np.float32)
    for axis in (0, 1):   # Gauß, erst senkrecht, dann waagerecht
        x = np.arange(-pad, pad + 1)
        k = np.exp(-x * x / (2 * r * r)); k /= k.sum()
        wide = sum(np.roll(wide, int(i), axis) * v for i, v in zip(x, k))
    return wide[pad:-pad, pad:-pad]


def shift(a, dx, dy):
    """Verschiebt jeden Punkt um dx, dy (weich dazwischen gerechnet)."""
    h, w = a.shape
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    x, y = np.clip(x + dx, 0, w - 1.01), np.clip(y + dy, 0, h - 1.01)
    i, j = y.astype(int), x.astype(int)
    v, u = y - i, x - j
    return (a[i, j] * (1 - u) + a[i, j + 1] * u) * (1 - v) + (a[i + 1, j] * (1 - u) + a[i + 1, j + 1] * u) * v


def change(a, d):
    """Wie stark sich a im Abstand d ändert (Robert-Kreuz)."""
    p = np.pad(a, ((d, d), (d, d)) + ((0, 0),) * (a.ndim - 2), mode="edge")
    n = p.shape[0]; m = p.shape[1]
    one = p[2 * d:, 2 * d:] - p[:n - 2 * d, :m - 2 * d]
    two = p[2 * d:, :m - 2 * d] - p[:n - 2 * d, 2 * d:]
    total = np.abs(one) + np.abs(two)
    return total.sum(axis=2) if a.ndim == 3 else total


def load(name, key):
    return np.asarray(Image.open(os.path.join(SOURCE, f"{name}.{key}.png")).convert("RGBA")).astype(np.float32) / 255


def draw(name):
    random = np.random.default_rng(zlib.crc32(name.encode()))
    normal, depth, light, color = (load(name, k) for k in ("normal", "depth", "light", "color"))
    solid = normal[..., 3]
    d = (np.round(depth[..., 0] * 255) + depth[..., 1]) / 256
    d = np.where(solid > 0.5, d, 1.0)
    rows, columns = np.where(solid.max(axis=1) > 0)[0], np.where(solid.max(axis=0) > 0)[0]
    gap = 46
    top, bottom, left, right = max(rows[0] - gap, 0), min(rows[-1] + gap, solid.shape[0]), max(columns[0] - gap, 0), min(columns[-1] + gap, solid.shape[1])
    cut = np.s_[top:bottom, left:right]
    solid, d, n, shade, tint = solid[cut], d[cut], normal[..., :3][cut] * solid[cut][..., None], light[..., 0][cut], color[..., :3][cut].mean(axis=2)
    h, w = solid.shape
    # Kanten: Umriss kräftig, Falten und Farbgrenzen dünner
    outline = step(change(solid, 3), 0.3, 1.0)
    fold = step(change(d, 2) - blur(change(d, 2), 9) * 0.9, 0.006, 0.02)
    crease = step(change(blur3(n, 0.8), 2), 0.42, 1.0) * solid
    border = step(change(blur(tint, 0.8), 2), 0.16, 0.4) * solid
    lines = np.maximum.reduce([outline, fold * 0.95, crease * 0.8, border * 0.62])
    wobble = noise(random, h, w, 70) * 2.6 + noise(random, h, w, 19) * 0.9, noise(random, h, w, 70) * 2.6 + noise(random, h, w, 19) * 0.9
    lines = shift(lines, *wobble)
    pressure = 0.8 + 0.2 * noise(random, h, w, 90)
    lines = step(blur(lines, 1.1), 0.24, 0.62) * pressure
    # Schraffur: je dunkler, desto dichter; die zweite Lage kreuzt
    inside = blur(solid, 1.5)
    shade = shift(blur(np.where(solid > 0.5, shade, 0.7), 5), *wobble)
    dark = np.clip(1.02 - shade * 1.05, 0, 1)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    bend = noise(random, h, w, 150) * 10 + noise(random, h, w, 34) * 1.6
    def hatch(angle, every, start, full):
        wave = (x * np.cos(angle) + y * np.sin(angle) + bend) / every
        near = np.abs(wave - np.round(wave)) * every
        wide = step(dark + noise(random, h, w, 26) * 0.07, start, full) * 2.1
        return step(wide - near, -0.9, 0.9) * step(wide, 0.25, 0.8)
    strokes = np.maximum(hatch(0.86, 12.5, 0.34, 0.8) * 0.72, hatch(-0.62, 12.5, 0.62, 1.0) * 0.66) * step(inside, 0.55, 0.95)
    # Lavierung: zart, läuft ein wenig aus
    pool = shift(blur(solid * (0.35 + dark), 7), noise(random, h, w, 60) * 9, noise(random, h, w, 60) * 9)
    wash = pool * (0.15 + 0.035 * noise(random, h, w, 40))
    ink = 1 - (1 - np.clip(lines, 0, 1) * 0.95) * (1 - strokes) * (1 - np.clip(wash, 0, 0.3))
    picture = np.zeros((h, w, 4), np.uint8)
    picture[..., :3] = INK
    picture[..., 3] = np.round(np.clip(ink, 0, 1) * 255)
    image = Image.fromarray(picture)
    scale = min(WIDTH / w, 460 / h)
    image = image.resize((round(w * scale), round(h * scale)), Image.LANCZOS)
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, f"{name}.webp")
    image.save(path, quality=60, alpha_quality=72, method=6)
    print(f"{name:10} {image.width}x{image.height} {os.path.getsize(path) // 1024} KB")


def blur3(a, r):
    return np.dstack([blur(a[..., i], r) for i in range(a.shape[2])])


wanted = sys.argv[2].split(",") if len(sys.argv) > 2 else sorted({os.path.basename(p).split(".")[0] for p in glob.glob(os.path.join(SOURCE, "*.normal.png"))})
for each in wanted:
    draw(each)
