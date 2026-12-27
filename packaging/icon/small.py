"""Zeichnet das kleine Symbol für Taskleiste und Titelzeile: wenige Farben, kräftige Kanten, volle Fläche.
Jede Größe hat ihr eigenes Raster, damit Kanten auf ganzen Pixeln liegen. Aufruf über finish.py."""
from PIL import Image, ImageDraw, ImageFilter

FINE = 16   # so viel feiner wird gezeichnet
INK, GOLD, SHINE, BELLY, RED, GLASS, GLINT, STEEL = "#06222c", "#ffbf1f", "#ffe27a", "#e8890c", "#f0532d", "#35dccb", "#d9fffa", "#dfe9ea"
TOP, DEEP = (24, 150, 170), (6, 58, 80)


def draw(size, sea=True):
    """Ein quadratisches Bild mit size Pixeln. Maße in Teilen von 16, gerundet auf ganze Pixel."""
    big = size * FINE
    p = lambda v: round(v * size / 16) * FINE               # auf ein ganzes Pixel
    f = lambda v: v * big / 16                              # dazwischen
    line = max(1, round(size / 20)) * FINE                  # Stärke der dunklen Kante
    image = Image.new("RGBA", (big, big))
    if sea:
        water = Image.new("RGBA", (1, big))
        for y in range(big):
            k = y / big
            water.putpixel((0, y), tuple(round(a + (b - a) * k) for a, b in zip(TOP, DEEP)) + (255,))
        mask = Image.new("L", (big, big))
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, big - 1, big - 1), f(3.2), fill=255)
        image.paste(water.resize((big, big)), mask=mask)
    d = ImageDraw.Draw(image)

    def shape(kind, box, fill, *rest):
        """Erst dunkel und rundum größer, dann farbig: So bekommt jede Form ihre Kante."""
        x0, y0, x1, y1 = box
        out = (x0 - line, y0 - line, x1 + line - 1, y1 + line - 1)
        inner = (x0, y0, x1 - 1, y1 - 1)
        if kind == "round":
            d.rounded_rectangle(out, rest[0] + line, fill=INK)
            later.append(lambda: d.rounded_rectangle(inner, rest[0], fill=fill))
        else:
            d.ellipse(out, fill=INK)
            later.append(lambda: d.ellipse(inner, fill=fill))

    later = []
    left, right, up, down = p(2.4), p(14), p(6.4), p(13.4)
    shape("round", (p(1.1), p(6.4), p(3.1), p(13.4)), RED, f(.6))                 # Schraube hinten
    pipe = max(1, round(size / 18)) * FINE
    shape("round", (p(6.4), p(1.4), p(6.4) + pipe, p(4)), STEEL, 0)                   # Sehrohr
    shape("round", (p(6.4), p(1.4), p(6.4) + round(pipe * 2.4 / FINE) * FINE, p(1.4) + pipe), STEEL, 0)
    shape("round", (p(4.4), p(4), p(9), p(8)), GOLD, f(.9))                      # Turm
    shape("round", (left, up, right, down), GOLD, (down - up) // 2)                # Rumpf
    for step in later:
        step()
    # Unten im Schatten, oben ein Glanz
    hull = Image.new("L", (big, big))
    ImageDraw.Draw(hull).rounded_rectangle((left, up, right - 1, down - 1), (down - up) // 2, fill=255)
    low = Image.new("L", (big, big))
    ImageDraw.Draw(low).rectangle((0, p(11.4), big, big), fill=255)
    image.paste(Image.new("RGBA", (big, big), BELLY), mask=Image.composite(hull, Image.new("L", (big, big)), low))
    d = ImageDraw.Draw(image)
    if size >= 24:
        d.rounded_rectangle((p(4.6), up + line, p(8.4), up + 2 * line - 1), line // 2, fill=SHINE)
    # Die große Kuppel vorn ist das Erkennungszeichen
    r, x, y = p(3), p(11.2), (up + down) // 2
    if size >= 28:   # der helle Metallring um das Glas
        out = r + 2 * line
        d.ellipse((x - out, y - out, x + out - 1, y + out - 1), fill=INK)
        d.ellipse((x - out + line, y - out + line, x + out - line - 1, y + out - line - 1), fill=STEEL)
        r -= line // 2
    d.ellipse((x - r - line, y - r - line, x + r + line - 1, y + r + line - 1), fill=INK)
    d.ellipse((x - r, y - r, x + r - 1, y + r - 1), fill=GLASS)
    if size >= 36:   # Sonar wie auf dem großen Bild
        for k in (.66, .3):
            d.ellipse((x - r * k, y - r * k, x + r * k, y + r * k), outline=GLINT, width=max(1, line // 2))
        d.line((x, y, x + r * .62, y - r * .62), fill=GLINT, width=line // 2)
    elif size >= 20:
        d.ellipse((x - r * .62, y - r * .66, x - r * .05, y - r * .1), fill=GLINT)
    if size >= 32:   # Bullauge im Rumpf
        r, x = p(1.1), p(5.6)
        d.ellipse((x - r - line, y - r - line, x + r + line - 1, y + r + line - 1), fill=INK)
        d.ellipse((x - r, y - r, x + r - 1, y + r - 1), fill="#fff0c0")
    return image.resize((size, size), Image.BOX)
