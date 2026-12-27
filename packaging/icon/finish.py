"""Macht aus den Bildern von scene.py das Icon: python finish.py GROSS.png KLEIN.png ORDNER

GROSS: 1024 Pixel mit 80 Proben, KLEIN: 384 Pixel mit 48 Proben und dem Zusatz "klein".
Bis 60 Pixel nimmt es statt des Bildes die einfache Zeichnung aus small.py, denn dort geht jede Einzelheit unter."""
import sys
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter
from small import draw
L = Image.LANCZOS


def tile(path, size, rim):
    """Leuchten, Farbe, abgerundete Kachel und gläserner Rand."""
    im = Image.open(path).convert("RGB").resize((size, size), L)
    bright = im.point(lambda v: max(0, v - 205) * 5)
    for radius, power in ((.008, .34), (.03, .26)):
        im = ImageChops.screen(im, bright.filter(ImageFilter.GaussianBlur(size * radius)).point(lambda v: int(v * power)))
    im = ImageEnhance.Color(im).enhance(1.22)
    im = im.point([int(255 * (x * .72 + (x * x * (3 - 2 * x)) * .28)) for x in (i / 255 for i in range(256))] * 3)
    k = 4

    def shape(inset, radius=.225):
        m = Image.new("L", (size * k,) * 2, 0)
        d = inset * size * k
        ImageDraw.Draw(m).rounded_rectangle((d, d, size * k - 1 - d, size * k - 1 - d), (radius * size * k) - d, fill=255)
        return m.resize((size, size), L)
    outer, inner = shape(0), shape(rim)
    # dunkler Innenrand: Die Szene liegt sichtbar tiefer als der Rahmen
    shade = ImageChops.invert(inner.filter(ImageFilter.GaussianBlur(size * .035))).point(lambda v: min(255, int(v * 1.15)))
    im = Image.composite(Image.new("RGB", im.size, (0, 14, 24)), im, shade.point(lambda v: int(v * .8)))
    # Rahmen: oben hell, unten dunkel, mit zwei Glanzkanten
    ramp = Image.new("RGB", (1, 256))
    stops = ((0, (205, 255, 250)), (40, (70, 190, 200)), (130, (14, 84, 108)), (215, (6, 40, 58)), (255, (40, 150, 165)))
    for y in range(256):
        (a, ca), (b, cb) = next((p, q) for p, q in zip(stops, stops[1:]) if p[0] <= y <= q[0])
        ramp.putpixel((0, y), tuple(int(u + (v - u) * (y - a) / (b - a)) for u, v in zip(ca, cb)))
    frame = ramp.resize((size, size), Image.BICUBIC)
    im = Image.composite(im, frame, inner)
    for a, b, power in ((0, .0035, .75), (rim - .004, rim, .5)):
        line = ImageChops.subtract(shape(max(0, a)), shape(b))
        top = Image.linear_gradient("L").resize((size, size)).point(lambda v: int((255 - v) * power))
        im = Image.composite(Image.new("RGB", im.size, (235, 255, 252)), im, ImageChops.multiply(line, top))
    out = im.convert("RGBA")
    out.putalpha(outer)
    return out


if __name__ == "__main__":
    big, small, target = sys.argv[1:4]
    large = tile(big, 1024, .022)
    near = tile(small, 512, .03)
    large.resize((512, 512), L).save(target + "/icon.png", optimize=True)
    sizes = [16, 20, 24, 28, 30, 32, 36, 40, 48, 60, 64, 96, 128, 256]   # Titelzeile und Taskleiste bei 100 bis 250 %
    pics = []
    for n in sizes:
        p = draw(n) if n <= 60 else (near if n <= 96 else large).resize((n, n), L)
        pics.append(p if n <= 60 else p.filter(ImageFilter.UnsharpMask(.6, 70, 0)) if n <= 64 else p)
    pics[-1].save(target + "/icon.ico", sizes=[(n, n) for n in sizes], append_images=pics[:-1])
    sheet = Image.new("RGB", (1640, 1060), (32, 36, 42))
    sheet.paste(large, (18, 18), large)
    x = 1060
    for p in reversed(pics[:-1]):
        sheet.paste(p, (x, 40), p)
        x += p.width + 16
    for i, n in enumerate((24, 32, 48)):
        p = pics[sizes.index(n)]
        p = p.resize((n * 5, n * 5), 0)
        sheet.paste(p, (1060 + (0, 130, 300)[i], 200), p)
    sheet.save(target + "/sheet.png")
