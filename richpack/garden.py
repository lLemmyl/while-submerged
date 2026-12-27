"""Der Garten unter der Kuppel: echte, abfotografierte Pflanzen von Poly Haven (CC0). Zweimal aufrufen:
blender -b --factory-startup -P richpack/garden.py -- QUELLE ZWISCHEN     liest die Pflanzen und legt Ecken, Richtungen und Bildplätze ab
py -3.11 richpack/garden.py QUELLE ZWISCHEN                               packt garden.json, garden.bin und garden.webp"""
import json
import os
import sys

import numpy as np

SHEETS = ["pachira_aquatica_01:leaves", "pachira_aquatica_01:bark", "fern_02", "calathea_orbifolia_01", "anthurium_botany_01", "nettle_plant", "periwinkle_plant", "shrub_sorrel_01", "flower_gazania", "flower_ursinia", "dandelion_01"]
# Name im Spiel: Teile (Anfang des Namens), Höhe im Garten
PLANTS = {
    "tree": (["pachira_aquatica_01_bark_d", "pachira_aquatica_01_leaves_d"], 1.02), "tree2": (["pachira_aquatica_01_bark_c", "pachira_aquatica_01_leaves_c"], 0.95),
    "salad1": (["fern_02_a"], 0.17), "salad2": (["fern_02_b"], 0.19), "salad3": (["fern_02_d"], 0.15),
    "fern1": (["calathea_orbifolia_01_a"], 0.42), "fern2": (["calathea_orbifolia_01_b"], 0.36), "fern3": (["anthurium_botany_04_d"], 0.36), "fern4": (["anthurium_botany_01_c"], 0.40),
    "tomato1": (["nettle_plant_tall_a"], 0.56), "tomato2": (["nettle_plant_tall_b"], 0.50), "tomato3": (["nettle_plant_medium_a"], 0.40),
    "pink1": (["periwinkle_plant_02"], 0.44), "pink2": (["periwinkle_plant_03"], 0.38), "pink3": (["periwinkle_plant_04"], 0.32),
    "purple1": (["shrub_sorrel_01_d"], 0.25), "purple2": (["shrub_sorrel_01_e"], 0.24), "purple3": (["shrub_sorrel_01_a"], 0.26),
    "orange1": (["flower_ursinia_a"], 0.24), "orange2": (["flower_gazania_h"], 0.34), "orange3": (["flower_ursinia_b"], 0.24),
    "low1": (["dandelion_01_c"], 0.18), "low2": (["dandelion_01_e"], 0.08),
}

