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
    for _ in range(24):
        full = around(np.where(a >= 0.5, 1.0, 0.0)); n = full.sum(0); go = need & (n > 0) & (a < 0.5)
        if not go.any(): break
        for k in range(3): c[..., k][go] = ((around(c[..., k]) * full).sum(0) / np.maximum(n, 1))[go]
        a[go] = 1
    rest = need & (a < 0.5); c[rest] = 0.004; a[rest] = 1   # ohne Nachbarn: eine dunkle Fuge, keine Lücke
    print('geschlossen', int(before), 'Bildpunkte, offen', int((need & (a < 0.5)).sum())); return c, a
def where(p, u, f, H):
    """Der Ort im Raum zu jedem Bildpunkt"""
    U, P = (u[f] * H).astype(np.float32), p[f].astype(np.float32); a, b = U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]; n = np.clip(np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]) * 2 + 6, 6, None).astype(int)
    W = np.full((H, H, 3), np.nan, np.float32); r = np.random.default_rng(3); cut = np.cumsum(n) // 4000000
    for k in range(cut[-1] + 1):
        t = np.repeat(np.where(cut == k)[0], n[cut == k]); s, v = r.random((2, len(t)), dtype=np.float32); s = np.sqrt(s); w = np.stack([1 - s, s * (1 - v), s * v], 1)
        q = np.einsum('ab,abc->ac', w, U[t]).astype(int).clip(0, H - 1); W[q[:, 1], q[:, 0]] = np.einsum('ab,abc->ac', w, P[t])
    for _ in range(2):   # was der Zufall ausgelassen hat, liegt zwischen seinen Nachbarn
        full = ~np.isnan(W[..., 0]); n = around(full.astype(np.float32)).sum(0); gap = ~full & (n >= 5); mean = np.stack([around(np.nan_to_num(W[..., k])).sum(0) for k in range(3)], -1); W[gap] = (mean / np.maximum(n, 1)[..., None])[gap]
    return W
DARK = {'commons': (((-0.98, -0.1, -3.752), (0.98, 0.645, -3.42), 0.02), ((-0.086, -0.02, -3.290), (0.086, 0.76, -3.280), 0.012))}   # Das Innere des Schranks hinter Glas bleibt dunkel, die mittlere Scheibe samt ihrer Kante auch
def dull(c, p, u, f, name):
    """Mitgerechnete Spiegelungen der Lampen gelten nur von einer Stelle aus und wirken von anderswo wie weiße Kratzer: Sie bekommen die Farbe von nebenan. Die Lampen selbst (viele sehr helle Punkte beisammen) bleiben"""
    if name in ('bridge', 'engine'): return c   # dort leuchten kleine Kontrolllampen
    W = where(p, u, f, c.shape[0]); v = c.max(-1); here = ~np.isnan(W[..., 0]); hot = (v > 6) & here; q = W[hot]; far = np.ones(len(q), bool); left = far.copy(); lamps = []
    while left.any():
        i = np.argmax(np.where(left, v[hot], -1)); near = (np.linalg.norm(q - q[i], axis=1) < 0.15) & left; left &= ~near
        if near.sum() > 1000: lamps.append(q[near].mean(0))
    away = here.copy()
    for l in lamps: away &= np.linalg.norm(W - l, axis=-1) > 0.36
    bad = hot & away
    for _ in range(10): bad |= around(bad).any(0) & (v > 0.7) & away
    bad = around(bad).any(0) & away; n0 = bad.sum(); c = c.copy(); good = here & ~bad
    for _ in range(60):
        n = around(good.astype(np.float32)).sum(0); go = bad & ~good & (n > 0)
        if not go.any(): break
        for k in range(3): c[..., k][go] = ((around(c[..., k]) * around(good)).sum(0) / np.maximum(n, 1))[go]
        good |= go
    lost = bad & ~good; lost |= around(lost).any(0) & ~here; c[lost] *= np.minimum(1, 0.30 / np.maximum(c[lost].max(-1), 1e-6))[:, None]   # ganz heiße Splitter ohne Nachbarn
    for low, high, cap in DARK.get(name, ()): into = here & ((W >= low) & (W <= high)).all(-1); into |= around(around(into).any(0)).any(0) & ~here; c[into] = np.minimum(c[into], cap)
    print(name, 'Lampen', [np.round(l, 1).tolist() for l in lamps], 'gefüllt', int(n0), 'offen', int((bad & ~good).sum())); return c
D, OUT = sys.argv[1:3]; EDGE = int(sys.argv[3]) if len(sys.argv) > 3 else 2048; NAMES = ['engine', 'bunks', 'galley', 'study', 'bridge', 'library', 'lab', 'commons']; index, blob = {}, bytearray()
def put(a):
    while len(blob) % 4: blob.append(0)
    at = len(blob); blob.extend(a.tobytes()); return at
for name in NAMES:
    if len(sys.argv) > 5 and name not in sys.argv[5].split(','): continue   # nur zum Nachbessern einzelner Bilder
    if not os.path.exists(f'{D}/{name}.npz'): print('fehlt', name); continue
    z = np.load(f'{D}/{name}.npz'); p, u, f, c, a = z['p'], z['u'], z['f'], z['c'].astype(np.float32), z['a'].astype(np.float32)
    lum = c.mean(-1); mid = np.median(np.stack([np.roll(lum, s, k) for k in (0, 1) for s in (-1, 1)]), 0); hot = lum > 3 * mid + 0.05; c[hot] = np.stack([np.median(around(c[..., k]), 0) for k in range(3)], -1)[hot]   # einzelne Glühpunkte vom Rechnen
    c = dull(c, p, u, f, name)
    if c.shape[0] != EDGE: n = c.shape[0] // EDGE; c = c.reshape(EDGE, n, EDGE, n, 3).mean((1, 3)); a = a.reshape(EDGE, n, EDGE, n).mean((1, 3))
    old = f'{sys.argv[4]}/{name}.npz' if len(sys.argv) > 4 else ''; gain = 0.095 / np.clip(np.load(old)['c'].astype(np.float32), 0, 1).mean() if old and os.path.exists(old) else 1.0; c = c * gain; c = np.where(c > 0.8, 0.8 + (c - 0.8) / (1 + (c - 0.8) / 2.6), c); c = np.sqrt(c / (c + 1)).clip(0, 1)   # gleich hell wie das Foto desselben Zimmers
    c, a = closed(c, a, u, f); alpha = np.where(a < 0.5, 0, 255).astype(np.uint8); Image.fromarray(np.concatenate([(c * 255 + 0.5).astype(np.uint8), alpha[..., None]], -1), 'RGBA').save(f'{OUT}/salon-{name}.webp', quality=90, method=6, exact=True)
    low = p.min(0); size = np.maximum(p.max(0) - low, 1e-6); q = np.round((p - low) / size * 65535).astype('<u2'); w = np.round(np.clip(u, 0, 1) * 65535).astype('<u2')
    index[name] = dict(n=len(p), i=int(f.size), p=put(q), u=put(w), f=put(f.astype('<u4').ravel()), low=[round(float(x), 5) for x in low], size=[round(float(x), 5) for x in size]); print(name, len(p), f.size // 3, 'heller mal', round(float(gain), 2), os.path.getsize(f'{OUT}/salon-{name}.webp') // 1024, 'KB')
open(f'{OUT}/salons.bin', 'wb').write(blob); json.dump(dict(edge=EDGE, rooms=index), open(f'{OUT}/salons.json', 'w')); print('salons.bin', len(blob) // 1024, 'KB')
