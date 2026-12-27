"""Macht aus den gebackenen Räumen salons.bin/json (Formen) und je Zimmer salon-NAME.webp (Farbe mit Licht, Löcher in den Blättern als Durchsicht).
py -3.11 rooms_bake_pack.py ORDNER ZIEL [KANTE]"""
import json, os, sys, numpy as np
from PIL import Image

def around(a): return np.stack([np.roll(np.roll(a, i, 0), j, 1) for i in (-1, 0, 1) for j in (-1, 0, 1)])
D, OUT = sys.argv[1:3]; EDGE = int(sys.argv[3]) if len(sys.argv) > 3 else 2048; NAMES = ['engine', 'bunks', 'galley', 'study', 'bridge', 'library', 'lab', 'commons']; index, blob = {}, bytearray()
def put(a):
    while len(blob) % 4: blob.append(0)
    at = len(blob); blob.extend(a.tobytes()); return at
for name in NAMES:
    if not os.path.exists(f'{D}/{name}.npz'): print('fehlt', name); continue
    z = np.load(f'{D}/{name}.npz'); p, u, f, c, a = z['p'], z['u'], z['f'], z['c'].astype(np.float32), z['a'].astype(np.float32)
    lum = c.mean(-1); mid = np.median(np.stack([np.roll(lum, s, k) for k in (0, 1) for s in (-1, 1)]), 0); hot = lum > 3 * mid + 0.05; c[hot] = np.stack([np.median(around(c[..., k]), 0) for k in range(3)], -1)[hot]   # einzelne Glühpunkte vom Rechnen
    if c.shape[0] != EDGE: n = c.shape[0] // EDGE; c = c.reshape(EDGE, n, EDGE, n, 3).mean((1, 3)); a = a.reshape(EDGE, n, EDGE, n).mean((1, 3))
    old = f'{sys.argv[4]}/{name}.npz' if len(sys.argv) > 4 else ''; gain = 0.125 / np.clip(np.load(old)['c'].astype(np.float32), 0, 1).mean() if old and os.path.exists(old) else 1.0; c = c * gain; c = np.where(c > 0.8, 0.8 + (c - 0.8) / (1 + (c - 0.8) / 2.6), c); c = np.sqrt(c / (c + 1)).clip(0, 1)   # gleich hell wie das Foto desselben Zimmers
    alpha = np.where(a < 0.5, 0, 255).astype(np.uint8); Image.fromarray(np.concatenate([(c * 255 + 0.5).astype(np.uint8), alpha[..., None]], -1), 'RGBA').save(f'{OUT}/salon-{name}.webp', quality=90, method=6, exact=True)
    low = p.min(0); size = np.maximum(p.max(0) - low, 1e-6); q = np.round((p - low) / size * 65535).astype('<u2'); w = np.round(np.clip(u, 0, 1) * 65535).astype('<u2')
    index[name] = dict(n=len(p), i=int(f.size), p=put(q), u=put(w), f=put(f.astype('<u4').ravel()), low=[round(float(x), 5) for x in low], size=[round(float(x), 5) for x in size]); print(name, len(p), f.size // 3, 'heller mal', round(float(gain), 2), os.path.getsize(f'{OUT}/salon-{name}.webp') // 1024, 'KB')
open(f'{OUT}/salons.bin', 'wb').write(blob); json.dump(dict(edge=EDGE, rooms=index), open(f'{OUT}/salons.json', 'w')); print('salons.bin', len(blob) // 1024, 'KB')
