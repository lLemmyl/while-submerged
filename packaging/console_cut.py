"""Macht aus den Bauteilen von console.py die Bilder in web/surfaces: Kanten kachelbar, alles klein als WebP.

Nur zum Entwickeln, braucht numpy und Pillow: python packaging/console_cut.py ORDNER [ZIEL]
Fehlt ein Teil im Ordner, bleibt es weg: So hat web/surfaces/small nur, was im kleinen Boot anders aussieht.
Mit „dial“ als zweitem Wort zeichnet es vorher das Zifferblatt: python packaging/console_cut.py ORDNER dial (kleines Boot: dial-small)
"""
import math
import os
import sys
import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "..", "web", "surfaces")


def dial_small():
    """Anzeige im kleinen Boot: ein Bogen aus Leuchtstrichen, der unterste Teil rot"""
    s = 1024
    im = Image.new("RGB", (s, s), (8, 7, 6))
    d, c = ImageDraw.Draw(im), s / 2
    at = lambda deg, r: (c + math.sin(math.radians(deg)) * c * r, c - math.cos(math.radians(deg)) * c * r)
    for k in range(31):
        deg = -120 + 240 * k / 30
        d.line([at(deg, .93), at(deg, .76 if k % 6 else .68)], fill=(214, 58, 30) if k < 6 else (255, 160, 60), width=26)
    im.save(f"{SRC}/dial.png")


def dial():
    """Zifferblatt der Stromanzeige, ohne Schrift: Die Zahlen und das Wort setzt das Spiel darauf, in jeder Sprache"""
    s, ink = 1024, (232, 228, 212)
    im = Image.new("RGB", (s, s), (14, 15, 15))
    d, c = ImageDraw.Draw(im), s / 2
    at = lambda deg, r: (c + math.sin(math.radians(deg)) * c * r, c - math.cos(math.radians(deg)) * c * r)
    for k in range(51):
        deg = -120 + 240 * k / 50
        big = k % 10 == 0
        d.line([at(deg, .90), at(deg, .74 if big else .81 if k % 5 == 0 else .85)], fill=ink, width=12 if big else 7 if k % 5 == 0 else 4)
    box = lambda r: [c - c * r, c - c * r, c + c * r, c + c * r]
    d.arc(box(.90), 150, 390, fill=ink, width=5)
    d.arc(box(.965), 150, 198, fill=(196, 52, 34), width=20)
    d.arc(box(.965), 342, 390, fill=(70, 160, 96), width=20)
    im.save(f"{SRC}/dial.png")


def there(*names):
    return [name for name in names if os.path.exists(f"{SRC}/{name}.png")]


def load(name):
    return np.asarray(Image.open(f"{SRC}/{name}.png").convert("RGBA")).astype(float)


def soft(a, edge):
    """Der Schatten läuft am Bildrand aus, statt abgeschnitten zu sein"""
    h, w = a.shape[:2]
    y, x = np.minimum(np.arange(h), np.arange(h)[::-1])[:, None], np.minimum(np.arange(w), np.arange(w)[::-1])[None]
    t = np.clip(np.minimum(x, y) / edge, 0, 1)
    a = a.copy()
    a[..., 3] *= t * t * (3 - 2 * t)
    return a


def save(name, a, quality=86, solid=False):
    image = Image.fromarray(np.clip(a + .5, 0, 255).astype("uint8"), "RGBA")
    (image.convert("RGB") if solid else image).save(f"{OUT}/{name}.webp", quality=quality, alpha_quality=92, method=6)


def loop(a, start, stop, fade):
    """Das Stück von start bis stop (waagerecht) passt danach hinten an sich selbst: Sein Ende läuft in das über, was vor seinem Anfang liegt."""
    t = np.linspace(0, 1, fade)[None, :, None]
    t = t * t * (3 - 2 * t)
    a[:, stop - fade:stop] = a[:, stop - fade:stop] * (1 - t) + a[:, start - fade:start] * t
    return a


def turned(a):
    return a.transpose(1, 0, 2)


