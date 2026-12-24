"""Nimmt den Barlow-Schriften in web/vendor/fonts/ die Anpassung ans Pixelraster ("Hinting"): python packaging/fonts.py

Sie rückt bei zwei Größen (19 Pixel halbfett, 13 Pixel normal) den i-Punkt direkt an den Strich, dann steht da „Schelnwerfer“.
Aus OpenDyslexic macht es „Submerged Readable“: Mit Hinting sieht dort auf normalen Bildschirmen „Hilfe“ wie „Wilfe“ aus, und die
Paarabstände reißen Lücken („K nollen“). Das deutsche Anführungszeichen unten ist dort nur ein Komma, hier hat es wieder zwei Striche. Die Lizenz (OFL) erlaubt Änderungen nur unter anderem Namen.
Nur nötig, wenn die Schriften neu geholt werden. Braucht fonttools und brotli.
"""
import glob
import os

from fontTools import subset
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.pens.transformPen import TransformPen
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


def lower_quotes(font):
    """Das Zeichen „ entsteht aus dem oberen ”, nach unten gerückt bis auf die Höhe des Kommas."""
    names, glyphs, widths = font.getBestCmap(), font.getGlyphSet(), font["hmtx"]
    low, high = names[0x201E], names[0x201D]
    top = font["CFF "].cff.topDictIndex[0]
    private = top.CharStrings[low].private
    pen = T2CharStringPen(widths[high][0] - private.nominalWidthX, glyphs)   # die Breite steht dort als Unterschied zur üblichen
    glyphs[high].draw(TransformPen(pen, (1, 0, 0, 1, 0, -588)))
    top.CharStrings[low] = pen.getCharString(private=private, globalSubrs=font["CFF "].cff.GlobalSubrs)
    widths[low] = widths[high]


for path in glob.glob(os.path.join(FONTS, "opendyslexic-*.woff2")):
    font = TTFont(path)
    options = subset.Options(hinting=False, layout_features=["mark", "mkmk"], name_IDs=["*"], notdef_outline=True, glyph_names=False)
    chosen = subset.Subsetter(options)
    chosen.populate(unicodes=font.getBestCmap())
    chosen.subset(font)
    for entry in font["name"].names:
        if entry.nameID in (1, 3, 4, 6, 16):
            entry.string = "SubmergedReadable" if entry.nameID in (3, 6) else "Submerged Readable"
    top = font["CFF "].cff
    top.fontNames = ["SubmergedReadable"]
    for key in ("FullName", "FamilyName"):
        if key in top.topDictIndex[0].rawDict:
            setattr(top.topDictIndex[0], key, "Submerged Readable")
    lower_quotes(font)
    font.flavor = "woff2"
    new = path.replace("opendyslexic", "submerged-readable")
    font.save(new)
    os.remove(path)
    print(os.path.basename(new), os.path.getsize(new))
