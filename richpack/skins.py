"""Packt fotografierte Oberflächen (Poly Haven, CC0) für die Stufe „Ultra Ultra“: je Schicht Farbe, Gefälle mit Höhe, Rauheit mit Verdeckung.
py -3.11 richpack/skins.py ORDNER_MIT_FOTOS"""
import json
import os
import sys

from PIL import Image, ImageStat

SIZE = 1024
LAYERS = ["coast_sand_01", "sand_03", "shell_floor_01", "coral_mud_01", "coral_ground_02", "coral_fort_wall_02", "rock_face_03", "mossy_rock",
          "green_metal_rust", "rusty_metal_02", "rusty_metal_04", "rust_coarse_01", "leather_white", "rock_boulder_dry"]
source, target = sys.argv[1], os.path.join(os.path.dirname(__file__), "..", "web", "rich")
os.makedirs(target, exist_ok=True)


def photo(name, kind, mode):
    path = f"{source}/{name}_{kind}.jpg"
    if not os.path.exists(path):
        return Image.new(mode, (SIZE, SIZE), 255 if mode == "L" else (255,) * 3)
    image = Image.open(path)
    if image.mode.startswith("I"):   # 16 Bit
        image = image.point(lambda v: v / 256)
    return image.convert(mode).resize((SIZE, SIZE), Image.LANCZOS).transpose(Image.FLIP_TOP_BOTTOM)


index = []
for i, name in enumerate(LAYERS):
    color, slope = photo(name, "Diffuse", "RGB"), photo(name, "nor_gl", "RGB")
    height, rough, shade = (photo(name, kind, "L") for kind in ("Displacement", "Rough", "AO"))
    low, high = ImageStat.Stat(height).mean[0], ImageStat.Stat(height).stddev[0] or 1
    height = height.point(lambda v: 128 + (v - low) / high * 42)   # überall gleich stark, die Mitte liegt bei der Hälfte
    r, g, _ = slope.split()
    color.save(f"{target}/{i}-color.webp", quality=88, method=6)
    Image.merge("RGB", (r, g, height)).save(f"{target}/{i}-slope.webp", quality=92, method=6)
    Image.merge("RGB", (rough, shade, shade)).save(f"{target}/{i}-rough.webp", quality=82, method=6)
    linear = [(v / 255) ** 2.2 for v in ImageStat.Stat(color).mean]
    index.append({"name": name, "mean": [round(v, 4) for v in linear], "rough": round(ImageStat.Stat(rough).mean[0] / 255, 3)})
    print(i, name, index[-1]["mean"], index[-1]["rough"], flush=True)
with open(f"{target}/skins.json", "w", encoding="utf-8") as f:
    json.dump({"size": SIZE, "layers": index}, f, separators=(",", ":"))
