"""Macht aus den gebackenen Stücken des Umzugsfilms web/rich/move.bin/json (Formen) und je Stück vier Sorten Bilder:
move-NAME-a.webp Farbe (Durchsicht = Löcher in Blättern), -n Oberfläche, -s Ecken/Rauheit/Metall, -l0..n Licht je Lampe (Wurzel 2.4, Spitze steht in move.json).
py -3.11 boarding_pack.py ORDNER ZIEL [STUECK,STUECK]    Blender hat z nach oben, das Spiel y: (x, y, z) wird (x, z, -y)"""
import json, os, sys, numpy as np
from PIL import Image
D, OUT = sys.argv[1:3]; ORDER = ['parts', 'lock', 'corridor', 'bridge', 'galley', 'bunks', 'study']; WHICH = sys.argv[3].split(',') if len(sys.argv) > 3 else ORDER
STATION = ('hub', 'commons', 'pantry', 'library', 'lab', 'cabin')
LOOSE = ('lid', 'bars', 'spin', 'pull', 'flap', 'knife')   # stehen in parts.npz je drei Meter auseinander
EDGES = dict(lock=(4096, 4096, 2048, 2048), corridor=(4096, 4096, 2048, 2048), parts=(4096, 4096, 2048, 2048), dock=(4096, 4096, 2048, 2048), hub=(4096, 4096, 2048, 4096))   # Farbe, Oberfläche, Stoff, Licht

def half(a): return a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2, *a.shape[2:]).mean((1, 3))
def spread(a, full):
    """Füllt alles neben den Flächen mit der Farbe von nebenan, damit aus der Ferne keine dunklen Nähte entstehen. Immer halb so groß, dann zurück"""
    a = a.astype(np.float32); w = full.astype(np.float32)[..., None]
    if a.shape[0] <= 4: m = (a * w).sum((0, 1)) / max(w.sum(), 1e-6); return np.where(w > 0, a, m)
    n = half(w); small = half(a * w) / np.maximum(n, 1e-6); below = spread(small, n[..., 0] > 0); return np.where(w > 0, a, below.repeat(2, 0).repeat(2, 1))
def shrink(a, full, edge):
    w = full.astype(np.float32)[..., None]; a = a.astype(np.float32)
    while a.shape[0] > edge: n = half(w); a = np.where(n > 0, half(a * w) / np.maximum(n, 1e-6), half(a)); w = (n > 0).astype(np.float32)
    return a
def covered(u, f, H):
    """Welche Bildpunkte gehören zu einer Fläche?"""
    from PIL import ImageDraw
    im = Image.new('L', (H, H)); d = ImageDraw.Draw(im); q = (u[f] * H).reshape(-1, 6).tolist()
    for t in q: d.polygon(t, fill=1, outline=1)
    return np.asarray(im) > 0
def places(p, u, f, H):
    """Der Ort im Raum zu jedem Bildpunkt (grob, für Staub)"""
    W = np.zeros((H, H, 3), np.float32); n = np.zeros((H, H, 1), np.float32); U = u[f] * H; a, b = U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]; many = np.clip(np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]) * 1.2 + 3, 3, None).astype(int); r = np.random.default_rng(3); cut = np.cumsum(many) // 3000000
    for k in range(cut[-1] + 1):
        t = np.repeat(np.where(cut == k)[0], many[cut == k]); s, v = r.random((2, len(t))); s = np.sqrt(s); w = np.stack([1 - s, s * (1 - v), s * v], 1); q = np.einsum('ab,abc->ac', w, U[t]).astype(int).clip(0, H - 1); W[q[:, 1], q[:, 0]] = np.einsum('ab,abc->ac', w, p[f[t]]); n[q[:, 1], q[:, 0]] = 1
    return spread(W, n[..., 0] > 0)
def cloud(q, seed):
    """Weiches Rauschen im Raum, 0 bis 1"""
    r = np.random.default_rng(seed); g = r.random((32, 32, 32)).astype(np.float32); i = np.floor(q).astype(int); t = q - i; t = t * t * (3 - 2 * t); out = 0
    for x in (0, 1):
        for y in (0, 1):
            for z in (0, 1): out = out + g[(i[..., 0] + x) % 32, (i[..., 1] + y) % 32, (i[..., 2] + z) % 32] * (t[..., 0] if x else 1 - t[..., 0]) * (t[..., 1] if y else 1 - t[..., 1]) * (t[..., 2] if z else 1 - t[..., 2])
    return out
