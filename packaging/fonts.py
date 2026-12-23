"""Nimmt den Barlow-Schriften in web/vendor/fonts/ die Anpassung ans Pixelraster ("Hinting"): python packaging/fonts.py

Sie rückt bei zwei Größen (19 Pixel halbfett, 13 Pixel normal) den i-Punkt direkt an den Strich, dann steht da „Schelnwerfer“.
Nur nötig, wenn die Schriften neu geholt werden. Braucht fonttools und brotli.
"""
import glob
import os

from fontTools.ttLib import TTFont, newTable

FONTS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "vendor", "fonts")

for path in glob.glob(os.path.join(FONTS, "barlow-*.woff2")):
    font = TTFont(path)
    for table in ("fpgm", "prep", "cvt "):
        if table in font:
            del font[table]
    glyphs = font["glyf"]
    for name in glyphs.keys():
        glyphs[name].expand(glyphs)
        glyphs[name].removeHinting()
    font["gasp"] = newTable("gasp")
    font["gasp"].version, font["gasp"].gaspRange = 1, {0xFFFF: 0x000A}   # in jeder Größe geglättet, ohne Raster
    font.flavor = "woff2"
    font.save(path)
    print(os.path.basename(path), os.path.getsize(path))