if "bpy" in sys.modules or sys.argv[0].endswith("blender.exe"):
    import bpy
    source, target = sys.argv[sys.argv.index("--") + 1:][:2]
    os.makedirs(target, exist_ok=True)
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for name in sorted({s.split(":")[0] for s in SHEETS}): bpy.ops.import_scene.gltf(filepath=f"{source}/{name}/{name}.gltf")
    bpy.context.view_layer.update()
    for plant, (pieces, tall) in PLANTS.items():
        P, N, U, F, L, n = [], [], [], [], [], 0
        for piece in pieces:
            o = next(o for o in bpy.data.objects if o.type == "MESH" and o.name.startswith(piece)); m = o.data; m.calc_loop_triangles()
            sheet = next(i for i, s in enumerate(SHEETS) if m.materials[0].name.startswith(s.replace(":", "_")))
            v = np.empty(len(m.vertices) * 3); m.vertices.foreach_get("co", v); v = v.reshape(-1, 3); w = np.array(o.matrix_world); v = v @ w[:3, :3].T
            vi = np.empty(len(m.loops), int); m.loops.foreach_get("vertex_index", vi); nn = np.empty(len(m.loops) * 3, "f4"); m.corner_normals.foreach_get("vector", nn); nn = nn.reshape(-1, 3) @ w[:3, :3].T; nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9
            uv = np.empty(len(m.loops) * 2, "f4"); m.uv_layers[0].data.foreach_get("uv", uv); uv = uv.reshape(-1, 2); t = np.empty(len(m.loop_triangles) * 3, int); m.loop_triangles.foreach_get("loops", t)
            rows = np.round(np.hstack([v[vi], nn * 0.02, uv]), 5); _, first, back = np.unique(rows, axis=0, return_index=True, return_inverse=True); back = back.reshape(-1)
            P.append(v[vi][first]); N.append(nn[first]); U.append(uv[first]); F.append(back[t] + n); L.append(np.full(len(first), sheet)); n += len(first)
        p, q = np.concatenate(P), np.concatenate(N); low, high = p.min(0), p.max(0); foot = p[p[:, 2] < low[2] + 0.06 * (high[2] - low[2])].mean(0)
        k = tall / (high[2] - low[2]); p = (p - [foot[0], foot[1], low[2]]) * k; turn = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)
        np.savez(f"{target}/{plant}.npz", p=turn(p).astype("f4"), n=turn(q).astype("f4"), u=np.concatenate(U).astype("f4"), f=np.concatenate(F).astype("u4"), l=np.concatenate(L).astype("u1"))
        print("PFLANZE", plant, len(p), len(np.concatenate(F)) // 3, [round(float(v), 2) for v in (high - low) * k], [round(float(v), 2) for v in (np.concatenate(U).min(), np.concatenate(U).max())])
    sys.exit()

from PIL import Image  # noqa: E402


def blur(x, r):
    for axis in (0, 1):
        c = np.cumsum(np.pad(x.astype("f8"), [(r + 1, r) if a == axis else (0, 0) for a in (0, 1)], mode="edge"), axis); n = x.shape[axis]
        x = (np.take(c, range(2 * r + 1, 2 * r + 1 + n), axis) - np.take(c, range(n), axis)) / (2 * r + 1)
    return x.astype("f4")


source, middle = sys.argv[1:3]
target = os.path.join(os.path.dirname(__file__), "..", "web", "rich")
index, blob = {}, bytearray()


def add(data):
    while len(blob) % 4: blob.append(0)
    start = len(blob); blob.extend(data.tobytes()); return start


for name in PLANTS:
    m = np.load(f"{middle}/{name}.npz"); p, low = m["p"], m["p"].min(0); size = m["p"].max(0) - low; u, from_ = m["u"], m["u"].min(0); span = np.maximum(m["u"].max(0) - from_, 1e-6)
    index[name] = {"n": len(p), "i": int(m["f"].size), "low": [round(float(v), 5) for v in low], "size": [round(float(v), 5) for v in size], "from": [round(float(v), 5) for v in from_], "span": [round(float(v), 5) for v in span],
        "p": add(np.round((p - low) / np.maximum(size, 1e-9) * 65535).astype("<u2")), "u": add(np.round((u - from_) / span * 65535).astype("<u2")), "normal": add(np.round(m["n"] * 127).astype("i1")), "l": add(m["l"]), "f": add(m["f"].astype("<u4"))}
sheets = []
for sheet in SHEETS:
    name, _, part = sheet.partition(":"); part = part and part + "_"; color = Image.open(f"{source}/{name}/textures/{name}_{part}diff_1k.jpg").convert("RGB"); mask = f"{source}/{name}/{part}alpha.png"
    if os.path.exists(mask):
        a = Image.open(mask); a = np.asarray(a.convert("L") if a.mode != "I;16" else Image.fromarray((np.asarray(a) >> 8).astype("u1")))
        a = np.asarray(Image.fromarray(a).resize(color.size)).astype("f4") / 255; c = np.asarray(color).astype("f4"); solid = (a > 0.6).astype("f4"); out, know = c * solid[..., None], solid.copy()
        # Farbe über den Rand hinaus ziehen, sonst säumt Schwarz jedes Blatt
        full, seen = out.copy(), solid.copy()
        for r in (2, 4, 8, 16, 32, 64):
            w = blur(know, r); near = np.stack([blur(out[..., k], r) for k in range(3)], -1) / np.maximum(w, 1e-4)[..., None]; new = (seen < 0.5) & (w > 1e-3); full[new] = near[new]; seen[new] = 1
        full[seen < 0.5] = c[solid > 0.5].mean(0); color = Image.fromarray(np.dstack([full.clip(0, 255), a * 255]).astype("u1"), "RGBA")
    else: color.putalpha(255)
    print(sheet, os.path.exists(mask)); sheets.append(np.asarray(color)[::-1])   # unten zuerst, wie es die Grafikkarte erwartet
for name in ("brown_mud_leaves_01", "weathered_brown_planks"):   # Erde und Bretter der Beete, statt des Umrisses steht die Höhe daneben
    h = np.asarray(Image.open(f"{source}/boden/{name}_h.png")).astype("f4"); h = h[..., 0] if h.ndim == 3 else h; lo, hi = np.percentile(h, (1, 99)); c = np.asarray(Image.open(f"{source}/boden/{name}_d.jpg").convert("RGB"))
    sheets.append(np.dstack([c, (((h - lo) / (hi - lo)).clip(0, 1) * 255).astype("u1")])[::-1])
Image.fromarray(np.concatenate(sheets)).save(f"{target}/garden.webp", quality=90, method=6, exact=True)
with open(f"{target}/garden.bin", "wb") as f: f.write(blob)
with open(f"{target}/garden.json", "w") as f: json.dump(index, f, separators=(",", ":"))
print(len(index), "Pflanzen", round(len(blob) / 1e6, 2), "MB", round(os.path.getsize(f"{target}/garden.webp") / 1e6, 2), "MB Bilder")