def dust(name, color, n, rm, ao, W):
    """Jahrelang war niemand hier: Auf allem, was nach oben schaut, liegt Staub. Wo oft gegriffen und gegangen wurde, ist weniger"""
    up = np.clip((n[..., 2] - 0.55) / 0.40, 0, 1); q = W * 1.0; much = 0.55 * cloud(q * 7, 1) + 0.30 * cloud(q * 23, 2) + 0.15 * cloud(q * 90, 3); k = up * np.clip(much * 1.5 - 0.22, 0, 1) * (0.30 + 0.45 * (1 - ao))
    if name == 'corridor': k *= 1 - 0.55 * np.exp(-((W[..., 1] / 0.20) ** 2)) * (W[..., 2] < 0.45)   # die Mitte des Gangs ist ausgetreten
    k = np.clip(k, 0, 0.62)[..., None]; tone = np.array([0.40, 0.375, 0.335], np.float32); rm = rm.copy(); rm[..., 0] += (0.93 - rm[..., 0]) * k[..., 0]; rm[..., 1] *= 1 - 0.8 * k[..., 0]; return color ** 2.2 * (1 - k) + tone ** 2.2 * k, rm
def exact(a, path):
    """Licht verlustfrei und mit einem Hauch Körnung: In dunklen Ecken sieht man sonst bunte Klötzchen und Stufen"""
    Image.fromarray(np.clip(a * 255 + np.random.default_rng(1).random(a.shape[:2] + (1,)), 0, 255).astype(np.uint8)).save(path, lossless=True, quality=60, method=4, exact=True); return os.path.getsize(path) // 1024
def save(a, path, q): Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(path, quality=q, method=5, exact=True); return os.path.getsize(path) // 1024

