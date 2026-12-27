"""Macht aus den gerenderten Zimmern rooms.webp (Farbe, übereinander) und rooms-deep.webp (Tiefe): erst alle eingerichtet, dann alle leer.
py -3.11 rooms_pack.py ORDNER ZIEL"""
import os, sys, numpy as np
from PIL import Image
D, OUT = sys.argv[1:3]; NAMES = ['engine', 'bunks', 'galley', 'study', 'bridge', 'library', 'lab', 'commons']; W, H = 1024, 896; U = 0.54; color, deep, gain = [], [], {}
def fit(a, how): return np.asarray(Image.fromarray(a).resize((W, H), how))
for part in ('', '_leer'):
    for n in NAMES:
        p = f'{D}/{n}{part}.npz'; d = np.load(p if os.path.exists(p) else f'{D}/{n}.npz'); c, z = d['c'].astype('float32'), d['z']
        k = gain.setdefault(n, 0.17 / np.clip(c, 0, 1).mean()); c = c * k; c = np.sqrt(c / (c + 1)).clip(0, 1)
        c = np.stack([fit(c[..., k], Image.LANCZOS if c.shape[1] > W else Image.BICUBIC) for k in range(3)], -1); z = fit(((z - 3.2 * U) / (3.8 * U)).clip(0, 1).astype('float32'), Image.NEAREST)
        color.append(c[::-1]); deep.append(z[::-1])   # unten zuerst, wie es die Grafikkarte erwartet
Image.fromarray((np.concatenate(color).clip(0, 1) * 255 + 0.5).astype('uint8')).save(f'{OUT}/rooms.webp', quality=91, method=6)
Image.fromarray((np.concatenate(deep) * 255 + 0.5).astype('uint8')).save(f'{OUT}/rooms-deep.webp', lossless=True, method=6)
