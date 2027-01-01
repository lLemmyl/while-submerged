"""Macht aus den Fotos mit Tiefe (guests.py) ein Relief fürs Spiel: relief-NAME.webp (Farbe, Wurzel 2.4, mit Durchsicht) und relief-NAME.bin (Netz aus der Tiefe).
py -3.11 relief_pack.py ORDNER ZIEL [NAME,NAME] [klein]    klein: halbes Bild und gröberes Netz für die anderen Grafikstufen (web/move/). Die Maße kommen nach move.json unter "reliefs"."""
import json, os, sys, numpy as np
from PIL import Image
D, OUT = sys.argv[1:3]; WHICH = sys.argv[3].split(',') if len(sys.argv) > 3 else ['lab', 'cabin', 'window']; SMALL = 'klein' in sys.argv[4:]
def half(a): a = a[:a.shape[0] // 2 * 2, :a.shape[1] // 2 * 2]; return a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2, a.shape[2]).mean((1, 3))
def spread(a, w):
    """Füllt Leeres mit dem, was daneben steht: immer halb so groß, dann zurück"""
    if min(a.shape[:2]) < 2 or a.shape[0] % 2 or a.shape[1] % 2: m = (a * w).sum((0, 1)) / max(w.sum(), 1e-6); return np.where(w > 0, a, m)
    n = half(w); below = spread(half(a * w) / np.maximum(n, 1e-6), (n > 0).astype(np.float32)); return np.where(w > 0, a, below.repeat(2, 0).repeat(2, 1))
path = f'{OUT}/move.json'; index = json.load(open(path)) if os.path.exists(path) else dict(sets={}, skins={})
for name in WHICH:
    STEP = (8 if name == 'window' else 16) if SMALL else 4; REACH = 1 if SMALL else 2
    if not os.path.exists(f'{D}/{name}.npz'): print('fehlt', name); continue
    z = np.load(f'{D}/{name}.npz'); c = z['color'].astype(np.float32); d = z['depth'].astype(np.float32)[..., None]; a = np.clip(c[..., 3:], 0, 1); H, W = a.shape[:2]; rgb = np.maximum(c[..., :3], 0) / np.maximum(a, 1e-3); rgb = spread(rgb, (a > 0.6).astype(np.float32)); lit = rgb[a[..., 0] > 0.6].max(-1); top = float(min(np.percentile(lit, 99.8), 7 * np.percentile(lit, 90)))   # ein Glanzlicht darf den Rest nicht in grobe Stufen drücken
    im = np.concatenate([np.clip(rgb / top, 0, 1) ** (1 / 2.4), a], -1); im = half(im) if SMALL else im; Image.fromarray((im * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/relief-{name}.webp', quality=80 if SMALL else 92, method=5, exact=True)
    full = spread(d, ((d > 0) & (a > 0.5)).astype(np.float32)); gh, gw = H // STEP + 1, W // STEP + 1; ys, xs = np.minimum(np.arange(gh) * STEP, H - 1), np.minimum(np.arange(gw) * STEP, W - 1); g = full[ys][:, xs, 0]
    use = np.zeros((gh - 1, gw - 1), bool); cover = a[..., 0] > 0.004
    for i in range(STEP):
        for j in range(STEP): use |= cover[i::STEP, j::STEP][:gh - 1, :gw - 1]
    if name == 'window':   # dünne Blätter vor weitem Wasser: Die nähere Seite gilt auch ein Stück daneben, danach weich, sonst verschmiert der Rand beim Heranfahren
        near = 1 / np.maximum(g, 0.05)
        for turn in range(2):
            for axis in (0, 1): near = np.max([np.roll(near, k, axis) for k in range(-REACH, REACH + 1)], 0)
        for turn in range(3):
            for axis in (0, 1): near = np.mean([np.take(near, np.clip(np.arange(near.shape[axis]) + k, 0, near.shape[axis] - 1), axis) for k in range(-REACH - 1, REACH + 2)], 0)
        g = 1 / near
    f = np.tan(np.radians(float(z['fov'])) / 2); X, Y = np.meshgrid(np.arange(gw) * STEP / W * 2 - 1, 1 - np.arange(gh) * STEP / H * 2); p = np.stack([X * f * g, Y * f * H / W * g, -g], -1).reshape(-1, 3); uv = np.stack([(X + 1) / 2, (1 - Y) / 2], -1).reshape(-1, 2)
    i = np.arange(gh * gw).reshape(gh, gw); q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1)[use]
    if name != 'window':   # Wo die Tiefe springt (Hose vor Bein), gilt für das ganze Kästchen die nähere Seite, und dahinter bleibt eine Lücke. Sonst zieht sich das Netz aus anderem Blickwinkel zu Fransen
        deep = g.reshape(-1)[q]; near = deep.min(1); jump = deep.max(1) > 1.05 * near; own = q[jump]; n = len(own); p = np.concatenate([p, (p[own] * (near[jump][:, None] / deep[jump])[..., None]).reshape(-1, 3)]); uv = np.concatenate([uv, uv[own].reshape(-1, 2)]); q[jump] = gh * gw + np.arange(n * 4).reshape(n, 4); print('Sprünge', n)
    t = q[:, [0, 1, 2, 0, 2, 3]].reshape(-1); keep, t = np.unique(t, return_inverse=True); p, uv = p[keep], uv[keep]
    with open(f'{OUT}/relief-{name}.bin', 'wb') as o: o.write(p.astype('<f4').tobytes() + uv.astype('<f4').tobytes() + t.reshape(-1).astype('<u4').tobytes())
    index.setdefault('reliefs', {})[name] = dict(n=len(p), i=len(t), peak=round(top, 4), turn=[round(float(x), 6) for x in z['turn'].T.reshape(-1)]); print(name, W, H, len(p), 'Ecken', 'Tiefe', round(float(g.min()), 2), round(float(g.max()), 2), 'Spitze', round(top, 3), os.path.getsize(f'{OUT}/relief-{name}.webp') // 1024, 'KB')
json.dump(index, open(path, 'w'))