def frame(name, slice_, fade=16, quality=86, shade=True):
    """Rahmen mit neun Feldern: oben und unten, links und rechts wiederholt sich die Mitte. shade: Sein Schatten läuft außen und innen aus"""
    a = load(name)
    n, s = a.shape[0], slice_ * 2
    band = loop(a.copy(), s, n - s, fade)
    a[:s], a[-s:] = band[:s], band[-s:]
    band = turned(loop(turned(a.copy()), s, n - s, fade))
    a[:, :s], a[:, -s:] = band[:, :s], band[:, -s:]
    if shade:
        a, i = soft(a, 12), np.minimum(np.arange(n), np.arange(n)[::-1])
        t = np.clip((s - np.minimum(i[:, None], i[None])) / (s * .3), 0, 1)
        a[..., 3] *= t * t * (3 - 2 * t)
    save(name, a, quality)


def tile(name, size, quality=80):
    a = load(name)
    extra = a.shape[0] - size
    a = np.roll(loop(a, extra, extra + size, extra), 0, 1)[:, extra:]
    a = turned(loop(turned(a), extra, extra + size, extra))[extra:]
    save(name, a, quality, True)


if OUT in ("dial", "dial-small"):
    dial() if OUT == "dial" else dial_small()
    sys.exit()
if SRC.rstrip("/\\").endswith("goods"):   # die Teile in der Werkstatt, siehe goods.py: ein Bild und dazu der Umriss, den man sieht, solange es noch fehlt
    OUT = os.path.join(HERE, "..", "web", "surfaces", "goods")
    os.makedirs(OUT, exist_ok=True)
    for name in sorted(f[:-4] for f in os.listdir(SRC) if f.endswith(".png")):
        a = soft(load(name), 22)
        save(name, a, 84)
        shape = np.zeros_like(a)
        shape[..., 3] = 255 * np.clip((a[..., 3] / 255 - .84) / .12, 0, 1)
        Image.fromarray(shape.astype("uint8"), "RGBA").resize((a.shape[1] // 2, a.shape[0] // 2), 3).save(f"{OUT}/{name}-outline.webp", quality=60, alpha_quality=70, method=6)
    sys.exit()
os.makedirs(OUT, exist_ok=True)
for name in there("wall", "note"):
    tile(name, 1024)
for name in there("tape-a", "tape-b"):
    save(name, soft(load(name), 6), 90)
for name in there("porthole"):
    frame(name, 150, shade=False)
for name in there("screen"):
    frame(name, 60)
for name in there("card"):
    frame(name, 40)
for name in there("sheet"):
    frame(name, 75)
for name in there("key", "key-down", "go", "go-down", "halt", "halt-down", "step", "step-down", "help", "help-down", "slot", "niche", "lip"):
    save(name, soft(load(name), 5), 88)
for name in there("mosaic"):
    save(name, load("mosaic"), 84, True)
for name in there("module", "cover"):
    save(name, soft(load(name), 11))
for name in there("label", "label-white"):
    save(name, soft(load(name), 5), 90)
for name in there("bulb", "bulb-green", "bulb-amber", "tap", "tap-on"):
    a = Image.fromarray(np.clip((soft(load(name), 30) if "bulb" in name else load(name)) + .5, 0, 255).astype("uint8"), "RGBA")
    save(name, np.asarray(a.resize((a.width // 2, a.height // 2), 3)).astype(float), 92)
for name in there("counter"):
    save(name, soft(load("counter"), 11))
for name in there("flap"):
    save(name, load("flap"), 90, True)
for name in there("gauge", "needle", "lamp", "lamp-on", "valve", "bend", "lever-off", "lever-on", "knob"):
    save(name, load(name) if name == "bend" else soft(load(name), 26 if name in ("valve", "lamp", "lamp-on", "gauge") else 8), 88)
for name in there("pipes"):
    save(name, loop(load("pipes"), 200, 1000, 60)[:, 200:1000])
for name in there("riser"):
    save(name, turned(loop(turned(load("riser")), 200, 1000, 60))[200:1000])