os.makedirs(OUT, exist_ok=True); index = json.load(open(f'{OUT}/move.json')) if len(sys.argv) > 3 and os.path.exists(f'{OUT}/move.json') else dict(sets={})
for name in WHICH:
    if not os.path.exists(f'{D}/{name}.npz'): print('fehlt', name); continue
    z = np.load(f'{D}/{name}.npz'); p, u, f = z['p'], z['u'], z['f'].astype(np.int64); H = z['albedo'].shape[0]; E = [min(H, e) for e in EDGES.get(name, (4096, 2048, 2048, 2048))]
    full = covered(u, f, H); n = z['normal'].astype(np.float32) / 255 * 2 - 1; L = np.linalg.norm(n, axis=-1, keepdims=True); bare = L[..., 0] < 0.3; n /= np.maximum(L, 1e-3); use = full & ~bare; n = spread(n, use); color = z['albedo'].astype(np.float32) / 255; rm = z['rm'].astype(np.float32) / 255; ao = z['ao'].astype(np.float32) / 255
    leaf = rm[..., 2].copy()
    if name not in ('lock', 'parts', 'dock', 'dockparts', 'hub', 'commons', 'library', 'lab', 'cabin', 'pantry'):   # in der Station wird geputzt
        W = places(p, u, f, H); lin, rm = dust(name, color, n, rm, ao, W); color = np.clip(lin, 0, 1) ** (1 / 2.2)
    if name == 'lock':   # der Schacht unter der Luke ist weiß gestrichen wie außen (richpack/meridian.py), der alte Lack schimmert durch
        W = places(p, u, f, H); r = np.hypot(W[..., 0], W[..., 1]); neck = ((r > 0.388) & (r < 0.404) & (W[..., 2] > 2.262) & (W[..., 2] < 3.02) & full).astype(np.float32); old = cloud(W * 5, 4) * 0.34 + cloud(W * 34, 5) * 0.36 + cloud(W * 110, 6) * 0.30; bare = np.clip((old - 0.655 + 0.05 * np.clip((2.42 - W[..., 2]) / 0.16, 0, 1)) / 0.03, 0, 1); lum = color.mean(-1, keepdims=True); mean = lum[neck > 0].mean() if neck.any() else 1; k = (neck * (1 - bare))[..., None]
        color = color * (1 - k) + np.clip(np.array([0.80, 0.77, 0.69], np.float32) * (0.72 + 0.28 * lum / mean), 0, 1) * k
    size = []; c = shrink(spread(color, full), np.ones_like(full), E[0]); a = np.where(shrink(spread(leaf[..., None], full), np.ones_like(full), E[0]) < 0.5, 0.0, 1.0); size.append(save(np.concatenate([c, a], -1) if a.min() < 1 else c, f'{OUT}/move-{name}-a.webp', 90))
    m = shrink(n, np.ones_like(full), E[1]); m /= np.maximum(np.linalg.norm(m, axis=-1, keepdims=True), 1e-3); size.append(save(np.stack([m[..., 0], m[..., 2], -m[..., 1]], -1) * 0.5 + 0.5, f'{OUT}/move-{name}-n.webp', 93))
    s = shrink(spread(np.stack([ao, rm[..., 0], rm[..., 1]], -1), full), np.ones_like(full), E[2]); size.append(save(s, f'{OUT}/move-{name}-s.webp', 90)); peaks, i = [], 0
    while f'lit{i}' in z.files:
        l = np.nan_to_num(z[f'lit{i}'].astype(np.float32))
        if name == 'lock':   # In der Schleuse brannte beim Backen noch eine Glühbirne (1 : 0,3 rot zu blau). Dort darf nur das Tageslicht aus der Luke stehen (0,42 : 0,80 : 0,92)
            alb = np.maximum(z['albedo'].astype(np.float32) / 255, 0.10) ** 2.2; e = l / alb; warm = np.clip((e[..., 0] - 0.4565 * e[..., 2]) / 0.863, 0, None); day = np.clip((e[..., 2] - 0.3 * warm) / 0.92, 0, None); print('Glühbirne', round(float(warm[full].mean()), 3), 'Tageslicht', round(float(day[full].mean()), 3)); lamp = float(np.percentile(day[full & (day > 1e-4)], 50)) if (day > 1e-4).any() else 1.0; day = day / (1 + day / (14 * lamp)); l = alb * day[..., None] * np.array([0.42, 0.80, 0.92], np.float32); del e, warm, day, alb
        if name in ('commons', 'library', 'lab', 'cabin', 'pantry'):   # Beim Backen war es vor der Tür blau wie im Meer. Dort liegt aber der hell erleuchtete Mittelraum
            alb = np.maximum(z['albedo'].astype(np.float32) / 255, 0.10) ** 2.2; e = l / alb; sea = np.clip((e[..., 2] - 0.45 * e[..., 0]) / 0.111, 0, 0.35) * np.clip((0.10 - e[..., 2]) / 0.05, 0, 1); print('durch die Tür', round(float(sea[full].mean()), 3)); l = np.maximum(l + alb * sea[..., None] * (np.array([0.13, 0.095, 0.055], np.float32) - np.array([0.02, 0.09, 0.12], np.float32)), 0); del e, sea, alb
        l = shrink(spread(np.minimum(l, 40), full), np.ones_like(full), E[3])
        if name in ('commons', 'library', 'lab', 'cabin', 'pantry'):   # einzelne Glanzpunkte vom Backen blitzen im Spiel wie Sterne
            v = l.max(-1); K = 15; s = np.cumsum(np.cumsum(np.pad(np.minimum(v, np.percentile(v[v > 0], 99)), K // 2, mode='edge').astype(np.float64), 0), 1); s = np.pad(s, ((1, 0), (1, 0))); around = (s[K:, K:] - s[:-K, K:] - s[K:, :-K] + s[:-K, :-K]) / K / K; cap = 2.2 * around + 1e-4; print('Blitzpunkte', round(float((v > cap).mean()), 5)); l = l * np.minimum(1, cap / np.maximum(v, 1e-9))[..., None].astype(np.float32)
        lit_ = l[l.max(-1) > 0].max(-1); top = float(min(np.percentile(lit_, 99.7), 5 * np.percentile(lit_, 98))) if (l > 0).any() else 1.0; peaks.append(round(top, 4)); size.append(exact(np.clip(l / top, 0, 1) ** (1 / 2.4), f'{OUT}/move-{name}-l{i}.webp')); i += 1
    for part, sel in ([(k if name == 'parts' else f'dock-{k}', np.abs(p[f[:, 0], 0] - 3.0 * i) < 1.5) for i, k in enumerate(LOOSE) if name == 'parts' or k in ('pull', 'flap')] if name in ('parts', 'dockparts') else [(f'{name}{k}' if k else name, z['who'] == k) for k in np.unique(z['who'])] if 'who' in z.files else [(name, np.ones(len(f), bool))]):
        g = f[sel]; used, back = np.unique(g, return_inverse=True); q = p[used] - ((3.0 * LOOSE.index(part.removeprefix('dock-')), 0, 0) if name in ('parts', 'dockparts') else (0, 0, 0)); q = np.stack([q[:, 0], q[:, 2], -q[:, 1]], 1); low = q.min(0); wide = np.maximum(q.max(0) - low, 1e-6)
        blob = np.round((q - low) / wide * 65535).astype('<u2').tobytes(); w = np.round(np.clip(np.stack([u[used, 0], u[used, 1]], 1), 0, 1) * 65535).astype('<u2').tobytes(); t = back.reshape(-1).astype('<u4').tobytes(); pad = lambda b: b + b'\0' * (-len(b) % 4); open(f'{OUT}/move-{part}.bin', 'wb').write(pad(blob) + pad(w) + t)
        index['sets'][part] = dict(n=len(used), i=int(g.size), low=[round(float(x), 5) for x in low], size=[round(float(x), 5) for x in wide], skin=name)
    index.setdefault('skins', {})[name] = dict(peaks=peaks); print(name, len(f), 'Dreiecke', 'Bilder KB', size, 'Lampen', peaks, flush=True)
json.dump(index, open(f'{OUT}/move.json', 'w'))
