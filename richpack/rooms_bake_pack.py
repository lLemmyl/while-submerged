"""Macht aus den gebackenen Räumen salons.bin/json (Formen) und je Zimmer salon-NAME.webp (Farbe mit Licht, Löcher in den Blättern als Durchsicht).
py -3.11 rooms_bake_pack.py ORDNER ZIEL [KANTE]"""
import json, os, sys, numpy as np
from PIL import Image

def around(a): return np.stack([np.roll(np.roll(a, i, 0), j, 1) for i in (-1, 0, 1) for j in (-1, 0, 1)])
def closed(c, a, u, f):
    """Schmale Leisten liegen im Bild auf einem Strich, der nicht immer Farbe bekam. Durch solche Lücken schien das Ersatzfoto: Sie bekommen die Farbe von nebenan"""
    H = a.shape[0]; U = u[f] * H; thin = np.where((U.max(1) - U.min(1)).min(1) < 3)[0]; B = np.random.default_rng(1).dirichlet([0.6, 0.6, 0.6], 160); need = np.zeros(a.shape, bool)
    for t in np.array_split(thin, max(1, len(thin) // 20000)):
        q = np.einsum('kb,tbc->tkc', B, U[t]).reshape(-1, 2)
        for i in (-1, 0, 1):
            for j in (-1, 0, 1): x = np.clip((q + (i, j)).astype(int), 0, H - 1); need[x[:, 1], x[:, 0]] = True
    need &= a < 0.5; c, a = c.copy(), a.copy(); before = need.sum()
    for _ in range(12):
        full = around(np.where(a >= 0.5, 1.0, 0.0)); n = full.sum(0); go = need & (n > 0) & (a < 0.5)
        if not go.any(): break
        for k in range(3): c[..., k][go] = ((around(c[..., k]) * full).sum(0) / np.maximum(n, 1))[go]
        a[go] = 1
    print('geschlossen', int(before), 'Bildpunkte, offen', int((need & (a < 0.5)).sum())); return c, a
# Mitgerechnete Spiegelungen der Lampe. Sie gelten nur von einer Stelle aus und wirken von anderswo wie weiße Kratzer: [von, bis] im Raum, höchstens so hell
GLINT = {'commons': [((-0.95, -0.15, -3.95), (0.95, 1.05, -3.2), (0.30, 0.25, 0.21))], 'library': [((-1.5, -1.45, -0.9), (-0.7, -1.2, -0.2), (0.42, 0.30, 0.22)), ((-1.3, -1.6, -3.9), (1.3, -0.6, -2.6), (0.55, 0.42, 0.32))]}
def dull(c, p, u, f, name):
    H = c.shape[0]; B = np.random.default_rng(2).dirichlet([0.7, 0.7, 0.7], 400)
    for low, high, cap in GLINT.get(name, ()):
        P = p[f]; t = np.where(((P.max(1) >= low) & (P.min(1) <= high)).all(1))[0]; spot = np.zeros(c.shape[:2], bool)
        for part in np.array_split(t, max(1, len(t) // 4000)):
            w = np.einsum('kb,tbc->tkc', B, P[part]).reshape(-1, 3); q = (np.einsum('kb,tbc->tkc', B, u[f][part]).reshape(-1, 2) * H).astype(int).clip(0, H - 1); q = q[((w >= low) & (w <= high)).all(1)]; spot[q[:, 1], q[:, 0]] = True
        spot = around(spot).any(0); spot = around(spot).any(0); over = np.maximum((c / np.array(cap)).max(-1), 1e-6); go = spot & (over > 1); c[go] /= over[go][:, None]; print('gedämpft', int(go.sum()))
    return c
D, OUT = sys.argv[1:3]; EDGE = int(sys.argv[3]) if len(sys.argv) > 3 else 2048; NAMES = ['engine', 'bunks', 'galley', 'study', 'bridge', 'library', 'lab', 'commons']; index, blob = {}, bytearray()
def put(a):
    while len(blob) % 4: blob.append(0)
    at = len(blob); blob.extend(a.tobytes()); return at
for name in NAMES:
    if len(sys.argv) > 5 and name not in sys.argv[5].split(','): continue   # nur zum Nachbessern einzelner Bilder
    if not os.path.exists(f'{D}/{name}.npz'): print('fehlt', name); continue
    z = np.load(f'{D}/{name}.npz'); p, u, f, c, a = z['p'], z['u'], z['f'], z['c'].astype(np.float32), z['a'].astype(np.float32)
    lum = c.mean(-1); mid = np.median(np.stack([np.roll(lum, s, k) for k in (0, 1) for s in (-1, 1)]), 0); hot = lum > 3 * mid + 0.05; c[hot] = np.stack([np.median(around(c[..., k]), 0) for k in range(3)], -1)[hot]   # einzelne Glühpunkte vom Rechnen
    if c.shape[0] != EDGE: n = c.shape[0] // EDGE; c = c.reshape(EDGE, n, EDGE, n, 3).mean((1, 3)); a = a.reshape(EDGE, n, EDGE, n).mean((1, 3))
    old = f'{sys.argv[4]}/{name}.npz' if len(sys.argv) > 4 else ''; gain = 0.095 / np.clip(np.load(old)['c'].astype(np.float32), 0, 1).mean() if old and os.path.exists(old) else 1.0; c = c * gain; c = np.where(c > 0.8, 0.8 + (c - 0.8) / (1 + (c - 0.8) / 2.6), c); c = np.sqrt(c / (c + 1)).clip(0, 1)   # gleich hell wie das Foto desselben Zimmers
    c, a = closed(c, a, u, f); c = dull(c, p, u, f, name); alpha = np.where(a < 0.5, 0, 255).astype(np.uint8); Image.fromarray(np.concatenate([(c * 255 + 0.5).astype(np.uint8), alpha[..., None]], -1), 'RGBA').save(f'{OUT}/salon-{name}.webp', quality=90, method=6, exact=True)
    low = p.min(0); size = np.maximum(p.max(0) - low, 1e-6); q = np.round((p - low) / size * 65535).astype('<u2'); w = np.round(np.clip(u, 0, 1) * 65535).astype('<u2')
    index[name] = dict(n=len(p), i=int(f.size), p=put(q), u=put(w), f=put(f.astype('<u4').ravel()), low=[round(float(x), 5) for x in low], size=[round(float(x), 5) for x in size]); print(name, len(p), f.size // 3, 'heller mal', round(float(gain), 2), os.path.getsize(f'{OUT}/salon-{name}.webp') // 1024, 'KB')
open(f'{OUT}/salons.bin', 'wb').write(blob); json.dump(dict(edge=EDGE, rooms=index), open(f'{OUT}/salons.json', 'w')); print('salons.bin', len(blob) // 1024, 'KB')
