"""Himmelsfotos (Poly Haven, CC0) für die Szenen über Wasser packen. Helligkeiten bis 40 stecken als c/(c+1) mit Gamma 2.2 in 8 Bit.
blender -b --factory-startup -P sky.py -- QUELLE ZWISCHEN, danach packt Pillow die PNG mit Güte 93 als WebP nach web/rich. QUELLE: k16.hdr (kloppenheim_06, 16k), s8.hdr (mud_road, 8k)"""
import sys, numpy as np, OpenImageIO as o
src, out = sys.argv[sys.argv.index('--') + 1:][:2]

def rows(path, top, bottom):
    """Zeilen zwischen zwei Höhen in Grad, dazu die Spaltenzahl"""
    i = o.ImageInput.open(path); s = i.spec(); a, b = int(round((90 - top) / 180 * s.height)), int(round((90 - bottom) / 180 * s.height))
    c = i.read_scanlines(a, b, 0, 0, 3, 'float'); i.close(); return c.reshape(b - a, s.width, 3)
def shrink(c, k): h, w = c.shape[0] // k * k, c.shape[1] // k * k; return c[:h, :w].reshape(h // k, k, w // k, k, 3).mean((1, 3))
def save(c, name, quality):
    e = (np.clip(c, 0, 40) / (np.clip(c, 0, 40) + 1)) ** (1 / 2.2); e = np.clip(e * 255 + np.random.default_rng(1).random(e.shape[:2])[..., None] - 0.5 + 0.5, 0, 255).astype(np.uint8)
    b = o.ImageBuf(o.ImageSpec(e.shape[1], e.shape[0], 3, 'uint8')); b.set_pixels(o.ROI(0, e.shape[1], 0, e.shape[0]), e); print(name, e.shape, b.write(f'{out}/{name}.png'))
which = sys.argv[-1]
dawn = rows(f'{src}/k16.hdr', 90, 0); lum = dawn.mean(2); y, x = np.unravel_index(np.argmax(shrink(dawn, 16).mean(2)), (256, 1024)); print('Sonne: Hoehe', 90 - (y + .5) / 256 * 90, 'Spalte', (x + .5) / 1024)
sun = (x + .5) / 1024
save(shrink(dawn, 4), 'sky-dawn', 90)
w = dawn.shape[1]; half = int(w * 56 / 360); mid = int(sun * w); low = dawn[-int(8192 * 40 / 180):]
save(np.take(low, range(mid - half, mid + half), axis=1, mode='wrap'), 'sky-dawn-near', 86)
save(shrink(rows(f'{src}/s8.hdr', 90, 0), 2), 'sky-storm', 90)
